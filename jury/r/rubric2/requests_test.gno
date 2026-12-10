package rubric

import (
	"strings"
	"testing"

	"gno.land/p/nt/uassert/v0"
	"gno.land/p/nt/urequire/v0"
	"gno.land/p/nym-rubric001/jury/v2"
)

var requester = addrOf("requester")

func post(cur realm, who address, total int64) uint64 {
	testing.SetRealm(testing.NewUserRealm(who))
	pay(total)
	id := Post(cross(cur), KindAB, FormatText, "general", "Which answer is more helpful?",
		"How do I stay safe in a new city?", "Use licensed taxis.", "Have fun.", "Is the advice accurate?", "", "", "", "", 3, 0)
	pay(0)
	return id
}

func approve(cur realm, who address, id uint64) uint64 {
	testing.SetRealm(testing.NewUserRealm(who))
	pay(0)
	return Approve(cross(cur), id)
}

// rebaseline forgets coins that tests paid in calls that then aborted.
func rebaseline() {
	_, owed := Solvency()
	baseline = balanceOf(realmAddress()) - owed
}

const full = 2*gn + Deposit // reward 2 GNOT

func TestPostHoldsRewardAndDeposit(cur realm, t *testing.T) {
	resetState()
	before := balanceOf(addrOf("requester"))
	id := post(cur, requester, full)
	checkSolvent(t)
	r, ok := Request(id)
	urequire.True(t, ok)
	uassert.Equal(t, StatusPending, r.Status)
	uassert.Equal(t, 2*gn, r.Reward)
	uassert.Equal(t, Deposit, r.Deposit)
	uassert.Equal(t, 2*gn, PendingRewards())
	uassert.Equal(t, Deposit, HeldDeposits())
	uassert.Equal(t, uint64(0), court.CaseCount(), "no case before approval")
	_ = before
	rebaseline() // the aborted payments below are credited to the test realm

	// Too little, wrong coins, queue bounds.
	testing.SetRealm(testing.NewUserRealm(requester))
	pay(MinReward + Deposit - 1)
	uassert.AbortsContains(t, cur, "send at least", func() {
		Post(cross(cur), KindAB, FormatText, "general", "q", "p", "a", "b", "r", "", "", "", "", 3, 0)
	})
	pay(0)
	uassert.AbortsContains(t, cur, "send ugnot", func() {
		Post(cross(cur), KindAB, FormatText, "general", "q", "p", "a", "b", "r", "", "", "", "", 3, 0)
	})
	pay(full)
	uassert.AbortsContains(t, cur, "category must be one of", func() {
		Post(cross(cur), KindAB, FormatText, "Bad Cat", "q", "p", "a", "b", "r", "", "", "", "", 3, 0)
	})
	pay(0)
	rebaseline()
	checkSolvent(t)
}

func TestApproveOpensACaseAndDepositReturnsAtDraw(cur realm, t *testing.T) {
	resetState()
	registerN(cur, t, 3, 2*gn)
	start := balanceOf(requester)
	id := post(cur, requester, full)
	testing.SetRealm(testing.NewUserRealm(addrOf("amaka")))
	pay(0)
	uassert.AbortsContains(t, cur, "only the owner or a moderator", func() { Approve(cross(cur), id) })

	caseID := approve(cur, initialOwner, id)
	checkSolvent(t)
	r, _ := Request(id)
	uassert.Equal(t, StatusApproved, r.Status)
	uassert.Equal(t, caseID, r.CaseID)
	uassert.Equal(t, initialOwner, r.DecidedBy)
	ti, ok := Task(caseID)
	urequire.True(t, ok)
	uassert.Equal(t, requester, ti.Requester)
	uassert.Equal(t, initialOwner, ti.Approver)
	uassert.Equal(t, 2*gn, ti.Case.Reward)
	uassert.Equal(t, Deposit, HeldDeposits(), "deposit stays until the draw")
	uassert.AbortsContains(t, cur, "not pending", func() {
		testing.SetRealm(testing.NewUserRealm(initialOwner))
		Approve(cross(cur), id)
	})

	drawNext(cur, caseID)
	checkSolvent(t)
	uassert.Equal(t, int64(0), HeldDeposits())
	uassert.Equal(t, start+Deposit, balanceOf(requester), "the deposit came back at the draw")
	vote(cur, caseID, []int{1, 1, 1})
	settle(cur, caseID)
	checkSolvent(t)
}

