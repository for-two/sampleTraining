import { el, card, badge, toast } from "../ui/components.js";
import { getState } from "../store.js";
import { formatJst, clampText, maskPII, assert } from "../utils.js";
import { ensureCaseForInquiry, generateDraft, startEditing, setActiveCase } from "../actions.js";
import { navigate } from "../router.js";
import { stateLabel } from "../domain/stateMachine.js";

function similarPastCases(state, inquiry) {
  const keys = ["ログイン", "返金", "払い戻し", "請求書"];
  const hit = keys.find((k) => (inquiry.subject || "").includes(k) || (inquiry.body || "").includes(k));
  if (!hit) return state.cases.filter((c) => c.state === "sent").slice(0, 2);
  return state.cases
    .filter((c) => c.state === "sent")
    .filter((c) => {
      const inq = state.inquiries.find((i) => i.id === c.inquiryId);
      return (inq?.subject || "").includes(hit) || (inq?.body || "").includes(hit);
    })
    .slice(0, 3);
}

export function renderComposeScreen({ inquiryId }) {
  const s = getState();
  const inquiry = s.inquiries.find((i) => i.id === inquiryId);
  assert(inquiry, `inquiry が見つかりません: ${inquiryId}`);

  // 画面描画中の同期setStateは避ける（再描画のネストを防ぐ）
  const existing = s.cases.find((c0) => c0.inquiryId === inquiryId && c0.state !== "sent");
  if (!existing) {
    queueMicrotask(() => ensureCaseForInquiry(inquiryId));
    return el("div", {}, card("返信作成画面（AI下書き生成）", el("div", { class: "muted" }, "準備中…（ケースを作成しています）")));
  }
  const caseId = existing.id;
  if (s.ui.activeCaseId !== caseId) queueMicrotask(() => setActiveCase(caseId));
  const c = existing;

  const past = similarPastCases(getState(), inquiry);

  const generating = getState().ui.aiGeneratingCaseId === caseId;
  const hasDraft = Boolean(c.draftText);

  const draftBox = el("textarea", { class: "textarea", readonly: true }, c.draftText || "");

  const genBtn = el(
    "button",
    {
      class: "btn",
      type: "button",
      disabled: generating,
      onclick: async () => {
        // 仕様書：AI下書き作成ボタン → 下書きを表示
        // テスト仕様：生成中はボタン無効化し、連続クリックを防止
        try {
          await generateDraft(caseId);
          toast("AI下書きを生成しました（ダミー）");
        } catch (e) {
          toast(`生成に失敗: ${String(e?.message || e)}`);
        }
      },
    },
    generating ? "生成中…" : hasDraft ? "AI下書きを再生成する" : "AI下書きを生成する",
  );

  const toEditBtn = el(
    "button",
    {
      class: "btn btn--ok",
      type: "button",
      disabled: !hasDraft || generating,
      onclick: () => {
        // テスト仕様：AI下書き生成前は編集へ進めない
        startEditing(caseId);
        navigate(`#/edit/${caseId}`);
      },
    },
    "編集画面へ進む",
  );

  const root = el("div", {}, [
    card(
      "返信作成画面（AI下書き生成）",
      el("div", { class: "danger-note" }, "業務ルール：この画面に送信ボタンはありません。AIは下書きのみ生成します。"),
      el("div", { class: "row" }, [
        badge(`状態: ${stateLabel(c.state) || "未生成"}`, hasDraft ? "warn" : undefined),
        badge(`問い合わせID: ${inquiry.id}`),
      ]),
      el("div", { class: "split" }, [
        el("div", {}, [
          el("div", { style: "font-weight:800; margin-bottom:8px;" }, "問い合わせ内容"),
          el("div", { class: "muted" }, `受信日時: ${formatJst(inquiry.receivedAt)}`),
          el("div", { style: "margin-top:8px; font-weight:800;" }, inquiry.subject),
          el("pre", { class: "card mono", style: "white-space: pre-wrap; padding: 12px; margin-top: 10px;" }, clampText(inquiry.body, 1200)),
          el("div", { class: "hr" }),
          el("div", { class: "btn-row" }, [genBtn, toEditBtn, el("button", { class: "btn btn--ghost", type: "button", onclick: () => navigate("#/search") }, "検索へ戻る")]),
        ]),
        el("div", {}, [
          el("div", { style: "font-weight:800; margin-bottom:8px;" }, "過去の対応履歴（参考）"),
          el(
            "div",
            { class: "muted" },
            "※過去の履歴は仮データです。表示内容に個人情報が含まれる場合はマスキング等の運用が必要（確認事項）。",
          ),
          el(
            "div",
            { style: "margin-top:10px; display:grid; gap:10px;" },
            past.length
              ? past.map((pc) => {
                  const inq = getState().inquiries.find((i) => i.id === pc.inquiryId);
                  return el(
                    "div",
                    { class: "card" },
                    el("div", { class: "muted" }, `${formatJst(pc.createdAt)} / 担当: ${pc.actor}`),
                    el("div", { style: "font-weight:800; margin-top:6px;" }, inq?.subject || "（過去問い合わせ）"),
                    el("div", { class: "muted", style: "margin-top:6px;" }, clampText(maskPII(pc.editedText), 140)),
                  );
                })
              : [el("div", { class: "muted" }, "該当なし")],
          ),
          el("div", { class: "hr" }),
          el("div", { style: "font-weight:800; margin-bottom:8px;" }, "AI生成下書き（表示のみ）"),
          draftBox,
        ]),
      ]),
    ),
  ]);

  return root;
}


