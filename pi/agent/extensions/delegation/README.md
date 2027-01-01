# Delegation

`delegate` runs a child Pi session and returns its answer and a follow-up handle.
Call it through codemode as `tools.delegate(...)`. Each child has its own
conversation, extensions, provider setup, policy hooks, tools and virtual router.
After each turn, delegation returns its result while child shutdown and disposal
run in the background. MCP connections remain until cleanup finishes; the
conversation and handle remain available for follow-ups.

## Use

```js
const result = await tools.delegate({
  prompt: "Read note.txt and return its contents.",
  systemPrompt: { append: "Prefix file contents with CHILD:" },
  tools: ["read"],
});
const next = await tools.delegate({
  handle: result.details.handle,
  prompt: "What did you read?",
});
const children = await tools.delegates({});
```

Text content contains the answer; `details.handle` identifies the child conversation.
`usage` reports newly recorded child tokens and USD cost in Pi's native format.
`cost.totalFromProvider` is true only when every contributing total is provider-reported;
false or missing means the total includes estimates. Component costs remain estimates.
Follow-ups exclude previously reported entries and pick up usage recorded since the
last result. Charges recorded after the final call remain unreported.
Pi adds returned usage to the outer codemode result and the parent's totals, including
when the script fails. Cancellation still returns without waiting for child cleanup.
If Pi saves the nested call as unfinished on the failed outer result, delegation
can record its later usage once in the immediate parent's ledger. The charge can
appear after cancellation settles or after a cost checkpoint. It does not update
a grandparent that has already collected the parent's usage. Delegation skips the
charge if it can't match the call unambiguously, the parent has reloaded, or the
selected branch no longer contains that outer result.
Failed or cancelled child calls still reject in codemode.
Only usage recorded by Pi is included; a provider may bill requests without reporting usage.

A child inherits the parent's provider, model, thinking level and working directory.
Override these on a new call with `provider`, `model`, `thinkingLevel` or `cwd`.
Pi clamps thinking levels to model support. `cwd` must be an existing directory;
relative paths resolve against the parent's cwd. It controls project discovery and
the child tools' working directory without changing the parent's cwd.

`systemPrompt` accepts `{ append: text }` to add instructions after discovered
addenda, or `{ replace: text }` to replace the base prompt. Both modes preserve
project context and discovered `APPEND_SYSTEM.md` instructions. Text is literal,
not a file path. Omitting `systemPrompt` or `tools` uses Pi discovery and settings.
In the same cwd,
project discovery respects the parent's trust decision. Another cwd uses its saved
trust decision or the global `defaultProjectTrust` setting. With no saved decision,
`ask` skips protected project resources. Child dialogs and notifications use the parent's
available UI. Children use the SDK's non-terminal mode; other child UI operations
use Pi's no-op defaults and cannot overwrite the parent's display or draft.

