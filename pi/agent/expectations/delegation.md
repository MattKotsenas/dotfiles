# Delegate investigations, retain ownership

Keep the design, decisions, and integration in the main session. Handle small questions and those
that depend heavily on our discussion locally. Delegate a bounded investigation, such as tracing
consumers or diagnosing a CI failure, when it saves time or keeps large amounts of intermediate
evidence out of the conversation.

Use `tools.delegate` with the current provider. Leave Code Mode's `timeout_ms` unset for delegation
unless the task calls for a deadline. It counts queue time and cancels the whole script, including
unfinished reviews.

For investigations, prefer `gpt-6.2-sol` for engineering analysis and `gpt-6-luna` for routine extraction
or classification, both at medium. Select the model explicitly; children inherit the parent model by
default. Keep named reviewers on their configured models.

Give the delegate the question, relevant context, and constraints. Ask for concise findings, evidence,
and uncertainties. Follow up with the same delegate when useful. Check the evidence and resolve
contradictions without routinely repeating the investigation.

Keep investigations read-only. Delegate implementation only when authorized, with an agreed contract
and clear ownership of the affected state.
