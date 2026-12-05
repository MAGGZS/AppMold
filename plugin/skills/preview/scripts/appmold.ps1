<#
.SYNOPSIS
  Opens a URL in AppMold and, optionally, saves a capture of the phone screen.

.EXAMPLE
  appmold.ps1 -FindDevServer
  appmold.ps1 -Url localhost:5173
  appmold.ps1 -Url localhost:5173 -Device iphone-se-3 -Capture C:\tmp\se.png
  appmold.ps1 -Url localhost:5173 -Landscape -Capture C:\tmp\land.png -Wait 1500

.NOTES
  Exit codes: 0 ok, 1 capture failed, 2 AppMold not installed, 3 no dev server found.
#>
[CmdletBinding()]
param(
  [string]$Url,
  [ValidateSet('iphone-16', 'iphone-16-plus', 'iphone-16-pro', 'iphone-16-pro-max', 'iphone-se-3', 'galaxy-s24', 'pixel-9', 'android-compacto')]
  [string]$Device,
  [switch]$Landscape,
  [switch]$Portrait,
  [string]$Capture,
  [int]$Wait = 800,
  [int]$Timeout = 45,
  [switch]$FindDevServer,
  [switch]$Locate
)

$ErrorActionPreference = 'Stop'
$Releases = 'https://github.com/MAGGZS/AppMold/releases/latest'

function Find-AppMold {
  if ($env:APPMOLD_EXE -and (Test-Path $env:APPMOLD_EXE)) { return $env:APPMOLD_EXE }
  $candidatos = @(
    (Join-Path $env:LOCALAPPDATA 'Programs\AppMold\AppMold.exe'),
    (Join-Path $env:ProgramFiles 'AppMold\AppMold.exe')
  )
  foreach ($c in $candidatos) { if ($c -and (Test-Path $c)) { return $c } }
  # The installer registers the appmold:// protocol with the exe path.
  $cmd = (Get-ItemProperty -Path 'Registry::HKEY_CURRENT_USER\Software\Classes\appmold\shell\open\command' -ErrorAction SilentlyContinue).'(default)'
  if ($cmd -and $cmd -match '^"([^"]+\.exe)"') { if (Test-Path $Matches[1]) { return $Matches[1] } }
  return $null
}

if ($FindDevServer) {
  $portas = 5173, 5174, 3000, 3001, 4321, 4200, 8080, 8000, 5000, 4173, 8081, 1234
  $abertas = Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue |
    Where-Object { $portas -contains $_.LocalPort } |
    Select-Object -ExpandProperty LocalPort -Unique | Sort-Object
  if (-not $abertas) { Write-Output 'No dev server listening on the usual ports.'; exit 3 }
  foreach ($p in $abertas) { Write-Output "http://localhost:$p" }
  exit 0
}

$exe = Find-AppMold
if ($Locate) {
  if ($exe) { Write-Output $exe; exit 0 }
  Write-Output "AppMold is not installed. Download: $Releases"; exit 2
}
if (-not $exe) {
  Write-Output "AppMold is not installed. Download the installer from $Releases, or set APPMOLD_EXE to the path of AppMold.exe."
  exit 2
}
if (-not $Url) { Write-Error 'Pass -Url (for example -Url localhost:5173).' }

$argumentos = @('--url', $Url)
if ($Device) { $argumentos += @('--device', $Device) }
if ($Landscape) { $argumentos += '--landscape' }
if ($Portrait) { $argumentos += '--portrait' }

if ($Capture) {
  $Capture = [System.IO.Path]::GetFullPath($Capture)
  if ($Capture -notmatch '\.png$') { $Capture += '.png' }
  Remove-Item -LiteralPath $Capture, "$Capture.error.txt" -ErrorAction SilentlyContinue
  $argumentos += @('--capture', $Capture, '--wait', $Wait)
}

# AppMold keeps a single window: if it is already open, this launch hands the
# request over to it and exits at once, so the capture is awaited by polling.
Start-Process -FilePath $exe -ArgumentList ($argumentos | ForEach-Object { if ("$_" -match '\s') { "`"$_`"" } else { "$_" } }) | Out-Null
Write-Output "Opened $Url in AppMold ($exe)."

if (-not $Capture) { exit 0 }
$limite = (Get-Date).AddSeconds($Timeout)
while ((Get-Date) -lt $limite) {
  if (Test-Path -LiteralPath $Capture) { Write-Output "Capture: $Capture"; exit 0 }
  if (Test-Path -LiteralPath "$Capture.error.txt") {
    Write-Output "Capture failed: $(Get-Content -LiteralPath "$Capture.error.txt" -Raw)"
    exit 1
  }
  Start-Sleep -Milliseconds 300
}
Write-Output "Capture failed: no file after $Timeout s. An AppMold older than 1.1.0 ignores --capture; update it from $Releases."
exit 1
