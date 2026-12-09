package rubric

import (
	"encoding/base64"
	"strconv"
	"strings"
	"testing"

	"gno.land/p/nt/avl/v0"

	"gno.land/p/nt/uassert/v0"
	"gno.land/p/nt/urequire/v0"
	"gno.land/p/nym-rubric001/jury/v2"
)

// ---------- activation delay ----------

func TestNewRatersWaitBeforeBeingDrawn(cur realm, t *testing.T) {
	resetState()
	for _, n := range names[:3] {
		testing.SetRealm(testing.NewUserRealm(addrOf(n)))
		pay(gn)
		Register(cross(cur), n, entropyFor(n))
	}
	r, _ := Rater(addrOf("amaka"))
	uassert.Equal(t, gn, r.Juror.Pending)
	id := newABTask(cur, 0)
	testing.SkipHeights(1)
	testing.SetRealm(testing.NewUserRealm(initialOwner))
	pay(0)
	uassert.AbortsContains(t, cur, "not enough", func() { Draw(cross(cur), id, nextSecret()) })
	uassert.True(t, strings.Contains(Render("evaluator/"+addrOf("amaka").String()), "counts in draws in about"))
	activate()
	Draw(cross(cur), id, nextSecret())
	uassert.Equal(t, 3, len(lastRound(id).Seats))
}

func TestWithdrawIsTwoSteps(cur realm, t *testing.T) {
	resetState()
	registerN(cur, t, 1, 3*gn)
	a := addrOf("amaka")
	testing.SetRealm(testing.NewUserRealm(a))
	pay(0)
	uassert.AbortsContains(t, cur, "no withdrawal requested", func() { Withdraw(cross(cur), gn) })
	RequestWithdraw(cross(cur), gn)
	uassert.AbortsContains(t, cur, "too early", func() { Withdraw(cross(cur), gn) })
	uassert.True(t, strings.Contains(Render("evaluator/"+a.String()), "Withdrawal of 1.00 GNOT requested"))
	activate()
	Withdraw(cross(cur), gn)
	uassert.Equal(t, 2*gn, stakeOf(a))
	checkSolvent(t)
}

// ---------- draw secrets ----------

func TestDrawSecretsFollowTheChain(cur realm, t *testing.T) {
	resetState()
	registerN(cur, t, 7, gn)
	first := newABTask(cur, 0)
	second := newABTask(cur, 0)
	testing.SkipHeights(1)
	testing.SetRealm(testing.NewUserRealm(initialOwner))
	pay(0)

	uassert.AbortsContains(t, cur, "does not match", func() { Draw(cross(cur), first, "") })
	uassert.AbortsContains(t, cur, "does not match", func() { Draw(cross(cur), first, "guess") })
	uassert.AbortsContains(t, cur, "does not match", func() { Draw(cross(cur), first, drawChain[2]) })

	s1 := nextSecret()
	Draw(cross(cur), first, s1)
	uassert.Equal(t, s1, DrawAnchor(initialOwner))
	uassert.AbortsContains(t, cur, "does not match", func() { Draw(cross(cur), second, s1) })
	Draw(cross(cur), second, nextSecret())
	uassert.Equal(t, drawChain[2], DrawAnchor(initialOwner))
}

func TestSetDrawerStartsANewChain(cur realm, t *testing.T) {
	resetState()
	drawers = avl.NewTree()
	registerN(cur, t, 3, gn)
	id := newABTask(cur, 0)
	testing.SkipHeights(1)

	testing.SetRealm(testing.NewUserRealm(addrOf("amaka")))
	pay(0)
	uassert.AbortsContains(t, cur, "not owner", func() { SetDrawer(cross(cur), initialOwner, drawChain[0]) })

	testing.SetRealm(testing.NewUserRealm(initialOwner))
	uassert.AbortsContains(t, cur, "only a registered drawer", func() { Draw(cross(cur), id, drawChain[1]) })
	uassert.AbortsContains(t, cur, "64 lowercase hex", func() { SetDrawer(cross(cur), initialOwner, "abc") })
	uassert.AbortsContains(t, cur, "64 lowercase hex", func() { SetDrawer(cross(cur), initialOwner, strings.ToUpper(drawChain[0])) })
	uassert.AbortsContains(t, cur, "64 lowercase hex", func() { SetDrawer(cross(cur), initialOwner, strings.Repeat("z", 64)) })
	SetDrawer(cross(cur), initialOwner, drawChain[0])
	Draw(cross(cur), id, drawChain[1])
	uassert.True(t, strings.Contains(Render("how-it-works"), "anchor: `"+drawChain[1]+"`"))
	for _, n := range []string{"d1", "d2"} {
		SetDrawer(cross(cur), addrOf(n), drawChain[0])
	}
	uassert.AbortsContains(t, cur, "at most 3 drawers", func() { SetDrawer(cross(cur), addrOf("d3"), drawChain[0]) })
}

