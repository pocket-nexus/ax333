# Pure C + LVGL 9.6 vs PocketJS + SolidJS on `clear` (DeepSeek-Flash + pi)

- **Model / harness**: `deepseek-flash` via `pi`. The flags match the published DeepSeek runs: `--difficulty=hard` (3 phases, 40 turns and 12 min per phase, scaffold=minimal), strict perf gate (idle ≤ 1 op/f, swipe ≤ 25 op/f, ≤ 145 live nodes), PSP 333MHz 60fps gate, `POCKETJS_MINIFY=1`.
- **Task**: `clear`, all 22 checks, weights p1 100 / p2 100 / p3 205.
- **Repetitions**: n = 5 per stack.
  - SolidJS: `.ax333-runs/ax333-lvgl-vs-solid-r{1..5}`.
  - C + LVGL: `.ax333-runs/ax333-lvgl-v2-r{1..5}`, on harness v2 (see "Harness history").
- **Scoring**: the published `scripts/summarize.ts` formulas, computed with `bun scripts/compare-lvgl.ts`:
  - `raw` is weighted check %.
  - `modern = perf ? raw : raw/2`.
  - `333MHz = modern × min(1, 16.67/avg_ms) × min(1, 45/peak_ms) × min(1, 8MB/mem)`.

## How the C + LVGL track is made comparable

| Item | PocketJS + Solid | C + LVGL |
|---|---|---|
| Grader | `graders/clear-grader.ts` | The same file. The 22 checks are shared through a `BootWorld` injection. Regrading a Solid workspace before and after the refactor gave identical results. |
| World | WASM PocketJS sim | `native/lvgl/hosts/sim_host.c` + `sim-world.ts` (bun:ffi). Each check boots a fresh dylib copy. Virtual 60 Hz clock, 320×480 RGB565, multi-touch, buttons. |
| UI tree | DevTools tree | Every non-hidden `lv_obj`; labels, checkboxes, spans and buttonmatrix keys are text nodes. Boxes come from `lv_obj_get_coords`. |
| Ops gate | HostOps per frame | App-side LVGL mutation calls, counted by generated call-site wrappers (`gen-ops-header.ts`). Calls inside LVGL's animation engine do not count, matching PocketJS's native `animate()`. |
| Domain files | TS | C ports (`tasks/clear/domain-files-c.ts`). The palette is byte-identical over 105 cases, and the keypad table is generated from the grader's keys. |
| Scroller | `createScroller` | `pk_scroller`, a line-for-line C port with the same rubber band. The grader's pull distances are calibrated to that curve. |
| Prompts | `tasks/clear/prompts.ts` | `tasks/clear/prompts-lvgl.ts`: the same text, with PocketJS-only API names mapped by an asserted replacement table. |
| PSP gate | QuickJS runtime EBOOT in PPSSPPHeadless | A static PSP ELF (LVGL software rendering, RGB565) in PPSSPPHeadless at 333MHz, with the same sticky 10-button tape, the same frames 10–69 window and the same thresholds. |

**Validation**: a reference LVGL implementation, written blind to the run results, scores **22/22** with the perf gate passed (idle 0, swipe 3.2 op/f, 41 nodes) and the PSP gate passed (0.25 / 1.12 ms, 0.56 MB). A correct LVGL app can therefore reach full marks on this harness.

## Results (n = 5 per stack)

