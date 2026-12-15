# AX333 DeepSeek-V4.1-Flash Benchmark Results: Rezor (`@rezor/web`)

- **Framework**: **Rezor** (`@rezor/web`, sourced from `https://rezor-web.pages.dev/`, authentic Babel compiler plugin + fine-grained compiled-template runtime adapted over `@pocketjs/framework/adapter`)
- **Model**: `deepseek-flash`
- **Run ID**: `ax333-rezor-deepseek-r2` (clean run after aligning `FRAMEWORK_GUIDE.md` touch-gesture guidance with the other 8 frameworks)
- **Baseline Reference**: `results/deepseek-flash.md` (`ax333-final-deepseek-regraded`, 7 frameworks × 4 tasks)
- **Difficulty**: `preset=hard`, `phases=3`, `maxTurns=40`, `idleOps<=1/f`, `activeOps<=25/f`, `liveNodes<=145`, `psp=60fps`, `POCKETJS_MINIFY=1`
- **Scoring Modes** (identical to `scripts/summarize.ts` / `results/deepseek-flash.md`):
  - **Modern Hardware (PSP OFF)**: `modernPct = perfPass ? rawPct : rawPct * 0.5`
  - **333MHz Physics (PSP ON)**: `physics333Pct = modernPct * min(1, 16.67/avg_ms) * min(1, 45/peak_ms) * min(1, 8MB/arena)` (`0` on boot/timeout fail)

## 1. 333MHz Physics Leaderboard (PSP Gate ON)

| # | Framework | 333MHz Avg | clear | linear | lody | affine | PSP 60fps | Mean Eval | Mean Work/f | Worst Peak/f | Mean Arena |
|---:|---|---:|---:|---:|---:|---:|:---:|---:|---:|---:|---:|
| 1 | **Vanilla** (`vanilla`) | **85.8** | 100.0 (22/22) | 91.3 (15/16) | 85.2 (14/16) | 66.7 (11/15) | **4/4** | 431 ms | 7.19 ms | 32.70 ms | 0.20 MB |
| 2 | **Rezor** (`rezor`) | **84.9** | **92.6 (21/22)** | **76.3 (13/16)** | **87.7 (14/16)** | **83.2 (12/15)** | **4/4** | **586 ms** | **8.75 ms** | **39.99 ms** | **0.28 MB** |
| 3 | **Svelte 5** (`svelte`) | **62.6** | 84.7 (17/22) | 100.0 (16/16) | 38.5 (7/16) | 27.2 (15/15 PSP↓) | 3/4 | 863 ms | 14.74 ms | 67.82 ms | 0.37 MB |
| 4 | **Effect UI** (`effect-ui`) | **59.4** | 67.7 (15/22) | 90.9 (15/16 PSP↓) | 73.7 (14/16 PSP↓) | 5.4 (12/15 PSP↓) | 1/4 | 6828 ms | 28.88 ms | 126.23 ms | 1.05 MB |
| 5 | **Vue Vapor** (`vue-vapor`) | **57.3** | 61.5 (14/22) | 85.8 (14/16) | 79.0 (13/16) | 3.0 (15/15 PSP↓) | 3/4 | 1185 ms | 22.03 ms | 179.28 ms | 0.53 MB |
| 6 | **React 19** (`react`) | **56.8** | 88.6 (19/22) | 68.0 (15/16 PSP↓) | 61.9 (15/16 PSP↓) | 8.7 (15/15 PSP↓) | 1/4 | 989 ms | 20.85 ms | 78.18 ms | 0.48 MB |
| 7 | **SolidJS** (`solid`) | **46.9** | 46.9 (21/22 PERF↓) | 100.0 (16/16) | 15.1 (3/16) | 25.8 (14/15 PSP↓) | 3/4 | 540 ms | 11.30 ms | 49.47 ms | 0.23 MB |
| 8 | **Angular 22** (`angular`) | **0.0** | 0.0 (20/22 PSP↓) | 0.0 (15/16 PSP↓) | 0.0 (12/16 PSP↓) | 0.0 (15/15 PSP↓) | 0/4 | — | — | — | — |

