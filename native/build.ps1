param([switch]$Test)
$ErrorActionPreference = 'Stop'
$previousLib = $env:LIB
Push-Location -LiteralPath $PSScriptRoot
try {
    $env:LIB = $null
    $compiler = "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
    $package = 'microsoft.web.webview2.1.0.2903.40.nupkg'
    $digest = 'EF128016DD1E51C59178C827ED5B8AA3322C57AFA8675D930F8109505542AD74'
    if (!(Test-Path -LiteralPath $package)) {
        & curl.exe --fail --location --retry 2 --output $package "https://globalcdn.nuget.org/packages/$package"
        if ($LASTEXITCODE -ne 0) { throw 'Could not download the WebView2 SDK.' }
    }
    if ((Get-FileHash -LiteralPath $package).Hash -ne $digest) { throw "Unexpected SHA256 for $package" }
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $archive = [System.IO.Compression.ZipFile]::OpenRead((Resolve-Path -LiteralPath $package).Path)
    try {
        $files = @{
            'lib/net462/Microsoft.Web.WebView2.Core.dll' = 'Microsoft.Web.WebView2.Core.dll'
            'lib/net462/Microsoft.Web.WebView2.WinForms.dll' = 'Microsoft.Web.WebView2.WinForms.dll'
            'runtimes/win-x64/native/WebView2Loader.dll' = 'WebView2Loader.dll'
            'LICENSE.txt' = 'WebView2-LICENSE.txt'
            'NOTICE.txt' = 'WebView2-NOTICE.txt'
        }
        New-Item -ItemType Directory -Force -Path 'dist' | Out-Null
        foreach ($key in $files.Keys) {
            [System.IO.Compression.ZipFileExtensions]::ExtractToFile($archive.GetEntry($key), "$PSScriptRoot\dist\$($files[$key])", $true)
        }
    } finally { $archive.Dispose() }
    & $compiler /nologo /target:exe /out:IconBuild.exe /r:System.Drawing.dll Icon.cs
    if ($LASTEXITCODE -ne 0) { throw 'Icon compilation failed.' }
    & .\IconBuild.exe
    if ($LASTEXITCODE -ne 0) { throw 'Icon generation failed.' }
    $options = @('/nologo','/codepage:65001','/target:winexe','/platform:x64','/optimize+',
        '/win32manifest:app.manifest','/win32icon:ComputeAge.ico','/r:System.Windows.Forms.dll',
        '/r:System.Drawing.dll','/r:dist\Microsoft.Web.WebView2.Core.dll',
        '/r:dist\Microsoft.Web.WebView2.WinForms.dll')
    & $compiler @options /out:dist\ComputeAge.exe ComputeAge.cs Inference.cs
    if ($LASTEXITCODE -ne 0) { throw 'Host compilation failed.' }
    if ($Test) { & .\test.ps1 -Compiler $compiler -Options $options }
} finally { $env:LIB = $previousLib; Pop-Location }
