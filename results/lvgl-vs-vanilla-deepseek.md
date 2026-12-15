# Pure C + LVGL 9.6 vs PocketJS + Vanilla across all 4 AX333 tasks (DeepSeek-Flash + pi)

- **Why Vanilla**: On the published DeepSeek-V4.1-Flash AX333 leaderboard (`results/deepseek-flash.md`, `results/comparison.md`), **Vanilla TypeScript (`vanilla`)** is DeepSeek's #1 PocketJS framework across every primary ranking: Modern Hardware #1 (`85.8`), 333MHz Physics #1 (`85.8`, the only framework passing PSP 60fps 4/4), and 333MHz Token Efficiency #1 (`691k/pt`). By contrast, SolidJS ranked #7 Modern (`51.9`) and #6 333MHz (`46.9`).
- **Model / harness**: `deepseek-flash` via `pi`, `--difficulty=hard` (3 phases, 40 turns and 12 min per phase, `scaffold=minimal`, strict perf gate `idle<=1, active<=25, nodes<=145`, PSP 333MHz 60fps gate, `POCKETJS_MINIFY=1`).
- **Scope**: All 4 tasks (`clear` 22 checks, `linear` 16 checks, `lody` 16 checks, `affine` 15 checks; 69 checks total).
- **Repetitions**: **n = 3 strictly paired concurrent repetitions** per task × stack = **24 trials total** (12 per stack): `.ax333-runs/ax333-vanilla-vs-lvgl-r{1,2,3}`.
- **Scoring**: Published `scripts/summarize.ts` formulas, reproduced with `bun scripts/compare-lvgl-all.ts --fw=vanilla .ax333-runs/ax333-vanilla-vs-lvgl-r{1,2,3}`:
  - `Raw`: weighted check %
  - `Modern`: `perfPass ? Raw : Raw * 0.5`
  - `333MHz`: `Modern * min(1, 16.67/avg_ms) * min(1, 45/peak_ms) * min(1, 8MB/mem)`

## Reference Validation (before LLM runs)

Both newly ported LVGL tracks (`linear`, `affine`) use the unmodified graders via `BootWorld` injection (`graders/linear-grader.ts`, `graders/affine-grader.ts`), mechanically mapped prompts (`prompts-lvgl.ts`), and C ports of the domain/theme modules (`domain-files-c.ts`). `native/lvgl/hosts/sim_host.c` was extended to report real resolved LVGL `bg-gradient-to-r` and square 2-layer `bevel-[#out,#in]` borders for `assertWin98Theme`.

- **`linear` LVGL reference**: **16/16 (400/400)**, Perf Gate PASS (idle `0.0`, active `4.8` op/f, `78` nodes), PSP 333MHz 60fps PASS (`1.27 ms` avg / `17.60 ms` peak, `0.12 MB`).
- **`affine` LVGL reference**: **15/15 (405/405)**, Perf Gate PASS (idle `0.0`, drag `5.2` op/f, `115` nodes), PSP 333MHz 60fps PASS (`14.70 ms` avg / `24.59 ms` peak, `0.73 MB`).
- Prior reference validations: `clear` **22/22** (`0.25 / 1.12 ms`), `lody` **16/16** (`4.4 / 13.7 ms`).

## 1. 4-Task Macro Average (n = 3 paired reps = 12 trials per stack)

| Stack | Trials | Raw ± SD | Modern ± SD | 333MHz ± SD | Perf Pass | PSP 60fps | Tokens / Rep | Output / Trial | Wall Min / Trial | LOC / Trial |
|---|---:|---:|---:|---:|:---:|:---:|---:|---:|---:|---:|
| **C + LVGL 9.6** (`lvgl`) | 12 | **93.8 ± 2.1** | **93.8 ± 2.1** | **91.4 ± 3.5** | **12/12** | 10/12 | 56.91M | 197k | 19.1 | 2045 |
| **PocketJS + Vanilla** (`vanilla`) | 12 | 78.9 ± 9.0 | 71.3 ± 4.7 | 71.3 ± 4.7 | 10/12 | **12/12** | **56.17M** | **178k** | **13.4** | **1776** |

> **Adjusted for PocketJS `#text` node-counting bias on `affine`** (see Caveats below): if `affine/vanilla` r1 & r2 (which properly culled off-screen cards but used `el("text", ..., text(...))`, doubling text nodes to 203/206) were not penalized by the 145-node gate, Vanilla's 4-task Modern & 333MHz average would rise from `71.3` to **`78.9`** — still trailing LVGL's `93.8` Modern / `91.4` 333MHz by **12.5–14.9 points**.

## 2. Per-Task Summary (n = 3 per cell)

