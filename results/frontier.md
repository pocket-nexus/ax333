# AX333 Frontier Benchmark Results

- **Model**: `gemini-4-neon-high`
- **Run ID**: `ax333-final-frontier-regraded`
- **Harness**: Antigravity workflow (`self` isolated 3-phase turns)
- **Matrix**: 7 frameworks × 4 blinded 3-phase tasks (`clear`, `linear`, `lody`, `affine` pure Edgeless) = 28 trials
- **Difficulty**: `preset=hard`, `idleOps<=1/f`, `activeOps<=25/f`, `liveNodes<=145`, `POCKETJS_MINIFY=1`
- **PSP 333MHz Measurement**: Executed in **PPSSPPHeadless** (333MHz MIPS R4000 / QuickJS) under a 10-button interactive input sequence (60fps target: `avg_work_us <= 16.67ms`, `max_work_us <= 45.00ms`, `arena_bump_bytes <= 8MB`).
- **Scoring Modes**:
  - **Modern Hardware (PSP OFF)**: `modernPct = perfPass ? rawPct : rawPct * 0.5` (functional correctness + host perf hygiene, zero 333MHz penalty).
  - **333MHz Physics (PSP ON)**: `physics333Pct = modernPct * min(1, 16.67/avg_ms) * min(1, 45/peak_ms) * min(1, 8MB/arena)` (`0` if app fails to boot or times out in PPSSPPHeadless).

## 1. Modern Hardware Leaderboard (PSP Gate OFF)

| # | Framework | Modern Avg | Raw Avg | clear | linear | lody | affine | Checks | Perf Gate |
|---:|---|---:|---:|---:|---:|---:|---:|---:|:---:|
| 1 | **SolidJS** (`solid`) | **100.0** | 100.0 | 100.0 (22/22) | 100.0 (16/16) | 100.0 (16/16) | 100.0 (15/15) | 69/69 | 4/4 |
| 2 | **Effect UI** (`effect-ui`) | **100.0** | 100.0 | 100.0 (22/22) | 100.0 (16/16) | 100.0 (16/16) | 100.0 (15/15) | 69/69 | 4/4 |
| 3 | **Svelte 5** (`svelte`) | **89.9** | 89.9 | 59.8 (14/22) | 100.0 (16/16) | 100.0 (16/16) | 100.0 (15/15) | 61/69 | 4/4 |
| 4 | **React 19** (`react`) | **84.7** | 97.2 | 88.9 (20/22) | 100.0 (16/16) | 100.0 (16/16) | 50.0 (15/15 PERF↓) | 67/69 | 3/4 |
| 5 | **Vanilla** (`vanilla`) | **81.1** | 93.6 | 87.4 (18/22) | 100.0 (16/16) | 86.9 (14/16) | 50.0 (15/15 PERF↓) | 63/69 | 3/4 |
| 6 | **Vue Vapor** (`vue-vapor`) | **73.6** | 97.2 | 44.4 (20/22 PERF↓) | 100.0 (16/16) | 100.0 (16/16) | 50.0 (15/15 PERF↓) | 67/69 | 2/4 |
| 7 | **Angular 22** (`angular`) | **62.5** | 75.0 | 0.0 (0/22 ERR) | 100.0 (16/16) | 100.0 (16/16) | 50.0 (15/15 PERF↓) | 47/69 | 2/4 |

## 2. 333MHz Physics Leaderboard (PSP Gate ON)

