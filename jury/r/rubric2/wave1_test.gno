package rubric

import (
	"strconv"
	"strings"
	"testing"

	"gno.land/p/nt/uassert/v0"
	"gno.land/p/nt/urequire/v0"
	"gno.land/p/nym-rubric001/jury/v2"
)

// playCase posts, approves, draws, votes and settles one case in domain.
// dissenter (if not "") votes 2 while everyone else votes 1.
func playCase(cur realm, domain string, dissenter address) uint64 {
	id := postIn(cur, requester, domain, KindAB, full)
	caseID := approve(cur, initialOwner, id)
	drawNext(cur, caseID)
	var plan []int
	for _, s := range lastRound(caseID).Seats {
		if dissenter != "" && s.Juror == dissenter {
			plan = append(plan, 2)
		} else {
			plan = append(plan, 1)
		}
	}
	vote(cur, caseID, plan)
	settle(cur, caseID)
	return caseID
}

// ---------- provisional badges and automatic withdrawal ----------

func TestGrantedBadgeIsProvisionalUntilTheRecordConfirmsIt(cur realm, t *testing.T) {
	resetState()
	pool := registerGroup(cur, "p", 5, 3*gn)
	for _, a := range pool {
		grant(cur, a, "medical")
	}
	activate()
	uassert.Equal(t, "provisional", BadgeLevel("medical", pool[0]))
	uassert.Equal(t, "", BadgeLevel("legal", pool[0]))
	for i := 0; i < 4; i++ {
		playCase(cur, "medical", "")
	}
	uassert.Equal(t, "provisional", BadgeLevel("medical", pool[0]), "4 counted votes are not enough")
	playCase(cur, "medical", "")
	uassert.Equal(t, "expert", BadgeLevel("medical", pool[0]), "5 counted votes with full agreement confirm it")
	bs := BadgesOf(pool[0])
	urequire.Equal(t, 1, len(bs))
	uassert.Equal(t, "granted", bs[0].Source)
	uassert.Equal(t, "expert", bs[0].Level)
	uassert.Equal(t, "expert", LevelOf(pool[0]))
	checkSolvent(t)
}

func TestBadgeIsWithdrawnWhenAccuracyFallsAndCanBeRegranted(cur realm, t *testing.T) {
	resetState()
	pool := registerGroup(cur, "r", 5, 3*gn)
	for _, a := range pool {
		grant(cur, a, "medical")
	}
	activate()
	target := pool[0]
	// 5 agreeing votes, then 4 disagreeing ones: 9 counted, no withdrawal yet.
	for i := 0; i < 5; i++ {
		playCase(cur, "medical", "")
	}
	for i := 0; i < 4; i++ {
		playCase(cur, "medical", target)
		uassert.True(t, HasBadge("medical", target), "the window is not full yet")
	}
	ag, of := WindowOf(target, "medical")
	uassert.Equal(t, 5, ag)
	uassert.Equal(t, 9, of)
	// The 10th counted vote disagrees too: 5 of 10 = 50% < 60%.
	playCase(cur, "medical", target)
	uassert.False(t, HasBadge("medical", target), "badge withdrawn automatically")
	uassert.True(t, WasAutoRevoked(target, "medical"))
	uassert.Equal(t, "", BadgeSource("medical", target))
	// The others keep theirs; the pool is now short of the 5 a medical panel needs.
	for _, a := range pool[1:] {
		uassert.True(t, HasBadge("medical", a))
	}
	id := postIn(cur, requester, "medical", KindAB, full)
	caseID := approve(cur, initialOwner, id)
	uassert.Equal(t, 1, ExpertsWaiting(caseID))
	// Only the owner can restore it, with a fresh window.
	grant(cur, target, "medical")
	uassert.False(t, WasAutoRevoked(target, "medical"))
	uassert.True(t, HasBadge("medical", target))
	_, of = WindowOf(target, "medical")
	uassert.Equal(t, 0, of)
	uassert.Equal(t, 0, ExpertsWaiting(caseID))
	checkSolvent(t)
}

