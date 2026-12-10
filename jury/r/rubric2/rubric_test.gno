package rubric

import (
	"chain"
	"chain/banker"
	"chain/runtime"
	"strings"
	"testing"

	"gno.land/p/nt/avl/v0"
	"gno.land/p/nt/ownable/v0"
	"gno.land/p/nt/testutils/v0"
	"gno.land/p/nt/uassert/v0"
	"gno.land/p/nt/urequire/v0"
	"gno.land/p/nym-rubric001/jury/v2"
)

const (
	gn      = int64(1_000_000) // 1 GNOT in ugnot
	lockAmt = int64(500_000)
	penalty = int64(100_000)
	appeal7 = int64(700_000) // 7 seats * 0.1 GNOT
)

// baseline is the realm balance left over from earlier tests; the test
// banker keeps balances across tests while resetState clears the state.
var baseline int64

func resetState() {
	owner = ownable.NewWithAddress(initialOwner)
	c, err := jury.NewCourt(Config())
	must(err)
	court = c
	tasks = avl.NewTree()
	raters = avl.NewTree()
	open = avl.NewTree()
	ranks = avl.NewTree()
	drawers = avl.NewTree()
	drawers.Set(initialOwner.String(), drawChain[0])
	initRequests()
	initDomains()
	initShadow()
	initLevels()
	initQuiz()
	initProjects()
	initAreas()
	baseline = balanceOf(realmAddress())
}

func balanceOf(a address) int64 {
	return banker.NewReadonlyBanker().GetCoins(a).AmountOf(denom)
}

// drawChain is a test draw hash chain: drawChain[i] = hash(drawChain[i+1]).
var drawChain = makeChain("test draw seed", 40)

func makeChain(seed string, n int) []string {
	out := make([]string, n+1)
	out[n] = seed
	for i := n - 1; i >= 0; i-- {
		out[i] = jury.SecretHash(out[i+1])
	}
	return out
}

// nextSecret returns the secret the current anchor accepts.
func nextSecret() string {
	for i, v := range drawChain {
		if v == DrawAnchor(initialOwner) {
			return drawChain[i+1]
		}
	}
	panic("anchor is not in the test chain")
}

// activate waits until new stake counts in draws.
func activate() { testing.SkipHeights(Config().ActivationBlocks) }

// takeOut requests a withdrawal, waits for it and takes it. The caller must
// already be set to the rater.
func takeOut(cur realm, amount int64) {
	RequestWithdraw(cross(cur), amount)
	activate()
	Withdraw(cross(cur), amount)
}

// pay sets the coins sent with the next call, and credits them to the realm
// as the chain would. pay(0) sends nothing. It does not set the caller:
// testing.SetRealm must be called in the test function itself.
func pay(n int64) {
	if n == 0 {
		testing.SetOriginSend(nil)
		return
	}
	testing.IssueCoins(realmAddress(), chain.Coins{{denom, n}})
	testing.SetOriginSend(chain.Coins{{denom, n}})
}

func checkSolvent(t *testing.T) {
	t.Helper()
	bal, owed := Solvency()
	urequire.Equal(t, owed, bal-baseline, "realm must hold exactly what it owes")
}

func addrOf(n string) address { return testutils.TestAddress(n) }

func entropyFor(n string) string { return jury.CommitHash(1, "entropy-salt-"+n, addrOf(n)) }

func saltFor(a address) string { return "salt-" + a.String()[:20] }

var names = []string{"amaka", "tunde", "lina", "joel", "zed", "kemi", "femi", "ada", "ife", "bola", "dayo", "sola"}

// registerN registers the first n names with stake each and waits until the
// stake counts in draws.
func registerN(cur realm, t *testing.T, n int, stake int64) {
	for _, name := range names[:n] {
		testing.SetRealm(testing.NewUserRealm(addrOf(name)))
		pay(stake)
		Register(cross(cur), name, entropyFor(name))
	}
	pay(0)
	activate()
}

// newABTask posts a standard A/B task as the owner and returns its id.
func newABTask(cur realm, reward int64) uint64 {
	testing.SetRealm(testing.NewUserRealm(initialOwner))
	pay(reward)
	id := NewTask(cross(cur), KindAB, "safety", "Which answer is more helpful?",
		"How do I stay safe in a new city?", "Use licensed taxis.", "Have fun.", "Is the advice accurate?")
	pay(0)
	return id
}

func drawNext(cur realm, id uint64) {
	testing.SkipHeights(1)
	testing.SetRealm(testing.NewUserRealm(initialOwner))
	pay(0)
	Draw(cross(cur), id, nextSecret())
}

func lastRound(id uint64) jury.RoundInfo {
	c, _ := court.Case(id)
	r, _ := court.Round(id, c.Rounds-1)
	return r
}

