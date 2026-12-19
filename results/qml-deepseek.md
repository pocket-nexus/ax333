# AX333: QML / Qt Quick 6.12 on DeepSeek-Flash (n = 3)

How does a QML (Qt Quick) app written by `deepseek-flash` compare with the PocketJS
frameworks and the native LVGL stacks on the same four AX333 tasks?

## Setup

- **Model**: `deepseek-flash` via `pi` (`--provider=deepseek`), run 2026-12-18.
- **Runs**: `ax333-qml-deepseek-v2-r1`, `r2`, `r3`: 4 tasks × 3 reps = 12 trials, `--difficulty=hard`
  (3 phases, 40 turns/phase, `--timeout-min=12`, strict perf gate: idle ≤ 1 op/f, active ≤ 25 op/f, liveNodes ≤ 145).
  The published numbers come from the `-regraded` copies, graded with the final host (see "Harness changes").
- **Runtime**: Qt 6.12.1 (Homebrew `qtdeclarative`), offscreen QPA, software scene graph. The host is
  `native/qml/host/qml_host.cpp`, loaded by `native/qml/sim-world.ts`. It uses a virtual 60 Hz clock for
  the event dispatcher, timers and animation driver, and injects touch through `QWindowSystemInterface`.
  Qt Quick therefore handles press delivery, grabs, handlers and Flickable physics itself.
- **Prompts**: the same task prompts as the PocketJS track, with framework vocabulary mapped to QML by
  `lib/qml-prompt-map.ts` (that step rejects any PocketJS term left over). The domain modules are the same
  TypeScript sources transpiled to ES2017 `.mjs` (`lib/qml-scaffold.ts`). Graders are unchanged. QML apps
  expose the same tree/text/class vocabulary (`bg-[#…]`, `bevel-[…]`, gradients) as PocketJS hosts.
- **Score**: Raw = weighted checks; Modern = Raw if the perf gate passes, else Raw × 0.5.
  There is **no 333 MHz score**: Qt does not run on the PSP, so the PSP gate is skipped for `qml`.
  Rank QML by **Modern** only.

## Results

| Run | Checks | Raw | Modern | Tokens (M) |
|---|---:|---:|---:|---:|
| r1 | 67/69 | 96.3 | 96.3 | 41.9 |
| r2 | 63/69 | 93.8 | 93.8 | 43.4 |
| r3 | 58/69 | 85.1 | 72.6 | 40.0 |
| **mean** | **62.7/69** | **91.7** | **87.5 ± 13.0** | **41.8** |

| Task | Checks | Raw ± SD | Modern ± SD | Perf | Active op/f | Nodes | Tok/trial (M) | LOC |
|---|---:|---:|---:|:---:|---:|---:|---:|---:|
| clear | 17.0/22 | 75.9 ± 31.5 | 75.9 ± 31.5 | 3/3 | 2.0 | 53 | 11.4 | 2028 |
| linear | 15.7/16 | 97.1 ± 5.1 | 97.1 ± 5.1 | 3/3 | 5.9 | 114 | 9.8 | 1657 |
| lody | 15.0/16 | 93.8 ± 6.2 | 93.8 ± 6.2 | 3/3 | 1.0 | 83 | 6.7 | 1280 |
| affine | 15.0/15 | 100.0 ± 0.0 | 83.3 ± 28.9 | 2/3 | 3.9 | 144 | 13.9 | 1502 |

### Modern leaderboard (DeepSeek-Flash)

| # | Stack | Modern | Raw | 333MHz | Checks | Perf gate | Tok/task (M) | Source |
|---:|---|---:|---:|---:|---:|:---:|---:|---|
| 1 | C + LVGL 9.6 | 93.8 | 93.8 | 91.4 | 65.3/69 | 12/12 | 14.2 | native, pre-1214, n=3 |
| 2 | React 19 | 88.6 | 96.5 | 64.1 | 67/69 | 10/12 | 11.5 | PocketJS, 1214, n=3 |
| **3** | **QML / Qt Quick 6.12** | **87.5** | **91.7** | n/a | 62.7/69 | 11/12 | **10.4** | Qt host, 2026-12-18, n=3 |
| 4 | Vanilla | 84.2 | 91.3 | 84.2 | 63.7/69 | 10/12 | 13.6 | PocketJS, 1214, n=3 |
| 5 | Rezor | 83.8 | 89.2 | 83.8 | 62.3/69 | 10/12 | 13.4 | PocketJS, 1214, n=3 |
| 6 | Effect UI | 78.2 | 80.7 | 58.8 | 57.7/69 | 11/12 | 11.4 | PocketJS, 1214, n=3 |
| 7 | MoonBit + LVGL 9.6 | 73.4 | 75.3 | 64.6 | 52.3/69 | 11/12 | 14.4 | native, pre-1214, n=3 |
| 8 | Angular 22 | 72.7 | 83.3 | 0.0 | 57/69 | 8/12 | 14.4 | PocketJS, 1214, n=3 |
| 9 | SolidJS | 69.2 | 85.0 | 65.5 | 59/69 | 8/12 | 11.5 | PocketJS, 1214, n=3 |
| 10 | hd-lang + LVGL 9.6 | 67.4 | 70.4 | 66.4 | 48.0/69 | 10/12 | 13.6 | native, pre-1214, n=3 |
| 11 | Svelte 5 | 66.2 | 70.4 | 54.6 | 48.3/69 | 11/12 | 13.2 | PocketJS, 1214, n=3 |
| 12 | Vue Vapor | 52.1 | 75.3 | 41.8 | 53.3/69 | 6/12 | 13.4 | PocketJS, 1214, n=3 |

Native-stack scores are recomputed with the same formulas from the per-trial checks in
`results/native-stacks-deepseek.json`.

