"use client";

import { getProjectsOf } from "../chain/reads";
import { IS_V2 } from "../config";
import { useQuery } from "./useQuery";

// Any valid address works: the probe only asks whether the realm has the function.
const PROBE = "g1sndpl8jj05c33lpm82p63vm3hfkvyu38565l6p";

/**
 * Which newer features the realm has. Projects, the quiz and rankings arrived together, so one read tells.
 * undefined while it is being read; false on v1 and on a realm without them, so the site hides what the realm cannot do.
 */
export function useRealmFeatures(): { domainTracks: boolean | undefined } {
  const probe = useQuery("features", async () => (IS_V2 ? getProjectsOf(PROBE).then(() => true, () => false) : false), 60_000);
  return { domainTracks: probe.data };
}
