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

## Look for a simplification dividend

When proposing a simpler design, show what work disappears. Pick an ordinary task or a likely change.
What does the next person no longer have to know, decide, or keep in sync? What must they learn or do
instead? A new abstraction pays a simplification dividend when the work it removes outweighs the work
it adds.

Start with the caller and the behavior that must survive. Compare the whole path before and after,
including generated code, configuration, and failure handling. Try the simplest version using existing
language or library features. Distinguish requirements from accidents of the current design.

For example, one retry policy can spare every caller from classifying failures. If each caller still
classifies failures and now has to register a policy, the work grew. Fewer lines in one file don't settle it.

Moving work can still be worth it. For example, enforcing a check at a trust boundary may justify extra
complexity. Make that case on its own merits rather than calling it a simplification.

Use the [design exploration skill](../skills/design-exploration/SKILL.md) when you need help reframing a
problem, developing distinct alternatives, or examining a candidate from another perspective.
