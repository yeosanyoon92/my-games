param([switch]$NoBrowser)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$rootPrefix = [IO.Path]::GetFullPath($root).TrimEnd('\') + '\'
$url = "http://localhost:8101/"

if (-not (Test-Path -LiteralPath (Join-Path $root "index.html") -PathType Leaf)) {
    throw "index.html was not found in $root"
}

$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add($url)
try {
    $listener.Start()
}
catch {
    $listener.Close()
    try {
        $response = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 2
        if ($response.StatusCode -ne 200) { throw "Port 8101 is already in use." }
        if (-not $NoBrowser) { Start-Process $url }
        exit 0
    }
    catch {
        throw "Could not start the game server on port 8101: $($_.Exception.Message)"
    }
}

$types = @{
    ".html" = "text/html; charset=utf-8"
    ".js"   = "text/javascript; charset=utf-8"
    ".css"  = "text/css; charset=utf-8"
}

try {
    if (-not $NoBrowser) { Start-Process $url }
    Write-Host "GLITCH ASCENT is running at $url. Close this window to stop the server."
    while ($listener.IsListening) {
        $context = $listener.GetContext()
        $relative = [Uri]::UnescapeDataString($context.Request.Url.AbsolutePath.TrimStart('/'))
        if ([string]::IsNullOrWhiteSpace($relative)) { $relative = "index.html" }
        $file = [IO.Path]::GetFullPath((Join-Path $root $relative))

        if (-not $file.StartsWith($rootPrefix, [StringComparison]::OrdinalIgnoreCase) -or
            -not (Test-Path -LiteralPath $file -PathType Leaf)) {
            $context.Response.StatusCode = 404
            $context.Response.Close()
            continue
        }

        $extension = [IO.Path]::GetExtension($file).ToLowerInvariant()
        if ($types.ContainsKey($extension)) { $context.Response.ContentType = $types[$extension] }
        $context.Response.Headers["Cache-Control"] = "no-store"
        $bytes = [IO.File]::ReadAllBytes($file)
        $context.Response.ContentLength64 = $bytes.Length
        $context.Response.OutputStream.Write($bytes, 0, $bytes.Length)
        $context.Response.Close()
    }
}
finally {
    $listener.Stop()
    $listener.Close()
}
