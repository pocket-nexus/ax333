// Pocket Linear prompts for the MoonBit + LVGL track, derived mechanically from
// the PocketJS prompts (prompts.ts): every behavioral, visual and numeric
// requirement is kept verbatim; only PocketJS/TypeScript API names are mapped
// to the MoonBit domain package (@domain.* in src/domain/{metrics,sync,theme}.mbt)
// and @ui.* host bindings with exported app_init / app_frame entry points.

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
      throw new Error(`linear prompts-moonbit ${label}: expected ${count} match(es) for ${JSON.stringify(from)}, found ${n}`);
    }
    out = out.split(from).join(to);
  }
  return out.replace(/\bBTN\.([A-Z]+)/g, "@ui.PK_BTN_$1");
}

const SYSTEM_MAPS: Mapping[] = [
  [
    "3. Use the framework configured for this workspace — do not bypass it with raw host ops.",
    "3. Use MoonBit with the `@ui.*` host bindings and `@domain.*` modules configured for this workspace (`#export_name(\"app_init\") pub fn app_init()` and `#export_name(\"app_frame\") pub fn app_frame(buttons : Int)`).",
  ],
  ["low idle HostOps", "low idle UI ops"],
];

const PHASE1_MAPS: Mapping[] = [
  [
    "- `src/domain/linear-metrics.ts` — exact `480x272` layout rects (`VIEW_BTN_RECTS`, `OFFLINE_BTN_RECT`, `PALETTE_BTN_RECT`, `FILTER_RECTS`, `SELECT_BTN_RECT`, `DETAIL_NEXT_STATUS_RECT`, `DETAIL_CYCLE_PRIO_RECT`, `DETAIL_ASSIGN_RECT`, `RETRY_BTN_RECT`, `LIST_ROW_RECT`, `VISIBLE_ROWS = 8`)",
    "- `src/domain/metrics.mbt` (`@domain.*`) — exact `480x272` layout rects (`@domain.view_btn_inbox`, `@domain.view_btn_active`, `@domain.view_btn_backlog`, `@domain.offline_btn_rect`, `@domain.palette_btn_rect`, `@domain.filter_rect_all`, `@domain.filter_rect_auth`, `@domain.filter_rect_perf`, `@domain.select_btn_rect`, `@domain.detail_next_status_rect`, `@domain.detail_cycle_prio_rect`, `@domain.detail_assign_rect`, `@domain.retry_btn_rect`, `@domain.list_row_rect`, `@domain.VISIBLE_ROWS = 8`)",
  ],
  [
    "- `src/domain/linear-sync.ts` — deterministic mock sync client (`LinearSyncClient`, `seedIssues`, `nextStatus`, `nextPriority`, `statusCode`, `priorityCode`, `matchesView`, `matchesFilter`, `countByView`). Construct it with PocketJS's virtual clock: `new LinearSyncClient(after)`.",
    "- `src/domain/sync.mbt` (`@domain.*`) — deterministic virtual-clock mock sync client (`@domain.LinearSyncClient::new()`, `@domain.seed_issues`, `@domain.next_status`, `@domain.next_priority`, `@domain.status_code`, `@domain.status_name`, `@domain.priority_code`, `@domain.priority_name`, `@domain.matches_view`, `@domain.matches_filter`, `@domain.count_by_view`). Drive it from `app_frame` by calling `let ev = sync.poll(@ui.tick_ms())` every frame (idle frames return `ev.has_events == false` for 0 UI ops).",
  ],
  [
    "- `src/domain/theme.ts` — **Windows 98 Classic** visual tokens (`WIN98`: pure static PocketJS Tailwind class strings with 3D `bevel-*` borders and navy-to-sky titlebars — zero PocketUI runtime components!).",
    "- `src/domain/theme.mbt` (`@domain.*`) — **Windows 98 Classic** style helpers (`@domain.style_root`, `@domain.style_panel`, `@domain.style_panel_sunken`, `@domain.style_title_bar`, `@domain.style_btn`, `@domain.style_btn_active`, `@domain.style_row_even`, `@domain.style_row_odd`, `@domain.style_row_selected`, `@domain.style_error_banner`, `@domain.style_text_*` using `@ui.set_bg_color`, `@ui.set_bg_grad(..., @ui.GRAD_HOR)`, `@ui.set_bevel`, `@ui.set_radius(o, 0)`).",
  ],
  [
    "using the `WIN98` tokens from `src/domain/theme.ts` (`#c0c0c0` chrome, `#000080 -> #1084d0` navy titlebars, raised 3D `bevel-*` buttons, sunken white ListView well, cream `#ffffe1` pending/error wells, zero `rounded*` on beveled elements, zero overflow). Do NOT fall back to dark-mode Tailwind classes!",
    "using the helpers from `src/domain/theme.mbt` (`0xc0c0c0` chrome, `0x000080 -> 0x1084d0` horizontal navy titlebars, raised 3D `@ui.set_bevel` buttons, sunken white ListView well, cream `0xffffe1` pending/error wells, `radius = 0` on beveled elements, clipped overflow). Do NOT fall back to a dark theme!",
  ],
  [
    "at `VIEW_BTN_RECTS.inbox`, `VIEW_BTN_RECTS.active`, `VIEW_BTN_RECTS.backlog`",
    "at `@domain.view_btn_inbox`, `@domain.view_btn_active`, `@domain.view_btn_backlog`",
  ],
  ["at `OFFLINE_BTN_RECT`", "at `@domain.offline_btn_rect`"],
  ["toggles `syncClient.setOffline(!offline)`.", "toggles `sync.set_offline(!offline, @ui.tick_ms())`."],
  [
    "at `FILTER_RECTS.all` (`\"All\"`), `FILTER_RECTS.auth` (`\"Auth\"`), `FILTER_RECTS.perf` (`\"Perf\"`).",
    "at `@domain.filter_rect_all` (`\"All\"`), `@domain.filter_rect_auth` (`\"Auth\"`), `@domain.filter_rect_perf` (`\"Perf\"`).",
  ],
  [
    "with `matchesView(issue, activeView) && matchesFilter(issue, activeFilter)`",
    "with `@domain.matches_view(issue, active_view) && @domain.matches_filter(issue, active_filter)`",
  ],
  ["at `LIST_ROW_RECT(i)`", "at `@domain.list_row_rect(i)`"],
  [
    "displaying `issue.id`, `statusCode(issue.status)`, `priorityCode(issue.priority)`, and `issue.title` (with padding on the wrapping `<View>`, NOT on leaf `<Text>`).",
    "displaying `issue.id`, `@domain.status_code(issue.status)`, `@domain.priority_code(issue.priority)`, and `issue.title` (with padding on the wrapping row box, NOT on the label itself).",
  ],
  ["(high-priority tap gestures):", "(hit-tested via `@ui.hit_rect` on touch release):"],
  ["`DETAIL_NEXT_STATUS_RECT`", "`@domain.detail_next_status_rect`"],
  ["`DETAIL_CYCLE_PRIO_RECT`", "`@domain.detail_cycle_prio_rect`"],
  ["`DETAIL_ASSIGN_RECT`", "`@domain.detail_assign_rect`"],
  ["`RETRY_BTN_RECT`", "`@domain.retry_btn_rect`"],
  ["`status: nextStatus(issue.status)`", "`@domain.patch_status(@domain.next_status(issue.status))`"],
  ["`priority: nextPriority(issue.priority)`", "`@domain.patch_priority(@domain.next_priority(issue.priority))`"],
  ["`assignee: \"Alice\"`", "`@domain.patch_assignee(\"Alice\")`"],
  ["`syncClient.mutateIssue(...)`", "`sync.mutate_issue(issue_id, patch, false, @ui.tick_ms())`", 2],
  [
    "(`res.ok === false` with `error: \"503 Unavailable\"`)",
    "(`!res.ok` with `res.error == \"503 Unavailable\"` from `sync.poll(@ui.tick_ms())`)",
  ],
  [
    "call `syncClient.fetchView(view, filter, cb)`",
    "call `sync.fetch_view(view, filter, @ui.tick_ms())` and process `ev.fetches` from `sync.poll(@ui.tick_ms())`",
  ],
  [
    "guard with a request token / cancellation function",
    "guard with the returned request token / `sync.cancel_fetch(prev_token)`",
  ],
  ["`syncClient.onRemoteDelta`", "`ev.remote_deltas` from `sync.poll(@ui.tick_ms())`"],
  [
    "via edge-detected `onFrame(buttons)` / `useFrame(buttons)`:",
    "via edge-detected `buttons` in `app_frame(buttons : Int)`:",
  ],
  [
    "(`animate()` on a selection indicator/detail transition or kinetic `createScroller`, NOT `immediate: true`!).",
    "(`@ui.anim_prop(...)` on a selection indicator/detail transition or kinetic `@ui.scroller_scroll_to(...)`, NOT `@ui.scroller_jump_to(...)`!).",
  ],
  ["Keep **idle frames at 0 HostOps**", "Keep **idle frames at 0 UI ops**"],
];

