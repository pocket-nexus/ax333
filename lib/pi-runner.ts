// Pi coding-agent runner for controlled framework evaluation.
//
// Holds harness + model + tools + prompt constant across all 5 frameworks so
// the only independent variable is the frontend framework.
//
// Reads DEEPSEEK_API_KEY from `~/code/.env` (or existing env), isolates pi via
// `--agent-dir` + `--no-extensions --no-skills --no-mcp --no-context-files`,
// streams `--mode json` events to disk, and extracts rich trajectory metrics.

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { AX333_ROOT } from "./pocket-root.ts";

export type PiProviderId = "deepseek" | "minimax" | "minimax-cn" | "local";

export const PI_PROVIDERS: readonly PiProviderId[] = ["deepseek", "minimax", "minimax-cn", "local"];

export function inferPiProvider(modelId: string): PiProviderId {
  const lower = modelId.toLowerCase();
  if (lower.startsWith("minimax")) return "minimax";
  return "deepseek";
}

/** OpenAI-compatible endpoint for `--provider=local` (llama.cpp `llama-server`, vLLM, LM Studio, ...). */
const LOCAL_BASE_URL = process.env.AX333_LOCAL_BASE_URL || "http://127.0.0.1:8080/v1";
const LOCAL_CONTEXT_WINDOW = Number(process.env.AX333_LOCAL_CONTEXT || 262144);

/**
 * Model entry for a locally served model. Qwen4 models get their chat template's
 * `reasoning_effort` levels (xhigh/high/low/off) and the model card's thinking-mode sampling.
 */
function localModelEntry(modelId: string): Record<string, unknown> {
  const base = {
    id: modelId,
    name: modelId,
    input: ["text"],
    cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
    contextWindow: LOCAL_CONTEXT_WINDOW,
    maxTokens: 65536,
  };
  if (!/qwen4/i.test(modelId)) return { ...base, reasoning: false };
  return {
    ...base,
    reasoning: true,
    thinkingLevelMap: {
      off: "off",
      minimal: null,
      low: "low",
      medium: null,
      high: "high",
      xhigh: "xhigh",
      max: null,
    },
    samplingParams: { temperature: 1.0, top_p: 0.95, top_k: 20, min_p: 0.0, presence_penalty: 0.0 },
    samplingParamsByThinkingLevel: {
      off: { temperature: 0.7, top_p: 0.8, presence_penalty: 1.5 },
    },
    compat: {
      thinkingFormat: "chat-template",
      // llama-server injects its own `enable_thinking`; send ours so `off` doesn't conflict with it.
      chatTemplateKwargs: {
        enable_thinking: { $var: "thinking.enabled" },
        reasoning_effort: { $var: "thinking.effort", omitWhenOff: true },
        preserve_thinking: true,
      },
    },
  };
}

const EVAL_ROOT = AX333_ROOT;
const PI_BIN = resolve(EVAL_ROOT, "node_modules/.bin/pi");

export interface ErrorTaxonomy {
  typeErrors: number;
  compilerOrSyntaxErrors: number;
  tailwindClassErrors: number;
  runtimeSimErrors: number;
}

export interface PiPhaseMetrics {
  ok: boolean;
  timedOut: boolean;
  turnLimitExceeded: boolean;
  exitCode: number | null;
  durationMs: number;
  turns: number;
  toolCalls: number;
  bashCalls: number;
  editOrWriteCalls: number;
  readCalls: number;
  checkAttempts: number;
  checkFailures: number;
  buildAttempts: number;
  buildFailures: number;
  simAttempts: number;
  simFailures: number;
  errors: ErrorTaxonomy;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  reasoningTokens: number;
  totalTokens: number;
  outsideWorkspaceAccess: boolean;
  transcriptPath: string;
}

