$ErrorActionPreference = 'Stop'

$running = Get-Process -Name "StockScreener" -ErrorAction SilentlyContinue
if ($running) {
    Write-Host "Stopping running StockScreener..."
    $running | Stop-Process -Force
    $running | Wait-Process -Timeout 10 -ErrorAction SilentlyContinue
}

Write-Host "1/3 Building Spring Boot JAR..."
.\mvnw.cmd clean package -DskipTests
if ($LASTEXITCODE -ne 0) {
    throw "Maven build failed (exit code $LASTEXITCODE). If target\stock-screener.jar is locked, stop any running java -jar process using it."
}

$jarPath = "target\stock-screener.jar"
if (-not (Test-Path $jarPath)) {
    throw "Expected JAR not found at $jarPath"
}

$stagingDir = "target\jpackage-input"
if (Test-Path $stagingDir) {
    Remove-Item $stagingDir -Recurse -Force
}
New-Item -ItemType Directory -Path $stagingDir | Out-Null
Copy-Item $jarPath -Destination $stagingDir

$distAppDir = "dist\StockScreener"
if (Test-Path $distAppDir) {
    Remove-Item $distAppDir -Recurse -Force
}

Write-Host "2/3 Packaging StockScreener.exe with jpackage..."
jpackage `
  --type app-image `
  --name "StockScreener" `
  --input $stagingDir `
  --main-jar "stock-screener.jar" `
  --main-class "org.springframework.boot.loader.launch.JarLauncher" `
  --dest "dist" `
  --arguments "--desktop"
if ($LASTEXITCODE -ne 0) {
    throw "jpackage failed (exit code $LASTEXITCODE)."
}

Write-Host "3/3 Copying .env if present..."
if (Test-Path ".env") {
    Copy-Item ".env" -Destination (Join-Path $distAppDir ".env") -Force
}

Write-Host ""
Write-Host "Done! Run: $distAppDir\StockScreener.exe"
