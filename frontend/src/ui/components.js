import { formatJst } from "../utils.js";

export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k === "class") node.className = v;
    else if (k === "text") node.textContent = v;
    else if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2).toLowerCase(), v);
    else if (v === false || v === null || v === undefined) continue;
    else node.setAttribute(k, String(v));
  }
  for (const c of children.flat()) {
    if (c === null || c === undefined) continue;
    if (typeof c === "string") node.appendChild(document.createTextNode(c));
    else node.appendChild(c);
  }
  return node;
}

export function card(title, ...children) {
  return el(
    "section",
    { class: "card" },
    el("div", { class: "row", style: "justify-content: space-between; align-items: center;" }, [
      el("div", { style: "font-weight: 800; letter-spacing: 0.02em;" }, title),
    ]),
    el("div", { class: "hr" }),
    ...children,
  );
}

export function badge(text, kind) {
  const cls =
    kind === "ok" ? "badge badge--ok" : kind === "warn" ? "badge badge--warn" : kind === "danger" ? "badge badge--danger" : "badge";
  return el("span", { class: cls, text });
}

export function toast(message) {
  const root = document.getElementById("toastRoot");
  if (!root) return;
  const t = el("div", { class: "toast" }, `${formatJst(new Date().toISOString())}  ${message}`);
  root.appendChild(t);
  setTimeout(() => {
    t.remove();
  }, 3200);
}

export function confirmDialog(message) {
  return window.confirm(message);
}


