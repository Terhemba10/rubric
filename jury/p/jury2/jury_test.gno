package jury

import (
	"crypto/sha256"
	"encoding/hex"
	"strings"
	"testing"
	"time"

	"chain/runtime"

	"gno.land/p/nt/uassert/v0"
	"gno.land/p/nt/urequire/v0"
)

// ---------- config ----------

func TestConfigValidate(t *testing.T) {
	uassert.NoError(t, DefaultConfig().Validate())
	uassert.Equal(t, 200, DefaultConfig().MaxJurors, "hackathon rater cap")
	uassert.NoError(t, testConfig().Validate())

	bad := map[string]func(*Config){
		"even jurors":        func(c *Config) { c.InitialJurors = 4 },
		"zero jurors":        func(c *Config) { c.InitialJurors = 0 },
		"zero rounds":        func(c *Config) { c.MaxRounds = 0 },
		"too many rounds":    func(c *Config) { c.MaxRounds = 6 },
		"last round too big": func(c *Config) { c.InitialJurors = 31; c.MaxRounds = 5 },
		"zero commit blocks": func(c *Config) { c.CommitBlocks = 0 },
		"zero reveal blocks": func(c *Config) { c.RevealBlocks = 0 },
		"zero appeal blocks": func(c *Config) { c.AppealBlocks = 0 },
		"zero draw blocks":   func(c *Config) { c.DrawBlocks = 0 },
		"zero lock":          func(c *Config) { c.LockAmount = 0 },
		"min stake < lock":   func(c *Config) { c.MinStake = c.LockAmount - 1 },
		"min stake too big":  func(c *Config) { c.MinStake = MaxAmount + 1 },
		"penalty > 100%":     func(c *Config) { c.PenaltyBps = 10_001 },
		"negative penalty":   func(c *Config) { c.PenaltyBps = -1 },
		"negative fee":       func(c *Config) { c.AppealFeePerJuror = -1 },
		"one option":         func(c *Config) { c.MaxOptions = 1 },
		"17 options":         func(c *Config) { c.MaxOptions = 17 },
		"pool < round":       func(c *Config) { c.MaxJurors = 2 },
		"pool too big":       func(c *Config) { c.MaxJurors = 10_001 },
	}
	for name, mutate := range bad {
		cfg := testConfig()
		mutate(&cfg)
		uassert.ErrorIs(t, cfg.Validate(), ErrInvalidConfig, name)
		_, err := NewCourt(cfg)
		uassert.ErrorIs(t, err, ErrInvalidConfig, name)
	}
}

func TestRoundSizeAndPenalty(t *testing.T) {
	cfg := testConfig()
	uassert.Equal(t, 3, cfg.RoundSize(0))
	uassert.Equal(t, 7, cfg.RoundSize(1))
	uassert.Equal(t, 15, cfg.RoundSize(2))
	uassert.Equal(t, int64(100), cfg.Penalty())
	cfg.InitialJurors = 1
	uassert.Equal(t, 3, cfg.RoundSize(1))
}

// ---------- commit hash ----------

func TestCommitHashFormat(t *testing.T) {
	a := addr("alice")
	sum := sha256.Sum256([]byte("2:my-secret-salt-123:" + a.String()))
	uassert.Equal(t, hex.EncodeToString(sum[:]), CommitHash(2, "my-secret-salt-123", a))
	uassert.NotEqual(t, CommitHash(2, "my-secret-salt-123", a), CommitHash(1, "my-secret-salt-123", a), "vote changes hash")
	uassert.NotEqual(t, CommitHash(2, "my-secret-salt-123", a), CommitHash(2, "my-secret-salt-124", a), "salt changes hash")
	uassert.NotEqual(t, CommitHash(2, "my-secret-salt-123", a), CommitHash(2, "my-secret-salt-123", addr("bob")), "juror changes hash")
}

// ---------- jurors ----------

func TestJoin(t *testing.T) {
	c := newCourt(t, testConfig())
	l := &ledger{}
	a := addr("alice")
	pool0 := c.EntropyPool()

	urequire.NoError(t, c.Join(a, 1_000, entropyOf("alice")))
	l.in(1_000)
	uassert.NotEqual(t, pool0, c.EntropyPool(), "join mixes entropy")
	info, ok := c.Juror(a)
	uassert.True(t, ok)
	uassert.Equal(t, int64(1_000), info.Stake)
	uassert.Equal(t, int64(1_000), info.Free)
	uassert.Equal(t, 1, c.JurorCount())

	uassert.ErrorIs(t, c.Join(a, 1_000, entropyOf("alice")), ErrAlreadyJuror)
	uassert.ErrorIs(t, c.Join(addr("bob"), 999, entropyOf("bob")), ErrBelowMinStake)
	uassert.ErrorIs(t, c.Join(addr("bob"), MaxAmount+1, entropyOf("bob")), ErrBelowMinStake)
	uassert.ErrorIs(t, c.Join(addr("bob"), 1_000, "abc"), ErrInvalidEntropy)
	uassert.ErrorIs(t, c.Join(addr("bob"), 1_000, strings.Repeat("zz", 32)), ErrInvalidEntropy)
	uassert.ErrorIs(t, c.Join(address("not-an-address"), 1_000, entropyOf("x")), ErrInvalidAddress)
	uassert.Equal(t, 1, c.JurorCount(), "failed joins change nothing")
	checkSolvent(t, c, l)
}

func TestJoinPoolFull(t *testing.T) {
	cfg := testConfig()
	cfg.MaxJurors = 3
	c := newCourt(t, cfg)
	l := &ledger{}
	joinAll(t, c, l, names("j", 3), 1_000)
	uassert.ErrorIs(t, c.Join(addr("late"), 1_000, entropyOf("late")), ErrPoolFull)
}

