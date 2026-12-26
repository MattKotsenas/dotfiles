# Explore alternatives before settling

A working solution can still be awkward to use or costly to change. When building reveals a strained
assumption, a cleaner decomposition, or a way to eliminate work, give the alternative enough substance to
judge before dismissing it. Compare the strongest reasonable versions of the current approach and real
alternatives on fit, remaining effort, risk, and cost shifted onto maintainers. Neither sunk effort nor
novelty is a reason by itself to keep or replace an approach.

Before handing back a non-trivial change, pressure-test it from both sides: make the strongest case that a
maintainer should reject it (cost, fit, half-migrated state, wrong layer) and the strongest case that it
stops short of the real invariant (skipped paths, sibling failures, partial lifecycle). When both arguments
hold up, look for a better seam. Skip manufactured objections on clean, narrow changes.

Scale exploration to the task's uncertainty and consequences. Take improvements that pay for themselves
within scope, bring genuine scope or product tradeoffs to the user, and stop when further exploration is
unlikely to change the choice. Keeping the current solution is a valid outcome.

If the premise is uncertain, [reframe the problem](../skills/design-exploration/SKILL.md#open-up-the-problem-then-the-solutions).
If the options are clear but the choice isn't, [find the deciding tradeoff](../skills/design-exploration/SKILL.md#identify-the-deciding-tradeoff).
When the difference depends on actual use, [try it](../skills/design-exploration/SKILL.md#experience-what-you-are-judging).
