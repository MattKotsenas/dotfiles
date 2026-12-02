function Get-TvPathSource {
    param([string] $Line, [int] $Cursor, $Completion, [switch] $Files)
    if ($PWD.Provider.Name -ne 'FileSystem' -or $Completion.ReplacementIndex -lt 0) { return }
    $start = $Completion.ReplacementIndex; $length = $Completion.ReplacementLength
    $errors = $null
    $ast = [Management.Automation.Language.Parser]::ParseInput($Line, [ref]$null, [ref]$errors)
    if ($errors.Count) {
        if ($errors.Count -ne 1 -or $errors[0].ErrorId -ne 'TerminatorExpectedAtEndOfString' -or
            $errors[0].Extent.StartOffset -ne $start -or $errors[0].Extent.EndOffset -ne ($start + $length)) { return }
        if (-not $Completion.CompletionMatches.Count) {
            $context = TabExpansion2 $Line $start
            if (@($context.CompletionMatches | Where-Object ResultType -NotIn ProviderItem,ProviderContainer).Count) { return }
        }
    }
    $argument = $ast.Find({
        param($node)
        $node -is [Management.Automation.Language.StringConstantExpressionAst] -and
            $node.Extent.StartOffset -eq $start -and $node.Extent.EndOffset -eq ($start + $length)
    }, $true)
    if ($length -and -not $argument) { return }
    $command = if ($argument) { $argument.Parent } else {
        $ast.FindAll({
            param($node)
            $node -is [Management.Automation.Language.CommandAst] -and $node.Extent.StartOffset -le $Cursor -and
                ($node.Extent.EndOffset -ge $Cursor -or
                    $Line.Substring($node.Extent.EndOffset, $Cursor - $node.Extent.EndOffset).Trim().Length -eq 0)
        }, $true) | Sort-Object { $_.Extent.StartOffset } -Descending | Select-Object -First 1
    }
    if ($command -isnot [Management.Automation.Language.CommandAst] -or $argument -eq $command.CommandElements[0]) { return }
    $name = $command.GetCommandName()
    if (-not $name) { return }
    $info = Get-Command $name -ErrorAction Ignore | Select-Object -First 1
    if ($info -is [Management.Automation.AliasInfo]) { $info = $info.ResolvedCommand }
    if (-not $info -or (-not $Files -and $info.Name -in 'Set-Location','Push-Location')) { return }
    $word = if ($argument) { $argument.Value } else { '' }
    $elements = @($command.CommandElements)
    if ($info.CommandType -eq 'Application' -and $info.Name -match '^git(\.exe)?$') {
        if ($elements.Count -ge 2 -and $elements[1].Extent.Text -eq 'branch') { return }
        if ($elements.Count -ge 2 -and $elements[1].Extent.Text -in 'switch','checkout' -and
            $start -gt $elements[1].Extent.EndOffset -and -not $word.StartsWith('-') -and
            -not @($elements | Where-Object { $_.Extent.StartOffset -gt $elements[1].Extent.EndOffset -and $_.Extent.EndOffset -le $start }).Count) {
            return [pscustomobject]@{ Channel='git-branch'; Root=$PWD.ProviderPath; Prefix=''; Query=$word; Start=$start; Length=$length; Directory=$false }
        }
    }
    if ($command.Redirections.Count -or
        @($Completion.CompletionMatches | Where-Object ResultType -NotIn ProviderItem,ProviderContainer).Count) { return }
    $navigation = $info.Name -in 'Set-Location','Push-Location','__zoxide_z'
    $queryArguments = @($elements | Select-Object -Skip 1)
    $wholeQuery = $info.Name -eq '__zoxide_z' -and -not @($queryArguments | Where-Object {
        $_ -isnot [Management.Automation.Language.StringConstantExpressionAst] -or
            $_.Value -in '.','..','~','+' -or $_.Value.StartsWith('-') -or $_.Value -match '[/\\:]'
    }).Count
    if ($navigation -and -not $wholeQuery -and ($elements.Count -gt 2 -or
        @($queryArguments | Where-Object { $_ -is [Management.Automation.Language.CommandParameterAst] }).Count)) { return }
    if ($word.StartsWith('-') -or $word -eq '+' -or $word.StartsWith('~') -or
        ($word.Contains(':') -and -not [IO.Path]::IsPathFullyQualified($word))) { return }
    if ($word -in '.','..' -or $word -match '[/\\]\.\.?$') { $word += [IO.Path]::DirectorySeparatorChar }
    $slash = $word.LastIndexOfAny([char[]]'/\')
    $prefix = if ($slash -ge 0) { $word.Substring(0, $slash + 1) } else { '' }
    try { $root = Resolve-Path -LiteralPath $(if ($prefix) { $prefix } else { '.' }) -ErrorAction Stop } catch { return }
    if ($root.Provider.Name -ne 'FileSystem' -or -not [IO.Directory]::Exists($root.ProviderPath)) { return }
    if ($wholeQuery -and $queryArguments.Count) {
        $start = $queryArguments[0].Extent.StartOffset
        $length = $queryArguments[-1].Extent.EndOffset - $start
    }
    [pscustomobject]@{
        Channel = if ($wholeQuery) { 'z' } elseif ($navigation) { 'dirs' } else { 'files' }
        Root=$root.ProviderPath; Prefix=$prefix; Start=$start; Length=$length; Directory=$navigation
        Query = if ($wholeQuery) { $queryArguments.Value -join ' ' } else { $word.Substring($slash + 1) }
    }
}

function Get-TvDeepDirectorySource {
    param([string] $Line, [int] $Cursor)
    if ($Cursor -ne $Line.Length -or $PWD.Provider.Name -ne 'FileSystem') { return }
    # ** is an explicit directory search only in a simple cd draft.
    $match = [regex]::Match($Line, '(?i)\A[ \t]*cd[ \t]+(?<term>\*\*(?<name>[\p{L}\p{N}_.-]+))[ \t]*\z')
    if (-not $match.Success) { return }
    $term = $match.Groups['term']
    [pscustomobject]@{
        # Anchor fd's relative record so PowerShell cannot expand a leading ~/.
        Channel='deep-dirs'; Root=$PWD.ProviderPath; Prefix='./'; Query=$match.Groups['name'].Value
        Start=$term.Index; Length=$term.Length; Directory=$true
    }
}

function Get-TvDirectoryInsertion {
    param([string] $Text)
    # Match PSReadLine: the separator and cursor belong inside a closing quote.
    $end = $Text.Length
    if ($Text -match '[''"\u2018-\u201f]$') { $end-- }
    if ($end -gt 0 -and $Text[$end - 1] -notin '/', '\') {
        $Text = $Text.Insert($end, [string][IO.Path]::DirectorySeparatorChar)
        $end++
    }
    [pscustomobject]@{ Text=$Text; Cursor=$end }
}

function Get-TvCompletionEdit {
    param([string] $Line, [int] $Cursor, [scriptblock] $PickCompletion, [scriptblock] $PickPath, [switch] $Files)
    $unchanged = [pscustomobject]@{ Text=$Line; Cursor=$Cursor }
    $directory = $false
    $source = if (-not $Files) { Get-TvDeepDirectorySource $Line $Cursor }
    if (-not $source) {
        $completion = TabExpansion2 $Line $Cursor
        $source = Get-TvPathSource $Line $Cursor $completion -Files:$Files
    }
    if ($Files) {
        if ($PWD.Provider.Name -ne 'FileSystem') { return $unchanged }
        if (-not $source) {
            $source = [pscustomobject]@{
                Root=$PWD.ProviderPath; Prefix=''; Query=''
                Start=[Math]::Max(0, $completion.ReplacementIndex); Length=[Math]::Max(0, $completion.ReplacementLength)
            }
            if ($completion.ReplacementIndex -lt 0) { $source.Start=$Cursor; $source.Length=0 }
        }
        $source | Add-Member -NotePropertyMembers @{ Channel='files'; Directory=$false } -Force
    }
    if ($source) {
        $selection = @(& $PickPath $source.Channel $source.Root $source.Query)
        if (-not $selection.Count) { return $unchanged }
        if ($selection.Count -ne 1 -or $selection[0] -isnot [string]) { throw 'Choose one entry.' }
        if ($source.Channel -ne 'git-branch') {
            $target = [IO.Path]::Combine($source.Root, $selection[0])
            $directory = [IO.Directory]::Exists($target)
            if (-not $directory -and
                ($source.Directory -or -not [IO.File]::Exists($target))) { throw 'TV did not return an existing path.' }
        }
        $insert = "'" + (($source.Prefix + $selection[0]) -replace "['\u2018-\u201b]", '$0$0') + "'"
        if ($source.Channel -eq 'deep-dirs') { $insert = "-LiteralPath $insert" }
        $start=$source.Start; $length=$source.Length
    } else {
        if (-not $completion.CompletionMatches.Count) { return $unchanged }
        $selection = @(& $PickCompletion $completion.CompletionMatches)
        if (-not $selection.Count) { return $unchanged }
        if ($selection.Count -ne 1 -or $selection[0] -notin $completion.CompletionMatches) { throw 'Choose one completion.' }
        $insert = $selection[0].CompletionText
        $directory = $selection[0].ResultType -eq 'ProviderContainer'
        $start=$completion.ReplacementIndex; $length=$completion.ReplacementLength
    }
    $insertion = if ($directory) { Get-TvDirectoryInsertion $insert }
                 else { [pscustomobject]@{ Text=$insert; Cursor=$insert.Length } }
    [pscustomobject]@{ Text=$Line.Remove($start, $length).Insert($start, $insertion.Text); Cursor=$start + $insertion.Cursor }
}

function Invoke-TvPicker {
    param([string[]] $Entries, [string] $Channel, [string] $Root=$PWD.ProviderPath, [string] $Query='', [string] $Title='PowerShell completions')
    # TV reads keys from the console and renders on stderr; only selections go to stdout.
    $process = [Diagnostics.Process]::new(); $started=$false
    $x=[Console]::CursorLeft; $y=[Console]::CursorTop; $scroll=0
    try {
        $psi = $process.StartInfo
        $psi.FileName = (Get-Command tv -CommandType Application -ErrorAction Stop).Source
        $psi.UseShellExecute=$false; $psi.RedirectStandardOutput=$true
        $psi.StandardOutputEncoding = [Text.UTF8Encoding]::new($false)
        $psi.WorkingDirectory = $Root
        if ($Channel -eq 'deep-dirs') {
            # Filter at the source without embedding the fragment in a shell command.
            $psi.Environment['TV_DIRECTORY_QUERY'] = $Query
            $Query = ''
        }
        $arguments = @('--inline','--no-remote','--input',$Query,
            '--keybindings','tab="select_next_entry";backtab="select_prev_entry";f4="cycle_sources"')
        if ($PSBoundParameters.ContainsKey('Entries')) {
            $psi.RedirectStandardInput=$true; $psi.StandardInputEncoding=[Text.UTF8Encoding]::new($false)
            $arguments += @('--source-command','echo','--no-preview','--no-sort','--input-header',$Title,
                '--source-display','{split:\t:1}','--source-output','{split:\t:0}')
        } else {
            $arguments += $Channel
            if ($Channel -eq 'z') { $arguments += '--no-sort' }
        }
        foreach ($argument in $arguments) { $psi.ArgumentList.Add($argument) }
        [Console]::WriteLine()
        $scroll = [Math]::Max(0, 15 - ([Console]::WindowHeight - ([Console]::CursorTop - [Console]::WindowTop)))
        $started = $process.Start()
        $read = $process.StandardOutput.ReadToEndAsync()
        if ($psi.RedirectStandardInput) {
            $process.StandardInput.NewLine = "`n"
            foreach ($entry in $Entries) { $process.StandardInput.WriteLine($entry) }
            $process.StandardInput.Close()
        }
        $process.WaitForExit()
        $selected = $read.GetAwaiter().GetResult().TrimEnd("`r", "`n")
        if ($process.ExitCode -notin 0,130) { throw "TV exited with code $($process.ExitCode)." }
        if ($selected.Length) { $selected -split '\r?\n' }
    } finally {
        if ($started -and -not $process.HasExited) { $process.Kill($true); $process.WaitForExit() }
        $process.Dispose()
        [Console]::SetCursorPosition($x, [Math]::Max(0, $y - $scroll))
        [Console]::Write("`e[J")
    }
}

function Select-TvCompletion {
    param([object[]] $Candidates, [string] $Query='', [string] $Title='PowerShell completions')
    if (-not $Candidates.Count) { return }
    $entries = @(for ($i=0; $i -lt $Candidates.Count; $i++) {
        "$i`t" + ($Candidates[$i].CompletionText -replace '[\x00-\x1f\x7f]', ' ')
    })
    $selection = @(Invoke-TvPicker -Entries $entries -Query $Query -Title $Title)
    if (-not $selection.Count) { return }
    $index=0
    if ($selection.Count -ne 1 -or -not [int]::TryParse($selection[0], [ref]$index) -or $index -lt 0 -or $index -ge $Candidates.Count) {
        throw 'TV returned an invalid completion identity.'
    }
    $Candidates[$index]
}

function Invoke-TvCompletion {
    param([switch] $Files)
    $line=$null; $cursor=0
    [Microsoft.PowerShell.PSConsoleReadLine]::GetBufferState([ref]$line, [ref]$cursor)
    try {
        $edit = Get-TvCompletionEdit $line $cursor -Files:$Files -PickCompletion {
            param($candidates) Select-TvCompletion -Candidates $candidates
        } -PickPath {
            param($channel,$root,$query) Invoke-TvPicker -Channel $channel -Root $root -Query $query
        }
        if ($edit.Text -ceq $line -and $edit.Cursor -eq $cursor) { return }
        [Microsoft.PowerShell.PSConsoleReadLine]::Replace(0, $line.Length, $edit.Text)
        [Microsoft.PowerShell.PSConsoleReadLine]::SetCursorPosition($edit.Cursor)
    } catch {
        Write-Host "`nTV completion failed: $($_.Exception.Message)" -ForegroundColor Red
        [Microsoft.PowerShell.PSConsoleReadLine]::InvokePrompt()
    }
}

function Get-TvHistoryCommands {
    param([string] $HistoryPath)
    $commands = [Collections.Generic.List[string]]::new()
    $record = [Text.StringBuilder]::new()
    # PSReadLine 2.4.5 History.cs encodes embedded newlines with trailing backticks.
    # https://github.com/PowerShell/PSReadLine/blob/v2.4.5/PSReadLine/History.cs#L517
    if ($HistoryPath -and (Test-Path -LiteralPath $HistoryPath)) {
        foreach ($line in (Get-Content -LiteralPath $HistoryPath -ReadCount 0 -ErrorAction Stop)) {
            if ($line.EndsWith('`')) {
                $null = $record.Append($line, 0, $line.Length - 1).Append("`n")
            } else {
                $null = $record.Append($line)
                if (-not [string]::IsNullOrWhiteSpace($record.ToString())) { $commands.Add($record.ToString()) }
                $null = $record.Clear()
            }
        }
    }
    $commands.ToArray()
}

function Invoke-TvHistory {
    $line=$null; $cursor=0
    [Microsoft.PowerShell.PSConsoleReadLine]::GetBufferState([ref]$line, [ref]$cursor)
    try {
        $commands = @(Get-TvHistoryCommands (Get-PSReadLineOption).HistorySavePath)
        $seen = [Collections.Generic.HashSet[string]]::new([StringComparer]::Ordinal)
        $candidates = @(for ($i=$commands.Count-1; $i -ge 0; $i--) {
            if ($seen.Add($commands[$i])) { [pscustomobject]@{ CompletionText=$commands[$i] } }
        })
        $selected = @(Select-TvCompletion -Candidates $candidates -Query $line.Substring(0,$cursor) -Title 'PowerShell history')
        if ($selected.Count -eq 1) {
            [Microsoft.PowerShell.PSConsoleReadLine]::Replace(0, $line.Length, $selected[0].CompletionText)
            [Microsoft.PowerShell.PSConsoleReadLine]::SetCursorPosition($selected[0].CompletionText.Length)
        }
    } catch {
        Write-Host "`nTV history failed: $($_.Exception.Message)" -ForegroundColor Red
        [Microsoft.PowerShell.PSConsoleReadLine]::InvokePrompt()
    }
}

function Enable-Television {
    $env:TELEVISION_CONFIG = Join-Path $env:USERPROFILE '.config/television'
    if (-not (Get-Command tv -CommandType Application -ErrorAction Ignore) -or
        -not (Test-Path -LiteralPath (Join-Path $env:TELEVISION_CONFIG 'config.toml'))) {
        Write-Warning 'TV integration needs television and its dotfiles links. Run the dotfiles installer to set them up.'
        return
    }
    $completions = & tv completions power-shell | Out-String
    if ($LASTEXITCODE -ne 0) { throw 'TV argument-completion setup failed.' }
    Invoke-Expression $completions
    Set-PSReadLineKeyHandler -Key Tab -BriefDescription TvCompletion -ScriptBlock { Invoke-TvCompletion }
    Set-PSReadLineKeyHandler -Key Shift+Tab -Function MenuComplete
    Set-PSReadLineKeyHandler -Key Ctrl+r -BriefDescription TvHistory -ScriptBlock { Invoke-TvHistory }
    Set-PSReadLineKeyHandler -Key Ctrl+t -BriefDescription TvFiles -ScriptBlock { Invoke-TvCompletion -Files }
    Remove-PSReadLineKeyHandler -Key Alt+c
}