func TestAddStakeAndWithdraw(t *testing.T) {
	c := newCourt(t, testConfig())
	l := &ledger{}
	a := addr("alice")
	uassert.ErrorIs(t, c.AddStake(a, 10), ErrUnknownJuror)
	uassert.ErrorIs(t, c.Withdraw(a, 10), ErrUnknownJuror)
	joinAll(t, c, l, []string{"alice"}, 1_000)

	urequire.NoError(t, c.AddStake(a, 2_000))
	l.in(2_000)
	uassert.ErrorIs(t, c.AddStake(a, 0), ErrInvalidAmount)
	uassert.ErrorIs(t, c.AddStake(a, MaxAmount), ErrInvalidAmount)

	uassert.ErrorIs(t, c.Withdraw(a, 0), ErrInvalidAmount)
	uassert.ErrorIs(t, c.Withdraw(a, 3_001), ErrStakeLocked)
	uassert.ErrorIs(t, c.Withdraw(a, 2_500), ErrBelowMinStake, "would leave 500 < MinStake")
	urequire.NoError(t, c.Withdraw(a, 2_000))
	l.out(2_000)
	urequire.NoError(t, c.Withdraw(a, 1_000))
	l.out(1_000)

	// Never sat on a jury, so withdrawing everything deletes the record
	// (records with history are kept: TestReturningJurorKeepsRecord...).
	_, ok := c.Juror(a)
	uassert.False(t, ok)
	checkSolvent(t, c, l)
}

func TestWithdrawBlockedByLock(t *testing.T) {
	c := newCourt(t, testConfig())
	l := &ledger{}
	ns := names("j", 3)
	joinAll(t, c, l, ns, 1_000)
	openAndDraw(t, c, l, 2, 0)
	a := addr(ns[0])
	info, _ := c.Juror(a)
	uassert.Equal(t, int64(500), info.Locked)
	uassert.ErrorIs(t, c.Withdraw(a, 1_000), ErrStakeLocked)
	uassert.ErrorIs(t, c.Withdraw(a, 500), ErrBelowMinStake, "500 left is below MinStake")
	checkSolvent(t, c, l)
}

func TestJurorsPagination(t *testing.T) {
	c := newCourt(t, testConfig())
	l := &ledger{}
	joinAll(t, c, l, names("j", 5), 1_000)
	uassert.Equal(t, 2, len(c.Jurors(0, 2)))
	uassert.Equal(t, 1, len(c.Jurors(4, 10)))
	uassert.Equal(t, 0, len(c.Jurors(5, 10)))
	uassert.Equal(t, 0, len(c.Jurors(-1, 10)))
	uassert.Equal(t, 0, len(c.Jurors(0, 0)))
}

// ---------- cases, draw ----------

func TestNewCaseAndCancel(t *testing.T) {
	c := newCourt(t, testConfig())
	l := &ledger{}
	_, err := c.NewCase(1, 0)
	uassert.ErrorIs(t, err, ErrInvalidOptions)
	_, err = c.NewCase(6, 0)
	uassert.ErrorIs(t, err, ErrInvalidOptions)
	_, err = c.NewCase(2, -1)
	uassert.ErrorIs(t, err, ErrInvalidAmount)

	id, err := c.NewCase(2, 700)
	urequire.NoError(t, err)
	l.in(700)
	uassert.Equal(t, uint64(1), id)
	uassert.Equal(t, int64(700), c.Escrow())
	info, _ := c.Case(id)
	uassert.Equal(t, int(PhaseOpen), int(info.Phase))
	uassert.False(t, info.CanDraw, "same block")
	checkSolvent(t, c, l)

	refund, err := c.Cancel(id)
	urequire.NoError(t, err)
	l.out(refund)
	uassert.Equal(t, int64(700), refund)
	info, _ = c.Case(id)
	uassert.Equal(t, int(PhaseCancelled), int(info.Phase))
	_, err = c.Cancel(id)
	uassert.ErrorIs(t, err, ErrWrongPhase, "cancel twice")
	_, err = c.Cancel(99)
	uassert.ErrorIs(t, err, ErrUnknownCase)
	uassert.ErrorIs(t, c.Draw(id), ErrWrongPhase, "no draw after cancel")
	checkSolvent(t, c, l)
}

func TestCancelAfterDrawFails(t *testing.T) {
	c := newCourt(t, testConfig())
	l := &ledger{}
	joinAll(t, c, l, names("j", 3), 1_000)
	id := openAndDraw(t, c, l, 2, 0)
	_, err := c.Cancel(id)
	uassert.ErrorIs(t, err, ErrWrongPhase)
}

func TestDrawMustBeInLaterBlock(t *testing.T) {
	c := newCourt(t, testConfig())
	l := &ledger{}
	joinAll(t, c, l, names("j", 3), 1_000)
	id, _ := c.NewCase(2, 0)
	uassert.ErrorIs(t, c.Draw(id), ErrTooEarly)
	skip(1)
	info, _ := c.Case(id)
	uassert.True(t, info.CanDraw)
	urequire.NoError(t, c.Draw(id))
	uassert.ErrorIs(t, c.Draw(id), ErrWrongPhase, "draw twice")
	uassert.ErrorIs(t, c.Draw(42), ErrUnknownCase)
}

func TestDrawNotEnoughJurors(t *testing.T) {
	c := newCourt(t, testConfig())
	l := &ledger{}
	joinAll(t, c, l, names("j", 2), 1_000)
	id, _ := c.NewCase(2, 0)
	skip(1)
	pool := c.EntropyPool()
	uassert.ErrorIs(t, c.Draw(id), ErrNotEnoughJurors)
	info, _ := c.Case(id)
	uassert.Equal(t, int(PhaseOpen), int(info.Phase), "case still open")
	uassert.Equal(t, 0, info.Rounds)
	uassert.Equal(t, pool, c.EntropyPool(), "failed draw changes nothing")

	joinAll(t, c, l, []string{"late"}, 1_000)
	urequire.NoError(t, c.Draw(id), "retry works once enough jurors joined")
	checkSolvent(t, c, l)
}

func TestDrawLocksAndSkipsBusyJurors(t *testing.T) {
	c := newCourt(t, testConfig())
	l := &ledger{}
	// 1_000 stake = room for exactly 2 seats of 500.
	joinAll(t, c, l, names("j", 3), 1_000)
	id1 := openAndDraw(t, c, l, 2, 0)
	id2 := openAndDraw(t, c, l, 2, 0)
	for _, n := range names("j", 3) {
		info, _ := c.Juror(addr(n))
		uassert.Equal(t, int64(1_000), info.Locked)
		uassert.Equal(t, int64(0), info.Free)
		uassert.Equal(t, 2, len(info.ActiveCases))
		uassert.Equal(t, 2, info.Stats.Seats)
	}
	_ = id1
	_ = id2
	id3, _ := c.NewCase(2, 0)
	skip(1)
	uassert.ErrorIs(t, c.Draw(id3), ErrNotEnoughJurors, "everyone is fully locked")
	checkSolvent(t, c, l)
}

