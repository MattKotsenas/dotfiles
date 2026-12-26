---
name: design-exploration
description: Use before choosing a design when the user describes a problem, floats a possible solution, or asks for a capability with several plausible approaches. Revisit the design when new evidence challenges it, the solution grows disproportionately complex, or the user questions the premise. Includes Double Diamond and hands-on exploration.
---

# Design exploration

When the user suggests a mechanism, distinguish what they want to accomplish from what they've
already decided. Explore the open questions without reopening settled choices unless new evidence
changes the tradeoff.

Start with [the user's problem](../../expectations/understand-the-problem.md). Use these techniques
to [compare alternatives](../../expectations/explore-alternatives.md) and
[leave usable work](../../expectations/leave-usable-work.md).

The techniques below can be combined and revisited. Choose the ones that could change the decision. Work
through explanations as reasoning exercises; share the conclusions and tradeoffs the user needs. A stage
report or a separate design document is unnecessary unless the task calls for one.

## Check how a rule survives the next change

If the user wants to prevent a recurring mistake, or a migration would leave future contributors
responsible for remembering a rule, investigate enforcement before proposing the design. This applies
even when the current code has only one caller.

Ask “Where does this project already prevent a similar mistake?” Search beyond the affected callers.
Verify what the mechanism covers and what must remain allowed. Try the next ordinary change that could
bypass the rule. Recommend only what's missing. Don't turn a preference into a prohibition.

For an [enforceable rule](../../expectations/enforceable-constraints.md), the search can run
alongside the workflow trace. If [delegating it](../../expectations/delegation.md), give the
investigator the original request and relevant facts, not your design. Ask for evidence you can
verify, not an implementation.

## Find the work you don't need to do

What can the user already accomplish with the tools they have? Search by what they need to do, not
just by the attributes of the proposed solution. Check other parts of the workflow and the
capabilities of existing dependencies.

Before optimizing an existing step, imagine skipping it. What would break? Trace the missing
information or behavior back through the workflow. An earlier step may already produce it.

Check the alternative against the requirements that matter. What, if anything, is left to build?

## Open up the problem, then the solutions

Use Double Diamond to separate exploring possibilities from selecting among them, for both the problem
and its solution:

- Broaden the framing. Consider different explanations of the need. Which constraints are observed, which
  are preferences, and which belong only to the initial proposal? Would changing the workflow remove the
  need for the proposed mechanism?
- Narrow the problem. Use the actual workflow and evidence to choose a useful definition. Identify what
  must improve and which constraints a solution must preserve.
- Broaden the solutions. Sketch approaches that differ in a meaningful way: remove a layer, change who
  owns a responsibility, reuse an existing capability, or change the interaction. Develop the idea far
  enough to explain how it would meet the goal and where it might fail.
- Narrow the choice. Compare the viable candidates using the consequences that matter here. Keep the
  current solution among them when one exists.

Building or trying a candidate may change your understanding of the problem. Return to the framing when
that happens. Do not force every task through a complete cycle or manufacture a fixed number of options.

## Keep options open while learning what matters

For each promising candidate, identify what would make it preferable or rule it out. Look for an inexpensive
way to settle that question: inspect an interface, sketch a consumer, or try a small disposable experiment.
Preserve alternatives until there is a reason to eliminate them; implementing several complete systems is
rarely necessary. Spend effort on uncertainties that could change the choice.

## Hand it to a maintainer a year from now

Imagine explaining the result to the person who will have to extend or repair it a year later. Explain to
yourself how it works, why the important choices were made, and how an ordinary change would be made.
Notice the concepts, exceptions, and hidden assumptions that make the explanation difficult.

Then use that insight. Could a different boundary, less indirection, or clearer ownership make their task
easier? Could an existing mechanism eliminate something they would otherwise have to learn? Compare the
improvement with its implementation cost and competing qualities. Capture a rationale when it is useful;
consider whether clarifying the design would resolve the confusion more effectively.

## Start without the conversation

Imagine you have the goal and delivered artifacts, but none of this conversation. Try to find the entry
point, satisfy the prerequisites, accomplish the goal, and recognize success. Identify knowledge you are
silently supplying from memory. Put necessary context where that newcomer would look for it, or simplify
the work so the context is no longer needed. Use the [writing skill](../writing/SKILL.md) when producing or
revising the documentation and handoff material that person needs.

## Experience what you are judging

When the choice depends on usability or maintainability, try a representative action. Use the CLI as a
caller, consume the API in a small example, inspect the rendered UI and its interactions, or trace a plausible
extension. Use temporary work when testing a maintenance idea; do not add a speculative feature to the product.

For a new or redesigned UI, use [frontend design](../frontend-design/SKILL.md).
For a requested [web interface review](../web-design-guidelines/SKILL.md), apply the relevant guidelines.
If an authorized check requires interacting with an authenticated site and no suitable API exists,
use [Playwright CLI](../playwright-cli/SKILL.md).

Look at the complete experience as well as local improvements. A cleaner internal component may create
extra work for callers. A consistent interaction may still feel cumbersome. Treat what you observe and the
user's qualitative response as evidence, and distinguish them from what you only imagined.

## Identify the deciding tradeoff

Name the practical consequence that makes a candidate preferable and the cost you accept in choosing it.
Identify which change in requirements or evidence would reverse that choice. This makes the reasoning
useful when the decision is revisited.
