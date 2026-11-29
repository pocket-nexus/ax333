# AX333 Frontier Model Head-to-Head

- **Date**: 2026-11-29
- **Protocol**: Blinded 3-phase incremental authoring (Phase 1 -> grade -> Phase 2 -> grade -> Phase 3 -> grade + real PSP 333MHz 60fps gate; zero grader feedback leaked between phases; strict workspace isolation)
- **Frameworks**: `effect-ui`, `solid`, `react`, `svelte`
- **Tasks**: `clear` (19 checks), `linear` (12 checks), `lody` (12 checks), `affine` (12 checks — dual-mode prototype; pure Edgeless task additionally verified on `solid`: `12/12 STRICT PASS + PSP PASS`, `557ms eval / 4.92ms/f / 0.23MB arena`)
- **Difficulty**: `preset=hard` (`perf=strict(idle<=1, active<=45, nodes<=145)`, `psp=60fps`, `scaffold=minimal`, `POCKETJS_MINIFY=1`)

## 1. Overall Frontier Leaderboard (4 Tasks × 4 Frameworks = 16 Trials)

| Rank | Framework | Gated Avg | Checks Passed | `affine` (12) | `linear` (12) | `lody` (12) | `clear` (19) | Strict Pass | PSP 60fps | Regressions |
|---:|---|---:|---:|:---:|:---:|:---:|:---:|:---:|:---:|---:|
| 1 | **Effect UI** (`effect-ui`) | **97.1** | **54/55** (98.2%) | **12/12** | **12/12** | **12/12** | 18/19 | **3/4** | **4/4** | 0 |
| 2 | **SolidJS** (`solid`) | **95.3** | 53/55 (96.4%) | **12/12** | 11/12 | **12/12** | 18/19 | 2/4 | **4/4** | 0 |
| 3 | **React 19** (`react`) | **76.0** | 38/55 (69.1%) | **12/12** | 11/12 | **12/12** | 3/19 | 2/4 | **4/4** | 0 |
| 4 | **Svelte 5** (`svelte`) | **69.0** | 49/55 (89.1%) | **12/12** | 11/12 | 10/12 | 16/19 (PSP FAIL) | 1/4 | 3/4 | 0 |

*(Gated Avg = mean across 4 tasks of weighted functional percentage, halved if strict perf gate fails, zeroed if PSP 333MHz 60fps gate fails.)*

## 2. Per-Task Breakdown & Real Sony PSP 333MHz Telemetry

### `affine` (`toeverything/AFFiNE` Brownfield Migration, 12 checks)
| Framework | Checks | Strict Pass | Nodes | Idle / Active Ops | Minified JS | PSP Cold Eval | PSP Work/f | PSP Arena |
|---|---:|:---:|---:|---:|---:|---:|---:|---:|
| **Effect UI** | **12/12** | PASS | 90 | 0 / 4.7 | 639 KB | 6780 ms | 4.49 ms | 1.04 MB |
| **SolidJS** | **12/12** | PASS | 91 | 0 / 4.7 | **103 KB** | **476 ms** | **3.98 ms** | **0.22 MB** |
| **React 19** | **12/12** | PASS | 93 | 0 / 4.7 | 234 KB | 960 ms | 4.43 ms | 0.48 MB |
| **Svelte 5** | **12/12** | PASS | 92 | 0 / 4.7 | 168 KB | 813 ms | 4.10 ms | 0.37 MB |

### `linear` (Optimistic Issue Triage Workbench, 12 checks)
| Framework | Checks | Strict Pass | Nodes | Idle / Active Ops | Minified JS | PSP Cold Eval | PSP Work/f | PSP Arena | Missing Check |
|---|---:|:---:|---:|---:|---:|---:|---:|---:|---|
| **Effect UI** | **12/12** | **PASS** | **94** | 0 / 3.6 | 646 KB | 6895 ms | 7.56 ms | 1.05 MB | — |
| **SolidJS** | 11/12 | FAIL | 113 | 0 / 1.6 | **109 KB** | **540 ms** | **6.16 ms** | **0.22 MB** | `lin_p1_concurrent_rollback_retry` |
| **React 19** | 11/12 | FAIL | 109 | 0 / 1.6 | 236 KB | 1010 ms | 7.55 ms | 0.47 MB | `lin_p1_concurrent_rollback_retry` |
| **Svelte 5** | 11/12 | FAIL | 96 | 0 / 1.6 | 169 KB | 806 ms | 6.37 ms | 0.35 MB | `lin_p1_concurrent_rollback_retry` |

