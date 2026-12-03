# AX333 DeepSeek-V4.1-Flash Benchmark Results

- **Model**: `deepseek-flash`
- **Run ID**: `ax333-final-deepseek-regraded`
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
| 1 | **Vanilla** (`vanilla`) | **85.8** | 85.8 | 100.0 (22/22) | 91.3 (15/16) | 85.2 (14/16) | 66.7 (11/15) | 62/69 | 4/4 |
| 2 | **Effect UI** (`effect-ui`) | **81.8** | 81.8 | 67.7 (15/22) | 91.3 (15/16) | 87.7 (14/16) | 80.7 (12/15) | 56/69 | 4/4 |
| 3 | **Svelte 5** (`svelte`) | **80.8** | 80.8 | 84.7 (17/22) | 100.0 (16/16) | 38.5 (7/16) | 100.0 (15/15) | 55/69 | 4/4 |
| 4 | **React 19** (`react`) | **80.3** | 92.8 | 88.6 (19/22) | 91.3 (15/16) | 91.4 (15/16) | 50.0 (15/15 PERF↓) | 64/69 | 3/4 |
| 5 | **Angular 22** (`angular`) | **74.5** | 87.0 | 86.4 (20/22) | 91.3 (15/16) | 70.4 (12/16) | 50.0 (15/15 PERF↓) | 62/69 | 3/4 |
| 6 | **Vue Vapor** (`vue-vapor`) | **69.1** | 81.6 | 61.5 (14/22) | 85.8 (14/16) | 79.0 (13/16) | 50.0 (15/15 PERF↓) | 56/69 | 3/4 |
| 7 | **SolidJS** (`solid`) | **51.9** | 75.1 | 46.9 (21/22 PERF↓) | 100.0 (16/16) | 15.1 (3/16) | 45.7 (14/15 PERF↓) | 54/69 | 2/4 |

## 2. 333MHz Physics Leaderboard (PSP Gate ON)

| # | Framework | 333MHz Avg | clear | linear | lody | affine | PSP 60fps | Mean Eval | Mean Work/f | Worst Peak/f | Mean Arena |
|---:|---|---:|---:|---:|---:|---:|:---:|---:|---:|---:|---:|
| 1 | **Vanilla** (`vanilla`) | **85.8** | 100.0 (22/22) | 91.3 (15/16) | 85.2 (14/16) | 66.7 (11/15) | 4/4 | 431 ms (4/4) | 7.19 ms | 32.70 ms | 0.20 MB |
| 2 | **Svelte 5** (`svelte`) | **62.6** | 84.7 (17/22) | 100.0 (16/16) | 38.5 (7/16) | 27.2 (15/15 PSP↓) | 3/4 | 863 ms (4/4) | 14.74 ms | 67.82 ms | 0.37 MB |
| 3 | **Effect UI** (`effect-ui`) | **59.4** | 67.7 (15/22) | 90.9 (15/16 PSP↓) | 73.7 (14/16 PSP↓) | 5.4 (12/15 PSP↓) | 1/4 | 6828 ms (4/4) | 28.88 ms | 126.23 ms | 1.05 MB |
| 4 | **Vue Vapor** (`vue-vapor`) | **57.3** | 61.5 (14/22) | 85.8 (14/16) | 79.0 (13/16) | 3.0 (15/15 PSP↓) | 3/4 | 1185 ms (4/4) | 22.03 ms | 179.28 ms | 0.53 MB |
| 5 | **React 19** (`react`) | **56.8** | 88.6 (19/22) | 68.0 (15/16 PSP↓) | 61.9 (15/16 PSP↓) | 8.7 (15/15 PSP↓) | 1/4 | 989 ms (4/4) | 20.85 ms | 78.18 ms | 0.48 MB |
| 6 | **SolidJS** (`solid`) | **46.9** | 46.9 (21/22 PERF↓) | 100.0 (16/16) | 15.1 (3/16) | 25.8 (14/15 PSP↓) | 3/4 | 540 ms (4/4) | 11.30 ms | 49.47 ms | 0.23 MB |
| 7 | **Angular 22** (`angular`) | **0.0** | 0.0 (20/22 PSP↓) | 0.0 (15/16 PSP↓) | 0.0 (12/16 PSP↓) | 0.0 (15/15 PSP↓) | 0/4 | — (0/4) | — | — | — |