// A large stake added just before a draw has no effect on it.
func TestLastMinuteStakeIsNotDrawn(cur realm, t *testing.T) {
	resetState()
	registerN(cur, t, 3, gn)
	id := newABTask(cur, 0)
	whale := addrOf("whale")
	testing.SetRealm(testing.NewUserRealm(whale))
	pay(1_000 * gn)
	Register(cross(cur), "whale", entropyFor("whale"))
	drawNext(cur, id)
	for _, s := range lastRound(id).Seats {
		uassert.NotEqual(t, whale, s.Juror)
	}
}

// Neither a withdrawal request nor a new rater made just before a draw
// changes which jury comes out.
func TestLastMinuteChangesDoNotMoveTheJury(cur realm, t *testing.T) {
	resetState()
	registerN(cur, t, 8, 2*gn)
	newABTask(cur, 0)
	testing.SkipHeights(1)
	pool := DrawPool()

	for _, n := range []string{"amaka", "tunde", "lina"} {
		testing.SetRealm(testing.NewUserRealm(addrOf(n)))
		pay(0)
		w, _ := Rater(addrOf(n))
		before := w.Juror.DrawWeight
		RequestWithdraw(cross(cur), 2*gn)
		w, _ = Rater(addrOf(n))
		uassert.Equal(t, before, w.Juror.DrawWeight)
	}
	testing.SetRealm(testing.NewUserRealm(addrOf("sola")))
	pay(gn)
	Register(cross(cur), "sola", entropyFor("sola"))
	uassert.Equal(t, pool, DrawPool(), "the new entropy is not read yet")
	k, _ := Rater(addrOf("sola"))
	uassert.Equal(t, int64(0), k.Juror.DrawWeight)
	checkSolvent(t)
}

// ---------- abstaining ----------

func TestOnlyAIJudgesCanAbstain(cur realm, t *testing.T) {
	resetState()
	registerN(cur, t, 3, 2*gn)
	id := newABTask(cur, gn)
	drawNext(cur, id)
	r := lastRound(id)
	ai, human := r.Seats[0].Juror, r.Seats[1].Juror
	testing.SetRealm(testing.NewUserRealm(initialOwner))
	pay(0)
	MarkAI(cross(cur), ai, true, "Claude Sonnet")

	for i, s := range r.Seats {
		v := 1
		if i < 2 {
			v = jury.VoteAbstain
		}
		testing.SetRealm(testing.NewUserRealm(s.Juror))
		Commit(cross(cur), id, CommitHash(v, saltFor(s.Juror), s.Juror))
	}
	testing.SetRealm(testing.NewUserRealm(human))
	uassert.AbortsContains(t, cur, "only AI judges", func() { Reveal(cross(cur), id, jury.VoteAbstain, saltFor(human)) })
	testing.SetRealm(testing.NewUserRealm(ai))
	Reveal(cross(cur), id, jury.VoteAbstain, saltFor(ai))
	testing.SetRealm(testing.NewUserRealm(r.Seats[2].Juror))
	Reveal(cross(cur), id, 1, saltFor(r.Seats[2].Juror))
	skipPast(r.RevealEnd)
	advance(cur, id)
	page := Render("case/1")
	uassert.True(t, strings.Contains(page, "abstained 1. Majority: **A**"), page)
	settle(cur, id)

	uassert.Equal(t, 2*gn, stakeOf(ai), "no reward, no penalty")
	uassert.Equal(t, 2*gn-penalty, stakeOf(human), "the human's vote was never revealed")
	ra, _ := Rater(ai)
	uassert.Equal(t, -1, ra.Agreement)
	uassert.Equal(t, 1, ra.Juror.Stats.Abstained)
	uassert.Equal(t, 1, ra.Categories[0].Abstained)
	page = Render("case/1")
	uassert.True(t, strings.Contains(page, "| Abstained | Abstained |"), page)
	checkSolvent(t)
}

// ---------- AI model label and card ----------

func TestAIModelLabel(cur realm, t *testing.T) {
	resetState()
	registerN(cur, t, 1, gn)
	a := addrOf("amaka")
	testing.SetRealm(testing.NewUserRealm(initialOwner))
	pay(0)
	uassert.AbortsContains(t, cur, "invalid model", func() { MarkAI(cross(cur), a, true, "<script>") })
	uassert.AbortsContains(t, cur, "invalid model", func() { MarkAI(cross(cur), a, true, strings.Repeat("m", 25)) })
	uassert.AbortsContains(t, cur, "only AI raters", func() { MarkAI(cross(cur), a, false, "Claude Sonnet") })
	MarkAI(cross(cur), a, true, "Claude Sonnet")
	r, _ := Rater(a)
	uassert.Equal(t, "Claude Sonnet", r.Model)
	uassert.True(t, strings.Contains(Render("leaderboard"), "| AI · Claude Sonnet |"))
	MarkAI(cross(cur), a, false, "")
	r, _ = Rater(a)
	uassert.Equal(t, "", r.Model)
}