### `lody` (`LodyAI/Lody` Brownfield Migration, 12 checks)
| Framework | Checks | Strict Pass | Nodes | Idle / Active Ops | Minified JS | PSP Cold Eval | PSP Work/f | PSP Arena | Missing Check |
|---|---:|:---:|---:|---:|---:|---:|---:|---:|---|
| **Effect UI** | **12/12** | **PASS** | **86** | 0 / 1.0 | 630 KB | 6713 ms | **4.05 ms** | 1.03 MB | — |
| **SolidJS** | **12/12** | **PASS** | 90 | 0 / 1.0 | **105 KB** | **491 ms** | 4.69 ms | **0.21 MB** | — |
| **React 19** | **12/12** | **PASS** | 92 | 0 / 1.1 | 226 KB | 928 ms | 5.00 ms | 0.46 MB | — |
| **Svelte 5** | 10/12 | FAIL | 94 | 0 / 0.8 | 157 KB | 773 ms | 4.74 ms | 0.33 MB | `lody_p1_tool_toggle`, `lody_p3_concurrent_streams` |

### `clear` (Gesture-Driven Todo + Subtasks + Bulk Undo, 19 checks)
| Framework | Checks | Strict Pass | Nodes | Idle / Active Ops | Minified JS | PSP Cold Eval | PSP Work/f | PSP Arena | Missing Checks |
|---|---:|:---:|---:|---:|---:|---:|---:|---:|---|
| **Effect UI** | **18/19** | FAIL | **66** | 0 / 5.1 | 651 KB | 6780 ms | **1.96 ms** | 1.07 MB | `p3_subtasks` |
| **SolidJS** | **18/19** | FAIL | 67 | 0 / 4.1 | **109 KB** | **458 ms** | 2.05 ms | **0.24 MB** | `p3_subtasks` |
| **React 19** | 3/19 | FAIL | 3 | 0 / 0.0 | 238 KB | 929 ms | 1.99 ms | 0.50 MB | Runtime crash on Todos screen (`unknown class` dynamic literal) |
| **Svelte 5** | 16/19 | FAIL (PSP) | 66 | 0 / 5.9 | 167 KB | Boot fail | — | — | `p2_undo_delete`, `p3_subtasks`, `p3_bulk_select_undo`, PSP FAIL |

## 3. Why the Ranking Flips Between `deepseek-flash` and Frontier

1. **Effect UI scales best with model capability**: On `deepseek-flash`, Effect UI stalled on `lody` (`0/12`) due to `Schema`/Elm boilerplate turn overhead. With a frontier model that clears that syntax threshold cleanly, Effect UI's strict `Model` + `TaggedEnum` + `PocketCommand` architecture delivered **54/55 checks (98.2%)** and was the **only framework to pass `lin_p1_concurrent_rollback_retry` (`12/12` on `linear`)**, matching its `deepseek-flash` win on `linear`! Its trade-off remains purely hardware startup/footprint: **~6.7–6.9 s** cold eval and **~1.05 MB** arena on PSP 333MHz.
2. **SolidJS is the #1 all-around Pareto choice**: Just 1 check behind Effect UI (`53/55` vs `54/55`), zero crashes across all 4 tasks, and **14× faster PSP cold boot** (`458–540 ms` vs `6713–6895 ms`), **6× smaller JS bundle** (`103–109 KB` vs `630–651 KB`), and **4.7× smaller PSP arena** (`0.21–0.24 MB` vs `1.03–1.07 MB`).
3. **React 19 loses its #1 crown on frontier**: React nailed `lody` and `affine` (`12/12` each) and matched Solid/Svelte on `linear` (`11/12`), but tripped on `clear` (`3/19`) because React's `className` ergonomics tempted the agent into runtime template-string concatenation + calling `jump(node, "zIndex", ...)`, crashing the Todos mount where `bun run sim` only inspected the initial Lists screen.
4. **Svelte 5 recovers strongly in authoring (`49/55`, up from `26/55` on DeepSeek) but still hits PSP runtime issues on `clear`**: `clear/svelte` failed `PPSSPPHeadless` boot (`PocketJS-bench.jsonl` empty) even when minified to 167 KB, mirroring the `deepseek-flash` `clear/svelte` PSP failure.
