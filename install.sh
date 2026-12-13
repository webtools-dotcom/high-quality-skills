#!/usr/bin/env bash
# Installs every skill in ./skills into each AI coding tool found on this machine,
# and adds the short always-on rules (AGENTS.md) to the tools that read global rules.
# Safe to run again: it replaces its own copies and its own block of rules, nothing else.
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
start="<!-- high-quality-skills:start -->"
end="<!-- high-quality-skills:end -->"

copy_skills() { # $1 = a tool's skills folder
  mkdir -p "$1"
  for skill in "$here"/skills/*/; do
    name="$(basename "$skill")"
    rm -rf "$1/$name"
    cp -R "$skill" "$1/$name"
  done
  echo "  skills -> $1"
}

add_rules() { # $1 = a tool's global rules file
  mkdir -p "$(dirname "$1")"
  touch "$1"
  # Drop an earlier copy of our block, keep everything else the user wrote.
  # Trailing blank lines are dropped too, so running it again doesn't pile them up.
  awk -v s="$start" -v e="$end" '
    $0==s {skip=1; next}
    skip  {if ($0==e) skip=0; next}
    /^[[:space:]]*$/ {blank++; next}
    {while (blank > 0) {print ""; blank--} print}' "$1" > "$1.tmp"
  { cat "$1.tmp"; [ -s "$1.tmp" ] && echo; echo "$start"; cat "$here/AGENTS.md"; echo "$end"; } > "$1"
  rm "$1.tmp"
  echo "  rules  -> $1"
}

found=0
install_for() { # $1 = tool name, $2 = folder that shows it is installed, $3 = skills folder, $4 = rules file (optional)
  [ -d "$2" ] || return 0
  found=1
  echo "$1"
  copy_skills "$3"
  [ -n "${4:-}" ] && add_rules "$4"
  return 0
}

install_for "Claude Code"          "$HOME/.claude"           "$HOME/.claude/skills"
install_for "Antigravity"          "$HOME/.gemini"           "$HOME/.gemini/config/skills"   "$HOME/.gemini/AGENTS.md"
install_for "OpenCode"             "$HOME/.config/opencode"  "$HOME/.config/opencode/skills" "$HOME/.config/opencode/AGENTS.md"
install_for "Codex"                "$HOME/.codex"            "$HOME/.agents/skills"          "$HOME/.codex/AGENTS.md"
install_for "Shared .agents folder" "$HOME/.agents"          "$HOME/.agents/skills"

# OpenCode has no slash command for skills, so /deepcraft comes from a command file.
if [ -d "$HOME/.config/opencode" ]; then
  mkdir -p "$HOME/.config/opencode/commands"
  cp "$here"/commands/*.md "$HOME/.config/opencode/commands/"
  echo "  /deepcraft command -> $HOME/.config/opencode/commands"
fi

# The UI check hook: after a page or stylesheet is edited, a free checker reports problems to the model.
if [ -d "$HOME/.config/opencode" ]; then
  mkdir -p "$HOME/.config/opencode/plugins"
  cp "$here"/plugins/opencode/*.js "$HOME/.config/opencode/plugins/"
  echo "  UI check hook -> $HOME/.config/opencode/plugins"
fi
if [ -d "$HOME/.gemini" ]; then
  mkdir -p "$HOME/.gemini/config/plugins"
  rm -rf "$HOME/.gemini/config/plugins/deepcraft"
  cp -R "$here/plugins/antigravity/deepcraft" "$HOME/.gemini/config/plugins/deepcraft"
  echo "  UI check hook -> $HOME/.gemini/config/plugins/deepcraft"
fi
if [ -d "$HOME/.claude" ]; then
  echo "  Claude Code: for the UI check hook, install as a plugin (see README)"
fi

if [ "$found" = 0 ]; then
  echo "No supported tool found. Copy skills/* into your tool's skills folder by hand (see README)."
  exit 1
fi
echo "Done. Start a new chat in your tool to load it."
