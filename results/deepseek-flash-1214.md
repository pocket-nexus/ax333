# AX333 DeepSeek-V4.1-Flash (`1214`, n=3) vs `1017` Benchmark Results

- **Model**: `deepseek-flash` (`DeepSeek-V4.1-Flash`, API badge **`1214`**)
- **Runs (`n=3`, 96 trials total)**:
  - `ax333-deepseek-flash-1214` (r1)
  - `ax333-deepseek-flash-1214-r2` (r2)
  - `ax333-deepseek-flash-1214-r3` (r3)
- **Baseline**: `DeepSeek-V4.1-Flash (1017)` (`results/deepseek-flash.md` + `results/rezor-deepseek.md`)
- **Protocol**: Strictly identical apples-to-apples (`preset=hard`, 3 phases × 40 turns, `idleOps<=1/f`, `activeOps<=25/f`, `liveNodes<=145`, `psp=60fps`, `POCKETJS_MINIFY=1`, zero guide/infra/grader edits).

## 1. 333MHz Physics Leaderboard (`1214` n=3 Mean ± SD vs `1017`)

| # | Framework | 1214 333MHz (n=3) | 1017 | Δ | Per-Rep (r1 / r2 / r3) | PSP 60fps | Avg Checks | Mean Tokens (1017) |
|---:|---|---:|---:|---:|---|:---:|---:|---:|
| 1 | **Vanilla** (`vanilla`) | **84.2 ± 6.4** | 85.8 | -1.6 | 93.2 / 80.7 / 78.7 | **12/12** | 63.7/69 | 54.3M (59.3M) |
| 2 | **Rezor** (`rezor`) | **83.7 ± 7.8** | 84.9 | -1.2 | 81.7 / 94.1 / 75.4 | **12/12** | 62.3/69 | 53.7M (52.5M) |
| 3 | **SolidJS** (`solid`) | **65.4 ± 8.3** | 46.9 | **+18.5** | 59.5 / 77.3 / 59.6 | 9/12 | 59.0/69 | 46.0M (54.3M) |
| 4 | **React 19** (`react`) | **64.1 ± 2.3** | 56.8 | **+7.3** | 61.5 / 63.6 / 67.1 | 3/12 | **67.0/69** | 45.9M (49.3M) |
| 5 | **Effect UI** (`effect-ui`) | **58.8 ± 11.6** | 59.4 | -0.6 | 72.7 / 44.2 / 59.4 | 3/12 | 57.7/69 | 45.4M (53.6M) |
| 6 | **Svelte 5** (`svelte`) | **54.6 ± 14.8** | 62.6 | -8.0 | 40.6 / 75.1 / 48.2 | 8/12 | 48.3/69 | 52.8M (51.4M) |
| 7 | **Vue Vapor** (`vue-vapor`) | **41.8 ± 17.8** | 57.3 | -15.5 | 17.5 / 48.0 / 59.8 | 8/12 | 53.3/69 | 53.8M (72.8M) |
| 8 | **Angular 22** (`angular`) | **0.0 ± 0.0** | 0.0 | +0.0 | 0.0 / 0.0 / 0.0 | 0/12 | 57.0/69 | 57.6M (56.5M) |

## 2. Modern Hardware Leaderboard (`1214` n=3 Mean vs `1017`)

| # | Framework | 1214 Modern (n=3) | 1017 | Δ | 1214 Raw (n=3) | 1017 Raw | Δ Raw | Perf Gate |
|---:|---|---:|---:|---:|---:|---:|---:|:---:|
| 1 | **React 19** (`react`) | **88.5** | 80.3 | **+8.2** | **96.5** | 92.8 | +3.7 | 10/12 |
| 2 | **Vanilla** (`vanilla`) | **84.2** | 85.8 | -1.6 | **91.3** | 85.8 | **+5.5** | 10/12 |
| 3 | **Rezor** (`rezor`) | **83.7** | 84.9 | -1.2 | **89.1** | 84.9 | **+4.2** | 10/12 |
| 4 | **Effect UI** (`effect-ui`) | **78.2** | 81.8 | -3.6 | 80.7 | 81.8 | -1.1 | 11/12 |
| 5 | **Angular 22** (`angular`) | **72.7** | 74.5 | -1.8 | 83.3 | 87.0 | -3.7 | 8/12 |
| 6 | **SolidJS** (`solid`) | **69.2** | 51.9 | **+17.3** | **85.0** | 75.1 | **+9.9** | 8/12 |
| 7 | **Svelte 5** (`svelte`) | **66.1** | 80.8 | -14.7 | 70.3 | 80.8 | -10.5 | 11/12 |
| 8 | **Vue Vapor** (`vue-vapor`) | **52.1** | 69.1 | -17.0 | 75.3 | 81.6 | -6.3 | 6/12 |

## 3. Aggregate Summary (`1214` n=3 vs `1017`)

| Scope | Metric | 1017 | 1214 (n=3) | Delta |
|---|---|---:|---:|---:|
| Canonical 7 frameworks (excl. Rezor) | Raw Functional Avg | 83.6 | 83.2 | -0.4 |
| Canonical 7 frameworks (excl. Rezor) | Modern Hardware Avg | 74.9 | 73.0 | -1.9 |
| Canonical 7 frameworks (excl. Rezor) | **333MHz Physics Avg** | **52.7** | **52.7** | **0.0** |
| Canonical 7 frameworks (excl. Rezor) | Mean Tokens (28 trials) | 397.2M | **355.8M** | **-10.4%** |
| All 8 frameworks (incl. Rezor) | Raw Functional Avg | 83.7 | **84.0** | **+0.3** |
| All 8 frameworks (incl. Rezor) | Modern Hardware Avg | 76.1 | 74.3 | -1.8 |
| All 8 frameworks (incl. Rezor) | **333MHz Physics Avg** | **56.7** | **56.6** | **-0.1** |
| All 8 frameworks (incl. Rezor) | Mean Tokens (32 trials) | 449.7M | **409.5M** | **-8.9%** |

## 4. Key Takeaways

1. **Overall parity at ~10% lower token cost**: Across 96 trials (`n=3`), `1214` matches `1017` almost identically on overall AX333 scores (`52.7 vs 52.7` on 7-fw 333MHz; `56.6 vs 56.7` on 8-fw 333MHz; `84.0 vs 83.7` Raw) while using **10.4% fewer tokens** (`355.8M vs 397.2M` on 7-fw).
2. **Clear structural shift toward JSX / React / Signals**: `SolidJS` surged **+18.5** on 333MHz (`46.9 → 65.4`) and **+17.3** on Modern; `React 19` surged **+7.3** on 333MHz (`56.8 → 64.1 ± 2.3`) and **+8.2** on Modern (`88.5`, averaging **67.0/69 checks**, including a perfect `69/69` in r2!).
3. **Vanilla & Rezor are the ONLY two 100% PSP-60fps frameworks (`12/12` trials each)**: `Vanilla` (`84.2 ± 6.4`, Raw `91.3`) and `Rezor` (`83.7 ± 7.8`, Raw `89.1`, r2 peak **`94.1`**) virtually tie at the top of the 333MHz leaderboard (+18.3 pts ahead of #3 SolidJS).
4. **Svelte 5 & Vue Vapor show high ceiling + high variance**: Both reached strong peaks in r2/r3 (`Svelte 5` r2: `75.1` / `68/69`; `Vue Vapor` r3: `59.8` / `66/69`), but wide run-to-run standard deviations (`±14.8` and `±17.8`) kept their `n=3` averages below `1017`.
