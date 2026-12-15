// Sony PSP 333MHz gate for the C + LVGL track.
//
// Mirrors lib/psp-gate.ts for PocketJS bundles: build the app for the PSP
// (LVGL software rendering, RGB565), run it in PPSSPPHeadless with software
// graphics under the same 60-frame interactive button tape, and apply the same
// 60fps thresholds (avg_work_us <= 16667, max_work_us <= 45000, memory <= 8 MB).

import { existsSync, mkdirSync, readFileSync, rmdirSync, rmSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { MAX_PSP_PEAK_WORK_US, type PspBenchMetrics, type PspGateLevel, type PspGateResult } from "../../lib/psp-gate.ts";
import { buildLvglPspApp, type PspBuildResult } from "./psp-build.ts";

const PPSSPP_HEADLESS = process.env.PPSSPP_HEADLESS || join(homedir(), "ppsspp-src/build/PPSSPPHeadless");
const BENCH_FILE = join(homedir(), ".ppsspp", "AX333-lvgl-bench.jsonl");
const PSP_LOCK_DIR = "/tmp/ax333-psp-gate.lock";

/** Same cross-process lock as the PocketJS gate: PPSSPP shares ~/.ppsspp. */
async function withPspLock<T>(fn: () => Promise<T>): Promise<T> {
  const deadline = Date.now() + 180_000;
  while (true) {
    try {
      mkdirSync(PSP_LOCK_DIR);
      break;
    } catch (err: any) {
      if (err?.code !== "EEXIST") throw err;
      try {
        if (Date.now() - statSync(PSP_LOCK_DIR).mtimeMs > 90_000) {
          rmdirSync(PSP_LOCK_DIR);
          continue;
        }
      } catch {}
      if (Date.now() > deadline) throw new Error("Timed out waiting for cross-process PSP gate lock");
      await Bun.sleep(150);
    }
  }
  try {
    return await fn();
  } finally {
    try {
      rmdirSync(PSP_LOCK_DIR);
    } catch {}
  }
}

interface LvglBenchLine {
  frames: number;
  eval_us: number;
  boot_to_eval_begin_us: number;
  boot_to_frame0_us: number;
  avg_frame_interval_us: number;
  max_frame_interval_us: number;
  avg_work_us: number;
  max_work_us: number;
  lvgl_heap_peak_bytes: number;
  app_static_bytes: number;
  arena_capacity_bytes: number;
  arena_bump_bytes: number;
}

function toMetrics(b: LvglBenchLine, bundleBytes: number): PspBenchMetrics {
  return {
    app: "lvgl",
    sim_hz: 60,
    frames: b.frames,
    eval_us: b.eval_us,
    boot_to_eval_begin_us: b.boot_to_eval_begin_us,
    boot_to_frame0_us: b.boot_to_frame0_us,
    avg_frame_interval_us: b.avg_frame_interval_us,
    max_frame_interval_us: b.max_frame_interval_us,
    // A C app has no JS/jobs split: all frame work is reported as avg_work_us.
    avg_js_us: 0,
    avg_jobs_us: 0,
    avg_tick_us: 0,
    avg_draw_us: 0,
    avg_render_us: 0,
    avg_work_us: b.avg_work_us,
    max_work_us: b.max_work_us,
    stack_free_bytes: 0,
    bundle_bytes: bundleBytes,
    pak_bytes: 0,
    arena_capacity_bytes: b.arena_capacity_bytes,
    arena_bump_bytes: b.arena_bump_bytes,
    arena_tail_free_bytes: 0,
  };
}

export async function runNativePspGate(opts: {
  label: string;
  workspaceDir: string;
  outdir: string;
  level: PspGateLevel;
  timeoutSec?: number;
  buildElf: (workspaceDir: string, outdir: string) => Promise<PspBuildResult>;
}): Promise<PspGateResult> {
  const level = opts.level;
  if (level === "off") return { ran: false, passed: true, level, hostWallMs: 0 };
  if (!existsSync(PPSSPP_HEADLESS)) {
    return { ran: false, passed: false, level, failReason: `PPSSPPHeadless not found at ${PPSSPP_HEADLESS}`, hostWallMs: 0 };
  }
  const outdir = resolve(opts.outdir);
  const built = await opts.buildElf(resolve(opts.workspaceDir), outdir);
  if (!built.ok) {
    return {
      ran: false,
      passed: false,
      level,
      failReason: "PSP build failed",
      hostWallMs: 0,
      stderrSnippet: built.stderr.slice(-800),
    };
  }

  return withPspLock(async () => {
    rmSync(BENCH_FILE, { force: true });
    const timeoutSec = opts.timeoutSec ?? 25;
    const t0 = performance.now();
    const proc = Bun.spawn([PPSSPP_HEADLESS, "--graphics=software", "-l", `--timeout=${timeoutSec}`, resolve(built.elfPath)], {
      cwd: outdir,
      stdout: "pipe",
      stderr: "pipe",
    });
    const [stdout, stderr, exitCode] = await Promise.all([
      new Response(proc.stdout).text(),
      new Response(proc.stderr).text(),
      proc.exited,
    ]);
    const hostWallMs = Math.round(performance.now() - t0);
    // With -l the emulated stdout is logged ("I stdout: ...") on stderr.
    let line = `${stdout}\n${stderr}`.split(/\r?\n/).find((l) => l.includes("AX333_LVGL_BENCH {"));
    let json = line ? line.slice(line.indexOf("AX333_LVGL_BENCH ") + "AX333_LVGL_BENCH ".length).trim() : "";
    if (!json && existsSync(BENCH_FILE)) json = readFileSync(BENCH_FILE, "utf8").trim().split(/\r?\n/).pop() ?? "";
    if (!json) {
      const combined = `${stdout}\n${stderr}`;
      let reason = `PSP exited (${exitCode}) without bench output (timeout=${timeoutSec}s)`;
      if (hostWallMs >= timeoutSec * 1000 - 500) reason = `PSP timed out after ${timeoutSec}s (too slow to complete 70 frames at 333MHz)`;
      else if (/out of memory|lv_malloc|LV_ASSERT/i.test(combined)) reason = "PSP OOM / memory exhaustion";
      return { ran: true, passed: false, level, failReason: reason, hostWallMs, stdoutSnippet: stdout.slice(-800), stderrSnippet: stderr.slice(-800) };
    }
    const metrics = toMetrics(JSON.parse(json) as LvglBenchLine, built.bytes);
    if (level === "60fps") {
      const failures: string[] = [];
      if (metrics.avg_work_us > 16_667) failures.push(`avg_work_us=${metrics.avg_work_us} > 16667us (missed 60fps)`);
      if (metrics.max_work_us > MAX_PSP_PEAK_WORK_US) {
        failures.push(`max_work_us=${metrics.max_work_us} > ${MAX_PSP_PEAK_WORK_US}us (interactive frame hitch)`);
      }
      if (metrics.arena_bump_bytes > 8 * 1024 * 1024) {
        failures.push(`arena_bump_bytes=${(metrics.arena_bump_bytes / (1024 * 1024)).toFixed(2)}MB > 8MB`);
      }
      if (failures.length > 0) return { ran: true, passed: false, level, failReason: failures.join("; "), hostWallMs, metrics };
    }
    return { ran: true, passed: true, level, hostWallMs, metrics };
  });
}

export async function runLvglPspGate(opts: {
  label: string;
  workspaceDir: string;
  outdir: string;
  level: PspGateLevel;
  timeoutSec?: number;
}): Promise<PspGateResult> {
  return runNativePspGate({ ...opts, buildElf: buildLvglPspApp });
}
