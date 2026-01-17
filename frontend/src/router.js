/**
 * 超軽量ルーター（ハッシュベース）
 * 画面遷移がURLで追えるようにするため、`#/path/:param` を採用。
 */
export function parseHash() {
  const h = window.location.hash || "#/search";
  const path = h.replace(/^#/, "");
  const [pathname] = path.split("?");
  const clean = pathname.startsWith("/") ? pathname : `/${pathname}`;
  return clean;
}

export function navigate(hashPath) {
  if (!hashPath.startsWith("#/")) window.location.hash = `#${hashPath}`;
  else window.location.hash = hashPath;
}

export function matchRoute(path, pattern) {
  const pParts = path.split("/").filter(Boolean);
  const rParts = pattern.split("/").filter(Boolean);
  if (pParts.length !== rParts.length) return null;
  const params = {};
  for (let i = 0; i < rParts.length; i++) {
    const r = rParts[i];
    const p = pParts[i];
    if (r.startsWith(":")) params[r.slice(1)] = decodeURIComponent(p);
    else if (r !== p) return null;
  }
  return params;
}


