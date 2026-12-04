package jury

import (
	"strconv"
	"testing"
	"time"

	"chain/runtime"

	"gno.land/p/nt/uassert/v0"
	"gno.land/p/nt/urequire/v0"
)

const testDelay = 100

func delayConfig() Config {
	cfg := testConfig()
	cfg.ActivationBlocks = testDelay
	return cfg
}

// delayedCourt: jurors who joined long enough ago to count in draws.
func delayedCourt(t *testing.T, l *ledger, ns []string) *Court {
	t.Helper()
	c := newCourt(t, delayConfig())
	joinAll(t, c, l, ns, 1_000)
	skip(2 * testDelay)
	return c
}

func info(t *testing.T, c *Court, name string) JurorInfo {
	t.Helper()
	j, ok := c.Juror(addr(name))
	urequire.True(t, ok, "juror exists")
	return j
}

func TestActivationBlocksValidate(t *testing.T) {
	cfg := testConfig()
	cfg.ActivationBlocks = -1
	uassert.ErrorIs(t, cfg.Validate(), ErrInvalidConfig)
	cfg.ActivationBlocks = maxActivation + 1
	uassert.ErrorIs(t, cfg.Validate(), ErrInvalidConfig)
	uassert.Equal(t, int64(165), DefaultConfig().ActivationBlocks, "about ten minutes")
	uassert.False(t, DefaultConfig().AllowAbstain)
}

func TestJoinCountsInDrawsOnlyAfterDelay(t *testing.T) {
	l := &ledger{}
	c := newCourt(t, delayConfig())
	start := runtime.ChainHeight()
	joinAll(t, c, l, names("a", 3), 1_000)
	j := info(t, c, "aa")
	uassert.Equal(t, int64(0), j.DrawWeight)
	uassert.Equal(t, int64(1_000), j.Pending)
	uassert.Equal(t, start+testDelay, j.PendingAt)

	id, err := c.NewCase(2, 0)
	urequire.NoError(t, err)
	skip(testDelay - 1)
	uassert.ErrorIs(t, c.Draw(id), ErrNotEnoughJurors, "one block early")
	skip(1)
	urequire.NoError(t, c.Draw(id))
	checkSolvent(t, c, l)
}

func TestAddedStakeWaitsAndRestartsTheWait(t *testing.T) {
	l := &ledger{}
	c := delayedCourt(t, l, []string{"x"})
	uassert.Equal(t, int64(1_000), info(t, c, "x").DrawWeight)

	urequire.NoError(t, c.AddStake(addr("x"), 300))
	l.in(300)
	skip(testDelay / 2)
	urequire.NoError(t, c.AddStake(addr("x"), 200))
	l.in(200)
	j := info(t, c, "x")
	uassert.Equal(t, int64(1_000), j.DrawWeight, "old stake still counts")
	uassert.Equal(t, int64(500), j.Pending, "both additions wait")
	skip(testDelay)
	j = info(t, c, "x")
	uassert.Equal(t, int64(1_500), j.DrawWeight)
	uassert.Equal(t, int64(0), j.Pending)
	checkSolvent(t, c, l)
}

func TestWithdrawalNeedsARequestAndAWait(t *testing.T) {
	l := &ledger{}
	c := delayedCourt(t, l, []string{"x"})
	x := addr("x")
	uassert.ErrorIs(t, c.Withdraw(x, 1_000), ErrNoWithdrawRequest)
	uassert.ErrorIs(t, c.CancelWithdraw(x), ErrNoWithdrawRequest)
	uassert.ErrorIs(t, c.RequestWithdraw(x, 1_001), ErrInvalidAmount)
	uassert.ErrorIs(t, c.RequestWithdraw(x, 1), ErrBelowMinStake)

	urequire.NoError(t, c.RequestWithdraw(x, 1_000))
	uassert.ErrorIs(t, c.RequestWithdraw(x, 1_000), ErrWithdrawPending)
	skip(testDelay - 1)
	uassert.Equal(t, int64(1_000), info(t, c, "x").DrawWeight, "asking changes nothing yet")
	uassert.ErrorIs(t, c.Withdraw(x, 1_000), ErrTooEarly)
	skip(1)
	uassert.Equal(t, int64(0), info(t, c, "x").DrawWeight)
	uassert.ErrorIs(t, c.Withdraw(x, 1_001), ErrInvalidAmount)
	urequire.NoError(t, c.Withdraw(x, 1_000))
	l.out(1_000)
	uassert.Equal(t, 0, c.JurorCount())
	checkSolvent(t, c, l)
}

