"use client";

import { getRater } from "@/lib/chain/reads";
import { useQuery } from "@/lib/client/useQuery";
import { LEVEL_LABEL } from "@/lib/domains";
import { displayName, shortAddress } from "@/lib/format";
import { useWallet } from "./wallet";

/** Which Adena account the page is acting as. On a case, warns when that account is not one of the seated jurors. */
export function WalletBar({ seated }: { seated?: string[] }) {
  const { address } = useWallet();
  const rater = useQuery(`bar:${address}`, async () => (address ? getRater(address) : null), 30_000);
  if (!address) return null;
  const r = rater.data;
  const name = r ? displayName(r) : "not registered";
  const level = r?.level && r.level !== "rater" ? LEVEL_LABEL[r.level] : "";
  const wrong = seated !== undefined && seated.length > 0 && !seated.includes(address);
  return (
    <div className={wrong ? "alert warning" : "note"} style={{ maxWidth: "none" }} role={wrong ? "alert" : "status"}>
      <span className="small">
        You are using: <span className="strong">{name}</span> <span className="mono">{shortAddress(address)}</span>
        {level ? ` · ${level}` : ""}
      </span>
      {wrong && (
        <span className="small"> This account is not seated on this case. If you were drawn, switch to the account you were drawn with in Adena.</span>
      )}
    </div>
  );
}