| Task | Stack | Checks (mean) | Raw ± SD | Modern ± SD | 333MHz ± SD | Perf | PSP 60fps | PSP avg / max ms | Nodes | Tokens (M) | Out (k) | Min | LOC |
|---|---|---:|---:|---:|---:|:---:|:---:|---:|---:|---:|---:|---:|---:|
| `clear` | **lvgl** | **21.7/22** | **99.3 ± 1.1** | **99.3 ± 1.1** | **99.3 ± 1.1** | 3/3 | 3/3 | **0.16 / 2.35** | 40 | 14.27 | 204 | 19.0 | 2668 |
| `clear` | vanilla | 15.0/22 | 65.8 ± 17.5 | 65.8 ± 17.5 | 65.8 ± 17.5 | 3/3 | 3/3 | 2.65 / 23.54 | 109 | 13.79 | 178 | 12.7 | 2372 |
| `linear` | **lvgl** | **15.7/16** | **97.1 ± 5.1** | **97.1 ± 5.1** | **97.1 ± 5.1** | 3/3 | 3/3 | **1.50 / 13.62** | 74 | 16.39 | 216 | 20.6 | 1978 |
| `linear` | vanilla | 15.3/16 | 95.3 ± 4.4 | 95.3 ± 4.4 | 95.3 ± 4.4 | 3/3 | 3/3 | 6.28 / 27.63 | 135 | 14.84 | 192 | 14.0 | 1411 |
| `lody` | **lvgl** | **14.3/16** | **88.9 ± 2.1** | **88.9 ± 2.1** | **88.9 ± 2.1** | 3/3 | 3/3 | **5.87 / 12.34** | 60 | 13.06 | 177 | 18.8 | 1529 |
| `lody` | vanilla | 9.7/16 | 63.0 ± 21.5 | 63.0 ± 21.5 | 63.0 ± 21.5 | 3/3 | 3/3 | 8.64 / 30.68 | 138 | 12.75 | 157 | 11.9 | 1487 |
| `affine` | **lvgl** | 13.7/15 | 89.7 ± 11.2 | **89.7 ± 11.2** | **80.1 ± 13.5** | **3/3** | 1/3 | 18.54 / **30.40** | 126 | 13.20 | 191 | 18.1 | 2003 |
| `affine` | vanilla | **14.0/15** | **91.4 ± 0.0** | 60.9 ± 26.4 | 60.9 ± 26.4 | 1/3 | **3/3** | **11.61** / 34.71 | 181 | 14.79 | 186 | 15.1 | 1833 |

## 3. All 24 Individual Trials

