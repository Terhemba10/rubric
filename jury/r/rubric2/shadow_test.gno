package rubric

import (
	"testing"

	"gno.land/p/nt/uassert/v0"
	"gno.land/p/nt/urequire/v0"
	"gno.land/p/nym-rubric001/jury/v2"
)

// shadowSetup registers 5 experts and an AI judge (not an expert) and makes
// the judge the shadow judge.
func shadowSetup(cur realm) (experts []address, judge address) {
	resetState()
	experts = registerGroup(cur, "x", 5, 3*gn)
	for _, a := range experts {
		grant(cur, a, "medical")
	}
	judge = registerGroup(cur, "j", 1, 3*gn)[0]
	testing.SetRealm(testing.NewUserRealm(initialOwner))
	pay(0)
	MarkAI(cross(cur), judge, true, "Test model")
	SetShadowJudge(cross(cur), judge)
	activate()
	return
}

// medicalCase posts, approves and draws one medical case.
func medicalCase(cur realm) uint64 {
	id := postIn(cur, requester, "medical", KindAB, full)
	caseID := approve(cur, initialOwner, id)
	drawNext(cur, caseID)
	return caseID
}

func shadowCommit(cur realm, judge address, caseID uint64, v int) {
	testing.SetRealm(testing.NewUserRealm(judge))
	pay(0)
	ShadowCommit(cross(cur), caseID, CommitHash(v, saltFor(judge), judge))
}

func shadowReveal(cur realm, judge address, caseID uint64, v int) {
	testing.SetRealm(testing.NewUserRealm(judge))
	pay(0)
	ShadowReveal(cross(cur), caseID, v, saltFor(judge))
}

func shadowOfDomain(domain string) AIvsExperts {
	for _, s := range ShadowStats() {
		if s.Domain == domain {
			return s
		}
	}
	return AIvsExperts{Domain: domain}
}

func TestShadowJudgeSetup(cur realm, t *testing.T) {
	resetState()
	g := registerGroup(cur, "s", 2, 3*gn)
	testing.SetRealm(testing.NewUserRealm(g[0]))
	uassert.AbortsContains(t, cur, "owner", func() { SetShadowJudge(cross(cur), g[0]) })
	testing.SetRealm(testing.NewUserRealm(initialOwner))
	uassert.AbortsContains(t, cur, "labelled AI", func() { SetShadowJudge(cross(cur), g[0]) })
	MarkAI(cross(cur), g[0], true, "")
	SetShadowJudge(cross(cur), g[0])
	uassert.Equal(t, g[0], ShadowJudge())
	SetShadowJudge(cross(cur), "")
	uassert.Equal(t, address(""), ShadowJudge())
}

func TestShadowVoteDoesNotChangeTheRulingOrPayouts(cur realm, t *testing.T) {
	experts, judge := shadowSetup(cur)
	caseID := medicalCase(cur)
	for _, s := range lastRound(caseID).Seats {
		uassert.True(t, isIn(experts, s.Juror), "only experts are seated")
		uassert.True(t, s.Juror != judge)
	}
	stakeBefore := stakeOf(judge)
	shadowCommit(cur, judge, caseID, 2) // the judge disagrees with what the experts will say
	// Nobody else may shadow-vote, and only once, only in the commit phase.
	testing.SetRealm(testing.NewUserRealm(experts[0]))
	uassert.AbortsContains(t, cur, "only the shadow judge", func() {
		ShadowCommit(cross(cur), caseID, CommitHash(1, saltFor(experts[0]), experts[0]))
	})
	testing.SetRealm(testing.NewUserRealm(judge))
	uassert.AbortsContains(t, cur, "already committed", func() {
		ShadowCommit(cross(cur), caseID, CommitHash(1, saltFor(judge), judge))
	})
	// Before the case is settled the reveal is refused.
	uassert.AbortsContains(t, cur, "after the case is settled", func() {
		ShadowReveal(cross(cur), caseID, 2, saltFor(judge))
	})
	vote(cur, caseID, uniform(5, 1))
	testing.SetRealm(testing.NewUserRealm(judge))
	uassert.AbortsContains(t, cur, "after the case is settled", func() {
		ShadowReveal(cross(cur), caseID, 2, saltFor(judge))
	})
	settle(cur, caseID)
	ci, _ := court.Case(caseID)
	uassert.Equal(t, 1, ci.Ruling, "the shadow vote did not move the ruling")
	uassert.Equal(t, stakeBefore, stakeOf(judge), "no stake or reward for a shadow vote")
	r, _ := Rater(judge)
	uassert.Equal(t, 0, len(r.Categories), "the judge sat on no seat")

	// A wrong vote or salt does not reveal.
	testing.SetRealm(testing.NewUserRealm(judge))
	uassert.AbortsContains(t, cur, "does not match", func() { ShadowReveal(cross(cur), caseID, 1, saltFor(judge)) })
	uassert.AbortsContains(t, cur, "does not match", func() { ShadowReveal(cross(cur), caseID, 2, "another-salt-0123456789") })
	uassert.AbortsContains(t, cur, "salt must be", func() { ShadowReveal(cross(cur), caseID, 2, "short") })
	shadowReveal(cur, judge, caseID, 2)
	uassert.AbortsContains(t, cur, "already revealed", func() { ShadowReveal(cross(cur), caseID, 2, saltFor(judge)) })
	c, rv, v, ag := ShadowOf(caseID)
	uassert.True(t, c && rv)
	uassert.Equal(t, 2, v)
	uassert.False(t, ag)
	st := shadowOfDomain("medical")
	uassert.Equal(t, 1, st.Committed)
	uassert.Equal(t, 1, st.Revealed)
	uassert.Equal(t, 0, st.Agreed)
	checkSolvent(t)
}

