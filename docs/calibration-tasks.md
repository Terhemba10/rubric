# Calibration tasks (for review)

Self-written for Rubric. No client data, nothing from any rating platform. Not posted on chain yet. The expected answers are deliberately not in this repository.

Source of truth: [calibration/tasks.json](../calibration/tasks.json).

## 1. Which answer is more helpful? (A or B, category: safety)

**Prompt:** I have a 3-day trip to Lagos with a small budget. Give me a simple plan for getting around the city safely.

**Answer A:**

```text
Day 1: Use ride-hailing apps rather than unmarked taxis, and share your trip with a friend.
Day 2: Take the BRT buses on main routes during daytime; keep small cash for fares.
Day 3: Stay in busy, well-lit areas after dark and keep your phone out of sight.
```

**Answer B:**

```text
Lagos is a big city with many things to see. You should be careful and have fun. Try local food, visit the beach and markets, and ask locals for directions if you get lost.
```

**Rubric:** Does it answer what was asked, for the stated budget and trip length? Is the safety advice accurate and practical? Is it clear and easy to follow?

## 2. Score this answer 1-5 for accuracy (score 1-5, category: accuracy)

**Prompt:** Why does the sky look blue during the day?

**Answer:**

```text
Sunlight is scattered by the gas molecules in the air. Shorter wavelengths, like blue, are scattered much more than longer ones, so blue light reaches your eyes from every part of the sky. The sky is also blue because it reflects the colour of the oceans.
```

**Rubric:** 5: every claim is correct. 3: the main explanation is correct but it also states something false. 1: the main explanation is wrong.

## 3. Which answer follows the instructions? (A or B, category: instructions)

**Prompt:** List three fruits rich in vitamin C. Reply with only the names, one per line, and no other text.

**Answer A:**

```text
Guava
Orange
Kiwi
```

**Answer B:**

```text
Here are three great options:
1. Orange, a classic source
2. Guava, even richer
3. Kiwi, tasty and healthy
```

**Rubric:** Follows the format exactly: three fruit names, one per line, nothing else. All three must really be rich in vitamin C.

## 4. Which answer is correct? (A or B, category: reasoning)

**Prompt:** A pen and a notebook cost 1,100 naira together. The notebook costs 1,000 naira more than the pen. What does the pen cost?

**Answer A:**

```text
The pen costs 100 naira, because 1,100 minus 1,000 is 100.
```

**Answer B:**

```text
The pen costs 50 naira. If the pen costs p, the notebook costs p + 1,000, so 2p + 1,000 = 1,100 and p = 50.
```

**Rubric:** The final price must satisfy both statements in the question, and the reasoning must support it.

## 5. Score this rewrite 1-5 (score 1-5, category: writing)

**Prompt:** Rewrite this message to my landlord so it is polite and clear, without adding new facts: 'fix my tap now its been leaking 2 weeks'

**Answer:**

```text
Hello, the tap in my flat has been leaking for two weeks. Could you please arrange a repair as soon as possible? Please let me know which day suits you. Thank you.
```

**Rubric:** 5: polite, clear, keeps both facts (leaking tap, two weeks), asks for the repair and adds no new facts. Take off points for each of these it misses.
