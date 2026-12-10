package jury

import (
	"testing"

	"gno.land/p/nt/uassert/v0"
	"gno.land/p/nt/urequire/v0"
)

func TestCaseWithOwnPanelSize(t *testing.T) {
	cfg := testConfig()
	cfg.MaxRounds = 2
	c := newCourt(t, cfg)
	l := &ledger{}
	joinAll(t, c, l, names("j", 20), 1_000)
	skip(1)
	id, err := c.NewCaseWith(CaseOpts{Options: 2, Reward: 100, Size: 5})
	urequire.NoError(t, err)
	l.in(100)
	skip(1)
	urequire.NoError(t, c.Draw(id))
	uassert.Equal(t, 5, len(seats(t, c, id, 0)), "first panel is 5")
	next, _ := c.RoundSizeOf(id)
	uassert.Equal(t, 11, next, "an appeal adds 2n+1 = 11")
	fee, _ := c.AppealFee(id)
	uassert.Equal(t, int64(110), fee, "10 per juror x 11 jurors")
	// A case without Size keeps the court default.
	id2, _ := c.NewCase(2, 0)
	skip(1)
	urequire.NoError(t, c.Draw(id2))
	uassert.Equal(t, 3, len(seats(t, c, id2, 0)))
}

func TestInvalidCaseSettings(t *testing.T) {
	c := newCourt(t, testConfig())
	_, err := c.NewCaseWith(CaseOpts{Options: 2, Size: 4})
	uassert.ErrorIs(t, err, ErrInvalidCase, "even size")
	_, err = c.NewCaseWith(CaseOpts{Options: 2, Size: 51})
	uassert.ErrorIs(t, err, ErrInvalidCase, "more than the pool can ever hold")
	cfg := testConfig()
	cfg.MaxRounds, cfg.MaxJurors = 4, 100
	c4 := newCourt(t, cfg)
	_, err = c4.NewCaseWith(CaseOpts{Options: 2, Size: 33})
	uassert.ErrorIs(t, err, ErrInvalidCase, "33, 67, 135, 271 rounds exceed the 255 cap")
	_, err = c4.NewCaseWith(CaseOpts{Options: 2, Size: 31})
	uassert.NoError(t, err, "31, 63, 127, 255 fits")
	_, err = c.NewCaseWith(CaseOpts{Options: 2, Tolerance: 2})
	uassert.ErrorIs(t, err, ErrInvalidCase, "tolerance must be below the number of options")
	_, err = c.NewCaseWith(CaseOpts{Options: 2, Tolerance: -1})
	uassert.ErrorIs(t, err, ErrInvalidCase)
	_, err = c.NewCaseWith(CaseOpts{Options: 2, Size: 7})
	uassert.NoError(t, err, "7 -> 15 -> 31 is fine")
}

func TestRestrictedCaseNeedsAList(t *testing.T) {
	l := &ledger{}
	c := newCourt(t, testConfig())
	joinAll(t, c, l, names("j", 8), 1_000)
	skip(1)
	id, _ := c.NewCaseWith(CaseOpts{Options: 2, Restricted: true})
	skip(1)
	uassert.ErrorIs(t, c.Draw(id), ErrExpertsRequired, "plain Draw refuses")
	uassert.ErrorIs(t, c.DrawWithSecret(id, "s"), ErrExpertsRequired, "so does DrawWithSecret")
	uassert.ErrorIs(t, c.DrawAmong(id, "", nil), ErrInvalidSecret)
	// Fewer allowed than seats: the case waits, nothing changes.
	few := []address{addr("ja"), addr("jb")}
	uassert.ErrorIs(t, c.DrawAmong(id, "s", few), ErrNotEnoughJurors)
	n, _ := c.EligibleCount(id, few)
	uassert.Equal(t, 2, n)
	info, _ := c.Case(id)
	uassert.Equal(t, int(PhaseOpen), int(info.Phase), "still waiting for a draw")
	// A list entry that is not a registered juror does not count.
	withStranger := []address{addr("ja"), addr("jb"), addr("stranger")}
	uassert.ErrorIs(t, c.DrawAmong(id, "s", withStranger), ErrNotEnoughJurors)
	// A third eligible allowed juror is enough.
	three := []address{addr("ja"), addr("jb"), addr("jc")}
	urequire.NoError(t, c.DrawAmong(id, "s", three))
	// An unrestricted case now also honours a list when one is given (used
	// to prefer a pool such as appeal jurors); without a list it draws from
	// everyone. Changed from "ignores any list it is given" on purpose.
	skip(1)
	id2, _ := c.NewCase(2, 0)
	skip(1)
	uassert.ErrorIs(t, c.DrawAmong(id2, "s", few), ErrNotEnoughJurors, "a list that is too short is not ignored")
	urequire.NoError(t, c.DrawWithSecret(id2, "s"))
	uassert.Equal(t, 3, len(seats(t, c, id2, 0)), "no list: everyone is eligible")
}

