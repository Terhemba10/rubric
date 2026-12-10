package jury

import (
	"testing"

	"gno.land/p/nt/uassert/v0"
	"gno.land/p/nt/urequire/v0"
)

func rankConfig() Config {
	cfg := testConfig()
	cfg.MaxOptions = 24
	return cfg
}

func TestPermutationsRoundTrip(t *testing.T) {
	for k := 2; k <= 5; k++ {
		seen := map[string]bool{}
		for id := 1; id <= Factorial(k); id++ {
			p := PermutationOf(k, id)
			urequire.Equal(t, k, len(p))
			uassert.Equal(t, id, PermutationID(p), "inverse")
			key := ""
			for _, a := range p {
				key += string(rune('0' + a))
			}
			uassert.False(t, seen[key], "every ordering appears once")
			seen[key] = true
		}
		uassert.Equal(t, Factorial(k), len(seen))
	}
	uassert.Equal(t, 6, Factorial(3))
	uassert.Equal(t, 24, Factorial(4))
	uassert.Equal(t, "[0 1 2]", sprint(PermutationOf(3, 1)))
	uassert.Equal(t, "[2 1 0]", sprint(PermutationOf(3, 6)))
	uassert.Equal(t, "[1 0 2]", sprint(PermutationOf(3, 3)))
	uassert.True(t, PermutationOf(3, 0) == nil && PermutationOf(3, 7) == nil)
	uassert.Equal(t, 0, PermutationID([]int{0, 0, 1}))
	uassert.Equal(t, 0, PermutationID([]int{0, 3, 1}))
}

func sprint(p []int) string {
	s := "["
	for i, v := range p {
		if i > 0 {
			s += " "
		}
		s += string(rune('0' + v))
	}
	return s + "]"
}

func TestRankDistance(t *testing.T) {
	uassert.Equal(t, 0, RankDistance(3, 1, 1))
	uassert.Equal(t, 1, RankDistance(3, 1, 2), "one adjacent swap")
	uassert.Equal(t, 1, RankDistance(3, 1, 3))
	uassert.Equal(t, 2, RankDistance(3, 1, 4))
	uassert.Equal(t, 3, RankDistance(3, 1, 6), "reversed")
	uassert.Equal(t, 6, RankDistance(4, 1, 24), "reversed, 4 answers")
	uassert.Equal(t, RankDistance(4, 5, 17), RankDistance(4, 17, 5), "symmetric")
	uassert.Equal(t, -1, RankDistance(3, 0, 1))
}

func TestRankCaseSettings(t *testing.T) {
	c := newCourt(t, rankConfig())
	_, err := c.NewCaseWith(CaseOpts{Options: 2, Rank: 3})
	uassert.ErrorIs(t, err, ErrInvalidCase, "3 answers have 6 orderings")
	_, err = c.NewCaseWith(CaseOpts{Options: 6, Rank: 5})
	uassert.ErrorIs(t, err, ErrInvalidCase, "only 3 or 4 answers")
	_, err = c.NewCaseWith(CaseOpts{Options: 6, Rank: 3, Tolerance: 1})
	uassert.ErrorIs(t, err, ErrInvalidCase)
	_, err = c.NewCaseWith(CaseOpts{Options: 6, Rank: 3})
	uassert.NoError(t, err)
	_, err = c.NewCaseWith(CaseOpts{Options: 24, Rank: 4})
	uassert.NoError(t, err)
	_, err = c.NewCaseWith(CaseOpts{Options: 25, Rank: 0})
	uassert.ErrorIs(t, err, ErrInvalidOptions, "above the configured maximum")
}

func TestRankRulingIsTheBordaOrderAndPayoutsFollowDistance(t *testing.T) {
	l := &ledger{}
	c := newCourt(t, rankConfig())
	joinAll(t, c, l, names("k", 6), 1_000)
	skip(1)
	id, err := c.NewCaseWith(CaseOpts{Options: 6, Rank: 3, Reward: 300, Size: 5})
	urequire.NoError(t, err)
	l.in(300)
	skip(1)
	urequire.NoError(t, c.Draw(id))
	ss := seats(t, c, id, 0)
	// Three jurors say 0,1,2 (vote 1), one says 0,2,1 (vote 2: one swap away),
	// one says 2,1,0 (vote 6: reversed). Borda: answer 0 = 8, 1 = 4, 2 = 3.
	playRound(t, c, id, []int{1, 1, 1, 2, 6})
	_, _, err = c.Advance(id)
	urequire.NoError(t, err)
	set := finalizeCase(t, c, id)
	uassert.Equal(t, 1, set.Ruling, "the Borda order 0,1,2")
	var coherentSum int64
	for i := 0; i < 3; i++ {
		p := payoutOf(set, ss[i].Juror)
		uassert.Equal(t, int(ResultCoherent), int(p.Result))
		coherentSum += p.Delta
	}
	uassert.Equal(t, int64(400), coherentSum, "reward 300 plus the 100 penalty of the reversed vote")
	near := payoutOf(set, ss[3].Juror)
	uassert.Equal(t, int(ResultNear), int(near.Result), "one adjacent swap is near")
	uassert.Equal(t, int64(0), near.Delta)
	far := payoutOf(set, ss[4].Juror)
	uassert.Equal(t, int(ResultIncoherent), int(far.Result))
	uassert.Equal(t, int64(-100), far.Delta)
	checkSolvent(t, c, l)
}

func TestRankTieGivesNoRuling(t *testing.T) {
	l := &ledger{}
	c := newCourt(t, rankConfig())
	joinAll(t, c, l, names("k", 4), 1_000)
	skip(1)
	id, _ := c.NewCaseWith(CaseOpts{Options: 6, Rank: 3, Reward: 300})
	l.in(300)
	skip(1)
	urequire.NoError(t, c.Draw(id))
	ss := seats(t, c, id, 0)
	// 0,1,2 against 2,1,0: answers 0 and 1 both end on 2 points.
	playRound(t, c, id, []int{1, 6, 0})
	_, _, err := c.Advance(id)
	urequire.NoError(t, err)
	set := finalizeCase(t, c, id)
	uassert.Equal(t, 0, set.Ruling)
	uassert.Equal(t, int(ResultNeutral), int(payoutOf(set, ss[0].Juror).Result))
	uassert.Equal(t, int(ResultNeutral), int(payoutOf(set, ss[1].Juror).Result))
	uassert.Equal(t, int(ResultMissed), int(payoutOf(set, ss[2].Juror).Result))
	checkSolvent(t, c, l)
}

func TestRankFourAnswers(t *testing.T) {
	l := &ledger{}
	c := newCourt(t, rankConfig())
	joinAll(t, c, l, names("k", 5), 1_000)
	skip(1)
	id, _ := c.NewCaseWith(CaseOpts{Options: 24, Rank: 4, Reward: 300})
	l.in(300)
	skip(1)
	urequire.NoError(t, c.Draw(id))
	ss := seats(t, c, id, 0)
	want := PermutationID([]int{3, 1, 0, 2})
	adj := PermutationID([]int{3, 1, 2, 0})
	playRound(t, c, id, []int{want, want, adj})
	_, _, err := c.Advance(id)
	urequire.NoError(t, err)
	set := finalizeCase(t, c, id)
	uassert.Equal(t, want, set.Ruling)
	uassert.Equal(t, int(ResultNear), int(payoutOf(set, ss[2].Juror).Result))
	uassert.Equal(t, int64(150), payoutOf(set, ss[0].Juror).Delta)
	checkSolvent(t, c, l)
}