func TestPartialWithdrawalKeepsTheRestOfTheRequest(t *testing.T) {
	l := &ledger{}
	c := newCourt(t, delayConfig())
	joinAll(t, c, l, []string{"x"}, 5_000)
	x := addr("x")
	urequire.NoError(t, c.RequestWithdraw(x, 3_000))
	skip(testDelay)
	urequire.NoError(t, c.Withdraw(x, 1_000))
	l.out(1_000)
	j := info(t, c, "x")
	uassert.Equal(t, int64(2_000), j.Withdrawing)
	uassert.Equal(t, int64(2_000), j.DrawWeight)
	checkSolvent(t, c, l)
}

func TestCancellingAMaturedRequestWaitsAgain(t *testing.T) {
	l := &ledger{}
	c := delayedCourt(t, l, []string{"x"})
	x := addr("x")

	urequire.NoError(t, c.RequestWithdraw(x, 1_000))
	urequire.NoError(t, c.CancelWithdraw(x))
	uassert.Equal(t, int64(1_000), info(t, c, "x").DrawWeight, "never stopped counting")

	urequire.NoError(t, c.RequestWithdraw(x, 1_000))
	skip(testDelay)
	urequire.NoError(t, c.CancelWithdraw(x))
	uassert.Equal(t, int64(0), info(t, c, "x").DrawWeight, "cannot flip back in at once")
	skip(testDelay)
	uassert.Equal(t, int64(1_000), info(t, c, "x").DrawWeight)
}

func TestLockedStakeCannotBeWithdrawn(t *testing.T) {
	l := &ledger{}
	cfg := delayConfig()
	cfg.CommitBlocks = 500 // still voting after the withdrawal wait
	c := newCourt(t, cfg)
	joinAll(t, c, l, names("a", 3), 1_000)
	skip(2 * testDelay)
	a := addr("aa")
	urequire.NoError(t, c.RequestWithdraw(a, 1_000))
	id := openAndDraw(t, c, l, 2, 0) // still counted: the request is new
	skip(testDelay)
	uassert.ErrorIs(t, c.Withdraw(a, 1_000), ErrStakeLocked)
	playRound(t, c, id, []int{1, 1, 1})
	_, _, err := c.Advance(id)
	urequire.NoError(t, err)
	checkSolvent(t, c, l)
}

// The pool a draw reads must not contain anything mixed in during the last
// testDelay blocks, whatever the position inside an epoch.
func TestDrawPoolIsAtLeastOneDelayOld(t *testing.T) {
	l := &ledger{}
	c := newCourt(t, delayConfig())
	type mixed struct {
		at   int64
		pool string
	}
	history := []mixed{{0, c.EntropyPool()}}
	gaps := []int64{1, 99, 100, 101, 3, 250, 40, 60, 99, 1, 1, 199}
	for i, gap := range gaps {
		skip(gap)
		joinAll(t, c, l, []string{"j" + string(rune('a'+i))}, 1_000)
		history = append(history, mixed{runtime.ChainHeight(), c.EntropyPool()})
		for _, probe := range []int64{0, 1, 57, 99, 100, 150, 199, 200} {
			ctx := testing.GetContext()
			skip(probe)
			now := runtime.ChainHeight()
			got := c.DrawPool()
			found := -1
			for k, m := range history {
				if m.pool == got {
					found = k
				}
			}
			urequire.True(t, found >= 0, "draw pool is a past value")
			if found+1 < len(history) {
				// the first change it lacks must be less than two delays old
				uassert.True(t, now-history[found+1].at < 2*testDelay, "too old")
			}
			if found > 0 {
				uassert.True(t, now-history[found].at >= testDelay, "too fresh")
			}
			testing.SetContext(ctx)
		}
	}
}

