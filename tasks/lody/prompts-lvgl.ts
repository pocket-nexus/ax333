// Pocket Lody prompts for the C + LVGL track, derived mechanically from the
// PocketJS prompts (prompts.ts): every behavioral, visual and numeric
// requirement is kept verbatim; only PocketJS/TypeScript API names are mapped
// to the C domain modules and LVGL / pk_* equivalents. Each mapping must match
// exactly the stated number of times.

import { LODY_PHASE1_PROMPT, LODY_PHASE2_PROMPT, LODY_PHASE3_PROMPT, LODY_SYSTEM_PROMPT } from "./prompts.ts";

type Mapping = readonly [from: string, to: string, count?: number];

function apply(src: string, maps: readonly Mapping[], label: string): string {
  let out = src;
  for (const [from, to, count = 1] of maps) {
    const n = out.split(from).length - 1;
    if (n !== count) {
      throw new Error(`lody prompts-lvgl ${label}: expected ${count} match(es) for ${JSON.stringify(from)}, found ${n}`);
    }
    out = out.split(from).join(to);
  }
  return out.replace(/\bBTN\.([A-Z]+)/g, "PK_BTN_$1");
}

const SYSTEM_MAPS: Mapping[] = [
  [
    "3. Migrate the legacy React + Jotai code in legacy-react/ into clean, idiomatic code for THIS workspace's framework (do NOT import jotai or browser DOM elements!).",
    "3. Migrate the legacy React + Jotai code in legacy-react/ into clean, idiomatic C + LVGL code for THIS workspace (the legacy code is reference only: no JavaScript, no jotai, no browser DOM!).",
  ],
  ["low idle HostOps", "low idle UI ops"],
];

const PHASE1_MAPS: Mapping[] = [
  ["onto PocketJS at `480x272` using this workspace's target framework!", "onto C + LVGL at `480x272` (this workspace's target stack)!"],
  ["- `src/domain/lody-metrics.ts` (exact `480x272` coordinates)", "- `src/domain/lody_metrics.h` (exact `480x272` coordinates)"],
  [
    "- `src/domain/lody-transport.ts` (`createLodyTransport(after)`, `buildVisibleSessionRows`, `statusBadge`)",
    "- `src/domain/lody_transport.h` / `lody_transport.c` (`lody_transport_create(lody_lvgl_schedule, NULL)` with the virtual-clock adapter from `src/domain/lody_schedule_lvgl.h`, `lody_build_visible_session_rows`, `lody_status_badge`, `lody_pending_sends`)",
  ],
  [
    "- `src/domain/theme.ts` — **Mac OS X Aqua** visual tokens (`AQUA`: pure static PocketJS Tailwind class strings for",
    "- `src/domain/theme.h` / `theme.c` — **Mac OS X Aqua** visual tokens (`AQUA`: shared LVGL `lv_style_t` tokens — call `aqua_theme_init()` once, then `lv_obj_add_style(obj, &AQUA.pill_blue, 0)` — for",
  ],
  ["— zero PocketUI runtime components!).", "— no extra widget libraries!)."],
  ["using `AQUA` tokens from `src/domain/theme.ts`:", "using `AQUA` tokens from `src/domain/theme.h`:"],
  [
    "Use `flex-row items-center` for left-aligned single-line rows (and put padding on wrapping `<View>`, never leaf `<Text>`). Do NOT fall back to dark-mode Tailwind classes!",
    "Use row containers with vertically centered content for left-aligned single-line rows (and put padding on the wrapping container, never on the label itself). Do NOT fall back to a dark theme!",
  ],
  [
    "- Driven by `buildVisibleSessionRows(sessions, machines, organizeMode, \"all\", collapsedByOpener)`.",
    "- Driven by `lody_build_visible_session_rows(snapshot, organize_mode, MACHINE_FILTER_ALL, is_collapsed, user, rows, cap)` (`collapsedByOpener` via the `is_collapsed` lookup).",
  ],
  ["- Each row renders `statusBadge(session.executionState)`", "- Each row renders `lody_status_badge(session->execution_state)`"],
  ["(`hasChildren === true`, e.g.", "(`has_children == true`, e.g."],
  [
    "when `session.toolCall` exists, shows `\"Tool: \" + toolCall.name` (collapsed by default). Tapping toggles expanding/hiding `toolCall.output`",
    "when `session->has_tool_call`, shows `\"Tool: \" + tool_call.name` (collapsed by default). Tapping toggles expanding/hiding `tool_call.output`",
  ],
  [
    "when `session.pendingApproval` exists, displays `\"Approval: \" + pendingApproval.action`",
    "when `session->has_pending_approval`, displays `\"Approval: \" + pending_approval.action`",
  ],
  ["calls `transport.resolveApproval(session.id, true)`", "calls `lody_transport_resolve_approval(t, session->id, true)`"],
  ["calls `transport.resolveApproval(session.id, false)`", "calls `lody_transport_resolve_approval(t, session->id, false)`"],
  [
    "when `pendingSends[session.id]` is non-empty, displays `\"Queued (\" + list.length + \"): \" + list[0].text`",
    "when `lody_pending_sends(snapshot, session->id, &count)` is non-empty, displays `\"Queued (\" + count + \"): \" + list[0].text`",
  ],
  ["calling `transport.withdrawQueued(session.id, list[0].id)`!", "calling `lody_transport_withdraw_queued(t, session->id, list[0].id)`!"],
  ["calls `transport.sendTurn(session.id, \"Check failing test\")`", "calls `lody_transport_send_turn(t, session->id, \"Check failing test\")`"],
  ["calls `transport.queueTurn(session.id, \"Follow-up lint\")`", "calls `lody_transport_queue_turn(t, session->id, \"Follow-up lint\")`"],
  ["`\"Diff (\" + session.diffFiles.length + \")\"`", "`\"Diff (\" + session->diff_file_count + \")\"`"],
  ["with PocketJS `animate()` (NOT instant static swaps!)", "with LVGL `lv_anim` (NOT instant static swaps!)"],
  [
    "Support complete zero-touch hardware button control in `onFrame(buttons)` / `useFrame(buttons)`:",
    "Support complete zero-touch hardware button control in a `pk_on_frame()` callback:",
  ],
  ["Approve it (`transport.resolveApproval(id, true)`)", "Approve it (`lody_transport_resolve_approval(t, id, true)`)"],
  ["Deny it (`transport.resolveApproval(id, false)`)", "Deny it (`lody_transport_resolve_approval(t, id, false)`)"],
  ["- Keep **idle frames at 0 HostOps**", "- Keep **idle frames at 0 UI ops**"],
  ["if active session has `pendingApproval`", "if active session has a pending approval (`has_pending_approval`)", 2],
];