func skipPast(h int64) {
	if d := h + 1 - runtime.ChainHeight(); d > 0 {
		testing.SkipHeights(d)
	}
}

// vote plays the current round: plan[i] > 0 commits and reveals that vote
// for seat i; 0 never commits. Then it advances the case once.
func vote(cur realm, id uint64, plan []int) {
	r := lastRound(id)
	for i, s := range r.Seats {
		if plan[i] > 0 {
			testing.SetRealm(testing.NewUserRealm(s.Juror))
			pay(0)
			Commit(cross(cur), id, CommitHash(plan[i], saltFor(s.Juror), s.Juror))
		}
	}
	c, _ := court.Case(id)
	if c.Phase != jury.PhaseReveal {
		skipPast(r.CommitEnd)
	}
	for i, s := range r.Seats {
		if plan[i] > 0 {
			testing.SetRealm(testing.NewUserRealm(s.Juror))
			pay(0)
			Reveal(cross(cur), id, plan[i], saltFor(s.Juror))
		}
	}
	c, _ = court.Case(id)
	if !c.NeedsAdvance {
		skipPast(r.RevealEnd)
	}
	advance(cur, id)
}

func advance(cur realm, id uint64) {
	testing.SetRealm(testing.NewUserRealm(addrOf("anyone")))
	pay(0)
	Advance(cross(cur), id)
}

// settle waits out the appeal window and finalizes the case.
func settle(cur realm, id uint64) {
	skipPast(lastRound(id).AppealEnd)
	advance(cur, id)
}

func stakeOf(a address) int64 {
	r, _ := Rater(a)
	return r.Juror.Stake
}

// ---------- config and registration ----------

func TestRealmConfig(t *testing.T) {
	cfg := Config()
	uassert.NoError(t, cfg.Validate())
	uassert.Equal(t, 200, cfg.MaxJurors)
	uassert.Equal(t, gn, cfg.MinStake)
	uassert.Equal(t, lockAmt, cfg.LockAmount)
	uassert.Equal(t, penalty, cfg.Penalty())
	uassert.Equal(t, appeal7, cfg.AppealFeePerJuror*int64(cfg.RoundSize(1)))
}

func TestRegisterStakeWithdraw(cur realm, t *testing.T) {
	resetState()
	a := addrOf("amaka")

	testing.SetRealm(testing.NewUserRealm(a))
	pay(2 * gn)
	Register(cross(cur), "Amaka O.", entropyFor("amaka"))
	r, ok := Rater(a)
	urequire.True(t, ok)
	uassert.Equal(t, "Amaka O.", r.Name)
	uassert.False(t, r.AI)
	uassert.Equal(t, 2*gn, r.Juror.Stake)
	uassert.Equal(t, -1, r.Agreement)
	uassert.Equal(t, 1, RaterCount())
	checkSolvent(t)

	testing.SetRealm(testing.NewUserRealm(a))
	pay(gn)
	AddStake(cross(cur))
	uassert.Equal(t, 3*gn, stakeOf(a))
	checkSolvent(t)

	testing.SetRealm(testing.NewUserRealm(a))
	pay(0)
	before := balanceOf(a)
	takeOut(cur, 2*gn)
	uassert.Equal(t, gn, stakeOf(a))
	uassert.Equal(t, before+2*gn, balanceOf(a), "coins sent back")
	checkSolvent(t)

	testing.SetRealm(testing.NewUserRealm(a))
	uassert.AbortsContains(t, cur, "minimum", func() { RequestWithdraw(cross(cur), 1) })
	takeOut(cur, gn)
	uassert.Equal(t, int64(0), stakeOf(a))
	uassert.Equal(t, before+3*gn, balanceOf(a))
	checkSolvent(t)
}

func TestRegisterValidation(cur realm, t *testing.T) {
	resetState()
	testing.SetRealm(testing.NewUserRealm(addrOf("amaka")))
	e := entropyFor("amaka")

	pay(0)
	uassert.AbortsContains(t, cur, "send ugnot", func() { Register(cross(cur), "a", e) })
	pay(gn)
	uassert.AbortsContains(t, cur, "invalid name", func() { Register(cross(cur), "[x](http://evil)", e) })
	uassert.AbortsContains(t, cur, "invalid name", func() { Register(cross(cur), " padded", e) })
	uassert.AbortsContains(t, cur, "invalid name", func() { Register(cross(cur), strings.Repeat("a", 25), e) })
	uassert.AbortsContains(t, cur, "entropy", func() { Register(cross(cur), "a", "abc") })
	pay(gn - 1)
	uassert.AbortsContains(t, cur, "minimum", func() { Register(cross(cur), "a", e) })
	uassert.Equal(t, 0, RaterCount())

	pay(gn)
	Register(cross(cur), "", e)
	pay(gn)
	uassert.AbortsContains(t, cur, "already", func() { Register(cross(cur), "", e) })

	testing.SetRealm(testing.NewUserRealm(addrOf("tunde")))
	pay(gn)
	uassert.AbortsContains(t, cur, "not registered", func() { AddStake(cross(cur)) })
}

