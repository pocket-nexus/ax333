# AX333 MiniMax-M4 Benchmark Results

- **Model**: `MiniMax-M4` (`thinking=high`)
- **Run ID**: `ax333-minimax-m4`
- **Harness**: `pi` (`@earendil-works/pi-coding-agent`, isolated 3-phase turns)
- **Matrix**: 7 frameworks × 4 blinded 3-phase tasks (`clear`, `linear`, `lody`, `affine` pure Edgeless) = 28 trials
- **Difficulty**: `preset=hard`, `idleOps<=1/f`, `activeOps<=25/f`, `liveNodes<=145`, `POCKETJS_MINIFY=1`
- **PSP 333MHz Measurement**: Executed in **PPSSPPHeadless** (333MHz MIPS R4000 / QuickJS) under a 10-button interactive input sequence (60fps target: `avg_work_us <= 16.67ms`, `max_work_us <= 45.00ms`, `arena_bump_bytes <= 8MB`).
- **Scoring Modes**:
  - **Modern Hardware (PSP OFF)**: `modernPct = perfPass ? rawPct : rawPct * 0.5` (functional correctness + host perf hygiene, zero 333MHz penalty).
  - **333MHz Physics (PSP ON)**: `physics333Pct = modernPct * min(1, 16.67/avg_ms) * min(1, 45/peak_ms) * min(1, 8MB/arena)` (`0` if app fails to boot or times out in PPSSPPHeadless).

## 1. Modern Hardware Leaderboard (PSP Gate OFF)

| # | Framework | Modern Avg | Raw Avg | clear | linear | lody | affine | Checks | Perf Gate |
|---:|---|---:|---:|---:|---:|---:|---:|---:|:---:|
| 1 | **Vanilla** (`vanilla`) | **87.1** | 87.1 | 86.9 (19/22) | 91.3 (15/16) | 87.7 (14/16) | 82.7 (13/15) | 61/69 | 4/4 |
| 2 | **SolidJS** (`solid`) | **84.4** | 84.4 | 88.9 (20/22) | 79.5 (13/16) | 81.2 (13/16) | 88.1 (13/15) | 59/69 | 4/4 |
| 3 | **Effect UI** (`effect-ui`) | **79.3** | 90.7 | 80.2 (19/22) | 91.3 (15/16) | 100.0 (16/16) | 45.7 (14/15 PERF↓) | 64/69 | 3/4 |
| 4 | **Angular 22** (`angular`) | **76.5** | 86.9 | 91.4 (21/22) | 91.3 (15/16) | 81.2 (13/16) | 42.0 (13/15 PERF↓) | 62/69 | 3/4 |
| 5 | **Svelte 5** (`svelte`) | **60.0** | 68.6 | 36.8 (12/22) | 93.8 (15/16) | 75.3 (12/16) | 34.2 (10/15 PERF↓) | 49/69 | 3/4 |
| 6 | **React 19** (`react`) | **55.3** | 66.7 | 0.0 (0/22 ERR) | 85.8 (14/16) | 89.9 (14/16) | 45.7 (14/15 PERF↓) | 42/69 | 2/4 |
| 7 | **Vue Vapor** (`vue-vapor`) | **45.2** | 45.2 | 91.4 (21/22) | 85.8 (14/16) | 3.7 (1/16) | 0.0 (0/15) | 36/69 | 4/4 |

## 2. 333MHz Physics Leaderboard (PSP Gate ON)

