#!/usr/bin/env bash
# Website Builder OS — Cross-Platform Installer (Linux & macOS)
# Checks prerequisites (Node.js 20+, npm, git, optional gflow-cli), installs app
# dependencies, prepares .env and data/ security defaults, and builds the app.
#
# Usage:
#   ./install.sh                 # Check/install prerequisites, install deps, build
#   ./install.sh --check-only    # Only check prerequisites (no changes)
#   ./install.sh --with-gflow    # Also install uv + gflow-cli for Google Flow
#   ./install.sh --no-build      # Skip production build step
#   ./install.sh --start         # Start the dev server when finished
#   ./install.sh --yes           # Non-interactive (auto-confirm installs)

set -euo pipefail

MIN_NODE_MAJOR=20
CHECK_ONLY=0
WITH_GFLOW=0
NO_BUILD=0
START_APP=0
ASSUME_YES=0

for arg in "$@"; do
  case "$arg" in
    --check-only) CHECK_ONLY=1 ;;
    --with-gflow) WITH_GFLOW=1 ;;
    --no-build)   NO_BUILD=1 ;;
    --start)      START_APP=1 ;;
    --yes|-y)     ASSUME_YES=1 ;;
    --help|-h)
      sed -n '2,12p' "$0" | sed 's/^# \{0,1\}//'
      exit 0
      ;;
    *)
      echo "Unknown option: $arg (use --help for usage)" >&2
      exit 1
      ;;
  esac
done

# Colors (only when attached to a tty)
if [ -t 1 ]; then
  GREEN='\033[0;32m'
  YELLOW='\033[1;33m'
  RED='\033[0;31m'
  BLUE='\033[0;34m'
  BOLD='\033[1m'
  RESET='\033[0m'
else
  GREEN=''; YELLOW=''; RED=''; BLUE=''; BOLD=''; RESET=''
fi

info() { printf "${BLUE}[info]${RESET} %s\n" "$1"; }
ok()   { printf "${GREEN}[ ok ]${RESET} %s\n" "$1"; }
warn() { printf "${YELLOW}[warn]${RESET} %s\n" "$1"; }
err()  { printf "${RED}[err ]${RESET} %s\n" "$1" >&2; }

confirm() {
  local prompt="$1"
  if [ "$ASSUME_YES" -eq 1 ]; then return 0; fi
  if [ ! -t 0 ]; then return 1; fi
  printf "%s [y/N]: " "$prompt"
  read -r reply
  [[ "$reply" =~ ^[Yy]([Ee][Ss])?$ ]]
}

# Run command with sudo only when not already root
as_root() {
  if [ "$(id -u)" -eq 0 ]; then
    "$@"
  elif command -v sudo >/dev/null 2>&1; then
    sudo "$@"
  else
    err "Root privileges or sudo required to run: $*"
    return 1
  fi
}

# Detect OS
UNAME_S="$(uname -s)"
case "$UNAME_S" in
  Darwin*) OS="macos" ;;
  Linux*)  OS="linux" ;;
  *)
    warn "Unrecognized Unix OS '$UNAME_S'; attempting generic setup."
    OS="other"
    ;;
esac

# Verify we are in the project root
if [ ! -f "package.json" ]; then
  err "package.json not found. Run this script from the Website Builder OS project root."
  exit 1
fi

printf "\n${BOLD}Website Builder OS — Installer (%s)${RESET}\n\n" "$UNAME_S"

# Detect package manager
PKG_MGR=""
if [ "$OS" = "macos" ] && command -v brew >/dev/null 2>&1; then
  PKG_MGR="brew"
elif command -v apt-get >/dev/null 2>&1; then
  PKG_MGR="apt"
elif command -v dnf >/dev/null 2>&1; then
  PKG_MGR="dnf"
elif command -v pacman >/dev/null 2>&1; then
  PKG_MGR="pacman"
fi

MISSING_REQUIRED=0

# --- 1. Check Node.js >= 20 ---
node_major() {
  node -v 2>/dev/null | sed 's/^v//' | cut -d. -f1
}

install_node() {
  if [ "$OS" = "macos" ]; then
    if ! command -v brew >/dev/null 2>&1; then
      info "Homebrew not found. Installing Homebrew..."
      /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
      if [ -x /opt/homebrew/bin/brew ]; then
        eval "$(/opt/homebrew/bin/brew shellenv)"
      elif [ -x /usr/local/bin/brew ]; then
        eval "$(/usr/local/bin/brew shellenv)"
      fi
    fi
    brew install node@22 || brew install node
    brew link --overwrite --force node@22 >/dev/null 2>&1 || true
  elif [ "$PKG_MGR" = "apt" ]; then
    info "Installing Node.js 22 LTS via NodeSource (apt)..."
    as_root apt-get update -y
    as_root apt-get install -y ca-certificates curl gnupg
    curl -fsSL https://deb.nodesource.com/setup_22.x | as_root -E bash -
    as_root apt-get install -y nodejs
  elif [ "$PKG_MGR" = "dnf" ]; then
    info "Installing Node.js 22 LTS via NodeSource (dnf)..."
    curl -fsSL https://rpm.nodesource.com/setup_22.x | as_root bash -
    as_root dnf install -y nodejs
  elif [ "$PKG_MGR" = "pacman" ]; then
    info "Installing Node.js via pacman..."
    as_root pacman -Sy --noconfirm nodejs npm
  else
    err "Could not auto-install Node.js. Please install Node.js >= ${MIN_NODE_MAJOR} from https://nodejs.org/"
    return 1
  fi
}

