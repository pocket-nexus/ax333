// Pocket Linear prompts for the C + LVGL track, derived mechanically from the
// PocketJS prompts (prompts.ts): every behavioral, visual and numeric
// requirement is kept verbatim; only PocketJS/TypeScript API names are mapped
// to the C domain modules and LVGL / pk_* equivalents.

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
      throw new Error(`linear prompts-lvgl ${label}: expected ${count} match(es) for ${JSON.stringify(from)}, found ${n}`);
    }
    out = out.split(from).join(to);
  }
  return out.replace(/\bBTN\.([A-Z]+)/g, "PK_BTN_$1");
}

const SYSTEM_MAPS: Mapping[] = [
  [
    "3. Use the framework configured for this workspace — do not bypass it with raw host ops.",
    "3. Use LVGL as configured for this workspace — do not switch UI libraries or bypass LVGL by drawing raw pixels into the framebuffer.",
  ],
  ["low idle HostOps", "low idle UI ops"],
];

const PHASE1_MAPS: Mapping[] = [
  [
    "- `src/domain/linear-metrics.ts` — exact `480x272` layout rects (`VIEW_BTN_RECTS`, `OFFLINE_BTN_RECT`, `PALETTE_BTN_RECT`, `FILTER_RECTS`, `SELECT_BTN_RECT`, `DETAIL_NEXT_STATUS_RECT`, `DETAIL_CYCLE_PRIO_RECT`, `DETAIL_ASSIGN_RECT`, `RETRY_BTN_RECT`, `LIST_ROW_RECT`, `VISIBLE_ROWS = 8`)",
    "- `src/domain/linear_metrics.h` — exact `480x272` layout rects (`VIEW_BTN_INBOX`, `VIEW_BTN_ACTIVE`, `VIEW_BTN_BACKLOG`, `OFFLINE_BTN_RECT`, `PALETTE_BTN_RECT`, `FILTER_RECT_ALL`, `FILTER_RECT_AUTH`, `FILTER_RECT_PERF`, `SELECT_BTN_RECT`, `DETAIL_NEXT_STATUS_RECT`, `DETAIL_CYCLE_PRIO_RECT`, `DETAIL_ASSIGN_RECT`, `RETRY_BTN_RECT`, `LIST_ROW_RECT`, `VISIBLE_ROWS = 8`)",
  ],
  [
    "- `src/domain/linear-sync.ts` — deterministic mock sync client (`LinearSyncClient`, `seedIssues`, `nextStatus`, `nextPriority`, `statusCode`, `priorityCode`, `matchesView`, `matchesFilter`, `countByView`). Construct it with PocketJS's virtual clock: `new LinearSyncClient(after)`.",
    "- `src/domain/linear_sync.h` / `linear_sync.c` — deterministic mock sync client (`linear_sync_create`, `linear_seed_issues`, `linear_next_status`, `linear_next_priority`, `linear_status_code`, `linear_priority_code`, `linear_matches_view`, `linear_matches_filter`, `linear_count_by_view`). Construct it with the LVGL virtual-clock adapter from `src/domain/linear_schedule_lvgl.h`: `linear_sync_create(linear_lvgl_schedule, linear_lvgl_cancel, NULL)`.",
  ],
  [
    "- `src/domain/theme.ts` — **Windows 98 Classic** visual tokens (`WIN98`: pure static PocketJS Tailwind class strings with 3D `bevel-*` borders and navy-to-sky titlebars — zero PocketUI runtime components!).",
    "- `src/domain/theme.h` / `theme.c` — **Windows 98 Classic** visual tokens (`WIN98`: shared LVGL `lv_style_t` tokens — call `win98_theme_init()` once, then `lv_obj_add_style(obj, &WIN98.btn, 0)` — with 3D square bevel borders and navy-to-sky titlebars — no extra widget libraries!).",
  ],
  [
    "using the `WIN98` tokens from `src/domain/theme.ts` (`#c0c0c0` chrome, `#000080 -> #1084d0` navy titlebars, raised 3D `bevel-*` buttons, sunken white ListView well, cream `#ffffe1` pending/error wells, zero `rounded*` on beveled elements, zero overflow). Do NOT fall back to dark-mode Tailwind classes!",
    "using the `WIN98` tokens from `src/domain/theme.h` (`0xc0c0c0` chrome, `0x000080 -> 0x1084d0` navy titlebars, raised 3D beveled buttons, sunken white ListView well, cream `0xffffe1` pending/error wells, `radius = 0` on beveled elements, clipped overflow). Do NOT fall back to a dark theme!",
  ],
  [
    "at `VIEW_BTN_RECTS.inbox`, `VIEW_BTN_RECTS.active`, `VIEW_BTN_RECTS.backlog`",
    "at `VIEW_BTN_INBOX`, `VIEW_BTN_ACTIVE`, `VIEW_BTN_BACKLOG`",
  ],
  ["toggles `syncClient.setOffline(!offline)`.", "toggles `linear_sync_set_offline(client, !offline)`."],
  [
    "at `FILTER_RECTS.all` (`\"All\"`), `FILTER_RECTS.auth` (`\"Auth\"`), `FILTER_RECTS.perf` (`\"Perf\"`).",
    "at `FILTER_RECT_ALL` (`\"All\"`), `FILTER_RECT_AUTH` (`\"Auth\"`), `FILTER_RECT_PERF` (`\"Perf\"`).",
  ],
  [
    "with `matchesView(issue, activeView) && matchesFilter(issue, activeFilter)`",
    "with `linear_matches_view(issue, active_view) && linear_matches_filter(issue, active_filter)`",
  ],
  [
    "displaying `issue.id`, `statusCode(issue.status)`, `priorityCode(issue.priority)`, and `issue.title` (with padding on the wrapping `<View>`, NOT on leaf `<Text>`).",
    "displaying `issue.id`, `linear_status_code(issue.status)`, `linear_priority_code(issue.priority)`, and `issue.title` (with padding on the wrapping row container, NOT on the label itself).",
  ],
  ["(high-priority tap gestures):", "(high-priority clickable targets):"],
  ["`status: nextStatus(issue.status)`", "`status = linear_next_status(issue.status)`"],
  ["`priority: nextPriority(issue.priority)`", "`priority = linear_next_priority(issue.priority)`"],
  ["`syncClient.mutateIssue(...)`", "`linear_sync_mutate_issue(...)`", 2],
  ["(`res.ok === false` with `error: \"503 Unavailable\"`)", "(`!res->ok` with `error` `\"503 Unavailable\"`)"],
  ["call `syncClient.fetchView(view, filter, cb)`", "call `linear_sync_fetch_view(client, view, filter, cb, user)`"],
  [
    "guard with a request token / cancellation function",
    "guard with a request token / `linear_sync_cancel_fetch(client, prev_timer_id)`",
  ],
  ["`syncClient.onRemoteDelta`", "`linear_sync_on_remote_delta`"],
  ["via edge-detected `onFrame(buttons)` / `useFrame(buttons)`:", "via an edge-detected `pk_on_frame()` callback:"],
  [
    "(`animate()` on a selection indicator/detail transition or kinetic `createScroller`, NOT `immediate: true`!).",
    "(`lv_anim` on a selection indicator/detail transition or kinetic `pk_scroller`, NOT `pk_scroller_jump_to`!).",
  ],
  ["Keep **idle frames at 0 HostOps**", "Keep **idle frames at 0 UI ops**"],
];

