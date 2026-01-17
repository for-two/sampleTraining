import { nowIso, uid } from "./utils.js";

const STORAGE_KEY = "support_app_v1";

/**
 * 永続データ（localStorage）
 * - inquiries: 問い合わせ（仮データ）
 * - cases: 返信ケース（状態管理の主）
 * - templates: テンプレート
 * - operationLogs: 操作履歴（誰が/いつ/何を）
 * - approvalLogs: 承認履歴（承認/差し戻し）
 * - replyHistories: 返信履歴（送信結果）
 */
function emptyState() {
  return {
    version: 1,
    inquiries: [],
    cases: [],
    templates: [],
    operationLogs: [],
    approvalLogs: [],
    replyHistories: [],
    // 画面間で必要な「一時情報」（UX都合）。永続化しない前提だが、簡易実装として同一ストアに置く。
    ui: {
      activeCaseId: null,
      draftTemplateSource: null, // { caseId, text }
      aiGeneratingCaseId: null,
    },
  };
}

function load() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return emptyState();
  try {
    const parsed = JSON.parse(raw);
    return { ...emptyState(), ...parsed };
  } catch {
    return emptyState();
  }
}

function save(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

let state = load();
const listeners = new Set();

export function getState() {
  return state;
}

export function setState(updater, reason = "state_update") {
  const next = typeof updater === "function" ? updater(state) : updater;
  state = next;
  save(state);
  for (const l of listeners) l(state, reason);
}

export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function resetAll(newState) {
  state = newState ?? emptyState();
  save(state);
  for (const l of listeners) l(state, "reset");
}

export function appendOperationLog({ actor, role, action, detail }) {
  const entry = {
    id: uid("op"),
    at: nowIso(),
    actor: actor || "未設定",
    role: role || "unknown",
    action,
    detail: detail || "",
  };
  setState((s) => ({ ...s, operationLogs: [entry, ...s.operationLogs] }), "appendOperationLog");
  return entry;
}

export function appendApprovalLog({ actor, role, caseId, result, comment }) {
  const entry = {
    id: uid("ap"),
    at: nowIso(),
    actor: actor || "未設定",
    role: role || "unknown",
    caseId,
    result, // approved / rejected
    comment: comment || "",
  };
  setState((s) => ({ ...s, approvalLogs: [entry, ...s.approvalLogs] }), "appendApprovalLog");
  return entry;
}

export function appendReplyHistory({ caseId, inquiryId, subject, actor, approver, state, replyText }) {
  const entry = {
    id: uid("rh"),
    at: nowIso(),
    caseId,
    inquiryId,
    subject,
    actor: actor || "未設定",
    approver: approver || "-",
    state,
    replyText: replyText || "",
  };
  setState((s) => ({ ...s, replyHistories: [entry, ...s.replyHistories] }), "appendReplyHistory");
  return entry;
}


