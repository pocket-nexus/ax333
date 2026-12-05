# AX333 React 19 vs React 19 + ImmerJS Comparison

- **Independent Variable**: Plain **React 19** (`react`, standard immutable updates without Immer) vs **React 19 + ImmerJS** (`react-immer`, `immer@11.2.14` + `use-immer@0.11.0` draft mutations).
- **Controlled Variables**: Identical React 19 PocketJS custom reconciler (`@pocketjs/react-adapter`), identical 4 blinded 3-phase AX333 tasks (`clear`, `linear`, `lody`, `affine`, 69 deterministic checks total), identical strict performance budgets (`idleOps <= 1/f`, `activeOps <= 25/f`, `liveNodes <= 145`), and identical **Sony PSP 333MHz 60fps** gate (`PPSSPPHeadless`, `POCKETJS_MINIFY=1`).
- **Models Evaluated**:
  - **DeepSeek-V4.1-Flash** (`deepseek-flash`, harness: `pi` (`@earendil-works/pi-coding-agent`, isolated 3-phase turns), run: `ax333-react-immer-deepseek`)
  - **Codex GPT-6.2-Astra (xhigh)** (`gpt-6.2-astra (reasoning=xhigh)`, harness: `codex exec` / `codex exec resume` (isolated `--ignore-user-config`, 3-phase turns), run: `ax333-react-immer-codex-astra-xhigh`)
- **Scoring Modes** (identical to main AX333 leaderboards):
  - **Raw Functional (%)**: Weighted deterministic check pass rate (`0..100`).
  - **Modern Hardware (PSP OFF)**: `modernPct = perfPass ? rawPct : rawPct * 0.5`.
  - **333MHz Physics (PSP ON)**: `physics333Pct = modernPct * min(1, 16.67/avg_ms) * min(1, 45/peak_ms) * min(1, 8MB/arena)` (`0` on boot/timeout failure).

## 1. Executive Summary (4-Task Averages)

| Model | Variant | Raw Avg | Modern Avg | 333MHz Avg | Checks | Perf Gate | PSP 60fps | Total Tokens | kTok / Modern Pt |
|---|---|---:|---:|---:|---:|:---:|:---:|---:|---:|
| **DeepSeek-V4.1-Flash** | React 19 (No Immer) (`react`) | 89.5 | **77.0** | **46.8** | 63/69 | 3/4 | 0/4 | 57.46M | 746k |
| **DeepSeek-V4.1-Flash** | React 19 + ImmerJS (`react-immer`) | 91.3 | **91.3** | **55.3** | 64/69 | 4/4 | 1/4 | 56.46M | 618k |
| **DeepSeek-V4.1-Flash** | **Δ (Immer − Plain)** | **+1.8** | **+14.3** | **+8.5** | +1 | +1 | +1 | -1.00M | -128k |
| **Codex GPT-6.2-Astra (xhigh)** | React 19 (No Immer) (`react`) | 97.3 | **97.3** | **85.0** | 66/69 | 4/4 | 2/4 | 105.22M | 1081k |
| **Codex GPT-6.2-Astra (xhigh)** | React 19 + ImmerJS (`react-immer`) | 96.3 | **96.3** | **69.6** | 67/69 | 4/4 | 1/4 | 96.04M | 997k |
| **Codex GPT-6.2-Astra (xhigh)** | **Δ (Immer − Plain)** | **-1.0** | **-1.0** | **-15.4** | +1 | 0 | -1 | -9.18M | -84k |

## 2. Per-Task Score Comparison (All 4 Tasks)

### DeepSeek-V4.1-Flash (`deepseek-flash`)

| Task | Plain Raw | Immer Raw | Δ Raw | Plain Modern | Immer Modern | Δ Modern | Plain 333MHz | Immer 333MHz | Δ 333MHz |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `clear` | 93.8 (21/22) | 86.4 (20/22) | -7.4 | 93.8 (21/22) | 86.4 (20/22) | **-7.4** | 52.4 (21/22 PSP↓) | 86.4 (20/22) | **+34.0** |
| `linear` | 100.0 (16/16) | 100.0 (16/16) | 0.0 | 100.0 (16/16) | 100.0 (16/16) | **0.0** | 71.3 (16/16 PSP↓) | 65.4 (16/16 PSP↓) | **-5.9** |
| `lody` | 64.2 (11/16) | 79.0 (13/16) | +14.8 | 64.2 (11/16) | 79.0 (13/16) | **+14.8** | 38.8 (11/16 PSP↓) | 49.4 (13/16 PSP↓) | **+10.6** |
| `affine` | 100.0 (15/15) | 100.0 (15/15) | 0.0 | 50.0 (15/15 PERF↓) | 100.0 (15/15) | **+50.0** | 24.7 (15/15 PSP↓) | 20.1 (15/15 PSP↓) | **-4.6** |
| **Average** | **89.5** | **91.3** | **+1.8** | **77.0** | **91.3** | **+14.3** | **46.8** | **55.3** | **+8.5** |

