package rubric

import (
	"testing"

	"gno.land/p/nt/uassert/v0"
	"gno.land/p/nt/urequire/v0"
)

func setAreas(cur realm, who address, areas string) {
	testing.SetRealm(testing.NewUserRealm(who))
	pay(0)
	SetAreas(cross(cur), areas)
}

func TestAreasValidation(cur realm, t *testing.T) {
	resetState()
	g := registerGroup(cur, "v", 1, 2*gn)
	testing.SetRealm(testing.NewUserRealm(addrOf("stranger")))
	uassert.AbortsContains(t, cur, "register", func() { SetAreas(cross(cur), "general") })
	testing.SetRealm(testing.NewUserRealm(g[0]))
	uassert.AbortsContains(t, cur, "unknown domain: astrology", func() { SetAreas(cross(cur), "general,astrology") })
	uassert.Equal(t, 0, len(AreasOf(g[0])))
	SetAreas(cross(cur), " general , coding,general ")
	uassert.Equal(t, 2, len(AreasOf(g[0])), "trimmed and de-duplicated")
	uassert.Equal(t, 1, areaSetters)
	SetAreas(cross(cur), "coding")
	uassert.Equal(t, 1, areaSetters)
	SetAreas(cross(cur), "")
	uassert.Equal(t, 0, len(AreasOf(g[0])))
	uassert.Equal(t, 0, areaSetters)
	r, _ := Rater(g[0])
	uassert.Equal(t, 0, len(r.Areas))
}

func TestRatersAreDrawnOnlyForTheirAreas(cur realm, t *testing.T) {
	resetState()
	pool := registerGroup(cur, "a", 10, 3*gn)
	activate()
	coders := pool[:5]
	for _, a := range coders {
		setAreas(cur, a, "coding")
	}
	open := pool[5:] // never chose: open to everything
	for i := 0; i < 5; i++ {
		id := postIn(cur, requester, "general", KindAB, full)
		caseID := approve(cur, initialOwner, id)
		drawNext(cur, caseID)
		for _, s := range lastRound(caseID).Seats {
			uassert.True(t, isIn(open, s.Juror), "a rater who chose only coding must not be drawn for general")
		}
		vote(cur, caseID, uniform(3, 1))
		settle(cur, caseID)
	}
	// Coding cases can seat both groups.
	sawCoder := false
	for i := 0; i < 6 && !sawCoder; i++ {
		id := postIn(cur, requester, "coding", KindAB, full)
		caseID := approve(cur, initialOwner, id)
		drawNext(cur, caseID)
		for _, s := range lastRound(caseID).Seats {
			if isIn(coders, s.Juror) {
				sawCoder = true
			}
		}
		vote(cur, caseID, uniform(3, 1))
		settle(cur, caseID)
	}
	uassert.True(t, sawCoder, "raters who chose coding are drawn for coding")
	checkSolvent(t)
}

func TestACaseWaitsWhenTooFewRatersChoseItsDomain(cur realm, t *testing.T) {
	resetState()
	pool := registerGroup(cur, "w", 6, 3*gn)
	activate()
	for _, a := range pool[:4] {
		setAreas(cur, a, "coding")
	}
	// general: only 2 raters are open to it, 3 are needed.
	id := postIn(cur, requester, "general", KindAB, full)
	caseID := approve(cur, initialOwner, id)
	testing.SkipHeights(1)
	testing.SetRealm(testing.NewUserRealm(initialOwner))
	pay(0)
	secret := nextSecret()
	uassert.AbortsContains(t, cur, "waiting for 1 more general raters", func() { Draw(cross(cur), caseID, secret) })
	uassert.Equal(t, secret, nextSecret(), "the drawer's secret was not used")
	// One more rater opens up to general: the case can be drawn.
	setAreas(cur, pool[0], "coding,general")
	drawNext(cur, caseID)
	for _, s := range lastRound(caseID).Seats {
		uassert.True(t, isIn([]address{pool[0], pool[4], pool[5]}, s.Juror))
	}
	checkSolvent(t)
}

func TestExpertsMustAlsoHaveChosenTheDomain(cur realm, t *testing.T) {
	resetState()
	pool := registerGroup(cur, "x", 7, 3*gn)
	for _, a := range pool[:6] {
		grant(cur, a, "medical")
	}
	activate()
	id := postIn(cur, requester, "medical", KindAB, full)
	caseID := approve(cur, initialOwner, id)
	uassert.Equal(t, 0, ExpertsWaiting(caseID), "6 experts, 5 needed")
	setAreas(cur, pool[0], "coding")
	setAreas(cur, pool[1], "coding")
	uassert.Equal(t, 1, ExpertsWaiting(caseID), "two experts opted out of medical")
	setAreas(cur, pool[0], "medical")
	uassert.Equal(t, 0, ExpertsWaiting(caseID))
	drawNext(cur, caseID)
	for _, s := range lastRound(caseID).Seats {
		uassert.True(t, s.Juror != pool[1], "an expert who opted out is not drawn")
		uassert.True(t, isIn(pool[:6], s.Juror))
	}
	urequire.Equal(t, 5, len(lastRound(caseID).Seats))
	checkSolvent(t)
}