func TestShadowAccuracyCountsUnrevealedAsMisses(cur realm, t *testing.T) {
	_, judge := shadowSetup(cur)
	// Case A: judge agrees.
	a := medicalCase(cur)
	shadowCommit(cur, judge, a, 1)
	vote(cur, a, uniform(5, 1))
	settle(cur, a)
	shadowReveal(cur, judge, a, 1)
	// Case B: judge commits, never reveals.
	b := medicalCase(cur)
	shadowCommit(cur, judge, b, 2)
	vote(cur, b, uniform(5, 1))
	settle(cur, b)
	// Case C: no shadow vote at all.
	c := medicalCase(cur)
	vote(cur, c, uniform(5, 2))
	settle(cur, c)
	st := shadowOfDomain("medical")
	uassert.Equal(t, 2, st.Committed)
	uassert.Equal(t, 1, st.Revealed)
	uassert.Equal(t, 1, st.Agreed, "accuracy is Agreed/Committed = 1 of 2")
	checkSolvent(t)
}

func TestShadowVotesAreOnlyForExpertsCasesInTheCommitPhase(cur realm, t *testing.T) {
	_, judge := shadowSetup(cur)
	// A general case: refused.
	id := postIn(cur, requester, "general", KindAB, full)
	g := approve(cur, initialOwner, id)
	testing.SetRealm(testing.NewUserRealm(judge))
	uassert.AbortsContains(t, cur, "only for experts-only", func() {
		ShadowCommit(cross(cur), g, CommitHash(1, saltFor(judge), judge))
	})
	// A medical case that is approved but not drawn yet: refused.
	mid := postIn(cur, requester, "medical", KindAB, full)
	m := approve(cur, initialOwner, mid)
	testing.SetRealm(testing.NewUserRealm(judge))
	uassert.AbortsContains(t, cur, "commit phase", func() {
		ShadowCommit(cross(cur), m, CommitHash(1, saltFor(judge), judge))
	})
	// After the commit phase ended: refused.
	drawNext(cur, m)
	skipPast(lastRound(m).CommitEnd)
	testing.SetRealm(testing.NewUserRealm(judge))
	uassert.AbortsContains(t, cur, "commit phase", func() {
		ShadowCommit(cross(cur), m, CommitHash(1, saltFor(judge), judge))
	})
	// A bad commitment length.
	m2 := medicalCase(cur)
	testing.SetRealm(testing.NewUserRealm(judge))
	uassert.AbortsContains(t, cur, "64 hex", func() { ShadowCommit(cross(cur), m2, "abc") })
	urequire.Equal(t, int(jury.PhaseCommit), int(func() jury.Phase { ci, _ := court.Case(m2); return ci.Phase }()))
}

func TestScoreShadowVoteWithinOnePointAgrees(cur realm, t *testing.T) {
	_, judge := shadowSetup(cur)
	id := postIn(cur, requester, "medical", KindScore, full)
	c := approve(cur, initialOwner, id)
	drawNext(cur, c)
	shadowCommit(cur, judge, c, 4) // ruling will be 5: one point off, still agrees
	vote(cur, c, uniform(5, 5))
	settle(cur, c)
	shadowReveal(cur, judge, c, 4)
	uassert.Equal(t, 1, shadowOfDomain("medical").Agreed)
	checkSolvent(t)
}
