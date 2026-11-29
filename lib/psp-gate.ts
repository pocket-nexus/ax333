// Real Sony PSP (333MHz MIPS + QuickJS + 8MB arena) empirical performance gate
// via PocketJS's generic PSP runtime+bench EBOOT and PPSSPPHeadless.
//
// Zero assumptions: packs any framework's compiled (jsPath, pakPath) into a
// real `psp-runtime` `.pkb` bundle, runs PPSSPPHeadless with `--graphics=software`,
// and reads exact native microsecond & arena metrics from `~/.ppsspp/PocketJS-bench.jsonl`.

import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import {
  encodeBundle,
  makeBundle,
  POCKET_PROFILES,
  profileRegistry,
  resolveAppPlan,
} from "@pocketjs/framework/bench-sdk";
import { POCKETJS_ROOT, RUNS_DIR } from "./pocket-root.ts";

const REPO_ROOT = POCKETJS_ROOT;
const PPSSPP_HEADLESS =
  process.env.PPSSPP_HEADLESS || join(homedir(), "ppsspp-src/build/PPSSPPHeadless");
const PPSSPP_DIR = join(homedir(), ".ppsspp");
const BENCH_JSONL = join(PPSSPP_DIR, "PocketJS-bench.jsonl");
const RUNTIME_EBOOT_DEFAULT =
  process.env.POCKETJS_PSP_EBOOT ||
  resolve(REPO_ROOT, "programs/psp/target/mipsel-sony-psp/release/EBOOT.PBP");
const PSP_STAGING_DIR = resolve(RUNS_DIR, "psp-gate-run");

export interface PspBenchMetrics {
  app: string;
  sim_hz: number;
  frames: number;
  eval_us: number;
  boot_to_eval_begin_us: number;
  boot_to_frame0_us: number;
  avg_frame_interval_us: number;
  max_frame_interval_us: number;
  avg_js_us: number;
  avg_jobs_us: number;
  avg_tick_us: number;
  avg_draw_us: number;
  avg_render_us: number;
  avg_work_us: number;
  max_work_us: number;
  stack_free_bytes: number;
  bundle_bytes: number;
  pak_bytes: number;
  arena_capacity_bytes: number;
  arena_bump_bytes: number;
  arena_tail_free_bytes: number;
}

export type PspGateLevel = "off" | "boot" | "60fps";

export interface PspGateResult {
  ran: boolean;
  passed: boolean;
  level: PspGateLevel;
  failReason?: string;
  hostWallMs: number;
  metrics?: PspBenchMetrics;
  stdoutSnippet?: string;
  stderrSnippet?: string;
}

/** Build the generic `psp-runtime` bench EBOOT once if missing. */
export async function ensurePspBenchEboot(): Promise<string> {
  if (existsSync(RUNTIME_EBOOT_DEFAULT)) return RUNTIME_EBOOT_DEFAULT;
  const proc = Bun.spawn(
    [process.execPath, resolve(REPO_ROOT, "tools/psp.ts"), "--runtime", "--bench", "--release"],
    {
      cwd: REPO_ROOT,
      env: {
        ...process.env,
        POCKETJS_CAPTURE_INPUT: "15:4,25:8,35:4,45:8",
        POCKETJS_CAP_START: "10",
        POCKETJS_CAP_N: "60",
      },
      stdout: "pipe",
      stderr: "pipe",
    },
  );
  const [stdout, stderr, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ]);
  if (code !== 0 || !existsSync(RUNTIME_EBOOT_DEFAULT)) {
    throw new Error(`Failed to build generic PSP runtime+bench EBOOT:\n${stdout}\n${stderr}`);
  }
  return RUNTIME_EBOOT_DEFAULT;
}

/** Package any compiled `(jsPath, pakPath)` into a valid `psp-runtime` `.pkb` bundle. */
export function packPspBundle(opts: {
  id: string;
  title: string;
  jsPath: string;
  pakPath: string;
  outputPkbPath: string;
}): number {
  const profile = POCKET_PROFILES["psp-runtime"];
  const resolution = resolveAppPlan(
    {
      id: opts.id,
      title: opts.title,
      version: "0.1.0",
      entry: "main.ts",
      output: "app",
      framework: "solid",
      viewport: {
        fixed: { logical: [[480, 272]], presentation: "native" },
        dynamic: { default: [480, 272], min: [480, 272], max: [480, 272] },
      },
      features: ["text.glyphs.baked"],
    },
    {
      target: profile.id,
      executionClass: "guest",
      configDirectory: REPO_ROOT,
      projectRoot: REPO_ROOT,
    },
    profileRegistry(profile),
  );
  if (!resolution.ok) {
    throw new Error(
      `psp-gate plan resolution failed: ${resolution.diagnostics.map((d) => d.message).join("; ")}`,
    );
  }
  const js = new Uint8Array(readFileSync(opts.jsPath));
  const pak = existsSync(opts.pakPath) ? new Uint8Array(readFileSync(opts.pakPath)) : new Uint8Array(0);
  const bundle = makeBundle({ plan: resolution.plan, js, pak });
  const encoded = encodeBundle(bundle);
  writeFileSync(opts.outputPkbPath, encoded);
  return encoded.byteLength;
}