func TestAnEarnedBadgeIsWithdrawnToo(cur realm, t *testing.T) {
	resetState()
	g := registerGroup(cur, "e", 3, 5*gn)
	activate()
	target := g[0]
	// A long, good record: 40 counted votes in general, all agreeing.
	r := getRater(target)
	r.cats = append(r.cats, &catRecord{category: "general", seats: 40, coherent: 40, histN: AutoRevokeWindow, hist: 1<<AutoRevokeWindow - 1})
	uassert.Equal(t, "earned", BadgeSource("general", target))
	// Then five disagreeing votes in a row (all 3 raters sit every case).
	for i := 0; i < 5; i++ {
		playCase(cur, "general", target)
	}
	// Overall record: 40 of 45 agree (89%), so the record alone still qualifies,
	// but the last 10 votes agreed only 5 times: withdrawn.
	uassert.True(t, recordConfirmed("general", target), "the long record alone would still qualify")
	uassert.Equal(t, "", BadgeSource("general", target), "an earned badge is withdrawn too")
	uassert.True(t, WasAutoRevoked(target, "general"))
	checkSolvent(t)
}

// ---------- quiz ----------

func fillBank(cur realm, domain string, n int) {
	testing.SetRealm(testing.NewUserRealm(initialOwner))
	pay(0)
	for i := 0; i < n; i++ {
		AddQuestion(cross(cur), domain, "Question number "+strconv.Itoa(i)+"?", "first|second|third", AnswerHash(domain, i, i%3))
	}
}

func rightAnswers(who address, domain string, wrong int) string {
	var out []string
	for i, q := range QuizFor(who, domain) {
		a := q.ID % 3
		if i < wrong {
			a = (a + 1) % 3
		}
		out = append(out, strconv.Itoa(a))
	}
	return strings.Join(out, ",")
}

func TestQuizGrantsAProvisionalBadgeAtEightOfTen(cur realm, t *testing.T) {
	resetState()
	g := registerGroup(cur, "q", 3, 2*gn)
	testing.SetRealm(testing.NewUserRealm(g[0]))
	uassert.AbortsContains(t, cur, "owner", func() {
		AddQuestion(cross(cur), "coding", "What does 2+2 give?", "3|4", AnswerHash("coding", 0, 1))
	})
	uassert.AbortsContains(t, cur, "no quiz yet", func() { SubmitQuiz(cross(cur), "coding", "0,0,0,0,0,0,0,0,0,0") })
	fillBank(cur, "coding", 12)
	uassert.Equal(t, 12, QuestionCount("coding"))
	qs := QuizFor(g[0], "coding")
	urequire.Equal(t, QuizSize, len(qs))
	seen := map[int]bool{}
	for _, q := range qs {
		uassert.False(t, seen[q.ID], "distinct questions")
		seen[q.ID] = true
	}
	testing.SetRealm(testing.NewUserRealm(addrOf("stranger")))
	uassert.AbortsContains(t, cur, "register", func() { SubmitQuiz(cross(cur), "coding", rightAnswers(g[0], "coding", 0)) })

	// 7 right: fails. 8 right: passes.
	testing.SetRealm(testing.NewUserRealm(g[0]))
	uassert.AbortsContains(t, cur, "answers separated", func() { SubmitQuiz(cross(cur), "coding", "0,1") })
	uassert.AbortsContains(t, cur, "option number", func() { SubmitQuiz(cross(cur), "coding", "x,0,0,0,0,0,0,0,0,0") })
	uassert.False(t, SubmitQuiz(cross(cur), "coding", rightAnswers(g[0], "coding", 3)), "7 of 10 is not enough")
	uassert.Equal(t, "", BadgeSource("coding", g[0]))
	st := QuizStatusOf(g[0], "coding")
	uassert.Equal(t, 1, st.Fails)
	uassert.True(t, st.NextAttempt > 0)
	uassert.AbortsContains(t, cur, "wait until block", func() { SubmitQuiz(cross(cur), "coding", rightAnswers(g[0], "coding", 0)) })
	testing.SkipHeights(QuizCooldown + 1)
	uassert.True(t, SubmitQuiz(cross(cur), "coding", rightAnswers(g[0], "coding", 2)), "8 of 10 passes")
	uassert.Equal(t, "quiz", BadgeSource("coding", g[0]))
	uassert.Equal(t, "provisional", BadgeLevel("coding", g[0]))
	uassert.Equal(t, LevelExpert, LevelOf(g[0]))
	uassert.AbortsContains(t, cur, "already hold", func() { SubmitQuiz(cross(cur), "coding", rightAnswers(g[0], "coding", 0)) })
	// The owner can still take it away.
	testing.SetRealm(testing.NewUserRealm(initialOwner))
	RevokeBadge(cross(cur), g[0], "coding")
	uassert.Equal(t, "", BadgeSource("coding", g[0]))
}