func TestSetNameAndMarkAI(cur realm, t *testing.T) {
	resetState()
	registerN(cur, t, 2, gn)
	a := addrOf("amaka")

	testing.SetRealm(testing.NewUserRealm(a))
	pay(0)
	SetName(cross(cur), "amaka_2")
	r, _ := Rater(a)
	uassert.Equal(t, "amaka_2", r.Name)
	uassert.AbortsContains(t, cur, "invalid name", func() { SetName(cross(cur), "<b>") })
	uassert.AbortsContains(t, cur, "not owner", func() { MarkAI(cross(cur), a, true, "") })

	testing.SetRealm(testing.NewUserRealm(initialOwner))
	MarkAI(cross(cur), a, true, "")
	r, _ = Rater(a)
	uassert.True(t, r.AI)
	uassert.AbortsContains(t, cur, "not a registered rater", func() { MarkAI(cross(cur), addrOf("nobody"), true, "") })

	testing.SetRealm(testing.NewUserRealm(addrOf("nobody")))
	uassert.AbortsContains(t, cur, "not a registered rater", func() { SetName(cross(cur), "x") })
}

// ---------- payment guards ----------

// MsgRun scripts are rejected by the same IsUserCall check; the test
// library cannot build a run realm, so a code realm stands in for it.

func TestPaymentsNeedDirectUserCall(cur realm, t *testing.T) {
	resetState()
	registerN(cur, t, 3, gn)
	id := newABTask(cur, 0)
	e := entropyFor("kemi")

	// A realm in between could keep the coins: rejected.
	testing.SetRealm(testing.NewCodeRealm("gno.land/r/attacker/proxy"))
	pay(gn)
	uassert.AbortsContains(t, cur, "direct user call", func() { Register(cross(cur), "x", e) })
	uassert.AbortsContains(t, cur, "direct user call", func() { AddStake(cross(cur)) })
	uassert.AbortsContains(t, cur, "direct user call", func() { Appeal(cross(cur), id) })

	// Only ugnot counts, and nothing else may come along.
	testing.SetRealm(testing.NewUserRealm(addrOf("kemi")))
	testing.SetOriginSend(chain.Coins{{"foocoin", gn}})
	uassert.AbortsContains(t, cur, "only ugnot", func() { Register(cross(cur), "x", e) })
	testing.SetOriginSend(chain.Coins{{denom, gn}, {"foocoin", 1}})
	uassert.AbortsContains(t, cur, "only ugnot", func() { Register(cross(cur), "x", e) })
	uassert.Equal(t, 3, RaterCount())
}

func TestFunctionsWithoutPaymentRejectCoins(cur realm, t *testing.T) {
	resetState()
	registerN(cur, t, 3, 2*gn)
	id := newABTask(cur, 0)
	testing.SkipHeights(1)

	testing.SetRealm(testing.NewUserRealm(addrOf("amaka")))
	testing.SetOriginSend(chain.Coins{{denom, 1}})
	for _, f := range []func(){
		func() { Withdraw(cross(cur), 1) },
		func() { SetName(cross(cur), "x") },
		func() { Draw(cross(cur), id, "x") },
		func() { RequestWithdraw(cross(cur), 1) },
		func() { CancelWithdraw(cross(cur)) },
		func() { Commit(cross(cur), id, CommitHash(1, saltFor(addrOf("amaka")), addrOf("amaka"))) },
		func() { Reveal(cross(cur), id, 1, saltFor(addrOf("amaka"))) },
		func() { Advance(cross(cur), id) },
	} {
		uassert.AbortsContains(t, cur, "does not take coins", f)
	}

	testing.SetRealm(testing.NewUserRealm(initialOwner))
	testing.SetOriginSend(chain.Coins{{denom, 1}})
	uassert.AbortsContains(t, cur, "does not take coins", func() { CancelTask(cross(cur), id) })
	uassert.AbortsContains(t, cur, "does not take coins", func() { MarkAI(cross(cur), addrOf("amaka"), true, "") })
	uassert.AbortsContains(t, cur, "does not take coins", func() { SetDrawer(cross(cur), addrOf("keeper"), drawChain[0]) })
}

// ---------- tasks ----------

