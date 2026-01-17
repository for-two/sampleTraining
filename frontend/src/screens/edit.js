import { el, card, badge, toast, confirmDialog } from "../ui/components.js";
import { getState, setState } from "../store.js";
import { formatJst, assert } from "../utils.js";
import { startEditing, saveEdit, requestApproval } from "../actions.js";
import { navigate } from "../router.js";
import { stateLabel, CaseState } from "../domain/stateMachine.js";

export function renderEditScreen({ caseId }) {
  const s = getState();
  const c = s.cases.find((x) => x.id === caseId);
  assert(c, `case が見つかりません: ${caseId}`);
  const inquiry = s.inquiries.find((i) => i.id === c.inquiryId);
  assert(inquiry, "inquiry が見つかりません");

  // 編集可能な状態に寄せる（差し戻し/下書き直後から編集開始）
  if (c.state === CaseState.DraftGenerated || c.state === CaseState.Rejected) {
    // 画面描画中の同期setStateは避ける（再描画のネストを防ぐ）
    queueMicrotask(() => startEditing(caseId));
  }

  const readOnly = c.state === CaseState.ApprovalRequested || c.state === CaseState.Approved || c.state === CaseState.Sent;

  // ローカル編集バッファ（購読再描画に耐えるため、初期値のみストアから取り込む）
  let buffer = c.editedText || c.draftText || "";
  let dirty = false;

  const editor = el("textarea", {
    class: "textarea",
    readonly: readOnly,
  }, buffer);

  const dirtyBadge = badge(readOnly ? "編集不可" : "未保存", dirty ? "warn" : undefined);
  dirtyBadge.style.display = "none";

  editor.addEventListener("input", () => {
    buffer = editor.value;
    dirty = true;
    dirtyBadge.style.display = "";
  });

  const saveBtn = el(
    "button",
    {
      class: "btn",
      type: "button",
      disabled: readOnly,
      onclick: () => {
        // 仕様書：保存（下書き保存）
        saveEdit(caseId, buffer);
        dirty = false;
        dirtyBadge.style.display = "none";
        toast("下書きを保存しました");
      },
    },
    "下書き保存",
  );

  const toTemplatesBtn = el(
    "button",
    {
      class: "btn btn--ghost",
      type: "button",
      onclick: () => {
        // 仕様書：テンプレートとして保存/再利用へ
        setState((st) => ({ ...st, ui: { ...st.ui, activeCaseId: caseId, draftTemplateSource: { caseId, text: buffer } } }), "toTemplates");
        navigate("#/templates");
      },
    },
    "テンプレート管理へ（保存・再利用）",
  );

  const toApproveBtn = el(
    "button",
    {
      class: "btn btn--ok",
      type: "button",
      disabled: readOnly,
      onclick: () => {
        // テスト仕様：未保存のまま承認画面へ進もうとした場合、確認メッセージ or 自動保存
        if (dirty) {
          const ok = confirmDialog("未保存の編集があります。保存してから承認依頼に進みますか？");
          if (!ok) return;
          saveEdit(caseId, buffer);
          dirty = false;
          dirtyBadge.style.display = "none";
        }
        requestApproval(caseId);
        navigate(`#/approve/${caseId}`);
      },
    },
    "承認画面へ進む（承認依頼）",
  );

  const root = el("div", {}, [
    card(
      "編集画面",
      el("div", { class: "danger-note" }, "業務ルール：この画面に送信ボタンはありません。承認前の送信は禁止です。"),
      el("div", { class: "row" }, [
        badge(`状態: ${stateLabel(getState().cases.find((x) => x.id === caseId)?.state)}`, readOnly ? "warn" : undefined),
        dirtyBadge,
        badge(`問い合わせID: ${inquiry.id}`),
      ]),
      el("div", { class: "split" }, [
        el("div", {}, [
          el("div", { style: "font-weight:800; margin-bottom:8px;" }, "問い合わせ内容"),
          el("div", { class: "muted" }, `受信日時: ${formatJst(inquiry.receivedAt)}`),
          el("div", { style: "margin-top:8px; font-weight:800;" }, inquiry.subject),
          el("pre", { class: "card mono", style: "white-space: pre-wrap; padding: 12px; margin-top: 10px;" }, inquiry.body),
          el("div", { class: "hr" }),
          el("div", { class: "btn-row" }, [
            saveBtn,
            toTemplatesBtn,
            toApproveBtn,
            el("button", { class: "btn btn--ghost", type: "button", onclick: () => navigate(`#/compose/${inquiry.id}`) }, "返信作成へ戻る"),
          ]),
        ]),
        el("div", {}, [
          el("div", { style: "font-weight:800; margin-bottom:8px;" }, "編集中返信文"),
          editor,
          el("div", { class: "muted", style: "margin-top:8px;" }, "確認事項：編集履歴の保存要否（差分表示など）は仕様確定後に調整。"),
        ]),
      ]),
    ),
  ]);

  return root;
}