| # | Framework | 333MHz Avg | clear | linear | lody | affine | PSP 60fps | Mean Eval | Mean Work/f | Worst Peak/f | Mean Arena |
|---:|---|---:|---:|---:|---:|---:|:---:|---:|---:|---:|---:|
| 1 | **Vanilla** (`vanilla`) | **87.1** | 86.9 (19/22) | 91.3 (15/16) | 87.7 (14/16) | 82.7 (13/15) | 4/4 | 452 ms (4/4) | 7.54 ms | 34.74 ms | 0.20 MB |
| 2 | **SolidJS** (`solid`) | **76.2** | 88.9 (20/22) | 79.5 (13/16) | 81.2 (13/16) | 55.3 (13/15 PSP↓) | 3/4 | 544 ms (4/4) | 10.80 ms | 51.01 ms | 0.23 MB |
| 3 | **Svelte 5** (`svelte`) | **54.2** | 36.8 (12/22) | 93.8 (15/16) | 75.3 (12/16) | 11.1 (10/15 PSP↓) | 3/4 | 854 ms (4/4) | 14.79 ms | 61.99 ms | 0.37 MB |
| 4 | **Effect UI** (`effect-ui`) | **50.0** | 80.2 (19/22) | 85.6 (15/16 PSP↓) | 28.8 (16/16 PSP↓) | 5.4 (14/15 PSP↓) | 1/4 | 7420 ms (4/4) | 23.87 ms | 146.04 ms | 1.09 MB |
| 5 | **Vue Vapor** (`vue-vapor`) | **45.2** | 91.4 (21/22) | 85.8 (14/16) | 3.7 (1/16) | 0.0 (0/15) | 4/4 | 957 ms (4/4) | 4.91 ms | 30.20 ms | 0.47 MB |
| 6 | **React 19** (`react`) | **36.7** | 0.0 (0/22 ERR) | 60.7 (14/16 PSP↓) | 53.4 (14/16 PSP↓) | 32.9 (14/15 PSP↓) | 0/4 | 1029 ms (3/4) | 12.45 ms | 75.77 ms | 0.49 MB |
| 7 | **Angular 22** (`angular`) | **0.0** | 0.0 (21/22 PSP↓) | 0.0 (15/16 PSP↓) | 0.0 (13/16 PSP↓) | 0.0 (13/15 PSP↓) | 0/4 | — (0/4) | — | — | — |

## 3. Token Efficiency Leaderboard (Lower Cost per Point Is Better)

| # | Framework | Output | Uncached In | Cache Read | Total Tokens | kTok / Modern Pt | kTok / 333MHz Pt | kOut / Check |
|---:|---|---:|---:|---:|---:|---:|---:|---:|
| 1 | **Vanilla** (`vanilla`) | 0.47M | 0.22M | 32.02M | **32.71M** | **376k** | 376k | 7.7k |
| 2 | **SolidJS** (`solid`) | 0.51M | 0.20M | 38.14M | **38.85M** | **460k** | 510k | 8.6k |
| 3 | **Angular 22** (`angular`) | 0.60M | 0.24M | 40.44M | **41.27M** | **540k** | ∞ | 9.6k |
| 4 | **React 19** (`react`) | 0.52M | 0.16M | 31.64M | **32.32M** | **584k** | 881k | 12.3k |
| 5 | **Effect UI** (`effect-ui`) | 0.50M | 0.33M | 46.48M | **47.31M** | **597k** | 946k | 7.9k |
| 6 | **Svelte 5** (`svelte`) | 0.56M | 0.27M | 45.43M | **46.26M** | **771k** | 853k | 11.3k |
| 7 | **Vue Vapor** (`vue-vapor`) | 0.57M | 0.28M | 49.02M | **49.88M** | **1103k** | 1103k | 15.9k |
| — | **Total (28 trials)** | **3.72M** | **1.71M** | **283.17M** (98.1%) | **288.59M** | — | — | — |

## 4. Pairwise Task Correlation (Pearson r across 7 frameworks, 333MHz Physics Scores)

| | clear | linear | lody | affine |
|---|---:|---:|---:|---:|
| clear | 1.00 | 0.71 | 0.23 | 0.33 |
| linear | 0.71 | 1.00 | 0.57 | 0.34 |
| lody | 0.23 | 0.57 | 1.00 | 0.80 |
| affine | 0.33 | 0.34 | 0.80 | 1.00 |

## 5. Per-Task Telemetry Breakdown

