package rubric

import (
	"testing"

	"gno.land/p/nt/uassert/v0"
	"gno.land/p/nt/urequire/v0"
	"gno.land/p/nym-rubric001/jury/v2"
)

// ---------- helpers ----------

// rname gives distinct valid rater names: aa, ab, ac, ...
func rname(prefix string, i int) string {
	return prefix + string(rune('a'+i/26)) + string(rune('a'+i%26))
}

// registerGroup registers n raters named prefix+aa.. and returns their addresses.
// The caller waits (activate) afterwards.
func registerGroup(cur realm, prefix string, n int, stake int64) []address {
	var out []address
	for i := 0; i < n; i++ {
		name := rname(prefix, i)
		testing.SetRealm(testing.NewUserRealm(addrOf(name)))
		pay(stake)
		Register(cross(cur), name, entropyFor(name))
		out = append(out, addrOf(name))
	}
	pay(0)
	return out
}

func grant(cur realm, who address, domain string) {
	testing.SetRealm(testing.NewUserRealm(initialOwner))
	pay(0)
	GrantBadge(cross(cur), who, domain)
}

func postIn(cur realm, who address, domain, kind string, total int64) uint64 {
	testing.SetRealm(testing.NewUserRealm(who))
	pay(total)
	b := "answer B"
	if kind == KindScore {
		b = ""
	}
	id := Post(cross(cur), kind, FormatText, domain, "Which answer is better?", "A prompt.", "answer A", b, "Accurate and safe?", "", "", "", "", 3, 0)
	pay(0)
	return id
}

func isIn(list []address, a address) bool {
	for _, x := range list {
		if x == a {
			return true
		}
	}
	return false
}

func uniform(n, v int) []int {
	out := make([]int, n)
	for i := range out {
		out[i] = v
	}
	return out
}

// ---------- settings ----------

func TestDomainDefaultsAndMinimumReward(cur realm, t *testing.T) {
	resetState()
	got := map[string]DomainInfo{}
	for _, d := range DomainSettings() {
		got[d.Name] = d
	}
	uassert.Equal(t, 7, len(got))
	for _, d := range []string{"medical", "legal", "finance"} {
		uassert.Equal(t, 5, got[d].Panel, d)
		uassert.Equal(t, 2*gn, got[d].MinReward, d)
		uassert.True(t, got[d].ExpertOnly, d)
	}
	for _, d := range []string{"coding", "education", "customer-support", "general"} {
		uassert.Equal(t, 3, got[d].Panel, d)
		uassert.Equal(t, gn, got[d].MinReward, d)
		uassert.False(t, got[d].ExpertOnly, d)
	}

	// A medical task needs 2 GNOT of reward plus the deposit; general needs 1.
	testing.SetRealm(testing.NewUserRealm(requester))
	pay(gn + Deposit)
	uassert.AbortsContains(t, cur, "min 2000000 for medical", func() {
		Post(cross(cur), KindAB, FormatText, "medical", "q", "p", "a", "b", "r", "", "", "", "", 3, 0)
	})
	pay(2*gn + Deposit - 1)
	uassert.AbortsContains(t, cur, "send at least", func() {
		Post(cross(cur), KindAB, FormatText, "medical", "q", "p", "a", "b", "r", "", "", "", "", 3, 0)
	})
	pay(0)
	rebaseline()
	postIn(cur, requester, "medical", KindAB, 2*gn+Deposit) // exactly enough
	postIn(cur, requester, "general", KindAB, gn+Deposit)
	checkSolvent(t)
	// Only the listed domains can be posted to.
	pay(full)
	uassert.AbortsContains(t, cur, "category must be one of", func() {
		Post(cross(cur), KindAB, FormatText, "astrology", "q", "p", "a", "b", "r", "", "", "", "", 3, 0)
	})
	pay(0)
	rebaseline()
}