const PHASE2_MAPS: Mapping[] = [
  ["Check `src/domain/lody-metrics.ts` for", "Check `src/domain/lody_metrics.h` for"],
  [
    "cycling `machineFilter`: `\"all\"` (`\"All Hosts\"`) -> `\"darwin\"` (`\"macOS\"`) -> `\"linux\"` (`\"Linux\"`) -> `\"all\"`.",
    "cycling `machine_filter`: `MACHINE_FILTER_ALL` (`\"All Hosts\"`) -> `MACHINE_FILTER_DARWIN` (`\"macOS\"`) -> `MACHINE_FILTER_LINUX` (`\"Linux\"`) -> `MACHINE_FILTER_ALL`.",
  ],
  ["- Pass `machineFilter` into `buildVisibleSessionRows(...)`", "- Pass `machine_filter` into `lody_build_visible_session_rows(...)`"],
  ["via `transport.setArchived(activeId, true)`", "via `lody_transport_set_archived(t, active_id, true)`"],
  ["for **3.0 virtual seconds** using `after(3.0, ...)`.", "for **3.0 virtual seconds** using a one-shot `lv_timer` (3000 virtual ms)."],
  ["via `transport.setArchived(archivedId, false)`", "via `lody_transport_set_archived(t, archived_id, false)`"],
  ["calls `transport.approveAllPending()`", "calls `lody_transport_approve_all_pending(t)`"],
  ["non-archived sessions have `pendingApproval`", "non-archived sessions have a pending approval (`has_pending_approval`)"],
  ["0 idle HostOps", "0 idle UI ops"],
];

const PHASE3_MAPS: Mapping[] = [
  ["Check `src/domain/lody-metrics.ts` for `PIN_SPLIT_BTN_RECT`", "Check `src/domain/lody_metrics.h` for `PIN_SPLIT_BTN_RECT`"],
  [
    "and `src/domain/lody-transport.ts` for `transport.spawnChildSession(activeId)`.",
    "and `src/domain/lody_transport.h` for `lody_transport_spawn_child_session(t, active_id)`.",
  ],
  ["(`Record<string, boolean>`), NOT as one global boolean", "(a per-session map keyed by session id), NOT as one global boolean"],
  [
    "Whenever a session has queued sends in `pendingSends[sessionId]` and transitions from `executionState === \"busy\"` back to `\"idle\"` (or `\"approval\"`), automatically pop the first queued message (`transport.withdrawQueued(sessionId, first.id)`) and dispatch it via `transport.sendTurn(sessionId, first.text)`!",
    "Whenever a session has queued sends in `lody_pending_sends(snapshot, session_id, &count)` and transitions from `execution_state == EXEC_BUSY` back to `EXEC_IDLE` (or `EXEC_APPROVAL`), automatically pop the first queued message (`lody_transport_withdraw_queued(t, session_id, first.id)`) and dispatch it via `lody_transport_send_turn(t, session_id, first.text)`!",
  ],
  ["calls `transport.spawnChildSession(activeSessionId)`", "calls `lody_transport_spawn_child_session(t, active_session_id)`"],
  ["(`openedByRowSessionId === parent.id`, e.g.", "(`opened_by_row_session_id == parent.id`, e.g."],
  ["via `transport.setArchived(id, true)`", "via `lody_transport_set_archived(t, id, true)`"],
  ["**0 leaked timers/HostOps**", "**0 leaked timers/UI ops**"],
  ["confirm zero idle HostOps and bounded live nodes", "confirm zero idle UI ops and bounded live nodes"],
];

export const LVGL_LODY_SYSTEM_PROMPT = apply(LODY_SYSTEM_PROMPT, SYSTEM_MAPS, "system");
export const LVGL_LODY_PHASE1_PROMPT = apply(LODY_PHASE1_PROMPT, PHASE1_MAPS, "phase1");
export const LVGL_LODY_PHASE2_PROMPT = apply(LODY_PHASE2_PROMPT, PHASE2_MAPS, "phase2");
export const LVGL_LODY_PHASE3_PROMPT = apply(LODY_PHASE3_PROMPT, PHASE3_MAPS, "phase3");

if (import.meta.main) {
  console.log(LVGL_LODY_SYSTEM_PROMPT, "\n=====\n", LVGL_LODY_PHASE1_PROMPT, "\n=====\n", LVGL_LODY_PHASE2_PROMPT, "\n=====\n", LVGL_LODY_PHASE3_PROMPT);
}