| Task | Framework | Checks | Perf Gate | PSP 60fps | Cold Eval | Avg Work/f | Peak Work/f | Arena | Failure Detail |
|---|---|---:|:---:|:---:|---:|---:|---:|---:|---|
| `clear` | SolidJS | 20/22 | PASS | PASS | 482 ms | 2.77 ms | 22.20 ms | 0.23 MB | — |
| `clear` | Vue Vapor | 21/22 | PASS | PASS | 1054 ms | 2.77 ms | 25.14 ms | 0.51 MB | — |
| `clear` | Svelte 5 | 12/22 | PASS | PASS | 813 ms | 2.92 ms | 22.69 ms | 0.38 MB | — |
| `clear` | Effect UI | 19/22 | PASS | PASS | 6891 ms | 3.89 ms | 22.27 ms | 1.07 MB | — |
| `clear` | Vanilla | 19/22 | PASS | PASS | 487 ms | 2.02 ms | 22.05 ms | 0.23 MB | — |
| `clear` | React 19 | 0/22 | FAIL | FAIL | — | — | — | — | runtime/build boot error |
| `clear` | Angular 22 | 21/22 | PASS | FAIL | — | — | — | — | PocketJS-bench.jsonl was empty |
| `linear` | SolidJS | 13/16 | PASS | PASS | 584 ms | 6.77 ms | 27.52 ms | 0.22 MB | — |
| `linear` | Vue Vapor | 14/16 | PASS | PASS | 1081 ms | 6.95 ms | 27.22 ms | 0.48 MB | — |
| `linear` | Svelte 5 | 15/16 | PASS | PASS | 890 ms | 7.19 ms | 27.79 ms | 0.36 MB | — |
| `linear` | Effect UI | 15/16 | PASS | FAIL | 9140 ms | 10.03 ms | 47.99 ms | 1.22 MB | max_work_us=47990 > 45000us (interactive frame hitch) |
| `linear` | Vanilla | 15/16 | PASS | PASS | 460 ms | 5.93 ms | 27.46 ms | 0.19 MB | — |
| `linear` | React 19 | 14/16 | PASS | FAIL | 1049 ms | 11.49 ms | 63.55 ms | 0.48 MB | max_work_us=63551 > 45000us (interactive frame hitch) |
| `linear` | Angular 22 | 15/16 | PASS | FAIL | — | — | — | — | PocketJS-bench.jsonl was empty |
| `lody` | SolidJS | 13/16 | PASS | PASS | 537 ms | 10.21 ms | 33.27 ms | 0.21 MB | — |
| `lody` | Vue Vapor | 1/16 | PASS | PASS | 1010 ms | 8.30 ms | 30.20 ms | 0.46 MB | — |
| `lody` | Svelte 5 | 12/16 | PASS | PASS | 827 ms | 11.70 ms | 37.76 ms | 0.36 MB | — |
| `lody` | Effect UI | 16/16 | PASS | FAIL | 6818 ms | 17.81 ms | 146.04 ms | 1.04 MB | avg_work_us=17813 > 16667us (missed 60fps); max_work_us=146038 > 45000us (interactive frame hitch) |
| `lody` | Vanilla | 14/16 | PASS | PASS | 463 ms | 9.47 ms | 32.56 ms | 0.18 MB | — |
| `lody` | React 19 | 14/16 | PASS | FAIL | 999 ms | 12.76 ms | 75.77 ms | 0.48 MB | max_work_us=75771 > 45000us (interactive frame hitch) |
| `lody` | Angular 22 | 13/16 | PASS | FAIL | — | — | — | — | PocketJS-bench.jsonl was empty |
| `affine` | SolidJS | 13/15 | PASS | FAIL | 573 ms | 23.45 ms | 51.01 ms | 0.25 MB | avg_work_us=23452 > 16667us (missed 60fps); max_work_us=51011 > 45000us (interactive frame hitch) |
| `affine` | Vue Vapor | 0/15 | PASS | PASS | 683 ms | 1.61 ms | 21.13 ms | 0.43 MB | — |
| `affine` | Svelte 5 | 10/15 | FAIL | FAIL | 886 ms | 37.34 ms | 61.99 ms | 0.37 MB | avg_work_us=37344 > 16667us (missed 60fps); max_work_us=61987 > 45000us (interactive frame hitch) |
| `affine` | Effect UI | 14/15 | FAIL | FAIL | 6833 ms | 63.76 ms | 99.48 ms | 1.04 MB | avg_work_us=63764 > 16667us (missed 60fps); max_work_us=99476 > 45000us (interactive frame hitch) |
| `affine` | Vanilla | 13/15 | PASS | PASS | 400 ms | 12.75 ms | 34.74 ms | 0.21 MB | — |
| `affine` | React 19 | 14/15 | FAIL | FAIL | 1038 ms | 13.09 ms | 62.48 ms | 0.50 MB | max_work_us=62481 > 45000us (interactive frame hitch) |
| `affine` | Angular 22 | 13/15 | FAIL | FAIL | — | — | — | — | PocketJS-bench.jsonl was empty |
