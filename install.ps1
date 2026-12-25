<#
.SYNOPSIS
  Website Builder OS - Windows Installer & Prerequisite Checker (PowerShell 5.1+)

.DESCRIPTION
  Checks and installs prerequisites (Node.js 20+, npm, git, optional gflow-cli),
  installs npm dependencies, prepares .env and data/keys.json protection, and builds the app.

.EXAMPLE
  .\install.ps1
  .\install.ps1 -CheckOnly
  .\install.ps1 -WithGflow -Start
  .\install.ps1 -Yes -NoBuild
#>

param(
  [switch]$CheckOnly,
  [switch]$WithGflow,
  [switch]$NoBuild,
  [switch]$Start,
  [switch]$Yes
)

$ErrorActionPreference = 'Stop'
$MinNodeMajor = 20

function Write-Info($msg) { Write-Host "[info] $msg" -ForegroundColor Cyan }
function Write-Ok($msg)   { Write-Host "[ ok ] $msg" -ForegroundColor Green }
function Write-Warn($msg) { Write-Host "[warn] $msg" -ForegroundColor Yellow }
function Write-Err($msg)  { Write-Host "[err ] $msg" -ForegroundColor Red }

function Confirm-Step($prompt) {
  if ($Yes) { return $true }
  $ans = Read-Host "$prompt [y/N]"
  return ($ans -match '^(y|yes)$')
}

function Refresh-Path {
  $machine = [System.Environment]::GetEnvironmentVariable('Path', 'Machine')
  $user    = [System.Environment]::GetEnvironmentVariable('Path', 'User')
  $env:Path = "$machine;$user"
}

function Has-Cmd($name) {
  return [bool](Get-Command $name -ErrorAction SilentlyContinue)
}

function Get-NodeMajor {
  if (-not (Has-Cmd 'node')) { return 0 }
  $ver = (node -v 2>$null) -replace '^v', ''
  if ($ver -match '^(\d+)\.') { return [int]$matches[1] }
  return 0
}

function Install-Node {
  if (Has-Cmd 'winget') {
    Write-Info 'Installing Node.js LTS via winget...'
    winget install --id OpenJS.NodeJS.LTS -e --accept-package-agreements --accept-source-agreements
    Refresh-Path
    return
  }
  if (Has-Cmd 'choco') {
    Write-Info 'Installing Node.js LTS via Chocolatey...'
    choco install nodejs-lts -y
    Refresh-Path
    return
  }
  Write-Err 'Neither winget nor Chocolatey found. Download Node.js 22 LTS from https://nodejs.org/'
  throw 'Node.js auto-install unavailable.'
}

if (-not (Test-Path 'package.json')) {
  Write-Err 'package.json not found. Run this script from the Website Builder OS project root.'
  exit 1
}

Write-Host ''
Write-Host 'Website Builder OS - Windows Installer' -ForegroundColor White
Write-Host ''

$MissingRequired = $false

# 1. Node.js >= 20
$nodeMajor = Get-NodeMajor
if ($nodeMajor -ge $MinNodeMajor) {
  Write-Ok "Node.js $(node -v) (>= v$MinNodeMajor)"
} else {
  if ($nodeMajor -gt 0) {
    Write-Warn "Node.js $(node -v) is older than required v$MinNodeMajor"
  } else {
    Write-Warn "Node.js is not installed (v$MinNodeMajor+ required)"
  }
  if ($CheckOnly) {
    $MissingRequired = $true
  } elseif (Confirm-Step 'Install/upgrade Node.js LTS now?') {
    Install-Node
    if ((Get-NodeMajor) -ge $MinNodeMajor) {
      Write-Ok "Node.js $(node -v) ready"
    } else {
      Write-Err 'Node.js installed, but not yet visible in PATH. Reopen your terminal and re-run .\install.ps1'
      exit 1
    }
  } else {
    $MissingRequired = $true
  }
}

# 2. npm
if (Has-Cmd 'npm') {
  Write-Ok "npm $(npm -v)"
} else {
  Write-Warn 'npm is not installed'
  $MissingRequired = $true
}

