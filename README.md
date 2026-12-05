# AX333

**Benchmarking UI framework Agent Experience (AX) under a real Sony PSP 333MHz 60fps hardware gate.**

Live benchmark & interactive hardware demos: **[ax333.pocketjs.dev](https://ax333.pocketjs.dev/)**

AX333 holds the LLM, coding-agent harness, task prompts, and native UI engine constant so the **frontend framework** is the sole independent variable. Every trial builds on [PocketJS](https://github.com/pocket-nexus/pocketjs)'s shared native UI tree (`@pocketjs/framework/adapter`), runs deterministic behavioral and HostOps verification on PocketJS's WASM simulator, and enforces a real **Sony PSP 333MHz (QuickJS + 8MB arena) 60fps** gate via `PPSSPPHeadless`.

## Why AX333

1. **Controlled variable = UI framework, not LLM**: Compare frameworks under both mid-tier (`deepseek-flash`) and frontier coding models on identical blinded 3-phase tasks.
2. **Four orthogonal 3-phase applications (55 deterministic checks)**:
   - `clear`: continuous gesture choreography + spring physics + touch keypad
   - `linear`: 60-issue windowed optimistic sync workbench + selective rollback + race cancellation
   - `lody`: brownfield React+Jotai migration (distilled from [LodyAI/Lody](https://github.com/LodyAI/Lody))
   - `affine`: AFFiNE Edgeless infinite spatial whiteboard (distilled from [toeverything/AFFiNE](https://github.com/toeverything/AFFiNE): frames, viewport culling, live orthogonal connectors, marquee multi-select, group drag, dynamic frame parenting, alignment, z-order, hardware camera)
3. **Zero cheating on runtime performance**: Every passing submission must clear strict idle/active HostOps budgets, bounded live node counts (`<= 145`), and a real 333MHz 60fps PSP execution gate.

## `deepseek-flash` Leaderboard (4 Tasks × 8 Frameworks = 32 Trials)

Settings: `preset=hard` (`phases=3`, `maxTurns=32/phase`, `perf=strict(idle<=1, active<=45, nodes<=145)`, `psp=60fps`, `scaffold=minimal`, `POCKETJS_MINIFY=1`). Failing the PSP gate zeroes the trial score.

| Rank | Framework | AX333 Avg | `clear` (19) | `linear` (12) | `lody` (12) | `affine` (12) | Strict Pass | PSP 60fps |
|---:|---|---:|---:|---:|---:|---:|:---:|:---:|
| 1 | **React 19** (`react`) | **69.3** | **76.8** (18/19) | 85.1 (10/12) | **88.8** (11/12) | 26.4 (4/12) | 0/4 | **4/4** |
| 2 | **SolidJS** (`solid`) | **67.4** | 66.1 (16/19) | 89.9 (11/12) | 78.4 (11/12) | 35.1 (6/12) | 0/4 | **4/4** |
| 3 | **Effect UI** (`effect-ui`) | **65.7** | 74.9 (18/19) | **94.5 (12/12)** | 7.1 (0/12) | **86.1 (12/12)** | **2/4** | **4/4** |
| 4 | **Vanilla** (`vanilla`) | **55.0** | 2.7 (crash) | 63.5 (8/12) | 77.9 (11/12) | 75.9 (11/12) | 0/4 | **4/4** |
| 5 | **Svelte 5** (`svelte`) | **40.3** | 0.0 (5/19, PSP) | 10.9 (2/12) | 79.1 (11/12) | 71.3 (10/12) | 0/4 | 3/4 |
| 6 | **Octane** (`octane`) | **36.9** | 42.8 (**19/19**, Perf) | 11.2 (2/12) | 9.3 (1/12) | 84.3 (**12/12**) | 1/4 | **4/4** |
| 7 | **Vue Vapor** (`vue-vapor`) | **35.0** | 43.6 (18/19, Perf) | 24.7 (6/12, Perf) | 38.8 (11/12, Perf) | 32.9 (10/12, Perf) | 0/4 | **4/4** |
| 8 | **Angular 22** (`angular`) | **0.0** | 0.0 (15/19, PSP) | 0.0 (11/12, PSP) | 0.0 (11/12, PSP) | 0.0 (**12/12**, PSP) | 0/4 | **0/4** |

Full reports and real PSP 333MHz telemetry: [results/frontier.md](./results/frontier.md), [results/deepseek-flash.md](./results/deepseek-flash.md), [results/minimax-m4.md](./results/minimax-m4.md), [results/comparison.md](./results/comparison.md), and [results/react-immer-comparison.md](./results/react-immer-comparison.md).

## Tasks

| Task | Viewport | Visual Theme (Zero-Runtime Tokens) | Phases | Focus |
|---|---|---|---|---|
| `clear` | `320×480` | Clear Warm Gradient | 3 (19 checks) | Gesture choreography (swipe, long-press reorder, pull create/back/clear, two-finger pinch), inline touch keypad, 3.0s virtual Undo, variable-height subtasks, bulk multi-select, `BTN` navigation |
| `linear` | `480×272` | Windows 98 Classic (`WIN98`) | 3 (12 checks) | 60-issue windowed triage workbench, 0ms optimistic updates, concurrent selective rollback (`LIN-2` 503 vs `LIN-1`/`LIN-3`), out-of-order async cancellation, offline queue & reconnect remote delta, Command Palette, Conflict modal, anchored deep scroll, multi-step Undo/Redo, modal hit-blocking |
| `lody` | `480×272` | Mac OS X Aqua (`AQUA`) | 3 (12 checks) | Brownfield migration of a `LodyAI/Lody` React+Jotai slice (machine cards, nested session tree, live streaming transcript, collapsible tool card, approval cards, queued sends, diff panel, OS filter, Archive+Undo, batch Approve All, concurrent multi-session streams, auto-draining queue, child sub-tab spawning) |
| `affine` | `480×272` | Mac OS X Aqua Studio (`AQUA_CANVAS`) | 3 (12 checks) | Pure Edgeless infinite spatial canvas distilled from `toeverything/AFFiNE` (3 frames + 16 cards with viewport culling, live orthogonal connectors, 2D drag, Hand pan, Fit, Zoom, Link tool, marquee rubber-band multi-select & group drag, frame containment parenting, Lock guard, multi-select Align + Undo, dynamic reparenting, Front z-order, hardware camera/zoom) |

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
- `DEEPSEEK_API_KEY` (for DeepSeek) or `MINIMAX_API_KEY` / `mmx auth login` OAuth credentials (for MiniMax) set in environment or `.env` (for running LLM trials)
- Optional (for real PSP 333MHz gate): `PPSSPPHeadless` (set `PPSSPP_HEADLESS=/path/to/PPSSPPHeadless`) and a compiled PocketJS `psp-runtime` bench `EBOOT.PBP` (set `POCKETJS_PSP_EBOOT=/path/to/EBOOT.PBP` or build via PocketJS `bun tools/psp.ts --runtime --bench --release`). Pass `--psp-gate=off` when running without PPSSPP.

### Install & Verify

```bash
bun install

# Optional: point to a local PocketJS checkout during SDK development
# export POCKETJS_ROOT=/path/to/pocketjs

# Verify all 8 framework adapters on PocketJS deterministic WASM sim
bun run verify:adapters

# Verify all 32 starter workspaces (4 tasks x 8 frameworks)
bun run verify:starters

# Measure all 8 frameworks on real Sony PSP 333MHz (10-row & 25-row workloads)
bun run verify:psp -- --rows=10
bun run verify:psp -- --rows=25
```

### Run Benchmark Trials (2D `task × framework` Concurrent Pool)

```bash
# Single task across selected frameworks
POCKETJS_MINIFY=1 bun run bench -- --task=affine --frameworks=solid,react,svelte,effect-ui --difficulty=hard --concurrency=4

# Full 4-task x 8-framework sweep using the 2D concurrent worker pool
POCKETJS_MINIFY=1 bun run bench -- --task=all --difficulty=hard --concurrency=16 --timeout-min=12 --run-id=ax333-run --resume

# Run with MiniMax-M4 (uses MINIMAX_API_KEY or ~/.mmx/config.json OAuth token)
POCKETJS_MINIFY=1 bun run bench -- --task=all --frameworks=solid,vue-vapor,svelte,effect-ui,vanilla,react,angular --provider=minimax --model=MiniMax-M4 --thinking=high --difficulty=hard --concurrency=6 --timeout-min=12 --run-id=ax333-minimax-m4 --resume
```

All generated workspaces, transcripts, and reports are written under ignored `.ax333-runs/<run-id>/`.

### Re-grade a Finished Run

When a grader changes, re-grade each trial's final bundle instead of running the agents again, then rebuild the results:

```bash
bun scripts/regrade.ts --run=.ax333-runs/ax333-final-frontier   # writes .ax333-runs/ax333-final-frontier-regraded
bun scripts/regrade.ts --run=.ax333-runs/ax333-final-deepseek
bun scripts/summarize.ts --frontier=.ax333-runs/ax333-final-frontier-regraded --deepseek=.ax333-runs/ax333-final-deepseek-regraded --frontier-log=<agent log> --write
```

The PSP gate results carry over from the original grades, since PPSSPP measured the same bundles.

## Adding Your Framework

AX333 exposes PocketJS's framework-neutral native tree (`@pocketjs/framework/adapter` and `@pocketjs/framework/native-tree`) so any frontend framework can plug in and benchmark itself against the same tasks, model, and 333MHz hardware gate. See [CONTRIBUTING.md](./CONTRIBUTING.md).

## License

MIT — see [LICENSE](./LICENSE).
