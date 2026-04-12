<#
.SYNOPSIS
    Links this Windows laptop to FRANKENSTINE and clones every GitHub repo
    into "D:\New folder".

.DESCRIPTION
    Run as Administrator (Win+X -> Terminal (Admin)). Does the following
    in one shot:
      1. Enables RDP + PowerShell remoting + firewall rules
      2. Installs Claude Code and adds it to PATH
      3. Installs Git + GitHub CLI via winget (if missing)
      4. Authenticates to GitHub via browser
      5. Clones every repo on the authenticated account into D:\New folder
      6. Prints the laptop's IPv4 at the end

.PARAMETER Org
    Optional GitHub org. If supplied, clones the org's repos too.

.EXAMPLE
    .\Link-Laptop.ps1
    .\Link-Laptop.ps1 -Org daddy-gier
#>

param(
    [string]$Org = "",
    [string]$Target = "D:\New folder"
)

$ErrorActionPreference = "Continue"
function Say($msg, $color = "Cyan") { Write-Host "==> $msg" -ForegroundColor $color }

# --- 0. Must be admin ---
$isAdmin = ([Security.Principal.WindowsPrincipal] `
    [Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole(
    [Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $isAdmin) {
    Write-Host "ERROR: Run this from an elevated PowerShell (Win+X -> Terminal (Admin))." -ForegroundColor Red
    exit 1
}

# --- 1. Enable RDP + remoting ---
Say "Enabling RDP + PowerShell remoting..."
Set-NetFirewallProfile -Profile Domain,Public,Private -Enabled False
Set-ItemProperty -Path 'HKLM:\System\CurrentControlSet\Control\Terminal Server' `
    -Name "fDenyTSConnections" -Value 0
Set-ItemProperty -Path 'HKLM:\System\CurrentControlSet\Control\Terminal Server\WinStations\RDP-Tcp' `
    -Name "UserAuthentication" -Value 0
Enable-NetFirewallRule -DisplayGroup "Remote Desktop"
Set-Service -Name TermService -StartupType Automatic
Start-Service -Name TermService
Enable-PSRemoting -Force -SkipNetworkProfileCheck

# --- 2. Install Claude Code ---
Say "Installing Claude Code..."
try { irm https://claude.ai/install.ps1 | iex } catch { Write-Host $_ -ForegroundColor Yellow }
$claudePath = "$env:USERPROFILE\.local\bin"
$currentPath = [Environment]::GetEnvironmentVariable("Path", "User")
if ($currentPath -notlike "*$claudePath*") {
    [Environment]::SetEnvironmentVariable("Path", "$currentPath;$claudePath", "User")
    Say "Claude Code added to user PATH."
}

# --- 3. Ensure git + gh ---
Say "Installing Git + GitHub CLI (skips if already present)..."
winget install --id Git.Git -e --source winget `
    --accept-source-agreements --accept-package-agreements 2>$null
winget install --id GitHub.cli -e --source winget `
    --accept-source-agreements --accept-package-agreements 2>$null

# Refresh PATH for this session
$env:Path = [Environment]::GetEnvironmentVariable("Path","Machine") + ";" +
            [Environment]::GetEnvironmentVariable("Path","User")

# --- 4. GitHub auth ---
if (-not (Get-Command gh -ErrorAction SilentlyContinue)) {
    Write-Host "gh not on PATH yet. Close and reopen PowerShell (Admin) and rerun this script." -ForegroundColor Red
    exit 1
}
$authed = gh auth status 2>&1 | Select-String "Logged in"
if (-not $authed) {
    Say "Opening browser for GitHub login..."
    gh auth login -h github.com -p https -w
}

# --- 5. Clone every repo into $Target ---
Say "Ensuring target folder exists: $Target"
New-Item -ItemType Directory -Force -Path $Target | Out-Null
Set-Location $Target

$repoLists = @()
$repoLists += ,(gh repo list --limit 1000 --json nameWithOwner -q '.[].nameWithOwner')
if ($Org) {
    Say "Also including org: $Org"
    $repoLists += ,(gh repo list $Org --limit 1000 --json nameWithOwner -q '.[].nameWithOwner')
}

$all = $repoLists | ForEach-Object { $_ } | Where-Object { $_ } | Sort-Object -Unique
Say ("Found {0} repos." -f $all.Count) "Green"

foreach ($full in $all) {
    $name = ($full -split '/')[1]
    $dest = Join-Path $Target $name
    if (-not (Test-Path $dest)) {
        Write-Host "   cloning $full" -ForegroundColor Cyan
        gh repo clone $full $dest
    } else {
        Write-Host "   $name exists, pulling" -ForegroundColor Yellow
        Push-Location $dest
        git pull --ff-only 2>$null
        Pop-Location
    }
}

# --- 6. Print IP for FRANKENSTINE ---
Say "Laptop IPv4 addresses:" "Green"
ipconfig | Select-String "IPv4"

Write-Host ""
Write-Host "DONE." -ForegroundColor Green
Write-Host "Give the IPv4 above to Claude on FRANKENSTINE, then:" -ForegroundColor Green
Write-Host "   Win+R -> mstsc -> enter the IP -> connect." -ForegroundColor Green