| Run | Stack | Checks | P1 | P2 | P3 | Raw | Modern | 333MHz | Perf | PSP | PSP avg/max ms | Mem MB | Idle ops/f | Swipe ops/f | Nodes | Turns | Tokens (M) | Out (k) | Min | LOC |
|---|---|---:|---:|---:|---:|---:|---:|---:|:---:|:---:|---:|---:|---:|---:|---:|---|---:|---:|---:|---:|
| v2-r1 | lvgl | 22/22 | 12/12 | 4/4 | 6/6 | 100.0 | 100.0 | 100.0 | PASS | PASS | 0.15/2.40 | 0.77 | 0.0 | 3.3 | 41 | 36+40+34 | 18.43 | 231 | 25 | 2763 |
| v2-r2 | lvgl | 22/22 | 12/12 | 4/4 | 6/6 | 100.0 | 100.0 | 100.0 | PASS | PASS | 0.16/2.23 | 0.65 | 0.0 | 5.5 | 42 | 32+40+24 | 14.94 | 227 | 27 | 2782 |
| v2-r3 | lvgl | 22/22 | 12/12 | 4/4 | 6/6 | 100.0 | 100.0 | 100.0 | PASS | PASS | 0.17/2.80 | 0.78 | 0.0 | 6.0 | 40 | 40+40+40 | 15.83 | 207 | 24 | 3052 |
| v2-r4 | lvgl | 17/22 | 9/12 | 4/4 | 4/6 | 76.3 | 76.3 | 76.3 | PASS | PASS | 0.20/2.85 | 0.54 | 0.0 | 4.6 | 36 | 40+40+31 | 17.34 | 231 | 31 | 2741 |
| v2-r5 | lvgl | 22/22 | 12/12 | 4/4 | 6/6 | 100.0 | 100.0 | 100.0 | PASS | PASS | 0.16/2.32 | 0.59 | 0.0 | 4.8 | 48 | 40+36+21 | 15.36 | 277 | 24 | 3179 |
| r1 | solid | 16/22 | 8/12 | 3/4 | 5/6 | 77.3 | 77.3 | 77.3 | PASS | PASS | 3.00/23.46 | 0.24 | 0.0 | 5.6 | 93 | 40+28+13 | 7.42 | 160 | 14 | 2016 |
| r2 | solid | 22/22 | 12/12 | 4/4 | 6/6 | 100.0 | 100.0 | 100.0 | PASS | PASS | 2.57/22.16 | 0.24 | 0.0 | 7.4 | 81 | 40+33+24 | 15.02 | 215 | 19 | 1764 |
| r3 | solid | 22/22 | 12/12 | 4/4 | 6/6 | 100.0 | 100.0 | 100.0 | PASS | PASS | 2.79/22.25 | 0.25 | 0.0 | 12.2 | 80 | 40+30+40 | 16.64 | 185 | 18 | 2074 |
| r4 | solid | 18/22 | 10/12 | 3/4 | 5/6 | 82.0 | 82.0 | 82.0 | PASS | PASS | 2.92/22.61 | 0.25 | 0.0 | 6.5 | 117 | 40+40+40 | 17.78 | 220 | 18 | 2033 |
| r5 | solid | 20/22 | 10/12 | 4/4 | 6/6 | 95.6 | 95.6 | 95.6 | PASS | PASS | 2.76/22.18 | 0.25 | 0.0 | 5.2 | 85 | 40+40+24 | 10.64 | 148 | 14 | 2068 |

| Stack | n | Checks (mean) | Raw mean ± sd | Modern mean ± sd | 333MHz mean ± sd | Perf pass | PSP pass | Tokens (M) | Out (k) | Turns | LOC |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| lvgl | 5 | 21.0/22 | 95.3 ± 10.6 | 95.3 ± 10.6 | 95.3 ± 10.6 | 5/5 | 5/5 | 16.38 | 235 | 106.8 | 2903.4 |
| solid | 5 | 19.6/22 | 91.0 ± 10.6 | 91.0 ± 10.6 | 91.0 ± 10.6 | 5/5 | 5/5 | 13.50 | 186 | 102.4 | 1991.0 |

| Check | lvgl v2-r1 | lvgl v2-r2 | lvgl v2-r3 | lvgl v2-r4 | lvgl v2-r5 | solid r1 | solid r2 | solid r3 | solid r4 | solid r5 |
|---|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|
| `p1_boot_lists` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `p1_lists_visual` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `p1_open_list` | ✓ | ✓ | ✓ | ✗ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `p1_todos_visual` | ✓ | ✓ | ✓ | ✓ | ✓ | ✗ | ✓ | ✓ | ✓ | ✓ |
| `p1_swipe_complete` | ✓ | ✓ | ✓ | ✗ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `p1_swipe_delete` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `p1_pull_clear_done` | ✓ | ✓ | ✓ | ✗ | ✓ | ✗ | ✓ | ✓ | ✓ | ✓ |
| `p1_pull_back` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `p1_long_press_reorder` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `p1_pull_create` | ✓ | ✓ | ✓ | ✓ | ✓ | ✗ | ✓ | ✓ | ✗ | ✗ |
| `p1_tap_edit` | ✓ | ✓ | ✓ | ✓ | ✓ | ✗ | ✓ | ✓ | ✗ | ✗ |
| `p1_pinch_insert` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `p2_undo_delete` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `p2_filter_toggle` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `p2_create_list` | ✓ | ✓ | ✓ | ✓ | ✓ | ✗ | ✓ | ✓ | ✗ | ✓ |
| `p2_delete_list` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `p3_subtasks` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `p3_bulk_select_undo` | ✓ | ✓ | ✓ | ✗ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `p3_buttons_nav` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✗ | ✓ |
| `p3_priority_filter_and_cross_list_move` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `p3_variable_height_reorder_and_cancel` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `p3_compound_undo_idempotency_and_leaks` | ✓ | ✓ | ✓ | ✗ | ✓ | ✗ | ✓ | ✓ | ✓ | ✓ |