func TestNewTaskOwnerOnly(cur realm, t *testing.T) {
	resetState()
	testing.SetRealm(testing.NewUserRealm(addrOf("amaka")))
	pay(0)
	uassert.AbortsContains(t, cur, "not owner", func() {
		NewTask(cross(cur), KindAB, "c", "q?", "p", "a", "b", "r")
	})
	uassert.AbortsContains(t, cur, "not owner", func() { CancelTask(cross(cur), 1) })
	uassert.AbortsContains(t, cur, "not owner", func() { TakeTreasury(cross(cur), 1) })
	uassert.AbortsContains(t, cur, "not owner", func() { SweepSurplus(cross(cur)) })
	uassert.Equal(t, uint64(0), CaseCount())
}

func TestNewTaskValidation(cur realm, t *testing.T) {
	resetState()
	testing.SetRealm(testing.NewUserRealm(initialOwner))
	pay(0)
	long := func(n int) string { return strings.Repeat("x", n+1) }
	cases := []struct {
		want                                               string
		kind, category, question, prompt, ansA, ansB, rubr string
	}{
		{"kind", "poll", "c", "q", "p", "a", "b", "r"},
		{"category", KindAB, "", "q", "p", "a", "b", "r"},
		{"category", KindAB, "Has Space", "q", "p", "a", "b", "r"},
		{"category", KindAB, long(maxCategory), "q", "p", "a", "b", "r"},
		{"question", KindAB, "c", "", "p", "a", "b", "r"},
		{"question", KindAB, "c", long(maxQuestion), "p", "a", "b", "r"},
		{"prompt", KindAB, "c", "q", "", "a", "b", "r"},
		{"prompt", KindAB, "c", "q", long(maxPrompt), "a", "b", "r"},
		{"answerA", KindAB, "c", "q", "p", "", "b", "r"},
		{"answerA", KindScore, "c", "q", "p", long(maxAnswer), "", "r"},
		{"answerB", KindAB, "c", "q", "p", "a", "", "r"},
		{"answerB", KindAB, "c", "q", "p", "a", long(maxAnswer), "r"},
		{"answerB", KindScore, "c", "q", "p", "a", "b", "r"},
		{"rubric", KindAB, "c", "q", "p", "a", "b", ""},
		{"rubric", KindAB, "c", "q", "p", "a", "b", long(maxRubric)},
	}
	for _, c := range cases {
		uassert.AbortsContains(t, cur, c.want, func() {
			NewTask(cross(cur), c.kind, c.category, c.question, c.prompt, c.ansA, c.ansB, c.rubr)
		})
	}
	uassert.Equal(t, uint64(0), CaseCount())

	ab := NewTask(cross(cur), KindAB, "c", "q?", "p", "a", "b", "r")
	sc := NewTask(cross(cur), KindScore, "accuracy", "Score it", "p", "a", "", "r")
	ti, ok := Task(sc)
	urequire.True(t, ok)
	uassert.Equal(t, 5, ti.Case.Options)
	uassert.Equal(t, "accuracy", ti.Category)
	ti, _ = Task(ab)
	uassert.Equal(t, 2, ti.Case.Options)
	ids := OpenCases(0, 10)
	urequire.Equal(t, 2, len(ids))
	uassert.Equal(t, ab, ids[0])
	uassert.Equal(t, sc, ids[1])
}

func TestCancelTaskRefundsOwner(cur realm, t *testing.T) {
	resetState()
	id := newABTask(cur, gn)
	checkSolvent(t)
	testing.SetRealm(testing.NewUserRealm(initialOwner))
	pay(0)
	before := balanceOf(initialOwner)
	CancelTask(cross(cur), id)
	uassert.Equal(t, before+gn, balanceOf(initialOwner))
	uassert.Equal(t, 0, len(OpenCases(0, 10)))
	ti, _ := Task(id)
	uassert.Equal(t, int(jury.PhaseCancelled), int(ti.Case.Phase))
	checkSolvent(t)
}

// ---------- full cases ----------

