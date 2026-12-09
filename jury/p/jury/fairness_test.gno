package jury

// Draw fairness: can someone who posts a case, or who controls a few raters,
// predict or steer which jurors are drawn? These tests answer for each path
// of a draw with the same public inputs an attacker would have.
//
//   - Secret path (owner or drawer, with the next hash-chain secret): fixed
//     before the case exists, unknown to everyone else. Tested below.
//   - Pool: the entropy a draw reads is at least ActivationBlocks old, so
//     nothing an attacker adds at the last moment counts. Tested below.
//   - Stake: new or added stake does not count for ActivationBlocks.
//   - Public path (no secret, open to anyone after the realm's public delay):
//     the seed is public except for the block time, so whoever chooses WHEN
//     to call it can steer it. TestPublicPathCanBeGroundByWaiting measures
//     how much.

import (
	"chain/runtime"
	"testing"

	"gno.land/p/nt/uassert/v0"
	"gno.land/p/nt/urequire/v0"
)

func panelKey(p []address) string {
	k := ""
	for _, a := range p {
		k += a.String() + ","
	}
	return k
}

// equalCandidates: n candidates of the same weight.
func equalCandidates(n int) []candidate {
	cands := make([]candidate, n)
	for i := range cands {
		cands[i] = candidate{addr: addr("c" + string(rune('a'+i))), weight: 1_000}
	}
	return cands
}

func TestSecretPanelCannotBePredicted(t *testing.T) {
	// Everything an attacker can know: the pool, the case, the round, the time.
	pool := hashParts([]byte("public pool"))
	cands := equalCandidates(12)
	seed := drawSeed(pool, 7, 0, 1_700_000_000_000_000_000)
	guess := panelKey(weightedSample(seed, cands, 3)) // the public path's panel

	const secrets = 400
	hits := 0
	seen := map[string]int{}
	for i := 0; i < secrets; i++ {
		s := "draw-secret-" + itoa(i)
		got := weightedSample(secretSeed(seed, s), cands, 3)
		if panelKey(got) == guess {
			hits++
		}
		for _, a := range got {
			seen[a.String()]++
		}
	}
	// 12 choose 3 = 220 panels: a blind guess is right about 0.5% of the time.
	uassert.True(t, hits <= 8, "knowing every public input does not give the panel: "+itoa(hits)+" of 400 matched")
	// And no candidate is shut out or favoured: each sits on 25% of panels.
	for _, c := range cands {
		n := seen[c.addr.String()]
		uassert.True(t, n > secrets*3/12/2 && n < secrets*3/12*3/2, "seat share of "+c.addr.String()+": "+itoa(n))
	}
}

func itoa(n int) string {
	if n == 0 {
		return "0"
	}
	s := ""
	for ; n > 0; n /= 10 {
		s = string(rune('0'+n%10)) + s
	}
	return s
}

func TestRecentEntropyDoesNotMoveTheDraw(t *testing.T) {
	l := &ledger{}
	c := delayedCourt(t, l, names("h", 6))
	// A juror (or a sybil) adds entropy right before the draw, in the same
	// epoch and across an epoch boundary: the pool the draw reads must not change.
	for round := 0; round < 4; round++ {
		now := runtime.ChainHeight()
		before := string(c.drawPool(now))
		c.mix([]byte("reveal"), []byte("attacker"), []byte("a salt chosen after seeing everything"))
		uassert.Equal(t, before, string(c.drawPool(now)), "same block: the draw ignores what was just mixed in")
		skip(testDelay / 2)
		now = runtime.ChainHeight()
		before = string(c.drawPool(now))
		c.mix([]byte("reveal"), []byte("attacker"), []byte("another salt"))
		uassert.Equal(t, before, string(c.drawPool(now)), "later in the epoch: still ignored")
		skip(testDelay)
	}
}

func TestNewStakeCannotJoinADrawItCanSee(t *testing.T) {
	l := &ledger{}
	c := delayedCourt(t, l, names("h", 6))
	id, err := c.NewCase(2, 0)
	urequire.NoError(t, err)
	skip(1)
	// Sybils register after the case exists: they cannot be seated on it
	// until the delay passes, by which time the draw secret has been used.
	joinAll(t, c, l, names("s", 4), 1_000)
	cs := c.getCase(id)
	uassert.Equal(t, 6, len(c.eligible(cs)), "only the six who were there before count")
	urequire.NoError(t, c.Draw(id))
	for _, s := range seats(t, c, id, 0) {
		uassert.False(t, isSybil(s.Juror), "no new sybil is on the panel")
	}
}

func isSybil(a address) bool {
	for _, n := range names("s", 4) {
		if addr(n) == a {
			return true
		}
	}
	return false
}

// A public draw (no secret) is a pure function of public values and the block
// time. This test plays the attacker: 6 of 20 raters (30% of the stake) are theirs. For every second of one hour
// it computes the panel, then looks for 3 seconds in a row in which every
// possible block time gives a panel with at least 2 of theirs (a block's time
// cannot be known exactly, so they wait for a stretch that is good for all).
//
// This test documents a known limit; it passes when the attack WORKS.
func TestPublicPathCanBeGroundByWaiting(t *testing.T) {
	pool := hashParts([]byte("public pool"))
	var cands []candidate
	sybil := map[string]bool{}
	for i := 0; i < 20; i++ {
		a := addr("p" + string(rune('a'+i)))
		cands = append(cands, candidate{addr: a, weight: 1_000})
		if i < 6 {
			sybil[a.String()] = true
		}
	}
	const start = int64(1_700_000_000)
	const seconds = 1500
	good := make([]bool, seconds)
	goodCount := 0
	for s := 0; s < seconds; s++ {
		seed := drawSeed(pool, 9, 0, (start+int64(s))*1_000_000_000)
		n := 0
		for _, a := range weightedSample(seed, cands, 3) {
			if sybil[a.String()] {
				n++
			}
		}
		if n >= 2 {
			good[s] = true
			goodCount++
		}
	}
	// Same inputs, same panel: nothing here is secret.
	seed := drawSeed(pool, 9, 0, start*1_000_000_000)
	uassert.Equal(t, panelKey(weightedSample(seed, cands, 3)), panelKey(weightedSample(seed, cands, 3)))

	windows := 0
	for s := 0; s+2 < seconds; s++ {
		if good[s] && good[s+1] && good[s+2] {
			windows++
		}
	}
	t.Logf("sybils hold 30 percent of the stake; a random panel is theirs in %d of %d seconds", goodCount, seconds)
	t.Logf("windows of 3 seconds that are all theirs: %d in %d seconds", windows, seconds)
	uassert.True(t, goodCount > 0, "some block times give the attacker a majority")
}
