# AX333

**Benchmarking UI framework Agent Experience (AX) under a real Sony PSP 333MHz 60fps hardware gate.**

AX333 holds the LLM, coding-agent harness, task prompts, and native UI engine constant so the **frontend framework** is the sole independent variable. Every trial builds on [PocketJS](https://github.com/pocket-nexus/pocketjs)'s shared native UI tree (`@pocketjs/framework/adapter`), runs deterministic behavioral and HostOps verification on PocketJS's WASM simulator, and enforces a real **Sony PSP 333MHz (QuickJS + 8MB arena) 60fps** gate via `PPSSPPHeadless`.

## Why AX333

1. **Controlled variable = UI framework, not LLM**: Compare frameworks under both mid-tier (`deepseek-flash`) and frontier coding models on identical blinded 3-phase tasks.
2. **Four 3-phase applications (55 deterministic checks)**:
   - `clear`: continuous gesture choreography + spring physics + touch keypad
   - `linear`: 60-issue windowed optimistic sync workbench + selective rollback + race cancellation
   - `lody`: brownfield React+Jotai migration (distilled from [LodyAI/Lody](https://github.com/LodyAI/Lody))
   - `affine`: brownfield `LiveData` + Workbench + Page/Edgeless dual-mode spatial canvas migration (distilled from [toeverything/AFFiNE](https://github.com/toeverything/AFFiNE))
3. **Zero cheating on runtime performance**: Every passing submission must clear strict idle/active HostOps budgets, bounded live node counts (`<= 145`), and a real 333MHz 60fps PSP execution gate.

## `ax333-v1` Leaderboard (`deepseek-flash`, 4 Tasks × 8 Frameworks = 32 Trials)

Settings: `preset=hard` (`phases=3`, `maxTurns=32/phase`, `perf=strict(idle<=1, active<=45, nodes<=145)`, `psp=60fps`, `scaffold=minimal`, `POCKETJS_MINIFY=1`). Failing the PSP gate zeroes the trial score.

| Rank | Framework | AX333 Avg | `affine` (12) | `linear` (12) | `lody` (12) | `clear` (19) | Strict Pass | PSP 60fps | Total Tokens |
|---:|---|---:|---:|---:|---:|---:|:---:|:---:|---:|
| 1 | **React 19** (`react`) | **84.1** | 85.8 (**12/12**) | 85.1 (10/12) | **88.8** (11/12) | **76.8** (18/19) | 1/4 | **4/4** | 31.44M |
| 2 | **SolidJS** (`solid`) | **80.1** | **86.0 (12/12)** | 89.9 (11/12) | 78.4 (11/12) | 66.1 (16/19) | 1/4 | **4/4** | 34.92M |
| 3 | **Effect UI** (`effect-ui`) | **65.3** | 84.5 (**12/12**) | **94.5 (12/12)** | 7.1 (0/12) | 74.9 (18/19) | **2/4** | **4/4** | 33.25M |
| 4 | **Vanilla** (`vanilla`) | **57.3** | 85.1 (**12/12**) | 63.5 (8/12) | 77.9 (11/12) | 2.7 (crash) | 1/4 | **4/4** | 32.34M |
| 5 | **Vue Vapor** (`vue-vapor`) | **47.7** | 83.8 (**12/12**) | 24.7 (6/12, Perf) | 38.8 (11/12, Perf) | 43.6 (18/19, Perf) | 1/4 | **4/4** | 38.69M |
| 6 | **Svelte 5** (`svelte`) | **22.5** | 0.0 (8/12, PSP) | 10.9 (2/12) | 79.1 (11/12) | 0.0 (5/19, PSP) | 0/4 | 2/4 | 30.62M |
| 7 | **Octane** (`octane`) | **18.1** | 9.0 (1/12) | 11.2 (2/12) | 9.3 (1/12) | 42.8 (**19/19**, Perf) | 0/4 | **4/4** | 40.87M |
| 8 | **Angular 22** (`angular`) | **0.0** | 0.0 (**12/12**, PSP) | 0.0 (11/12, PSP) | 0.0 (11/12, PSP) | 0.0 (15/19, PSP) | 0/4 | **0/4** | 27.12M |

## Frontier Model Head-to-Head (`frontier-v1`, 4 Tasks × 4 Frameworks = 16 Trials)

Under a frontier coding model (blinded 3-phase execution, exact same `hard` specs and PSP 333MHz 60fps gate), the framework ranking **flips**:

| Rank | Framework | Gated Avg | Checks Passed | `affine` (12) | `linear` (12) | `lody` (12) | `clear` (19) | Strict Pass | PSP 60fps |
|---:|---|---:|---:|:---:|:---:|:---:|:---:|:---:|:---:|
| 1 | **Effect UI** (`effect-ui`) | **97.1** | **54/55** (98.2%) | **12/12** | **12/12** | **12/12** | 18/19 | **3/4** | **4/4** |
| 2 | **SolidJS** (`solid`) | **95.3** | 53/55 (96.4%) | **12/12** | 11/12 | **12/12** | 18/19 | 2/4 | **4/4** |
| 3 | **React 19** (`react`) | **76.0** | 38/55 (69.1%) | **12/12** | 11/12 | **12/12** | 3/19 | 2/4 | **4/4** |
| 4 | **Svelte 5** (`svelte`) | **69.0** | 49/55 (89.1%) | **12/12** | 11/12 | 10/12 | 16/19 (PSP FAIL) | 1/4 | 3/4 |

Full reports and real PSP 333MHz telemetry: [results/ax333-v1.md](./results/ax333-v1.md) and [results/frontier-v1.md](./results/frontier-v1.md).

## Tasks

| Task | Viewport | Phases | Focus |
|---|---|---|---|
| `clear` | `320×480` | 3 (19 checks) | Gesture choreography (swipe, long-press reorder, pull create/back/clear, two-finger pinch), inline touch keypad, 3.0s virtual Undo, variable-height subtasks, bulk multi-select, `BTN` navigation |
| `linear` | `480×272` | 3 (12 checks) | 60-issue windowed triage workbench, 0ms optimistic updates, concurrent selective rollback (`LIN-2` 503 vs `LIN-1`/`LIN-3`), out-of-order async cancellation, offline queue & reconnect remote delta, Command Palette, Conflict modal, anchored deep scroll, multi-step Undo/Redo, modal hit-blocking |
| `lody` | `480×272` | 3 (12 checks) | Brownfield migration of a `LodyAI/Lody` React+Jotai slice (machine cards, nested session tree, live streaming transcript, collapsible tool card, approval cards, queued sends, diff panel, OS filter, Archive+Undo, batch Approve All, concurrent multi-session streams, auto-draining queue, child sub-tab spawning) |
| `affine` | `480×272` | 3 (12 checks) | Brownfield migration of a `toeverything/AFFiNE` `LiveData` + Workbench + BlockSuite slice (Page blocks + Edgeless spatial canvas bidirectional sync, pan/zoom/card-drag, local-first async sync, Split View, Read-Only guard, Favorites + Comment drawer, CRDT peer merge with local Undo isolation, per-doc view preservation, live same-doc Page↔Edgeless split cross-sync, `BTN.LTRIGGER`/`RTRIGGER`) |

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

# Full 4-task x 8-framework AX333 sweep using the 2D concurrent worker pool
POCKETJS_MINIFY=1 bun run bench -- --task=all --difficulty=hard --concurrency=16 --timeout-min=12 --run-id=ax333-run1 --resume
```

All generated workspaces, transcripts, and reports are written under ignored `.ax333-runs/<run-id>/`.

## Adding Your Framework

AX333 exposes PocketJS's framework-neutral native tree (`@pocketjs/framework/adapter` and `@pocketjs/framework/native-tree`) so any frontend framework can plug in and benchmark itself against the same tasks, model, and 333MHz hardware gate. See [CONTRIBUTING.md](./CONTRIBUTING.md).

## License

MIT — see [LICENSE](./LICENSE).