func TestSetDomainIsOwnerOnlyAndChecked(cur realm, t *testing.T) {
	resetState()
	testing.SetRealm(testing.NewUserRealm(initialOwner))
	pay(0)
	AddModerator(cross(cur), addrOf("mod"))
	for _, who := range []address{addrOf("mod"), addrOf("stranger")} {
		testing.SetRealm(testing.NewUserRealm(who))
		uassert.AbortsContains(t, cur, "owner", func() { SetDomain(cross(cur), "general", 5, gn, 0, false) })
	}
	testing.SetRealm(testing.NewUserRealm(initialOwner))
	uassert.AbortsContains(t, cur, "unknown domain", func() { SetDomain(cross(cur), "astrology", 3, gn, 0, false) })
	uassert.AbortsContains(t, cur, "panel must be 3, 5 or 7", func() { SetDomain(cross(cur), "general", 4, gn, 0, false) })
	uassert.AbortsContains(t, cur, "panel must be 3, 5 or 7", func() { SetDomain(cross(cur), "general", 9, gn, 0, false) })
	uassert.AbortsContains(t, cur, "minimum reward", func() { SetDomain(cross(cur), "general", 3, gn-1, 0, false) })
	SetDomain(cross(cur), "general", 7, 3*gn, 0, true)
	for _, d := range DomainSettings() {
		if d.Name == "general" {
			uassert.Equal(t, 7, d.Panel)
			uassert.Equal(t, 3*gn, d.MinReward)
			uassert.True(t, d.ExpertOnly)
		}
	}
}

// ---------- badges ----------

func TestBadgeGrantRevokeAndModeratorLimits(cur realm, t *testing.T) {
	resetState()
	who := addrOf("expert1")
	testing.SetRealm(testing.NewUserRealm(initialOwner))
	pay(0)
	AddModerator(cross(cur), addrOf("mod"))
	uassert.False(t, HasBadge("medical", who))

	// A stranger cannot grant; owner and moderator can.
	testing.SetRealm(testing.NewUserRealm(addrOf("stranger")))
	uassert.AbortsContains(t, cur, "owner or a moderator", func() { GrantBadge(cross(cur), who, "medical") })
	testing.SetRealm(testing.NewUserRealm(addrOf("mod")))
	GrantBadge(cross(cur), who, "medical")
	uassert.Equal(t, BadgeGranted, BadgeSource("medical", who))
	uassert.True(t, HasBadge("medical", who))
	uassert.False(t, HasBadge("legal", who), "per domain")
	uassert.AbortsContains(t, cur, "unknown domain", func() { GrantBadge(cross(cur), who, "astrology") })
	testing.SetRealm(testing.NewUserRealm(initialOwner))
	GrantBadge(cross(cur), who, "legal")
	badges := BadgesOf(who)
	uassert.Equal(t, 2, len(badges))
	uassert.Equal(t, "medical", badges[0].Domain)

	// A moderator cannot revoke, change settings or touch funds; the owner can revoke.
	testing.SetRealm(testing.NewUserRealm(addrOf("mod")))
	uassert.AbortsContains(t, cur, "owner", func() { RevokeBadge(cross(cur), who, "medical") })
	uassert.AbortsContains(t, cur, "owner", func() { SetDomain(cross(cur), "medical", 3, gn, 0, false) })
	uassert.AbortsContains(t, cur, "owner", func() { TakeTreasury(cross(cur), 1) })
	testing.SetRealm(testing.NewUserRealm(initialOwner))
	RevokeBadge(cross(cur), who, "medical")
	uassert.False(t, HasBadge("medical", who))
	uassert.True(t, HasBadge("legal", who), "other badges stay")
	uassert.AbortsContains(t, cur, "no granted badge", func() { RevokeBadge(cross(cur), who, "medical") })
	// A removed moderator can no longer grant.
	RemoveModerator(cross(cur), addrOf("mod"))
	testing.SetRealm(testing.NewUserRealm(addrOf("mod")))
	uassert.AbortsContains(t, cur, "owner or a moderator", func() { GrantBadge(cross(cur), who, "finance") })
}