Time limits and turn caps over 15 phases per stack:

| Stack | Phases at 12-min timeout | Phases at 40-turn cap | check fails / attempts | build fails / attempts | Wall min per trial |
|---|---:|---:|---:|---:|---|
| C + LVGL (v2) | 1 | 8 | 1 / 115 | 4 / 157 | 25, 27, 24, 31, 24 |
| SolidJS | 0 | 9 | 6 / 64 | 0 / 49 | 14, 19, 18, 18, 14 |

## Findings

1. **Functional score: no significant difference.**
   - C + LVGL: 95.3 ± 10.6 (4 of 5 trials at 22/22).
   - SolidJS: 91.0 ± 10.6 (2 of 5 at 22/22).
   - At n = 5 the 4.3-point gap is well inside the noise (SE of the difference ≈ 6.7).
   - Both stacks passed the perf and PSP gates in 5 of 5 trials, so the 333MHz score equals the functional score for every trial.
2. **PSP 333MHz runtime cost: C + LVGL is about 15× cheaper per frame.**
   - Average frame work in the capture window: 0.15–0.20 ms vs 2.6–3.0 ms.
   - Peak frame: 2.2–2.9 ms vs 22–23.5 ms.
   - Memory: C + LVGL 0.54–0.78 MB (LVGL heap peak plus app statics) vs 0.24 MB (QuickJS arena). Both are far below the 8 MB limit.
   - The scoring formula saturates below its thresholds, so this advantage does not show up in the 333MHz score.
3. **Host-side hygiene.**
   - Both stacks had idle 0 ops/f.
   - Swipe ops/f: LVGL 3.3–6.0 vs Solid 5.2–12.2.
   - Live nodes: LVGL 36–48 vs Solid 80–117.
4. **Authoring cost: C + LVGL is more expensive.**
   - Code size: about 46% more (2,903 vs 1,991 non-blank LOC).
   - Tokens: about 21% more in total (16.4M vs 13.5M) and about 26% more output (235k vs 186k).
   - Wall time: about 1.6× longer (around 26 vs 17 min per trial).
   - Verification: LVGL agents compile and simulate far more often (272 vs 113 check+build attempts).
   - Turns: about the same (107 vs 102).
5. **Where each stack fails.**
   - SolidJS misses cluster in phase 1/2 gestures and editing: `p1_pull_create` and `p1_tap_edit` fail 3/5, `p2_create_list` 2/5.
   - LVGL misses all come from one trial (v2-r4): swipe, pull-clear, open-list animation, bulk select, compound undo.

## Harness history (v1 → v2)

The first three LVGL trials (`ax333-lvgl-vs-solid-r{1..3}`) ran on harness v1. The reference implementation then exposed defects that disadvantaged LVGL. All of them were fixed before the five v2 trials:

- One indev read per frame. The simulator had been delivering `LV_EVENT_PRESSING` twice per frame, the second time with a zero vector.
- Labels in `LONG_MODE_DOTS` now report their full text to the tree.
- Calls inside LVGL animation callbacks no longer count as UI ops.
- The PocketJS prompt's "tap gesture" was mapped to "clickable target", but LVGL buttons capture drags that start on them. It is now mapped to "tap target (taps only)", and the guide states LVGL's press-ownership rules.
- The guide no longer recommends APIs that LVGL 9.6 deprecated (`lv_obj_add_flag` and friends).

v1 LVGL results, kept for reference only:

| Run | Stack | Checks | P1 | P2 | P3 | Raw | Modern | 333MHz | Perf | PSP | PSP avg/max ms | Mem MB | Idle ops/f | Swipe ops/f | Nodes | Turns | Tokens (M) | Out (k) | Min | LOC |
|---|---|---:|---:|---:|---:|---:|---:|---:|:---:|:---:|---:|---:|---:|---:|---:|---|---:|---:|---:|---:|
| r1 | lvgl | 0/22 | 0/0 | 0/0 | 0/0 | 0.0 | 0.0 | 0.0 | FAIL | — | — | — | — | — | NaN | 40+40+40 | 12.20 | 110 | 12 | 1802 |
| r2 | lvgl | 14/22 | 6/12 | 3/4 | 5/6 | 72.3 | 72.3 | 72.3 | PASS | PASS | 0.06/0.77 | 0.51 | 0.0 | 0.5 | 40 | 40+40+35 | 20.16 | 241 | 28 | 2786 |
| r3 | lvgl | 18/22 | 9/12 | 3/4 | 6/6 | 87.4 | 87.4 | 87.4 | PASS | PASS | 0.11/1.53 | 0.54 | 0.0 | 1.5 | 42 | 40+34+40 | 21.20 | 215 | 26 | 2514 |

In v1 r1 the build broke at the 40-turn cutoff (a call to a function before its definition), so the trial scores 0. The LVGL trials in `ax333-lvgl-vs-solid-r{4,5}` saw the harness change mid-run and are excluded; their Solid trials are valid and included.

## Caveats

- n = 5 per stack with a single model (`deepseek-flash`). Differences in the functional score are not statistically significant.
- The UI-op metric for LVGL is an analogue of PocketJS HostOps (app-to-UI-core calls), not the same measurement. Live nodes count non-hidden LVGL objects.
- The PSP gate measures each stack's own runtime: the QuickJS + Rust core for PocketJS, native C + LVGL software rendering for LVGL. The capture window is the same 10-button tape on the Lists screen.
- The LVGL PSP build uses Homebrew clang (O32) with a small libc (`native/lvgl/psp/pk_libc.c`, `pk_libm.c`) because the pspdev SDK's newlib is EABI32. `printf %f` is not supported there.
- The published DeepSeek Solid `clear` cell (21/22, perf fail) predates this run. All five Solid reruns here passed the perf gate. That discrepancy was not investigated.

---

# Task 2: `lody` (C + LVGL 9.6 vs PocketJS + SolidJS, DeepSeek-Flash + pi)

- **Setup**: same flags as above (hard, 40 turns and 12 min per phase, strict perf, PSP 60fps). The task has 16 checks, weighted p1 100 / p2 100 / p3 205. n = 5 per stack, run as `.ax333-runs/ax333-lody-lvgl-vs-solid-r{1..5}`. The C + LVGL harness is v2 throughout.
- **Port to C + LVGL** (`tasks/lody/domain-files-c.ts`, `tasks/lody/prompts-lvgl.ts`):
  - The legacy React reference files are identical for both stacks.
  - The C session transport matches the TS one line for line: a 124-line scripted trace (streaming, queue/withdraw, approvals, approve-all, sub-tab spawn, archive, visible rows in every organize/filter mode) is identical.
  - `lody_lvgl_schedule` is the virtual-clock adapter. It plays the role of passing `after` in PocketJS.
  - The 35 Mac OS X Aqua tokens are shared `lv_style_t` objects (`AQUA.*`), carrying the same colors, 2–3 stop gradients, borders, radii and shadows.
  - `lv_conf` gained Montserrat 10 and 3-stop gradients.
- **Grader**: `graders/lody-grader.ts` takes the same `BootWorld` injection. Regrading an existing Solid lody workspace gave identical checks and telemetry.
  - The Aqua theme check reads class tokens. For LVGL the simulator emits each object's resolved style in that vocabulary (`bg-[#hex]`, plus `bg-gradient-to-b` for vertical gradients).
- **Validation**: a reference LVGL implementation scores **16/16**, passes the perf gate (idle 0, stream 0.4 op/f, 54 nodes) and passes the PSP gate (4.4 / 13.7 ms).

## Results (n = 5 per stack)