func TestQuizLimitsGuessing(cur realm, t *testing.T) {
	resetState()
	g := registerGroup(cur, "g", 1, 2*gn)
	fillBank(cur, "education", 10)
	me := g[0]
	testing.SetRealm(testing.NewUserRealm(me))
	for i := 0; i < QuizMaxFails; i++ {
		uassert.False(t, SubmitQuiz(cross(cur), "education", rightAnswers(me, "education", 10)))
		testing.SkipHeights(QuizCooldown + 1)
	}
	st := QuizStatusOf(me, "education")
	uassert.True(t, st.Locked, "three failures lock the domain")
	uassert.AbortsContains(t, cur, "locked until block", func() { SubmitQuiz(cross(cur), "education", rightAnswers(me, "education", 0)) })
	testing.SkipHeights(QuizLock + 1)
	uassert.True(t, SubmitQuiz(cross(cur), "education", rightAnswers(me, "education", 0)), "after the lock a clean attempt passes")
}

func TestQuizDoesNotStoreAnswersInPlainText(cur realm, t *testing.T) {
	resetState()
	fillBank(cur, "legal", 10)
	for _, q := range questionBank["legal"] {
		uassert.Equal(t, 64, len(q.hash))
		uassert.False(t, strings.Contains(q.text+q.options, q.hash))
		for _, a := range []string{"0", "1", "2"} {
			uassert.True(t, q.hash != a)
		}
	}
	// A rater whose badge was withdrawn for accuracy cannot just retake the quiz.
	g := registerGroup(cur, "w", 1, 2*gn)
	autoRevoked[badgeKey("legal", g[0])] = true
	testing.SetRealm(testing.NewUserRealm(g[0]))
	uassert.AbortsContains(t, cur, "withdrawn for low accuracy", func() { SubmitQuiz(cross(cur), "legal", rightAnswers(g[0], "legal", 0)) })
}

// ---------- projects ----------

func TestProjectGuidelinesShowOnTheCase(cur realm, t *testing.T) {
	resetState()
	testing.SetRealm(testing.NewUserRealm(requester))
	pay(0)
	uassert.AbortsContains(t, cur, "title", func() { NewProject(cross(cur), "ab", "x") })
	uassert.AbortsContains(t, cur, "1000", func() { NewProject(cross(cur), "Valid title", strings.Repeat("g", 1001)) })
	guide := strings.Repeat("g", 1000)
	pid := NewProject(cross(cur), "Support replies, week 1", guide)
	urequire.Equal(t, uint64(1), pid)
	p, ok := ProjectOf(pid)
	urequire.True(t, ok)
	uassert.Equal(t, guide, p.Guidelines)
	uassert.Equal(t, 1, len(ProjectsOf(requester)))

	// Somebody else's project cannot be used.
	other := addrOf("other")
	testing.SetRealm(testing.NewUserRealm(other))
	pay(full)
	uassert.AbortsContains(t, cur, "not yours", func() {
		Post(cross(cur), KindAB, FormatText, "general", "q", "p", "a", "b", "r", "", "", "", "", 3, pid)
	})
	uassert.AbortsContains(t, cur, "not yours", func() {
		Post(cross(cur), KindAB, FormatText, "general", "q", "p", "a", "b", "r", "", "", "", "", 3, 99)
	})
	pay(0)
	rebaseline() // the aborted posts' coins are not kept
	testing.SetRealm(testing.NewUserRealm(requester))
	pay(full)
	id := Post(cross(cur), KindAB, FormatText, "general", "q", "p", "a", "b", "r", "", "", "", "", 3, pid)
	pay(0)
	registerGroup(cur, "j", 3, 2*gn)
	activate()
	caseID := approve(cur, initialOwner, id)
	ti, _ := Task(caseID)
	uassert.Equal(t, pid, ti.ProjectID)
	uassert.Equal(t, "Support replies, week 1", ti.ProjectTitle)
	uassert.Equal(t, guide, ti.Guidelines)
	// A task with no project shows none.
	id2 := postIn(cur, requester, "general", KindAB, full)
	c2 := approve(cur, initialOwner, id2)
	ti2, _ := Task(c2)
	uassert.Equal(t, uint64(0), ti2.ProjectID)
	uassert.Equal(t, "", ti2.Guidelines)
	// The cap per address.
	testing.SetRealm(testing.NewUserRealm(requester))
	for i := 1; i < MaxProjects; i++ {
		NewProject(cross(cur), "Project "+strconv.Itoa(i), "")
	}
	uassert.AbortsContains(t, cur, "too many projects", func() { NewProject(cross(cur), "One too many", "") })
	checkSolvent(t)
}