| Task | Rep | Stack | Checks | Raw | Modern | 333MHz | Perf | PSP | PSP avg/max ms | Mem MB | Idle/Act | Nodes | Turns | Tok (M) | Out (k) | Min | LOC |
|---|---|---|---:|---:|---:|---:|:---:|:---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| clear | r1 | lvgl | 21/22 | 98.0 | 98.0 | 98.0 | PASS | PASS | 0.16/2.30 | 0.55 | 0.0/4.4 | 42 | 90 | 12.77 | 218 | 19 | 2514 |
| clear | r2 | lvgl | 22/22 | 100.0 | 100.0 | 100.0 | PASS | PASS | 0.16/2.60 | 0.53 | 0.0/9.2 | 38 | 105 | 13.26 | 156 | 20 | 2802 |
| clear | r3 | lvgl | 22/22 | 100.0 | 100.0 | 100.0 | PASS | PASS | 0.14/2.15 | 1.27 | 0.0/3.4 | 39 | 99 | 16.76 | 238 | 18 | 2687 |
| clear | r1 | vanilla | 19/22 | 79.0 | 79.0 | 79.0 | PASS | PASS | 2.53/22.38 | 0.21 | 0.0/4.1 | 68 | 119 | 15.94 | 178 | 12 | 2479 |
| clear | r2 | vanilla | 16/22 | 72.6 | 72.6 | 72.6 | PASS | PASS | 2.90/24.14 | 0.22 | 0.0/3.1 | 135 | 120 | 16.48 | 185 | 13 | 2267 |
| clear | r3 | vanilla | 10/22 | 45.9 | 45.9 | 45.9 | PASS | PASS | 2.52/24.11 | 0.23 | 0.0/0.0 | 125 | 81 | 8.94 | 172 | 13 | 2370 |
| linear | r1 | lvgl | 16/16 | 100.0 | 100.0 | 100.0 | PASS | PASS | 1.03/11.76 | 0.08 | 0.0/4.6 | 84 | 94 | 15.93 | 223 | 20 | 1892 |
| linear | r2 | lvgl | 16/16 | 100.0 | 100.0 | 100.0 | PASS | PASS | 2.19/14.62 | 0.09 | 0.0/5.2 | 74 | 111 | 19.91 | 218 | 22 | 1894 |
| linear | r3 | lvgl | 15/16 | 91.3 | 91.3 | 91.3 | PASS | PASS | 1.28/14.49 | 0.09 | 0.0/3.6 | 65 | 87 | 13.32 | 206 | 19 | 2148 |
| linear | r1 | vanilla | 15/16 | 91.3 | 91.3 | 91.3 | PASS | PASS | 6.27/27.29 | 0.20 | 0.0/5.4 | 123 | 93 | 12.14 | 195 | 13 | 1530 |
| linear | r2 | vanilla | 16/16 | 100.0 | 100.0 | 100.0 | PASS | PASS | 6.15/27.60 | 0.18 | 0.0/3.4 | 139 | 120 | 15.62 | 177 | 14 | 1284 |
| linear | r3 | vanilla | 15/16 | 94.5 | 94.5 | 94.5 | PASS | PASS | 6.41/28.00 | 0.18 | 0.0/4.6 | 144 | 117 | 16.76 | 204 | 15 | 1418 |
| lody | r1 | lvgl | 15/16 | 91.4 | 91.4 | 91.4 | PASS | PASS | 5.38/10.34 | 0.27 | 0.0/0.6 | 63 | 120 | 15.79 | 178 | 18 | 1538 |
| lody | r2 | lvgl | 14/16 | 87.7 | 87.7 | 87.7 | PASS | PASS | 6.58/13.03 | 0.28 | 0.0/1.2 | 56 | 85 | 13.49 | 195 | 22 | 1370 |
| lody | r3 | lvgl | 14/16 | 87.7 | 87.7 | 87.7 | PASS | PASS | 5.65/13.66 | 0.28 | 0.0/0.9 | 61 | 79 | 9.89 | 159 | 17 | 1680 |
| lody | r1 | vanilla | 8/16 | 53.8 | 53.8 | 53.8 | PASS | PASS | 8.69/30.58 | 0.18 | 0.0/0.4 | 138 | 110 | 13.10 | 160 | 12 | 1522 |
| lody | r2 | vanilla | 14/16 | 87.7 | 87.7 | 87.7 | PASS | PASS | 8.80/31.18 | 0.18 | 0.0/0.4 | 144 | 120 | 13.30 | 168 | 13 | 1433 |
| lody | r3 | vanilla | 7/16 | 47.7 | 47.7 | 47.7 | PASS | PASS | 8.44/30.30 | 0.18 | 0.0/0.4 | 132 | 117 | 11.85 | 144 | 11 | 1507 |
| affine | r1 | lvgl | 14/15 | 91.4 | 91.4 | 91.4 | PASS | PASS | 15.85/28.81 | 0.44 | 0.0/5.1 | 116 | 72 | 10.31 | 192 | 17 | 2069 |
| affine | r2 | lvgl | 12/15 | 77.8 | 77.8 | 65.2 | PASS | FAIL | 19.89/31.03 | 0.61 | 0.0/1.2 | 131 | 112 | 18.68 | 213 | 19 | 2093 |
| affine | r3 | lvgl | 15/15 | 100.0 | 100.0 | 83.8 | PASS | FAIL | 19.89/31.37 | 0.30 | 0.0/5.9 | 130 | 79 | 10.61 | 170 | 19 | 1848 |
| affine | r1 | vanilla | 14/15 | 91.4 | 45.7 | 45.7 | FAIL | PASS | 8.79/30.80 | 0.20 | 0.0/7.0 | 203 | 109 | 15.08 | 188 | 15 | 1511 |
| affine | r2 | vanilla | 14/15 | 91.4 | 45.7 | 45.7 | FAIL | PASS | 11.33/33.21 | 0.20 | 0.0/11.4 | 206 | 95 | 9.22 | 146 | 12 | 1934 |
| affine | r3 | vanilla | 14/15 | 91.4 | 91.4 | 91.4 | PASS | PASS | 14.72/40.12 | 0.22 | 0.0/3.4 | 133 | 120 | 20.07 | 224 | 18 | 2054 |

Time limits, turn caps, and check/build attempts over 36 phases per stack:

| Stack | Phases at 12-min timeout | Phases at 40-turn cap | check fails / attempts | build fails / attempts |
|---|---:|---:|---:|---:|
| C + LVGL | 1 | 17 / 36 | 6 / 210 | 16 / 291 |
| PocketJS + Vanilla | 0 | 24 / 36 | 35 / 197 | 4 / 173 |

## 4. Key Findings