| Run | Stack | Checks | P1 | P2 | P3 | Raw | Modern | 333MHz | Perf | PSP | PSP avg/max ms | Mem MB | Idle ops/f | Swipe ops/f | Nodes | Turns | Tokens (M) | Out (k) | Min | LOC |
|---|---|---:|---:|---:|---:|---:|---:|---:|:---:|:---:|---:|---:|---:|---:|---:|---|---:|---:|---:|---:|
| r1 | lvgl | 15/16 | 6/6 | 3/3 | 6/7 | 93.8 | 93.8 | 93.8 | PASS | PASS | 7.12/12.58 | 0.29 | 0.0 | 0.4 | 59 | 38+20+18 | 9.65 | 150 | 17 | 1394 |
| r1 | solid | 16/16 | 6/6 | 3/3 | 7/7 | 100.0 | 100.0 | 100.0 | PASS | PASS | 9.59/36.34 | 0.21 | 0.0 | 1.9 | 93 | 40+40+40 | 12.15 | 133 | 12 | 1193 |
| r2 | lvgl | 14/16 | 6/6 | 3/3 | 5/7 | 87.7 | 87.7 | 87.7 | PASS | PASS | 5.24/10.96 | 0.28 | 0.0 | 0.4 | 63 | 40+39+28 | 12.97 | 161 | 17 | 1791 |
| r2 | solid | 16/16 | 6/6 | 3/3 | 7/7 | 100.0 | 100.0 | 100.0 | PASS | PASS | 11.08/43.84 | 0.23 | 0.0 | 0.6 | 122 | 40+40+40 | 14.29 | 155 | 14 | 1306 |
| r3 | lvgl | 15/16 | 6/6 | 3/3 | 6/7 | 93.8 | 93.8 | 93.8 | PASS | PASS | 5.62/11.62 | 0.27 | 0.0 | 0.7 | 61 | 40+22+25 | 9.98 | 138 | 14 | 1363 |
| r3 | solid | 15/16 | 6/6 | 3/3 | 6/7 | 93.8 | 93.8 | 93.8 | PASS | PASS | 9.22/30.30 | 0.21 | 0.0 | 0.4 | 95 | 40+40+31 | 13.25 | 148 | 14 | 586 |
| r4 | lvgl | 15/16 | 6/6 | 3/3 | 6/7 | 93.8 | 93.8 | 93.8 | PASS | PASS | 5.31/13.25 | 0.27 | 0.0 | 0.3 | 56 | 40+27+30 | 12.00 | 156 | 18 | 1314 |
| r4 | solid | 14/16 | 5/6 | 3/3 | 6/7 | 89.9 | 89.9 | 59.0 | PASS | FAIL | 11.96/68.51 | 0.21 | 0.0 | 10.9 | 123 | 40+38+33 | 12.36 | 163 | 16 | 1148 |
| r5 | lvgl | 16/16 | 6/6 | 3/3 | 7/7 | 100.0 | 100.0 | 100.0 | PASS | PASS | 5.83/14.87 | 0.28 | 0.0 | 0.5 | 63 | 40+32+26 | 11.48 | 146 | 13 | 1363 |
| r5 | solid | 14/16 | 6/6 | 3/3 | 5/7 | 87.7 | 87.7 | 87.7 | PASS | PASS | 9.58/32.43 | 0.22 | 0.0 | 2.3 | 113 | 40+40+28 | 9.61 | 122 | 11 | 1147 |

| Stack | n | Checks (mean) | Raw mean ± sd | Modern mean ± sd | 333MHz mean ± sd | Perf pass | PSP pass | Tokens (M) | Out (k) | Turns | LOC |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| lvgl | 5 | 15.0/16 | 93.8 ± 4.4 | 93.8 ± 4.4 | 93.8 ± 4.4 | 5/5 | 5/5 | 11.21 | 150 | 93.0 | 1445.0 |
| solid | 5 | 15.0/16 | 94.3 ± 5.7 | 94.3 ± 5.7 | 88.1 ± 17.0 | 5/5 | 4/5 | 12.33 | 144 | 114.0 | 1076.0 |

