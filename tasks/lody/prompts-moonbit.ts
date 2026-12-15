// Pocket Lody prompts for the MoonBit + LVGL track, derived mechanically from
// the PocketJS prompts (prompts.ts): every behavioral, visual and numeric
// requirement is kept verbatim; only PocketJS/TypeScript API names are mapped
// to the MoonBit domain package (`@domain.*` in src/domain/*.mbt) and LVGL
// host package (`@ui.*` in src/ui/ui.mbt). Each mapping must match exactly the
// stated number of times.

import { LODY_PHASE1_PROMPT, LODY_PHASE2_PROMPT, LODY_PHASE3_PROMPT, LODY_SYSTEM_PROMPT } from "./prompts.ts";

type Mapping = readonly [from: string, to: string, count?: number];

function apply(src: string, maps: readonly Mapping[], label: string): string {
  let out = src;
  for (const [from, to, count = 1] of maps) {
    const n = out.split(from).length - 1;
    if (n !== count) {
      throw new Error(`lody prompts-moonbit ${label}: expected ${count} match(es) for ${JSON.stringify(from)}, found ${n}`);
    }
    out = out.split(from).join(to);
  }
  return out.replace(/\bBTN\.([A-Z]+)/g, "@ui.PK_BTN_$1");
}

const SYSTEM_MAPS: Mapping[] = [
  [
    "3. Migrate the legacy React + Jotai code in legacy-react/ into clean, idiomatic code for THIS workspace's framework (do NOT import jotai or browser DOM elements!).",
    "3. Migrate the legacy React + Jotai code in legacy-react/ into clean, idiomatic MoonBit + LVGL code in src/main.mbt using `@ui.*` and `@domain.*` (exporting `app_init` and `app_frame`; the legacy code is reference only: no JavaScript, no jotai, no browser DOM!).",
  ],
  ["low idle HostOps", "low idle UI ops"],
];

