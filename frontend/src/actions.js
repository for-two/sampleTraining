import { getState, setState, appendOperationLog, appendApprovalLog, appendReplyHistory } from "./store.js";
import { maskPII, nowIso, uid, assert } from "./utils.js";
import { CaseEvent, CaseState, nextState, canSend } from "./domain/stateMachine.js";

export function getActor() {
  const name = document.getElementById("actorName")?.value?.trim();
  const role = document.getElementById("actorRole")?.value;
  return { name: name || "未設定", role: role || "unknown" };
}

function ensureCase(caseId) {
  const s = getState();
  const c = s.cases.find((x) => x.id === caseId);
  assert(c, `case が見つかりません: ${caseId}`);
  return c;
}

export function ensureCaseForInquiry(inquiryId) {
  const s = getState();
  const existing = s.cases.find((c) => c.inquiryId === inquiryId && c.state !== CaseState.Sent);
  if (existing) return existing.id;

  const actor = getActor();
  const newCase = {
    id: uid("case"),
    inquiryId,
    createdAt: nowIso(),
    updatedAt: nowIso(),
    actor: actor.name,
    state: null, // まだ下書き未生成
    draftText: "",
    editedText: "",
    approval: null,
    send: null,
    revisions: [],
    dirty: false,
  };

  setState((st) => ({ ...st, cases: [newCase, ...st.cases], ui: { ...st.ui, activeCaseId: newCase.id } }), "createCase");
  appendOperationLog({
    actor: actor.name,
    role: actor.role,
    action: "case.create",
    detail: `問い合わせ(${inquiryId})の返信ケースを作成`,
  });
  return newCase.id;
}

export function setActiveCase(caseId) {
  setState((st) => ({ ...st, ui: { ...st.ui, activeCaseId: caseId } }), "setActiveCase");
}

/**
 * ダミーAI下書き生成
 * - 外部API呼び出しは行わない（個人情報の外部送信なし）
 * - 確認事項：実運用時のAI利用ポリシー/プロンプト/送信範囲は要合意
 */
async function generateDraftDummy({ inquiry, similarReplies, templates }) {
  const maskedSubject = maskPII(inquiry.subject);
  const maskedBody = maskPII(inquiry.body);
  const templateHint = templates?.[0]?.body ? `（参考テンプレ：${templates[0].name}）` : "";
  const similarHint = similarReplies?.[0]?.editedText ? "（参考：過去の対応履歴あり）" : "";

  await new Promise((r) => setTimeout(r, 1200));

  // 重要：ここは「下書き」だけ。送信/自動送信を誘発する処理は絶対に入れない。
  return (
    `【下書き】\n` +
    `お問い合わせありがとうございます。\n\n` +
    `件名：${maskedSubject}\n\n` +
    `お問い合わせ内容を確認しました。${templateHint}${similarHint}\n` +
    `まずは以下をご確認ください。\n` +
    `- 迷惑メールフォルダの確認\n` +
    `- 登録情報（メールアドレス/お名前）の確認\n\n` +
    `なお、詳細確認のため、差し支えなければ「ご利用環境（端末/OS/ブラウザ）」と「発生時刻」をご返信ください。\n\n` +
    `（AI生成の下書きです。必ず人が内容を確認・編集してください）\n\n` +
    `---\n` +
    `参考（マスキング済み）:\n` +
    `${maskedBody}`
  );
}

export async function generateDraft(caseId) {
  const actor = getActor();
  const s = getState();
  const c = ensureCase(caseId);
  const inquiry = s.inquiries.find((i) => i.id === c.inquiryId);
  assert(inquiry, "inquiry が見つかりません");

  // 生成中フラグ（誤操作防止：連続クリック/多重実行を抑止）
  setState((st) => ({ ...st, ui: { ...st.ui, aiGeneratingCaseId: caseId } }), "ai.generateDraft.flagOn");

  // 参考情報（過去ケース/テンプレ）
  const similar = s.cases
    .filter((x) => x.id !== caseId && x.state === CaseState.Sent)
    .filter((x) => {
      const inq = s.inquiries.find((i) => i.id === x.inquiryId);
      const subject = inq?.subject || "";
      return subject.includes("ログイン") || subject.includes("返金") || subject.includes("払い戻し");
    })
    .slice(0, 3);
  const templates = s.templates.slice(0, 2);

  const draftText = await generateDraftDummy({ inquiry, similarReplies: similar, templates });

  setState(
    (st) => {
      const next = nextState(c.state, CaseEvent.GenerateDraft);
      const cases = st.cases.map((x) =>
        x.id === caseId
          ? {
              ...x,
              updatedAt: nowIso(),
              state: next,
              draftText,
              editedText: x.editedText || draftText,
              dirty: true,
            }
          : x,
      );
      return { ...st, cases, ui: { ...st.ui, activeCaseId: caseId, aiGeneratingCaseId: null } };
    },
    "ai.generateDraft.done",
  );

  appendOperationLog({
    actor: actor.name,
    role: actor.role,
    action: "ai.generateDraft.done",
    detail: `case(${caseId}) AI下書き生成完了`,
  });
}