func TestSecretChangesTheDraw(t *testing.T) {
	uassert.Equal(t, SecretHash("abc"), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad")
	seed := drawSeed(hashParts([]byte("p")), 1, 0, 1_000_000_000)
	uassert.NotEqual(t, hexString(seed), hexString(secretSeed(seed, "s1")))
	uassert.NotEqual(t, hexString(secretSeed(seed, "s1")), hexString(secretSeed(seed, "s2")))

	l := &ledger{}
	c := newCourt(t, testConfig())
	joinAll(t, c, l, names("a", 9), 1_000)
	id, err := c.NewCase(2, 0)
	urequire.NoError(t, err)
	skip(1)
	uassert.ErrorIs(t, c.DrawWithSecret(id, ""), ErrInvalidSecret)

	ctx := testing.GetContext()
	pool := c.drawPool(runtime.ChainHeight())
	cands := c.eligible(c.getCase(id))
	urequire.NoError(t, c.DrawWithSecret(id, "s1"))
	r, _ := c.Round(id, 0)
	want := weightedSample(secretSeed(drawSeed(pool, id, 0, time.Now().UnixNano()), "s1"), cands, 3)
	for i, s := range r.Seats {
		uassert.Equal(t, want[i], s.Juror)
	}
	testing.SetContext(ctx)
}

func abstainConfig() Config {
	cfg := testConfig()
	cfg.AllowAbstain = true
	return cfg
}

func TestAbstainNeedsToBeAllowed(t *testing.T) {
	l := &ledger{}
	c := newCourt(t, testConfig())
	joinAll(t, c, l, names("a", 3), 1_000)
	id := openAndDraw(t, c, l, 2, 0)
	for _, s := range seats(t, c, id, 0) {
		urequire.NoError(t, c.Commit(id, s.Juror, CommitHash(VoteAbstain, saltOf(s.Juror), s.Juror)))
	}
	s := seats(t, c, id, 0)[0]
	uassert.ErrorIs(t, c.Reveal(id, s.Juror, VoteAbstain, saltOf(s.Juror)), ErrInvalidVote)
}

// One abstains, two agree: the abstainer neither gains nor loses and the
// others decide the case.
func TestAbstainIsNeitherRewardedNorPenalized(t *testing.T) {
	l := &ledger{}
	c := newCourt(t, abstainConfig())
	joinAll(t, c, l, names("a", 3), 1_000)
	id := openAndDraw(t, c, l, 2, 600)
	playRound(t, c, id, []int{VoteAbstain, 2, 2})
	_, final, err := c.Advance(id)
	urequire.NoError(t, err)
	urequire.False(t, final)
	r, _ := c.Round(id, 0)
	uassert.Equal(t, 2, r.Winner)
	uassert.Equal(t, 1, r.Abstained)
	uassert.Equal(t, 2, r.Tally[2])
	skipPast(r.CommitEnd + 100)
	set, final, err := c.Advance(id)
	urequire.NoError(t, err)
	urequire.True(t, final)
	uassert.Equal(t, 2, set.Ruling)

	p := set.Payouts[0]
	uassert.Equal(t, int(ResultAbstained), int(p.Result))
	uassert.Equal(t, int64(0), p.Delta)
	j, _ := c.Juror(p.Juror)
	uassert.Equal(t, int64(1_000), j.Stake)
	uassert.Equal(t, int64(0), j.Locked)
	uassert.Equal(t, 1, j.Stats.Abstained)
	uassert.Equal(t, 0, j.Stats.Missed+j.Stats.Incoherent+j.Stats.Neutral+j.Stats.Coherent)
	uassert.Equal(t, int64(300), set.Payouts[1].Delta)
	uassert.Equal(t, int64(300), set.Payouts[2].Delta)
	checkSolvent(t, c, l)
}

func TestAbstainDoesNotMakeAMajority(t *testing.T) {
	l := &ledger{}
	c := newCourt(t, abstainConfig())
	joinAll(t, c, l, names("a", 3), 1_000)
	id := openAndDraw(t, c, l, 2, 600)
	playRound(t, c, id, []int{VoteAbstain, VoteAbstain, 1})
	_, _, err := c.Advance(id)
	urequire.NoError(t, err)
	r, _ := c.Round(id, 0)
	uassert.Equal(t, 1, r.Winner, "the only counted vote wins")
	uassert.Equal(t, 2, r.Abstained)
}

// Everyone abstains: no ruling, nobody loses, the reward goes to the
// treasury.
func TestEveryoneAbstains(t *testing.T) {
	l := &ledger{}
	c := newCourt(t, abstainConfig())
	joinAll(t, c, l, names("a", 3), 1_000)
	id := openAndDraw(t, c, l, 2, 600)
	playRound(t, c, id, []int{VoteAbstain, VoteAbstain, VoteAbstain})
	_, _, err := c.Advance(id)
	urequire.NoError(t, err)
	r, _ := c.Round(id, 0)
	uassert.Equal(t, 0, r.Winner)
	skipPast(r.CommitEnd + 100)
	set, final, err := c.Advance(id)
	urequire.NoError(t, err)
	urequire.True(t, final)
	uassert.Equal(t, int64(600), set.ToTreasury)
	uassert.Equal(t, int64(3_000), c.TotalStake())
	checkSolvent(t, c, l)
}

// ---------- attacks, with the delay on ----------

// attackSetup: nine honest jurors and two of the attacker's, all counted,
// and a case waiting. The attacker holds a third account back.
func attackSetup(t *testing.T) (*Court, uint64, address, map[address]bool) {
	t.Helper()
	l := &ledger{}
	c := delayedCourt(t, l, append(names("h", 9), "evil1", "evil2"))
	id, err := c.NewCase(2, 0)
	urequire.NoError(t, err)
	skip(1)
	last := addr("evil3")
	return c, id, last, map[address]bool{addr("evil1"): true, addr("evil2"): true, last: true}
}

// panelAt is the jury a draw at this height and second would seat, with
// secret ("" for a public draw).
func panelAt(c *Court, id uint64, second int64, secret string) []address {
	cs := c.getCase(id)
	seed := drawSeed(c.drawPool(runtime.ChainHeight()), id, len(cs.rounds), second*1_000_000_000)
	if secret != "" {
		seed = secretSeed(seed, secret)
	}
	return weightedSample(seed, c.eligible(cs), c.cfg.RoundSize(len(cs.rounds)))
}

func wins(panel []address, mine map[address]bool) bool {
	n := 0
	for _, a := range panel {
		if mine[a] {
			n++
		}
	}
	return n*2 > len(panel)
}

// Joining just before a draw, with any entropy and any stake, changes
// nothing about it: every second's jury is the same as without the join.
func TestLastMinuteJoinCannotChangeTheJury(t *testing.T) {
	c, id, last, _ := attackSetup(t)
	now := time.Now().Unix()
	var before []string
	for s := int64(0); s < 100; s++ {
		p := panelAt(c, id, now+s, "")
		before = append(before, p[0].String()+p[1].String()+p[2].String())
	}
	urequire.NoError(t, c.Join(last, 1_000_000, entropyOf("chosen-to-win")))
	for s := int64(0); s < 100; s++ {
		p := panelAt(c, id, now+s, "")
		uassert.Equal(t, before[s], p[0].String()+p[1].String()+p[2].String())
	}
}

// A secret hides the jury: the attacker, who can compute every public draw,
// is right about the secret one only by chance.
func TestSecretHidesTheJury(t *testing.T) {
	c, id, _, mine := attackSetup(t)
	mine[addr("ha")], mine[addr("hb")], mine[addr("hc")] = true, true, true // 5 of 11
	now := time.Now().Unix()
	predicted, right := 0, 0
	for s := int64(0); s < 600; s++ {
		if wins(panelAt(c, id, now+s, ""), mine) {
			predicted++
			if wins(panelAt(c, id, now+s, "the drawer's next secret"), mine) {
				right++
			}
		}
	}
	t.Log("public prediction says win: " + strconv.Itoa(predicted) + "/600 seconds; of those the secret draw also wins: " + strconv.Itoa(right))
	urequire.True(t, predicted > 100)
	// The attacker's share of majorities is about 42%; knowing the public
	// prediction must not push the secret draw far from it.
	uassert.True(t, right*100 < predicted*60, "prediction must not carry over")
}

// Known limit: a public draw (no secret) stays predictable. The pool and the
// jurors are fixed at least testDelay blocks ahead, so an attacker can wait
// for a second whose jury suits them and draw then.
func TestKnownLimitPublicDrawTiming(t *testing.T) {
	c, id, _, mine := attackSetup(t)
	now := time.Now().Unix()
	good := 0
	for s := int64(0); s < 600; s++ {
		if wins(panelAt(c, id, now+s, ""), mine) {
			good++
		}
	}
	t.Log("seconds in the next 600 whose public jury favours the attacker: " + strconv.Itoa(good))
	uassert.True(t, good > 0, "some second gives two of eleven a majority")
}