| Check | lvgl r1 | solid r1 | lvgl r2 | solid r2 | lvgl r3 | solid r3 | lvgl r4 | solid r4 | lvgl r5 | solid r5 |
|---|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|
| `lody_p1_boot_parity` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `lody_p1_tree_and_organize` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `lody_p1_tool_toggle` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `lody_p1_approval_flow` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `lody_p1_stream_and_queue` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `lody_p1_diff_and_buttons` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✗ | ✓ | ✓ |
| `lody_p2_machine_filter` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `lody_p2_archive_undo` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `lody_p2_approve_all` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `lody_p3_concurrent_streams` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `lody_p3_queue_auto_drain` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `lody_p3_spawn_subtab_composition` | ✓ | ✓ | ✗ | ✓ | ✓ | ✗ | ✓ | ✗ | ✓ | ✗ |
| `lody_p3_gamepad_a11y_and_motion` | ✗ | ✓ | ✗ | ✓ | ✗ | ✓ | ✗ | ✓ | ✓ | ✗ |
| `lody_p3_cascading_archive_undo_and_idempotency` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `lody_p3_interactive_diff_hunks_and_reflow` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `lody_p3_split_pin_dual_stream_and_leaks` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |

| Stack | Phases at 12-min timeout | Phases at 40-turn cap | check fails / attempts | build fails / attempts | Wall min per trial |
|---|---:|---:|---:|---:|---|
| C + LVGL | 0 | 4 | 0 / 64 | 8 / 122 | 17, 17, 14, 18, 13 |
| SolidJS | 0 | 11 | 17 / 82 | 3 / 123 | 12, 14, 14, 16, 11 |

## Findings (lody)

1. **Functional score: equal.** C + LVGL scored 93.8 ± 4.4 and SolidJS 94.3 ± 5.7; both averaged 15/16 checks.
2. **333MHz score.**
   - C + LVGL: 93.8 ± 4.4, PSP gate passed 5/5.
   - SolidJS: 88.1 ± 17.0, PSP gate passed 4/5. Solid r4 had a 68.5 ms peak frame against the 45 ms limit, which scales its score to 59.0.
3. **PSP runtime cost.**
   - Average frame: C + LVGL 5.2–7.1 ms vs SolidJS 9.2–12.0 ms, about 1.8× lower.
   - Peak frame: 11–15 ms vs 30–68.5 ms, 2.5–4.5× lower.
   - The gap is much smaller than on `clear`. Lody's Aqua surfaces (3-stop gradients, borders, radii, shadows, 10px text at 480×272) are rendered in software by LVGL on the PSP.
   - Memory: 0.27–0.29 MB vs 0.21–0.23 MB.
4. **Host-side hygiene.**
   - Idle ops are 0 for both.
   - Streaming ops: C + LVGL 0.3–0.7/f vs SolidJS 0.4–10.9/f.
   - Live nodes: C + LVGL 56–63 vs SolidJS 93–123.
5. **Authoring cost: nearly even on this task.**
   - Code size: C + LVGL is about 34% larger (1,445 vs 1,076 LOC).
   - Tokens: C + LVGL uses slightly fewer (11.2M vs 12.3M; output 150k vs 144k).
   - Turns: C + LVGL uses fewer (93 vs 114) and hits the turn cap less often (4 vs 11 phases).
   - Wall time: C + LVGL is about 1.2× longer (16 vs 13 min).
6. **Where each stack fails.**
   - C + LVGL lost `lody_p3_gamepad_a11y_and_motion` in 4/5 trials. All four LVGL agents switch the active session to the newly spawned sub-tab after `+ Tab` / `BTN.START`, so the following `BTN.LEFT` collapse acts on a childless session. The LVGL agent that kept the opener active passed.
   - SolidJS lost `lody_p3_spawn_subtab_composition` in 4/5 trials (collapsing the parent did not hide both child tabs).
   - The prompt never says whether spawning selects the child; the grader assumes it does not.

## Additional caveats (lody)

- UI-op counting is suspended for the whole LVGL animation timer, including app-supplied `lv_anim` callbacks. An app could hide per-frame work inside an infinite animation (found by the reference run). No LVGL trial in either task uses repeating animations (`lv_anim_set_repeat_count` / `LV_ANIM_REPEAT_INFINITE` never appear), so no reported result depends on this.
- The bundled Montserrat fonts lack U+2014 (the em dash in the transport's `"— Done!"` chunk); it renders as an empty box. The tree text is unaffected.