## 3. Token Efficiency Leaderboard (Lower Cost per Point Is Better)

| # | Framework | Output | Uncached In | Cache Read | Total Tokens | kTok / Modern Pt | kTok / 333MHz Pt | kOut / Check |
|---:|---|---:|---:|---:|---:|---:|---:|---:|
| 1 | **React 19** (`react`) | 0.58M | 0.33M | 48.34M | **49.25M** | **613k** | 867k | 9.1k |
| 2 | **Svelte 5** (`svelte`) | 0.70M | 0.23M | 50.50M | **51.43M** | **636k** | 822k | 12.7k |
| 3 | **Effect UI** (`effect-ui`) | 0.60M | 0.37M | 52.61M | **53.58M** | **655k** | 902k | 10.7k |
| 4 | **Vanilla** (`vanilla`) | 0.69M | 0.32M | 58.25M | **59.26M** | **691k** | 691k | 11.1k |
| 5 | **Angular 22** (`angular`) | 0.64M | 0.35M | 55.54M | **56.53M** | **759k** | ∞ | 10.4k |
| 6 | **SolidJS** (`solid`) | 0.66M | 0.34M | 53.33M | **54.34M** | **1047k** | 1159k | 12.3k |
| 7 | **Vue Vapor** (`vue-vapor`) | 0.82M | 0.44M | 71.59M | **72.84M** | **1054k** | 1271k | 14.6k |
| — | **Total (28 trials)** | **4.69M** | **2.38M** | **390.16M** (98.2%) | **397.23M** | — | — | — |

## 4. Pairwise Task Correlation (Pearson r across 7 frameworks, 333MHz Physics Scores)

| | clear | linear | lody | affine |
|---|---:|---:|---:|---:|
| clear | 1.00 | 0.75 | 0.77 | 0.58 |
| linear | 0.75 | 1.00 | 0.53 | 0.45 |
| lody | 0.77 | 0.53 | 1.00 | 0.30 |
| affine | 0.58 | 0.45 | 0.30 | 1.00 |

## 5. Per-Task Telemetry Breakdown

