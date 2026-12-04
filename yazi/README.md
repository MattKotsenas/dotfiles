# Yazi in PowerShell

After running the [dotfiles installer](../README.md), reopen your terminal and run `y`. Press lowercase `q` to quit and bring PowerShell to the directory you were browsing, or uppercase `Q` to quit and stay where you started. Press `o` to open a text file in Neovim, or `O` to choose another opener such as VS Code. Press F1 for the key map.

The installer links the settings into `%APPDATA%\yazi\config` and sets the `YAZI_FILE_ONE` user variable to Git for Windows' `file.exe` if you haven't set it. For a nonstandard Git installation, set that variable to the full path of Git's `usr\bin\file.exe` before running the installer. Run `ya env` to check the active settings and detected tools.

The [settings](yazi.toml) keep the three-pane layout, give the preview half the width, show file sizes and hidden files, and sort names naturally. The color scheme is [Catppuccin Mocha Mauve](https://github.com/catppuccin/yazi/blob/d62802be39210ea10e54b3e3b09735c6cb9e57c1/themes/mocha/catppuccin-mocha-mauve.toml) with the same Mocha syntax theme as bat.