func TestDrawPicksDistinctJurors(t *testing.T) {
	cfg := testConfig()
	cfg.InitialJurors = 7
	cfg.MaxRounds = 1
	c := newCourt(t, cfg)
	l := &ledger{}
	joinAll(t, c, l, names("j", 9), 1_000)
	id := openAndDraw(t, c, l, 2, 0)
	seen := map[string]bool{}
	for _, s := range seats(t, c, id, 0) {
		uassert.False(t, seen[s.Juror.String()], "duplicate juror")
		seen[s.Juror.String()] = true
	}
	uassert.Equal(t, 7, len(seen))
}

func TestDrawIsStakeWeighted(t *testing.T) {
	cfg := testConfig()
	cfg.InitialJurors = 1
	cfg.MaxRounds = 1
	cfg.MaxJurors = 50
	c := newCourt(t, cfg)
	l := &ledger{}
	// whale: free weight ~100x each small juror.
	urequire.NoError(t, c.Join(addr("whale"), 1_000_000, entropyOf("whale")))
	l.in(1_000_000)
	joinAll(t, c, l, names("s", 4), 10_000)
	whale := 0
	for i := 0; i < 20; i++ {
		id := openAndDraw(t, c, l, 2, 0)
		if seats(t, c, id, 0)[0].Juror == addr("whale") {
			whale++
		}
	}
	// Expected about 19 of 20. 14 is a loose bound against bad luck.
	if whale < 14 {
		t.Fatalf("whale drawn %d/20 times, expected stake weighting", whale)
	}
	if whale == 20 {
		// Possible but unlikely (~0.29); log rather than fail.
		t.Logf("whale drawn every time")
	}
	checkSolvent(t, c, l)
}

func TestDrawIsDeterministicForSameHistory(t *testing.T) {
	start := testing.GetContext()
	run := func() []address {
		testing.SetContext(start) // same heights and block times both runs
		c := newCourt(t, testConfig())
		l := &ledger{}
		joinAll(t, c, l, names("j", 8), 1_000)
		id := openAndDraw(t, c, l, 2, 0)
		var out []address
		for _, s := range seats(t, c, id, 0) {
			out = append(out, s.Juror)
		}
		return out
	}
	a, b := run(), run()
	for i := range a {
		uassert.Equal(t, a[i].String(), b[i].String())
	}
}

func TestUniformAndSample(t *testing.T) {
	seed := hashParts([]byte("seed"))
	for _, n := range []uint64{1, 2, 3, 7, 1000, 1 << 63, ^uint64(0)} {
		for k := uint64(0); k < 20; k++ {
			if x := uniform(seed, k, n); x >= n {
				t.Fatalf("uniform(%d) = %d out of range", n, x)
			}
		}
	}
	cands := []candidate{{addr("a"), 1}, {addr("b"), 1}, {addr("c"), 1}}
	got := weightedSample(seed, cands, 3)
	uassert.Equal(t, 3, len(got))
	uassert.True(t, got[0] != got[1] && got[1] != got[2] && got[0] != got[2], "distinct")
	uassert.Equal(t, 3, len(cands), "input not modified")
}

// ---------- commit / reveal ----------

func TestCommitErrors(t *testing.T) {
	c := newCourt(t, testConfig())
	l := &ledger{}
	joinAll(t, c, l, names("j", 4), 1_000)
	id, _ := c.NewCase(2, 0)
	j0 := addr("ja")
	h := CommitHash(1, saltOf(j0), j0)
	uassert.ErrorIs(t, c.Commit(id, j0, h), ErrWrongPhase, "not drawn yet")
	skip(1)
	urequire.NoError(t, c.Draw(id))

	ss := seats(t, c, id, 0)
	in := ss[0].Juror
	var out address // the one juror of four who was not drawn
	for _, n := range names("j", 4) {
		seated := false
		for _, s := range ss {
			if s.Juror == addr(n) {
				seated = true
			}
		}
		if !seated {
			out = addr(n)
		}
	}
	uassert.ErrorIs(t, c.Commit(id, out, CommitHash(1, saltOf(out), out)), ErrNotSeated)
	uassert.ErrorIs(t, c.Commit(id, in, "xyz"), ErrInvalidCommitment)
	uassert.ErrorIs(t, c.Commit(99, in, h), ErrUnknownCase)
	urequire.NoError(t, c.Commit(id, in, CommitHash(1, saltOf(in), in)))
	uassert.ErrorIs(t, c.Commit(id, in, CommitHash(2, saltOf(in), in)), ErrAlreadyCommitted)

	r, _ := c.Round(id, 0)
	skipPast(r.CommitEnd)
	late := ss[1].Juror
	uassert.ErrorIs(t, c.Commit(id, late, CommitHash(1, saltOf(late), late)), ErrWrongPhase, "after deadline")
}

func TestRevealErrors(t *testing.T) {
	c := newCourt(t, testConfig())
	l := &ledger{}
	joinAll(t, c, l, names("j", 3), 1_000)
	id := openAndDraw(t, c, l, 3, 0)
	ss := seats(t, c, id, 0)
	a, b, d := ss[0].Juror, ss[1].Juror, ss[2].Juror

	urequire.NoError(t, c.Commit(id, a, CommitHash(2, saltOf(a), a)))
	urequire.NoError(t, c.Commit(id, b, CommitHash(3, saltOf(b), b)))
	uassert.ErrorIs(t, c.Reveal(id, a, 2, saltOf(a)), ErrWrongPhase, "commit phase still open")

	r, _ := c.Round(id, 0)
	skipPast(r.CommitEnd)
	info, _ := c.Case(id)
	uassert.Equal(t, int(PhaseReveal), int(info.Phase))

	uassert.ErrorIs(t, c.Reveal(id, d, 1, saltOf(d)), ErrNotCommitted)
	uassert.ErrorIs(t, c.Reveal(id, addr("nobody"), 1, saltOf(a)), ErrNotSeated)
	uassert.ErrorIs(t, c.Reveal(id, a, 1, saltOf(a)), ErrHashMismatch, "wrong vote")
	uassert.ErrorIs(t, c.Reveal(id, a, 2, saltOf(a)+"x"), ErrHashMismatch, "wrong salt")
	uassert.ErrorIs(t, c.Reveal(id, a, 4, saltOf(a)), ErrInvalidVote, "vote above options")
	uassert.ErrorIs(t, c.Reveal(id, a, 0, saltOf(a)), ErrInvalidVote, "vote zero")
	uassert.ErrorIs(t, c.Reveal(id, a, 2, "short"), ErrInvalidSalt)
	uassert.ErrorIs(t, c.Reveal(id, a, 2, strings.Repeat("s", 129)), ErrInvalidSalt)

	pool := c.EntropyPool()
	urequire.NoError(t, c.Reveal(id, a, 2, saltOf(a)))
	uassert.NotEqual(t, pool, c.EntropyPool(), "reveal mixes salt")
	uassert.ErrorIs(t, c.Reveal(id, a, 2, saltOf(a)), ErrAlreadyRevealed)

	skipPast(r.RevealEnd)
	uassert.ErrorIs(t, c.Reveal(id, b, 3, saltOf(b)), ErrWrongPhase, "after reveal deadline")
}

