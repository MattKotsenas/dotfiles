# Pi

## Private settings and model overrides

Install the dotfiles and `jq` first. Git loads [the Pi filters](../git/pi-private.gitconfig)
for `Projects/dotfiles` at the root of any Windows drive. In other clones, back up
and remove any existing device ID before updating: the global filter no longer protects it.
Add the clone's exact Git directory to the conditional includes in
[user.gitconfig](../git/user.gitconfig). Verify both filters before adding private values:

```sh
git config --show-origin --get-regexp '^filter\.pi-.*\.(clean|smudge)$'
```

Keep these optional files under `~/.pi/agent/`, outside the checkout:

- `settings.private.json`: an object with just `deviceId`. If Pi generates an ID,
  copy it here before the next checkout that replaces settings. Keep it machine-specific.
- `models.private.json`: use the same `providers` and `modelOverrides` structure
  as Pi. Only fields stripped by the clean filter can go in this file.

Git restores these values when it writes the corresponding files. To apply a
private edit immediately, first stage any public edits and back up the device ID.
Then run from the repository root in Git Bash:

```sh
(
    set -e
    git diff --exit-code --stat -- pi/agent/settings.json pi/agent/models.json
    out=$(mktemp)
    trap 'rm -f "$out"' EXIT
    for f in pi/agent/settings.json pi/agent/models.json; do
        git cat-file --filters ":$f" > "$out"
        cp "$out" "$f"
    done
)
```

Edit public settings normally in Pi. Git strips the private fields and prunes
empty overrides and providers when staging. Check `git diff --cached` before committing:
a client without the configured filters can stage private values.

## Workspace

[`agent/extensions/workspace`](agent/extensions/workspace/README.md) provides `/cd` to move the
current conversation to another working directory. The footer uses a commit-pinned temporary
fork with its bundled `/cd` disabled; see the extension README for the upstream replacement condition.
Run `cd pi && node --test tests/workspace.test.mjs` for the isolated SDK regressions.

## Background commands

[`agent/extensions/background`](agent/extensions/background/README.md) provides same-execution bash
handoff, structured background-job results, bounded waits, run-owned cancellation, `/bg`, and `/reap`.
It is maintained directly in dotfiles. File capture is the default; memory capture is optional.
Run `cd pi && npm run test:background` for its SDK/process and pure-state checks.

## Cost

[`agent/extensions/cost`](agent/extensions/cost/README.md) provides `/cost`,
persistent checkpoints, explicit footer baselines, and tangent cost isolation.

## Tangent

After the parent finishes, `/tangent [name]` forks the current branch into a
side-by-side Rex pane (or tmux/psmux pane when `REX_BLOCK` is not set) and
waits for input there, leaving the parent's conversation and position
untouched. The session name defaults to `tangent`.
Run `/tree` in the child to explore an earlier point. With the default bindings,
Ctrl-b then `z` toggles pane zoom; Ctrl-b then `!` promotes the pane to a window.

The child keeps the working directory, agent directory, session storage directory,
model/provider, and thinking level. Tools follow the child's configuration, not
the parent's runtime selection. Installed extensions and project resources are
rediscovered. Temporary startup flags, in-memory extension state, and unsaved
credentials are not copied. Both conversations use the same files on disk; this
is not worktree isolation.

Windows launches through `pwsh -EncodedCommand` with the PowerShell profile enabled.
New processes inherit the multiplexer's environment plus any profile assignments,
not variables changed later in the parent's shell. Other platforms use the tmux
pane's shell. Both launches explicitly address the parent's server and pane.
Pi and the `tmux` executable must be on `PATH`; psmux supplies a `tmux` alias.

Run `cd pi && npm run check` for component checks and
`node pi/tests/tangent.pty.mjs` for the isolated terminal test. The terminal test
uses a local faux provider, opens a child pane, exercises `/tree` and promotion
to a window, and verifies
that the child can respond without changing the parent. It prints its temporary
artifact directory and removes its test session.

## Bookmarks

[`agent/extensions/bookmarks`](agent/extensions/bookmarks/README.md) provides
`/bookmark` capture and `/bookmarks` browsing for saved responses across sessions.

## Shared expectations

