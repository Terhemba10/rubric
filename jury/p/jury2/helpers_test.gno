package jury

import (
	"crypto/sha256"
	"encoding/hex"
	"testing"

	"chain/runtime"

	"gno.land/p/nt/testutils/v0"
	"gno.land/p/nt/urequire/v0"
)

// testConfig: short phases and small amounts so the math is easy to check.
// Penalty = 500 * 20% = 100.
func testConfig() Config {
	return Config{
		InitialJurors:     3,
		MaxRounds:         3,
		CommitBlocks:      10,
		RevealBlocks:      10,
		AppealBlocks:      10,
		DrawBlocks:        10,
		MinStake:          1_000,
		LockAmount:        500,
		PenaltyBps:        2_000,
		AppealFeePerJuror: 10,
		MaxOptions:        5,
		MaxJurors:         50,
	}
}

// ledger mirrors the coins a realm would hold, to check Court.Holdings().
type ledger struct{ bal int64 }

func (l *ledger) in(n int64)  { l.bal += n }
func (l *ledger) out(n int64) { l.bal -= n }

func checkSolvent(t *testing.T, c *Court, l *ledger) {
	t.Helper()
	urequire.Equal(t, l.bal, c.Holdings(), "holdings must equal coins held")
	var sum, locked int64
	c.jurors.Iterate("", "", func(_ string, v any) bool {
		j := v.(*juror)
		if j.locked < 0 || j.locked > j.stake {
			t.Fatalf("bad lock: stake %d locked %d", j.stake, j.locked)
		}
		sum += j.stake
		locked += j.locked
		return false
	})
	urequire.Equal(t, c.TotalStake(), sum, "sum of stakes")
	if c.escrow < 0 || c.treasury < 0 {
		t.Fatalf("negative escrow %d or treasury %d", c.escrow, c.treasury)
	}
}

func addr(name string) address { return testutils.TestAddress(name) }

func entropyOf(name string) string {
	s := sha256.Sum256([]byte("secret-" + name))
	return hex.EncodeToString(s[:])
}

func saltOf(a address) string { return "salt-" + a.String()[:20] }

func names(prefix string, n int) []string {
	out := make([]string, n)
	for i := range out {
		out[i] = prefix + string(rune('a'+i))
	}
	return out
}

func newCourt(t *testing.T, cfg Config) *Court {
	t.Helper()
	c, err := NewCourt(cfg)
	urequire.NoError(t, err)
	return c
}

func joinAll(t *testing.T, c *Court, l *ledger, ns []string, stake int64) {
	t.Helper()
	for _, n := range ns {
		urequire.NoError(t, c.Join(addr(n), stake, entropyOf(n)))
		l.in(stake)
	}
}

func skip(n int64) { testing.SkipHeights(n) }

// skipPast moves the chain to height h+1.
func skipPast(h int64) {
	if d := h + 1 - runtime.ChainHeight(); d > 0 {
		testing.SkipHeights(d)
	}
}

func seats(t *testing.T, c *Court, id uint64, ri int) []SeatInfo {
	t.Helper()
	r, ok := c.Round(id, ri)
	urequire.True(t, ok, "round exists")
	return r.Seats
}

// playRound drives the current round of case id. plan[i] is for seat i:
// v > 0 commits and reveals v; v < 0 commits -v but never reveals;
// 0 never commits. It leaves the round ready to be tallied.
func playRound(t *testing.T, c *Court, id uint64, plan []int) {
	t.Helper()
	info, _ := c.Case(id)
	ri := info.Rounds - 1
	ss := seats(t, c, id, ri)
	urequire.Equal(t, len(plan), len(ss), "plan size")
	for i, s := range ss {
		v := plan[i]
		if v < 0 {
			v = -v
		}
		if v != 0 {
			urequire.NoError(t, c.Commit(id, s.Juror, CommitHash(v, saltOf(s.Juror), s.Juror)))
		}
	}
	r, _ := c.Round(id, ri)
	if info2, _ := c.Case(id); info2.Phase != PhaseReveal {
		skipPast(r.CommitEnd)
	}
	for i, s := range ss {
		if plan[i] > 0 {
			urequire.NoError(t, c.Reveal(id, s.Juror, plan[i], saltOf(s.Juror)))
		}
	}
	if info3, _ := c.Case(id); !info3.NeedsAdvance {
		skipPast(r.RevealEnd)
	}
}

// openAndDraw creates a case and draws its first round in a later block.
func openAndDraw(t *testing.T, c *Court, l *ledger, options int, reward int64) uint64 {
	t.Helper()
	id, err := c.NewCase(options, reward)
	urequire.NoError(t, err)
	l.in(reward)
	skip(1)
	urequire.NoError(t, c.Draw(id))
	return id
}