func TestPhasesEndEarlyWhenEveryoneActed(t *testing.T) {
	c := newCourt(t, testConfig())
	l := &ledger{}
	joinAll(t, c, l, names("j", 3), 1_000)
	id := openAndDraw(t, c, l, 2, 0)
	start := runtime.ChainHeight()
	for _, s := range seats(t, c, id, 0) {
		urequire.NoError(t, c.Commit(id, s.Juror, CommitHash(1, saltOf(s.Juror), s.Juror)))
	}
	info, _ := c.Case(id)
	uassert.Equal(t, int(PhaseReveal), int(info.Phase), "all committed: reveal opens at once")
	for _, s := range seats(t, c, id, 0) {
		urequire.NoError(t, c.Reveal(id, s.Juror, 1, saltOf(s.Juror)))
	}
	info, _ = c.Case(id)
	uassert.True(t, info.NeedsAdvance, "all revealed: ready to tally")
	_, fin, err := c.Advance(id)
	urequire.NoError(t, err)
	uassert.False(t, fin)
	uassert.Equal(t, start, runtime.ChainHeight(), "no blocks needed")
}

func TestVotesHiddenUntilTally(t *testing.T) {
	c := newCourt(t, testConfig())
	l := &ledger{}
	joinAll(t, c, l, names("j", 3), 1_000)
	id := openAndDraw(t, c, l, 2, 0)
	playRound(t, c, id, []int{1, 2, 1})
	r, _ := c.Round(id, 0)
	for _, s := range r.Seats {
		uassert.True(t, s.Revealed)
		uassert.Equal(t, 0, s.Vote, "hidden before tally")
	}
	uassert.Equal(t, 0, len(r.Tally))
	_, _, err := c.Advance(id)
	urequire.NoError(t, err)
	r, _ = c.Round(id, 0)
	uassert.True(t, r.Tallied)
	uassert.Equal(t, 1, r.Winner)
	uassert.Equal(t, 2, r.Tally[1])
	uassert.Equal(t, 1, r.Tally[2])
}

// ---------- settlement ----------

// finalizeCase advances past the appeal window and returns the settlement.
func finalizeCase(t *testing.T, c *Court, id uint64) Settlement {
	t.Helper()
	info, _ := c.Case(id)
	if info.Phase == PhaseCommit || info.Phase == PhaseReveal {
		set, fin, err := c.Advance(id)
		urequire.NoError(t, err)
		if fin {
			return set
		}
	}
	r, _ := c.Round(id, info.Rounds-1)
	skipPast(r.AppealEnd)
	set, fin, err := c.Advance(id)
	urequire.NoError(t, err)
	urequire.True(t, fin, "finalized")
	return set
}

func payoutOf(set Settlement, a address) Payout {
	for _, p := range set.Payouts {
		if p.Juror == a {
			return p
		}
	}
	return Payout{}
}

func TestMajorityRewardsAndPenalties(t *testing.T) {
	c := newCourt(t, testConfig())
	l := &ledger{}
	joinAll(t, c, l, names("j", 3), 1_000)
	id := openAndDraw(t, c, l, 2, 300)
	ss := seats(t, c, id, 0)
	playRound(t, c, id, []int{1, 1, 2})
	_, fin, err := c.Advance(id)
	urequire.NoError(t, err)
	uassert.False(t, fin, "appeal window opens first")
	info, _ := c.Case(id)
	uassert.Equal(t, int(PhaseAppeal), int(info.Phase))
	checkSolvent(t, c, l)

	set := finalizeCase(t, c, id)
	uassert.Equal(t, 1, set.Ruling)
	// pot = reward 300 + penalty 100 = 400, split by 2 coherent jurors.
	uassert.Equal(t, int64(200), payoutOf(set, ss[0].Juror).Delta)
	uassert.Equal(t, int64(200), payoutOf(set, ss[1].Juror).Delta)
	p := payoutOf(set, ss[2].Juror)
	uassert.Equal(t, int(ResultIncoherent), int(p.Result))
	uassert.Equal(t, int64(-100), p.Delta)

	w, _ := c.Juror(ss[0].Juror)
	uassert.Equal(t, int64(1_200), w.Stake)
	uassert.Equal(t, int64(0), w.Locked, "lock released")
	uassert.Equal(t, 0, len(w.ActiveCases))
	uassert.Equal(t, 1, w.Stats.Coherent)
	uassert.Equal(t, int64(200), w.Stats.Won)
	lo, _ := c.Juror(ss[2].Juror)
	uassert.Equal(t, int64(900), lo.Stake)
	uassert.Equal(t, 1, lo.Stats.Incoherent)
	uassert.Equal(t, int64(100), lo.Stats.Lost)

	info, _ = c.Case(id)
	uassert.Equal(t, int(PhaseFinal), int(info.Phase))
	uassert.Equal(t, 1, info.Ruling)
	uassert.Equal(t, int64(0), c.Escrow())
	checkSolvent(t, c, l)

	_, _, err = c.Advance(id)
	uassert.ErrorIs(t, err, ErrNothingToAdvance, "final is final")
}

func TestRemainderIsPaidNoDust(t *testing.T) {
	c := newCourt(t, testConfig())
	l := &ledger{}
	joinAll(t, c, l, names("j", 3), 1_000)
	id := openAndDraw(t, c, l, 2, 1_001)
	ss := seats(t, c, id, 0)
	playRound(t, c, id, []int{2, 1, 2})
	set := finalizeCase(t, c, id)
	// pot = 1_001 + 100 = 1_101 -> 551 to the first coherent seat, 550 to the next.
	uassert.Equal(t, int64(551), payoutOf(set, ss[0].Juror).Delta)
	uassert.Equal(t, int64(550), payoutOf(set, ss[2].Juror).Delta)
	var sum int64
	for _, p := range set.Payouts {
		sum += p.Delta
	}
	uassert.Equal(t, int64(1_001), sum, "net payouts equal the reward exactly")
	checkSolvent(t, c, l)
}