export interface RunPiOptions {
  workspaceDir: string;
  agentDir: string;
  sessionDir: string;
  sessionId: string;
  continueSession?: boolean;
  provider?: PiProviderId;
  model: string;
  thinking?: string;
  systemPrompt: string;
  prompt: string;
  transcriptPath: string;
  timeoutMs?: number;
  /** Maximum assistant turns allowed in this phase (0 = unlimited). */
  maxTurns?: number;
  env: Record<string, string>;
}

function loadMmxToken(): string | undefined {
  const cfgPath = join(process.env.MMX_CONFIG_DIR || join(homedir(), ".mmx"), "config.json");
  if (!existsSync(cfgPath)) return undefined;
  try {
    let cfg = JSON.parse(readFileSync(cfgPath, "utf8")) as {
      api_key?: string;
      oauth?: { access_token?: string; expires_at?: string };
    };
    if (cfg.oauth?.access_token) {
      const exp = cfg.oauth.expires_at ? Date.parse(cfg.oauth.expires_at) : Number.NaN;
      if (!Number.isNaN(exp) && Date.now() >= exp - 10 * 60 * 1000) {
        try {
          execFileSync("mmx", ["auth", "refresh", "--quiet"], { stdio: "ignore", timeout: 15_000 });
          cfg = JSON.parse(readFileSync(cfgPath, "utf8"));
        } catch {}
      }
      if (cfg.oauth?.access_token) return cfg.oauth.access_token;
    }
    return cfg.api_key || undefined;
  } catch {
    return undefined;
  }
}

/** Load env vars from `./.env` or `~/code/.env` (without overriding explicit process.env). */
export function loadApiEnv(provider: PiProviderId = "deepseek"): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(process.env)) {
    if (v !== undefined) out[k] = v;
  }
  for (const envFile of [join(AX333_ROOT, ".env"), join(homedir(), "code", ".env")]) {
    if (!existsSync(envFile)) continue;
    const raw = readFileSync(envFile, "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq <= 0) continue;
      const key = trimmed.slice(0, eq).trim();
      let val = trimmed.slice(eq + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      if (!out[key]) out[key] = val;
    }
  }
  if (provider === "deepseek") {
    if (!out.DEEPSEEK_API_KEY) {
      throw new Error("Missing DEEPSEEK_API_KEY in environment, ./.env, or ~/code/.env");
    }
  } else if (provider === "local") {
    // llama-server without `--api-key` accepts any bearer token.
    if (!out.AX333_LOCAL_API_KEY) out.AX333_LOCAL_API_KEY = "local";
  } else {
    const envKey = provider === "minimax-cn" ? "MINIMAX_CN_API_KEY" : "MINIMAX_API_KEY";
    if (!out[envKey]) {
      const mmxTok = loadMmxToken();
      if (mmxTok) out[envKey] = mmxTok;
    }
    if (!out[envKey]) {
      throw new Error(
        `Missing ${envKey} in environment, ./.env, ~/code/.env, or ~/.mmx/config.json (run \`mmx auth login\`)`,
      );
    }
  }
  return out;
}

