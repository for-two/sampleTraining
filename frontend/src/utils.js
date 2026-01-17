export function nowIso() {
  return new Date().toISOString();
}

export function formatJst(iso) {
  const d = new Date(iso);
  // YYYY-MM-DD HH:mm（ローカル表示）
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function uid(prefix = "id") {
  return `${prefix}_${Math.random().toString(16).slice(2)}_${Date.now().toString(16)}`;
}

/**
 * 個人情報マスキング（簡易）
 * 確認事項：正式なマスキングルール（対象/保持期間/表示制御）は要仕様確定。
 *
 * - email: xxxx@yyyy → ***@yyyy（ドメインは残す）
 * - phone: 090-1234-5678 / 0312345678 → ***-****-****
 */
export function maskPII(text) {
  if (!text) return text;
  let t = text;
  t = t.replace(/([A-Za-z0-9._%+-]{1,})@([A-Za-z0-9.-]+\.[A-Za-z]{2,})/g, "***@$2");
  t = t.replace(/(\+?81[- ]?)?0\d{1,4}[- ]?\d{1,4}[- ]?\d{3,4}/g, "***-****-****");
  return t;
}

export function clampText(s, max = 120) {
  if (!s) return "";
  if (s.length <= max) return s;
  return `${s.slice(0, max)}…`;
}

export function assert(condition, message) {
  if (!condition) throw new Error(message);
}


