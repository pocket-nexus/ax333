// Aggregates a 4-task (clear, linear, lody, affine) comparison between C + LVGL
// and a PocketJS framework across repeated runs using the published AX333
// scoring formulas (scripts/summarize.ts).
//
// Usage: bun scripts/compare-lvgl-all.ts [--fw=vanilla] <runDir>...

import { existsSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";

const TASKS = ["clear", "linear", "lody", "affine"] as const;
const args = process.argv.slice(2);
const peerFw = args.find((a) => a.startsWith("--fw="))?.slice(5) ?? "vanilla";
const runDirs = args.filter((a) => !a.startsWith("--"));

if (runDirs.length === 0) {
  console.error("usage: bun scripts/compare-lvgl-all.ts [--fw=vanilla] <runDir>...");
  process.exit(2);
}

interface Cell {
  task: string;
  run: string;
  fw: string;
  passed: number;
  total: number;
  raw: number;
  modern: number;
  p333: number;
  perf: boolean;
  psp: boolean;
  avgMs: number;
  maxMs: number;
  memMb: number;
  idleOps: number;
  actOps: number;
  nodes: number;
  turns: number;
  tokM: number;
  outK: number;
  min: number;
  loc: number;
}

const cells: Cell[] = [];
for (const task of TASKS) {
  for (const fw of ["lvgl", peerFw]) {
    for (const dir of runDirs) {
      const p = join(dir, task, fw, "report.json");
      if (!existsSync(p)) continue;
      const r = JSON.parse(readFileSync(p, "utf8"));
      const g = r.finalGrade;
      const checks = (g.checks ?? []) as { passed: boolean; weight: number }[];
      const passed = checks.filter((c) => c.passed).length;
      const earned = checks.reduce((s, c) => s + (c.passed ? c.weight : 0), 0);
      const max = checks.reduce((s, c) => s + c.weight, 0) || 1;
      const raw = (earned / max) * 100;
      const perf = Boolean(g.perfGatePassed);
      const modern = perf ? raw : raw * 0.5;
      const m = g.pspGate?.metrics;
      const okT = Boolean(g.buildOk && m);
      const fps = okT ? Math.min(1, 16667 / Math.max(1, m.avg_work_us)) : 0;
      const peak = okT ? Math.min(1, 45000 / Math.max(1, m.max_work_us)) : 0;
      const arena = okT ? Math.min(1, (8 * 1024 * 1024) / Math.max(1, m.arena_bump_bytes)) : 0;
      const phases = r.phases as any[];
      const last = phases[phases.length - 1];
      cells.push({
        task,
        run: basename(dir),
        fw,
        passed,
        total: checks.length,
        raw,
        modern,
        p333: modern * fps * peak * arena,
        perf,
        psp: Boolean(g.pspGate?.passed),
        avgMs: m ? m.avg_work_us / 1000 : NaN,
        maxMs: m ? m.max_work_us / 1000 : NaN,
        memMb: m ? m.arena_bump_bytes / (1024 * 1024) : NaN,
        idleOps: g.telemetry?.idleOpsPerFrame ?? NaN,
        actOps: g.telemetry?.gestureOpsPerFrame ?? NaN,
        nodes: g.telemetry?.liveNodes ?? NaN,
        turns: phases.reduce((s, x) => s + x.agent.turns, 0),
        tokM: phases.reduce((s, x) => s + (x.agent.totalTokens ?? 0), 0) / 1e6,
        outK: phases.reduce((s, x) => s + (x.agent.outputTokens ?? 0), 0) / 1e3,
        min: phases.reduce((s, x) => s + (x.agent.durationMs ?? 0), 0) / 60000,
        loc: last.code?.nonEmptyLines ?? last.code?.lines ?? 0,
      });
    }
  }
}

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
const sd = (xs: number[]) => {
  if (xs.length < 2) return 0;
  const m = mean(xs);
  return Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / (xs.length - 1));
};

console.log("| Task | Stack | n | Checks | Raw ± SD | Modern ± SD | 333MHz ± SD | Perf | PSP | PSP avg/max ms | Nodes | Tok (M) | Out (k) | Min | LOC |");
console.log("|---|---|---:|---:|---:|---:|---:|:---:|:---:|---:|---:|---:|---:|---:|---:|");
for (const task of TASKS) {
  for (const fw of ["lvgl", peerFw]) {
    const cs = cells.filter((c) => c.task === task && c.fw === fw);
    if (!cs.length) continue;
    console.log(
      `| ${task} | ${fw} | ${cs.length} | ${mean(cs.map((c) => c.passed)).toFixed(1)}/${cs[0]!.total} | ${mean(cs.map((c) => c.raw)).toFixed(1)} ± ${sd(cs.map((c) => c.raw)).toFixed(1)} | ${mean(cs.map((c) => c.modern)).toFixed(1)} ± ${sd(cs.map((c) => c.modern)).toFixed(1)} | ${mean(cs.map((c) => c.p333)).toFixed(1)} ± ${sd(cs.map((c) => c.p333)).toFixed(1)} | ${cs.filter((c) => c.perf).length}/${cs.length} | ${cs.filter((c) => c.psp).length}/${cs.length} | ${mean(cs.map((c) => c.avgMs)).toFixed(2)}/${mean(cs.map((c) => c.maxMs)).toFixed(2)} | ${mean(cs.map((c) => c.nodes)).toFixed(0)} | ${mean(cs.map((c) => c.tokM)).toFixed(2)} | ${mean(cs.map((c) => c.outK)).toFixed(0)} | ${mean(cs.map((c) => c.min)).toFixed(1)} | ${mean(cs.map((c) => c.loc)).toFixed(0)} |`,
    );
  }
}

console.log("\n| Stack | Trials | Raw ± SD | Modern ± SD | 333MHz ± SD | Perf | PSP | Tok/Rep (M) | Out/Trial (k) | Min/Trial | LOC/Trial |");
console.log("|---|---:|---:|---:|---:|:---:|:---:|---:|---:|---:|---:|");
for (const fw of ["lvgl", peerFw]) {
  const cs = cells.filter((c) => c.fw === fw);
  const runs = [...new Set(cs.map((c) => c.run))];
  const byRun = runs.map((run) => {
    const rs = cs.filter((c) => c.run === run);
    return {
      raw: mean(rs.map((x) => x.raw)),
      mod: mean(rs.map((x) => x.modern)),
      p333: mean(rs.map((x) => x.p333)),
      tok: rs.reduce((s, x) => s + x.tokM, 0),
    };
  });
  console.log(
    `| ${fw} | ${cs.length} | ${mean(byRun.map((x) => x.raw)).toFixed(1)} ± ${sd(byRun.map((x) => x.raw)).toFixed(1)} | ${mean(byRun.map((x) => x.mod)).toFixed(1)} ± ${sd(byRun.map((x) => x.mod)).toFixed(1)} | ${mean(byRun.map((x) => x.p333)).toFixed(1)} ± ${sd(byRun.map((x) => x.p333)).toFixed(1)} | ${cs.filter((c) => c.perf).length}/${cs.length} | ${cs.filter((c) => c.psp).length}/${cs.length} | ${mean(byRun.map((x) => x.tok)).toFixed(2)} | ${mean(cs.map((x) => x.outK)).toFixed(0)} | ${mean(cs.map((x) => x.min)).toFixed(1)} | ${mean(cs.map((x) => x.loc)).toFixed(0)} |`,
  );
}
