// A public, read-only count: how many real outside testers have registered. No addresses are returned.
import { getAllRaters, getDrawers, getModerators, getOwner } from "@/lib/chain/reads";
import { isChainUnavailable } from "@/lib/chain/rpc";
import { REALM_PATH } from "@/lib/config";
import { countTesters } from "@/lib/testers";

export const runtime = "nodejs";
export const revalidate = 60;

export async function GET() {
  try {
    const [raters, owner, drawers, moderators] = await Promise.all([getAllRaters(), getOwner(), getDrawers().catch(() => []), getModerators().catch(() => [])]);
    const excluded = [owner, ...drawers.map((d) => d.address), ...moderators];
    return Response.json(
      { testers: countTesters(raters, excluded), registered: raters.length, realm: REALM_PATH, at: new Date().toISOString() },
      { headers: { "cache-control": "public, s-maxage=60, stale-while-revalidate=300" } },
    );
  } catch (err) {
    return Response.json({ error: isChainUnavailable(err) ? "The chain cannot be read right now." : "Not available." }, { status: 503, headers: { "cache-control": "no-store" } });
  }
}
