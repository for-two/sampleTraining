import { assert } from "../utils.js";

/**
 * 返信ケースの状態（仕様書「状態の流れ」より）
 * - draft_generated: AI下書き生成直後
 * - editing: 担当者が編集中（保存してもeditingのまま）
 * - approval_requested: 承認待ち
 * - approved: 承認済み（送信可能）
 * - sent: 送信済み（履歴保存済み）
 *
 * 追加状態（運用上）
 * - rejected: 差し戻し（編集へ戻すための直近結果）
 */
export const CaseState = Object.freeze({
  DraftGenerated: "draft_generated",
  Editing: "editing",
  ApprovalRequested: "approval_requested",
  Approved: "approved",
  Sent: "sent",
  Rejected: "rejected",
});

export const CaseEvent = Object.freeze({
  GenerateDraft: "generate_draft",
  StartEditing: "start_editing",
  SaveEdit: "save_edit",
  RequestApproval: "request_approval",
  Approve: "approve",
  Reject: "reject",
  Send: "send",
});

const transitions = new Map([
  // generate
  [key(null, CaseEvent.GenerateDraft), CaseState.DraftGenerated],
  [key(CaseState.DraftGenerated, CaseEvent.GenerateDraft), CaseState.DraftGenerated], // 再生成
  // edit
  [key(CaseState.DraftGenerated, CaseEvent.StartEditing), CaseState.Editing],
  [key(CaseState.Editing, CaseEvent.SaveEdit), CaseState.Editing],
  // approval
  [key(CaseState.Editing, CaseEvent.RequestApproval), CaseState.ApprovalRequested],
  [key(CaseState.ApprovalRequested, CaseEvent.Reject), CaseState.Rejected],
  [key(CaseState.Rejected, CaseEvent.StartEditing), CaseState.Editing],
  [key(CaseState.ApprovalRequested, CaseEvent.Approve), CaseState.Approved],
  // send
  [key(CaseState.Approved, CaseEvent.Send), CaseState.Sent],
]);

function key(state, event) {
  return `${state ?? "null"}::${event}`;
}

export function nextState(currentState, event) {
  const ns = transitions.get(key(currentState, event));
  assert(ns, `状態遷移が未定義です: ${currentState} + ${event}`);
  return ns;
}

export function canSend(state) {
  return state === CaseState.Approved;
}

export function stateLabel(state) {
  switch (state) {
    case CaseState.DraftGenerated:
      return "下書き";
    case CaseState.Editing:
      return "編集中";
    case CaseState.ApprovalRequested:
      return "承認待ち";
    case CaseState.Approved:
      return "承認済み";
    case CaseState.Sent:
      return "送信済み";
    case CaseState.Rejected:
      return "差し戻し";
    default:
      return state ?? "-";
  }
}


