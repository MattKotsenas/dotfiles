# YASB's workspace model exposes window icons but flattens the containers.
# Send only stack membership and selection, keyed by monitor and workspace.
using namespace System.IO.Pipes

$ErrorActionPreference = 'Stop'
$parent = (Get-Process -Id $PID).Parent
$exit = $parent.WaitForExitAsync()
$name = "yasb-stacks-$([guid]::NewGuid())"
$pipe = [NamedPipeServerStream]::new($name, 'In', 1, 'Byte', 'Asynchronous,CurrentUserOnly', 1048576, 0)

try {
    komorebic.exe subscribe-pipe $name > $null
    if ($LASTEXITCODE) { throw "Komorebi subscription failed ($LASTEXITCODE)" }
    $pipe.WaitForConnectionAsync().WaitAsync([TimeSpan]::FromSeconds(5)).GetAwaiter().GetResult() > $null
    $reader = [IO.StreamReader]::new($pipe)
    $previous = $null

    while (!$exit.IsCompleted) {
        $read = $reader.ReadLineAsync()
        if ([Threading.Tasks.Task]::WhenAny($exit, $read).Result -eq $exit) { break }
        $line = $read.GetAwaiter().GetResult()
        if ($null -eq $line) { break }

        $monitors = ($line | ConvertFrom-Json -AsHashtable).state.monitors.elements
        $stacks = foreach ($monitor in $monitors) {
            $workspaces = $monitor.workspaces
            $ws = $workspaces.elements[$workspaces.focused]
            $container = $ws.monocle_container ?? $ws.containers.elements[$ws.containers.focused]
            $windows = $container.windows
            if ($ws.layer -eq 'Tiling' -and !$ws.maximized_window -and $windows.elements.Count -gt 1) {
                @{ workspace = $workspaces.focused; selected = $windows.focused; handles = $windows.elements.hwnd }
            } else {
                @{}
            }
        }

        $json = ConvertTo-Json -InputObject @($stacks) -Compress
        if ($json -ne $previous) {
            [Console]::WriteLine($json)
            $previous = $json
        }
    }
} finally {
    $pipe.Dispose()
}