const PHASE2_MAPS: Mapping[] = [
  [
    "Check `src/domain/linear-metrics.ts` for `PALETTE_BTN_RECT`, `PALETTE_ITEM_RECT`, `CONFLICT_KEEP_MINE_RECT`, `CONFLICT_USE_SERVER_RECT`, `SELECT_BTN_RECT`, `BULK_DONE_RECT`, `BULK_URGENT_RECT`.",
    "Check `src/domain/metrics.mbt` for `@domain.palette_btn_rect`, `@domain.palette_item_rect`, `@domain.conflict_keep_mine_rect`, `@domain.conflict_use_server_rect`, `@domain.select_btn_rect`, `@domain.bulk_done_rect`, `@domain.bulk_urgent_rect`.",
  ],
  ["`PALETTE_BTN_RECT`", "`@domain.palette_btn_rect`"],
  ["`PALETTE_ITEM_RECT(0..3)`", "`@domain.palette_item_rect(0..3)`"],
  ["`CONFLICT_KEEP_MINE_RECT`", "`@domain.conflict_keep_mine_rect`"],
  ["`CONFLICT_USE_SERVER_RECT`", "`@domain.conflict_use_server_rect`"],
  ["`SELECT_BTN_RECT`", "`@domain.select_btn_rect`"],
  ["`BULK_DONE_RECT`", "`@domain.bulk_done_rect`"],
  ["`BULK_URGENT_RECT`", "`@domain.bulk_urgent_rect`"],
  ["(with smooth `animate()` entrance!)", "(with smooth `@ui.anim_prop` entrance!)", 2],
  ["via `mutateIssue`", "via `sync.mutate_issue`", 2],
  ["dispatches `mutateIssue`", "dispatches `sync.mutate_issue`", 2],
  [
    "Remember `LinearSyncClient` returns `{ ok: false, error: \"Conflict\", conflictServerIssue }`",
    "Remember `LinearSyncClient::poll(now_ms)` returns `MutationResult` with `ok == false`, `error == \"Conflict\"`, and `conflict_server_issue == Some(remote)`",
  ],
  ["settles with `conflictServerIssue`,", "settles with `conflict_server_issue: Some(remote)`,"],
  ["with `{ forceOverwrite: true }`,", "with `force_overwrite = true`,"],
  ["adopts `conflictServerIssue`", "adopts `remote`"],
  ["0 idle HostOps", "0 idle UI ops"],
];

