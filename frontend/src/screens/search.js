import { el, card, badge, toast } from "../ui/components.js";
import { getState } from "../store.js";
import { clampText, assert } from "../utils.js";
import { ensureCaseForInquiry, getActor } from "../actions.js";
import { navigate } from "../router.js";
import { stateLabel } from "../domain/stateMachine.js";
import { appendOperationLog } from "../store.js";

function normalize(s) {
  return (s || "").toLowerCase();
}

function fuzzyExpand(query) {
  // 簡易曖昧検索（確認事項：アルゴリズム/閾値は要仕様確定）
  const q = query.trim();
  const synonyms = new Map([
    ["返金", ["払い戻し", "キャンセル", "返金"]],
    ["払い戻し", ["返金", "払い戻し", "キャンセル"]],
    ["ログイン", ["ログイン", "signin", "サインイン", "ログイン内"]],
  ]);
  for (const [k, arr] of synonyms.entries()) {
    if (q.includes(k)) return Array.from(new Set([q, ...arr]));
  }
  return [q];
}

function searchInquiries(inquiries, query, mode) {
  // 確認事項：検索対象範囲（件名のみ/本文含む）は要仕様確定。ここでは両方を対象にする。
  const q = query.trim();
  const keys = mode === "fuzzy" ? fuzzyExpand(q) : [q];
  return inquiries.filter((i) => {
    const hay = normalize(`${i.subject}\n${i.body}`);
    return keys.some((k) => hay.includes(normalize(k)));
  });
}

export function renderSearchScreen() {
  const s = getState();

  const keywordInput = el("input", { class: "input", type: "text", placeholder: "例）ログイン / 返金", value: "" });
  const modeKeyword = el("input", { type: "radio", name: "mode", value: "keyword", checked: true });
  const modeFuzzy = el("input", { type: "radio", name: "mode", value: "fuzzy" });
  const error = el("div", { class: "danger-note", style: "display:none;" });
  const resultRoot = el("div");

  function currentMode() {
    return modeFuzzy.checked ? "fuzzy" : "keyword";
  }

  function findCaseForInquiry(inquiryId) {
    return s.cases.find((c) => c.inquiryId === inquiryId && c.state !== "sent") || null;
  }

  function renderResults(list, query, mode) {
    const rows = list.map((inq, idx) => {
      const c = findCaseForInquiry(inq.id);
      const st = c?.state ?? null;
      const stateText = st ? stateLabel(st) : "未対応";
      const stateBadge =
        stateText === "承認済み" || stateText === "送信済み"
          ? badge(stateText, "ok")
          : stateText === "承認待ち"
            ? badge(stateText, "warn")
            : badge(stateText);

      const goBtn = el("button", {
        class: "btn btn--ghost",
        type: "button",
        onclick: () => {
          // 仕様書：検索結果から返信作成へ進む
          appendOperationLog({
            actor: getActor().name,
            role: getActor().role,
            action: "nav.compose",
            detail: `検索結果から返信作成へ: inquiry(${inq.id})`,
          });
          navigate(`#/compose/${inq.id}`);
        },
      }, "返信作成へ");

      return el("tr", {}, [
        el("td", {}, String(idx + 1)),
        el("td", {}, inq.receivedAt.slice(0, 16).replace("T", " ")),
        el("td", {}, el("div", { style: "font-weight:800;" }, inq.subject), el("div", { class: "muted" }, clampText(inq.body, 80))),
        el("td", {}, stateBadge),
        el("td", {}, goBtn),
      ]);
    });

    const table = el(
      "table",
      {},
      el("thead", {}, el("tr", {}, [el("th", {}, "No."), el("th", {}, "受信日時"), el("th", {}, "件名/本文"), el("th", {}, "状態"), el("th", {}, "操作")])),
      el("tbody", {}, rows.length ? rows : [el("tr", {}, el("td", { colspan: "5", class: "muted" }, "該当なし"))]),
    );

    resultRoot.replaceChildren(
      el("div", { class: "muted" }, `検索方法: ${mode === "fuzzy" ? "曖昧検索" : "キーワード検索"} / キーワード: 「${query}」 / 件数: ${list.length}`),
      el("div", { class: "hr" }),
      table,
    );
  }

  const searchBtn = el("button", {
    class: "btn",
    type: "button",
    onclick: () => {
      const q = keywordInput.value;
      if (!q.trim()) {
        // テスト仕様：検索条件未入力は実行しない/エラー表示
        error.textContent = "キーワードを入力してください（未入力では検索できません）。";
        error.style.display = "";
        toast("検索条件未入力のため検索を中止しました");
        return;
      }
      error.style.display = "none";
      const mode = currentMode();
      appendOperationLog({
        actor: getActor().name,
        role: getActor().role,
        action: "search",
        detail: `mode=${mode} keyword=${q}`,
      });
      const list = searchInquiries(s.inquiries, q, mode);
      renderResults(list, q, mode);
    },
  }, "検索");

  const quickStart = el("button", {
    class: "btn btn--ghost",
    type: "button",
    onclick: () => {
      // 体験用：先頭問い合わせでケース作成 → 返信作成へ
      const first = s.inquiries[0];
      assert(first, "問い合わせデータがありません");
      ensureCaseForInquiry(first.id);
      navigate(`#/compose/${first.id}`);
    },
  }, "最初の問い合わせで開始");

  const root = el("div", {}, [
    card(
      "検索画面",
      el("div", { class: "hint" }, "過去の問い合わせを検索し、類似事例を参考に返信作成へ進みます。"),
      el("div", { class: "row" }, [
        el("label", { class: "field", style: "min-width: 420px;" }, el("span", { class: "field__label" }, "キーワード"), keywordInput),
        el("div", { class: "field" }, el("span", { class: "field__label" }, "検索方法"), el("div", { class: "row" }, [
          el("label", { class: "badge" }, modeKeyword, " キーワード検索"),
          el("label", { class: "badge" }, modeFuzzy, " 曖昧検索"),
        ])),
        el("div", { class: "btn-row" }, [searchBtn, quickStart]),
      ]),
      error,
      resultRoot,
    ),
  ]);

  return root;
}


