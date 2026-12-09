// Images stay off chain; the realm keeps each one's https address and sha256.
// These helpers work in the browser and on the server (Web Crypto exists in both).
export const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

export async function sha256Hex(data: ArrayBuffer | Uint8Array): Promise<string> {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  const digest = await crypto.subtle.digest("SHA-256", bytes as BufferSource);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

export const isHttps = (url: string) => {
  try {
    return new URL(url).protocol === "https:";
  } catch {
    return false;
  }
};

export type ImageFetch =
  | { ok: true; bytes: Uint8Array; mime: string; sha: string }
  | { ok: false; reason: "not-https" | "blocked" | "http" | "too-large" | "type"; detail: string; status?: number };

/** The mime type without parameters, lowercased. */
const mimeOf = (response: Response) => (response.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();

/**
 * Fetches an image and hashes it. `blocked` means the request itself failed
 * (in a browser usually CORS); the other reasons say what was wrong with the file.
 * Reads at most MAX_IMAGE_BYTES. With anyType the file type is not checked (a hash check needs only the bytes).
 */
export async function fetchImage(url: string, request: typeof fetch = fetch, anyType = false): Promise<ImageFetch> {
  if (!isHttps(url)) return { ok: false, reason: "not-https", detail: "Only https images are used." };
  let response: Response;
  try {
    response = await request(url, { redirect: "follow", referrerPolicy: "no-referrer", credentials: "omit" });
  } catch (err) {
    return { ok: false, reason: "blocked", detail: err instanceof Error ? err.message : String(err) };
  }
  if (!response.ok) return { ok: false, reason: "http", detail: `The image host answered ${response.status}.`, status: response.status };
  const mime = mimeOf(response);
  if (!anyType && !(IMAGE_TYPES as readonly string[]).includes(mime)) {
    return { ok: false, reason: "type", detail: `The file is ${mime || "of unknown type"}; use jpeg, png or webp.` };
  }
  const declared = Number(response.headers.get("content-length") ?? 0);
  if (declared > MAX_IMAGE_BYTES) return { ok: false, reason: "too-large", detail: "The image is larger than 4 MB." };
  const bytes = await readLimited(response, MAX_IMAGE_BYTES);
  if (!bytes) return { ok: false, reason: "too-large", detail: "The image is larger than 4 MB." };
  return { ok: true, bytes, mime, sha: await sha256Hex(bytes) };
}

async function readLimited(response: Response, max: number): Promise<Uint8Array | null> {
  if (!response.body) {
    const all = new Uint8Array(await response.arrayBuffer());
    return all.length > max ? null : all;
  }
  const reader = response.body.getReader();
  const parts: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > max) {
      await reader.cancel();
      return null;
    }
    parts.push(value);
  }
  const out = new Uint8Array(total);
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}

export type Verification =
  | { state: "verified" }
  | { state: "mismatch"; actual: string }
  | { state: "unchecked"; detail: string };

/** Fetches the image and compares its hash with the one on chain. */
export async function verifyImage(url: string, expectedSha: string, request: typeof fetch = fetch): Promise<Verification> {
  const got = await fetchImage(url, request, true);
  if (!got.ok) return { state: "unchecked", detail: got.detail };
  return got.sha === expectedSha.toLowerCase() ? { state: "verified" } : { state: "mismatch", actual: got.sha };
}