const PHASE2_MAPS: Mapping[] = [
  ["Check `src/domain/linear-metrics.ts`", "Check `src/domain/linear_metrics.h`"],
  ["(with smooth `animate()` entrance!)", "(with smooth `lv_anim` entrance!)", 2],
  ["via `mutateIssue`", "via `linear_sync_mutate_issue`", 2],
  ["dispatches `mutateIssue`", "dispatches `linear_sync_mutate_issue`", 2],
  [
    "Remember `LinearSyncClient` returns `{ ok: false, error: \"Conflict\", conflictServerIssue }`",
    "Remember `linear_sync_client_t` returns `res->ok == false`, `error` `\"Conflict\"`, `res->has_conflict_server_issue == true`",
  ],
  ["settles with `conflictServerIssue`,", "settles with `res->has_conflict_server_issue`,"],
  ["with `{ forceOverwrite: true }`,", "with `force_overwrite = true`,"],
  ["adopts `conflictServerIssue`", "adopts `res->conflict_server_issue`"],
  ["0 idle HostOps", "0 idle UI ops"],
];

const PHASE3_MAPS: Mapping[] = [
  ["Check `src/domain/linear-metrics.ts`", "Check `src/domain/linear_metrics.h`"],
  [
    "Support vertical touch pan scrolling (`createGesture({ axis: \"y\", ... })` + `createScroller`)",
    "Support vertical touch pan scrolling (vertical pointer drag via `LV_EVENT_PRESSING` deltas + `pk_scroller`)",
  ],
  [
    "register a full-screen (`0, 0, 480, 272`) modal backdrop gesture BEFORE the modal's own buttons (and AFTER all background workspace gestures)",
    "place a full-screen (`0, 0, 480, 272`) clickable modal backdrop on `lv_layer_top()` BEHIND the modal's own buttons (and ABOVE all background workspace objects)",
  ],
  ["returns `conflictServerIssue`,", "returns `res->has_conflict_server_issue`,"],
  ["and `conflictServerIssue`:", "and `res->conflict_server_issue`:"],
  ["apply `{ ...conflictServerIssue, ...localPatch }`", "apply `res->conflict_server_issue` overlaid with `local_patch`"],
  ["with `{ forceOverwrite: true }`", "with `force_overwrite = true`", 2],
  ["`blockedBy`", "`blocked_by`"],
  ["`blockedBy: [\"LIN-1\"]`", "`blocked_by[0] = \"LIN-1\"` (`blocked_by_count = 1`)"],
  ["Keep **idle frames at 0 HostOps**", "Keep **idle frames at 0 UI ops**"],
  ["zero idle HostOps", "zero idle UI ops"],
];

export const LVGL_LINEAR_SYSTEM_PROMPT = apply(LINEAR_SYSTEM_PROMPT, SYSTEM_MAPS, "system");
export const LVGL_LINEAR_PHASE1_PROMPT = apply(LINEAR_PHASE1_PROMPT, PHASE1_MAPS, "phase1");
export const LVGL_LINEAR_PHASE2_PROMPT = apply(LINEAR_PHASE2_PROMPT, PHASE2_MAPS, "phase2");
export const LVGL_LINEAR_PHASE3_PROMPT = apply(LINEAR_PHASE3_PROMPT, PHASE3_MAPS, "phase3");

if (import.meta.main) {
  console.log(
    LVGL_LINEAR_SYSTEM_PROMPT,
    "\n=====\n",
    LVGL_LINEAR_PHASE1_PROMPT,
    "\n=====\n",
    LVGL_LINEAR_PHASE2_PROMPT,
    "\n=====\n",
    LVGL_LINEAR_PHASE3_PROMPT,
  );
}
