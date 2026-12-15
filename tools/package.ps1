# Run in a reviewed Git checkout, after staging or committing the version contents.
param([string]$OutDir = (Join-Path $PSScriptRoot '..\release'))
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem
Add-Type -AssemblyName System.IO.Compression
function New-CheckedZip([string]$Name, [string]$Prefix, [hashtable]$Entries) {
    $path = Join-Path $OutDir $Name
    $archive = [IO.Compression.ZipFile]::Open($path, 'Create')
    try {
        foreach ($file in ($Entries.Keys | Sort-Object)) {
            [IO.Compression.ZipFileExtensions]::CreateEntryFromFile(
                $archive, $Entries[$file], "$Prefix/$file", 'Optimal') | Out-Null
        }
    } finally { $archive.Dispose() }
    $archive = [IO.Compression.ZipFile]::OpenRead($path)
    try {
        if ($archive.Entries.Count -ne $Entries.Count) { throw 'Entry count mismatch' }
        foreach ($entry in $archive.Entries) {
            $key = $entry.FullName.Substring($Prefix.Length + 1)
            $stream = $entry.Open()
            try { $hash = (Get-FileHash -InputStream $stream -Algorithm SHA256).Hash }
            finally { $stream.Dispose() }
            if ($hash -ne (Get-FileHash -LiteralPath $Entries[$key]).Hash) { throw "Digest mismatch: $key" }
        }
    } finally { $archive.Dispose() }
    Write-Host "Verified $($Entries.Count) files in $Name"
    return (Get-FileHash -LiteralPath $path).Hash.ToLowerInvariant() + "  $Name"
}
$OutDir = [IO.Path]::GetFullPath($ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($OutDir))
Push-Location (Join-Path $PSScriptRoot '..')
try {
    git diff --quiet
    if ($LASTEXITCODE -ne 0) { throw 'Review unstaged changes first.' }
    $paths = git -c core.quotePath=false ls-files -- game engineering native tools tests docs README.md README.txt GUIDE.md AGENTS.md NEXT.md .gitignore .gitattributes
    if ($LASTEXITCODE -ne 0) { throw 'Git checkout required.' }
    $source = @{}
    $game = @{}
    foreach ($p in $paths) {
        if ($p -like 'docs/images/*') { continue }
        if ($p -match '(^|/)(\.env|run-|check-|dist/)|\.(zip|exe|dll|pem|key|nupkg|log|pt)$') { throw "Review: $p" }
        $file = (Resolve-Path -LiteralPath $p).Path
        $source[$p] = $file
        if ($p -match '^(game/|engineering/|README\.txt$|GUIDE\.md$)') { $game[$p] = $file }
    }
    $raw = Get-Content -LiteralPath native/ComputeAge.cs -Raw
    $v = [version]([regex]::Match($raw,'AssemblyFileVersion\("([0-9.]+)"\)').Groups[1].Value)
    $tag = $v.ToString(2)
    if ($v.Build -gt 0) { $tag = $v.ToString(3) }
    $folder = 'ComputeAge-' + $tag.Replace('.','')
    $names = @("ComputeAge-$tag-Source.zip","ComputeAge-$tag-Windows-x64.zip")
    [IO.Directory]::CreateDirectory($OutDir) | Out-Null
    foreach ($name in ($names + 'SHA256SUMS.txt')) {
        if (Test-Path -LiteralPath (Join-Path $OutDir $name)) { throw "Choose a fresh output directory: $name exists." }
    }
    & .\native\build.ps1 -Test
    foreach ($name in 'ComputeAge.exe','Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll','WebView2Loader.dll','WebView2-LICENSE.txt','WebView2-NOTICE.txt') {
        $game[$name] = (Resolve-Path -LiteralPath "native/dist/$name").Path
    }
    $sums = @(
        New-CheckedZip $names[0] "ComputeAge-$tag-Source" $source
        New-CheckedZip $names[1] $folder $game
    )
    [IO.File]::WriteAllLines((Join-Path $OutDir 'SHA256SUMS.txt'), [string[]]$sums)
    $sums
} finally { Pop-Location }