func TestRejectRefundsEverything(cur realm, t *testing.T) {
	resetState()
	start := balanceOf(requester)
	id := post(cur, requester, full)
	testing.SetRealm(testing.NewUserRealm(addrOf("amaka")))
	pay(0)
	uassert.AbortsContains(t, cur, "only the owner or a moderator", func() { Reject(cross(cur), id, false) })
	testing.SetRealm(testing.NewUserRealm(initialOwner))
	Reject(cross(cur), id, false)
	uassert.Equal(t, start+full, balanceOf(requester), "full refund")
	checkSolvent(t)
	r, _ := Request(id)
	uassert.Equal(t, StatusRejected, r.Status)
	uassert.AbortsContains(t, cur, "not pending", func() { Reject(cross(cur), id, false) })
	uassert.AbortsContains(t, cur, "not pending", func() { Approve(cross(cur), id) })
	uassert.Equal(t, int64(0), PendingRewards()+HeldDeposits())
}

func TestSpamRejectKeepsASmallFee(cur realm, t *testing.T) {
	resetState()
	start := balanceOf(requester)
	id := post(cur, requester, full)
	testing.SetRealm(testing.NewUserRealm(initialOwner))
	Reject(cross(cur), id, true)
	uassert.Equal(t, start+full-SpamFee, balanceOf(requester))
	uassert.Equal(t, SpamFee, FeesHeld())
	checkSolvent(t)
	testing.SetRealm(testing.NewUserRealm(addrOf("amaka")))
	uassert.AbortsContains(t, cur, "not owner", func() { TakeFees(cross(cur)) })
	testing.SetRealm(testing.NewUserRealm(initialOwner))
	before := balanceOf(initialOwner)
	TakeFees(cross(cur))
	uassert.Equal(t, before+SpamFee, balanceOf(initialOwner))
	uassert.Equal(t, int64(0), FeesHeld())
	checkSolvent(t)
}

func TestRequesterCanCancelOwnPending(cur realm, t *testing.T) {
	resetState()
	start := balanceOf(requester)
	id := post(cur, requester, full)
	testing.SetRealm(testing.NewUserRealm(addrOf("amaka")))
	pay(0)
	uassert.AbortsContains(t, cur, "not your pending", func() { CancelRequest(cross(cur), id) })
	testing.SetRealm(testing.NewUserRealm(requester))
	CancelRequest(cross(cur), id)
	uassert.Equal(t, start+full, balanceOf(requester))
	uassert.AbortsContains(t, cur, "not your pending", func() { CancelRequest(cross(cur), id) })
	checkSolvent(t)
}

func TestReportsAndHide(cur realm, t *testing.T) {
	resetState()
	id := post(cur, requester, full)
	testing.SetRealm(testing.NewUserRealm(initialOwner))
	uassert.AbortsContains(t, cur, "only reported", func() { Hide(cross(cur), id, true) })
	testing.SetRealm(testing.NewUserRealm(addrOf("lina")))
	Report(cross(cur), id)
	uassert.AbortsContains(t, cur, "already reported", func() { Report(cross(cur), id) })
	testing.SetRealm(testing.NewUserRealm(addrOf("joel")))
	Report(cross(cur), id)
	r, _ := Request(id)
	uassert.Equal(t, 2, r.Reports)
	testing.SetRealm(testing.NewUserRealm(addrOf("lina")))
	uassert.AbortsContains(t, cur, "only the owner or a moderator", func() { Hide(cross(cur), id, true) })
	testing.SetRealm(testing.NewUserRealm(initialOwner))
	Hide(cross(cur), id, true)
	r, _ = Request(id)
	uassert.True(t, r.Hidden)
	Hide(cross(cur), id, false)
	Hide(cross(cur), id, true)
	Reject(cross(cur), id, false) // a hidden one can still be decided (and refunded)
	checkSolvent(t)
	testing.SetRealm(testing.NewUserRealm(addrOf("zed")))
	uassert.AbortsContains(t, cur, "only pending", func() { Report(cross(cur), id) })
}

// ---------- moderators ----------

