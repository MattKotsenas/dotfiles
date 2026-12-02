param([Parameter(Mandatory)][string] $Path)
$ErrorActionPreference = 'Stop'
if ([IO.Directory]::Exists($Path)) {
    & eza --tree --level=2 --all --color=always -- $Path
} else {
    & bat -n --color=always -- $Path
}
if ($LASTEXITCODE -ne 0) { throw "Preview failed with exit code $LASTEXITCODE." }
