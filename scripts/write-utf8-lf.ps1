param(
    [Parameter(Mandatory = $true)]
    [string]$Path,

    [Parameter(Mandatory = $true)]
    [string]$Content
)

$fullPath = Join-Path (Get-Location) $Path
$directory = Split-Path -Parent $fullPath

if ($directory -and !(Test-Path $directory)) {
    New-Item -ItemType Directory -Force -Path $directory | Out-Null
}

$normalizedContent = $Content -replace "`r`n", "`n" -replace "`r", "`n"

[System.IO.File]::WriteAllText(
    $fullPath,
    $normalizedContent,
    [System.Text.UTF8Encoding]::new($false)
)
