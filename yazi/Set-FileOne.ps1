$ErrorActionPreference = 'Stop'
$fileOne = [Environment]::GetEnvironmentVariable('YAZI_FILE_ONE', 'User')
if (-not $fileOne) {
    $fileOne = Join-Path $env:ProgramFiles 'Git/usr/bin/file.exe'
}
if (-not [IO.Path]::IsPathFullyQualified($fileOne) -or -not (Test-Path -LiteralPath $fileOne -PathType Leaf)) {
    throw 'Set the YAZI_FILE_ONE user variable to the full path of usr\bin\file.exe in your Git for Windows installation.'
}

if (-not [Environment]::GetEnvironmentVariable('YAZI_FILE_ONE', 'User')) {
    [Environment]::SetEnvironmentVariable('YAZI_FILE_ONE', $fileOne, 'User')
}