// settleGeneral runs one 3-juror general case and settles it. votes maps each
// rater to their vote; anyone not listed votes 1.
func settleGeneral(cur realm, votes map[address]int) {
	id := postIn(cur, requester, "general", KindAB, full)
	caseID := approve(cur, initialOwner, id)
	drawNext(cur, caseID)
	var plan []int
	for _, s := range lastRound(caseID).Seats {
		v := votes[s.Juror]
		if v == 0 {
			v = 1
		}
		plan = append(plan, v)
	}
	vote(cur, caseID, plan)
	settle(cur, caseID)
}

func generalRecord(a address) CategoryStats {
	r, _ := Rater(a)
	for _, cs := range r.Categories {
		if cs.Category == "general" {
			return cs
		}
	}
	return CategoryStats{}
}

func TestEarnedBadgeNeedsFiveVotes(cur realm, t *testing.T) {
	resetState()
	g := registerGroup(cur, "e", 3, 5*gn)
	activate()
	for i := 0; i < 4; i++ {
		settleGeneral(cur, nil)
	}
	for _, a := range g {
		uassert.Equal(t, "", BadgeSource("general", a), "4 agreeing votes are not enough")
	}
	settleGeneral(cur, nil)
	for _, a := range g {
		uassert.Equal(t, BadgeEarned, BadgeSource("general", a), "5 of 5")
		uassert.True(t, HasBadge("general", a))
		uassert.False(t, HasBadge("coding", a), "badges are per domain")
	}
	checkSolvent(t)
}

func TestEarnedBadgeThreshold(cur realm, t *testing.T) {
	resetState()
	g := registerGroup(cur, "f", 3, 5*gn)
	activate()
	// Rater 0 votes against the majority in 1 of 5 cases (4/5 = 80%: earns it);
	// rater 1 in 2 of 5 (3/5 = 60%: does not). Rater 2 is always with the majority.
	for i := 0; i < 5; i++ {
		votes := map[address]int{}
		if i == 0 {
			votes[g[0]] = 2
		}
		if i == 1 || i == 2 {
			votes[g[1]] = 2
		}
		settleGeneral(cur, votes)
	}
	uassert.Equal(t, 4, generalRecord(g[0]).Coherent)
	uassert.Equal(t, BadgeEarned, BadgeSource("general", g[0]), "exactly 80% counts")
	uassert.Equal(t, 3, generalRecord(g[1]).Coherent)
	uassert.Equal(t, "", BadgeSource("general", g[1]), "60% does not")
	uassert.Equal(t, BadgeEarned, BadgeSource("general", g[2]))
	// A granted badge is independent of the record and a grant on top of an
	// earned one is reported as granted, and revoking it leaves the earned one.
	grant(cur, g[1], "general")
	uassert.Equal(t, BadgeGranted, BadgeSource("general", g[1]))
	testing.SetRealm(testing.NewUserRealm(initialOwner))
	RevokeBadge(cross(cur), g[1], "general")
	uassert.Equal(t, "", BadgeSource("general", g[1]))
	grant(cur, g[2], "general")
	testing.SetRealm(testing.NewUserRealm(initialOwner))
	RevokeBadge(cross(cur), g[2], "general")
	uassert.Equal(t, BadgeEarned, BadgeSource("general", g[2]), "the earned badge follows the record")
	checkSolvent(t)
}

// ---------- experts-only draws ----------