export function startEditing(caseId) {
  const actor = getActor();
  setState(
    (st) => {
      const c = st.cases.find((x) => x.id === caseId);
      assert(c, "case が見つかりません");
      const current = c.state;
      const next = current === CaseState.Editing ? current : nextState(current, CaseEvent.StartEditing);
      const cases = st.cases.map((x) => (x.id === caseId ? { ...x, state: next, updatedAt: nowIso() } : x));
      return { ...st, cases, ui: { ...st.ui, activeCaseId: caseId } };
    },
    "startEditing",
  );
  appendOperationLog({ actor: actor.name, role: actor.role, action: "edit.start", detail: `case(${caseId}) 編集開始` });
}

export function saveEdit(caseId, newText) {
  const actor = getActor();
  setState(
    (st) => {
      const c = st.cases.find((x) => x.id === caseId);
      assert(c, "case が見つかりません");
      const next = c.state === CaseState.Editing ? nextState(c.state, CaseEvent.SaveEdit) : CaseState.Editing;
      const revision = { at: nowIso(), actor: actor.name, before: c.editedText, after: newText };
      const cases = st.cases.map((x) =>
        x.id === caseId
          ? { ...x, state: next, updatedAt: nowIso(), editedText: newText, revisions: [revision, ...x.revisions], dirty: false }
          : x,
      );
      return { ...st, cases };
    },
    "saveEdit",
  );
  appendOperationLog({ actor: actor.name, role: actor.role, action: "edit.save", detail: `case(${caseId}) 下書き保存` });
}

export function requestApproval(caseId) {
  const actor = getActor();
  setState(
    (st) => {
      const c = st.cases.find((x) => x.id === caseId);
      assert(c, "case が見つかりません");
      const next = nextState(c.state, CaseEvent.RequestApproval);
      const cases = st.cases.map((x) => (x.id === caseId ? { ...x, state: next, updatedAt: nowIso() } : x));
      return { ...st, cases, ui: { ...st.ui, activeCaseId: caseId } };
    },
    "requestApproval",
  );
  appendOperationLog({ actor: actor.name, role: actor.role, action: "approval.request", detail: `case(${caseId}) 承認依頼` });
}

export function approve(caseId, comment) {
  const actor = getActor();
  setState(
    (st) => {
      const c = st.cases.find((x) => x.id === caseId);
      assert(c, "case が見つかりません");
      const next = nextState(c.state, CaseEvent.Approve);
      const cases = st.cases.map((x) =>
        x.id === caseId
          ? { ...x, state: next, updatedAt: nowIso(), approval: { approvedBy: actor.name, approvedAt: nowIso(), comment: comment || "" } }
          : x,
      );
      return { ...st, cases };
    },
    "approve",
  );
  appendApprovalLog({ actor: actor.name, role: actor.role, caseId, result: "approved", comment });
  appendOperationLog({ actor: actor.name, role: actor.role, action: "approval.approve", detail: `case(${caseId}) 承認` });
}

export function reject(caseId, comment) {
  const actor = getActor();
  setState(
    (st) => {
      const c = st.cases.find((x) => x.id === caseId);
      assert(c, "case が見つかりません");
      const next = nextState(c.state, CaseEvent.Reject);
      const cases = st.cases.map((x) => (x.id === caseId ? { ...x, state: next, updatedAt: nowIso() } : x));
      return { ...st, cases };
    },
    "reject",
  );
  appendApprovalLog({ actor: actor.name, role: actor.role, caseId, result: "rejected", comment });
  appendOperationLog({ actor: actor.name, role: actor.role, action: "approval.reject", detail: `case(${caseId}) 差し戻し` });
}