func TestModeratorCanOnlyReviewTasks(cur realm, t *testing.T) {
	resetState()
	registerN(cur, t, 3, 2*gn)
	mod := addrOf("moddy")
	testing.SetRealm(testing.NewUserRealm(addrOf("amaka")))
	pay(0)
	uassert.AbortsContains(t, cur, "not owner", func() { AddModerator(cross(cur), mod) })
	testing.SetRealm(testing.NewUserRealm(initialOwner))
	AddModerator(cross(cur), mod)
	uassert.Equal(t, 1, len(Moderators()))

	a := post(cur, requester, full)
	b := post(cur, requester, full)
	c := post(cur, requester, full)
	// Moderator approves one, rejects one, hides a reported one.
	caseID := approve(cur, mod, a)
	ti, _ := Task(caseID)
	uassert.Equal(t, mod, ti.Approver, "the approving moderator is recorded")
	testing.SetRealm(testing.NewUserRealm(mod))
	Reject(cross(cur), b, false)
	rb, _ := Request(b)
	uassert.Equal(t, mod, rb.DecidedBy)
	testing.SetRealm(testing.NewUserRealm(addrOf("lina")))
	Report(cross(cur), c)
	testing.SetRealm(testing.NewUserRealm(mod))
	Hide(cross(cur), c, true)
	checkSolvent(t)

	// Everything else stays closed to a moderator.
	owned := []func(){
		func() { AddModerator(cross(cur), addrOf("friend")) },
		func() { RemoveModerator(cross(cur), mod) },
		func() { SetDrawer(cross(cur), mod, drawChain[0]) },
		func() { RemoveDrawer(cross(cur), initialOwner) },
		func() { TakeFees(cross(cur)) },
		func() { TakeTreasury(cross(cur), 0) },
		func() { SweepSurplus(cross(cur)) },
		func() { CancelTask(cross(cur), caseID) },
		func() { MarkAI(cross(cur), addrOf("amaka"), true, "") },
		func() { TransferOwnership(cross(cur), mod) },
		func() {
			NewTask(cross(cur), KindAB, "safety", "q", "p", "a", "b", "r")
		},
	}
	for _, f := range owned {
		uassert.AbortsContains(t, cur, "owner", f)
	}

	// Removal is immediate.
	testing.SetRealm(testing.NewUserRealm(initialOwner))
	RemoveModerator(cross(cur), mod)
	uassert.AbortsContains(t, cur, "not a moderator", func() { RemoveModerator(cross(cur), mod) })
	d := post(cur, requester, full)
	testing.SetRealm(testing.NewUserRealm(mod))
	uassert.AbortsContains(t, cur, "only the owner or a moderator", func() { Approve(cross(cur), d) })
	uassert.AbortsContains(t, cur, "only the owner or a moderator", func() { Reject(cross(cur), d, false) })
	uassert.AbortsContains(t, cur, "only the owner or a moderator", func() { Hide(cross(cur), c, false) })
	checkSolvent(t)
}

// ---------- 3-day refund ----------

func TestReclaimUndrawn(cur realm, t *testing.T) {
	resetState()
	registerN(cur, t, 3, 2*gn)
	start := balanceOf(requester)
	id := post(cur, requester, full)
	caseID := approve(cur, initialOwner, id)

	testing.SetRealm(testing.NewUserRealm(requester))
	pay(0)
	uassert.AbortsContains(t, cur, "too early", func() { ReclaimUndrawn(cross(cur), caseID) })
	testing.SkipHeights(ReclaimBlocks - 2)
	uassert.AbortsContains(t, cur, "too early", func() { ReclaimUndrawn(cross(cur), caseID) }) // one block short
	testing.SetRealm(testing.NewUserRealm(addrOf("amaka")))
	testing.SkipHeights(1)
	uassert.AbortsContains(t, cur, "only the requester", func() { ReclaimUndrawn(cross(cur), caseID) })

	testing.SkipHeights(1)
	testing.SetRealm(testing.NewUserRealm(requester))
	ReclaimUndrawn(cross(cur), caseID)
	uassert.Equal(t, start+full, balanceOf(requester), "reward and deposit both back")
	checkSolvent(t)
	uassert.Equal(t, int64(0), HeldDeposits())
	ti, _ := Task(caseID)
	uassert.Equal(t, int(jury.PhaseCancelled), int(ti.Case.Phase))
	r, _ := Request(id)
	uassert.Equal(t, StatusReclaimed, r.Status)

	uassert.AbortsContains(t, cur, "nothing to reclaim", func() { ReclaimUndrawn(cross(cur), caseID) })
	// A drawer cannot draw a cancelled case.
	testing.SkipHeights(1)
	testing.SetRealm(testing.NewUserRealm(initialOwner))
	uassert.AbortsContains(t, cur, "phase", func() { Draw(cross(cur), caseID, nextSecret()) })
	checkSolvent(t)
}