### Codex GPT-6.2-Astra (xhigh) (`gpt-6.2-astra (reasoning=xhigh)`)

| Task | Plain Raw | Immer Raw | Δ Raw | Plain Modern | Immer Modern | Δ Modern | Plain 333MHz | Immer 333MHz | Δ 333MHz |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `clear` | 95.6 (20/22) | 100.0 (22/22) | +4.4 | 95.6 (20/22) | 100.0 (22/22) | **+4.4** | 95.6 (20/22) | 100.0 (22/22) | **+4.4** |
| `linear` | 100.0 (16/16) | 100.0 (16/16) | 0.0 | 100.0 (16/16) | 100.0 (16/16) | **0.0** | 90.0 (16/16 PSP↓) | 63.3 (16/16 PSP↓) | **-26.7** |
| `lody` | 93.8 (15/16) | 93.8 (15/16) | 0.0 | 93.8 (15/16) | 93.8 (15/16) | **0.0** | 54.4 (15/16 PSP↓) | 24.8 (15/16 PSP↓) | **-29.6** |
| `affine` | 100.0 (15/15) | 91.4 (14/15) | -8.6 | 100.0 (15/15) | 91.4 (14/15) | **-8.6** | 100.0 (15/15) | 90.3 (14/15 PSP↓) | **-9.7** |
| **Average** | **97.3** | **96.3** | **-1.0** | **97.3** | **96.3** | **-1.0** | **85.0** | **69.6** | **-15.4** |

## 3. Per-Task Runtime & Sony PSP 333MHz Telemetry