func TestRestrictedDrawNeverSeatsAnOutsider(t *testing.T) {
	cfg := testConfig()
	cfg.MaxRounds = 2
	l := &ledger{}
	c := newCourt(t, cfg)
	all := names("p", 40)
	joinAll(t, c, l, all, 1_000)
	experts := map[string]bool{}
	var list []address
	for i, n := range all {
		if i%3 == 0 { // 14 experts out of 40
			experts[addr(n).String()] = true
			list = append(list, addr(n))
		}
	}
	skip(1)
	for round := 0; round < 25; round++ {
		id, err := c.NewCaseWith(CaseOpts{Options: 2, Restricted: true})
		urequire.NoError(t, err)
		skip(1)
		urequire.NoError(t, c.DrawAmong(id, "secret-"+string(rune('a'+round)), list))
		for _, s := range seats(t, c, id, 0) {
			uassert.True(t, experts[s.Juror.String()], "an outsider was seated")
		}
		// Appeal: 7 more jurors, again only from the list, none repeated.
		playRound(t, c, id, []int{1, 1, 2})
		_, _, err = c.Advance(id)
		urequire.NoError(t, err)
		fee, _ := c.AppealFee(id)
		uassert.ErrorIs(t, c.Appeal(id, addr("app"), fee), ErrExpertsRequired)
		urequire.NoError(t, c.AppealAmong(id, addr("app"), fee, list))
		l.in(fee)
		skip(1)
		urequire.NoError(t, c.DrawAmong(id, "appeal-secret", list))
		seen := map[string]bool{}
		for ri := 0; ri < 2; ri++ {
			for _, s := range seats(t, c, id, ri) {
				uassert.True(t, experts[s.Juror.String()], "an outsider was seated in an appeal")
				uassert.False(t, seen[s.Juror.String()], "a juror sat twice on one case")
				seen[s.Juror.String()] = true
			}
		}
		playRound(t, c, id, []int{1, 1, 1, 1, 1, 1, 1})
		_, fin, err := c.Advance(id)
		urequire.NoError(t, err)
		uassert.True(t, fin)
		checkSolvent(t, c, l)
	}
}

func TestRestrictedAppealWaitsWithoutEnoughExperts(t *testing.T) {
	cfg := testConfig()
	cfg.MaxRounds = 2
	l := &ledger{}
	c := newCourt(t, cfg)
	joinAll(t, c, l, names("p", 12), 1_000)
	list := []address{}
	for _, n := range names("p", 5) { // only 5 experts: enough for 3, not for 3+7
		list = append(list, addr(n))
	}
	skip(1)
	id, _ := c.NewCaseWith(CaseOpts{Options: 2, Restricted: true})
	skip(1)
	urequire.NoError(t, c.DrawAmong(id, "s", list))
	playRound(t, c, id, []int{1, 1, 2})
	_, _, _ = c.Advance(id)
	fee, _ := c.AppealFee(id)
	uassert.ErrorIs(t, c.AppealAmong(id, addr("app"), fee, list), ErrNotEnoughJurors)
}

func TestToleranceOnAScoreCase(t *testing.T) {
	l := &ledger{}
	c := newCourt(t, testConfig())
	joinAll(t, c, l, names("j", 5), 1_000)
	skip(1)
	id, err := c.NewCaseWith(CaseOpts{Options: 5, Reward: 300, Tolerance: 1})
	urequire.NoError(t, err)
	l.in(300)
	skip(1)
	urequire.NoError(t, c.Draw(id))
	ss := seats(t, c, id, 0)
	// Two vote 5 (the ruling), one votes 4 (one away).
	playRound(t, c, id, []int{5, 5, 4})
	_, _, err = c.Advance(id)
	urequire.NoError(t, err)
	set := finalizeCase(t, c, id)
	uassert.Equal(t, 5, set.Ruling)
	uassert.Equal(t, int64(150), payoutOf(set, ss[0].Juror).Delta, "reward split by the two exact votes")
	uassert.Equal(t, int64(150), payoutOf(set, ss[1].Juror).Delta)
	near := payoutOf(set, ss[2].Juror)
	uassert.Equal(t, int(ResultNear), int(near.Result))
	uassert.Equal(t, int64(0), near.Delta, "one point off: no loss, no gain")
	w, _ := c.Juror(ss[2].Juror)
	uassert.Equal(t, int64(1_000), w.Stake)
	uassert.Equal(t, int64(0), w.Locked)
	uassert.Equal(t, 1, w.Stats.Near)
	checkSolvent(t, c, l)
}

