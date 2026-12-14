# Pi backlog

Capture workflow papercuts here without interrupting the current task. Entries are candidates, not commitments; pick one up deliberately and remove it when resolved.

## Confirmed agent-requested directory switching

After creating a Grove worktree, the agent should be able to request switching Pi into it without requiring the user to copy a path into `/cd`.

Prefer an existing supported tool if one is available. Otherwise, evaluate a small extension that confirms the target directory with the user and performs the switch at a supported idle boundary. Pi documents session-switch operations as command-context-only; do not call them directly from an active tool execution or merely change `process.cwd()`.

Acceptance: show the target before approval, perform no switch on cancellation, and verify the resulting directory and branch before continuing. Account for concurrent tools, running child processes, reloaded project instructions/settings/extensions/MCP servers, and project trust. Preserve conversation history and report the switch visibly. Changed prompt context can disrupt provider caching, so avoid directory hopping for incidental reads.

## Revisit the operating loop in `AGENTS.md`

After retiring `copilot/instructions/` and consolidating the remaining base instructions into `pi/agent/AGENTS.md`, revisit the operating loop sections (planning, goal-driven execution, epistemic rules, and self-review/delegation) to trim overlap, tighten structure, and check whether any remaining sections belong elsewhere.