When you switch parent branches, each child's next follow-up uses the checkpoint
saved on that branch. Children created later on another branch are absent from
discovery and reject follow-ups until you return to their branch. Switching branches
never replays child work. Usage totals include work on every branch without charging
previously reported usage again. Navigation is blocked while a delegation call or
its cancellation cleanup is still running.
During parent navigation, Pi rejects user prompts, but custom-message turns can still
run and lose accepted history ([Pi #9154](https://github.com/earendil-works/pi/issues/9154)).

Follow-ups accept only `handle` and `prompt`. Calls that overlap a running turn
are rejected. A follow-up arriving during background cleanup waits for it;
other children can proceed independently. Cancellation stops the current turn
and preserves the conversation; it does not undo completed actions or change a
finished turn's status. Failed turns also keep their handles.

Cleanup failures immediately trigger a warning through Pi's notification API
when a UI is available, or through stderr otherwise. If the notification fails,
the warning falls back to stderr.

The next follow-up reports the saved error to the calling agent without
processing its prompt. That error includes the cleanup failure and guidance to
inspect the cause before deciding whether to retry the follow-up with the same
handle. The previous turn's result is unchanged, and no work is retried
automatically. Unreported cleanup errors also surface when switching parent
conversation branches or shutting down.

`delegates` returns `details.children` with each child's `handle`, initial `prompt`, and `status`:
`running`, `stopping`, `interrupted`, `completed`, or `failed`. Listing starts no work
and recovers handles when a first call is interrupted before returning its answer.
Cancellation before child creation leaves nothing to list.

## Reload and resume

For a persisted parent, handles survive `/reload` and exit/resume. Native child
session files live in a directory beside the parent file, named after that file
without `.jsonl`. Parent history stores the child references, initial configuration,
and usage cursors. Child files stay outside Pi's parent-session continuation candidates.
These files contain conversation data and should be protected like the parent session.

## Reconstructing delegation history

The start and result `delegation.child.v1` checkpoints share a `toolCallId`.
Their timestamps mark the invocation boundaries. Use the ID to find the
nested call on Pi's outer tool result. The child handle stays the same across
follow-ups. Cleanup checkpoints omit the ID, and older checkpoints may lack it.

Each checkpoint's `reportedEntryCount` is an offset into the child session's
entries in file order, excluding the header. Sum usage from the start offset
(inclusive) to the result offset (exclusive) to recover the usage the child
returned. Use it to split the outer result's aggregate usage only for a
finished nested call whose usage Pi recorded unchanged. Keep the outer result
as the source of the parent total. Missing boundaries, missing child files,
and unfinished nested calls leave the split incomplete.

A follow-up loads the conversation into a fresh child runtime using the saved
cwd, provider/model, thinking level, and explicit prompt/tool choices. Discovery uses
current settings, extensions, trust decisions, and credentials. Missing files, malformed
JSONL, broken checkpoints, and unavailable models fail the call. Restoration never
retries or replays work.
Parent shutdown stops and closes child runtimes. A turn left running at exit is
listed as `interrupted` when the parent resumes.

A `--no-session` parent keeps children in memory only. Its handles end at reload,
exit, or a completed parent tree switch. Canceled navigation preserves them.

## Authentication and compatibility

The adapter supports the pinned Pi version checked by `auth.ts` and verifies the private SDK layout before use.
Children share the parent's live credential store and use its API-key and OAuth
methods. Temporary overrides and account changes reach existing children. Parent
authentication failures stop child requests. Shared login and refresh writes reach
the backing store. This grants access to credentials across providers, including
refresh tokens.

Pi composes the child's transport, catalogs, configured headers and extension state.
Authentication contributes the parent's resolved auth headers; configured headers
come from the child. Request hooks belong to each session's own extensions.

`auth.ts` owns access to Pi's private fields and provider composer. It installs an
auth-composition hook on each fresh child runtime before provider registration.
`model-refresh.ts` waits for child refresh work to settle before a request, including
newer work that supersedes an awaited refresh. Cancelling that wait leaves SDK-owned
token persistence running. A public effective-credential-store accessor could replace
the private store read; the composition hook would still be needed.

## Verify

With Node 24, install the pinned development dependencies and run the checks:

```sh
cd pi
npm ci
npm run check
```

`check` runs Biome linting and format verification, strict TypeScript checking, and
tests against the pinned Pi SDK in `pi/package.json`. `npm run format` applies formatting.

Set `PI_SDK_ROOT` to another matching Pi package directory to run the delegation tests
against that installation instead:

```sh
PI_SDK_ROOT=/path/to/pi-coding-agent node --test tests/delegation.*.test.mjs
```

Typechecking always uses the pinned development SDK.

Acceptance tests exercise delegation through Pi's file loader, codemode and bundled
CLI. A synthetic provider supplies deterministic responses and rejects incorrect
credentials; Pi owns the sessions, history, tools and storage. These tests establish
that the extension works through the interfaces its callers use.

SDK compatibility tests exercise the adapter directly to catch changes in Pi's
private behavior. Separate workers let SDK background work finish before fixture
files are deleted. All tests use isolated configuration and synthetic credentials;
live use provides additional evidence about provider compatibility.

For MCP resource and startup comparisons, see the
[resource benchmark](../../../tests/delegation/resource-benchmark.md).
