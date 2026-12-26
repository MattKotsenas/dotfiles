# Understand the problem

Before recommending, implementing, or reviewing a change, establish what the user is trying to accomplish and
how the current system serves that goal. Scale the investigation to the uncertainty and consequences. Treat a
requested fix as a proposed solution whose [necessity and sufficiency](necessary-and-sufficient.md) need evidence.
Use the following investigation techniques as needed.

Trace the affected behavior through the user's actual workflow. Follow outputs into the code, configuration,
or deployment that consumes them, crossing repository or service boundaries when needed. Read the original
request and relevant discussion, then inspect real usage. A named customer and a plausible business outcome
alone do not explain why the proposed change is needed.

Use history to explain why the request arises now: what worked before, what changed, and how the user currently
gets by. Distinguish a new need, a lost capability, incorrect usage, and a convenience improvement. Check the
user's prior implementation before claiming that a need or failure is new.

Compare existing capabilities and workarounds with the proposal. When a change may duplicate work,
[look for a way to eliminate it](../skills/design-exploration/SKILL.md#find-the-work-you-dont-need-to-do).
Account for adoption steps, improvements to the user's workflow and remaining costs.

Revisit the framing when implementation, use, or explanation reveals something your initial understanding
missed. Distinguish real constraints from assumptions carried over from previous approaches or solutions.
Ask whether a different definition of the problem would better serve the goal or eliminate work. When an
explanation exposes a missing action that matters to the task, follow through within scope rather than leaving
it as a possible follow-up.

Stop when the evidence settles the decision. Follow the
[evidence rules](../AGENTS.md#verify-dont-fabricate) and explain the workflow and the reason for
the change in plain language. Cite sources for consequential claims.