| Model | Task | Variant | Checks | Perf Gate | PSP 60fps | Live Nodes | Idle/Active Ops | Bundle | Cold Eval | Avg Work/f | Peak Work/f | Arena | Failure Detail |
|---|---|---|---:|:---:|:---:|---:|---:|---:|---:|---:|---:|---:|---|
| DeepSeek-V4.1-Flash | `clear` | `react` | 21/22 | PASS | FAIL | 145 | 0 / 3.9 | 244 KB | 1077 ms | 6.70 ms | 80.50 ms | 0.52 MB | max_work_us=80501 > 45000us (interactive frame hitch) |
| DeepSeek-V4.1-Flash | `clear` | `react-immer` | 20/22 | PASS | PASS | 140 | 0 / 3.6 | 254 KB | 1010 ms | 4.00 ms | 30.87 ms | 0.53 MB | — |
| DeepSeek-V4.1-Flash | `linear` | `react` | 16/16 | PASS | FAIL | 123 | 0 / 8 | 238 KB | 1047 ms | 10.71 ms | 63.16 ms | 0.47 MB | max_work_us=63157 > 45000us (interactive frame hitch) |
| DeepSeek-V4.1-Flash | `linear` | `react-immer` | 16/16 | PASS | FAIL | 134 | 0 / 6.8 | 252 KB | 1119 ms | 11.41 ms | 68.78 ms | 0.50 MB | max_work_us=68781 > 45000us (interactive frame hitch) |
| DeepSeek-V4.1-Flash | `lody` | `react` | 11/16 | PASS | FAIL | 116 | 0 / 1 | 235 KB | 988 ms | 13.73 ms | 74.51 ms | 0.47 MB | max_work_us=74513 > 45000us (interactive frame hitch) |
| DeepSeek-V4.1-Flash | `lody` | `react-immer` | 13/16 | PASS | FAIL | 96 | 0 / 1.1 | 246 KB | 1018 ms | 14.02 ms | 71.93 ms | 0.50 MB | max_work_us=71929 > 45000us (interactive frame hitch) |
| DeepSeek-V4.1-Flash | `affine` | `react` | 15/15 | FAIL | FAIL | 205 | 0 / 11.4 | 245 KB | 1038 ms | 18.00 ms | 84.23 ms | 0.51 MB | avg_work_us=18003 > 16667us (missed 60fps); max_work_us=84229 > 45000us (interactive frame hitch) |
| DeepSeek-V4.1-Flash | `affine` | `react-immer` | 15/15 | PASS | FAIL | 137 | 0 / 13.2 | 245 KB | 1030 ms | 50.02 ms | 74.41 ms | 0.50 MB | avg_work_us=50024 > 16667us (missed 60fps); max_work_us=74413 > 45000us (interactive frame hitch) |
| Codex GPT-6.2-Astra (xhigh) | `clear` | `react` | 20/22 | PASS | PASS | 105 | 0 / 2.6 | 235 KB | 984 ms | 4.07 ms | 23.59 ms | 0.48 MB | — |
| Codex GPT-6.2-Astra (xhigh) | `clear` | `react-immer` | 22/22 | PASS | PASS | 94 | 0 / 3.6 | 247 KB | 1008 ms | 3.79 ms | 23.15 ms | 0.52 MB | — |
| Codex GPT-6.2-Astra (xhigh) | `linear` | `react` | 16/16 | PASS | FAIL | 145 | 0 / 3.4 | 245 KB | 1130 ms | 9.52 ms | 50.00 ms | 0.48 MB | max_work_us=49996 > 45000us (interactive frame hitch) |
| Codex GPT-6.2-Astra (xhigh) | `linear` | `react-immer` | 16/16 | PASS | FAIL | 142 | 0 / 3.4 | 254 KB | 1173 ms | 12.53 ms | 71.12 ms | 0.52 MB | max_work_us=71116 > 45000us (interactive frame hitch) |
| Codex GPT-6.2-Astra (xhigh) | `lody` | `react` | 15/16 | PASS | FAIL | 139 | 0 / 0.3 | 233 KB | 1027 ms | 15.16 ms | 77.65 ms | 0.47 MB | max_work_us=77651 > 45000us (interactive frame hitch) |
| Codex GPT-6.2-Astra (xhigh) | `lody` | `react-immer` | 15/16 | PASS | FAIL | 143 | 0 / 0.3 | 244 KB | 1074 ms | 19.68 ms | 143.92 ms | 0.50 MB | avg_work_us=19683 > 16667us (missed 60fps); max_work_us=143923 > 45000us (interactive frame hitch) |
| Codex GPT-6.2-Astra (xhigh) | `affine` | `react` | 15/15 | PASS | PASS | 136 | 0 / 2.1 | 254 KB | 1229 ms | 16.34 ms | 40.92 ms | 0.50 MB | — |
| Codex GPT-6.2-Astra (xhigh) | `affine` | `react-immer` | 14/15 | PASS | FAIL | 136 | 0 / 1.4 | 251 KB | 1198 ms | 16.87 ms | 40.48 ms | 0.50 MB | avg_work_us=16871 > 16667us (missed 60fps) |

## 4. Token Usage, Authoring Effort & Code Footprint

| Model | Variant | LOC (4 tasks) | Output | Uncached In | Cache Read | Total Tokens | Wall Time | kTok / Modern Pt | kOut / Check |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| **DeepSeek-V4.1-Flash** | React 19 (No Immer) | 6690 | 0.78M | 0.32M | 56.37M | **57.46M** | 3367s | 746k | 12.3k |
| **DeepSeek-V4.1-Flash** | React 19 + ImmerJS | 6416 | 0.77M | 0.38M | 55.31M | **56.46M** | 3536s | 618k | 12.1k |
| **Codex GPT-6.2-Astra (xhigh)** | React 19 (No Immer) | 4045 | 0.75M | 1.67M | 102.80M | **105.22M** | 12180s | 1081k | 11.3k |
| **Codex GPT-6.2-Astra (xhigh)** | React 19 + ImmerJS | 3730 | 0.67M | 1.55M | 93.81M | **96.04M** | 11526s | 997k | 10.0k |

## 5. Per-Check Differences (`react` vs `react-immer`)

### DeepSeek-V4.1-Flash

#### `clear`

| Check | Phase | React 19 | React 19 + ImmerJS | Detail |
|---|---:|:---:|:---:|---|
| `p3_buttons_nav` | P3 | PASS | FAIL | BTN.DOWN + BTN.CIRCLE on Lists screen did not open Personal list |

#### `lody`

