# AX333

**Benchmarking UI framework Agent Experience (AX) under a real Sony PSP 333MHz 60fps hardware gate.**

AX333 holds the LLM, coding-agent harness, task prompts, and native UI engine constant so the **frontend framework** is the sole independent variable. Every trial builds on [PocketJS](https://github.com/pocket-nexus/pocketjs)'s shared native UI tree (`@pocketjs/framework/adapter`), runs deterministic behavioral and HostOps verification on PocketJS's WASM simulator, and enforces a real **Sony PSP 333MHz (QuickJS + 8MB arena) 60fps** gate via `PPSSPPHeadless`.

## Why AX333

1. **Controlled variable = UI framework, not LLM**: Fixed model (`deepseek-flash`) and isolated headless agent (`@earendil-works/pi-coding-agent --no-extensions --no-skills --no-mcp --no-context-files`).
2. **Real multi-phase evolution & brownfield migration**: Three 3-phase applications covering continuous gesture physics (`clear`), async optimistic sync & rollback (`linear`), and brownfield React+Jotai migration (`lody`, distilled from [LodyAI/Lody](https://github.com/LodyAI/Lody)).
3. **Zero cheating on runtime performance**: Frameworks cannot trade runtime bloat for agent ergonomics — every passing submission must clear strict idle/active HostOps budgets, bounded live node counts, and a 333MHz 60fps PSP execution gate.

## `ax333-v1` Leaderboard (`deepseek-flash`, `--difficulty=hard`, 3 phases × 8 frameworks)

Settings: `preset=hard` (`phases=3`, `maxTurns=32/phase`, `perf=strict(idle<=1, active<=45, nodes<=145)`, `psp=60fps`, `scaffold=minimal`, `POCKETJS_MINIFY=1`). Failing the PSP gate sets a trial's composite score to **0**.

| Rank | Framework | AX333 Avg | `linear` (12) | `lody` (12) | `clear` (19) | Strict Pass | PSP 60fps | Total Tokens |
|---:|---|---:|---:|---:|---:|:---:|:---:|---:|
| 1 | **React 19** (`react`) | **83.6** | 85.1 (10/12) | **88.8** (11/12) | **76.8** (18/19) | 0/3 | **3/3** | 24.81M |
| 2 | **SolidJS** (`solid`) | **78.1** | 89.9 (11/12) | 78.4 (11/12) | 66.1 (16/19) | 0/3 | **3/3** | 26.48M |
| 3 | **Effect UI** (`effect-ui`) | **58.8** | **94.5 (12/12)** | 7.1 (0/12) | 74.9 (18/19) | **1/3** | **3/3** | 25.42M |
| 4 | **Vanilla** (`vanilla`) | **48.0** | 63.5 (8/12) | 77.9 (11/12) | 2.7 (boot crash) | 0/3 | **3/3** | 23.24M |
| 5 | **Vue Vapor** (`vue-vapor`) | **35.7** | 24.7 (6/12, Perf) | 38.8 (11/12, Perf) | 43.6 (18/19, Perf) | 0/3 | **3/3** | 28.17M |
| 6 | **Svelte 5** (`svelte`) | **30.0** | 10.9 (2/12) | 79.1 (11/12) | 0.0 (5/19, PSP) | 0/3 | 2/3 | 23.01M |
| 7 | **Octane** (`octane`) | **21.1** | 11.2 (2/12) | 9.3 (1/12) | 42.8 (**19/19**, Perf) | 0/3 | **3/3** | 33.13M |
| 8 | **Angular 22** (`angular`) | **0.0** | 0.0 (11/12, PSP) | 0.0 (11/12, PSP) | 0.0 (15/19, PSP) | 0/3 | **0/3** | 19.95M |

Full per-task breakdowns, PSP 333MHz telemetry, and frontier model calibration (`25%` single-shot strict pass rate on `hard`) are published in [results/ax333-v1.md](./results/ax333-v1.md).

## Tasks

| Task | Viewport | Phases | Focus |
|---|---|---|---|
| `clear` | `320×480` | 3 (19 checks) | Gesture choreography (swipe, long-press reorder, pull create/back/clear, two-finger pinch), inline touch keypad, 3.0s virtual Undo, variable-height subtasks, bulk multi-select, `BTN` navigation |
| `linear` | `480×272` | 3 (12 checks) | 60-issue windowed triage workbench, 0ms optimistic updates, concurrent selective rollback (`LIN-2` 503 vs `LIN-1`/`LIN-3`), out-of-order async cancellation, offline queue & reconnect remote delta, Command Palette, Conflict modal, anchored deep scroll, multi-step Undo/Redo, modal hit-blocking |
| `lody` | `480×272` | 3 (12 checks) | Brownfield migration of a `LodyAI/Lody` React+Jotai slice (machine cards, nested session tree, live streaming transcript, collapsible tool card, approval cards, queued sends, diff panel, OS filter, Archive+Undo, batch Approve All, concurrent multi-session streams, auto-draining queue, child sub-tab spawning) |

## Difficulty Knobs (`lib/difficulty.ts`)

| Preset | Phases | Max Turns/Phase | Perf Gate (`idle` / `active` / `nodes`) | PSP 333MHz Gate | Guide Scaffolding |
|---|---:|---:|---|---|---|
| `standard` | 2 | 60 | `soft` (`12` / `220` / `400`) | `boot` | `full` |
| `hard` (default) | 3 | 32 | `strict` (`1` / `45` / `145`) | `60fps` | `minimal` |
| `extreme` | 3 | 22 | `strict` (`0` / `25` / `115`) | `60fps` | `minimal` |

Override any knob independently: `--difficulty=standard|hard|extreme`, `--phases=1|2|3`, `--max-turns=N`, `--perf-gate=off|soft|strict`, `--psp-gate=off|boot|60fps`, `--scaffolding=full|minimal`, `--resume`.

## Quickstart

### Prerequisites
- [Bun](https://bun.sh) `>= 1.3`
- `DEEPSEEK_API_KEY` set in environment or `.env` (for running LLM trials)
- Optional (for real PSP 333MHz gate): `PPSSPPHeadless` (set `PPSSPP_HEADLESS=/path/to/PPSSPPHeadless`) and a compiled PocketJS `psp-runtime` bench `EBOOT.PBP` (set `POCKETJS_PSP_EBOOT=/path/to/EBOOT.PBP` or build via PocketJS `bun tools/psp.ts --runtime --bench --release`). Pass `--psp-gate=off` when running without PPSSPP.

### Install & Verify

```bash
bun install

# Optional: point to a local PocketJS checkout during SDK development
# export POCKETJS_ROOT=/path/to/pocketjs

# Verify all 8 framework adapters on PocketJS deterministic WASM sim
bun run verify:adapters

# Verify all 24 starter workspaces (3 tasks x 8 frameworks)
bun run verify:starters

# Measure all 8 frameworks on real Sony PSP 333MHz (10-row & 25-row workloads)
bun run verify:psp -- --rows=10
bun run verify:psp -- --rows=25
```

### Run Benchmark Trials

```bash
# Single task across selected frameworks
POCKETJS_MINIFY=1 bun run bench -- --task=linear --frameworks=solid,react,svelte,effect-ui,vanilla --difficulty=hard --concurrency=5

# Full 3-task x 8-framework AX333 sweep (resumable with --resume)
POCKETJS_MINIFY=1 bun run bench -- --task=linear,lody,clear --frameworks=solid,vue-vapor,octane,svelte,effect-ui,vanilla,react,angular --difficulty=hard --concurrency=8 --timeout-min=12 --run-id=ax333-run1 --resume
```

All generated workspaces, transcripts, and reports are written under ignored `.ax333-runs/<run-id>/`.

## Adding Your Framework

AX333 exposes PocketJS's framework-neutral native tree (`@pocketjs/framework/adapter` and `@pocketjs/framework/native-tree`) so any frontend framework can plug in and benchmark itself against the same tasks, model, and 333MHz hardware gate. See [CONTRIBUTING.md](./CONTRIBUTING.md).

## License

MIT — see [LICENSE](./LICENSE).