export function send(caseId, sendTo) {
  const actor = getActor();
  const s = getState();
  const c = ensureCase(caseId);
  assert(canSend(c.state), "承認済みではないため送信できません（業務ルール）");

  const inquiry = s.inquiries.find((i) => i.id === c.inquiryId);
  assert(inquiry, "inquiry が見つかりません");

  setState(
    (st) => {
      const cc = st.cases.find((x) => x.id === caseId);
      assert(cc, "case が見つかりません");
      const next = nextState(cc.state, CaseEvent.Send);
      const cases = st.cases.map((x) =>
        x.id === caseId ? { ...x, state: next, updatedAt: nowIso(), send: { sentBy: actor.name, sentAt: nowIso(), sendTo } } : x,
      );
      const inquiries = st.inquiries.map((x) => (x.id === inquiry.id ? { ...x, status: "対応完了" } : x));
      return { ...st, cases, inquiries };
    },
    "send",
  );

  // 返信履歴（送信結果）を必ず保存
  appendReplyHistory({
    caseId,
    inquiryId: inquiry.id,
    subject: inquiry.subject,
    actor: c.actor,
    approver: c.approval?.approvedBy,
    state: "送信済み",
    replyText: c.editedText,
  });

  appendOperationLog({
    actor: actor.name,
    role: actor.role,
    action: "send",
    detail: `case(${caseId}) 送信（ダミー） 宛先=${sendTo || "-"}`,
  });
}

export function saveTemplate({ name, category, scope, body }) {
  const actor = getActor();
  assert(name && name.trim(), "テンプレート名は必須です");
  const tpl = {
    id: uid("tpl"),
    name: name.trim(),
    category: (category || "").trim(),
    scope: scope || "個人",
    body: body || "",
    createdAt: nowIso(),
    createdBy: actor.name,
  };
  setState((st) => ({ ...st, templates: [tpl, ...st.templates] }), "saveTemplate");
  appendOperationLog({ actor: actor.name, role: actor.role, action: "template.save", detail: `テンプレ保存: ${tpl.name}` });
  return tpl.id;
}

export function updateTemplate({ id, name, category, scope, body }) {
  const actor = getActor();
  assert(name && name.trim(), "テンプレート名は必須です");
  setState(
    (st) => ({
      ...st,
      templates: st.templates.map((t) =>
        t.id === id ? { ...t, name: name.trim(), category: (category || "").trim(), scope: scope || "個人", body: body || "" } : t,
      ),
    }),
    "updateTemplate",
  );
  appendOperationLog({ actor: actor.name, role: actor.role, action: "template.update", detail: `テンプレ更新: ${name}` });
}

export function deleteTemplate(id) {
  const actor = getActor();
  const s = getState();
  const tpl = s.templates.find((t) => t.id === id);
  setState((st) => ({ ...st, templates: st.templates.filter((t) => t.id !== id) }), "deleteTemplate");
  appendOperationLog({ actor: actor.name, role: actor.role, action: "template.delete", detail: `テンプレ削除: ${tpl?.name || id}` });
}

export function applyTemplateToActiveCase(templateId) {
  const actor = getActor();
  const s = getState();
  const tpl = s.templates.find((t) => t.id === templateId);
  assert(tpl, "テンプレートが見つかりません");
  const caseId = s.ui.activeCaseId;
  assert(caseId, "適用先の編集中ケースがありません（編集画面から再利用してください）");

  setState(
    (st) => {
      const c = st.cases.find((x) => x.id === caseId);
      assert(c, "case が見つかりません");
      const next = c.state === CaseState.Editing ? c.state : CaseState.Editing;
      return {
        ...st,
        cases: st.cases.map((x) =>
          x.id === caseId ? { ...x, state: next, editedText: tpl.body, dirty: true, updatedAt: nowIso() } : x,
        ),
      };
    },
    "applyTemplateToActiveCase",
  );

  appendOperationLog({ actor: actor.name, role: actor.role, action: "template.apply", detail: `case(${caseId}) にテンプレ適用: ${tpl.name}` });
}


