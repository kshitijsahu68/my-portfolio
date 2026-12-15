param(
  [int]$Port = 8080
)

$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

if (-not (Test-Path "out")) {
  New-Item -ItemType Directory -Path "out" | Out-Null
}

$sources = Get-ChildItem -Path "src" -Filter "*.java" -Recurse | ForEach-Object { $_.FullName }
Write-Host "Compiling Java sources..."
& javac -encoding UTF-8 -d out $sources
if ($LASTEXITCODE -ne 0) {
  throw "Compilation failed"
}

Write-Host "Starting Designer Portfolio on http://127.0.0.1:$Port"
& java -cp out com.portfolio.Main $Port
