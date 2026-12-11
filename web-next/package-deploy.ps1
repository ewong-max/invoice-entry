# Builds the app and creates ..\deploy-next\InvoiceEntry (runs without Node installed).
# Run:  powershell -ExecutionPolicy Bypass -File package-deploy.ps1
$ErrorActionPreference = "Stop"
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$out = Join-Path (Split-Path $here -Parent) "deploy-next\InvoiceEntry"
Set-Location $here

npm run build
if ($LASTEXITCODE) { throw "next build failed" }

if (Test-Path $out) {
  # keep any existing data folder
  Get-ChildItem $out -Exclude data | Remove-Item -Recurse -Force
}
New-Item -ItemType Directory -Force "$out\app", "$out\node" | Out-Null

# Next.js standalone server + static files
Copy-Item ".next\standalone\*" "$out\app" -Recurse -Force
Copy-Item ".next\static" "$out\app\.next\static" -Recurse -Force
if (Test-Path "public") { Copy-Item "public" "$out\app\public" -Recurse -Force }
Remove-Item "$out\app\data" -Recurse -Force -ErrorAction SilentlyContinue   # never ship dev data

# Portable Node runtime
Copy-Item (Get-Command node).Source "$out\node\node.exe"

# Launcher exe
$csc = "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
& $csc /nologo /target:winexe /optimize "/out:$out\InvoiceEntry.exe" /r:System.Windows.Forms.dll "$here\launcher\Launcher.cs"
if ($LASTEXITCODE) { throw "launcher compile failed" }

Copy-Item "$here\launcher\README.txt" "$out\README.txt"
Write-Host "Packaged: $out\InvoiceEntry.exe"