const PHASE1_MAPS: Mapping[] = [
  [
    "onto PocketJS at `480x272` using this workspace's target framework!",
    "onto MoonBit + LVGL at `480x272` (this workspace's target stack, entry `src/main.mbt` exporting `app_init` / `app_frame` with `@ui.*` and `@domain.*`)!",
  ],
  [
    "- `src/domain/lody-metrics.ts` (exact `480x272` coordinates)",
    "- `src/domain/metrics.mbt` (exact `480x272` coordinates via `@domain.*`: `@domain.organize_btn_rect`, `@domain.session_row_rect`, `@domain.diff_accept_rect`, etc.)",
  ],
  [
    "- `src/domain/lody-transport.ts` (`createLodyTransport(after)`, `buildVisibleSessionRows`, `statusBadge`)",
    "- `src/domain/transport.mbt` (`@domain.create_lody_transport()`, `transport.poll(@ui.tick_ms())`, `@domain.build_visible_session_rows` / `transport.visible_rows(...)`, `@domain.status_badge`, `transport.pending_sends_for(...)`)",
  ],
  [
    "- `src/domain/theme.ts` — **Mac OS X Aqua** visual tokens (`AQUA`: pure static PocketJS Tailwind class strings for",
    "- `src/domain/theme.mbt` — **Mac OS X Aqua** visual tokens (`@domain.aqua_*` style helpers over `@ui.*` such as `@domain.aqua_sidebar(obj)`, `@domain.aqua_chrome_bar(obj)`, `@domain.aqua_pill_blue(obj)`, `@domain.aqua_text_on_blue(lbl)` for",
  ],
  ["— zero PocketUI runtime components!).", "— no extra widget libraries!)."],
  ["using `AQUA` tokens from `src/domain/theme.ts`:", "using `@domain.aqua_*` style helpers from `src/domain/theme.mbt`:"],
  [
    "Use `flex-row items-center` for left-aligned single-line rows (and put padding on wrapping `<View>`, never leaf `<Text>`). Do NOT fall back to dark-mode Tailwind classes!",
    "Use row containers with vertically centered content (`@ui.set_flex` and `@ui.set_pad` on wrapping boxes, never on leaf labels). Do NOT fall back to a dark theme!",
  ],
  ["`ORGANIZE_BTN_RECT`", "`@domain.organize_btn_rect`"],
  ["`SESSION_ROW_RECT(0..N)`", "`@domain.session_row_rect(0..N)`"],
  ["`DIFF_TAB_BTN_RECT`", "`@domain.diff_tab_btn_rect`", 2],
  ["`TOOL_TOGGLE_RECT`", "`@domain.tool_toggle_rect`"],
  ["`APPROVE_BTN_RECT`", "`@domain.approve_btn_rect`"],
  ["`DENY_BTN_RECT`", "`@domain.deny_btn_rect`"],
  ["`WITHDRAW_BTN_RECT`", "`@domain.withdraw_btn_rect`"],
  ["`SEND_TURN_RECT`", "`@domain.send_turn_rect`"],
  ["`QUEUE_TURN_RECT`", "`@domain.queue_turn_rect`"],
  [
    "- Driven by `buildVisibleSessionRows(sessions, machines, organizeMode, \"all\", collapsedByOpener)`.",
    "- Driven by `transport.visible_rows(organize_mode, @domain.All, collapsed_by_opener)` (or `@domain.build_visible_session_rows(...)`).",
  ],
  ["- Each row renders `statusBadge(session.executionState)`", "- Each row renders `@domain.status_badge(session.execution_state)`"],
  ["(`hasChildren === true`, e.g.", "(`has_children == true`, e.g."],
  [
    "when `session.toolCall` exists, shows `\"Tool: \" + toolCall.name` (collapsed by default). Tapping toggles expanding/hiding `toolCall.output`",
    "when `session.tool_call` is `Some(tc)`, shows `\"Tool: \" + tc.name` (collapsed by default). Tapping toggles expanding/hiding `tc.output`",
  ],
  [
    "when `session.pendingApproval` exists, displays `\"Approval: \" + pendingApproval.action`",
    "when `session.pending_approval` is `Some(apr)`, displays `\"Approval: \" + apr.action`",
  ],
  ["calls `transport.resolveApproval(session.id, true)`", "calls `transport.resolve_approval(session.id, true)`"],
  ["calls `transport.resolveApproval(session.id, false)`", "calls `transport.resolve_approval(session.id, false)`"],
  [
    "when `pendingSends[session.id]` is non-empty, displays `\"Queued (\" + list.length + \"): \" + list[0].text`",
    "when `let list = transport.pending_sends_for(session.id)` is non-empty, displays `\"Queued (\" + list.length().to_string() + \"): \" + list[0].text`",
  ],
  ["calling `transport.withdrawQueued(session.id, list[0].id)`!", "calling `transport.withdraw_queued(session.id, list[0].id)`!"],
  [
    "calls `transport.sendTurn(session.id, \"Check failing test\")`",
    "calls `transport.send_turn(session.id, \"Check failing test\", @ui.tick_ms())` (poll `transport.poll(@ui.tick_ms())` inside `app_frame` and redraw only when non-empty)",
  ],
  ["calls `transport.queueTurn(session.id, \"Follow-up lint\")`", "calls `transport.queue_turn(session.id, \"Follow-up lint\")`"],
  ["`\"Diff (\" + session.diffFiles.length + \")\"`", "`\"Diff (\" + session.diff_files.length().to_string() + \")\"`"],
  ["with PocketJS `animate()` (NOT instant static swaps!)", "with `@ui.anim_prop(...)` (NOT instant static swaps!)"],
  [
    "Support complete zero-touch hardware button control in `onFrame(buttons)` / `useFrame(buttons)`:",
    "Support complete zero-touch hardware button control in `app_frame(buttons : Int)` (edge-detecting `@ui.PK_BTN_*`):",
  ],
  ["Approve it (`transport.resolveApproval(id, true)`)", "Approve it (`transport.resolve_approval(id, true)`)"],
  ["Deny it (`transport.resolveApproval(id, false)`)", "Deny it (`transport.resolve_approval(id, false)`)"],
  ["- Keep **idle frames at 0 HostOps**", "- Keep **idle frames at 0 UI ops**"],
  ["if active session has `pendingApproval`", "if active session has a pending approval (`pending_approval` is `Some(_)`)", 2],
];

