// Pocket Linear prompts for the hd-lang + LVGL track, derived mechanically from
// the PocketJS prompts (prompts.ts): every behavioral, visual and numeric
// requirement is kept verbatim; only PocketJS/TypeScript API names are mapped
// to the hd-lang domain modules (src/domain/{metrics,sync,theme}.hd) and
// pkg.ui.Ui equivalents.

import {
  LINEAR_PHASE1_PROMPT,
  LINEAR_PHASE2_PROMPT,
  LINEAR_PHASE3_PROMPT,
  LINEAR_SYSTEM_PROMPT,
} from "./prompts.ts";

type Mapping = readonly [from: string, to: string, count?: number];

function apply(src: string, maps: readonly Mapping[], label: string): string {
  let out = src;
  for (const [from, to, count = 1] of maps) {
    const n = out.split(from).length - 1;
    if (n !== count) {
      throw new Error(`linear prompts-hd ${label}: expected ${count} match(es) for ${JSON.stringify(from)}, found ${n}`);
    }
    out = out.split(from).join(to);
  }
  return out.replace(/\bBTN\.([A-Z]+)/g, "PK_BTN_$1");
}

const SYSTEM_MAPS: Mapping[] = [
  [
    "3. Use the framework configured for this workspace — do not bypass it with raw host ops.",
    "3. Use hd-lang with the `Ui` host capability (`pkg.ui.Ui`, `ui := $.use(Ui)`, `ui.next_frame!()`, `ui.tick_ms()`) configured for this workspace — do not bypass it.",
  ],
  ["low idle HostOps", "low idle UI ops"],
];