| Task | Framework | Checks | Perf Gate | PSP 60fps | Cold Eval | Avg Work/f | Peak Work/f | Arena | Failure Detail |
|---|---|---:|:---:|:---:|---:|---:|---:|---:|---|
| `clear` | SolidJS | 21/22 | FAIL | PASS | 487 ms | 2.78 ms | 22.76 ms | 0.23 MB | liveNodes=151 > 145 |
| `clear` | Vue Vapor | 14/22 | PASS | PASS | 1210 ms | 2.23 ms | 24.68 ms | 0.56 MB | — |
| `clear` | Svelte 5 | 17/22 | PASS | PASS | 789 ms | 2.17 ms | 22.28 ms | 0.37 MB | — |
| `clear` | Effect UI | 15/22 | PASS | PASS | 6817 ms | 4.67 ms | 31.34 ms | 1.07 MB | — |
| `clear` | Vanilla | 22/22 | PASS | PASS | 400 ms | 2.16 ms | 22.30 ms | 0.24 MB | — |
| `clear` | React 19 | 19/22 | PASS | PASS | 955 ms | 5.07 ms | 28.77 ms | 0.50 MB | — |
| `clear` | Angular 22 | 20/22 | PASS | FAIL | — | — | — | — | PocketJS-bench.jsonl was empty |
| `linear` | SolidJS | 16/16 | PASS | PASS | 590 ms | 7.25 ms | 27.54 ms | 0.22 MB | — |
| `linear` | Vue Vapor | 14/16 | PASS | PASS | 1242 ms | 6.32 ms | 27.47 ms | 0.52 MB | — |
| `linear` | Svelte 5 | 16/16 | PASS | PASS | 909 ms | 6.93 ms | 38.05 ms | 0.37 MB | — |
| `linear` | Effect UI | 15/16 | PASS | FAIL | 6897 ms | 10.16 ms | 45.17 ms | 1.04 MB | max_work_us=45168 > 45000us (interactive frame hitch) |
| `linear` | Vanilla | 15/16 | PASS | PASS | 479 ms | 6.50 ms | 27.70 ms | 0.19 MB | — |
| `linear` | React 19 | 15/16 | PASS | FAIL | 1034 ms | 10.25 ms | 60.38 ms | 0.47 MB | max_work_us=60379 > 45000us (interactive frame hitch) |
| `linear` | Angular 22 | 15/16 | PASS | FAIL | — | — | — | — | PocketJS-bench.jsonl was empty |
| `lody` | SolidJS | 3/16 | PASS | PASS | 516 ms | 8.30 ms | 27.94 ms | 0.22 MB | — |
| `lody` | Vue Vapor | 13/16 | PASS | PASS | 1166 ms | 9.20 ms | 30.60 ms | 0.52 MB | — |
| `lody` | Svelte 5 | 7/16 | PASS | PASS | 872 ms | 9.16 ms | 41.55 ms | 0.37 MB | — |
| `lody` | Effect UI | 14/16 | PASS | FAIL | 6762 ms | 11.91 ms | 53.55 ms | 1.04 MB | max_work_us=53546 > 45000us (interactive frame hitch) |
| `lody` | Vanilla | 14/16 | PASS | PASS | 426 ms | 8.94 ms | 30.40 ms | 0.19 MB | — |
| `lody` | React 19 | 15/16 | PASS | FAIL | 964 ms | 12.70 ms | 66.44 ms | 0.47 MB | max_work_us=66435 > 45000us (interactive frame hitch) |
| `lody` | Angular 22 | 12/16 | PASS | FAIL | — | — | — | — | PocketJS-bench.jsonl was empty |
| `affine` | SolidJS | 14/15 | FAIL | FAIL | 568 ms | 26.85 ms | 49.47 ms | 0.23 MB | avg_work_us=26851 > 16667us (missed 60fps); max_work_us=49467 > 45000us (interactive frame hitch) |
| `affine` | Vue Vapor | 15/15 | FAIL | FAIL | 1122 ms | 70.38 ms | 179.28 ms | 0.51 MB | avg_work_us=70380 > 16667us (missed 60fps); max_work_us=179277 > 45000us (interactive frame hitch) |
| `affine` | Svelte 5 | 15/15 | PASS | FAIL | 881 ms | 40.71 ms | 67.82 ms | 0.38 MB | avg_work_us=40708 > 16667us (missed 60fps); max_work_us=67823 > 45000us (interactive frame hitch) |
| `affine` | Effect UI | 12/15 | PASS | FAIL | 6836 ms | 88.76 ms | 126.23 ms | 1.04 MB | avg_work_us=88764 > 16667us (missed 60fps); max_work_us=126233 > 45000us (interactive frame hitch) |
| `affine` | Vanilla | 11/15 | PASS | PASS | 420 ms | 11.14 ms | 32.70 ms | 0.20 MB | — |
| `affine` | React 19 | 15/15 | FAIL | FAIL | 1004 ms | 55.39 ms | 78.18 ms | 0.47 MB | avg_work_us=55394 > 16667us (missed 60fps); max_work_us=78177 > 45000us (interactive frame hitch) |
| `affine` | Angular 22 | 15/15 | FAIL | FAIL | — | — | — | — | PocketJS-bench.jsonl was empty |