// ---------- levels and the appeal pool ----------

func pokeRecord(who address, counted int) {
	r := getRater(who)
	r.cats = append(r.cats, &catRecord{category: "misc", seats: counted, coherent: counted, histN: AutoRevokeWindow, hist: 1<<AutoRevokeWindow - 1})
}

func TestLevels(cur realm, t *testing.T) {
	resetState()
	g := registerGroup(cur, "l", 3, 2*gn)
	uassert.Equal(t, LevelRater, LevelOf(g[0]))
	uassert.Equal(t, "", LevelOf(addrOf("nobody")))
	grant(cur, g[1], "legal")
	uassert.Equal(t, LevelExpert, LevelOf(g[1]))
	pokeRecord(g[2], AppealMinVotes-1)
	uassert.Equal(t, LevelRater, LevelOf(g[2]))
	pokeRecord(g[2], 1)
	uassert.Equal(t, LevelAppealJuror, LevelOf(g[2]), "10 counted votes with full agreement")
	// 10 counted votes but only 70% agreement is not enough.
	r := getRater(g[0])
	r.cats = append(r.cats, &catRecord{category: "misc", coherent: 7, incoherent: 3})
	uassert.Equal(t, LevelRater, LevelOf(g[0]))
}

func appealRound(cur realm, appeal int) (caseID uint64, seats []jury.SeatInfo) {
	id := postIn(cur, requester, "general", KindAB, full)
	caseID = approve(cur, initialOwner, id)
	drawNext(cur, caseID)
	vote(cur, caseID, []int{1, 1, 2})
	testing.SetRealm(testing.NewUserRealm(lastRound(caseID).Seats[2].Juror))
	fee, _ := AppealFee(caseID)
	pay(fee)
	Appeal(cross(cur), caseID)
	pay(0)
	drawNext(cur, caseID)
	return caseID, lastRound(caseID).Seats
}

func TestAppealRoundsPreferAppealJurors(cur realm, t *testing.T) {
	resetState()
	pool := registerGroup(cur, "a", 24, 3*gn)
	activate()
	isAppeal := map[address]bool{}
	for _, a := range pool[:16] {
		pokeRecord(a, AppealMinVotes)
		isAppeal[a] = true
	}
	for round := 0; round < 3; round++ {
		_, seats := appealRound(cur, round)
		urequire.Equal(t, 7, len(seats))
		for _, s := range seats {
			uassert.True(t, isAppeal[s.Juror], "an appeal round seats only appeal jurors when enough exist")
		}
	}
	checkSolvent(t)
}

func TestAppealRoundFallsBackWhenTooFewAppealJurors(cur realm, t *testing.T) {
	resetState()
	pool := registerGroup(cur, "f", 24, 3*gn)
	activate()
	for _, a := range pool[:4] { // not enough for a 7-seat round
		pokeRecord(a, AppealMinVotes)
	}
	_, seats := appealRound(cur, 0)
	urequire.Equal(t, 7, len(seats), "the round still gets drawn")
	nonAppeal := 0
	for _, s := range seats {
		if LevelOf(s.Juror) != LevelAppealJuror {
			nonAppeal++
		}
	}
	uassert.True(t, nonAppeal > 0, "fell back to the ordinary pool")
	checkSolvent(t)
}

// ---------- removal rule ----------

