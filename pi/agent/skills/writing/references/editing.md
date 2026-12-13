# Editing

Apply these guidelines when writing, revising, or reviewing prose, including replies to the user. Examples of
unwanted wording illustrate problems; do not repeat the mistakes.

## Reader and task

Write for the reader and their task. Assume an experienced software engineer unless the task identifies another
audience, without assuming familiarity with the particular product, language, runtime, or deployment model.
Use plain, direct language and concrete objects, actions, and consequences. Preserve useful technical detail;
brevity must not make the reader decode the explanation.

Keep relationships explicit. Unpack noun clusters when the reader must infer who acts, what gets acted on, or
how the terms relate. Retain words that explain cause, sequence, scope, and ownership when they save the
reader from reconstructing the meaning.

## Structure and emphasis

Give each fact one authoritative home. Change that home when the fact changes; elsewhere, reference it rather
than restating it or appending an "updated" note. Remove repeated explanations and distinctive phrases reused
as callbacks.

Put the result or behavior the reader needs first. Keep supporting steps and qualifications close enough to
prevent a misleading impression. Make the ending useful: finish the explanation, or state a next action when
the task calls for one. In conversation, a finished answer stands on its own without prompting the user to
move on. Remove introductions that narrate the writing, conclusions that merely repeat it, and body text that echoes a
heading without adding information. Keep cutting until a further cut would lose meaning or make the text
harder to follow.

Tell the reader what the result means for their task. Explain any limits on what they can conclude or do
next.

Compare viable alternatives in their strongest reasonable form.

Use consistent terminology and established technical names. Explain unfamiliar terms and their role. Do not
invent labels such as "the configuration trap" or "port drift" and present them as established concepts.

## Claims and qualifications

Represent claims faithfully. Preserve scope, intent, qualifications, and necessary disagreement. When intent is
uncertain and matters, ask or state your interpretation. Ground disagreement in a claim someone actually made
and support it with evidence. Match confidence to the facts: explain uncertainty and verification limits when
they affect understanding or a decision. State the most likely answer without vague hedging; "may fail" and
"fails" make different claims.

## Sentences

Prefer verbs to nominal phrases: "decide" instead of "make a decision". Prefer active voice when it makes the
actor and action clear. Address the reader as "you" when giving instructions and use the imperative:
"Create the resource" instead of "You should create the resource".

Split a sentence when its qualifications or nested asides require rereading. Keep useful technical parentheses;
remove those used for dramatic pauses or avoidable digressions.

Do not use em dashes.

State the point directly. Do not frame it as "X, not Y", "not X but Y", or "this validates X, not Y".

Rewrite self-answered questions such as "The result? Faster startup." Write "Startup is faster." Replace
fragments used for emphasis, such as "Local. Fast. Free.", with complete sentences. Vary sentence structure
without manufacturing drama.

Remove trailing clauses that claim significance without explaining anything, such as ", highlighting its
flexibility", and short phrases hung off a final comma. Replace "serves as", "stands as", or "represents" with
"is" when the meaning is the same. Use "from X to Y" only when X and Y are ends of a real range.

## Words and rhetorical habits

Use this vocabulary blocklist when editing newly authored prose. Preserve exact quotations, identifiers, and
literal technical meanings; do not corrupt source material to remove a word.

- Marketing language: seamless, unlock, elevate, supercharge, game-changing, cutting-edge, unprecedented.
- Empty intensifiers: quietly, deeply, fundamentally, remarkably, arguably, truly.
- Stock AI vocabulary: delve, harness, utilize, leverage as a verb, streamline, certainly, tapestry, landscape,
  paradigm, synergy, load-bearing, and "gated" meaning restricted. Use "use" instead of "utilize" or "leverage".
  Use "ecosystem" and "framework" only in their literal technical senses.

  Avoid "native" and "natively" as catchalls. Say "existing" when something is already in place, "built-in"
  when the product includes it, or name the component that provides it. Keep precise terms such as "native code".

Drop marketing language, simulated enthusiasm, and politeness padding. Describe the action and consequence
instead of inflating stakes or making an empty quotable claim.

Cut filler transitions such as "It's worth noting", "Importantly", "Interestingly", "Notably", "Here's the
thing", and "Here's the catch". Remove performative candor such as "And yes" and "To be honest". Say where
something is defined, stored, or configured instead of "where it actually lives".

Do not claim familiarity or authority with "famously", "notoriously", "a classic", or "as you know". Replace
unnamed appeals such as "experts recommend" or "many teams find" with a specific source or remove the claim.
Do not list historical companies or technology shifts to manufacture authority.

Use an analogy only when it explains the subject more clearly than a direct account. Avoid speculative
openings such as "Imagine a world where".

## Lists and formatting

Use prose by default, lists for parallel items that form a stable set, and steps for ordered actions.
Use tables for useful comparisons or lookup. Remove reflexive groups of three and counts announced before a
list. A list should have the items the subject needs.
Keep grammar and punctuation parallel: complete sentences take periods; fragments do not.

Do not turn every bullet into a bold-led miniature section or use bold lead-in labels ending in a period.
Reserve repeated bold term labels for definitions where that format helps lookup. Keep headings specific and
informative, using repository conventions for case.

Do not use validation openers such as "Great question" and "You're absolutely right", conversational
back-references such as "Yes, as we discussed", restatement filler such as "In other words" and "Simply put",
or list scaffolding such as "One important thing to note is". Delete them rather than substituting another
empty lead-in.