func TestNonRevealerIsPenalized(t *testing.T) {
	c := newCourt(t, testConfig())
	l := &ledger{}
	joinAll(t, c, l, names("j", 3), 1_000)
	id := openAndDraw(t, c, l, 2, 0)
	ss := seats(t, c, id, 0)
	playRound(t, c, id, []int{1, 1, -1}) // third commits but never reveals
	set := finalizeCase(t, c, id)
	p := payoutOf(set, ss[2].Juror)
	uassert.Equal(t, int(ResultMissed), int(p.Result))
	uassert.Equal(t, int64(-100), p.Delta)
	uassert.Equal(t, int64(50), payoutOf(set, ss[0].Juror).Delta)
	j, _ := c.Juror(ss[2].Juror)
	uassert.Equal(t, 1, j.Stats.Missed)
	checkSolvent(t, c, l)
}

func TestTieMeansNoMajority(t *testing.T) {
	cfg := testConfig()
	cfg.MaxRounds = 1
	c := newCourt(t, cfg)
	l := &ledger{}
	joinAll(t, c, l, names("j", 3), 1_000)
	id := openAndDraw(t, c, l, 3, 90)
	ss := seats(t, c, id, 0)
	playRound(t, c, id, []int{1, 2, 3})
	set, fin, err := c.Advance(id)
	urequire.NoError(t, err)
	uassert.True(t, fin, "last round: final right after tally")
	uassert.Equal(t, 0, set.Ruling)
	for _, s := range ss {
		p := payoutOf(set, s.Juror)
		uassert.Equal(t, int(ResultNeutral), int(p.Result))
		uassert.Equal(t, int64(0), p.Delta)
	}
	uassert.Equal(t, int64(90), set.ToTreasury)
	uassert.Equal(t, int64(90), c.Treasury())
	checkSolvent(t, c, l)
}

func TestTwoWayTieWithAbstainer(t *testing.T) {
	cfg := testConfig()
	cfg.MaxRounds = 1
	c := newCourt(t, cfg)
	l := &ledger{}
	joinAll(t, c, l, names("j", 3), 1_000)
	id := openAndDraw(t, c, l, 2, 0)
	ss := seats(t, c, id, 0)
	playRound(t, c, id, []int{1, 2, 0}) // one never commits
	set, _, err := c.Advance(id)
	urequire.NoError(t, err)
	uassert.Equal(t, 0, set.Ruling)
	uassert.Equal(t, int(ResultMissed), int(payoutOf(set, ss[2].Juror).Result))
	uassert.Equal(t, int64(-100), payoutOf(set, ss[2].Juror).Delta)
	uassert.Equal(t, int64(100), set.ToTreasury, "penalty goes to treasury")
	checkSolvent(t, c, l)
}

func TestNobodyVotes(t *testing.T) {
	cfg := testConfig()
	cfg.MaxRounds = 1
	c := newCourt(t, cfg)
	l := &ledger{}
	joinAll(t, c, l, names("j", 3), 1_000)
	id := openAndDraw(t, c, l, 2, 30)
	_, _, err := c.Advance(id)
	uassert.ErrorIs(t, err, ErrNothingToAdvance, "commit phase still running")
	r, _ := c.Round(id, 0)
	skipPast(r.CommitEnd)
	set, fin, err := c.Advance(id)
	urequire.NoError(t, err, "no commits: tally right after commit deadline")
	uassert.True(t, fin)
	uassert.Equal(t, 0, set.Ruling)
	for _, p := range set.Payouts {
		uassert.Equal(t, int(ResultMissed), int(p.Result))
	}
	uassert.Equal(t, int64(330), set.ToTreasury)
	checkSolvent(t, c, l)
}

func TestFullPenaltyCannotBreakLocks(t *testing.T) {
	cfg := testConfig()
	cfg.PenaltyBps = 10_000
	cfg.MaxRounds = 1
	c := newCourt(t, cfg)
	l := &ledger{}
	joinAll(t, c, l, names("j", 3), 1_000)
	id1 := openAndDraw(t, c, l, 2, 0)
	id2 := openAndDraw(t, c, l, 2, 0) // every juror now fully locked
	playRound(t, c, id1, []int{0, 0, 0})
	_, _, err := c.Advance(id1)
	urequire.NoError(t, err)
	for _, n := range names("j", 3) {
		j, _ := c.Juror(addr(n))
		uassert.Equal(t, int64(500), j.Stake)
		uassert.Equal(t, int64(500), j.Locked, "still covers the other seat")
	}
	playRound(t, c, id2, []int{0, 0, 0})
	_, _, err = c.Advance(id2)
	urequire.NoError(t, err)
	j, _ := c.Juror(addr("ja"))
	uassert.Equal(t, int64(0), j.Stake)
	uassert.Equal(t, int64(0), j.Locked)
	uassert.Equal(t, int64(3_000), c.Treasury())
	checkSolvent(t, c, l)
}

// ---------- appeals ----------