const PHASE3_MAPS: Mapping[] = [
  ["Check `src/domain/linear-metrics.ts`", "Check `src/domain/metrics.mbt`"],
  ["`UNDO_BTN_RECT`", "`@domain.undo_btn_rect`", 2],
  ["`REDO_BTN_RECT`", "`@domain.redo_btn_rect`", 2],
  ["`PRIO_FILTER_RECT`", "`@domain.prio_filter_rect`", 2],
  ["`SORT_BTN_RECT`", "`@domain.sort_btn_rect`", 2],
  ["`BLOCKER_JUMP_RECT`", "`@domain.blocker_jump_rect`", 2],
  ["`BLOCKER_FORCE_RECT`", "`@domain.blocker_force_rect`", 2],
  ["`CONFLICT_KEEP_MINE_RECT`", "`@domain.conflict_keep_mine_rect`"],
  [
    "Support vertical touch pan scrolling (`createGesture({ axis: \"y\", ... })` + `createScroller`)",
    "Support vertical touch pan scrolling (vertical touch drag deltas via `@ui.touch_y(0)` + `@ui.scroller_*`)",
  ],
  [
    "register a full-screen (`0, 0, 480, 272`) modal backdrop gesture BEFORE the modal's own buttons (and AFTER all background workspace gestures) so tapping behind the modal at `LIST_ROW_RECT(0)` or `DETAIL_NEXT_STATUS_RECT`",
    "place a full-screen (`0, 0, 480, 272`) modal backdrop on `@ui.layer_top()` and short-circuit touch hit-testing to modal rects ONLY (returning early before checking `@domain.list_row_rect(0)` or `@domain.detail_next_status_rect`) so tapping behind the modal",
  ],
  ["returns `conflictServerIssue`,", "returns `conflict_server_issue: Some(remote)`,"],
  ["and `conflictServerIssue`:", "and `remote`:"],
  ["apply `{ ...conflictServerIssue, ...localPatch }`", "apply `remote` overlaid with `local_patch`"],
  ["with `{ forceOverwrite: true }`", "with `force_overwrite = true`", 2],
  ["blockedBy", "blocked_by", 2],
  ["Keep **idle frames at 0 HostOps**", "Keep **idle frames at 0 UI ops**"],
  ["zero idle HostOps", "zero idle UI ops"],
];

export const MOONBIT_LINEAR_SYSTEM_PROMPT = apply(LINEAR_SYSTEM_PROMPT, SYSTEM_MAPS, "system");
export const MOONBIT_LINEAR_PHASE1_PROMPT = apply(LINEAR_PHASE1_PROMPT, PHASE1_MAPS, "phase1");
export const MOONBIT_LINEAR_PHASE2_PROMPT = apply(LINEAR_PHASE2_PROMPT, PHASE2_MAPS, "phase2");
export const MOONBIT_LINEAR_PHASE3_PROMPT = apply(LINEAR_PHASE3_PROMPT, PHASE3_MAPS, "phase3");

if (import.meta.main) {
  console.log(
    MOONBIT_LINEAR_SYSTEM_PROMPT,
    "\n=====\n",
    MOONBIT_LINEAR_PHASE1_PROMPT,
    "\n=====\n",
    MOONBIT_LINEAR_PHASE2_PROMPT,
    "\n=====\n",
    MOONBIT_LINEAR_PHASE3_PROMPT,
  );
}