When an agent misses a decision, start with the information it had at the time. Did it lack a rule,
miss the situation where the rule mattered, or have no way to check? Change the part that failed.
For example, "automate rule checks" won't tell someone designing a convenience API to look beyond
today's callers for an existing enforcement mechanism.

The guidance forms a graph of Markdown links. Follow the decision, not a fixed reading order:

- **Principle:** what should hold and why? Give each judgment one home in
  [expectations](agent/expectations/), including the exception that changes the answer.
- **Recognition:** what would make someone apply it here? Put that cue where the decision happens.
  A skill description helps someone find a technique before opening it. A link in an expectation
  can point to a narrower technique when the situation becomes clear later.
- **Technique:** how could the agent find out? Keep reusable procedures in
  [skills](agent/skills/). Link to the relevant section, not just the containing skill.

For example, [a rule future callers could bypass](agent/expectations/enforceable-constraints.md)
calls for [a search for comparable safeguards](agent/skills/design-exploration/SKILL.md#check-how-a-rule-survives-the-next-change).
The same design skill helps [someone comparing a proposed tool with existing capabilities](agent/expectations/understand-the-problem.md)
[find work they can avoid](agent/skills/design-exploration/SKILL.md#find-the-work-you-dont-need-to-do).
Neither situation requires running every design exercise.

### Where guidance belongs

[AGENTS.md](agent/AGENTS.md) owns operating rules such as authorization, verification and review
selection. Keep tool-specific safeguards with the tool. Put rules common to both reviewers in the
[shared review contract](agent/AGENTS.md#when-assigned-as-a-named-reviewer). Each [reviewer definition](agent/reviewers/)
sets its own priorities and evidence requirements.

### How Pi delivers guidance

Dotbot links `AGENTS.md`, expectations, skills and reviewers under `~/.pi/agent/`.
The [additional instructions extension](#additional-instructions) supplies the expectations at the
start of each agent run. Pi lists available skills with their descriptions. The agent reads a skill
when it recognizes a match. The caller supplies the reviewer's role with the assignment.

Following a Markdown link requires the agent to read the target. Put required safeguards where
the agent will see them before acting.

### Maintaining the guidance

When correcting recurring behavior, find the instruction that governs the decision and amend it
there. Wherever the agent needs to recognize that the instruction applies, describe the circumstance
and link to the action. Keep local adaptations distinct from upstream material and preserve attribution.

Use plain, unique headings for link targets. After a move or rename, check local files and section
links. With Lychee 0.24.2 on your PATH, run this from `pi/`:

```sh
lychee --offline --include-fragments=anchor-only --no-progress README.md agent/AGENTS.md agent/expectations agent/reviewers agent/skills
```

Expect zero errors. External links are excluded. For a missing file or fragment, follow the reported
source location and update the link or restore the target.

Verify delivery in a fresh session and compare an example that should trigger the guidance with one
where the agent should leave well enough alone.

## Additional instructions

`agent/extensions/additional-instructions.ts` loads the files selected by `additionalInstructions.paths` in
`~/.pi/agent/settings.json` into Pi's system-prompt context. The configuration chooses what is loaded.

Paths accept filenames or Node.js file glob patterns. `~`, `~/`, and `~\` refer to
the current user's home; relative paths resolve from Pi's agent directory, including a
`PI_CODING_AGENT_DIR` override. Patterns are processed in configured order, with each
pattern's matches sorted by path. `*` matches within one directory; `**` enables recursion.
Directories are not expanded implicitly. A pattern matching no files produces a warning.
`~user` paths are unsupported.

The extension rereads user-level settings and the configured files before each agent run. It preserves
file contents and source paths, skips files already in native context or reached through
another symlink, and warns on read failures while continuing with readable paths. Project
settings do not configure this extension. Instructions remain in system-prompt context
through compaction, without model-issued file reads.

## Navigation

`pi-vim-editor` adds Vim editing to Powerline's prompt editor. The Powerline
mode segment shows the mode and pending keys, such as `NORMAL · d`, or `BROWSE`.
`r` waits to replace one character in NORMAL; `R` enters REPLACE. Escape enters
NORMAL from INSERT; another Escape interrupts the agent. Search and dialogs
handle Escape themselves.

### Browse the conversation

Press **`q` in idle NORMAL** to enter BROWSE without clearing the draft or moving
its cursor. This plugin leaves `q` unused because it has no macro recording.
Alt-T toggles between NORMAL and BROWSE. From INSERT, it closes completion and
enters NORMAL before browsing, completing the current Vim edit. Finish or cancel
pending Vim commands and leave Visual or REPLACE mode before entering BROWSE.

| Key in BROWSE | Action |
| --- | --- |
| `j` / `k` | Scroll down / up one line |
| `d` / `u` | Scroll down / up half a page |
| `J` / `K` | Next / previous marked user or assistant message |
| `gg` / `G` | Transcript top / bottom; bottom resumes following output |
| `/` | Open Pi's rendered-transcript search |
| Alt-T / `q` | Return to NORMAL |
| `i` | Return to INSERT |

Search accepts ordinary query text, including `j`, `k`, and `n`. **Enter** moves
forward; **Shift-Enter** moves backward. Pi's Ctrl-G / Ctrl-Shift-G defaults also
work. `keybindings.json` adds Alt-Enter as a previous-match alias within search.
Escape closes search and
resumes BROWSE. Closing search discards the query; there is no persistent `n/N`
repeat outside the dialog. Search includes offscreen rendered content, with
case-insensitive literal matching and normalized whitespace.

**Ctrl-O** toggles tool-output expansion. Only rendered tool output is searchable.
Use psmux copy mode to select and copy the visible result. Dialogs suspend browse
bindings. Escape leaves BROWSE and continues through the editor's usual Escape
handling. Other browse keystrokes cannot edit or submit the draft.

### Workbench

Run `npm ci` in `pi/` before loading the linked extensions. When an update adds
extension files, rerun `./install.ps1` from the repository root before `/reload`.
Dotbot links individual files, so reloading alone won't discover new ones.

The Work extension registers the pinned `@juicesharp/rpiv-todo` package itself.
Don't also install it in Pi.
If the package is missing, Pi starts without Work. Run `npm ci` in `pi/`, then `/reload`.

In fullscreen terminals at least 100 columns wide and 30 rows tall, the sidebar
shows work, cost, context and model. In smaller terminals, work appears above the
editor and Powerline shows the other readings.

- Click a task or run `/work`. Outcomes stay above the list as you move with
  ↑/↓ or j/k. Esc closes the inspector. The counts show all steps (∑), completed (■),
  dropped (×) and in progress (◧). Outcomes are separate. `/todos` opens the tracker’s own list.
- Click Cost to switch between individual activity costs and cumulative spending.
  Both include work on abandoned branches. Use `/cost` for checkpoints and details.
- Click Context or run `/context-details`. Cache hits are the share of prompt
  tokens read from cache, for the latest assistant request and across the active
  branch. The flyout also shows compactions and cache refreshes on that branch.
  Use `/session` for live warming status and token totals.

After Pi or tracker upgrades, check that a task survives `/reload`, still opens
on click and appears only once after resizing across the threshold. The workbench
reads Pi’s internal fullscreen layout root. Work replaces the tracker’s overlay
through its registration function. The inline view works without a layout root.
After changing Pi’s TUI mode in settings, run `/reload` to remount the layout.

### Integration and validation

Load packages in this order: `powerline-chrome`, `vim-navigation`,
`pi-powerline-footer`, `pi-vim-editor`. Transcript navigation uses Pi's public
keybinding manager. Editor integration depends on implementation details: the
Vim package uses private editing, undo and layout state; our adapter selects
Powerline's prototype renderer and intercepts Pi's protected border methods.
Package upgrades need the integration tests below.

The protected-border hook is cosmetic: it merges Powerline status into the
rounded frame. It is the first dependency to reconsider if upkeep becomes
costly; editing and browsing do not require that merged frame.

TODO(someday): move Vim onto public Pi editing, undo and layout APIs.

Run `node --test pi/tests/*.test.*` for component tests and
`node pi/tests/vim-pty.mjs` for the isolated Windows ConPTY test. The latter needs
psmux, PowerShell, Pi, and the installed Powerline/Vim/Catppuccin packages. It creates its own
psmux namespace, settings, synthetic session, and local faux provider, then removes
its test session. Captures remain in the printed temporary artifact directory.
Set `PI_VIM_EDITOR` to a package's `src/index.ts` to test a separate package copy.
