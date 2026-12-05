$ErrorActionPreference = 'Stop'
$taskWorkspace = Split-Path -Parent $PSScriptRoot
$taskTools = Join-Path $taskWorkspace '.tools'
New-Item -ItemType Directory -Force $taskTools | Out-Null

if (-not (Test-Path -LiteralPath (Join-Path $taskTools 'node\node.exe'))) {
    $taskSums = (Invoke-WebRequest -UseBasicParsing 'https://nodejs.org/dist/latest-v22.x/SHASUMS256.txt').Content
    $taskLine = ($taskSums -split "`n" | Where-Object { $_ -match 'node-v22\.[0-9.]+-win-x64.zip$' } | Select-Object -First 1).Trim()
    if (-not $taskLine) { throw 'Official Node 22 checksum entry missing.' }
    $taskParts = $taskLine -split '\s+'
    $taskZip = Join-Path $taskTools 'node-runtime.zip'
    Invoke-WebRequest -UseBasicParsing ('https://nodejs.org/dist/latest-v22.x/' + $taskParts[1]) -OutFile $taskZip
    if ((Get-FileHash -LiteralPath $taskZip -Algorithm SHA256).Hash -ne $taskParts[0]) { throw 'Node checksum mismatch.' }
    $taskExtract = Join-Path $taskTools 'node-extracted'
    Expand-Archive -LiteralPath $taskZip -DestinationPath $taskExtract -Force
    $taskSource = (Get-ChildItem -LiteralPath $taskExtract -Directory | Select-Object -First 1).FullName
    $taskTarget = Join-Path $taskTools 'node'
    if (-not $taskSource.StartsWith($taskTools + '\') -or -not $taskTarget.StartsWith($taskTools + '\')) { throw 'Invalid runtime path.' }
    Move-Item -LiteralPath $taskSource -Destination $taskTarget
}

if (-not (Test-Path -LiteralPath (Join-Path $taskTools 'java\bin\java.exe'))) {
    # Firestore executes a Java jar; a portable JRE is sufficient, no Java compilation.
    $taskReleases = Invoke-RestMethod 'https://api.adoptium.net/v3/assets/latest/21/hotspot?architecture=x64&image_type=jre&os=windows&vendor=eclipse'
    $taskPackage = $taskReleases[0].binary.package
    if (-not $taskPackage.link.StartsWith('https://github.com/adoptium/temurin21-binaries/releases/')) { throw 'Unexpected Java distribution URL.' }
    $taskZip = Join-Path $taskTools 'java-runtime.zip'
    Invoke-WebRequest -UseBasicParsing $taskPackage.link -OutFile $taskZip
    if ((Get-FileHash -LiteralPath $taskZip -Algorithm SHA256).Hash -ne $taskPackage.checksum) { throw 'Java checksum mismatch.' }
    $taskExtract = Join-Path $taskTools 'java-extracted'
    Expand-Archive -LiteralPath $taskZip -DestinationPath $taskExtract -Force
    $taskSource = (Get-ChildItem -LiteralPath $taskExtract -Directory | Select-Object -First 1).FullName
    $taskTarget = Join-Path $taskTools 'java'
    if (-not $taskSource.StartsWith($taskTools + '\') -or -not $taskTarget.StartsWith($taskTools + '\')) { throw 'Invalid runtime path.' }
    Move-Item -LiteralPath $taskSource -Destination $taskTarget
}

& (Join-Path $taskTools 'node\node.exe') --version
& (Join-Path $taskTools 'java\bin\java.exe') -version