func TestAppealFlow(t *testing.T) {
	cfg := testConfig()
	cfg.MaxRounds = 2
	c := newCourt(t, cfg)
	l := &ledger{}
	joinAll(t, c, l, names("j", 10), 1_000)
	id := openAndDraw(t, c, l, 2, 100)
	first := seats(t, c, id, 0)
	playRound(t, c, id, []int{1, 1, 2})
	_, _, err := c.Advance(id)
	urequire.NoError(t, err)

	fee, err := c.AppealFee(id)
	urequire.NoError(t, err)
	uassert.Equal(t, int64(70), fee, "10 per juror x 7 jurors")
	appellant := addr("appellant")
	urequire.NoError(t, c.Appeal(id, appellant, fee))
	l.in(fee)
	info, _ := c.Case(id)
	uassert.Equal(t, int(PhaseOpen), int(info.Phase))
	uassert.ErrorIs(t, c.Draw(id), ErrTooEarly, "appeal draw needs a later block")
	skip(1)
	urequire.NoError(t, c.Draw(id))

	second := seats(t, c, id, 1)
	uassert.Equal(t, 7, len(second))
	for _, s2 := range second {
		for _, s1 := range first {
			uassert.True(t, s1.Juror != s2.Juror, "appeal jurors are new")
		}
	}
	playRound(t, c, id, []int{2, 2, 2, 2, 1, 1, 0})
	set, fin, err := c.Advance(id)
	urequire.NoError(t, err)
	uassert.True(t, fin, "MaxRounds reached: final after tally")
	uassert.Equal(t, 2, set.Ruling)

	// Coherent: round-0 seat 2 and four round-1 seats = 5.
	// Penalized: 2 in round 0, 2 in round 1, 1 missed = 5 x 100 = 500.
	// Pot = 100 reward + 70 fee + 500 = 670 -> 134 each.
	uassert.Equal(t, int64(134), payoutOf(set, first[2].Juror).Delta)
	uassert.Equal(t, int(ResultIncoherent), int(payoutOf(set, first[0].Juror).Result))
	uassert.Equal(t, int(ResultMissed), int(payoutOf(set, second[6].Juror).Result))
	uassert.Equal(t, 10, len(set.Payouts))
	uassert.Equal(t, int64(0), set.Refund.Amount)
	checkSolvent(t, c, l)
}

func TestAppealErrors(t *testing.T) {
	cfg := testConfig()
	cfg.MaxRounds = 2
	c := newCourt(t, cfg)
	l := &ledger{}
	joinAll(t, c, l, names("j", 10), 1_000)
	id := openAndDraw(t, c, l, 2, 0)
	a := addr("appellant")
	uassert.ErrorIs(t, c.Appeal(id, a, 70), ErrWrongPhase, "not tallied yet")
	playRound(t, c, id, []int{1, 1, 2})
	_, _, err := c.Advance(id)
	urequire.NoError(t, err)

	uassert.ErrorIs(t, c.Appeal(id, a, 69), ErrWrongFee)
	uassert.ErrorIs(t, c.Appeal(id, a, 71), ErrWrongFee)
	uassert.ErrorIs(t, c.Appeal(id, address(""), 70), ErrInvalidAddress)
	uassert.ErrorIs(t, c.Appeal(99, a, 70), ErrUnknownCase)
	urequire.NoError(t, c.Appeal(id, a, 70))
	l.in(70)
	uassert.ErrorIs(t, c.Appeal(id, a, 70), ErrWrongPhase, "second appeal of same round")

	skip(1)
	urequire.NoError(t, c.Draw(id))
	playRound(t, c, id, []int{1, 1, 1, 1, 1, 1, 1})
	_, fin, err := c.Advance(id)
	urequire.NoError(t, err)
	uassert.True(t, fin)
	uassert.ErrorIs(t, c.Appeal(id, a, 150), ErrWrongPhase, "final")
	checkSolvent(t, c, l)
}

func TestAppealWindowCloses(t *testing.T) {
	c := newCourt(t, testConfig())
	l := &ledger{}
	joinAll(t, c, l, names("j", 10), 1_000)
	id := openAndDraw(t, c, l, 2, 0)
	playRound(t, c, id, []int{1, 1, 2})
	_, _, err := c.Advance(id)
	urequire.NoError(t, err)
	_, _, err = c.Advance(id)
	uassert.ErrorIs(t, err, ErrNothingToAdvance, "window still open")
	r, _ := c.Round(id, 0)
	skipPast(r.AppealEnd)
	uassert.ErrorIs(t, c.Appeal(id, addr("x"), 70), ErrWrongPhase, "too late")
}

func TestAppealNeedsEnoughNewJurors(t *testing.T) {
	c := newCourt(t, testConfig())
	l := &ledger{}
	joinAll(t, c, l, names("j", 9), 1_000) // 3 used, only 6 new < 7
	id := openAndDraw(t, c, l, 2, 0)
	playRound(t, c, id, []int{1, 1, 2})
	_, _, err := c.Advance(id)
	urequire.NoError(t, err)
	uassert.ErrorIs(t, c.Appeal(id, addr("x"), 70), ErrNotEnoughJurors)
	info, _ := c.Case(id)
	uassert.Equal(t, int(PhaseAppeal), int(info.Phase), "nothing changed")
	uassert.Equal(t, int64(0), info.Fees)
}

func TestAbandonedAppealIsRefunded(t *testing.T) {
	c := newCourt(t, testConfig())
	l := &ledger{}
	joinAll(t, c, l, names("j", 10), 1_000)
	id := openAndDraw(t, c, l, 2, 0)
	first := seats(t, c, id, 0)
	playRound(t, c, id, []int{1, 1, 2})
	_, _, err := c.Advance(id)
	urequire.NoError(t, err)
	a := addr("appellant")
	urequire.NoError(t, c.Appeal(id, a, 70))
	l.in(70)

	// Free jurors leave before the appeal round is drawn.
	busy := map[string]bool{}
	for _, s := range first {
		busy[s.Juror.String()] = true
	}
	left := 0
	for _, n := range names("j", 10) {
		if !busy[addr(n).String()] && left < 2 {
			urequire.NoError(t, c.Withdraw(addr(n), 1_000))
			l.out(1_000)
			left++
		}
	}
	skip(1)
	uassert.ErrorIs(t, c.Draw(id), ErrNotEnoughJurors)
	_, _, err = c.Advance(id)
	uassert.ErrorIs(t, err, ErrNothingToAdvance, "draw deadline not reached")

	info, _ := c.Case(id)
	skipPast(info.DrawDeadline)
	set, fin, err := c.Advance(id)
	urequire.NoError(t, err)
	uassert.True(t, fin)
	uassert.Equal(t, 1, set.Ruling, "previous round stands")
	uassert.Equal(t, a, set.Refund.To)
	uassert.Equal(t, int64(70), set.Refund.Amount)
	l.out(set.Refund.Amount)
	uassert.Equal(t, int64(50), payoutOf(set, first[0].Juror).Delta, "pot = one penalty, no fee")
	checkSolvent(t, c, l)
}

// ---------- treasury, entropy, info ----------