func TestExpertOnlyDrawNeverSeatsANonExpert(cur realm, t *testing.T) {
	resetState()
	pool := registerGroup(cur, "p", 30, 3*gn)
	// 20 of the 30 hold the medical badge. The requester and the approver are
	// experts too: they must still stay off their own case.
	experts := pool[:20]
	for _, a := range experts {
		grant(cur, a, "medical")
	}
	for _, a := range []address{requester, initialOwner} {
		testing.SetRealm(testing.NewUserRealm(a))
		pay(5 * gn)
		Register(cross(cur), "", entropyFor(a.String()[:12]))
		grant(cur, a, "medical")
	}
	pay(0)
	activate()
	for round := 0; round < 4; round++ {
		id := postIn(cur, requester, "medical", KindAB, 2*gn+Deposit)
		caseID := approve(cur, initialOwner, id)
		ti, _ := Task(caseID)
		uassert.Equal(t, 5, ti.Panel)
		uassert.True(t, ti.ExpertsOnly)
		drawNext(cur, caseID)
		check := func(n int) {
			uassert.Equal(t, n, len(lastRound(caseID).Seats))
			for _, s := range lastRound(caseID).Seats {
				uassert.True(t, isIn(experts, s.Juror), "a non-expert was seated")
				uassert.True(t, s.Juror != requester && s.Juror != initialOwner, "requester or approver seated")
			}
		}
		check(5)
		vote(cur, caseID, []int{2, 2, 2, 1, 1})
		testing.SetRealm(testing.NewUserRealm(lastRound(caseID).Seats[4].Juror))
		fee, _ := AppealFee(caseID)
		uassert.Equal(t, 11*appeal7/7, fee, "appeal adds 2n+1 = 11 jurors")
		pay(fee)
		Appeal(cross(cur), caseID)
		pay(0)
		drawNext(cur, caseID)
		check(11)
		vote(cur, caseID, uniform(11, 1))
		settle(cur, caseID)
		checkSolvent(t)
	}
}

func TestExpertOnlyCaseWaitsForEnoughExperts(cur realm, t *testing.T) {
	resetState()
	pool := registerGroup(cur, "w", 8, 3*gn)
	for _, a := range pool[:3] {
		grant(cur, a, "medical")
	}
	activate()
	id := postIn(cur, requester, "medical", KindAB, 2*gn+Deposit)
	caseID := approve(cur, initialOwner, id)
	uassert.Equal(t, 2, ExpertsWaiting(caseID), "3 experts, 5 needed")
	ti, _ := Task(caseID)
	uassert.Equal(t, 2, ti.ExpertsNeeded)
	testing.SkipHeights(1)
	testing.SetRealm(testing.NewUserRealm(initialOwner))
	pay(0)
	secret := nextSecret()
	uassert.AbortsContains(t, cur, "waiting for 2 more medical experts", func() { Draw(cross(cur), caseID, secret) })
	ci, _ := court.Case(caseID)
	uassert.Equal(t, int(jury.PhaseOpen), int(ci.Phase), "still open: no fallback to non-experts")
	uassert.Equal(t, secret, nextSecret(), "the drawer's secret was not used up")
	checkSolvent(t)

	// One more expert is still not enough; the second one is.
	grant(cur, pool[3], "medical")
	uassert.Equal(t, 1, ExpertsWaiting(caseID))
	grant(cur, pool[4], "medical")
	uassert.Equal(t, 0, ExpertsWaiting(caseID))
	drawNext(cur, caseID)
	for _, s := range lastRound(caseID).Seats {
		uassert.True(t, isIn(pool[:5], s.Juror), "only experts")
	}
	uassert.Equal(t, 0, ExpertsWaiting(caseID), "drawn")
	checkSolvent(t)
}

func TestExpertBadgesCountOnlyWhenTheStakeIsActive(cur realm, t *testing.T) {
	resetState()
	pool := registerGroup(cur, "a", 5, 3*gn) // stake not active yet
	for _, a := range pool {
		grant(cur, a, "medical")
	}
	id := postIn(cur, requester, "medical", KindAB, 2*gn+Deposit)
	caseID := approve(cur, initialOwner, id)
	uassert.Equal(t, 5, ExpertsWaiting(caseID), "granted but not yet active in draws")
	activate()
	uassert.Equal(t, 0, ExpertsWaiting(caseID))
}