## 2. Modern Hardware Leaderboard (PSP Gate OFF)

| # | Framework | Modern Avg | Raw Avg | clear | linear | lody | affine | Checks | Perf Gate |
|---:|---|---:|---:|---:|---:|---:|---:|---:|:---:|
| 1 | **Vanilla** (`vanilla`) | **85.8** | 85.8 | 100.0 (22/22) | 91.3 (15/16) | 85.2 (14/16) | 66.7 (11/15) | 62/69 | 4/4 |
| 2 | **Rezor** (`rezor`) | **84.9** | **84.9** | **92.6 (21/22)** | **76.3 (13/16)** | **87.7 (14/16)** | **83.2 (12/15)** | **60/69** | **4/4** |
| 3 | **Effect UI** (`effect-ui`) | **81.8** | 81.8 | 67.7 (15/22) | 91.3 (15/16) | 87.7 (14/16) | 80.7 (12/15) | 56/69 | 4/4 |
| 4 | **Svelte 5** (`svelte`) | **80.8** | 80.8 | 84.7 (17/22) | 100.0 (16/16) | 38.5 (7/16) | 100.0 (15/15) | 55/69 | 4/4 |
| 5 | **React 19** (`react`) | **80.3** | 92.8 | 88.6 (19/22) | 91.3 (15/16) | 91.4 (15/16) | 50.0 (15/15 PERF↓) | 64/69 | 3/4 |
| 6 | **Angular 22** (`angular`) | **74.5** | 87.0 | 86.4 (20/22) | 91.3 (15/16) | 70.4 (12/16) | 50.0 (15/15 PERF↓) | 62/69 | 3/4 |
| 7 | **Vue Vapor** (`vue-vapor`) | **69.1** | 81.6 | 61.5 (14/22) | 85.8 (14/16) | 79.0 (13/16) | 50.0 (15/15 PERF↓) | 56/69 | 3/4 |
| 8 | **SolidJS** (`solid`) | **51.9** | 75.1 | 46.9 (21/22 PERF↓) | 100.0 (16/16) | 15.1 (3/16) | 45.7 (14/15 PERF↓) | 54/69 | 2/4 |

## 3. Token Efficiency Comparison