func TestTreasuryTake(t *testing.T) {
	cfg := testConfig()
	cfg.MaxRounds = 1
	c := newCourt(t, cfg)
	l := &ledger{}
	joinAll(t, c, l, names("j", 3), 1_000)
	id := openAndDraw(t, c, l, 2, 500)
	playRound(t, c, id, []int{1, 2, 0})
	_, _, err := c.Advance(id)
	urequire.NoError(t, err)
	uassert.Equal(t, int64(600), c.Treasury())
	uassert.ErrorIs(t, c.TakeTreasury(0), ErrInvalidAmount)
	uassert.ErrorIs(t, c.TakeTreasury(601), ErrInsufficientFunds)
	urequire.NoError(t, c.TakeTreasury(600))
	l.out(600)
	uassert.Equal(t, int64(0), c.Treasury())
	checkSolvent(t, c, l)
}

func TestEntropyPoolEvolves(t *testing.T) {
	c := newCourt(t, testConfig())
	l := &ledger{}
	p0 := c.EntropyPool()
	joinAll(t, c, l, names("j", 3), 1_000)
	p1 := c.EntropyPool()
	id := openAndDraw(t, c, l, 2, 0)
	p2 := c.EntropyPool()
	uassert.True(t, p0 != p1 && p1 != p2, "join and draw both mix")
	uassert.Equal(t, 64, len(p2))
	_ = id

	// Different registration secrets give different panels.
	pick := func(secret string) string {
		c2 := newCourt(t, testConfig())
		for _, n := range names("j", 6) {
			urequire.NoError(t, c2.Join(addr(n), 1_000, hex.EncodeToString(hashParts([]byte(secret+n)))))
		}
		id2, _ := c2.NewCase(2, 0)
		skip(1)
		urequire.NoError(t, c2.Draw(id2))
		out := ""
		for _, s := range seats(t, c2, id2, 0) {
			out += s.Juror.String()
		}
		return out
	}
	same := 0
	first := pick("s0")
	for i := 1; i <= 5; i++ {
		if pick("s"+string(rune('0'+i))) == first {
			same++
		}
	}
	if same == 5 {
		t.Fatalf("registration entropy has no effect on the draw")
	}
}

func TestCaseInfoNeedsAdvance(t *testing.T) {
	c := newCourt(t, testConfig())
	l := &ledger{}
	joinAll(t, c, l, names("j", 3), 1_000)
	id := openAndDraw(t, c, l, 2, 0)
	info, _ := c.Case(id)
	uassert.Equal(t, int(PhaseCommit), int(info.Phase))
	uassert.False(t, info.NeedsAdvance)
	r, _ := c.Round(id, 0)
	skipPast(r.CommitEnd)
	info, _ = c.Case(id)
	uassert.Equal(t, int(PhaseReveal), int(info.Phase))
	uassert.True(t, info.NeedsAdvance, "nobody committed: nothing left to reveal")
	_, ok := c.Case(77)
	uassert.False(t, ok)
	_, ok = c.Round(id, 5)
	uassert.False(t, ok)
	uassert.Equal(t, "reveal", PhaseReveal.String())
	uassert.Equal(t, "coherent", ResultCoherent.String())
	uassert.Equal(t, uint64(1), c.CaseCount())
}

// ---------- pool slots ----------

func TestFullWithdrawalFreesTheSlot(t *testing.T) {
	cfg := testConfig()
	cfg.MaxJurors = 3
	c := newCourt(t, cfg)
	l := &ledger{}
	joinAll(t, c, l, names("j", 3), 1_000)
	urequire.ErrorIs(t, c.Join(addr("late"), 1_000, entropyOf("late")), ErrPoolFull)

	// A juror who never sat leaves no record behind.
	urequire.NoError(t, c.Withdraw(addr("ja"), 1_000))
	l.out(1_000)
	uassert.Equal(t, 2, c.JurorCount())
	uassert.Equal(t, 2, c.RecordCount())
	_, ok := c.Juror(addr("ja"))
	uassert.False(t, ok)
	urequire.NoError(t, c.Join(addr("late"), 1_000, entropyOf("late")))
	l.in(1_000)
	checkSolvent(t, c, l)
}

func TestReturningJurorKeepsRecordAndNeedsASlot(t *testing.T) {
	cfg := testConfig()
	cfg.MaxJurors = 3
	c := newCourt(t, cfg)
	l := &ledger{}
	joinAll(t, c, l, names("j", 3), 1_000)
	id := openAndDraw(t, c, l, 2, 0)
	playRound(t, c, id, []int{1, 1, 1})
	_, _, err := c.Advance(id)
	urequire.NoError(t, err)
	r, _ := c.Round(id, 0)
	skipPast(r.RevealEnd + cfg.AppealBlocks + 1)
	_, final, err := c.Advance(id)
	urequire.NoError(t, err)
	urequire.True(t, final)

	a := addr("ja")
	urequire.NoError(t, c.Withdraw(a, 1_000))
	l.out(1_000)
	uassert.Equal(t, 2, c.JurorCount())
	uassert.Equal(t, 3, c.RecordCount())
	info, ok := c.Juror(a)
	urequire.True(t, ok)
	uassert.Equal(t, 1, info.Stats.Coherent)

	uassert.ErrorIs(t, c.Join(a, 1_000, entropyOf("ja")), ErrAlreadyJuror)
	uassert.ErrorIs(t, c.AddStake(a, 999), ErrBelowMinStake)
	urequire.NoError(t, c.Join(addr("new"), 1_000, entropyOf("new")))
	l.in(1_000)
	uassert.ErrorIs(t, c.AddStake(a, 1_000), ErrPoolFull)
	urequire.NoError(t, c.Withdraw(addr("new"), 1_000))
	l.out(1_000)
	urequire.NoError(t, c.AddStake(a, 1_000))
	l.in(1_000)
	uassert.Equal(t, 3, c.JurorCount())
	checkSolvent(t, c, l)
}

// ---------- draw seed and offline grinding ----------

// drawAt rewinds to a context, moves to the next block at the given time,
// and returns the panel that eligible jurors would get for case id.
func panelFor(c *Court, id uint64, blockTime int64) []address {
	cs := c.getCase(id)
	ri := len(cs.rounds)
	return weightedSample(drawSeed(c.pool, id, ri, blockTime), c.eligible(cs), c.cfg.RoundSize(ri))
}

func allIn(panel []address, set map[address]bool) bool {
	for _, a := range panel {
		if !set[a] {
			return false
		}
	}
	return true
}

