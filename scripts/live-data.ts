// Reads the live Rubric realm (read only) and writes docs/demo/live-data-public.json (short addresses, committed) and docs/demo/live-data.json (full addresses, git-ignored): the numbers the README and the demo
// video may use. It reuses the web app's own chain readers (web/lib/chain/reads.ts), so the decoding is the same.
//
// run from the web folder:  cd web && npx tsx ../scripts/live-data.ts
// Uses the Adena RPC first (the official one is flaky). No keys, nothing is sent to the chain.
process.env.RPC_URLS ??= "https://onyx.rpc.onbloc.xyz,https://rpc.onyx.testnets.gno.land:443";

const TESTERS = ["John", "Dracarys", "Erling", "Bronxx", "Diana", "Frank"];
const WALLETS = [
  { label: "owner wallet 1", prefix: "g17zes", suffix: "w202" },
  { label: "owner wallet 2", prefix: "g1flg0", suffix: "864d" },
];
const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-3)}`;
const gnot = (u: number) => u / 1_000_000;
const VOTE_ABSTAIN = 255;

async function main() {
  const R = await import("../web/lib/chain/reads");
  const { writeFileSync } = await import("node:fs");
  const [height, config, caseCount, raterCount, raters] = await Promise.all([
    R.getHeight(),
    R.getConfig(),
    R.getCaseCount(),
    R.getRaterCount(),
    R.getAllRaters(),
  ]);
  const byAddr = new Map(raters.map((r) => [r.address, r]));
  const who = (a: string) => {
    const r = byAddr.get(a);
    return { address: a, short: short(a), name: r?.name ?? "", ai: r?.ai ?? false };
  };

  const cases: Record<string, unknown>[] = [];
  const earned = new Map<string, number>(); // ugnot, summed from every seat's delta
  const seatsOf = new Map<string, number>();
  for (let id = 1; id <= caseCount; id++) {
    const t = await R.getTask(id);
    if (!t) continue;
    const rounds = [];
    for (let i = 0; ; i++) {
      const rd = await R.getRound(id, i);
      if (!rd) break;
      rounds.push(rd);
      if (i > 12) break;
    }
    const seats = rounds.flatMap((rd) =>
      rd.seats.map((s) => ({
        round: rd.index,
        ...who(s.juror),
        sealed: s.committed,
        revealed: s.revealed,
        vote: s.vote === VOTE_ABSTAIN ? "abstained" : s.vote === 0 ? null : t.kind === "ab" ? (s.vote === 1 ? "A" : "B") : s.vote,
        result: s.result,
        deltaGnot: gnot(s.delta),
      })),
    );
    for (const rd of rounds) for (const s of rd.seats) {
      earned.set(s.juror, (earned.get(s.juror) ?? 0) + s.delta);
      seatsOf.set(s.juror, (seatsOf.get(s.juror) ?? 0) + 1);
    }
    const ruling = t.case.ruling === 0 ? null : t.kind === "ab" ? (t.case.ruling === 1 ? "A" : "B") : t.case.ruling;
    cases.push({
      id,
      phase: t.case.phase,
      kind: t.kind,
      format: t.format,
      domain: t.category,
      title: t.question,
      answerA: t.answerA.slice(0, 120),
      answerB: t.answerB.slice(0, 120),
      expertsOnly: t.expertsOnly,
      requester: t.requester ? short(t.requester) : "owner",
      rewardGnot: gnot(t.case.reward),
      minutesPerJuror: t.minutes,
      ruling,
      rounds: rounds.length,
      tally: rounds.map((rd) => rd.tally),
      jurorSeats: seats.length,
      seats,
      aiSeats: seats.filter((s) => s.ai).length,
      aiReasoning: t.reasoning ? { by: t.reasonBy, text: t.reasoning.slice(0, 300) } : null,
    });
  }

  const raterRows = raters.map((r) => ({
    name: r.name,
    address: r.address,
    short: short(r.address),
    ai: r.ai,
    model: r.model || null,
    stakeGnot: gnot(r.juror.stake),
    lockedGnot: gnot(r.juror.locked),
    agreementPercent: r.agreement < 0 ? null : r.agreement,
    countedStats: r.juror.stats,
    seatsSeen: seatsOf.get(r.address) ?? 0,
    netEarningsGnot: gnot(earned.get(r.address) ?? 0),
    areas: r.areas,
    level: r.level,
  }));
  const settled = cases.filter((c) => c.phase === "final");
  const ofWallet = (w: (typeof WALLETS)[number]) => raterRows.find((r) => r.address.startsWith(w.prefix) && r.address.endsWith(w.suffix)) ?? null;
  const testers = TESTERS.map((n) => ({ asked: n, rater: raterRows.find((r) => r.name.toLowerCase() === n.toLowerCase()) ?? null }));
  const gemini = raterRows.filter((r) => r.ai);

  // ---- claim checks, computed from the data above ----
  const inRange = (lo: number, hi: number) => cases.filter((c) => (c.id as number) >= lo && (c.id as number) <= hi);
  const seatsIn = (cs: typeof cases) => cs.flatMap((c) => c.seats as { sealed: boolean; revealed: boolean; ai: boolean; result: string; vote: unknown }[]);
  const s913 = seatsIn(inRange(9, 13));
  const aiSeats = cases.flatMap((c) => (c.seats as { ai: boolean; result: string; vote: unknown; round: number }[]).filter((s) => s.ai).map((s) => ({ case: c.id, ...s })));
  const claims = {
    a_11_and_12_humans_only: {
      aiSeatsOn11: cases.find((c) => c.id === 11)?.aiSeats ?? null,
      aiSeatsOn12: cases.find((c) => c.id === 12)?.aiSeats ?? null,
    },
    b_seats_sealed_and_revealed_in_9_to_13: {
      seats: s913.length,
      sealedAndRevealed: s913.filter((s) => s.sealed && s.revealed).length,
      settledCases: inRange(9, 13).filter((c) => c.phase === "final").length,
    },
    c_ai_agreed_with_jury_on_every_case_it_sat_on: {
      aiSeatsTotal: aiSeats.length,
      byResult: aiSeats.reduce<Record<string, number>>((m, s) => ((m[s.result] = (m[s.result] ?? 0) + 1), m), {}),
      seats: aiSeats.map((s) => ({ case: s.case, round: s.round, vote: s.vote, result: s.result })),
    },
  };

  const sealedOk = (c: Record<string, unknown>) => (c.seats as { sealed: boolean; revealed: boolean }[]).filter((x) => x.sealed && x.revealed).length;
  const sets = settled;
  const extra = {
    settledCasesSeats: { seats: sets.reduce((n, c) => n + (c.jurorSeats as number), 0), sealedAndRevealed: sets.reduce((n, c) => n + sealedOk(c), 0), missed: sets.reduce((n, c) => n + (c.seats as { result: string }[]).filter((x) => x.result === "missed").length, 0) },
    settledCasesWithNoAiSeat: sets.filter((c) => c.aiSeats === 0).map((c) => c.id),
    casesWhereAiWasTheOnlyRevealedVote: sets.filter((c) => sealedOk(c) === 1 && (c.seats as { ai: boolean; revealed: boolean }[]).some((x) => x.ai && x.revealed)).map((c) => c.id),
    casesWhereAiVotedWithTwoOrMoreHumanReveals: sets.filter((c) => (c.seats as { ai: boolean; revealed: boolean }[]).some((x) => x.ai) && (c.seats as { ai: boolean; revealed: boolean }[]).filter((x) => !x.ai && x.revealed).length >= 2).map((c) => c.id),
    openCases: cases.filter((c) => c.phase !== "final").map((c) => ({ id: c.id, domain: c.domain, phase: c.phase })),
  };
  const out = {
    readAtUtc: new Date().toISOString(),
    chain: "onyx-1 (testnet)",
    realm: "gno.land/r/nym-rubric001/rubric/v2",
    blockHeight: height,
    totals: {
      raters: raterCount,
      humanRaters: raterRows.filter((r) => !r.ai).length,
      aiRaters: gemini.length,
      totalStakedGnot: raterRows.reduce((s, r) => s + r.stakeGnot, 0),
      casesTotal: caseCount,
      casesSettled: settled.length,
      jurorSeatsAll: cases.reduce((s, c) => s + (c.jurorSeats as number), 0),
    },
    jury: { initialJurors: config.initialJurors, minStakeGnot: gnot(config.minStake), lockGnot: gnot(config.lockAmount), activationBlocks: config.activationBlocks },
    raters: raterRows,
    cases,
    testers,
    ownerWallets: WALLETS.map((w) => ({ label: w.label, rater: ofWallet(w) })),
    geminiJudge: gemini,
    claimChecks: { ...claims, ...extra },
  };
  const full = JSON.stringify(out, null, 2) + "\n";
  writeFileSync(new URL("../docs/demo/live-data.json", import.meta.url), full);
  // The public copy shortens every address (first 6 + last 3) except the AI judge's, which is the product's own service account, not a person.
  const keep = new Set(gemini.map((g) => g.address));
  const pub = full.replace(/g1[a-z0-9]{38}/g, (a) => (keep.has(a) ? a : short(a)));
  writeFileSync(new URL("../docs/demo/live-data-public.json", import.meta.url), pub);
  console.log("wrote docs/demo/live-data.json", { cases: cases.length, settled: settled.length, raters: raterRows.length, height });
}
main().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
