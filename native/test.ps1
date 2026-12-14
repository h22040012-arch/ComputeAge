param([string]$Compiler, [string[]]$Options)
$ErrorActionPreference = 'Stop'
$temp = Join-Path $PSScriptRoot ('check-' + [Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path "$temp\game" -Force | Out-Null
Copy-Item -Path .\dist\*.dll -Destination $temp
Copy-Item -LiteralPath .\test.html -Destination "$temp\game\index.html"
[IO.File]::WriteAllText("$temp\game\asset.txt", 'asset-ok')
& $Compiler @Options /main:Smoke "/out:$temp\Smoke.exe" ComputeAge.cs Inference.cs Smoke.cs
if ($LASTEXITCODE -ne 0) { throw 'Test compilation failed.' }
foreach ($pass in 1,2) {
    $process = Start-Process -FilePath "$temp\Smoke.exe" -ArgumentList "$pass" -WorkingDirectory $temp -PassThru -WindowStyle Hidden
    if (!$process.WaitForExit(25000)) { $process.Kill(); throw "Test $pass timed out" }
    Get-Content -LiteralPath "$temp\result.txt" -Encoding UTF8
    if ($process.ExitCode -ne 0) { throw "Test $pass failed" }
    Start-Sleep -Milliseconds 1200
}