# 3. git (optional)
if (Has-Cmd 'git') {
  Write-Ok "git $((git --version) -replace 'git version ','')"
} else {
  Write-Warn 'git not found (optional, recommended for updates)'
  if (-not $CheckOnly -and (Has-Cmd 'winget') -and (Confirm-Step 'Install git via winget?')) {
    winget install --id Git.Git -e --accept-package-agreements --accept-source-agreements
    Refresh-Path
    Write-Ok 'git installed'
  }
}

# 4. Optional Google Flow (gflow-cli)
if (Has-Cmd 'gflow') {
  Write-Ok "gflow-cli found ($((Get-Command gflow).Source)) - Google Flow ready"
} else {
  Write-Info 'gflow-cli not installed (optional - used for Google Flow image generation)'
  if (-not $CheckOnly -and $WithGflow) {
    if (-not (Has-Cmd 'uv')) {
      Write-Info 'Installing uv (Python tool manager)...'
      powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"
      Refresh-Path
    }
    if (Has-Cmd 'uv') {
      Write-Info 'Installing gflow-cli via uv...'
      uv tool install gflow-cli
      Refresh-Path
      if (Has-Cmd 'gflow') {
        Write-Ok 'gflow-cli installed. Authenticate later with: gflow auth login --browser chrome'
      }
    } else {
      Write-Warn 'uv was not found on PATH yet. Restart your terminal and run: uv tool install gflow-cli'
    }
  }
}

if ($CheckOnly) {
  Write-Host ''
  if ($MissingRequired) {
    Write-Err 'Prerequisite check failed: install missing required tools and re-run .\install.ps1'
    exit 1
  }
  Write-Ok 'All required prerequisites are satisfied.'
  exit 0
}

if ($MissingRequired) {
  Write-Err "Required prerequisite missing (Node.js >= $MinNodeMajor and npm). Re-run after installing."
  exit 1
}

# 5. Prepare .env, data/, and .gitignore safety
Write-Host ''
if ((-not (Test-Path '.env')) -and (Test-Path '.env.example')) {
  Copy-Item '.env.example' '.env'
  Write-Ok 'Created .env from .env.example (edit GEMINI_API_KEY if using Gemini)'
} elseif (Test-Path '.env') {
  Write-Ok 'Existing .env preserved'
}

if (-not (Test-Path 'data')) {
  New-Item -ItemType Directory -Path 'data' | Out-Null
}

if (Test-Path '.gitignore') {
  $gi = Get-Content '.gitignore' -Raw
  if ($gi -notmatch '(?m)^data/keys\.json\s*$') {
    Add-Content '.gitignore' "`n# Server-side connection secrets`ndata/keys.json"
    Write-Ok 'Added data/keys.json to .gitignore'
  }
}

# 6. Install dependencies
Write-Host ''
Write-Info 'Installing application dependencies with npm install...'
npm install
if ($LASTEXITCODE -ne 0) {
  Write-Err 'npm install failed.'
  exit $LASTEXITCODE
}
Write-Ok 'Dependencies installed'

# 7. Build frontend
if (-not $NoBuild) {
  Write-Host ''
  Write-Info 'Running TypeScript check & production build...'
  npm run lint
  if ($LASTEXITCODE -ne 0) {
    Write-Warn 'TypeScript check reported warnings (continuing build)'
  }
  npm run build
  if ($LASTEXITCODE -ne 0) {
    Write-Err 'Production build failed.'
    exit $LASTEXITCODE
  }
  Write-Ok 'Production build completed'
} else {
  Write-Info 'Skipping build (-NoBuild)'
}

Write-Host ''
Write-Host 'Website Builder OS is ready!' -ForegroundColor Green
Write-Host '  - Development server : npm run dev   (http://localhost:3000)'
Write-Host '  - Production server  : npm start     (http://localhost:3000)'
Write-Host '  - Connections        : Open the Connections tab to add Gemini, Custom LLM,'
Write-Host '                         Hermes-Agent, Google Stitch, SerpAPI, Cloudflare Pages, or Netlify.'
if (-not (Has-Cmd 'gflow')) {
  Write-Host '  - Optional Flow CLI  : .\install.ps1 -WithGflow'
}
Write-Host ''

if ($Start) {
  Write-Info 'Starting Website Builder OS on http://localhost:3000...'
  npm run dev
}