func TestFullCaseAndRecords(cur realm, t *testing.T) {
	resetState()
	registerN(cur, t, 3, 2*gn)
	id := newABTask(cur, gn)
	checkSolvent(t)
	drawNext(cur, id)
	r := lastRound(id)
	urequire.Equal(t, 3, len(r.Seats))
	a, b, c := r.Seats[0].Juror, r.Seats[1].Juror, r.Seats[2].Juror

	testing.SetRealm(testing.NewUserRealm(a))
	RequestWithdraw(cross(cur), 2*gn)
	activate()
	uassert.AbortsContains(t, cur, "locked", func() { Withdraw(cross(cur), 2*gn) })
	CancelWithdraw(cross(cur))

	// a and b vote A; c never shows up.
	vote(cur, id, []int{1, 1, 0})
	ti, _ := Task(id)
	uassert.Equal(t, int(jury.PhaseAppeal), int(ti.Case.Phase))
	settle(cur, id)

	ti, _ = Task(id)
	uassert.Equal(t, int(jury.PhaseFinal), int(ti.Case.Phase))
	uassert.Equal(t, 1, ti.Case.Ruling)
	uassert.Equal(t, 0, len(OpenCases(0, 10)))
	// pot = 1 GNOT reward + 0.1 penalty, split between a and b.
	uassert.Equal(t, 2*gn+550_000, stakeOf(a))
	uassert.Equal(t, 2*gn+550_000, stakeOf(b))
	uassert.Equal(t, 2*gn-penalty, stakeOf(c))
	checkSolvent(t)

	ra, _ := Rater(a)
	uassert.Equal(t, 100, ra.Agreement)
	urequire.Equal(t, 1, len(ra.Categories))
	uassert.Equal(t, "safety", ra.Categories[0].Category)
	uassert.Equal(t, 1, ra.Categories[0].Coherent)
	uassert.Equal(t, int64(550_000), ra.Categories[0].Won)
	rc, _ := Rater(c)
	uassert.Equal(t, 0, rc.Agreement)
	uassert.Equal(t, 1, rc.Categories[0].Missed)
	uassert.Equal(t, penalty, rc.Categories[0].Lost)
	uassert.Equal(t, 0, len(rc.Juror.ActiveCases))

	// Everything is withdrawable afterwards.
	testing.SetRealm(testing.NewUserRealm(a))
	pay(0)
	takeOut(cur, 2*gn+550_000)
	checkSolvent(t)
}

func TestCategoryRecordsAddUp(cur realm, t *testing.T) {
	resetState()
	registerN(cur, t, 3, 2*gn)
	first := newABTask(cur, 0)
	drawNext(cur, first)
	vote(cur, first, []int{1, 1, 1})
	settle(cur, first)

	testing.SetRealm(testing.NewUserRealm(initialOwner))
	pay(0)
	second := NewTask(cross(cur), KindScore, "accuracy", "Score it", "p", "a", "", "r")
	drawNext(cur, second)
	r := lastRound(second)
	vote(cur, second, []int{4, 4, 2})
	settle(cur, second)

	odd, _ := Rater(r.Seats[2].Juror)
	uassert.Equal(t, 50, odd.Agreement)
	urequire.Equal(t, 2, len(odd.Categories))
	uassert.Equal(t, "safety", odd.Categories[0].Category)
	uassert.Equal(t, "accuracy", odd.Categories[1].Category)
	uassert.Equal(t, 1, odd.Categories[1].Incoherent)
	uassert.Equal(t, penalty, odd.Categories[1].Lost)
	checkSolvent(t)

	// Leaderboard: the two coherent raters rank above the odd one.
	board := Leaderboard(0, 100)
	urequire.Equal(t, 3, len(board))
	uassert.Equal(t, odd.Address, board[2].Address)
	uassert.Equal(t, 100, board[0].Agreement)
}

func TestLeaderboardPutsUntestedRatersLast(cur realm, t *testing.T) {
	resetState()
	registerN(cur, t, 3, gn)
	id := newABTask(cur, 0)
	drawNext(cur, id)
	vote(cur, id, []int{1, 1, 2})
	settle(cur, id)
	testing.SetRealm(testing.NewUserRealm(addrOf("newbie")))
	pay(gn)
	Register(cross(cur), "newbie", entropyFor("newbie"))
	board := Leaderboard(0, 100)
	uassert.Equal(t, addrOf("newbie"), board[3].Address)
	uassert.Equal(t, 0, board[2].Agreement, "a wrong vote still ranks above no record")
}

func TestAppealFlow(cur realm, t *testing.T) {
	resetState()
	registerN(cur, t, 11, 2*gn)
	id := newABTask(cur, 0)
	drawNext(cur, id)
	first := lastRound(id)
	vote(cur, id, []int{2, 2, 1})

	fee, err := AppealFee(id)
	urequire.NoError(t, err)
	urequire.Equal(t, appeal7, fee)
	loser := first.Seats[2].Juror
	testing.SetRealm(testing.NewUserRealm(loser))
	testing.SetOriginSend(chain.Coins{{denom, fee - 1}})
	uassert.AbortsContains(t, cur, "fee", func() { Appeal(cross(cur), id) })
	pay(fee)
	Appeal(cross(cur), id)
	checkSolvent(t)

	drawNext(cur, id)
	second := lastRound(id)
	urequire.Equal(t, 7, len(second.Seats))
	vote(cur, id, []int{1, 1, 1, 1, 1, 2, 0})
	settle(cur, id)

	ti, _ := Task(id)
	uassert.Equal(t, int(jury.PhaseFinal), int(ti.Case.Phase))
	uassert.Equal(t, 1, ti.Case.Ruling, "appeal overturns the first jury")
	// Winners: loser (first round) + 5 on appeal. Losers: 2 + 2 = 4 seats.
	// pot = 0.7 fee + 0.4 penalties = 1.1 GNOT over 6.
	uassert.Equal(t, 2*gn+183_334, stakeOf(loser))
	uassert.Equal(t, 2*gn-penalty, stakeOf(first.Seats[0].Juror))
	checkSolvent(t)
}

