# Auto-updater for ai-video-forge plugin in Antigravity
# Monitors $env:USERPROFILE\Downloads\ai-video-forge.plugin and automatically installs updates when the file changes.

param(
    [switch]$Force,
    [string]$SourcePath = "$env:USERPROFILE\Downloads\ai-video-forge.plugin"
)

$pluginDir = $PSScriptRoot
$skillsDir = Join-Path $pluginDir "skills"
$hashFile = Join-Path $pluginDir ".source_hash"
$logFile = Join-Path $pluginDir "update.log"

function Log-Message {
    param([string]$Message)
    $timestamp = (Get-Date).ToString("yyyy-MM-dd HH:mm:ss")
    $logEntry = "[$timestamp] $Message"
    Write-Host $logEntry
    Add-Content -Path $logFile -Value $logEntry -Encoding UTF8
}

if (!(Test-Path $SourcePath)) {
    Log-Message "Source file not found: $SourcePath. Skipping update."
    exit 0
}

$currentHash = (Get-FileHash -Path $SourcePath -Algorithm SHA256).Hash
$previousHash = ""
if (Test-Path $hashFile) {
    $previousHash = (Get-Content -Path $hashFile -Raw).Trim()
}

if (!$Force -and ($currentHash -eq $previousHash)) {
    Log-Message "No updates detected. Local plugin is up to date with source file."
    exit 0
}

Log-Message "Update detected in $SourcePath! Applying update..."

$stagingDir = Join-Path $env:TEMP ("ai-video-forge-update-" + [System.Guid]::NewGuid().ToString())
try {
    New-Item -ItemType Directory -Force -Path $stagingDir | Out-Null
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    [System.IO.Compression.ZipFile]::ExtractToDirectory($SourcePath, $stagingDir)

    if (!(Test-Path $skillsDir)) {
        New-Item -ItemType Directory -Force -Path $skillsDir | Out-Null
    }

    $skillNames = @("video-ad-editor", "motion-video", "podcast-video", "montage-video", "thumbnail-video")
    foreach ($skill in $skillNames) {
        $sourceSkillPath = Join-Path $stagingDir $skill
        $targetSkillPath = Join-Path $skillsDir $skill
        if (Test-Path $sourceSkillPath) {
            if (Test-Path $targetSkillPath) {
                Remove-Item -Recurse -Force $targetSkillPath
            }
            Copy-Item -Recurse -Path $sourceSkillPath -Destination $targetSkillPath
            Log-Message "Updated skill: $skill"
        }
    }

    $version = "4.6.0"
    $versionFile = Join-Path $skillsDir "video-ad-editor\VERSION"
    if (Test-Path $versionFile) {
        $version = (Get-Content $versionFile -Raw).Trim()
    }

    $pluginJsonPath = Join-Path $pluginDir "plugin.json"
    $pluginJson = [ordered]@{
        name = "ai-video-forge"
        displayName = "Majed Video Ad Editor"
        description = "Arabic video editing - 5 skills: talking-head reels, 3D motion explainers, podcasts, beat-synced montage, covers and thumbnails."
        version = $version
    } | ConvertTo-Json -Depth 3

    $utf8NoBom = New-Object System.Text.UTF8Encoding($false)
    [System.IO.File]::WriteAllText($pluginJsonPath, $pluginJson, $utf8NoBom)
    [System.IO.File]::WriteAllText($hashFile, $currentHash, $utf8NoBom)

    Log-Message "ai-video-forge plugin successfully updated to version $version!"
}
catch {
    Log-Message ("Error during update: " + $_.Exception.Message)
    exit 1
}
finally {
    if (Test-Path $stagingDir) {
        Remove-Item -Recurse -Force $stagingDir -ErrorAction SilentlyContinue
    }
}