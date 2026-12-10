// Package arbiter settles yes/no questions with a staked jury. It is the
// smallest useful realm built on the jury package. Only a registered drawer
// can draw a jury, with the next secret of its own hash chain.
package arbiter

import (
	"chain"
	"chain/banker"
	"chain/runtime/unsafe"
	"strconv"

	"gno.land/p/nt/avl/v0"
	"gno.land/p/nym-rubric001/jury/v2"
)

var (
	court     *jury.Court // keep the Court unexported
	questions = avl.NewTree()
	owner     = unsafe.OriginCaller() // whoever deployed the realm
	drawers   = avl.NewTree()          // drawer address -> hex sha256 its next secret must hash to
	askers    = avl.NewTree()          // case id -> address that asked
)

func init() {
	c, err := jury.NewCourt(jury.DefaultConfig())
	if err != nil {
		panic(err)
	}
	court = c
}

// SetDrawer lets the owner register an address that may draw, with the hex
// sha256 of the first secret of its own hash chain, or replace that chain.
func SetDrawer(cur realm, addr address, anchor string) {
	noCoins(cur)
	if cur.Previous().Address() != owner {
		panic("only the owner can set a drawer")
	}
	drawers.Set(addr.String(), anchor)
}

// Join stakes the ugnot sent with the call. entropy is the hex sha256 of a
// secret of yours.
func Join(cur realm, entropy string) {
	must(court.Join(cur.Previous().Address(), paid(cur), entropy))
}

// Ask opens a yes (1) or no (2) question; the ugnot sent is the reward.
func Ask(cur realm, question string) uint64 {
	id, err := court.NewCase(2, paid(cur))
	must(err)
	questions.Set(key(id), question)
	askers.Set(key(id), cur.Previous().Address())
	return id
}

// Draw picks the jury. There is no public draw: only a registered drawer
// can call it, with the next secret of its hash chain (a value whose sha256
// is the drawer's anchor). The secret then becomes the new anchor, so each one
// works once and was fixed before the case existed. Nobody else can predict
// the jury. If no drawer draws, the asker can take the reward back with Cancel.
func Draw(cur realm, id uint64, secret string) {
	noCoins(cur)
	if !cur.Previous().IsUserCall() {
		panic("draw must be a direct wallet call")
	}
	caller := cur.Previous().Address().String()
	anchor := drawers.Get(caller)
	if anchor == nil {
		panic("only a registered drawer can draw")
	}
	if secret == "" || jury.SecretHash(secret) != anchor.(string) {
		panic("secret does not match the draw anchor")
	}
	must(court.DrawWithSecret(id, secret))
	drawers.Set(caller, secret)
}

// Cancel gives the reward back to the asker while no jury has been drawn.
func Cancel(cur realm, id uint64) {
	noCoins(cur)
	if askers.Get(key(id)) != cur.Previous().Address() {
		panic("only the asker can cancel")
	}
	refund, err := court.Cancel(id)
	must(err)
	send(cur, cur.Previous().Address(), refund)
}

func Commit(cur realm, id uint64, commitment string) {
	noCoins(cur)
	must(court.Commit(id, cur.Previous().Address(), commitment))
}

func Reveal(cur realm, id uint64, vote int, salt string) {
	noCoins(cur)
	must(court.Reveal(id, cur.Previous().Address(), vote, salt))
}

// Advance counts votes or settles the case. Stakes move inside the Court;
// only an abandoned appeal fee has to be sent back.
func Advance(cur realm, id uint64) {
	noCoins(cur)
	set, final, err := court.Advance(id)
	must(err)
	if final && set.Refund.Amount > 0 {
		send(cur, set.Refund.To, set.Refund.Amount)
	}
}

// RequestWithdraw and, about 10 minutes later, Withdraw return your stake.
func RequestWithdraw(cur realm, amount int64) {
	noCoins(cur)
	must(court.RequestWithdraw(cur.Previous().Address(), amount))
}

func Withdraw(cur realm, amount int64) {
	noCoins(cur)
	caller := cur.Previous().Address()
	must(court.Withdraw(caller, amount))
	send(cur, caller, amount)
}

// Render lists a question and its ruling.
func Render(path string) string {
	v := questions.Get(path)
	if v == nil {
		return "# Arbiter\n\nAsk a yes or no question; a staked jury answers it.\n"
	}
	return "# Question\n\nSee the case with the same number for the jury's ruling.\n"
}

// paid returns the ugnot sent by a direct wallet call. Never trust sent
// coins from any other kind of caller.
func paid(cur realm) int64 {
	if !cur.Previous().IsUserCall() {
		panic("payments must come from a direct user call")
	}
	sent := unsafe.OriginSend()
	if len(sent) != 1 || sent[0].Denom != "ugnot" {
		panic("send ugnot with this call")
	}
	return sent[0].Amount
}

// noCoins stops coins from getting stuck in calls that take no payment.
func noCoins(cur realm) {
	if cur.Previous().IsUserCall() && len(unsafe.OriginSend()) > 0 {
		panic("this function does not take coins")
	}
}

func send(cur realm, to address, amount int64) {
	b := banker.NewBanker(banker.BankerTypeRealmSend, cur)
	b.SendCoins(cur.Address(), to, chain.Coins{{"ugnot", amount}})
}

func key(id uint64) string { return strconv.FormatUint(id, 10) }

func must(err error) {
	if err != nil {
		panic(err)
	}
}