/**
 * Run a compiled bundle through real 333MHz PSP emulation via PPSSPPHeadless.
 *
 * - `level === "boot"`: Must boot QuickJS, eval bundle, and finish the 70-frame
 *   capture script within `timeoutSec` without OOM or JS exception.
 * - `level === "60fps"`: Additionally requires `avg_work_us <= 16667` and
 *   `arena_bump_bytes <= 8 * 1024 * 1024`.
 */
export async function runPspGate(opts: {
  label: string;
  jsPath: string;
  pakPath: string;
  level?: PspGateLevel;
  timeoutSec?: number;
}): Promise<PspGateResult> {
  const level = opts.level ?? "boot";
  if (level === "off") {
    return { ran: false, passed: true, level, hostWallMs: 0 };
  }
  if (!existsSync(PPSSPP_HEADLESS)) {
    return {
      ran: false,
      passed: false,
      level,
      failReason: `PPSSPPHeadless not found at ${PPSSPP_HEADLESS}`,
      hostWallMs: 0,
    };
  }

  const ebootSrc = await ensurePspBenchEboot();
  mkdirSync(PSP_STAGING_DIR, { recursive: true });
  const ebootDst = join(PSP_STAGING_DIR, "EBOOT.PBP");
  const pkbDst = join(PSP_STAGING_DIR, "app.pkb");
  copyFileSync(ebootSrc, ebootDst);
  packPspBundle({
    id: `dev.pocket-nexus.eval.${opts.label.replace(/[^a-z0-9-]/gi, "-")}`,
    title: opts.label,
    jsPath: opts.jsPath,
    pakPath: opts.pakPath,
    outputPkbPath: pkbDst,
  });

  rmSync(BENCH_JSONL, { force: true });
  const timeoutSec = opts.timeoutSec ?? 25;
  const t0 = performance.now();
  const proc = Bun.spawn(
    [PPSSPP_HEADLESS, "--graphics=software", `--timeout=${timeoutSec}`, ebootDst],
    {
      cwd: PSP_STAGING_DIR,
      stdout: "pipe",
      stderr: "pipe",
    },
  );
  const [stdout, stderr, exitCode] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ]);
  const hostWallMs = Math.round(performance.now() - t0);

  if (!existsSync(BENCH_JSONL)) {
    const combined = `${stdout}\n${stderr}`;
    let reason = `PSP exited (${exitCode}) without writing PocketJS-bench.jsonl (timeout=${timeoutSec}s)`;
    if (/out of memory|oom|alloc/i.test(combined)) reason = "PSP OOM / memory exhaustion";
    else if (/SyntaxError|ReferenceError|TypeError|RangeError|QuickJS/i.test(combined)) {
      const m = combined.match(/(?:SyntaxError|ReferenceError|TypeError|RangeError|QuickJS)[^\n]*/i);
      reason = `PSP QuickJS runtime error: ${m ? m[0] : "see log"}`;
    } else if (hostWallMs >= timeoutSec * 1000 - 500) {
      reason = `PSP timed out after ${timeoutSec}s (too slow to complete 70 frames at 333MHz)`;
    }
    return {
      ran: true,
      passed: false,
      level,
      failReason: reason,
      hostWallMs,
      stdoutSnippet: stdout.slice(-800),
      stderrSnippet: stderr.slice(-800),
    };
  }

  const lines = readFileSync(BENCH_JSONL, "utf8")
    .trim()
    .split(/\r?\n/)
    .filter((l) => l.trim().startsWith("{"));
  if (lines.length === 0) {
    return {
      ran: true,
      passed: false,
      level,
      failReason: "PocketJS-bench.jsonl was empty",
      hostWallMs,
      stdoutSnippet: stdout.slice(-800),
      stderrSnippet: stderr.slice(-800),
    };
  }

  const metrics = JSON.parse(lines[lines.length - 1]!) as PspBenchMetrics;

  if (level === "60fps") {
    const failures: string[] = [];
    if (metrics.avg_work_us > 16_667) {
      failures.push(`avg_work_us=${metrics.avg_work_us} > 16667us (missed 60fps)`);
    }
    if (metrics.arena_bump_bytes > 8 * 1024 * 1024) {
      failures.push(`arena_bump_bytes=${(metrics.arena_bump_bytes / (1024 * 1024)).toFixed(2)}MB > 8MB`);
    }
    if (failures.length > 0) {
      return {
        ran: true,
        passed: false,
        level,
        failReason: failures.join("; "),
        hostWallMs,
        metrics,
      };
    }
  }

  return {
    ran: true,
    passed: true,
    level,
    hostWallMs,
    metrics,
  };
}
