function y {
    $cwdFile = New-TemporaryFile -ErrorAction Stop
    $savedPwd = $env:PWD
    try {
        # Yazi prefers PWD over the process directory. A parent Bash can leave it stale.
        $env:PWD = $ExecutionContext.SessionState.Path.CurrentFileSystemLocation.ProviderPath
        yazi.exe --cwd-file "$($cwdFile.FullName)" @args
        if ($LASTEXITCODE -ne 0) { return }

        $cwd = Get-Content -LiteralPath $cwdFile.FullName -Raw -Encoding utf8
        if ($cwd -and $cwd -ne $PWD.Path -and (Test-Path -LiteralPath $cwd -PathType Container)) {
            Set-Location -LiteralPath $cwd
        }
    }
    finally {
        $env:PWD = $savedPwd
        [IO.File]::Delete($cwdFile.FullName)
    }
}
