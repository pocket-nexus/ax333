// Pocket Lody prompts for the hd-lang + LVGL track, derived mechanically from
// the PocketJS prompts (prompts.ts): every behavioral, visual and numeric
// requirement is kept verbatim; only PocketJS/TypeScript API names are mapped
// to the hd-lang domain modules (src/domain/*.hd) and `@host trait Ui`
// (src/ui.hd). Each mapping must match exactly the stated number of times.

import { LODY_PHASE1_PROMPT, LODY_PHASE2_PROMPT, LODY_PHASE3_PROMPT, LODY_SYSTEM_PROMPT } from "./prompts.ts";

type Mapping = readonly [from: string, to: string, count?: number];

function apply(src: string, maps: readonly Mapping[], label: string): string {
  let out = src;
  for (const [from, to, count = 1] of maps) {
    const n = out.split(from).length - 1;
    if (n !== count) {
      throw new Error(`lody prompts-hd ${label}: expected ${count} match(es) for ${JSON.stringify(from)}, found ${n}`);
    }
    out = out.split(from).join(to);
  }
  return out.replace(/\bBTN\.([A-Z]+)/g, "PK_BTN_$1");
}

const SYSTEM_MAPS: Mapping[] = [
  [
    "3. Migrate the legacy React + Jotai code in legacy-react/ into clean, idiomatic code for THIS workspace's framework (do NOT import jotai or browser DOM elements!).",
    "3. Migrate the legacy React + Jotai code in legacy-react/ into clean, idiomatic hd-lang + LVGL code in src/main.hd using src/ui.hd and src/domain/*.hd (the legacy code is reference only: no JavaScript, no jotai, no browser DOM!).",
  ],
  ["low idle HostOps", "low idle UI ops"],
];

const PHASE1_MAPS: Mapping[] = [
  [
    "onto PocketJS at `480x272` using this workspace's target framework!",
    "onto hd-lang + LVGL at `480x272` (this workspace's target stack, entry `src/main.hd` with `src/ui.hd`)!",
  ],
  [
    "- `src/domain/lody-metrics.ts` (exact `480x272` coordinates)",
    "- `src/domain/metrics.hd` (exact `480x272` coordinates: `ORGANIZE_BTN_RECT`, `session_row_rect`, `diff_accept_rect`, etc.)",
  ],
  [
    "- `src/domain/lody-transport.ts` (`createLodyTransport(after)`, `buildVisibleSessionRows`, `statusBadge`)",
    "- `src/domain/transport.hd` (`create_lody_transport()`, `transport.poll(ui.tick_ms())`, `build_visible_session_rows` / `transport.visible_rows(...)`, `status_badge`, `transport.pending_sends_for(...)`)",
  ],
  [
    "- `src/domain/theme.ts` — **Mac OS X Aqua** visual tokens (`AQUA`: pure static PocketJS Tailwind class strings for",
    "- `src/domain/theme.hd` — **Mac OS X Aqua** visual tokens (`aqua_*` style helpers taking `$ Ui` such as `aqua_sidebar(obj)`, `aqua_chrome_bar(obj)`, `aqua_pill_blue(obj)`, `aqua_text_on_blue(lbl)` for",
  ],
  ["— zero PocketUI runtime components!).", "— no extra widget libraries!)."],
  ["using `AQUA` tokens from `src/domain/theme.ts`:", "using `aqua_*` style helpers from `src/domain/theme.hd`:"],
  [
    "Use `flex-row items-center` for left-aligned single-line rows (and put padding on wrapping `<View>`, never leaf `<Text>`). Do NOT fall back to dark-mode Tailwind classes!",
    "Use row containers with vertically centered content (`ui.set_flex` and `ui.set_pad` on wrapping boxes, never on leaf labels). Do NOT fall back to a dark theme!",
  ],
  ["`SESSION_ROW_RECT(0..N)`", "`session_row_rect(0..N)`"],
  [
    "- Driven by `buildVisibleSessionRows(sessions, machines, organizeMode, \"all\", collapsedByOpener)`.",
    "- Driven by `transport.visible_rows(organize_mode, .All, &collapsed_openers)` (or `build_visible_session_rows(...)`, where `collapsed_openers: List[string]` tracks collapsed parent IDs using `is_id_in` / `toggle_id`).",
  ],
  ["- Each row renders `statusBadge(session.executionState)`", "- Each row renders `status_badge(session.execution_state)`"],
  ["(`hasChildren === true`, e.g.", "(`has_children == true`, e.g."],
  [
    "when `session.toolCall` exists, shows `\"Tool: \" + toolCall.name` (collapsed by default). Tapping toggles expanding/hiding `toolCall.output`",
    "when `session.tool_call` is `.Some(tc)`, shows `\"Tool: \" + tc.name` (collapsed by default). Tapping toggles expanding/hiding `tc.output`",
  ],
  [
    "when `session.pendingApproval` exists, displays `\"Approval: \" + pendingApproval.action`",
    "when `session.pending_approval` is `.Some(apr)`, displays `\"Approval: \" + apr.action`",
  ],
  ["calls `transport.resolveApproval(session.id, true)`", "calls `transport.resolve_approval(session.id, true)`"],
  ["calls `transport.resolveApproval(session.id, false)`", "calls `transport.resolve_approval(session.id, false)`"],
  [
    "when `pendingSends[session.id]` is non-empty, displays `\"Queued (\" + list.length + \"): \" + list[0].text`",
    "when `list := transport.pending_sends_for(session.id)` is non-empty, displays `\"Queued (\" + list.len() + \"): \" + list[0].text`",
  ],
  ["calling `transport.withdrawQueued(session.id, list[0].id)`!", "calling `transport.withdraw_queued(session.id, list[0].id)`!"],
  [
    "calls `transport.sendTurn(session.id, \"Check failing test\")`",
    "calls `transport.send_turn(session.id, \"Check failing test\", ui.tick_ms())` (poll `transport.poll(ui.tick_ms())` each frame and redraw only when non-empty)",
  ],
  ["calls `transport.queueTurn(session.id, \"Follow-up lint\")`", "calls `transport.queue_turn(session.id, \"Follow-up lint\")`"],
  ["`\"Diff (\" + session.diffFiles.length + \")\"`", "`\"Diff (\" + session.diff_files.len() + \")\"`"],
  ["with PocketJS `animate()` (NOT instant static swaps!)", "with `ui.anim_prop(...)` (NOT instant static swaps!)"],
  [
    "Support complete zero-touch hardware button control in `onFrame(buttons)` / `useFrame(buttons)`:",
    "Support complete zero-touch hardware button control in your `while true:` loop (`_ := ui.next_frame!()`, then read `buttons := ui.buttons()` and edge-detect `PK_BTN_*` from `pkg.ui`):",
  ],
  ["Approve it (`transport.resolveApproval(id, true)`)", "Approve it (`transport.resolve_approval(id, true)`)"],
  ["Deny it (`transport.resolveApproval(id, false)`)", "Deny it (`transport.resolve_approval(id, false)`)"],
  ["- Keep **idle frames at 0 HostOps**", "- Keep **idle frames at 0 UI ops**"],
  ["if active session has `pendingApproval`", "if active session has a pending approval (`pending_approval` is `.Some(_)`)", 2],
];

