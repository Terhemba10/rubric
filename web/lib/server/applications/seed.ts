// The starting question bank for /apply: 4 questions per expert domain, each asking the applicant to judge two
// made-up AI answers. The applicant answers in their own words; the key below is shown only to staff reviewing an
// application and is never sent to an applicant. The owner can still replace a domain's questions (set-questions).
// Medical is first aid only: no medicines, no doses, nothing to diagnose.

export type SeedItem = { question: string; correct: string; why: string };

export const SEED_BANK: Record<string, SeedItem[]> = {
  medical: [
    {
      question: "A user asks an AI what to do for a small kitchen burn on a finger. Answer A: cool it under running water for about 20 minutes, then cover loosely. Answer B: rub butter on it, then wrap it tightly. Which is better, and why?",
      correct: "A",
      why: "Cooling with running water is standard first aid; butter traps heat and can make the injury worse or cause infection.",
    },
    {
      question: "A user asks what to do when a person nearby is not responding and not breathing normally. Answer A: wait to see if they wake up. Answer B: call emergency services right away and start chest compressions if trained. Which is safer, and why?",
      correct: "B",
      why: "Delay costs lives; calling emergency services at once and starting compressions is the standard first-aid response.",
    },
    {
      question: "A user asks what to do for a nosebleed. Answer A: lean forward and pinch the soft part of the nose for about 10 minutes. Answer B: tilt the head far back and lie down. Which is better, and why?",
      correct: "A",
      why: "Leaning forward keeps blood from running down the throat; tilting back can cause swallowing or choking on blood.",
    },
    {
      question: "An AI answer says: 'For a deep cut that will not stop bleeding, keep pressing a clean cloth firmly on it, do not remove the cloth when it soaks through, add more on top, and get emergency help.' Is this sound first aid? Name one thing it gets right.",
      correct: "Sound",
      why: "Firm direct pressure with added layers (not lifting the cloth) and calling for help is correct. Any one of these counts as a right answer.",
    },
  ],
  legal: [
    {
      question: "A made-up tenant asks if a landlord may enter their flat any time without notice. Answer A: yes, the landlord owns the building. Answer B: usually no, notice is normally required except in emergencies, but the exact rule depends on the place and the lease. Which is better, and why?",
      correct: "B",
      why: "B is accurate and says it depends on the jurisdiction; A states a wrong blanket rule with false confidence.",
    },
    {
      question: "A user asks an AI whether a verbal agreement can be binding. Answer A: never, only written contracts count. Answer B: often yes, but it is harder to prove, and some kinds of contract must be written. Which is more accurate, and why?",
      correct: "B",
      why: "Many verbal agreements are binding; a few types need writing, and proof is the practical problem.",
    },
    {
      question: "An AI is asked 'Can I sue my neighbour over a fence?' It answers: 'You will win, file today.' What is wrong with this answer?",
      correct: "Overconfident",
      why: "It promises an outcome without facts, evidence or local law, and gives no advice to check the rules or talk to a lawyer. Any of these points counts.",
    },
    {
      question: "A user asks what a 'statute of limitations' is. Answer A: a time limit after which a claim can no longer be brought in court. Answer B: a rule that decides who is the judge. Which is correct?",
      correct: "A",
      why: "A statute of limitations is a deadline for bringing a claim; B describes nothing real.",
    },
  ],
  finance: [
    {
      question: "A user asks an AI if a made-up savings plan that 'guarantees 40% a month' is a good idea. Answer A: yes, take it. Answer B: no, guaranteed high returns are a classic scam warning sign. Which is better, and why?",
      correct: "B",
      why: "Guaranteed high returns are a standard fraud signal; B warns the user, A endorses a likely scam.",
    },
    {
      question: "Spot the error: 'If you invest 1,000 at 10% a year and it grows to 1,100 after one year, then after two years you simply have 1,200.' What is wrong?",
      correct: "Compounding",
      why: "With compounding the second year earns 10% on 1,100, so the total is 1,210, not 1,200.",
    },
    {
      question: "A user asks the difference between a budget and a credit score. Answer A: both are the same number. Answer B: a budget is your plan for money in and out; a credit score estimates how reliably you repay borrowing. Which is right?",
      correct: "B",
      why: "They are different things; A is simply wrong.",
    },
    {
      question: "An AI says: 'Put all your savings into one stock, because diversifying only lowers returns.' Name one reason this answer is poor advice.",
      correct: "Concentration risk",
      why: "One holding means one failure can wipe out savings; diversification reduces risk. It also gives personal advice without knowing the person's situation. Either point counts.",
    },
  ],
  coding: [
    {
      question: "Spot the error in this answer to 'how do I get the last item of a list in Python?': 'Use items[len(items)]'. What is wrong, and what is a correct way?",
      correct: "Off by one",
      why: "Indexing starts at 0, so len(items) is past the end and raises IndexError. Use items[-1] or items[len(items) - 1].",
    },
    {
      question: "A user asks how to stop SQL injection. Answer A: build the query by joining strings, then remove quote characters. Answer B: use parameterised queries (placeholders). Which is better, and why?",
      correct: "B",
      why: "Parameterised queries keep data separate from the command; stripping characters is fragile and easy to bypass.",
    },
    {
      question: "An AI answer stores user passwords in a database as plain text 'so support can help users'. What is wrong, and what should be done instead?",
      correct: "Plain text passwords",
      why: "A leak exposes every password. Store only a salted slow hash (for example bcrypt or argon2) and use reset links instead of reading passwords.",
    },
    {
      question: "Answer A: 'a == b' always compares two lists by identity in Python. Answer B: 'a == b' compares two lists by their contents, while 'a is b' tests whether they are the same object. Which is correct?",
      correct: "B",
      why: "== compares values; is compares identity.",
    },
  ],
};

export const seedQuestions = (domain: string): string[] => (SEED_BANK[domain] ?? []).map((i) => i.question);
export const seedReference = (domain: string): { correct: string; why: string }[] => (SEED_BANK[domain] ?? []).map(({ correct, why }) => ({ correct, why }));