func TestEvaluatorCard(cur realm, t *testing.T) {
	resetState()
	registerN(cur, t, 3, 2*gn)
	id := newABTask(cur, 0)
	drawNext(cur, id)
	vote(cur, id, []int{1, 1, 1})
	settle(cur, id)

	a := addrOf("amaka")
	svg := Card(a)
	for _, want := range []string{"<svg xmlns=", `fill="#FFFFFF" stroke="#E4E7EC"`, ">Rubric</text>", ">amaka</text>",
		">Human evaluator</text>", ">1</text>", ">100%</text>", ">safety</text>", ">100% agreement</text>", "</svg>"} {
		uassert.True(t, strings.Contains(svg, want), want)
	}

	page := Render("evaluator/" + a.String() + "/card")
	const prefix = "![Rubric evaluator card](data:image/svg+xml;base64,"
	urequire.True(t, strings.HasPrefix(page, prefix), page)
	enc := page[len(prefix):strings.Index(page, ")\n")]
	got, err := base64.StdEncoding.DecodeString(enc)
	urequire.NoError(t, err)
	uassert.Equal(t, svg, string(got))
	uassert.True(t, strings.Contains(Render("evaluator/"+a.String()), a.String()+"/card"))

	uassert.Equal(t, "", Card(addrOf("stranger")))
	uassert.True(t, strings.Contains(Render("evaluator/"+addrOf("stranger").String()+"/card"), "Not found"))
	uassert.True(t, strings.Contains(Render("evaluator/xyz/card"), "Not found"))
}

// Names cannot contain markup (validName), and the card escapes text anyway.
func TestCardEscapesText(cur realm, t *testing.T) {
	resetState()
	registerN(cur, t, 1, gn)
	a := addrOf("amaka")
	getRater(a).name = `</text><script>&"'` + "\x01"
	svg := Card(a)
	uassert.False(t, strings.Contains(svg, "<script>"))
	uassert.True(t, strings.Contains(svg, "&lt;/text&gt;&lt;script&gt;&amp;&quot;&#39;</text>"), svg)
}

// ---------- leaderboard ----------

func registerMany(cur realm, n int) {
	for i := 0; i < n; i++ {
		name := "rater" + strconv.Itoa(i)
		testing.SetRealm(testing.NewUserRealm(addrOf(name)))
		pay(gn)
		Register(cross(cur), name, entropyFor(name))
	}
	pay(0)
	activate()
}

func TestLeaderboardPages(cur realm, t *testing.T) {
	resetState()
	registerMany(cur, 30)
	uassert.Equal(t, 30, LeaderboardSize())
	uassert.Equal(t, 25, len(Leaderboard(0, 25)))
	uassert.Equal(t, 5, len(Leaderboard(25, 25)))
	uassert.Equal(t, 0, len(Leaderboard(30, 25)))
	uassert.Equal(t, 0, len(Leaderboard(-1, 25)))

	first := Render("leaderboard")
	uassert.True(t, strings.Contains(first, "Page 1 of 2"), first)
	uassert.True(t, strings.Contains(first, "| 25 |"))
	uassert.False(t, strings.Contains(first, "| 26 |"))
	second := Render("leaderboard/2")
	uassert.True(t, strings.Contains(second, "| 26 |"))
	uassert.True(t, strings.Contains(second, "[Previous]"))
	for _, p := range []string{"leaderboard/3", "leaderboard/0", "leaderboard/x", "leaderboard/-1"} {
		uassert.True(t, strings.Contains(Render(p), "Not found"), p)
	}
}

// ranksAbove is the ranking rule written out, to check the stored order.
func ranksAbove(a, b RaterInfo) bool {
	if (a.Agreement < 0) != (b.Agreement < 0) {
		return a.Agreement >= 0
	}
	if a.Agreement != b.Agreement {
		return a.Agreement > b.Agreement
	}
	sa, sb := a.Juror.Stats, b.Juror.Stats
	ca, cb := sa.Coherent+sa.Incoherent+sa.Missed, sb.Coherent+sb.Incoherent+sb.Missed
	if ca != cb {
		return ca > cb
	}
	return sa.Won-sa.Lost > sb.Won-sb.Lost
}

func TestLeaderboardStaysSorted(cur realm, t *testing.T) {
	resetState()
	registerMany(cur, 8)
	plans := [][]int{{1, 1, 2}, {1, 2, 2}, {1, 1, 1}, {2, 2, 0}, {1, 0, 1}, {1, 2, 0}}
	for _, plan := range plans {
		id := newABTask(cur, gn/10)
		drawNext(cur, id)
		vote(cur, id, plan)
		settle(cur, id)
		board := Leaderboard(0, 100)
		urequire.Equal(t, 8, len(board), "each rater listed once")
		seen := map[string]bool{}
		for i, r := range board {
			uassert.False(t, seen[r.Address.String()])
			seen[r.Address.String()] = true
			if i > 0 {
				uassert.False(t, ranksAbove(r, board[i-1]), "out of order at "+strconv.Itoa(i))
			}
		}
	}
	checkSolvent(t)
}
