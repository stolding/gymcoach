# Maakt de pagina-PNG's (nl, en) en de drie PDF's (nl, en, de) van de brochure
# met Microsoft Edge, zodat Segoe UI gebruikt wordt. Eerst de HTML bijwerken:
#
#   node tools/brochure-build.mjs; powershell -ExecutionPolicy Bypass -File tools/brochure-render.ps1

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$edge = @("${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
          "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe") |
        Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $edge) { throw 'Microsoft Edge niet gevonden.' }

$edgeProfile = Join-Path $env:TEMP 'gymcoach-brochure-edge'
$names = Get-Content (Join-Path $root 'documentatie\brochure\paginas.json') -Raw | ConvertFrom-Json
$langs = @(
  @{ code = 'nl'; img = 'documentatie\afbeeldingen';    pdf = 'documentatie\GymCoach-brochure.pdf' },
  @{ code = 'en'; img = 'documentatie\afbeeldingen\en'; pdf = 'documentatie\GymCoach-brochure-en.pdf' },
  @{ code = 'de'; img = $null;                          pdf = 'documentatie\GymCoach-brochure-de.pdf' }
)

function Url($path) { 'file:///' + ($path -replace '\\', '/') }
function Edge($extra, $path) {
  $argLine = "--headless --disable-gpu --hide-scrollbars --user-data-dir=`"$edgeProfile`" $extra `"$(Url $path)`""
  Start-Process -FilePath $edge -ArgumentList $argLine -Wait -WindowStyle Hidden
}

foreach ($l in $langs) {
  $dir = Join-Path $root "documentatie\brochure\$($l.code)"
  if ($l.img) {
    $imgDir = Join-Path $root $l.img
    foreach ($n in $names) {
      $out = Join-Path $imgDir "$n.png"
      Edge "--force-device-scale-factor=1.5 --window-size=794,1123 --screenshot=`"$out`"" (Join-Path $dir "$n.html")
      Write-Host $out
    }
  }
  $pdf = Join-Path $root $l.pdf
  Edge "--no-pdf-header-footer --print-to-pdf=`"$pdf`"" (Join-Path $dir 'alle.html')
  Write-Host $pdf
}