func TestNoReclaimAfterADraw(cur realm, t *testing.T) {
	resetState()
	registerN(cur, t, 3, 2*gn)
	id := post(cur, requester, full)
	caseID := approve(cur, initialOwner, id)
	drawNext(cur, caseID)
	testing.SkipHeights(ReclaimBlocks + 10)
	testing.SetRealm(testing.NewUserRealm(requester))
	pay(0)
	uassert.AbortsContains(t, cur, "phase", func() { ReclaimUndrawn(cross(cur), caseID) })
	checkSolvent(t)
	// Posted-by-owner cases are not claimable by anyone.
	owned := newABTask(cur, 0)
	testing.SetRealm(testing.NewUserRealm(requester))
	uassert.AbortsContains(t, cur, "not a posted case", func() { ReclaimUndrawn(cross(cur), owned) })
}

// ---------- jury exclusion ----------

func TestRequesterAndApproverAreNeverOnTheJury(cur realm, t *testing.T) {
	resetState()
	registerN(cur, t, 11, 2*gn)
	// The requester and the approver are raters too, with the most stake.
	for _, a := range []address{requester, initialOwner} {
		testing.SetRealm(testing.NewUserRealm(a))
		pay(50 * gn)
		Register(cross(cur), "", entropyFor(a.String()[:12]))
	}
	pay(0)
	activate()
	for round := 0; round < 6; round++ {
		id := post(cur, requester, full)
		caseID := approve(cur, initialOwner, id)
		drawNext(cur, caseID)
		check := func() {
			for _, s := range lastRound(caseID).Seats {
				if s.Juror == requester || s.Juror == initialOwner {
					t.Fatalf("round %d: requester or approver seated", round)
				}
			}
		}
		check()
		vote(cur, caseID, []int{2, 2, 1})
		testing.SetRealm(testing.NewUserRealm(lastRound(caseID).Seats[2].Juror))
		fee, _ := AppealFee(caseID)
		pay(fee)
		Appeal(cross(cur), caseID)
		pay(0)
		drawNext(cur, caseID)
		urequire.Equal(t, 7, len(lastRound(caseID).Seats))
		check()
		vote(cur, caseID, []int{1, 1, 1, 1, 1, 1, 1})
		settle(cur, caseID)
		checkSolvent(t)
	}
}

func TestExcludedOnlyOnPostedCases(cur realm, t *testing.T) {
	resetState()
	registerN(cur, t, 3, 2*gn)
	// An owner-posted task has no exclusions: the owner, if a rater, can be drawn.
	testing.SetRealm(testing.NewUserRealm(initialOwner))
	pay(50 * gn)
	Register(cross(cur), "", entropyFor("owner0000000"))
	pay(0)
	activate()
	seated := false
	for i := 0; i < 8 && !seated; i++ {
		id := newABTask(cur, 0)
		drawNext(cur, id)
		for _, s := range lastRound(id).Seats {
			seated = seated || s.Juror == initialOwner
		}
		vote(cur, id, []int{1, 1, 1})
		settle(cur, id)
	}
	uassert.True(t, seated, "owner posts are not restricted")
}

// ---------- formats ----------

const sha = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef"

func postRaw(cur realm, kind, format, prompt, a, b, ia, sa, ib, sb string) {
	testing.SetRealm(testing.NewUserRealm(requester))
	pay(full)
	defer pay(0)
	Post(cross(cur), kind, format, "customer-support", "Which reply is better?", prompt, a, b, "Helpful and accurate?", ia, sa, ib, sb, 3, 0)
}