const PHASE1_MAPS: Mapping[] = [
  [
    "- `src/domain/linear-metrics.ts` — exact `480x272` layout rects (`VIEW_BTN_RECTS`, `OFFLINE_BTN_RECT`, `PALETTE_BTN_RECT`, `FILTER_RECTS`, `SELECT_BTN_RECT`, `DETAIL_NEXT_STATUS_RECT`, `DETAIL_CYCLE_PRIO_RECT`, `DETAIL_ASSIGN_RECT`, `RETRY_BTN_RECT`, `LIST_ROW_RECT`, `VISIBLE_ROWS = 8`)",
    "- `src/domain/metrics.hd` — exact `480x272` layout rects (`VIEW_BTN_INBOX`, `VIEW_BTN_ACTIVE`, `VIEW_BTN_BACKLOG`, `OFFLINE_BTN_RECT`, `PALETTE_BTN_RECT`, `FILTER_RECT_ALL`, `FILTER_RECT_AUTH`, `FILTER_RECT_PERF`, `SELECT_BTN_RECT`, `DETAIL_NEXT_STATUS_RECT`, `DETAIL_CYCLE_PRIO_RECT`, `DETAIL_ASSIGN_RECT`, `RETRY_BTN_RECT`, `list_row_rect`, `VISIBLE_ROWS = 8`)",
  ],
  [
    "- `src/domain/linear-sync.ts` — deterministic mock sync client (`LinearSyncClient`, `seedIssues`, `nextStatus`, `nextPriority`, `statusCode`, `priorityCode`, `matchesView`, `matchesFilter`, `countByView`). Construct it with PocketJS's virtual clock: `new LinearSyncClient(after)`.",
    "- `src/domain/sync.hd` — deterministic virtual-clock mock sync client (`LinearSyncClient`, `create_sync_client()`, `seed_issues`, `next_status`, `next_priority`, `status_code`, `status_name`, `priority_code`, `priority_name`, `matches_view`, `matches_filter`, `count_by_view`). Drive it from your `while true:` loop by calling `ev := sync.poll(ui.tick_ms())` every frame (idle frames return `ev.has_events == false` for 0 UI ops).",
  ],
  [
    "- `src/domain/theme.ts` — **Windows 98 Classic** visual tokens (`WIN98`: pure static PocketJS Tailwind class strings with 3D `bevel-*` borders and navy-to-sky titlebars — zero PocketUI runtime components!).",
    "- `src/domain/theme.hd` — **Windows 98 Classic** style helpers (`style_root`, `style_panel`, `style_panel_sunken`, `style_title_bar`, `style_btn`, `style_btn_active`, `style_row_even`, `style_row_odd`, `style_row_selected`, `style_error_banner`, `style_text_*` using `ui.set_bg_color`, `ui.set_bg_grad(..., GRAD_HOR)`, `ui.set_bevel`, `ui.set_radius(o, 0)`).",
  ],
  [
    "using the `WIN98` tokens from `src/domain/theme.ts` (`#c0c0c0` chrome, `#000080 -> #1084d0` navy titlebars, raised 3D `bevel-*` buttons, sunken white ListView well, cream `#ffffe1` pending/error wells, zero `rounded*` on beveled elements, zero overflow). Do NOT fall back to dark-mode Tailwind classes!",
    "using the helpers from `src/domain/theme.hd` (`0xc0c0c0` chrome, `0x000080 -> 0x1084d0` horizontal navy titlebars, raised 3D `set_bevel` buttons, sunken white ListView well, cream `0xffffe1` pending/error wells, `radius = 0` on beveled elements, clipped overflow). Do NOT fall back to a dark theme!",
  ],
  [
    "at `VIEW_BTN_RECTS.inbox`, `VIEW_BTN_RECTS.active`, `VIEW_BTN_RECTS.backlog`",
    "at `VIEW_BTN_INBOX`, `VIEW_BTN_ACTIVE`, `VIEW_BTN_BACKLOG`",
  ],
  ["toggles `syncClient.setOffline(!offline)`.", "toggles `sync.set_offline(!offline, ui.tick_ms())`."],
  [
    "at `FILTER_RECTS.all` (`\"All\"`), `FILTER_RECTS.auth` (`\"Auth\"`), `FILTER_RECTS.perf` (`\"Perf\"`).",
    "at `FILTER_RECT_ALL` (`\"All\"`), `FILTER_RECT_AUTH` (`\"Auth\"`), `FILTER_RECT_PERF` (`\"Perf\"`).",
  ],
  [
    "with `matchesView(issue, activeView) && matchesFilter(issue, activeFilter)`",
    "with `matches_view(&issue, active_view) && matches_filter(&issue, active_filter)`",
  ],
  ["at `LIST_ROW_RECT(i)`", "at `list_row_rect(i)`"],
  [
    "displaying `issue.id`, `statusCode(issue.status)`, `priorityCode(issue.priority)`, and `issue.title` (with padding on the wrapping `<View>`, NOT on leaf `<Text>`).",
    "displaying `issue.id`, `status_code(issue.status)`, `priority_code(issue.priority)`, and `issue.title` (with padding on the wrapping row box, NOT on the label itself).",
  ],
  ["(high-priority tap gestures):", "(hit-tested via `hit_rect` on touch release):"],
  ["`status: nextStatus(issue.status)`", "`patch_status(next_status(issue.status))`"],
  ["`priority: nextPriority(issue.priority)`", "`patch_priority(next_priority(issue.priority))`"],
  ["`assignee: \"Alice\"`", "`patch_assignee(\"Alice\")`"],
  ["`syncClient.mutateIssue(...)`", "`sync.mutate_issue(issue_id, patch, false, ui.tick_ms())`", 2],
  [
    "(`res.ok === false` with `error: \"503 Unavailable\"`)",
    "(`!res.ok` with `res.error == \"503 Unavailable\"` from `sync.poll(ui.tick_ms())`)",
  ],
  [
    "call `syncClient.fetchView(view, filter, cb)`",
    "call `sync.fetch_view(view, filter, ui.tick_ms())` and process `ev.fetches` from `sync.poll(ui.tick_ms())`",
  ],
  [
    "guard with a request token / cancellation function",
    "guard with the returned request token / `sync.cancel_fetch(prev_token)`",
  ],
  ["`syncClient.onRemoteDelta`", "`ev.remote_deltas` from `sync.poll(ui.tick_ms())`"],
  [
    "via edge-detected `onFrame(buttons)` / `useFrame(buttons)`:",
    "via edge-detected `buttons := ui.next_frame!()` inside `main!`:",
  ],
  [
    "(`animate()` on a selection indicator/detail transition or kinetic `createScroller`, NOT `immediate: true`!).",
    "(`ui.anim_prop(...)` on a selection indicator/detail transition or kinetic `ui.scroller_scroll_to(...)`, NOT `ui.scroller_jump_to(...)`!).",
  ],
  ["Keep **idle frames at 0 HostOps**", "Keep **idle frames at 0 UI ops**"],
];

