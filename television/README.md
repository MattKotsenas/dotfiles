# Television in PowerShell

The profile uses Television 0.15.9 for selection and PowerShell's completion engine
for commands, parameters, and semantic argument values. The integration lives in
[`pwsh/Television.ps1`](../pwsh/Television.ps1); channels own recursive sources,
previews, and ignore choices.

## Keys

| Key | Action |
| --- | --- |
| Tab | Complete through TV. Use `cd name` for nearby directories, `cd **name` for deep search, and `z name` for remembered destinations. |
| Shift+Tab, outside a picker | PSReadLine's completion menu. |
| Ctrl+R | Search the full saved PSReadLine history, newest first, with multiline commands intact. |
| Ctrl+T | Explicit file selection, when the terminal passes the key through. Windows Terminal uses it for a new tab. |
| Tab / Shift+Tab, inside a picker | Move the highlight. Choose one entry with Enter. |
| F4, inside a local path picker | Switch between all entries and respecting ignore rules. |
| Escape, inside a picker | Cancel without changing the draft or cursor. |

Tab, Ctrl+R, and Ctrl+T insert editable text. Press Enter separately to execute it.
Alt+C is unbound.
All key-bound pickers select one entry. Use `tv text` for content search; its source
keeps ripgrep's normal ignore policy.

## Directory and file discovery

`cd` is an alias for `Push-Location`. Tab completes immediate directories at the
path you typed, using PowerShell’s usual wildcard rules. Run `Pop-Location` to
return. The zoxide prompt hook still records directories you visit.

Use `cd **runbook` + Tab to search descendants of the current directory by name.
The fragment is a literal substring of the directory’s name. It can contain
letters, numbers, underscores, dots, and hyphens. `fd` streams only matching paths
to TV, with TV's score sorting disabled. Larger trees can take longer to finish.
Selection replaces the query with `-LiteralPath` and
a quoted path; press Enter separately to change directories.

For non-path queries to `z` and other zoxide aliases, TV searches the complete
remembered directory list. Results retain zoxide's rank and absolute paths. TV fuzzy matching
owns the completion query, including words entered after the picker opens. For
example, `z projects dotfil<Tab>` searches remembered destinations and replaces
both words with one selected path. An uncompleted `z` command still uses zoxide's
ordinary ordered keyword matching when executed.

Selecting a directory adds a trailing separator if needed, so Tab again offers
its children. For quoted paths, the cursor stays inside the closing quote.
`cd ../` and paths for `Set-Location` and `Push-Location` use PowerShell
completion; explicit paths such as `z ../` still use the `dirs` channel.
Other supported file arguments search recursively. Ctrl+T explicitly chooses a
file even in a navigation argument or at an empty prompt.

The recursive sources include hidden and ignored entries, including `.git` and
dependency trees. F4 opts into local ignore rules in the `files` and `dirs`
channels while keeping hidden entries.
No directory-name exclusions, depth limits, or per-subtree result caps are applied.

Selected paths are quoted as literal PowerShell arguments. The integration keeps
the path spelling supplied by PowerShell or the channel instead of normalizing
every slash or adding a cosmetic prefix. Typing `gc './src/` and pressing Tab
supports recursive selection when the parser identifies the unfinished literal.
Selection replaces the argument with a balanced quoted path; Escape preserves the
unfinished draft.

The `git-completion` module supplies candidates for `git` and `git.exe`, including
subcommands, options, refs, and Git-specific paths. TV displays those candidates
without substituting recursive file results. To fuzzy-find a branch, type
`git switch ` and press Tab before entering the search fragment. If you type
the fragment before Tab, the completer filters by prefix first.

### Limits

- Ctrl+R reads the history file, not unsaved in-memory entries. With `SaveAtExit`,
  new commands appear after saving; failed incremental writes do not make them
  searchable.
- Expressions, interpolated strings, home/provider paths, unsupported malformed
  syntax, and named navigation arguments use PowerShell completion. Commands with
  redirections also use PowerShell path completion instead of recursive discovery.
- Completer results tagged `ProviderItem` or `ProviderContainer` can use recursive
  path routing instead of preserving that completer's list. Semantic
  `ParameterValue` results remain with the engine.
- Quoting does not disable wildcard semantics in a command's `-Path` parameter.
  Use `-LiteralPath` for filenames containing characters such as `[`. PowerShell's
  completion can still omit children beneath a path containing literal brackets.
- Git completion has no commit preview. Inspect the completed draft before
  executing a ref containing PowerShell punctuation such as an apostrophe.
- Previews can trail the highlight. Escape is the tested cancellation key;
  physical Ctrl+C still needs a manual check.

## Installation and session fallback

The dotfiles configuration provisions TV and `git-completion`. The installer
links this directory to `~/.config/television` and `Television.ps1` beside the
profile via its `pwsh/*` rule.
Navigation and previews also need `fd`, `bat`, `eza`, and `zoxide`.
Open a new PowerShell session after installation or updates; existing sessions
retain their loaded functions and bindings. The profile sets `TELEVISION_CONFIG`
to the managed directory.

Oh My Posh reads Git status directly from Git. `fzf` remains available for
consumers such as zoxide's interactive jump.

To bypass a failing TV Tab binding for the current session:

~~~powershell
Set-PSReadLineKeyHandler -Key Tab -Function MenuComplete
~~~

A fresh session uses TV again.