param(
  [string]$OutputPath = (Join-Path $PSScriptRoot 'short_hike_island_itch.zip')
)

$ErrorActionPreference = 'Stop'
$files = @('index.html', 'style.css', 'main.js', 'regions.js', 'world.js', 'player.js', 'quests.js', 'audio.js')
foreach ($file in $files) {
  $path = Join-Path $PSScriptRoot $file
  if (-not (Test-Path -LiteralPath $path -PathType Leaf)) {
    throw "Required game file is missing: $file"
  }
}

if (Test-Path -LiteralPath $OutputPath) {
  Remove-Item -LiteralPath $OutputPath -Force
}
Compress-Archive -Path ($files | ForEach-Object { Join-Path $PSScriptRoot $_ }) -DestinationPath $OutputPath -CompressionLevel Optimal
Write-Host "Created itch.io package: $OutputPath"