| # | Framework | 333MHz Avg | clear | linear | lody | affine | PSP 60fps | Mean Eval | Mean Work/f | Worst Peak/f | Mean Arena |
|---:|---|---:|---:|---:|---:|---:|:---:|---:|---:|---:|---:|
| 1 | **SolidJS** (`solid`) | **100.0** | 100.0 (22/22) | 100.0 (16/16) | 100.0 (16/16) | 100.0 (15/15) | 4/4 | 561 ms (4/4) | 8.82 ms | 43.04 ms | 0.24 MB |
| 2 | **Vanilla** (`vanilla`) | **81.1** | 87.4 (18/22) | 100.0 (16/16) | 86.9 (14/16) | 50.0 (15/15 PERF↓) | 4/4 | 509 ms (4/4) | 7.70 ms | 37.39 ms | 0.21 MB |
| 3 | **Svelte 5** (`svelte`) | **71.3** | 59.8 (14/22) | 100.0 (16/16) | 100.0 (16/16) | 25.4 (15/15 PSP↓) | 3/4 | 888 ms (4/4) | 15.99 ms | 68.77 ms | 0.37 MB |
| 4 | **Vue Vapor** (`vue-vapor`) | **69.2** | 44.4 (20/22 PERF↓) | 100.0 (16/16) | 100.0 (16/16) | 32.2 (15/15 PSP↓) | 3/4 | 1123 ms (4/4) | 10.37 ms | 55.61 ms | 0.53 MB |
| 5 | **React 19** (`react`) | **62.6** | 88.9 (20/22) | 69.4 (16/16 PSP↓) | 76.6 (16/16 PSP↓) | 15.4 (15/15 PSP↓) | 1/4 | 1015 ms (4/4) | 13.74 ms | 89.28 ms | 0.48 MB |
| 6 | **Effect UI** (`effect-ui`) | **55.8** | 35.4 (22/22 PSP↓) | 90.5 (16/16 PSP↓) | 77.0 (16/16 PSP↓) | 20.1 (15/15 PSP↓) | 0/4 | 6887 ms (4/4) | 20.15 ms | 126.97 ms | 1.06 MB |
| 7 | **Angular 22** (`angular`) | **0.0** | 0.0 (0/22 ERR) | 0.0 (16/16 PSP↓) | 0.0 (16/16 PSP↓) | 0.0 (15/15 PSP↓) | 0/4 | — (0/4) | — | — | — |

## 3. Token Efficiency Leaderboard (Lower Cost per Point Is Better)

| # | Framework | Output | Uncached In | Cache Read | Total Tokens | kTok / Modern Pt | kTok / 333MHz Pt | kOut / Check |
|---:|---|---:|---:|---:|---:|---:|---:|---:|
| 1 | **React 19** (`react`) | 0.47M | 0.90M | 10.56M | **11.93M** | **141k** | 191k | 7.0k |
| 2 | **SolidJS** (`solid`) | 0.44M | 0.88M | 12.99M | **14.31M** | **143k** | 143k | 6.4k |
| 3 | **Svelte 5** (`svelte`) | 0.50M | 1.03M | 15.05M | **16.58M** | **184k** | 232k | 8.2k |
| 4 | **Vanilla** (`vanilla`) | 0.53M | 0.92M | 14.33M | **15.78M** | **195k** | 195k | 8.4k |
| 5 | **Angular 22** (`angular`) | 0.48M | 0.86M | 11.54M | **12.89M** | **206k** | ∞ | 10.3k |
| 6 | **Vue Vapor** (`vue-vapor`) | 0.52M | 0.90M | 14.72M | **16.14M** | **219k** | 233k | 7.8k |
| 7 | **Effect UI** (`effect-ui`) | 0.56M | 1.07M | 21.09M | **22.72M** | **227k** | 407k | 8.0k |
| — | **Total (28 trials)** | **3.51M** | **6.57M** | **100.27M** (90.9%) | **110.35M** | — | — | — |

## 4. Pairwise Task Correlation (Pearson r across 7 frameworks, 333MHz Physics Scores)

| | clear | linear | lody | affine |
|---|---:|---:|---:|---:|
| clear | 1.00 | 0.66 | 0.71 | 0.71 |
| linear | 0.66 | 1.00 | 0.98 | 0.58 |
| lody | 0.71 | 0.98 | 1.00 | 0.58 |
| affine | 0.71 | 0.58 | 0.58 | 1.00 |

## 5. Per-Task Telemetry Breakdown