1. **Overall functional reliability: C + LVGL is substantially higher and far more consistent (`93.8 ± 2.1` vs `78.9 ± 9.0` Raw).**
   - LVGL led decisively on `clear` (`99.3` vs `65.8`) and `lody` (`88.9` vs `63.0`), tied near ceiling on `linear` (`97.1` vs `95.3`), and essentially tied on `affine` (`89.7` vs `91.4` Raw, with LVGL reaching 15/15 once and Vanilla scoring 14/15 all three times).
   - **Root cause of Vanilla's misses**: in `lody` r1 & r3, DeepSeek never called `removeNode()` to unmount collapsed/hidden overlays (instead toggling opacity/visibility), leaving hidden tool outputs, approval cards, diff panels, and undo toasts in the native tree (`8/16`, `7/16`). LVGL's built-in `lv_obj_set_hidden(obj, true)` avoids manual parent/child unmount bookkeeping. In `affine`, Vanilla missed `edgeless_p3_dynamic_reparent_and_zorder` 3/3 times because imperative tree reordering (`Front`) was not wired to actual child order.
2. **PSP 333MHz 60fps: LVGL wins on UI/dashboard workloads, but PocketJS + Vanilla overtakes LVGL on heavy continuous full-screen canvas redraw (`affine`).**
   - `clear`: LVGL `0.16 / 2.35 ms` vs Vanilla `2.65 / 23.54 ms` (dirty-rect skipping on 4/60 active frames).
   - `linear`: LVGL `1.50 / 13.62 ms` vs Vanilla `6.28 / 27.63 ms` (4.2× avg, 2.0× peak).
   - `lody`: LVGL `5.87 / 12.34 ms` vs Vanilla `8.64 / 30.68 ms` (1.5× avg, 2.5× peak).
   - **`affine` reversal**: **PocketJS + Vanilla passed PSP 60fps 3/3 (`8.8–14.7 ms`, mean `11.61 ms`)** while **C + LVGL passed only 1/3 (`15.85, 19.89, 19.89 ms`, mean `18.54 ms`)**! On continuous full-viewport pan/zoom of Aqua shadowed cards and frames, LVGL's CPU software rasterizer saturates the 333MHz MIPS CPU, whereas PocketJS offloads rasterization to the PSP hardware GE (`avg_draw + avg_render ≈ 4–6 ms`). LVGL still kept lower worst-case frame spikes (`30.4 ms` vs `34.7 ms`).
3. **Authoring cost: near parity in tokens, faster wall time & shorter code for Vanilla, fewer turns for LVGL.**
   - Total tokens per 4-task rep: **56.91M (LVGL) vs 56.17M (Vanilla)** (+1.3%).
   - LVGL used ~11% more output tokens (`197k` vs `178k`), ~15% more LOC (`2045` vs `1776`), and ~1.4× longer wall time (`19.1` vs `13.4` min/trial, driven by C compilation + 291 vs 173 build attempts), but **fewer turns** (17/36 vs 24/36 phases hitting the 40-turn cap) and far fewer check failures (`6/210` vs `35/197`).

## 5. Confidence Audit & Caveats

- **Hygiene verified**: zero occurrences of `lv_anim_set_repeat_count`, `LV_ANIM_REPEAT_INFINITE`, or `pk__ops_suspended` across all 12 LVGL workspaces.
- **Important `liveNodes` accounting asymmetry on `affine`**: PocketJS's `el("text", props, text("..."))` (shown in `FRAMEWORK_GUIDE.md` for Vanilla) creates **2 tree nodes per label** (`text` + `#text` leaf), whereas `el("text", props, "...")` creates **1 node** (matching LVGL's `lv_label`). On `affine` Fit-All (47 text labels visible), `vanilla/r1` and `r2` had `view+text = 133–138` (comparable to LVGL's `101–116`) plus `48–49` extra `#text` leaf nodes -> `203/206 > 145` (Perf FAIL), whereas `vanilla/r3` used inline strings (`other = 1`, `133 <= 145`, Perf PASS). Both raw and adjusted averages are reported in Section 1.
- **Memory accounting asymmetry**: as in `lvgl-vs-solid-deepseek.md`, PocketJS's `arena_bump_bytes` (`0.18–0.23 MB`) measures only the bump end of the arena (excluding ~2–3 MB tail allocations), while LVGL measures `lvgl_heap_peak + app_static` (`0.08–1.27 MB`, excluding static `fb` and ELF). Both remain far below the 8 MB limit.
- **Note on Vanilla vs SolidJS**: Interestingly, across repeated `n=3–5` trials on `clear` and `lody`, **SolidJS** (`clear` `91.0`, `lody` `94.3` in `lvgl-vs-solid-deepseek.md`) outperformed **Vanilla** (`clear` `65.8`, `lody` `63.0` here) on functional scores despite Vanilla ranking #1 on the old `n=1` published DeepSeek table — showing how large single-trial variance is on `n=1` runs, while confirming Vanilla's unmatched PSP 60fps reliability (12/12 PASS across all 4 tasks!).
