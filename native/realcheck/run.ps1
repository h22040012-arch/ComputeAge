param([switch]$Small)
$ErrorActionPreference = 'Stop'
$env:LIB = $null
$compiler = "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
$source = (Resolve-Path -LiteralPath "$PSScriptRoot\..\dist").Path
$run = Join-Path $PSScriptRoot ('run-' + (Get-Date -Format 'HHmmssfff'))
New-Item -ItemType Directory -Path $run | Out-Null
Write-Host "Running in $run"
Copy-Item -LiteralPath "$PSScriptRoot\..\..\game" -Destination $run -Recurse
Copy-Item -Path "$source\*.dll", "$source\ComputeAge.exe", "$PSScriptRoot\probe.js" -Destination $run

if ($Small) {New-Item -ItemType File "$run\small" | Out-Null}
Push-Location $run
try {
    & $compiler /nologo /target:winexe /platform:x64 /codepage:65001 /win32manifest:..\..\app.manifest /out:Real.exe /r:System.Windows.Forms.dll /r:System.Drawing.dll /r:Microsoft.Web.WebView2.Core.dll /r:Microsoft.Web.WebView2.WinForms.dll ..\Real.cs
    if ($LASTEXITCODE -ne 0) { throw 'Compilation failed' }
    foreach ($pass in 1,2) {
        $process = Start-Process -FilePath "$run\Real.exe" -WorkingDirectory $run -WindowStyle Hidden -ArgumentList "$pass" -PassThru
        if (!$process.WaitForExit(38000)) { $process.Kill(); Write-Host 'TIMEOUT' }
        Get-Content -LiteralPath "$run\pass$pass.log" -Encoding utf8
        if ($process.ExitCode -ne 0) { throw "Test $pass failed" }
        Start-Sleep -Milliseconds 900
    }
} finally { Pop-Location }
