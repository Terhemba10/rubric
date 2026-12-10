package rubric

import (
	"testing"

	"gno.land/p/nt/uassert/v0"
	"gno.land/p/nym-rubric001/jury/v2"
)

func postRank(cur realm, who address, domain, c, d string, total int64) uint64 {
	testing.SetRealm(testing.NewUserRealm(who))
	pay(total)
	id := PostRank(cross(cur), domain, "Rank these replies", "A customer asks how to reset a password.", "Reply one", "Reply two", c, d, "Best is the clearest and safest.", 3, 0)
	pay(0)
	return id
}

func TestRankTaskEndToEnd(cur realm, t *testing.T) {
	resetState()
	registerGroup(cur, "r", 3, 3*gn)
	activate()
	id := postRank(cur, requester, "general", "Reply three", "", full)
	caseID := approve(cur, initialOwner, id)
	ti, _ := Task(caseID)
	uassert.Equal(t, KindRank, ti.Kind)
	uassert.Equal(t, "Reply three", ti.AnswerC)
	uassert.Equal(t, "", ti.AnswerD)
	uassert.Equal(t, 6, ti.Case.Options, "3 answers have 6 orderings")
	drawNext(cur, caseID)
	seats := lastRound(caseID).Seats
	vote(cur, caseID, []int{1, 1, 2}) // 0,1,2 twice and 0,2,1 once
	settle(cur, caseID)
	ci, _ := court.Case(caseID)
	uassert.Equal(t, 1, ci.Ruling)
	r0, _ := Rater(seats[0].Juror)
	r2, _ := Rater(seats[2].Juror)
	var g0, g2 CategoryStats
	for _, c := range r0.Categories {
		g0 = c
	}
	for _, c := range r2.Categories {
		g2 = c
	}
	uassert.Equal(t, 1, g0.Coherent)
	uassert.Equal(t, int64(2*gn)/2, g0.Won, "reward split by the two exact votes")
	uassert.Equal(t, 1, g2.Near, "one adjacent swap is near")
	uassert.Equal(t, int64(0), g2.Lost)
	checkSolvent(t)
}

func TestRankTaskWithFourAnswers(cur realm, t *testing.T) {
	resetState()
	registerGroup(cur, "f", 3, 3*gn)
	activate()
	id := postRank(cur, requester, "general", "Reply three", "Reply four", full)
	caseID := approve(cur, initialOwner, id)
	ti, _ := Task(caseID)
	uassert.Equal(t, 24, ti.Case.Options)
	drawNext(cur, caseID)
	want := jury.PermutationID([]int{2, 0, 3, 1})
	vote(cur, caseID, uniform(3, want))
	settle(cur, caseID)
	ci, _ := court.Case(caseID)
	uassert.Equal(t, want, ci.Ruling)
	checkSolvent(t)
}

func TestRankTaskIsChecked(cur realm, t *testing.T) {
	resetState()
	testing.SetRealm(testing.NewUserRealm(requester))
	pay(full)
	uassert.AbortsContains(t, cur, "answer C", func() {
		PostRank(cross(cur), "general", "q", "p", "a", "b", "", "", "r", 3, 0)
	})
	uassert.AbortsContains(t, cur, "use PostRank", func() {
		Post(cross(cur), KindRank, FormatText, "general", "q", "p", "a", "b", "r", "", "", "", "", 3, 0)
	})
}