### Per-task Modern vs the 1214 PocketJS frameworks

| Task | SolidJS | Vue Vapor | Svelte 5 | Effect UI | Vanilla | React 19 | Angular 22 | Rezor | **QML** |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| clear | 70.1 | 44.6 | 58.2 | 90.3 | 86.6 | 100.0 | 66.7 | 97.9 | **75.9** |
| linear | 74.8 | 54.3 | 70.8 | 71.9 | 95.3 | 97.1 | 92.1 | 65.2 | **97.1** |
| lody | 82.6 | 60.9 | 62.6 | 84.9 | 95.9 | 91.8 | 89.7 | 95.9 | **93.8** |
| affine | 49.2 | 48.4 | 73.1 | 65.7 | 59.1 | 65.2 | 42.4 | 75.9 | **83.3** |

The same formulas on the native stacks give, for clear / linear / lody / affine:

- C + LVGL: 99.3 / 97.1 / 88.9 / 89.7
- MoonBit: 64.9 / 49.9 / 86.0 / 92.6
- hd: 59.6 / 74.2 / 62.0 / 74.0

## Takeaways

1. **QML is in the top group on Modern score.** At 87.5 it sits with React (88.6), Vanilla (84.2) and Rezor (83.8).
   The run-to-run SD of 13 is much larger than those gaps, so treat this as a tie, not a ranking.
   Only C + LVGL is clearly ahead.
2. **Strongest functional result on `affine`.** All 3 trials passed 15/15 checks. The best mean elsewhere is
   14.7/15 (Solid, React), and among PocketJS frameworks QML has the highest affine Modern score (83.3 vs
   Rezor's 75.9). Native MoonBit (92.6) and C + LVGL (89.7) still score higher Modern on affine, because QML r3
   missed the perf gate by one node (liveNodes 146 > 145), which halved that trial.
3. **Weakest on `clear`.** The large variance comes from one failure pattern specific to QML, covered below.
4. **Fewest tokens per task**: 10.4M, against 11.4–14.4M for every other stack.

## Failure analysis

Each failed check was replayed in the host to separate model bugs from harness bugs.

- **clear r2 / r3 (−4 / −11 checks): a constant read from the wrong module.**
  - r2 binds `height: KP.KB_H`, but `KB_H` is exported by `metrics.mjs`, not `keypad.mjs`. The value is
    `undefined`, so Qt silently resets `height` to 0 and the keypad cannot be tapped.
  - r3 reads `M.KEYPAD_TOP`, which lives in `keypad.mjs`. The result is `NaN`, so the keypad is laid out at
    y = 0 over the list rows.
  - In both cases every keypad-dependent check fails (`p1_pull_create`, `p1_tap_edit`, `p1_pinch_insert`,
    `p2_create_list`, and in r3 the downstream phase-3 checks too).
  - TypeScript rejects this at `check` time in the PocketJS track. QML gets no static checking of JS-module
    imports, and Qt prints no warning for either value. This is a real cost of QML's dynamic typing.
- **lody `lody_p3_spawn_subtab_composition` (r1, r2).** Collapsing the parent does hide the child rows in the
  sidebar. Both apps, however, make the new "Sub-tab 1" the active session, so its title remains in the chat
  header, and the grader checks that the text is absent from the whole tree. This check is stricter than its
  description, but every framework is graded by it.
- Other model bugs, one each: linear r1 blocker guard; lody r2 `BTN.LEFT` collapse; affine r3 liveNodes 146.

## Harness changes during the run

- **Guide fix and pilot exclusion.** The pilot (`ax333-qml-deepseek-r1`, 88.2 Modern) ran with a guide that
  described Qt Quick press delivery wrongly: default `TapHandler`s take only a passive grab. It is excluded,
  and the corrected guide is what r1–r3 used.
- **Determinism.** The host cached per-class metadata keyed by QML meta-objects, which can be freed and reused.
  This gave nondeterministic trees under load. It is now keyed by the static C++ meta-object and copied by value.
- **Tree fidelity.** The tree previously listed children in declaration order and reported boxes without
  `scale`. It now uses paint order (`paintOrderChildItems`, a stable sort by z) and scene-mapped bounding rects.
  This fixed two false negatives in every affine trial: `Front` raising via `z`, and zoom implemented with
  `scale`. All 12 trials were regraded with the final host. Two independent regrades agreed on 207/207 checks.

## Caveats

- **No PSP / 333 MHz score.** Compare QML on Modern and Raw only.
- **Op accounting is analogous, not identical.** The Qt host counts per-frame changes to item geometry, style
  and text, plus item creation and destruction. Animation-driver ticks, layout and scene-graph work are not
  counted, which matches how the LVGL host counts. Its op/f numbers sit on a similar scale to PocketJS host
  ops, but they are a different measurement.
- **Model drift.** The 1214 PocketJS runs and the native stacks were measured on earlier dates (native stacks
  before 1214). The QML runs used the 2026-12-18 endpoint.
- **n = 3** with high variance on `clear` and `affine`.

## Reproduce

```bash
brew install qtdeclarative          # Qt 6.12; the host builds itself on first use into ~/.cache/ax333-qml/
for r in 1 2 3; do
  POCKETJS_MINIFY=1 bun run bench -- --task=all --frameworks=qml --difficulty=hard \
    --timeout-min=12 --concurrency=4 --run-id=ax333-qml-deepseek-v2-r$r
  bun scripts/regrade.ts --run=.ax333-runs/ax333-qml-deepseek-v2-r$r --jobs=4
done
bun scripts/compare-qml.ts --fails .ax333-runs/ax333-qml-deepseek-v2-r{1,2,3}-regraded
```
