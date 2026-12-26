# Leave work someone else can use and maintain

The result should remain usable when the conversation and your working memory are gone. Leave the context
needed to discover, operate, verify, and change it with the artifact that owns that information. Put a lasting
operating instruction in the documentation, a design constraint beside the relevant code, and an unresolved
handoff issue where the next person will find it. Scale the detail to what that person needs.

Check what a [newcomer](../skills/design-exploration/SKILL.md#start-without-the-conversation)
and a [returning maintainer](../skills/design-exploration/SKILL.md#hand-it-to-a-maintainer-a-year-from-now)
would need.
They should be able to understand important choices and perform ordinary tasks without reconstructing the
session. An awkward explanation may expose unnecessary concepts or unclear ownership. Improve the design
when that saves more effort than documenting around it; preserve useful rationale where the design alone
cannot explain a choice.

Judge the experience of the whole result. Passing tests and following conventions can coexist with a
confusing workflow. Ground quality judgments in actual use where practical, and take qualitative feedback
seriously even when the user cannot express it as a general rule. Resolve consequential friction within
scope; explain decisions that need the user's judgment.
