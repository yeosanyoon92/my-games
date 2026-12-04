$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$output = Join-Path $root "celeste_cyber_itch.zip"
$files = @("index.html", "style.css", "main.js", "physics.js", "levels.js", "audio.js")
foreach ($file in $files) {
    if (-not (Test-Path (Join-Path $root $file) -PathType Leaf)) {
        throw "Required game file is missing: $file"
    }
}
if (Test-Path $output) { Remove-Item -LiteralPath $output -Force }
Compress-Archive -Path ($files | ForEach-Object { Join-Path $root $_ }) -DestinationPath $output -CompressionLevel Optimal
Write-Output "Created $output"