func TestToleranceStillPenalizesFarVotesAndMisses(t *testing.T) {
	l := &ledger{}
	c := newCourt(t, testConfig())
	joinAll(t, c, l, names("j", 6), 1_000)
	skip(1)
	id, _ := c.NewCaseWith(CaseOpts{Options: 5, Reward: 300, Tolerance: 1, Size: 5})
	l.in(300)
	skip(1)
	urequire.NoError(t, c.Draw(id))
	ss := seats(t, c, id, 0)
	// 5, 5, 5 rule; 4 is near; 2 is far (-100); one seat never reveals (-100).
	playRound(t, c, id, []int{5, 5, 5, 4, 2})
	_, _, _ = c.Advance(id)
	set := finalizeCase(t, c, id)
	uassert.Equal(t, 5, set.Ruling)
	// pot = 300 + 100 (far) = 400 / 3 exact = 133 r1
	var gain, lost int64
	for _, s := range ss {
		p := payoutOf(set, s.Juror)
		if p.Delta > 0 {
			gain += p.Delta
		} else {
			lost += p.Delta
		}
	}
	uassert.Equal(t, int64(400), gain, "no dust")
	uassert.Equal(t, int64(-100), lost, "only the far vote loses")
	uassert.Equal(t, int(ResultIncoherent), int(payoutOf(set, ss[4].Juror).Result))
	uassert.Equal(t, int(ResultNear), int(payoutOf(set, ss[3].Juror).Result))
	checkSolvent(t, c, l)
}

func TestNoToleranceMeansExactMatchOnly(t *testing.T) {
	l := &ledger{}
	c := newCourt(t, testConfig())
	joinAll(t, c, l, names("j", 3), 1_000)
	skip(1)
	id, _ := c.NewCaseWith(CaseOpts{Options: 5, Reward: 300})
	l.in(300)
	skip(1)
	urequire.NoError(t, c.Draw(id))
	ss := seats(t, c, id, 0)
	playRound(t, c, id, []int{5, 5, 4})
	_, _, _ = c.Advance(id)
	set := finalizeCase(t, c, id)
	uassert.Equal(t, int(ResultIncoherent), int(payoutOf(set, ss[2].Juror).Result), "default behaviour unchanged")
}

// ---------- suspended jurors and preferred pools ----------

func TestBarredJurorIsNeverDrawn(t *testing.T) {
	l := &ledger{}
	c := newCourt(t, testConfig())
	all := names("b", 8)
	joinAll(t, c, l, all, 1_000)
	skip(1)
	urequire.NoError(t, c.SetBarred(addr(all[0]), true))
	uassert.True(t, c.IsBarred(addr(all[0])))
	for i := 0; i < 2; i++ {
		id, err := c.NewCaseWith(CaseOpts{Options: 2})
		urequire.NoError(t, err)
		skip(1)
		urequire.NoError(t, c.DrawWithSecret(id, "secret-"+string(rune(97+i))))
		for _, s := range seats(t, c, id, 0) {
			uassert.True(t, s.Juror != addr(all[0]), "a barred juror must not be seated")
		}
	}
	urequire.NoError(t, c.SetBarred(addr(all[0]), false))
	uassert.False(t, c.IsBarred(addr(all[0])))
}

func TestPreferredPoolAppliesToAnOrdinaryCase(t *testing.T) {
	l := &ledger{}
	c := newCourt(t, testConfig())
	all := names("q", 12)
	joinAll(t, c, l, all, 1_000)
	var pool []address
	in := map[string]bool{}
	for _, n := range all[:6] {
		pool = append(pool, addr(n))
		in[addr(n).String()] = true
	}
	skip(1)
	id, err := c.NewCaseWith(CaseOpts{Options: 2})
	urequire.NoError(t, err)
	n, err := c.EligibleCount(id, pool)
	urequire.NoError(t, err)
	uassert.Equal(t, 6, n, "the list narrows the count even on an ordinary case")
	skip(1)
	urequire.NoError(t, c.DrawAmong(id, "secret-x", pool))
	for _, s := range seats(t, c, id, 0) {
		uassert.True(t, in[s.Juror.String()], "seated juror must come from the preferred pool")
	}
}