/** Create an isolated pi `--agent-dir` with models.json configured for the selected provider. */
export function preparePiAgentDir(
  agentDir: string,
  modelId: string,
  provider: PiProviderId = inferPiProvider(modelId),
): void {
  mkdirSync(agentDir, { recursive: true });
  const modelsConfig =
    provider === "local"
      ? {
          providers: {
            local: {
              baseUrl: LOCAL_BASE_URL,
              api: "openai-completions",
              apiKey: "$AX333_LOCAL_API_KEY",
              models: [localModelEntry(modelId)],
            },
          },
        }
      : provider === "deepseek"
      ? {
          providers: {
            deepseek: {
              baseUrl: "https://api.deepseek.com/v1",
              api: "openai-completions",
              apiKey: "$DEEPSEEK_API_KEY",
              models: [
                {
                  id: modelId,
                  name: modelId === "deepseek-flash" ? "DeepSeek-V4.1-Flash" : modelId,
                  reasoning: false,
                  input: ["text"],
                  contextWindow: 1048576,
                  maxTokens: 65536,
                },
              ],
            },
          },
        }
      : {
          providers: {
            [provider]: {
              baseUrl:
                provider === "minimax-cn"
                  ? "https://api.minimaxi.com/anthropic"
                  : "https://api.minimax.io/anthropic",
              api: "anthropic-messages",
              apiKey: provider === "minimax-cn" ? "$MINIMAX_CN_API_KEY" : "$MINIMAX_API_KEY",
              models: [
                {
                  id: modelId,
                  name: modelId,
                  reasoning: true,
                  input: ["text", "image"],
                  cost: {
                    input: 0.8,
                    output: 3.1,
                    cacheRead: 0.08,
                    cacheWrite: 0,
                  },
                  contextWindow: 1000000,
                  maxTokens: 131072,
                  thinkingLevelMap: {
                    off: null,
                    minimal: null,
                    low: "low",
                    medium: "medium",
                    high: "high",
                    xhigh: "xhigh",
                    max: "max",
                  },
                  compat: {
                    forceAdaptiveThinking: true,
                  },
                },
              ],
            },
          },
        };
  writeFileSync(join(agentDir, "models.json"), JSON.stringify(modelsConfig, null, 2) + "\n", "utf8");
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

export async function runPiPhase(opts: RunPiOptions): Promise<PiPhaseMetrics> {
  mkdirSync(opts.sessionDir, { recursive: true });
  const timeoutMs = opts.timeoutMs ?? 8 * 60 * 1000;
  const start = performance.now();

  const provider = opts.provider ?? inferPiProvider(opts.model);
  const args = [
    PI_BIN,
    "--agent-dir",
    opts.agentDir,
    "--session-dir",
    opts.sessionDir,
    "--session-id",
    opts.sessionId,
    "--provider",
    provider,
    "--model",
    opts.model,
    ...(opts.thinking ? ["--thinking", opts.thinking] : []),
    "--no-extensions",
    "--no-skills",
    "--no-mcp",
    "--no-context-files",
    "--no-themes",
    "--no-prompt-templates",
    "--offline",
    "--tools",
    "read,write,edit,bash",
    "--system-prompt",
    opts.systemPrompt,
    "--mode",
    "json",
    "-p",
    opts.prompt,
  ];

  const proc = Bun.spawn(args, {
    cwd: opts.workspaceDir,
    env: opts.env,
    stdout: "pipe",
    stderr: "pipe",
  });

  let timedOut = false;
  let turnLimitExceeded = false;
  const maxTurns = opts.maxTurns ?? 0;
  const timer = setTimeout(() => {
    timedOut = true;
    try {
      proc.kill("SIGTERM");
    } catch {}
  }, timeoutMs);

  // Stream stdout line-by-line so `maxTurns` is enforced live as soon as the
  // turn cap is reached (preventing runaway trajectories).
  const stdoutChunks: string[] = [];
  let lineBuf = "";
  let seenTurns = 0;

  const readStdout = (async () => {
    const reader = proc.stdout.getReader();
    const decoder = new TextDecoder();
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const text = decoder.decode(value, { stream: true });
        stdoutChunks.push(text);
        lineBuf += text;
        let nl = lineBuf.indexOf("\n");
        while (nl !== -1) {
          const line = lineBuf.slice(0, nl);
          lineBuf = lineBuf.slice(nl + 1);
          if (maxTurns > 0 && line.includes('"turn_end"')) {
            try {
              const ev = JSON.parse(line);
              if (ev?.type === "turn_end") {
                seenTurns += 1;
                if (seenTurns >= maxTurns) {
                  turnLimitExceeded = true;
                  try {
                    proc.kill("SIGTERM");
                  } catch {}
                }
              }
            } catch {}
          }
          nl = lineBuf.indexOf("\n");
        }
      }
    } catch {}
  })();

  const [, stderr, exitCode] = await Promise.all([
    readStdout,
    new Response(proc.stderr).text(),
    proc.exited,
  ]);
  clearTimeout(timer);
  const stdout = stdoutChunks.join("");

  const durationMs = Math.round(performance.now() - start);
  writeFileSync(opts.transcriptPath, stdout + (stderr ? `\n# STDERR\n${stderr}\n` : ""), "utf8");

  // Parse pi JSONL stream for fine-grained authoring metrics.
  const metrics: PiPhaseMetrics = {
    ok: !timedOut && !turnLimitExceeded && exitCode === 0,
    timedOut,
    turnLimitExceeded,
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

  // Track toolCallId -> command kind so we can match tool results accurately.
  const callMeta = new Map<string, { name: string; cmd?: string }>();

  for (const line of stdout.split(/\r?\n/)) {
    if (!line.trim().startsWith("{")) continue;
    let ev: any;
    try {
      ev = JSON.parse(line);
    } catch {
      continue;
    }

    if (ev.type === "turn_end") {
      metrics.turns += 1;
      const u = ev.message?.usage;
      if (u) {
        metrics.inputTokens += Number(u.input ?? 0);
        metrics.outputTokens += Number(u.output ?? 0);
        metrics.cacheReadTokens += Number(u.cacheRead ?? 0);
        metrics.reasoningTokens += Number(u.reasoning ?? 0);
        metrics.totalTokens += Number(u.totalTokens ?? 0);
      }

      // Inspect assistant tool calls in this turn
      const content = ev.message?.content;
      if (Array.isArray(content)) {
        for (const item of content) {
          if (item?.type !== "toolCall") continue;
          metrics.toolCalls += 1;
          const name = String(item.name ?? "");
          const id = String(item.id ?? "");
          const a = item.arguments ?? {};
          if (name === "read") {
            metrics.readCalls += 1;
            const p = String(a.path ?? "");
            if (p.includes("apps/clear") || (p.startsWith("/") && !p.startsWith(opts.workspaceDir))) {
              metrics.outsideWorkspaceAccess = true;
            }
          } else if (name === "write" || name === "edit") {
            metrics.editOrWriteCalls += 1;
          } else if (name === "bash") {
            metrics.bashCalls += 1;
            const cmd = String(a.command ?? "");
            if (cmd.includes("apps/clear")) metrics.outsideWorkspaceAccess = true;
            callMeta.set(id, { name, cmd });
            if (/\bbun\s+run\s+check\b/.test(cmd)) metrics.checkAttempts += 1;
            if (/\bbun\s+run\s+build\b/.test(cmd)) metrics.buildAttempts += 1;
            if (/\bbun\s+run\s+sim\b/.test(cmd)) metrics.simAttempts += 1;
          }
        }
      }

      // Inspect tool results for build/check/sim failures & error taxonomy
      const results = ev.toolResults;
      if (Array.isArray(results)) {
        for (const res of results) {
          const id = String(res?.toolCallId ?? "");
          const meta = callMeta.get(id);
          if (!meta || meta.name !== "bash") continue;
          const cmd = meta.cmd ?? "";
          const text = Array.isArray(res.content)
            ? res.content.map((c: any) => c?.text ?? "").join("\n")
            : String(res.content ?? "");
          const isErr = Boolean(res.isError) || /build FAILED|sim RUNTIME ERROR|error TS\d+|Svelte compile error/i.test(text);
          if (isErr) {
            if (/\bbun\s+run\s+check\b/.test(cmd)) metrics.checkFailures += 1;
            if (/\bbun\s+run\s+build\b/.test(cmd)) metrics.buildFailures += 1;
            if (/\bbun\s+run\s+sim\b/.test(cmd)) metrics.simFailures += 1;
            classifyFailureOutput(text, metrics.errors);
          }
        }
      }
    }
  }

  return metrics;
}
