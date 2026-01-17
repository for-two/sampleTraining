import { el, card, badge, toast, confirmDialog } from "../ui/components.js";
import { getState } from "../store.js";
import { formatJst, maskPII, assert } from "../utils.js";
import { approve, reject, send, getActor } from "../actions.js";
import { navigate } from "../router.js";
import { CaseState, canSend, stateLabel } from "../domain/stateMachine.js";

function extractEmail(text) {
  const m = (text || "").match(/([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})/);
  return m?.[1] || "";
}

export function renderApproveScreen({ caseId }) {
  const s = getState();
  const c = s.cases.find((x) => x.id === caseId);
  assert(c, `case が見つかりません: ${caseId}`);
  const inquiry = s.inquiries.find((i) => i.id === c.inquiryId);
  assert(inquiry, "inquiry が見つかりません");

  const actor = getActor();
  const isApprover = actor.role === "approver";
  const isSupport = actor.role === "support";

  const comment = el("textarea", { class: "textarea", placeholder: "承認コメント（任意）" });

  const approveBtn = el(
    "button",
    {
      class: "btn btn--ok",
      type: "button",
      disabled: !isApprover || c.state !== CaseState.ApprovalRequested,
      onclick: () => {
        // 仕様書：承認ボタン → 承認者/日時を記録、承認済みにする
        // テスト仕様：誤操作防止（確認ダイアログ）
        const ok = confirmDialog("承認しますか？（承認後、担当者が送信操作できる状態になります）");
        if (!ok) return;
        approve(caseId, comment.value);
        toast("承認しました");
        navigate(`#/approve/${caseId}`); // 状態反映
      },
    },
    "承認する",
  );

  const rejectBtn = el(
    "button",
    {
      class: "btn btn--warn",
      type: "button",
      disabled: !isApprover || c.state !== CaseState.ApprovalRequested,
      onclick: () => {
        // 仕様書：差し戻し → 編集へ戻す（差し戻し履歴を記録）
        const ok = confirmDialog("差し戻しますか？（編集画面へ戻ります）");
        if (!ok) return;
        reject(caseId, comment.value);
        toast("差し戻しました");
        navigate(`#/edit/${caseId}`);
      },
    },
    "差し戻す",
  );

  const sendToDefault = maskPII(extractEmail(inquiry.body)) || "***@example.com";
  const sendTo = el("input", { class: "input", type: "text", value: sendToDefault, placeholder: "***@example.com" });

  const sendBtn = el(
    "button",
    {
      class: "btn",
      type: "button",
      disabled: !isSupport || !canSend(c.state),
      onclick: () => {
        // 業務ルール：送信は承認後のみ、かつ人の操作のみ（自動送信禁止）
        const ok = confirmDialog("送信（ダミー）します。外部送信は行いません。よろしいですか？");
        if (!ok) return;
        try {
          send(caseId, sendTo.value);
          toast("送信（ダミー）しました。履歴に保存しました。");
          navigate("#/history");
        } catch (e) {
          toast(`送信できません: ${String(e?.message || e)}`);
        }
      },
    },
    "送信（ダミー）",
  );

  const root = el("div", {}, [
    card(
      "承認画面",
      el("div", { class: "danger-note" }, "業務ルール：承認なしで送信できない設計です。承認後も自動送信はしません。"),
      !isApprover
        ? el("div", { class: "hint" }, "現在の役割が「承認者」ではないため、承認/差し戻し操作は無効です（確認事項：実運用では認証/権限が必要）。")
        : null,
      el("div", { class: "row" }, [
        badge(`状態: ${stateLabel(c.state)}`, c.state === CaseState.Approved ? "ok" : c.state === CaseState.ApprovalRequested ? "warn" : undefined),
        badge(`問い合わせID: ${inquiry.id}`),
      ]),
      el("div", { class: "split" }, [
        el("div", {}, [
          el("div", { style: "font-weight:800; margin-bottom:8px;" }, "問い合わせ内容"),
          el("div", { class: "muted" }, `受信日時: ${formatJst(inquiry.receivedAt)}`),
          el("div", { style: "margin-top:8px; font-weight:800;" }, inquiry.subject),
          el("pre", { class: "card mono", style: "white-space: pre-wrap; padding: 12px; margin-top: 10px;" }, inquiry.body),
        ]),
        el("div", {}, [
          el("div", { style: "font-weight:800; margin-bottom:8px;" }, "承認対象の返信文（編集済み）"),
          el("pre", { class: "card mono", style: "white-space: pre-wrap; padding: 12px;" }, c.editedText || c.draftText || ""),
          el("div", { class: "hr" }),
          el("div", { class: "field" }, el("span", { class: "field__label" }, "承認コメント"), comment),
          el("div", { class: "btn-row", style: "margin-top:10px;" }, [
            rejectBtn,
            approveBtn,
            el("button", { class: "btn btn--ghost", type: "button", onclick: () => navigate(`#/edit/${caseId}`) }, "編集画面へ戻る"),
          ]),
          el("div", { class: "hr" }),
          c.state === CaseState.Approved
            ? el("div", {}, [
                el("div", { class: "hint" }, "承認済みです。担当者が送信操作できます（送信はダミーで、外部送信は行いません）。"),
                el("div", { class: "row", style: "margin-top:10px;" }, [
                  el("label", { class: "field", style: "min-width: 320px;" }, el("span", { class: "field__label" }, "送信先（ダミー）"), sendTo),
                  sendBtn,
                ]),
                el("div", { class: "muted", style: "margin-top:8px;" }, `承認者: ${c.approval?.approvedBy || "-"} / 承認日時: ${c.approval?.approvedAt ? formatJst(c.approval.approvedAt) : "-"}`),
              ])
            : el("div", { class: "muted" }, "承認前のため送信操作は表示されません。"),
        ]),
      ]),
    ),
  ]);

  return root;
}


