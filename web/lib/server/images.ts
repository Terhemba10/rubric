// Images for the AI judge. They live off chain, so before the judge looks at one it checks
// the file against the sha256 the realm holds. An image that fails any check is not shown to
// the model and the judge abstains: it never votes on something raters might not be seeing.
import { lookup } from "node:dns/promises";
import { fetchImage, isHttps } from "../image";
import type { TaskInfo } from "../chain/types";
import type { Image } from "./verdict";

/** The image cannot be judged (changed, too big, wrong type, gone): the judge abstains. */
export class ImageRefused extends Error {}

const PRIVATE_V4 = [/^0\./, /^10\./, /^127\./, /^169\.254\./, /^172\.(1[6-9]|2\d|3[01])\./, /^192\.168\./, /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./];

/** Hosts a server must not be sent to: itself, its network, or a bare address. */
export function blockedHost(host: string): boolean {
  const h = host.toLowerCase();
  if (h === "localhost" || h.endsWith(".localhost") || h.endsWith(".local") || h.endsWith(".internal")) return true;
  if (h.startsWith("[") || h.includes(":")) return true; // IPv6 literals
  if (/^\d+\.\d+\.\d+\.\d+$/.test(h)) return true; // no bare IPv4 either: real hosts have names
  return PRIVATE_V4.some((re) => re.test(h));
}

/** True for an address a server must not reach: loopback, private, link-local, unspecified, or IPv6 of those kinds. */
export function privateAddress(ip: string): boolean {
  const v = ip.toLowerCase();
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(v);
  if (mapped) return privateAddress(mapped[1]);
  if (v.includes(":")) return v === "::" || v === "::1" || /^f[cd]/.test(v) || /^fe[89ab]/.test(v);
  return PRIVATE_V4.some((re) => re.test(v));
}

/** Every address a host name points to; the guard refuses a name that points at a private one (127.0.0.1.nip.io). */
export type Resolver = (host: string) => Promise<string[]>;
export const dnsResolver: Resolver = async (host) => (await lookup(host, { all: true })).map((a) => a.address);

/**
 * A fetch that follows at most 3 redirects, checking every host on the way, and, given a resolver, the
 * addresses the host name points to. (A name could still change its answer between this check and the
 * connection; the image must also match its on-chain hash, and nothing from the response is returned to a user.)
 */
export function guarded(request: typeof fetch = fetch, resolve?: Resolver): typeof fetch {
  return async (input, init) => {
    let url = String(input);
    for (let hops = 0; hops <= 3; hops++) {
      const parsed = new URL(url);
      if (parsed.protocol !== "https:" || blockedHost(parsed.hostname)) throw new ImageRefused(`the image address is not allowed (${parsed.hostname})`);
      if (resolve) {
        const addresses = await resolve(parsed.hostname);
        if (addresses.length === 0 || addresses.some(privateAddress)) throw new ImageRefused(`the image address points into a private network (${parsed.hostname})`);
      }
      const response = await request(url, { ...init, redirect: "manual", signal: init?.signal ?? AbortSignal.timeout(15_000) });
      const next = response.headers.get("location");
      if (response.status >= 300 && response.status < 400 && next) {
        url = new URL(next, url).toString();
        continue;
      }
      return response;
    }
    throw new ImageRefused("the image address redirects too often");
  };
}

async function load(url: string, sha: string, request: typeof fetch): Promise<Image> {
  if (!isHttps(url)) throw new ImageRefused("the image address is not https");
  // The real fetch resolves names first; a test passing its own fetch has no network to resolve with.
  const got = await fetchImage(url, guarded(request, request === fetch ? dnsResolver : undefined));
  if (!got.ok) {
    // A missing or forbidden file stays missing; a failing host or network may recover.
    const permanent = got.reason === "too-large" || got.reason === "type" || got.reason === "not-https" || (got.reason === "http" && got.status !== undefined && got.status >= 400 && got.status < 500 && got.status !== 429);
    if (permanent) throw new ImageRefused(got.detail);
    throw new Error(`could not fetch the image: ${got.detail}`);
  }
  if (got.sha !== sha.toLowerCase()) throw new ImageRefused("the image does not match its on-chain sha256");
  return { mime: got.mime, data: Buffer.from(got.bytes).toString("base64") };
}

/** The task's images, each checked against its hash. Empty for tasks without images. */
export async function loadImages(task: TaskInfo, request: typeof fetch = fetch): Promise<Image[]> {
  if (task.format !== "image") return [];
  const refs: [string, string][] = [[task.imageAURL, task.imageASha]];
  if (task.imageBURL) refs.push([task.imageBURL, task.imageBSha]);
  return Promise.all(refs.map(([url, sha]) => load(url, sha, request)));
}