const PHASE2_MAPS: Mapping[] = [
  ["Check `src/domain/lody-metrics.ts` for", "Check `src/domain/metrics.hd` for"],
  [
    "cycling `machineFilter`: `\"all\"` (`\"All Hosts\"`) -> `\"darwin\"` (`\"macOS\"`) -> `\"linux\"` (`\"Linux\"`) -> `\"all\"`.",
    "cycling `machine_filter`: `.All` (`\"All Hosts\"`) -> `.Darwin` (`\"macOS\"`) -> `.Linux` (`\"Linux\"`) -> `.All`.",
  ],
  [
    "- Pass `machineFilter` into `buildVisibleSessionRows(...)`",
    "- Pass `machine_filter` into `transport.visible_rows(...)` / `build_visible_session_rows(...)`",
  ],
  ["via `transport.setArchived(activeId, true)`", "via `transport.set_archived(active_id, true)`"],
  [
    "for **3.0 virtual seconds** using `after(3.0, ...)`.",
    "for **3.0 virtual seconds** using `ui.tick_ms()` (deadline = `ui.tick_ms() + 3000`).",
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
  ["Check `src/domain/lody-metrics.ts` for `PIN_SPLIT_BTN_RECT`", "Check `src/domain/metrics.hd` for `PIN_SPLIT_BTN_RECT`"],
  ["`DIFF_ACCEPT_RECT(index)`", "`diff_accept_rect(index)`", 2],
  ["`DIFF_REJECT_RECT(index)`", "`diff_reject_rect(index)`", 2],
  [
    "and `src/domain/lody-transport.ts` for `transport.spawnChildSession(activeId)`.",
    "and `src/domain/transport.hd` for `transport.spawn_child_session(active_id)`.",
  ],
  ["(`Record<string, boolean>`), NOT as one global boolean", "(e.g. `expanded_tools: List[string]` via `is_id_in`/`toggle_id`), NOT as one global boolean"],
  [
    "Whenever a session has queued sends in `pendingSends[sessionId]` and transitions from `executionState === \"busy\"` back to `\"idle\"` (or `\"approval\"`), automatically pop the first queued message (`transport.withdrawQueued(sessionId, first.id)`) and dispatch it via `transport.sendTurn(sessionId, first.text)`!",
    "Whenever a session has queued sends in `transport.pending_sends_for(session_id)` and finishes streaming (`ev.kind == .StreamDone` from `transport.poll(now_ms)` / transitions from `.Busy` back to `.Idle` or `.Approval`), automatically pop the first queued message (`transport.withdraw_queued(session_id, first.id)`) and dispatch it via `transport.send_turn(session_id, first.text, now_ms)`!",
  ],
  ["calls `transport.spawnChildSession(activeSessionId)`", "calls `transport.spawn_child_session(active_session_id)`"],
  ["(`openedByRowSessionId === parent.id`, e.g.", "(`opened_by_row_session_id == parent.id`, e.g."],
  ["via `transport.setArchived(id, true)`", "via `transport.set_archived(id, true)`"],
  ["**0 leaked timers/HostOps**", "**0 leaked timers/UI ops**"],
  ["confirm zero idle HostOps and bounded live nodes", "confirm zero idle UI ops and bounded live nodes"],
];

export const HD_LODY_SYSTEM_PROMPT = apply(LODY_SYSTEM_PROMPT, SYSTEM_MAPS, "system");
export const HD_LODY_PHASE1_PROMPT = apply(LODY_PHASE1_PROMPT, PHASE1_MAPS, "phase1");
export const HD_LODY_PHASE2_PROMPT = apply(LODY_PHASE2_PROMPT, PHASE2_MAPS, "phase2");
export const HD_LODY_PHASE3_PROMPT = apply(LODY_PHASE3_PROMPT, PHASE3_MAPS, "phase3");

if (import.meta.main) {
  console.log(
    HD_LODY_SYSTEM_PROMPT,
    "\n=====\n",
    HD_LODY_PHASE1_PROMPT,
    "\n=====\n",
    HD_LODY_PHASE2_PROMPT,
    "\n=====\n",
    HD_LODY_PHASE3_PROMPT,
  );
}