| Task | Framework | Checks | Perf Gate | PSP 60fps | Cold Eval | Avg Work/f | Peak Work/f | Arena | Failure Detail |
|---|---|---:|:---:|:---:|---:|---:|---:|---:|---|
| `clear` | SolidJS | 22/22 | PASS | PASS | 519 ms | 2.76 ms | 22.21 ms | 0.25 MB | — |
| `clear` | Vue Vapor | 20/22 | FAIL | PASS | 1038 ms | 2.79 ms | 22.45 ms | 0.55 MB | gestureOps=38.1/f > 25/f; liveNodes=147 > 145 |
| `clear` | Svelte 5 | 14/22 | PASS | PASS | 838 ms | 3.13 ms | 22.34 ms | 0.40 MB | — |
| `clear` | Effect UI | 22/22 | PASS | FAIL | 6893 ms | 5.77 ms | 126.97 ms | 1.11 MB | max_work_us=126974 > 45000us (interactive frame hitch) |
| `clear` | Vanilla | 18/22 | PASS | PASS | 530 ms | 2.01 ms | 22.01 ms | 0.25 MB | — |
| `clear` | React 19 | 20/22 | PASS | PASS | 974 ms | 3.73 ms | 22.19 ms | 0.49 MB | — |
| `clear` | Angular 22 | 0/22 | FAIL | FAIL | — | — | — | — | runtime/build boot error |
| `linear` | SolidJS | 16/16 | PASS | PASS | 606 ms | 7.05 ms | 27.56 ms | 0.23 MB | — |
| `linear` | Vue Vapor | 16/16 | PASS | PASS | 1178 ms | 7.94 ms | 27.95 ms | 0.51 MB | — |
| `linear` | Svelte 5 | 16/16 | PASS | PASS | 921 ms | 7.35 ms | 27.76 ms | 0.37 MB | — |
| `linear` | Effect UI | 16/16 | PASS | FAIL | 7011 ms | 11.24 ms | 49.74 ms | 1.05 MB | max_work_us=49743 > 45000us (interactive frame hitch) |
| `linear` | Vanilla | 16/16 | PASS | PASS | 525 ms | 6.43 ms | 27.53 ms | 0.19 MB | — |
| `linear` | React 19 | 16/16 | PASS | FAIL | 1061 ms | 11.56 ms | 64.83 ms | 0.47 MB | max_work_us=64835 > 45000us (interactive frame hitch) |
| `linear` | Angular 22 | 16/16 | PASS | FAIL | — | — | — | — | PocketJS-bench.jsonl was empty |
| `lody` | SolidJS | 16/16 | PASS | PASS | 531 ms | 9.30 ms | 29.68 ms | 0.22 MB | — |
| `lody` | Vue Vapor | 16/16 | PASS | PASS | 1099 ms | 9.80 ms | 33.90 ms | 0.51 MB | — |
| `lody` | Svelte 5 | 16/16 | PASS | PASS | 885 ms | 10.49 ms | 43.88 ms | 0.36 MB | — |
| `lody` | Effect UI | 16/16 | PASS | FAIL | 6799 ms | 13.22 ms | 58.41 ms | 1.03 MB | max_work_us=58412 > 45000us (interactive frame hitch) |
| `lody` | Vanilla | 14/16 | PASS | PASS | 512 ms | 7.39 ms | 28.27 ms | 0.18 MB | — |
| `lody` | React 19 | 16/16 | PASS | FAIL | 976 ms | 12.35 ms | 58.71 ms | 0.47 MB | max_work_us=58711 > 45000us (interactive frame hitch) |
| `lody` | Angular 22 | 16/16 | PASS | FAIL | — | — | — | — | PocketJS-bench.jsonl was empty |
| `affine` | SolidJS | 15/15 | PASS | PASS | 586 ms | 16.18 ms | 43.04 ms | 0.25 MB | — |
| `affine` | Vue Vapor | 15/15 | FAIL | FAIL | 1177 ms | 20.96 ms | 55.61 ms | 0.53 MB | avg_work_us=20956 > 16667us (missed 60fps); max_work_us=55609 > 45000us (interactive frame hitch) |
| `affine` | Svelte 5 | 15/15 | PASS | FAIL | 909 ms | 42.97 ms | 68.77 ms | 0.37 MB | avg_work_us=42971 > 16667us (missed 60fps); max_work_us=68770 > 45000us (interactive frame hitch) |
| `affine` | Effect UI | 15/15 | PASS | FAIL | 6845 ms | 50.36 ms | 74.07 ms | 1.05 MB | avg_work_us=50362 > 16667us (missed 60fps); max_work_us=74074 > 45000us (interactive frame hitch) |
| `affine` | Vanilla | 15/15 | FAIL | PASS | 470 ms | 14.99 ms | 37.39 ms | 0.21 MB | liveNodes=163 > 145 |
| `affine` | React 19 | 15/15 | FAIL | FAIL | 1050 ms | 27.32 ms | 89.28 ms | 0.49 MB | avg_work_us=27323 > 16667us (missed 60fps); max_work_us=89285 > 45000us (interactive frame hitch) |
| `affine` | Angular 22 | 15/15 | FAIL | FAIL | — | — | — | — | PocketJS-bench.jsonl was empty |
