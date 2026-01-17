import { el, card, badge } from "../ui/components.js";
import { getState } from "../store.js";
import { formatJst, clampText } from "../utils.js";
import { navigate } from "../router.js";

export function renderHistoryScreen() {
  const s = getState();

  const keyword = el("input", { class: "input", type: "text", placeholder: "件名/本文/返信から検索", value: "" });
  const startAt = el("input", { class: "input", type: "datetime-local" });
  const endAt = el("input", { class: "input", type: "datetime-local" });
  const status = el(
    "select",
    { class: "select" },
    el("option", { value: "" }, "すべて"),
    el("option", { value: "送信済み" }, "送信済み"),
  );

  const listRoot = el("div");

  function filtered() {
    const k = keyword.value.trim();
    const st = status.value;
    const start = startAt.value ? new Date(startAt.value).getTime() : null;
    const end = endAt.value ? new Date(endAt.value).getTime() : null;
    return s.replyHistories.filter((h) => {
      if (st && h.state !== st) return false;
      const t = new Date(h.at).getTime();
      if (start !== null && t < start) return false;
      if (end !== null && t > end) return false;
      if (!k) return true;
      const hay = `${h.subject}\n${h.replyText}\n${h.actor}\n${h.approver}`.toLowerCase();
      return hay.includes(k.toLowerCase());
    });
  }

  function renderList() {
    const list = filtered();
    const rows = list.map((h, idx) =>
      el("tr", {}, [
        el("td", {}, String(idx + 1)),
        el("td", {}, formatJst(h.at)),
        el("td", {}, h.subject),
        el("td", {}, h.actor || "-"),
        el("td", {}, h.approver || "-"),
        el("td", {}, badge(h.state, h.state === "送信済み" ? "ok" : undefined)),
        el("td", {}, el("button", { class: "btn btn--ghost", type: "button", onclick: () => alert(h.replyText) }, "詳細")),
      ]),
    );

    listRoot.replaceChildren(
      el(
        "table",
        {},
        el("thead", {}, el("tr", {}, [el("th", {}, "No."), el("th", {}, "日時"), el("th", {}, "件名"), el("th", {}, "担当者"), el("th", {}, "承認者"), el("th", {}, "状態"), el("th", {}, "操作")])),
        el("tbody", {}, rows.length ? rows : [el("tr", {}, el("td", { colspan: "7", class: "muted" }, "履歴がありません（送信（ダミー）後に保存されます）"))]),
      ),
    );
  }

  const searchBtn = el("button", { class: "btn", type: "button", onclick: renderList }, "検索");

  // 初期描画
  renderList();

  const opLogs = s.operationLogs.slice(0, 50).map((l) =>
    el("div", { class: "card" }, el("div", { class: "muted" }, `${formatJst(l.at)} / ${l.actor} (${l.role})`), el("div", { style: "font-weight:800; margin-top:6px;" }, l.action), el("div", { class: "muted", style: "margin-top:6px;" }, clampText(l.detail, 220))),
  );

  const apLogs = s.approvalLogs.slice(0, 50).map((l) =>
    el("div", { class: "card" }, el("div", { class: "muted" }, `${formatJst(l.at)} / ${l.actor} (${l.role}) / case=${l.caseId}`), el("div", { style: "font-weight:800; margin-top:6px;" }, l.result), el("div", { class: "muted", style: "margin-top:6px;" }, clampText(l.comment, 220))),
  );

  return el("div", {}, [
    card(
      "履歴閲覧画面",
      el("div", { class: "hint" }, "返信履歴（送信（ダミー）結果）と、操作履歴/承認履歴を閲覧できます。"),
      el("div", { class: "row" }, [
        el("label", { class: "field", style: "min-width: 360px;" }, el("span", { class: "field__label" }, "キーワード"), keyword),
        el("label", { class: "field", style: "min-width: 260px;" }, el("span", { class: "field__label" }, "開始日時（任意）"), startAt),
        el("label", { class: "field", style: "min-width: 260px;" }, el("span", { class: "field__label" }, "終了日時（任意）"), endAt),
        el("label", { class: "field", style: "min-width: 220px;" }, el("span", { class: "field__label" }, "状態"), status),
        searchBtn,
        el("button", { class: "btn btn--ghost", type: "button", onclick: () => navigate("#/search") }, "検索画面へ戻る"),
      ]),
      listRoot,
      el("div", { class: "hr" }),
      el("details", {}, el("summary", { class: "badge" }, "操作履歴（最新50件）"), el("div", { style: "margin-top:10px; display:grid; gap:10px;" }, opLogs.length ? opLogs : [el("div", { class: "muted" }, "なし")])),
      el("details", { style: "margin-top:10px;" }, el("summary", { class: "badge" }, "承認履歴（最新50件）"), el("div", { style: "margin-top:10px; display:grid; gap:10px;" }, apLogs.length ? apLogs : [el("div", { class: "muted" }, "なし")])),
    ),
  ]);
}