func TestSuspensionNeedsAReasonAndCases(cur realm, t *testing.T) {
	resetState()
	g := registerGroup(cur, "s", 6, 3*gn)
	activate()
	playCase(cur, "general", "")
	testing.SetRealm(testing.NewUserRealm(g[0]))
	uassert.AbortsContains(t, cur, "owner", func() { Suspend(cross(cur), g[1], "copying other jurors' votes", "1") })
	testing.SetRealm(testing.NewUserRealm(initialOwner))
	uassert.AbortsContains(t, cur, "reason", func() { Suspend(cross(cur), g[1], "bad", "1") })
	uassert.AbortsContains(t, cur, "caseIDs", func() { Suspend(cross(cur), g[1], "voted at random on three cases", "") })
	uassert.AbortsContains(t, cur, "caseIDs", func() { Suspend(cross(cur), g[1], "voted at random on three cases", "1,,2") })
	uassert.AbortsContains(t, cur, "unknown case id", func() { Suspend(cross(cur), g[1], "voted at random on three cases", "1,99") })
	uassert.AbortsContains(t, cur, "not a registered rater", func() { Suspend(cross(cur), addrOf("nobody"), "voted at random on three cases", "1") })
	Suspend(cross(cur), g[1], "voted at random on three cases", "1")
	uassert.AbortsContains(t, cur, "already suspended", func() { Suspend(cross(cur), g[1], "voted at random on three cases", "1") })
	si, ok := SuspensionOf(g[1])
	urequire.True(t, ok)
	uassert.Equal(t, "1", si.Cases)
	uassert.Equal(t, SuspendActive, si.Status)
	uassert.Equal(t, LevelSuspended, LevelOf(g[1]))
	uassert.Equal(t, 1, len(Suspensions()))
	// A suspended rater is never drawn again, but keeps and can withdraw the stake.
	stakeBefore := stakeOf(g[1])
	for i := 0; i < 4; i++ {
		id := postIn(cur, requester, "general", KindAB, full)
		caseID := approve(cur, initialOwner, id)
		drawNext(cur, caseID)
		for _, s := range lastRound(caseID).Seats {
			uassert.True(t, s.Juror != g[1], "a suspended rater must not be drawn")
		}
		vote(cur, caseID, uniform(3, 1))
		settle(cur, caseID)
	}
	uassert.Equal(t, stakeBefore, stakeOf(g[1]), "the stake is untouched")
	testing.SetRealm(testing.NewUserRealm(initialOwner))
	Reinstate(cross(cur), g[1])
	uassert.Equal(t, SuspendReinstated, func() string { s, _ := SuspensionOf(g[1]); return s.Status }())
	uassert.AbortsContains(t, cur, "not suspended", func() { Reinstate(cross(cur), g[1]) })
	checkSolvent(t)
}

func reviewOutcome(cur realm, t *testing.T, voteForReinstate bool) SuspensionInfo {
	resetState()
	g := registerGroup(cur, "u", 7, 3*gn)
	activate()
	playCase(cur, "general", "")
	testing.SetRealm(testing.NewUserRealm(initialOwner))
	pay(0)
	Suspend(cross(cur), g[0], "suspected of copying votes", "1")
	// Appeal: wrong fee, then the right one; once only.
	testing.SetRealm(testing.NewUserRealm(g[0]))
	pay(ReviewFee - 1)
	uassert.AbortsContains(t, cur, "send exactly", func() { AppealSuspension(cross(cur)) })
	pay(0)
	rebaseline()
	testing.SetRealm(testing.NewUserRealm(g[0]))
	pay(ReviewFee)
	id := AppealSuspension(cross(cur))
	pay(ReviewFee)
	uassert.AbortsContains(t, cur, "only once", func() { AppealSuspension(cross(cur)) })
	pay(0)
	rebaseline()
	testing.SetRealm(testing.NewUserRealm(g[3]))
	uassert.AbortsContains(t, cur, "not under a suspension", func() { AppealSuspension(cross(cur)) })
	drawNext(cur, id)
	seats := lastRound(id).Seats
	for _, s := range seats {
		uassert.True(t, s.Juror != g[0] && s.Juror != initialOwner, "neither the rater nor the owner judges the review")
	}
	v := 2
	if voteForReinstate {
		v = 1
	}
	vote(cur, id, uniform(len(seats), v))
	settle(cur, id)
	si, _ := SuspensionOf(g[0])
	checkSolvent(t)
	return si
}

func TestReviewJuryCanReinstate(cur realm, t *testing.T) {
	si := reviewOutcome(cur, t, true)
	uassert.Equal(t, SuspendReinstated, si.Status)
	uassert.True(t, si.Appealed)
	uassert.False(t, court.IsBarred(si.Rater))
}

func TestReviewJuryCanUpholdTheSuspension(cur realm, t *testing.T) {
	si := reviewOutcome(cur, t, false)
	uassert.Equal(t, SuspendUpheld, si.Status)
	uassert.True(t, court.IsBarred(si.Rater))
}