const PHASE2_MAPS: Mapping[] = [
  ["Check `src/domain/lody-metrics.ts` for", "Check `src/domain/metrics.mbt` (`@domain.*`) for"],
  ["`MACHINE_FILTER_RECT`", "`@domain.machine_filter_rect`", 3],
  ["`ARCHIVE_BTN_RECT`", "`@domain.archive_btn_rect`", 2],
  ["`UNDO_ARCHIVE_RECT`", "`@domain.undo_archive_rect`", 2],
  ["`APPROVE_ALL_RECT`", "`@domain.approve_all_rect`", 3],
  [
    "cycling `machineFilter`: `\"all\"` (`\"All Hosts\"`) -> `\"darwin\"` (`\"macOS\"`) -> `\"linux\"` (`\"Linux\"`) -> `\"all\"`.",
    "cycling `machine_filter`: `@domain.All` (`\"All Hosts\"`) -> `@domain.Darwin` (`\"macOS\"`) -> `@domain.Linux` (`\"Linux\"`) -> `@domain.All`.",
  ],
  [
    "- Pass `machineFilter` into `buildVisibleSessionRows(...)`",
    "- Pass `machine_filter` into `transport.visible_rows(...)` / `@domain.build_visible_session_rows(...)`",
  ],
  ["via `transport.setArchived(activeId, true)`", "via `transport.set_archived(active_id, true)`"],
  [
    "for **3.0 virtual seconds** using `after(3.0, ...)`.",
    "for **3.0 virtual seconds** using `@ui.tick_ms()` (deadline = `@ui.tick_ms() + 3000`).",
  ],
  ["via `transport.setArchived(archivedId, false)`", "via `transport.set_archived(archived_id, false)`"],
  ["calls `transport.approveAllPending()`", "calls `transport.approve_all_pending()`"],
  [
    "non-archived sessions have `pendingApproval`",
    "non-archived sessions have a pending approval (`transport.pending_approval_count() > 0`)",
  ],
  ["0 idle HostOps", "0 idle UI ops"],
];

const PHASE3_MAPS: Mapping[] = [
  ["Check `src/domain/lody-metrics.ts` for `PIN_SPLIT_BTN_RECT`", "Check `src/domain/metrics.mbt` (`@domain.*`) for `@domain.pin_split_btn_rect`"],
  ["`PIN_SPLIT_BTN_RECT`", "`@domain.pin_split_btn_rect`"],
  ["`NEW_TAB_BTN_RECT`", "`@domain.new_tab_btn_rect`", 2],
  ["`DIFF_ACCEPT_RECT(index)`", "`@domain.diff_accept_rect(index)`", 2],
  ["`DIFF_REJECT_RECT(index)`", "`@domain.diff_reject_rect(index)`", 2],
  [
    "and `src/domain/lody-transport.ts` for `transport.spawnChildSession(activeId)`.",
    "and `src/domain/transport.mbt` for `transport.spawn_child_session(active_id)`.",
  ],
  ["(`Record<string, boolean>`), NOT as one global boolean", "(`Map[String, Bool]`), NOT as one global boolean"],
  [
    "Whenever a session has queued sends in `pendingSends[sessionId]` and transitions from `executionState === \"busy\"` back to `\"idle\"` (or `\"approval\"`), automatically pop the first queued message (`transport.withdrawQueued(sessionId, first.id)`) and dispatch it via `transport.sendTurn(sessionId, first.text)`!",
    "Whenever a session has queued sends in `transport.pending_sends_for(session_id)` and finishes streaming (`ev.kind == @domain.StreamDone` from `transport.poll(now_ms)` / transitions from `@domain.Busy` back to `@domain.Idle` or `@domain.Approval`), automatically pop the first queued message (`transport.withdraw_queued(session_id, first.id)`) and dispatch it via `transport.send_turn(session_id, first.text, now_ms)`!",
  ],
  ["calls `transport.spawnChildSession(activeSessionId)`", "calls `transport.spawn_child_session(active_session_id)`"],
  ["(`openedByRowSessionId === parent.id`, e.g.", "(`opened_by_row_session_id == parent.id`, e.g."],
  ["via `transport.setArchived(id, true)`", "via `transport.set_archived(id, true)`"],
  ["**0 leaked timers/HostOps**", "**0 leaked timers/UI ops**"],
  ["confirm zero idle HostOps and bounded live nodes", "confirm zero idle UI ops and bounded live nodes"],
];

export const MOONBIT_LODY_SYSTEM_PROMPT = apply(LODY_SYSTEM_PROMPT, SYSTEM_MAPS, "system");
export const MOONBIT_LODY_PHASE1_PROMPT = apply(LODY_PHASE1_PROMPT, PHASE1_MAPS, "phase1");
export const MOONBIT_LODY_PHASE2_PROMPT = apply(LODY_PHASE2_PROMPT, PHASE2_MAPS, "phase2");
export const MOONBIT_LODY_PHASE3_PROMPT = apply(LODY_PHASE3_PROMPT, PHASE3_MAPS, "phase3");

if (import.meta.main) {
  console.log(
    MOONBIT_LODY_SYSTEM_PROMPT,
    "\n=====\n",
    MOONBIT_LODY_PHASE1_PROMPT,
    "\n=====\n",
    MOONBIT_LODY_PHASE2_PROMPT,
    "\n=====\n",
    MOONBIT_LODY_PHASE3_PROMPT,
  );
}
