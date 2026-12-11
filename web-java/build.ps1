# Builds InvoiceWeb into ..\deploy-web\InvoiceWeb (exe + bundled Java runtime).
# Needs a JDK 17+ (jpackage). Run:  powershell -ExecutionPolicy Bypass -File build.ps1
$ErrorActionPreference = "Stop"
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$jdk = $env:JAVA_HOME
if (-not $jdk) { $jdk = (Get-ChildItem "C:\Program Files\Microsoft" -Directory -Filter "jdk-*" | Sort-Object Name -Descending | Select-Object -First 1).FullName }
$bin = Join-Path $jdk "bin"
$build = Join-Path $here "build"
$deploy = Join-Path (Split-Path $here -Parent) "deploy-web"

Remove-Item $build -Recurse -Force -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Force "$build\classes", "$build\jar" | Out-Null

& "$bin\javac.exe" --release 21 -encoding UTF-8 -d "$build\classes" "$here\src\InvoiceWeb.java"
if ($LASTEXITCODE) { throw "javac failed" }
Copy-Item "$here\src\index.html" "$build\classes\index.html"
& "$bin\jar.exe" --create --file "$build\jar\InvoiceWeb.jar" --main-class InvoiceWeb -C "$build\classes" .
if ($LASTEXITCODE) { throw "jar failed" }

Remove-Item "$deploy\InvoiceWeb" -Recurse -Force -ErrorAction SilentlyContinue
& "$bin\jpackage.exe" --type app-image --name InvoiceWeb --app-version 1.0 `
    --input "$build\jar" --main-jar InvoiceWeb.jar --main-class InvoiceWeb `
    --add-modules java.base,jdk.httpserver,java.net.http `
    --jlink-options "--strip-debug --no-header-files --no-man-pages --compress=zip-6" `
    --dest $deploy
if ($LASTEXITCODE) { throw "jpackage failed" }
Write-Host "Built: $deploy\InvoiceWeb\InvoiceWeb.exe"