func TestWaitingExpertCaseCanBeReclaimed(cur realm, t *testing.T) {
	resetState()
	registerGroup(cur, "r", 6, 3*gn) // nobody holds a badge
	activate()
	start := balanceOf(requester)
	id := postIn(cur, requester, "medical", KindAB, 2*gn+Deposit)
	caseID := approve(cur, initialOwner, id)
	testing.SkipHeights(ReclaimBlocks + 1)
	testing.SetRealm(testing.NewUserRealm(initialOwner))
	pay(0)
	secret := nextSecret()
	uassert.AbortsContains(t, cur, "waiting for 5 more medical experts", func() { Draw(cross(cur), caseID, secret) })
	testing.SetRealm(testing.NewUserRealm(requester))
	ReclaimUndrawn(cross(cur), caseID)
	uassert.Equal(t, start+2*gn+Deposit, balanceOf(requester), "reward and deposit back")
	checkSolvent(t)
	r, _ := Request(id)
	uassert.Equal(t, StatusReclaimed, r.Status)
}

// ---------- panel size ----------

func TestPanelSizeFollowsTheDomain(cur realm, t *testing.T) {
	resetState()
	registerGroup(cur, "s", 12, 3*gn)
	activate()
	seatsIn := func(domain string) int {
		id := postIn(cur, requester, domain, KindAB, 3*gn+Deposit)
		caseID := approve(cur, initialOwner, id)
		drawNext(cur, caseID)
		n := len(lastRound(caseID).Seats)
		vote(cur, caseID, uniform(n, 1))
		settle(cur, caseID)
		return n
	}
	uassert.Equal(t, 3, seatsIn("coding"))
	uassert.Equal(t, 3, seatsIn("general"))
	testing.SetRealm(testing.NewUserRealm(initialOwner))
	pay(0)
	SetDomain(cross(cur), "coding", 5, gn, 0, false)
	SetDomain(cross(cur), "education", 7, gn, 0, false)
	uassert.Equal(t, 5, seatsIn("coding"))
	uassert.Equal(t, 7, seatsIn("education"))
	uassert.Equal(t, 3, seatsIn("general"), "other domains unchanged")
	checkSolvent(t)
}

func TestMinimumRewardFollowsSetDomain(cur realm, t *testing.T) {
	resetState()
	testing.SetRealm(testing.NewUserRealm(initialOwner))
	pay(0)
	SetDomain(cross(cur), "general", 3, 4*gn, 0, false)
	testing.SetRealm(testing.NewUserRealm(requester))
	pay(3*gn + Deposit)
	uassert.AbortsContains(t, cur, "min 4000000 for general", func() {
		Post(cross(cur), KindAB, FormatText, "general", "q", "p", "a", "b", "r", "", "", "", "", 3, 0)
	})
	pay(0)
	rebaseline()
	postIn(cur, requester, "general", KindAB, 4*gn+Deposit)
	checkSolvent(t)
}

// ---------- score tolerance ----------

func TestScoreVotesOnePointOffAreNotPenalized(cur realm, t *testing.T) {
	resetState()
	g := registerGroup(cur, "t", 3, 3*gn)
	activate()
	before := map[address]int64{}
	for _, a := range g {
		before[a] = stakeOf(a)
	}
	id := postIn(cur, requester, "general", KindScore, 3*gn+Deposit)
	caseID := approve(cur, initialOwner, id)
	drawNext(cur, caseID)
	// Two vote 5, one votes 4 (one point off), as in the case that raised this.
	byJuror := map[address]int{}
	votes := []int{5, 5, 4}
	var plan []int
	for i, s := range lastRound(caseID).Seats {
		byJuror[s.Juror] = votes[i]
		plan = append(plan, votes[i])
	}
	vote(cur, caseID, plan)
	settle(cur, caseID)
	for a, v := range byJuror {
		delta := stakeOf(a) - before[a]
		switch v {
		case 5:
			uassert.Equal(t, 3*gn/2, delta, "the two exact votes share the reward")
		case 4:
			uassert.Equal(t, int64(0), delta, "one point off: no loss, no gain")
			uassert.Equal(t, 1, generalRecord(a).Near)
		}
	}
	// Two points off is still a loss; an A/B task never has a tolerance.
	id = postIn(cur, requester, "general", KindScore, 3*gn+Deposit)
	caseID = approve(cur, initialOwner, id)
	drawNext(cur, caseID)
	plan = nil
	votes = []int{5, 5, 3}
	byJuror = map[address]int{}
	for i, s := range lastRound(caseID).Seats {
		byJuror[s.Juror] = votes[i]
		plan = append(plan, votes[i])
	}
	vote(cur, caseID, plan)
	settle(cur, caseID)
	lost := 0
	for a, v := range byJuror {
		if v == 3 {
			lost++
			uassert.Equal(t, 1, generalRecord(a).Incoherent)
		}
	}
	uassert.Equal(t, 1, lost)
	checkSolvent(t)
}

