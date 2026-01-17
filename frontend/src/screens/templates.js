import { el, card, toast, confirmDialog, badge } from "../ui/components.js";
import { getState, setState } from "../store.js";
import { assert, formatJst, clampText } from "../utils.js";
import { applyTemplateToActiveCase, saveTemplate, updateTemplate, deleteTemplate } from "../actions.js";
import { navigate } from "../router.js";

export function renderTemplatesScreen() {
  const s = getState();
  const src = s.ui.draftTemplateSource;

  let editingId = null;

  const name = el("input", { class: "input", type: "text", placeholder: "例）ログイン不可（再設定メール未着）" });
  const category = el("input", { class: "input", type: "text", placeholder: "例）ログイン / 返金 など（任意）" });
  const scope = el("select", { class: "select" }, el("option", { value: "個人" }, "個人"), el("option", { value: "部門" }, "部門"));
  const body = el("textarea", { class: "textarea", placeholder: "テンプレート本文" });

  if (src?.text) body.value = src.text;

  const listRoot = el("div");
  const formTitle = el("div", { style: "font-weight:800;" }, "新規テンプレート作成");
  const saveBtnText = el("span", { text: "保存する" });

  function resetForm() {
    editingId = null;
    formTitle.textContent = "新規テンプレート作成";
    saveBtnText.textContent = "保存する";
    name.value = "";
    category.value = "";
    scope.value = "個人";
    body.value = src?.text || "";
  }

  function fillForm(tpl) {
    editingId = tpl.id;
    formTitle.textContent = `テンプレート編集: ${tpl.name}`;
    saveBtnText.textContent = "更新する";
    name.value = tpl.name;
    category.value = tpl.category || "";
    scope.value = tpl.scope || "個人";
    body.value = tpl.body || "";
  }

  function renderList() {
    const st = getState();
    const rows = st.templates.map((t, idx) =>
      el("tr", {}, [
        el("td", {}, String(idx + 1)),
        el("td", {}, t.name),
        el("td", {}, t.category || "-"),
        el("td", {}, badge(t.scope || "個人")),
        el("td", {}, formatJst(t.createdAt)),
        el("td", {}, t.createdBy || "-"),
        el("td", { class: "muted" }, clampText(t.body, 80)),
        el("td", {}, el("div", { class: "btn-row" }, [
          el("button", {
            class: "btn",
            type: "button",
            onclick: () => {
              // 仕様書：テンプレート選択 → 再利用（編集画面に反映）
              try {
                applyTemplateToActiveCase(t.id);
                toast("テンプレートを編集中返信文に反映しました");
                const active = getState().ui.activeCaseId;
                if (active) navigate(`#/edit/${active}`);
              } catch (e) {
                toast(String(e?.message || e));
              }
            },
          }, "再利用"),
          el("button", { class: "btn btn--ghost", type: "button", onclick: () => fillForm(t) }, "編集"),
          el("button", {
            class: "btn btn--danger",
            type: "button",
            onclick: () => {
              // テスト仕様：削除は確認が必要（確認事項：削除機能有無）
              const ok = confirmDialog(`テンプレートを削除しますか？\n${t.name}`);
              if (!ok) return;
              deleteTemplate(t.id);
              toast("テンプレートを削除しました");
              renderList();
            },
          }, "削除"),
        ])),
      ]),
    );

    listRoot.replaceChildren(
      el(
        "table",
        {},
        el("thead", {}, el("tr", {}, [el("th", {}, "No."), el("th", {}, "名前"), el("th", {}, "カテゴリ"), el("th", {}, "共有"), el("th", {}, "作成日時"), el("th", {}, "作成者"), el("th", {}, "プレビュー"), el("th", {}, "操作")])),
        el("tbody", {}, rows.length ? rows : [el("tr", {}, el("td", { colspan: "8", class: "muted" }, "テンプレートがありません"))]),
      ),
    );
  }

  const saveBtn = el("button", {
    class: "btn btn--ok",
    type: "button",
    onclick: () => {
      // 仕様書：保存ボタン（テンプレート）
      // テスト仕様：テンプレ名未入力は保存しない
      try {
        assert(name.value.trim(), "テンプレート名は必須です");
        if (editingId) {
          updateTemplate({ id: editingId, name: name.value, category: category.value, scope: scope.value, body: body.value });
          toast("テンプレートを更新しました");
        } else {
          saveTemplate({ name: name.value, category: category.value, scope: scope.value, body: body.value });
          toast("テンプレートを保存しました");
        }
        resetForm();
        renderList();
      } catch (e) {
        toast(String(e?.message || e));
      }
    },
  }, saveBtnText);

  const cancelBtn = el("button", { class: "btn btn--ghost", type: "button", onclick: resetForm }, "キャンセル");

  const backToEditBtn = el("button", {
    class: "btn btn--ghost",
    type: "button",
    onclick: () => {
      const active = getState().ui.activeCaseId;
      if (active) navigate(`#/edit/${active}`);
      else navigate("#/search");
    },
  }, "戻る");

  // 初期描画
  renderList();

  // 使い終わったら下書きソースは残しても良いが、誤適用防止でクリアする（確認事項：運用要件により調整）
  if (src) queueMicrotask(() => setState((st) => ({ ...st, ui: { ...st.ui, draftTemplateSource: null } }), "clearDraftTemplateSource"));

  return el("div", {}, [
    card(
      "テンプレート管理画面（保存・再利用）",
      el("div", { class: "hint" }, "編集画面の返信文をテンプレートとして保存し、再利用して品質を標準化します。"),
      el("div", { class: "muted" }, "確認事項：テンプレ共有範囲（個人/部門）や分類方法は仕様確定後に調整。"),
      el("div", { class: "split" }, [
        el("div", {}, [
          el("div", { style: "font-weight:800; margin-bottom:8px;" }, "保存済みテンプレート"),
          listRoot,
        ]),
        el("div", {}, [
          formTitle,
          el("div", { class: "hr" }),
          el("label", { class: "field" }, el("span", { class: "field__label" }, "テンプレート名（必須）"), name),
          el("label", { class: "field" }, el("span", { class: "field__label" }, "カテゴリ（任意）"), category),
          el("label", { class: "field" }, el("span", { class: "field__label" }, "共有範囲（仮）"), scope),
          el("label", { class: "field" }, el("span", { class: "field__label" }, "内容"), body),
          el("div", { class: "btn-row", style: "margin-top:10px;" }, [saveBtn, cancelBtn, backToEditBtn]),
        ]),
      ]),
    ),
  ]);
}


