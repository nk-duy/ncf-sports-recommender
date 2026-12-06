const STORAGE_KEY = 'kady_pending_checkout';

function newCheckoutKey(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();

  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export async function resumeCheckoutAttempt(body: string): Promise<string> {
  if (!crypto.subtle) return newCheckoutKey();
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(body));
  const fingerprint = Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, '0')).join('');
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? 'null');
    if (saved?.fingerprint === fingerprint && typeof saved.key === 'string') return saved.key;
    const key = newCheckoutKey();
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ fingerprint, key }));
    return key;
  } catch {
    return newCheckoutKey();
  }
}

export function finishCheckoutAttempt(key: string): void {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? 'null');
    if (saved?.key === key) sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Trình duyệt có thể chặn sessionStorage.
  }
}