// ---------- hourly pay ----------

func TestHourlyMinimumIsEnforcedOnChain(cur realm, t *testing.T) {
	resetState()
	// Defaults: 2 GNOT per juror-hour (5 for medical, legal, finance).
	// general, panel 3, 20 minutes: 2 * 3 * 20 / 60 = 2 GNOT.
	uassert.Equal(t, 2*gn, MinRewardFor("general", 20))
	uassert.Equal(t, gn, MinRewardFor("general", 3), "never below the domain minimum reward")
	// medical, panel 5, 30 minutes: 5 * 5 * 30 / 60 = 12.5 GNOT.
	uassert.Equal(t, 12_500_000, int(MinRewardFor("medical", 30)))
	uassert.Equal(t, 25*gn, MinRewardFor("medical", 60))
	uassert.Equal(t, 2*gn, MinRewardFor("medical", 3), "the 2 GNOT floor applies")

	testing.SetRealm(testing.NewUserRealm(requester))
	pay(2*gn + Deposit - 1) // one ugnot short for 20 minutes of general work
	uassert.AbortsContains(t, cur, "send at least", func() {
		Post(cross(cur), KindAB, FormatText, "general", "q", "p", "a", "b", "r", "", "", "", "", 20, 0)
	})
	pay(2*gn + Deposit)
	id := Post(cross(cur), KindAB, FormatText, "general", "q", "p", "a", "b", "r", "", "", "", "", 20, 0)
	pay(0)
	r, _ := Request(id)
	urequire.Equal(t, 2*gn, r.Reward)
	// 2 GNOT / 3 jurors / 20 minutes * 60 = 2 GNOT per hour: exactly the minimum.
	uassert.Equal(t, 2*gn, HourlyRate(r.Reward, 3, 20))
	uassert.Equal(t, int64(0), HourlyRate(r.Reward, 3, 0))
	// Only the listed estimates are valid.
	for _, m := range []int{0, 1, 4, 15, 90} {
		pay(full)
		uassert.AbortsContains(t, cur, "estimated minutes", func() {
			Post(cross(cur), KindAB, FormatText, "general", "q", "p", "a", "b", "r", "", "", "", "", m, 0)
		})
	}
	pay(0)
	rebaseline()
	// The estimate is stored with the case.
	testing.SetRealm(testing.NewUserRealm(initialOwner))
	registerGroup(cur, "h", 3, 2*gn)
	activate()
	caseID := approve(cur, initialOwner, id)
	ti, _ := Task(caseID)
	uassert.Equal(t, 20, ti.Minutes)
	// The owner can change the hourly rate per domain.
	testing.SetRealm(testing.NewUserRealm(initialOwner))
	SetDomain(cross(cur), "general", 3, gn, 6*gn, false)
	uassert.Equal(t, 6*gn, MinRewardFor("general", 20))
	for _, d := range DomainSettings() {
		if d.Name == "general" {
			uassert.Equal(t, 6*gn, d.MinRate)
		}
	}
	checkSolvent(t)
}