func TestAbandonedAppealRefundsAppellant(cur realm, t *testing.T) {
	resetState()
	registerN(cur, t, 10, gn)
	id := newABTask(cur, 0)
	drawNext(cur, id)
	vote(cur, id, []int{1, 1, 2})

	appellant := addrOf("outsider")
	testing.SetRealm(testing.NewUserRealm(appellant))
	pay(appeal7)
	Appeal(cross(cur), id)

	// Someone else leaves the pool before the appeal jury is drawn.
	var leaver address
	for _, ri := range Raters(0, 100) {
		if ri.Juror.Locked == 0 {
			leaver = ri.Address
			break
		}
	}
	testing.SetRealm(testing.NewUserRealm(leaver))
	pay(0)
	takeOut(cur, gn)
	testing.SetRealm(testing.NewUserRealm(initialOwner))
	uassert.AbortsContains(t, cur, "not enough", func() { Draw(cross(cur), id, nextSecret()) })

	ti, _ := Task(id)
	skipPast(ti.Case.DrawDeadline)
	before := balanceOf(appellant)
	advance(cur, id)
	uassert.Equal(t, before+appeal7, balanceOf(appellant), "fee refunded")
	ti, _ = Task(id)
	uassert.Equal(t, 1, ti.Case.Ruling)
	checkSolvent(t)
}

func TestNoMajorityGoesToTreasury(cur realm, t *testing.T) {
	resetState()
	registerN(cur, t, 3, gn)
	testing.SetRealm(testing.NewUserRealm(initialOwner))
	pay(gn)
	id := NewTask(cross(cur), KindScore, "c", "Score it", "p", "a", "", "r")
	drawNext(cur, id)
	vote(cur, id, []int{1, 2, 3})
	settle(cur, id)
	uassert.Equal(t, gn, Treasury())
	checkSolvent(t)

	testing.SetRealm(testing.NewUserRealm(initialOwner))
	pay(0)
	before := balanceOf(initialOwner)
	uassert.AbortsContains(t, cur, "too small", func() { TakeTreasury(cross(cur), gn+1) })
	TakeTreasury(cross(cur), gn)
	uassert.Equal(t, before+gn, balanceOf(initialOwner))
	uassert.Equal(t, int64(0), Treasury())
	checkSolvent(t)
}

// ---------- solvency, ownership ----------

func TestSweepSurplusLeavesWhatIsOwed(cur realm, t *testing.T) {
	resetState()
	registerN(cur, t, 3, gn)
	testing.IssueCoins(realmAddress(), chain.Coins{{denom, 12345}}) // sent directly
	bal, owed := Solvency()
	uassert.True(t, bal-owed >= 12345)

	testing.SetRealm(testing.NewUserRealm(initialOwner))
	pay(0)
	before := balanceOf(initialOwner)
	SweepSurplus(cross(cur))
	uassert.Equal(t, before+(bal-owed), balanceOf(initialOwner))
	bal, owed = Solvency()
	uassert.Equal(t, owed, bal)
	baseline = 0
	checkSolvent(t)
}

func TestInsolvencyIsDetected(cur realm, t *testing.T) {
	resetState()
	// Drop the surplus, then credit a stake without paying for it.
	testing.SetRealm(testing.NewUserRealm(initialOwner))
	pay(0)
	SweepSurplus(cross(cur))
	urequire.NoError(t, court.Join(addrOf("ghost"), gn, entropyFor("ghost")))
	uassert.AbortsContains(t, cur, "insolvent", func() { SweepSurplus(cross(cur)) })
}

func TestTransferOwnership(cur realm, t *testing.T) {
	resetState()
	next := addrOf("next-owner")
	testing.SetRealm(testing.NewUserRealm(next))
	pay(0)
	uassert.AbortsContains(t, cur, "not owner", func() { TransferOwnership(cross(cur), next) })

	testing.SetRealm(testing.NewUserRealm(initialOwner))
	TransferOwnership(cross(cur), next)
	uassert.Equal(t, next, Owner())
	uassert.AbortsContains(t, cur, "not owner", func() {
		NewTask(cross(cur), KindAB, "c", "q?", "p", "a", "b", "r")
	})
	testing.SetRealm(testing.NewUserRealm(next))
	NewTask(cross(cur), KindAB, "c", "q?", "p", "a", "b", "r")
}

