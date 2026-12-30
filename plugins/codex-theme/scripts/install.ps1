param([string]$ElectronPath)
$ErrorActionPreference = 'Stop'
$homeDir = Join-Path $env:LOCALAPPDATA 'CodexThemePlugin'
$runtimeDir = Join-Path $homeDir 'runtime\electron'
New-Item -ItemType Directory -Force -Path $homeDir | Out-Null
if (-not (Test-Path -LiteralPath (Join-Path $runtimeDir 'electron.exe'))) {
  $source = $null
  $candidates = @($env:CODEX_THEME_ELECTRON, $ElectronPath, (Join-Path $env:LOCALAPPDATA 'Programs\electron\electron.exe'))
  $cmd = Get-Command electron.exe -ErrorAction SilentlyContinue
  if ($cmd) { $candidates += $cmd.Source }
  foreach ($c in $candidates) { if ($c -and (Test-Path -LiteralPath $c)) { $source = $c; break } }
  if (-not $source) { throw 'Electron runtime not found. Set CODEX_THEME_ELECTRON or pass -ElectronPath to electron.exe.' }
  $srcDir = if ((Get-Item -LiteralPath $source).PSIsContainer) { $source } else { Split-Path -Parent $source }
  New-Item -ItemType Directory -Force -Path $runtimeDir | Out-Null
  Copy-Item -Path (Join-Path $srcDir '*') -Destination $runtimeDir -Recurse -Force
}
Write-Output "Codex Theme runtime ready: $runtimeDir"