| Framework | Output | Uncached In | Cache Read | Total Tokens | kTok / Modern Pt | kTok / 333MHz Pt | kOut / Check |
|---|---:|---:|---:|---:|---:|---:|---:|
| **Rezor** (`rezor`) | **0.61M** | **0.30M** | **51.58M** | **52.49M** | **618k** | **618k (#1)** | **10.1k** |
| **React 19** (`react`) | 0.58M | 0.33M | 48.34M | 49.25M | 613k (#1) | 867k | 9.1k |
| **Vanilla** (`vanilla`) | 0.69M | 0.32M | 58.25M | 59.26M | 691k | 691k | 11.1k |
| **Svelte 5** (`svelte`) | 0.70M | 0.23M | 50.50M | 51.43M | 636k | 822k | 12.7k |
| **Effect UI** (`effect-ui`) | 0.60M | 0.37M | 52.61M | 53.58M | 655k | 902k | 10.7k |
| **SolidJS** (`solid`) | 0.66M | 0.34M | 53.33M | 54.34M | 1047k | 1159k | 12.3k |
| **Vue Vapor** (`vue-vapor`) | 0.82M | 0.44M | 71.59M | 72.84M | 1054k | 1271k | 14.6k |

## 4. Per-Task Rezor Telemetry & Failure Breakdown (`ax333-rezor-deepseek-r2`)

| Task | Raw / Modern / 333MHz | AX333 Composite | Checks | Perf Gate | PSP 60fps | Live Nodes | Idle Ops/f | Active Ops/f | JS Bundle | Cold Eval | Avg Work/f | Peak Work/f | Arena | Friction |
|---|---:|---:|---:|:---:|:---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `clear` | **92.6** | 79.0 | 21/22 | PASS | PASS | 70 | 0.0 | 3.9 | 128 KB | 523 ms | 2.92 ms | 22.61 ms | 0.30 MB | 14% |
| `linear` | **76.3** | 76.3 | 13/16 | PASS | PASS | 114 | 0.0 | 5.0 | 136 KB | 642 ms | 7.19 ms | 28.19 ms | 0.27 MB | 7% |
| `lody` | **87.7** | 75.4 | 14/16 | PASS | PASS | 97 | 0.0 | 0.9 | 133 KB | 609 ms | 10.11 ms | 39.99 ms | 0.26 MB | 12% |
| `affine` | **83.2** | 82.5 | 12/15 | PASS | PASS | 134 | 0.0 | 12.1 | 126 KB | 571 ms | 14.80 ms | 36.21 ms | 0.27 MB | 3% |

### Remaining Check Failures (9 of 69 total)
- `clear` (1 fail): `p3_buttons_nav` — bottom Undo overlay hardcoded to 480px height clipped on 480×272 PSP viewport.
- `linear` (3 fails): `lin_p3_undo_offline_compound` (missing Undo button in top bar), `lin_p3_blocker_dependency_guard` (missing "Blocked by LIN-1" label), `lin_p3_multifacet_sort_focus_and_leaks` (missing Prio/Sort sidebar buttons).
- `lody` (2 fails): `lody_p3_spawn_subtab_composition` (collapsing parent did not hide both child tabs), `lody_p3_gamepad_a11y_and_motion` (`BTN.LEFT` did not collapse child rows).
- `affine` (3 fails): `edgeless_p1_drag_and_connectors` (dx=36, dy=0), `edgeless_p1_hand_pan_cull_reveal` & `edgeless_p3_hardware_camera_and_perf` (offscreen card uncull on pan).

## 5. Why Rezor Ranked #1 Among All Reactive Frameworks on AX333

1. **React-Hooks authoring ergonomics without VDOM/Fiber overhead**: `render(props)` uses standard `useState` / `useRef` / `useMemo` / `useEffect` (which DeepSeek already writes fluently with low friction: `3%–14%` verification friction and `0/37` build failures), while the `@rezor/web` Babel compiler compiles JSX views into static templates + dirty-flag bitfield patches (`_sp`, `_cls`, `_text`) with zero per-render VDOM tree allocation.
2. **Only reactive framework to pass 4/4 PSP 333MHz 60fps gates**: On `affine` (pure Edgeless infinite canvas), Rezor ran at **14.80 ms/f avg / 36.21 ms peak / 0.27 MB arena** (passing 60fps), whereas SolidJS (26.85 ms), Svelte 5 (40.71 ms), React 19 (55.39 ms), Vue Vapor (70.38 ms), and Effect UI (88.76 ms) all missed the 333MHz 60fps budget.
3. **Best 333MHz token efficiency overall**: `618 kTok / 333MHz Pt` beats every framework on the board, including Vanilla (`691k`).
4. **Methodology note**: An initial run (`ax333-rezor-deepseek-r1`) revealed a documentation bug we had accidentally introduced only in Rezor's `FRAMEWORK_GUIDE.md` example (binding `<view onPress={...}>`, whereas PocketJS touch taps require `useGesture` and none of the other 8 framework guides show `onPress`). Even in `r1`, `clear` scored 20/22 (3.1ms/f PSP PASS) and `affine` scored 15/15 (16.3ms/f PSP PASS). After removing `onPress` from the Rezor guide example to match the other 8 frameworks verbatim, `ax333-rezor-deepseek-r2` produced the clean 4-task benchmark above.
