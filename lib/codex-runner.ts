// Codex CLI coding-agent runner for controlled AX333 framework evaluation.
//
// Invokes `codex exec` / `codex exec resume` in an isolated workspace with
// `--ignore-user-config --ignore-rules --skip-git-repo-check --json` so no
// user config, hooks, memories, or MCP servers interfere with the benchmark.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { ErrorTaxonomy, PiPhaseMetrics } from "./pi-runner.ts";

export interface RunCodexOptions {
  workspaceDir: string;
  sessionDir: string;
  continueSession?: boolean;
  model: string;
  reasoningEffort?: string;
  systemPrompt: string;
  prompt: string;
  transcriptPath: string;
  timeoutMs?: number;
  env?: Record<string, string>;
}

function classifyFailureOutput(text: string, tax: ErrorTaxonomy): void {
  const lower = text.toLowerCase();
  if (/ts\d{4}:|type '.*' is not assignable|property '.*' does not exist|cannot find name/i.test(text)) {
    tax.typeErrors += 1;
  }
  if (/unknown class|not in the compiled style table|classlist is not supported/i.test(lower)) {
    tax.tailwindClassErrors += 1;
  }
  if (/svelte compile error|syntaxerror|parse error|unexpected token|failed to compile|unrecognised/i.test(lower)) {
    tax.compilerOrSyntaxErrors += 1;
  }
  if (/sim runtime error|referenceerror|typeerror:|rangeerror:/i.test(lower)) {
    tax.runtimeSimErrors += 1;
  }
}

export async function runCodexPhase(opts: RunCodexOptions): Promise<PiPhaseMetrics> {
  mkdirSync(opts.sessionDir, { recursive: true });
  const timeoutMs = opts.timeoutMs ?? 20 * 60 * 1000;
  const threadIdPath = join(opts.sessionDir, "codex-thread-id.txt");
  const start = performance.now();

  const effortArgs = opts.reasoningEffort
    ? ["-c", `model_reasoning_effort="${opts.reasoningEffort}"`]
    : [];

  let args: string[];
  let stdinText: string;

  if (opts.continueSession && existsSync(threadIdPath)) {
    const threadId = readFileSync(threadIdPath, "utf8").trim();
    args = [
      "codex",
      "exec",
      "resume",
      threadId,
      "--model",
      opts.model,
      ...effortArgs,
      "--ignore-user-config",
      "--ignore-rules",
      "--skip-git-repo-check",
      "--dangerously-bypass-approvals-and-sandbox",
      "--json",
      "-",
    ];
    stdinText = opts.prompt;
  } else {
    args = [
      "codex",
      "exec",
      "--model",
      opts.model,
      ...effortArgs,
      "--ignore-user-config",
      "--ignore-rules",
      "--skip-git-repo-check",
      "--dangerously-bypass-approvals-and-sandbox",
      "-C",
      opts.workspaceDir,
      "--json",
      "-",
    ];
    stdinText = `${opts.systemPrompt}\n\n---\n\n${opts.prompt}`;
  }

  const proc = Bun.spawn(args, {
    cwd: opts.workspaceDir,
    env: opts.env ?? process.env,
    stdin: new TextEncoder().encode(stdinText),
    stdout: "pipe",
    stderr: "pipe",
  });

  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    try {
      proc.kill("SIGTERM");
    } catch {}
  }, timeoutMs);

  const [stdout, stderr, exitCode] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ]);
  clearTimeout(timer);

  const durationMs = Math.round(performance.now() - start);
  writeFileSync(opts.transcriptPath, stdout + (stderr ? `\n# STDERR\n${stderr}\n` : ""), "utf8");

  const metrics: PiPhaseMetrics = {
    ok: !timedOut && exitCode === 0,
    timedOut,
    turnLimitExceeded: false,
    exitCode,
    durationMs,
    turns: 0,
    toolCalls: 0,
    bashCalls: 0,
    editOrWriteCalls: 0,
    readCalls: 0,
    checkAttempts: 0,
    checkFailures: 0,
    buildAttempts: 0,
    buildFailures: 0,
    simAttempts: 0,
    simFailures: 0,
    errors: {
      typeErrors: 0,
      compilerOrSyntaxErrors: 0,
      tailwindClassErrors: 0,
      runtimeSimErrors: 0,
    },
    inputTokens: 0,
    outputTokens: 0,
    cacheReadTokens: 0,
    reasoningTokens: 0,
    totalTokens: 0,
    outsideWorkspaceAccess: false,
    transcriptPath: opts.transcriptPath,
  };

  let threadId: string | undefined;
  let completedTurns = 0;

  for (const line of stdout.split(/\r?\n/)) {
    if (!line.trim().startsWith("{")) continue;
    let ev: any;
    try {
      ev = JSON.parse(line);
    } catch {
      continue;
    }

    if (ev.type === "thread.started" && typeof ev.thread_id === "string") {
      threadId = ev.thread_id;
    } else if (ev.type === "turn.completed") {
      completedTurns += 1;
      const u = ev.usage;
      if (u) {
        const rawInput = Number(u.input_tokens ?? 0);
        const cached = Number(u.cached_input_tokens ?? 0);
        const uncached = Math.max(0, rawInput - cached);
        const output = Number(u.output_tokens ?? 0);
        const reasoning = Number(u.reasoning_output_tokens ?? 0);
        metrics.inputTokens += uncached;
        metrics.cacheReadTokens += cached;
        metrics.outputTokens += output;
        metrics.reasoningTokens += reasoning;
        metrics.totalTokens += rawInput + output;
      }
    } else if (ev.type === "item.completed" && ev.item) {
      const item = ev.item;
      const itemType = String(item.type ?? "");
      if (itemType === "command_execution") {
        metrics.toolCalls += 1;
        metrics.bashCalls += 1;
        const cmd = String(item.command ?? "");
        const out = String(item.aggregated_output ?? "");
        const isErr =
          (typeof item.exit_code === "number" && item.exit_code !== 0) ||
          /build FAILED|sim RUNTIME ERROR|error TS\d+|Svelte compile error/i.test(out);
        if (cmd.includes("apps/clear")) metrics.outsideWorkspaceAccess = true;
        if (/\bbun\s+run\s+check\b/.test(cmd)) {
          metrics.checkAttempts += 1;
          if (isErr) metrics.checkFailures += 1;
        }
        if (/\bbun\s+run\s+build\b/.test(cmd)) {
          metrics.buildAttempts += 1;
          if (isErr) metrics.buildFailures += 1;
        }
        if (/\bbun\s+run\s+sim\b/.test(cmd)) {
          metrics.simAttempts += 1;
          if (isErr) metrics.simFailures += 1;
        }
        if (isErr) classifyFailureOutput(out, metrics.errors);
      } else if (itemType === "file_change") {
        metrics.toolCalls += 1;
        metrics.editOrWriteCalls += 1;
      } else if (itemType !== "agent_message" && itemType !== "reasoning") {
        metrics.toolCalls += 1;
      }
    }
  }

  metrics.turns = Math.max(completedTurns, metrics.toolCalls > 0 ? metrics.toolCalls : 0);

  if (threadId) {
    writeFileSync(threadIdPath, threadId + "\n", "utf8");
  }

  return metrics;
}