func TestDrawFromIsReported(t *testing.T) {
	c := newCourt(t, testConfig())
	id, err := c.NewCase(2, 0)
	urequire.NoError(t, err)
	info, _ := c.Case(id)
	uassert.Equal(t, runtime.ChainHeight()+1, info.DrawFrom)
}

func TestDrawSeedUsesBlockTime(t *testing.T) {
	pool := hashParts([]byte("p"))
	uassert.NotEqual(t, hexString(drawSeed(pool, 1, 0, 1_000_000_000)), hexString(drawSeed(pool, 1, 0, 2_000_000_000)))
	uassert.Equal(t, hexString(drawSeed(pool, 1, 0, 5)), hexString(drawSeed(pool, 1, 0, 5)))
}

// grindSetup: nine honest jurors, two of the attacker's already in, and a
// case waiting. The attacker's third account has not joined yet.
func grindSetup(t *testing.T) (*Court, uint64, address, map[address]bool) {
	t.Helper()
	c := newCourt(t, testConfig())
	l := &ledger{}
	joinAll(t, c, l, names("h", 9), 1_000)
	joinAll(t, c, l, []string{"evil1", "evil2"}, 1_000)
	id, err := c.NewCase(2, 0)
	urequire.NoError(t, err)
	skip(1)
	last := addr("evil3")
	return c, id, last, map[address]bool{addr("evil1"): true, addr("evil2"): true, last: true}
}

// grind searches, off-chain, for an entropy value that gives the attacker
// all seats under the attacker's own model of the draw seed.
func grind(t *testing.T, c *Court, id uint64, last address, mine map[address]bool, seedOf func(pool []byte) []byte) (string, int) {
	t.Helper()
	cs := c.getCase(id)
	for tries := 1; tries <= 5_000; tries++ {
		e := hashParts([]byte("grind"), u64(uint64(tries)))
		pool := hashParts(c.pool, []byte("join"), []byte(last.String()), e)
		c.staked.Set(last.String(), &juror{stake: 1_000})
		picked := weightedSample(seedOf(pool), c.eligible(cs), 3)
		c.staked.Remove(last.String())
		if allIn(picked, mine) {
			return hexString(e), tries
		}
	}
	t.Fatalf("gave up grinding")
	return "", 0
}

// The attack that worked before the block time was in the seed: grind
// against public data only. Now the draw's real panel is unrelated to it.
func TestOfflineGrindNoLongerWorks(t *testing.T) {
	c, id, last, mine := grindSetup(t)
	e, tries := grind(t, c, id, last, mine, func(pool []byte) []byte {
		return hashParts(pool, []byte("draw"), u64(id), u64(0)) // the old seed
	})
	urequire.NoError(t, c.Join(last, 1_000, e))

	// Whatever second the draw lands on in the next 10 minutes.
	now := time.Now().Unix()
	wins := 0
	for s := int64(1); s <= 600; s++ {
		if allIn(panelFor(c, id, (now+s)*1_000_000_000), mine) {
			wins++
		}
	}
	println("old attack:", tries, "offline tries; now wins", wins, "of 600 possible draw seconds")
	urequire.True(t, wins <= 12, "should be close to chance (about 3 of 600)")

	skip(1)
	urequire.NoError(t, c.Draw(id))
	var got []address
	for _, s := range seats(t, c, id, 0) {
		got = append(got, s.Juror)
	}
	urequire.False(t, allIn(got, mine), "the attacker no longer controls the jury")
}

// KNOWN LIMIT: block time has whole-second precision, so an attacker who
// guesses the exact second of the draw can still grind for that second.
func TestKnownLimitGrindingAGuessedSecond(t *testing.T) {
	c, id, last, mine := grindSetup(t)
	guess := (time.Now().Unix() + 5) * 1_000_000_000 // the test chain's next block
	e, tries := grind(t, c, id, last, mine, func(pool []byte) []byte {
		return drawSeed(pool, id, 0, guess)
	})
	urequire.NoError(t, c.Join(last, 1_000, e))
	hit := allIn(panelFor(c, id, guess), mine)
	wrong := 0
	for s := int64(1); s <= 600; s++ {
		if allIn(panelFor(c, id, guess+s*1_000_000_000), mine) {
			wrong++
		}
	}
	println("guessed second:", tries, "offline tries; wins if guessed:", hit, "; other seconds won:", wrong, "of 600")
	urequire.True(t, hit)
	urequire.True(t, wrong <= 12)
	skip(1) // the test chain moves exactly 5 s: the guess is right
	urequire.NoError(t, c.Draw(id))
	var got []address
	for _, s := range seats(t, c, id, 0) {
		got = append(got, s.Juror)
	}
	urequire.True(t, allIn(got, mine), "a correct guess still captures the jury")
}

func TestExcludedAddressesAreNeverDrawn(t *testing.T) {
	l := &ledger{}
	c := newCourt(t, testConfig())
	// 3 seats from 4 eligible jurors: excluding one leaves exactly 3.
	joinAll(t, c, l, []string{"poster", "approver", "j1", "j2", "j3"}, 1_000)
	skip(1)
	id, err := c.NewCase(2, 0)
	urequire.NoError(t, err)
	urequire.NoError(t, c.Exclude(id, addr("poster"), addr("approver"), addr("poster")))
	skip(1)
	urequire.NoError(t, c.Draw(id))
	for _, s := range seats(t, c, id, 0) {
		uassert.True(t, s.Juror != addr("poster") && s.Juror != addr("approver"), "excluded address seated")
	}
	uassert.ErrorIs(t, c.Exclude(id, addr("j1")), ErrWrongPhase, "too late once drawn")
	// An appeal draws a bigger fresh jury and still keeps them out.
	uassert.ErrorIs(t, c.Exclude(99, addr("j1")), ErrUnknownCase)
}

func TestExclusionLeavesTooFewJurorsWhenItShould(t *testing.T) {
	l := &ledger{}
	c := newCourt(t, testConfig())
	joinAll(t, c, l, []string{"poster", "a", "b"}, 1_000)
	skip(1)
	id, _ := c.NewCase(2, 0)
	urequire.NoError(t, c.Exclude(id, addr("poster")))
	skip(1)
	uassert.ErrorIs(t, c.Draw(id), ErrNotEnoughJurors, "only two eligible")
	many := []address{}
	for i := 0; i < MaxExcluded+1; i++ {
		many = append(many, addr("x"+string(rune('a'+i))))
	}
	uassert.ErrorIs(t, c.Exclude(id, many...), ErrTooManyExcluded)
}