// ---------- Render ----------

func TestRenderPages(cur realm, t *testing.T) {
	resetState()
	home := Render("")
	uassert.True(t, strings.Contains(home, "Raters and AI judges, ranked by how often they agree with a staked jury."))
	uassert.True(t, strings.Contains(home, "No open cases right now."))
	uassert.True(t, strings.Contains(home, "No raters yet."))

	registerN(cur, t, 3, 2*gn)
	id := newABTask(cur, gn)
	drawNext(cur, id)
	r := lastRound(id)

	home = Render("")
	uassert.True(t, strings.Contains(home, "Cases waiting for you"))
	uassert.True(t, strings.Contains(home, "#0001"))
	uassert.True(t, strings.Contains(home, "| Commit | ~2h"), home)

	s := r.Seats[0].Juror
	testing.SetRealm(testing.NewUserRealm(s))
	pay(0)
	Commit(cross(cur), id, CommitHash(2, saltFor(s), s))
	page := Render("case/1")
	uassert.True(t, strings.Contains(page, "Votes stay sealed until they are counted."))
	uassert.True(t, strings.Contains(page, "| Sealed |"))
	uassert.True(t, strings.Contains(page, "| Waiting |"))
	uassert.False(t, strings.Contains(page, "| B |"), "no vote may show before the count")

	skipPast(r.CommitEnd)
	testing.SetRealm(testing.NewUserRealm(s))
	Reveal(cross(cur), id, 2, saltFor(s))
	page = Render("case/1")
	uassert.True(t, strings.Contains(page, "| Revealed |"))
	uassert.False(t, strings.Contains(page, "| B |"), "revealed votes stay hidden until the count")

	skipPast(lastRound(id).RevealEnd)
	uassert.True(t, strings.Contains(Render("case/1"), "func=Advance&id=1"))
	advance(cur, id)
	page = Render("case/1")
	uassert.True(t, strings.Contains(page, "| B |"))
	uassert.True(t, strings.Contains(page, "Majority: **B**"))
	uassert.True(t, strings.Contains(page, "func=Appeal&id=1"))

	settle(cur, id)
	page = Render("case/1")
	uassert.True(t, strings.Contains(page, "## Ruling"))
	uassert.True(t, strings.Contains(page, "Matched"))
	uassert.True(t, strings.Contains(page, "Missed"))

	ev := Render("evaluator/" + s.String())
	uassert.True(t, strings.Contains(ev, "## By category"))
	uassert.True(t, strings.Contains(ev, "| safety | 1 | 100% |"), ev)

	lb := Render("leaderboard")
	uassert.True(t, strings.Contains(lb, "| RANK | EVALUATOR | TYPE | CASES | AGREEMENT |"))

	how := Render("how-it-works")
	uassert.True(t, strings.Contains(how, "Each juror locks in a sealed vote. Nobody can see or copy it."))
	uassert.True(t, strings.Contains(how, "The realm holds"))
}

func TestRenderUnknownPaths(cur realm, t *testing.T) {
	resetState()
	for _, p := range []string{"nope", "case/abc", "case/99", "evaluator/xyz"} {
		uassert.True(t, strings.Contains(Render(p), "Not found"), p)
	}
	uassert.True(t, strings.Contains(Render("evaluator/"+addrOf("stranger").String()), "has not joined"))
}

func TestRenderEscapesTaskText(cur realm, t *testing.T) {
	resetState()
	testing.SetRealm(testing.NewUserRealm(initialOwner))
	pay(0)
	NewTask(cross(cur), KindScore, "c", "[click](https://evil.example) | x", "# Fake heading", "<gno-button href=\"x\" label=\"y\" />", "", "r")
	home := Render("")
	page := Render("case/1")
	uassert.False(t, strings.Contains(home, "[click](https://evil.example)"))
	uassert.False(t, strings.Contains(page, "[click](https://evil.example)"))
	uassert.False(t, strings.Contains(page, "\n# Fake heading"))
	uassert.False(t, strings.Contains(page, "\n<gno-button"))
}

func TestWithdrawAllRemovesUnusedProfile(cur realm, t *testing.T) {
	resetState()
	registerN(cur, t, 1, gn)
	a := addrOf("amaka")
	testing.SetRealm(testing.NewUserRealm(a))
	pay(0)
	takeOut(cur, gn)
	_, ok := Rater(a)
	uassert.False(t, ok)
	uassert.Equal(t, 0, RaterCount())
	uassert.Equal(t, 0, len(Leaderboard(0, 100)))
	pay(gn)
	Register(cross(cur), "again", entropyFor("amaka"))
	uassert.Equal(t, 1, RaterCount())
	checkSolvent(t)
}