| Check | Phase | React 19 | React 19 + ImmerJS | Detail |
|---|---:|:---:|:---:|---|
| `lody_p3_queue_auto_drain` | P3 | FAIL | PASS | queued turn did not auto-drain after active stream completed |
| `lody_p3_cascading_archive_undo_and_idempotency` | P3 | FAIL | PASS | rapid double-tap Approve was not idempotent (expected 1 confirmation, got 2) |
| `lody_p3_interactive_diff_hunks_and_reflow` | P3 | PASS | FAIL | Accepting src/auth.ts did not update header to "Diff (1)" |
| `lody_p3_split_pin_dual_stream_and_leaks` | P3 | FAIL | PASS | Split Pin view did not render pinned sess-1 and active sess-3 live messages simultaneously |

### Codex GPT-6.2-Astra (xhigh)

#### `clear`

| Check | Phase | React 19 | React 19 + ImmerJS | Detail |
|---|---:|:---:|:---:|---|
| `p1_open_list` | P1 | FAIL | PASS | opening list 0 did not show "Pinch two rows apart to insert" |
| `p1_swipe_complete` | P1 | FAIL | PASS | completed item vanished instead of moving to done pile |

#### `affine`

| Check | Phase | React 19 | React 19 + ImmerJS | Detail |
|---|---:|:---:|:---:|---|
| `edgeless_p3_dynamic_reparent_and_zorder` | P3 | PASS | FAIL | tapping "Front" did not raise "LiveData" above "BlockSuite" in render order (27 vs 31) |

## 6. ImmerJS Isolation & Adoption Audit

| Model | Task | `react` imports Immer? | `react-immer` uses Immer? | `react-immer` Immer Files |
|---|---|:---:|:---:|---|
| DeepSeek-V4.1-Flash | `clear` | No | Yes (`immer` + `use-immer`) | `src/App.tsx`, `src/state/store.ts` |
| DeepSeek-V4.1-Flash | `linear` | No | Yes (`use-immer`) | `src/App.tsx` |
| DeepSeek-V4.1-Flash | `lody` | No | Yes (`use-immer`) | `src/App.tsx` |
| DeepSeek-V4.1-Flash | `affine` | No | Yes (`immer`) | `src/App.tsx` |
| Codex GPT-6.2-Astra (xhigh) | `clear` | No | Yes (`immer` + `use-immer`) | `src/App.tsx`, `src/listState.ts` |
| Codex GPT-6.2-Astra (xhigh) | `linear` | No | Yes (`immer`) | `src/workbench.ts` |
| Codex GPT-6.2-Astra (xhigh) | `lody` | No | Yes (`use-immer`) | `src/useWorkspace.ts` |
| Codex GPT-6.2-Astra (xhigh) | `affine` | No | Yes (`immer`) | `src/edgeless/editor.ts` |

## 7. Key Takeaways & Measurement Notes

- **DeepSeek-V4.1-Flash**: Introducing ImmerJS raised Modern Hardware average from **77.0 -> 91.3 (+14.3)** and 333MHz Physics average from **46.8 -> 55.3 (+8.5)** (`63/69 -> 64/69` checks, Perf Gate `3/4 -> 4/4`, PSP 60fps `0/4 -> 1/4`), while reducing authored code (`6690 -> 6416` LOC) and token cost per Modern point (`746k -> 618k`).
- **Codex GPT-6.2-Astra (xhigh)**: Total checks edged up (`66/69 -> 67/69`, achieving a `22/22` strict pass on `clear` vs `20/22` without Immer) with fewer LOC (`4045 -> 3730`) and fewer tokens (`105.22M -> 96.04M`), while weighted Modern Avg dipped slightly (**97.3 -> 96.3, -1.0**) due to one missed z-order check on `affine`. Under the **333MHz PSP QuickJS gate**, ImmerJS Proxy/copy-on-write overhead increased peak frame work on `linear` (`50.0 -> 71.1 ms`) and `lody` (`77.7 -> 143.9 ms`) and nudged `affine` avg work from `16.34 ms` (PASS) to `16.87 ms` (FAIL), lowering Codex's 333MHz Physics average from **85.0 -> 69.6 (-15.4)**.
- **Token telemetry note**: In the Codex `clear` trial, both `react` and `react-immer` reached the 25-minute Phase 3 timeout (`1500s`) after completing code edits and verification, so Codex did not emit a final Phase 3 `turn.completed` usage record for either variant; Phase 1–2 tokens are included symmetrically for both. All other 14 trials emitted complete 3-phase token usage.
