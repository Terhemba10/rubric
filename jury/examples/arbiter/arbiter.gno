// Package arbiter settles yes/no questions with a staked jury. It is the
// smallest useful realm built on the jury package.
package arbiter

import (
	"chain"
	"chain/banker"
	"chain/runtime/unsafe"
	"strconv"

	"gno.land/p/nt/avl/v0"
	"gno.land/p/nym-rubric001/jury/v1"
)

var (
	court     *jury.Court // keep the Court unexported
	questions = avl.NewTree()
)

func init() {
	c, err := jury.NewCourt(jury.DefaultConfig())
	if err != nil {
		panic(err)
	}
	court = c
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
	return id
}

// Draw picks the jury. Anyone may call it here; read how draws can be gamed
// before you rely on that with something of value.
func Draw(cur realm, id uint64) {
	noCoins(cur)
	if !cur.Previous().IsUserCall() {
		panic("draw must be a direct wallet call")
	}
	must(court.Draw(id))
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
