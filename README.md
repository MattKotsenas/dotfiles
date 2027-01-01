# dotfiles

dotfiles are how you personalize your system. These are mine.

Managed with [anishathalye/dotbot](https://github.com/anishathalye/dotbot).

## Install

On a fresh machine, install uv first so `install.ps1` has a Python to run dotbot (open a new shell after so `~/.local/bin` is on PATH):

```pwsh
winget install astral-sh.uv
uv python install --default 3.13
```

Then:

```pwsh
git clone
git submodule update --init --recursive
.\install.ps1
```

## Per tool notes

### YASB 3

WPM runs one YASB process for all monitors. Before migrating, stop
`komorebi-bar-1` and `komorebi-bar-2` with `wpmctl stop` if they're running.
Exit any standalone YASB instance and leave YASB's own autostart disabled.
Before running Dotbot, move any existing unmanaged `~/.config/yasb` folder
to a backup location so its files don't block the links.

`install.ps1` provisions YASB 3 through WinGet DSC on a fresh profile.
Dotbot links the configuration under `~/.config/yasb` and the unit under
`~/.config/wpm`. Start `wpmd` in your interactive session. If it's already
running, use `wpmctl reload` and `wpmctl start yasb`. Check `wpmctl state`
for `Running` and look for the workspace number and layout on the left.
To start the bar at sign-in, arrange for Windows to launch `wpmd` in your
user session. The unit starts automatically when the daemon starts.
Use `wpmctl stop yasb` to keep the bar stopped through the current session.
Check `~/.config/yasb/yasb.log` if the bar doesn't appear.

### THide

[THide](https://github.com/amnweb/thide) keeps the Windows taskbar hidden,
including at the bottom edge. YASB stays visible. On a fresh profile, the
installer provisions the portable release under `~/.local/opt/thide` and
links the WPM unit.

If `wpmd` is already running, run `wpmctl reload` and `wpmctl start thide`.
Use `wpmctl stop thide` to let THide restore the taskbar. If a forced stop
leaves it hidden, start and stop THide again, then check **Automatically
hide the taskbar** in Windows Settings.

THide starts automatically with `wpmd`. For sign-in startup, Windows must
launch `wpmd` in your user session. Leave THide's own autostart disabled.

### Komorebi motion

Use a version whose `komorebic static-config-schema` includes `ghost_movement`
(tested with 0.1.42). Komorebi animates a preview rather than resizing the app
on each frame. It can fall back to live resizes if the preview fails. If an
app stutters, run `komorebic animation disable -a movement` for the session.

### Desknav

Desknav handles desktop shortcuts, pointer control, and hints. Komorebi
continues to manage windows. Get a checkout of [Desknav](https://github.com/MattKotsenas/desknav)
and install the SDK version in its `global.json`. From the Desknav checkout
root, run:

```pwsh
dotnet publish src/Desknav.App -c Release -o "$HOME/.config/desknav/bin"
```

Install the [.NET 10 Windows Desktop Runtime](https://dotnet.microsoft.com/download/dotnet/10.0)
if it isn't already present. Dotbot links the WPM unit. Run `wpmctl reload`
in your interactive session, then `wpmctl start desknav`. Tap and release
Caps Lock, then press `/` to open the keymap. Tap Caps Lock, press Space,
then hold `l` to test pointer mode. Escape returns to typing.

When migrating an existing machine, stop `kanata`, `mousemaster`, and
`event-listeners` before starting Desknav. Remove their old `.toml` files
and `mousemaster-hook-ready.ps1` from the directory printed by `wpmctl units`.
WPM shows the stopped units until the daemon next starts. The old binaries
can stay installed. If you want the sound shortcuts, put `hiyo.wav` and
`horns.wav` in `%LOCALAPPDATA%\Desknav\Sounds`.

### Git

Configure HTTPS credentials in your global Git config for each authenticated host:

```sh
gh auth setup-git --hostname <host>
```

Git uses GitHub CLI's native credential helper; SSH uses existing keys.
Commit identity follows remote URLs through Git's conditional includes, with
repo-local settings taking precedence. Work identity belongs in ignored
`git/user.ghe.gitconfig`; Azure DevOps uses ignored `git/user.azdo.gitconfig`.
Supply these private files before installing with Dotbot.

Check the selected identity with `git config --show-origin --get user.email`.
Run the isolated configuration checks with `python -B tests/test_git_config.py`.

### PowerShell

Tab completion and history selection use Television. See [keys, limits, and
rollback](television/README.md). The `git-completion` module supplies Git
suggestions; Oh My Posh reads status directly from Git. Run `y` to browse files
with [Yazi](yazi/README.md) and bring the shell to the folder you choose.

### VS

Captures extensions and keyboard shortcuts for Visual Studio.

To import / export extensions, use: https://marketplace.visualstudio.com/items?itemName=Loop8ack.ExtensionManager2022

To import / export keyboard settings, use: https://marketplace.visualstudio.com/items?itemName=JustinClareburtMSFT.VSShortcutsManager
