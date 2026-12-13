# Installs every skill in .\skills into each AI coding tool found on this machine,
# and adds the short always-on rules (AGENTS.md) to the tools that read global rules.
# Safe to run again: it replaces its own copies and its own block of rules, nothing else.
param([string]$UserHome = $env:USERPROFILE)
$ErrorActionPreference = "Stop"

$here = $PSScriptRoot
$start = "<!-- high-quality-skills:start -->"
$end = "<!-- high-quality-skills:end -->"
$rules = Get-Content -Raw -Encoding utf8 (Join-Path $here "AGENTS.md")
$script:found = $false

function Copy-Skills([string]$target) {
  New-Item -ItemType Directory -Force $target | Out-Null
  foreach ($skill in Get-ChildItem -Directory (Join-Path $here "skills")) {
    $dest = Join-Path $target $skill.Name
    if (Test-Path $dest) { Remove-Item -Recurse -Force $dest }
    Copy-Item -Recurse $skill.FullName $dest
  }
  Write-Output "  skills -> $target"
}

function Add-Rules([string]$file) {
  New-Item -ItemType Directory -Force (Split-Path $file) | Out-Null
  $old = if (Test-Path $file) { Get-Content -Raw -Encoding utf8 $file } else { "" }
  if ($null -eq $old) { $old = "" }
  # Drop an earlier copy of our block, keep everything else the user wrote.
  $pattern = "(?s)\r?\n?" + [regex]::Escape($start) + ".*?" + [regex]::Escape($end) + "\r?\n?"
  $kept = [regex]::Replace($old, $pattern, "").TrimEnd()
  $block = "$start`n$($rules.TrimEnd())`n$end`n"
  $text = if ($kept) { "$kept`n`n$block" } else { $block }
  [IO.File]::WriteAllText($file, $text, (New-Object Text.UTF8Encoding $false))
  Write-Output "  rules  -> $file"
}

function Install-For([string]$tool, [string]$marker, [string]$skills, [string]$rulesFile) {
  if (-not (Test-Path $marker)) { return }
  $script:found = $true
  Write-Output $tool
  Copy-Skills $skills
  if ($rulesFile) { Add-Rules $rulesFile }
}

Install-For "Claude Code" "$UserHome\.claude" "$UserHome\.claude\skills" ""
Install-For "Antigravity" "$UserHome\.gemini" "$UserHome\.gemini\config\skills" "$UserHome\.gemini\AGENTS.md"
Install-For "OpenCode" "$UserHome\.config\opencode" "$UserHome\.config\opencode\skills" "$UserHome\.config\opencode\AGENTS.md"
Install-For "Codex" "$UserHome\.codex" "$UserHome\.agents\skills" "$UserHome\.codex\AGENTS.md"
Install-For "Shared .agents folder" "$UserHome\.agents" "$UserHome\.agents\skills" ""

# OpenCode has no slash command for skills, so /deepcraft comes from a command file.
if (Test-Path "$UserHome\.config\opencode") {
  $cmds = "$UserHome\.config\opencode\commands"
  New-Item -ItemType Directory -Force $cmds | Out-Null
  Copy-Item (Join-Path $here "commands\*.md") $cmds -Force
  Write-Output "  /deepcraft command -> $cmds"
}

# The UI check hook: after a page or stylesheet is edited, a free checker reports problems to the model.
if (Test-Path "$UserHome\.config\opencode") {
  $plug = "$UserHome\.config\opencode\plugins"
  New-Item -ItemType Directory -Force $plug | Out-Null
  Copy-Item (Join-Path $here "plugins\opencode\*.js") $plug -Force
  Write-Output "  UI check hook -> $plug"
}
if (Test-Path "$UserHome\.gemini") {
  $agy = "$UserHome\.gemini\config\plugins\deepcraft"
  if (Test-Path $agy) { Remove-Item -Recurse -Force $agy }
  New-Item -ItemType Directory -Force (Split-Path $agy) | Out-Null
  Copy-Item -Recurse (Join-Path $here "plugins\antigravity\deepcraft") $agy
  Write-Output "  UI check hook -> $agy"
}
if (Test-Path "$UserHome\.claude") {
  Write-Output "  Claude Code: for the UI check hook, install as a plugin (see README)"
}

if (-not $script:found) {
  Write-Output "No supported tool found. Copy skills\* into your tool's skills folder by hand (see README)."
  exit 1
}
Write-Output "Done. Start a new chat in your tool to load it."