if command -v node >/dev/null 2>&1; then
  NVER="$(node_major)"
  if [ -n "$NVER" ] && [ "$NVER" -ge "$MIN_NODE_MAJOR" ]; then
    ok "Node.js $(node -v) (>= v${MIN_NODE_MAJOR})"
  else
    warn "Node.js $(node -v) is older than required v${MIN_NODE_MAJOR}"
    if [ "$CHECK_ONLY" -eq 1 ]; then
      MISSING_REQUIRED=1
    elif confirm "Install/upgrade Node.js to v22 LTS?"; then
      install_node
      ok "Node.js upgraded to $(node -v)"
    else
      MISSING_REQUIRED=1
    fi
  fi
else
  warn "Node.js is not installed (v${MIN_NODE_MAJOR}+ required)"
  if [ "$CHECK_ONLY" -eq 1 ]; then
    MISSING_REQUIRED=1
  elif confirm "Install Node.js v22 LTS now?"; then
    install_node
    ok "Node.js $(node -v) installed"
  else
    MISSING_REQUIRED=1
  fi
fi

# --- 2. Check npm ---
if command -v npm >/dev/null 2>&1; then
  ok "npm $(npm -v)"
else
  warn "npm is not installed"
  MISSING_REQUIRED=1
fi

# --- 3. Check git (optional) ---
if command -v git >/dev/null 2>&1; then
  ok "git $(git --version | awk '{print $3}')"
else
  warn "git not found (optional, recommended for updates)"
  if [ "$CHECK_ONLY" -eq 0 ] && [ -n "$PKG_MGR" ] && confirm "Install git?"; then
    case "$PKG_MGR" in
      brew)   brew install git ;;
      apt)    as_root apt-get install -y git ;;
      dnf)    as_root dnf install -y git ;;
      pacman) as_root pacman -Sy --noconfirm git ;;
    esac
    ok "git installed"
  fi
fi

# --- 4. Check curl (optional, handy for diagnostics) ---
if command -v curl >/dev/null 2>&1; then
  ok "curl available"
else
  warn "curl not found (optional)"
fi

# --- 5. Check optional Google Flow (gflow-cli) ---
if command -v gflow >/dev/null 2>&1; then
  ok "gflow-cli found ($(command -v gflow)) — Google Flow visual generation ready"
else
  info "gflow-cli not installed (optional — used for Google Flow image generation)"
  if [ "$CHECK_ONLY" -eq 0 ] && [ "$WITH_GFLOW" -eq 1 ]; then
    if ! command -v uv >/dev/null 2>&1; then
      info "Installing uv (Python tool manager)..."
      curl -LsSf https://astral.sh/uv/install.sh | sh
      export PATH="$HOME/.local/bin:$HOME/.cargo/bin:$PATH"
    fi
    if command -v uv >/dev/null 2>&1; then
      info "Installing gflow-cli via uv..."
      uv tool install gflow-cli || warn "Could not install gflow-cli automatically."
      if command -v gflow >/dev/null 2>&1; then
        ok "gflow-cli installed. Authenticate later with: gflow auth login --browser chrome"
      fi
    else
      warn "uv was not found on PATH after install. Restart your shell and run: uv tool install gflow-cli"
    fi
  fi
fi

if [ "$CHECK_ONLY" -eq 1 ]; then
  echo ""
  if [ "$MISSING_REQUIRED" -ne 0 ]; then
    err "Prerequisite check failed: install missing required tools and re-run ./install.sh"
    exit 1
  fi
  ok "All required prerequisites are satisfied."
  exit 0
fi

if [ "$MISSING_REQUIRED" -ne 0 ]; then
  err "Required prerequisite missing (Node.js >= ${MIN_NODE_MAJOR} and npm). Re-run after installing."
  exit 1
fi

# --- 6. Configure .env, data/ directory, and .gitignore safety ---
echo ""
if [ ! -f ".env" ] && [ -f ".env.example" ]; then
  cp .env.example .env
  ok "Created .env from .env.example (edit GEMINI_API_KEY if using Gemini)"
elif [ -f ".env" ]; then
  ok "Existing .env preserved"
fi

mkdir -p data
if [ -f "data/keys.json" ]; then
  chmod 600 data/keys.json || true
  ok "Verified restrictive permissions (600) on data/keys.json"
fi

if [ -f ".gitignore" ] && ! grep -qxF "data/keys.json" .gitignore; then
  printf "\n# Server-side connection secrets\ndata/keys.json\n" >> .gitignore
  ok "Added data/keys.json to .gitignore"
fi

# --- 7. Install Node dependencies ---
echo ""
info "Installing application dependencies with npm install..."
npm install
ok "Dependencies installed"

# --- 8. Build frontend ---
if [ "$NO_BUILD" -eq 0 ]; then
  echo ""
  info "Running TypeScript check & production build..."
  npm run lint || warn "TypeScript check reported warnings (continuing build)"
  npm run build
  ok "Production build completed"
else
  info "Skipping build (--no-build)"
fi

echo ""
printf "${GREEN}${BOLD}Website Builder OS is ready!${RESET}\n"
echo "  • Development server : npm run dev   (http://localhost:3000)"
echo "  • Production server  : npm start     (http://localhost:3000)"
echo "  • Connections        : Open the Connections tab to add Gemini, Custom LLM,"
echo "                         Hermes-Agent, Google Stitch, SerpAPI, Cloudflare Pages, or Netlify."
if ! command -v gflow >/dev/null 2>&1; then
  echo "  • Optional Flow CLI  : ./install.sh --with-gflow"
fi
echo ""

if [ "$START_APP" -eq 1 ]; then
  info "Starting Website Builder OS on http://localhost:3000..."
  exec npm run dev
fi
