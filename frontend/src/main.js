import { parseHash, matchRoute, navigate } from "./router.js";
import { getState, resetAll, subscribe } from "./store.js";
import { createSeedState } from "./seed.js";
import { toast, confirmDialog } from "./ui/components.js";

import { renderSearchScreen } from "./screens/search.js";
import { renderComposeScreen } from "./screens/compose.js";
import { renderEditScreen } from "./screens/edit.js";
import { renderApproveScreen } from "./screens/approve.js";
import { renderHistoryScreen } from "./screens/history.js";
import { renderTemplatesScreen } from "./screens/templates.js";

const ACTOR_KEY = "support_app_actor_v1";

function ensureSeed() {
  const s = getState();
  if (!s.inquiries?.length) {
    resetAll(createSeedState());
  }
}

function loadActorPrefs() {
  try {
    return JSON.parse(localStorage.getItem(ACTOR_KEY) || "{}");
  } catch {
    return {};
  }
}

function saveActorPrefs(prefs) {
  localStorage.setItem(ACTOR_KEY, JSON.stringify(prefs));
}

function setupHeader() {
  const actorName = document.getElementById("actorName");
  const actorRole = document.getElementById("actorRole");
  const resetBtn = document.getElementById("resetDataBtn");

  const prefs = loadActorPrefs();
  if (actorName && prefs.name) actorName.value = prefs.name;
  if (actorRole && prefs.role) actorRole.value = prefs.role;

  actorName?.addEventListener("input", () => saveActorPrefs({ name: actorName.value, role: actorRole?.value || "support" }));
  actorRole?.addEventListener("change", () => saveActorPrefs({ name: actorName?.value || "", role: actorRole.value }));

  resetBtn?.addEventListener("click", () => {
    const ok = confirmDialog("localStorageの仮データを初期化しますか？（問い合わせ/履歴/テンプレがリセットされます）");
    if (!ok) return;
    resetAll(createSeedState());
    toast("データを初期化しました");
    navigate("#/search");
  });
}

const routes = [
  { pattern: "/search", render: () => renderSearchScreen() },
  { pattern: "/compose/:inquiryId", render: (p) => renderComposeScreen(p) },
  { pattern: "/edit/:caseId", render: (p) => renderEditScreen(p) },
  { pattern: "/approve/:caseId", render: (p) => renderApproveScreen(p) },
  { pattern: "/history", render: () => renderHistoryScreen() },
  { pattern: "/templates", render: () => renderTemplatesScreen() },
];

function renderApp() {
  ensureSeed();

  const root = document.getElementById("appRoot");
  if (!root) return;

  const path = parseHash();
  for (const r of routes) {
    const params = matchRoute(path, r.pattern);
    if (params) {
      const node = r.render(params);
      root.replaceChildren(node);
      return;
    }
  }
  navigate("#/search");
}

// 初期化
setupHeader();
ensureSeed();
renderApp();

window.addEventListener("hashchange", renderApp);
subscribe(() => renderApp());