func TestChatAndImageTasks(cur realm, t *testing.T) {
	resetState()
	chat := "user: Hi\nassistant: Hello! How can I help?\nuser: What is 2+2?"
	postRaw(cur, KindAB, FormatChat, chat, "4", "5", "", "", "", "")
	postRaw(cur, KindScore, FormatChat, chat, "4", "", "", "", "", "")
	uassert.AbortsContains(t, cur, "starts with", func() { postRaw(cur, KindAB, FormatChat, "What is 2+2?", "4", "5", "", "", "", "") })
	uassert.AbortsContains(t, cur, "no images", func() {
		postRaw(cur, KindAB, FormatChat, chat, "4", "5", "https://example.com/a.png", sha, "", "")
	})
	uassert.AbortsContains(t, cur, "format must be", func() { postRaw(cur, KindAB, "video", chat, "4", "5", "", "", "", "") })
	long := "user: " + strings.Repeat("x", 2100)
	uassert.AbortsContains(t, cur, "prompt must be", func() { postRaw(cur, KindAB, FormatChat, long, "4", "5", "", "", "", "") })
	uassert.AbortsContains(t, cur, "prompt must be", func() { postRaw(cur, KindAB, FormatText, long, "4", "5", "", "", "", "") })

	// image tasks: one image scored or compared with a caption, or two images side by side
	postRaw(cur, KindScore, FormatImage, "Rate this image for the prompt 'a red fox in snow'.", "caption", "", "https://example.com/a.png", sha, "", "")
	postRaw(cur, KindAB, FormatImage, "Which image fits 'a red fox in snow' better?", "left", "right", "https://example.com/a.png", sha, "https://example.com/b.png", sha)
	uassert.AbortsContains(t, cur, "https", func() {
		postRaw(cur, KindScore, FormatImage, "p", "c", "", "http://example.com/a.png", sha, "", "")
	})
	uassert.AbortsContains(t, cur, "64 hex", func() {
		postRaw(cur, KindScore, FormatImage, "p", "c", "", "https://example.com/a.png", "abc", "", "")
	})
	uassert.AbortsContains(t, cur, "lowercase hex", func() {
		postRaw(cur, KindScore, FormatImage, "p", "c", "", "https://example.com/a.png", strings.ToUpper(sha), "", "")
	})
	uassert.AbortsContains(t, cur, "not allowed", func() {
		postRaw(cur, KindScore, FormatImage, "p", "c", "", "https://example.com/a b.png", sha, "", "")
	})
	uassert.AbortsContains(t, cur, "not allowed", func() {
		postRaw(cur, KindScore, FormatImage, "p", "c", "", "https://example.com/a.png)![x](https://evil", sha, "", "")
	})
	uassert.AbortsContains(t, cur, "A/B", func() {
		postRaw(cur, KindScore, FormatImage, "p", "c", "", "https://example.com/a.png", sha, "https://example.com/b.png", sha)
	})
	uassert.AbortsContains(t, cur, "no images", func() {
		postRaw(cur, KindAB, FormatText, "p", "a", "b", "https://example.com/a.png", sha, "", "")
	})
	rebaseline()
	checkSolvent(t)

	// An approved image task keeps its URLs and hashes for the website's hash check.
	registerN(cur, t, 3, 2*gn)
	r, _ := Request(RequestCount())
	caseID := approve(cur, initialOwner, r.ID)
	ti, _ := Task(caseID)
	uassert.Equal(t, FormatImage, ti.Format)
	uassert.Equal(t, sha, ti.ImageASha)
	uassert.Equal(t, "https://example.com/b.png", ti.ImageBURL)
}

// ---------- AI reasoning ----------

func TestReasoningShownOnlyAfterTheCount(cur realm, t *testing.T) {
	resetState()
	registerN(cur, t, 3, 2*gn)
	ai := addrOf("amaka")
	testing.SetRealm(testing.NewUserRealm(initialOwner))
	MarkAI(cross(cur), ai, true, "Gemini")
	id := newABTask(cur, 0)
	drawNext(cur, id)

	testing.SetRealm(testing.NewUserRealm(ai))
	pay(0)
	uassert.AbortsContains(t, cur, "after the count", func() { SetReasoning(cross(cur), id, "A is correct.") })
	vote(cur, id, []int{1, 1, 1})
	testing.SetRealm(testing.NewUserRealm(addrOf("tunde")))
	uassert.AbortsContains(t, cur, "only an AI judge", func() { SetReasoning(cross(cur), id, "A.") })
	testing.SetRealm(testing.NewUserRealm(ai))
	uassert.AbortsContains(t, cur, "1-", func() { SetReasoning(cross(cur), id, "") })
	uassert.AbortsContains(t, cur, "1-", func() { SetReasoning(cross(cur), id, strings.Repeat("x", 401)) })
	SetReasoning(cross(cur), id, "A is correct.")
	uassert.AbortsContains(t, cur, "already set", func() { SetReasoning(cross(cur), id, "again") })
	ti, _ := Task(id)
	uassert.Equal(t, "A is correct.", ti.Reasoning)
	uassert.Equal(t, ai, ti.ReasonBy)
}