const PHASE2_MAPS: Mapping[] = [
  ["Check `src/domain/linear-metrics.ts`", "Check `src/domain/metrics.hd`"],
  ["`PALETTE_ITEM_RECT`", "`palette_item_rect`"],
  ["`PALETTE_ITEM_RECT(0..3)`", "`palette_item_rect(0..3)`"],
  ["(with smooth `animate()` entrance!)", "(with smooth `ui.anim_prop` entrance!)", 2],
  ["via `mutateIssue`", "via `sync.mutate_issue`", 2],
  ["dispatches `mutateIssue`", "dispatches `sync.mutate_issue`", 2],
  [
    "Remember `LinearSyncClient` returns `{ ok: false, error: \"Conflict\", conflictServerIssue }`",
    "Remember `LinearSyncClient.poll(now_ms)` returns `MutationResult` with `ok == false`, `error == \"Conflict\"`, and `conflict_server_issue == .Some(remote)`",
  ],
  ["settles with `conflictServerIssue`,", "settles with `conflict_server_issue: .Some(remote)`,"],
  ["with `{ forceOverwrite: true }`,", "with `force_overwrite = true`,"],
  ["adopts `conflictServerIssue`", "adopts `remote`"],
  ["0 idle HostOps", "0 idle UI ops"],
];

const PHASE3_MAPS: Mapping[] = [
  ["Check `src/domain/linear-metrics.ts`", "Check `src/domain/metrics.hd`"],
  [
    "Support vertical touch pan scrolling (`createGesture({ axis: \"y\", ... })` + `createScroller`)",
    "Support vertical touch pan scrolling (vertical touch drag deltas via `ui.touch_y(0)` + `ui.scroller_*`)",
  ],
  [
    "register a full-screen (`0, 0, 480, 272`) modal backdrop gesture BEFORE the modal's own buttons (and AFTER all background workspace gestures) so tapping behind the modal at `LIST_ROW_RECT(0)` or `DETAIL_NEXT_STATUS_RECT`",
    "place a full-screen (`0, 0, 480, 272`) modal backdrop on `ui.layer_top()` and short-circuit touch hit-testing to modal rects ONLY (returning early before checking `list_row_rect(0)` or `DETAIL_NEXT_STATUS_RECT`) so tapping behind the modal",
  ],
  ["returns `conflictServerIssue`,", "returns `conflict_server_issue: .Some(remote)`,"],
  ["and `conflictServerIssue`:", "and `remote`:"],
  ["apply `{ ...conflictServerIssue, ...localPatch }`", "apply `remote` overlaid with `local_patch`"],
  ["with `{ forceOverwrite: true }`", "with `force_overwrite = true`", 2],
  ["blockedBy", "blocked_by", 2],
  ["Keep **idle frames at 0 HostOps**", "Keep **idle frames at 0 UI ops**"],
  ["zero idle HostOps", "zero idle UI ops"],
];

export const HD_LINEAR_SYSTEM_PROMPT = apply(LINEAR_SYSTEM_PROMPT, SYSTEM_MAPS, "system");
export const HD_LINEAR_PHASE1_PROMPT = apply(LINEAR_PHASE1_PROMPT, PHASE1_MAPS, "phase1");
export const HD_LINEAR_PHASE2_PROMPT = apply(LINEAR_PHASE2_PROMPT, PHASE2_MAPS, "phase2");
export const HD_LINEAR_PHASE3_PROMPT = apply(LINEAR_PHASE3_PROMPT, PHASE3_MAPS, "phase3");

if (import.meta.main) {
  console.log(
    HD_LINEAR_SYSTEM_PROMPT,
    "\n=====\n",
    HD_LINEAR_PHASE1_PROMPT,
    "\n=====\n",
    HD_LINEAR_PHASE2_PROMPT,
    "\n=====\n",
    HD_LINEAR_PHASE3_PROMPT,
  );
}