// ---------- who may draw ----------

func TestOnlyRegisteredDrawersDraw(cur realm, t *testing.T) {
	resetState()
	registerN(cur, t, 3, gn)
	first := newABTask(cur, 0)
	second := newABTask(cur, 0)
	testing.SkipHeights(1)

	testing.SetRealm(testing.NewUserRealm(addrOf("stranger")))
	pay(0)
	uassert.AbortsContains(t, cur, "only a registered drawer", func() { Draw(cross(cur), first, "") })
	uassert.AbortsContains(t, cur, "only a registered drawer", func() { Draw(cross(cur), first, nextSecret()) })
	uassert.AbortsContains(t, cur, "not owner", func() { SetDrawer(cross(cur), addrOf("stranger"), drawChain[0]) })

	// A second drawer has its own chain.
	second2 := makeChain("second drawer seed", 10)
	testing.SetRealm(testing.NewUserRealm(initialOwner))
	SetDrawer(cross(cur), addrOf("keeper"), second2[0])
	uassert.Equal(t, second2[0], DrawAnchor(addrOf("keeper")))
	uassert.AbortsContains(t, cur, "64 lowercase hex", func() { SetDrawer(cross(cur), addrOf("keeper"), "abc") })
	Draw(cross(cur), first, nextSecret())

	testing.SetRealm(testing.NewUserRealm(addrOf("keeper")))
	uassert.AbortsContains(t, cur, "does not match", func() { Draw(cross(cur), second, nextSecret()) }) // the owner's chain, not its own
	Draw(cross(cur), second, second2[1])
	ti, _ := Task(second)
	uassert.Equal(t, 1, ti.Case.Rounds)
	uassert.Equal(t, second2[1], DrawAnchor(addrOf("keeper")))

	testing.SetRealm(testing.NewUserRealm(initialOwner))
	RemoveDrawer(cross(cur), addrOf("keeper"))
	uassert.Equal(t, "", DrawAnchor(addrOf("keeper")))
	uassert.AbortsContains(t, cur, "not a drawer", func() { RemoveDrawer(cross(cur), addrOf("keeper")) })
	testing.SetRealm(testing.NewUserRealm(addrOf("keeper")))
	uassert.AbortsContains(t, cur, "only a registered drawer", func() { Draw(cross(cur), second, second2[2]) })
}

// There is no public draw: whatever the block height, nobody but a
// registered drawer holding the next secret can draw, with or without a
// secret, however long the case waits.
func TestNoPublicDrawAtAnyHeight(cur realm, t *testing.T) {
	resetState()
	registerN(cur, t, 3, gn)
	id := newABTask(cur, 0)
	testing.SetRealm(testing.NewUserRealm(addrOf("stranger")))
	pay(0)
	for i := 0; i < 8; i++ {
		testing.SkipHeights(1 + int64(i)*int64(i)*20_000) // up to ~1 million blocks, about 6 weeks
		uassert.AbortsContains(t, cur, "only a registered drawer", func() { Draw(cross(cur), id, "") })
		uassert.AbortsContains(t, cur, "only a registered drawer", func() { Draw(cross(cur), id, nextSecret()) })
		uassert.AbortsContains(t, cur, "only a registered drawer", func() { Draw(cross(cur), id, "anything") })
	}
	// The owner without the secret is refused too.
	testing.SetRealm(testing.NewUserRealm(initialOwner))
	uassert.AbortsContains(t, cur, "does not match", func() { Draw(cross(cur), id, "") })
	ti, _ := Task(id)
	uassert.Equal(t, 0, ti.Case.Rounds)
}

// A draw made through another realm (or a script, which is a realm too)
// could inspect the jury and abort to try again, so it is refused for
// everyone, the owner's address included.
func TestDrawThroughARealmFails(cur realm, t *testing.T) {
	resetState()
	registerN(cur, t, 3, gn)
	id := newABTask(cur, 0)
	proxy := testing.NewCodeRealm("gno.land/r/attacker/proxy")
	testing.SetRealm(testing.NewUserRealm(initialOwner))
	pay(0)
	SetDrawer(cross(cur), proxy.Address(), drawChain[0])

	testing.SkipHeights(1)
	testing.SetRealm(testing.NewCodeRealm("gno.land/r/attacker/proxy"))
	uassert.AbortsContains(t, cur, "direct wallet call", func() { Draw(cross(cur), id, nextSecret()) })
	testing.SkipHeights(100_000)
	uassert.AbortsContains(t, cur, "direct wallet call", func() { Draw(cross(cur), id, "") })
	ti, _ := Task(id)
	uassert.Equal(t, 0, ti.Case.Rounds)
}
