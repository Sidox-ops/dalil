# Installing Dalil

For the optional editor sidebar, see the [VS Code extension](vscode/README.md). It bundles its own helper. Install the skill separately to share the same workflow with a desktop or terminal agent.

For a first install and a guided exercise, start with the [quickstart](../docs/quickstart.md).

Use the same `dalil/` tree on each host. Only Codex uses the optional UI hints in `agents/openai.yaml`. The shared entry point is `SKILL.md`. These instructions cover local CLI installations. Hosted sessions may have separate skill stores, permissions and filesystems.

## Install with the CLI

This installs the skill from your checkout. The published 0.1.0-beta.1 ZIP supports commit reviews. Shared tickets require the skill from main on macOS or Linux.

Use Node.js 22+ and Python 3.10+. From a trusted Dalil checkout, run `node bin/dalil.cjs install codex`, `node bin/dalil.cjs install claude` or `node bin/dalil.cjs install hermes`. The installer uses the personal destination below, honors `CLAUDE_CONFIG_DIR` and `HERMES_HOME`, and runs the skill's doctor check. Add `--skills-dir "/path/to/profile/skills"` to choose a different parent. Start a new agent session once the installer reports success. The installed skill uses Python and Git for local reviews.

To try the private npm package, create the tarball from a trusted checkout and run its `dalil` command. Use the filename printed by `npm pack` if the version has changed.

```sh
npm pack
npm exec --offline --yes --package=./sidox-ops-dalil-0.2.0-beta.1.tgz -- dalil install codex
```

## Verify the release ZIP

Save the versioned ZIP and `SHA256SUMS` from the [same release](https://github.com/Sidox-ops/dalil/releases) in a fresh directory. Open a terminal there. Compare the digest against the trusted release. A checksum detects corruption and cannot authenticate a compromised publisher.

- Linux · `sha256sum -c SHA256SUMS`
- macOS · `shasum -a 256 -c SHA256SUMS`
- PowerShell · Run `Get-FileHash -Path .\dalil-v*.zip -Algorithm SHA256` and compare the hash with the line for that filename in `Get-Content .\SHA256SUMS`. Letter case does not matter.

Stop if the file is missing or the digest differs.

Extract the ZIP into a new directory. A GitHub source archive has an extra repository directory. Locate the inner `dalil/SKILL.md`. Review the instructions and scripts. Install outside the learner's repository.

## Choose a host

From the directory directly containing `dalil/`, choose one destination. On Windows, `~` denotes your user home. Respect custom profile directories.

| Host and upstream documentation | Personal destination parent | Discovery check |
| --- | --- | --- |
| [Codex](https://learn.chatgpt.com/docs/build-skills) | `~/.agents/skills` | Start a new session and select `$dalil`. |
| [Claude Code](https://code.claude.com/docs/en/skills) | `~/.claude/skills` | Check the slash menu for `/dalil`. Use the active Claude configuration directory if customized. |
| [Hermes Agent](https://hermesagent.com/docs/user-guide/features/skills) | `$HERMES_HOME/skills`, normally `~/.hermes/skills` | Use the active profile, check `hermes skills list` and restart or use `/reload skills`. Invoke `/dalil`. |

For example, to copy into Codex on macOS or Linux, replace the parent for the other hosts as needed.

```sh
parent="$HOME/.agents/skills"
mkdir -p "$parent" && test ! -e "$parent/dalil" && cp -R dalil "$parent/"
python3 -I -B "$parent/dalil/scripts/dalil.py" doctor
```

In PowerShell use the corresponding parent.

```powershell
$parent = Join-Path $HOME ".agents/skills"
New-Item -ItemType Directory -Force -Path $parent | Out-Null
if (Test-Path "$parent/dalil") { throw "Back up the existing skill first" }
Copy-Item -Recurse ./dalil -Destination $parent
py -3 -I -B "$parent/dalil/scripts/dalil.py" doctor
```

Confirm the skill comes from the intended path. Watch for project overrides, duplicate names and disabled skills. Ask about a synthetic project first. If discovery fails, verify there is exactly one `dalil` directory below the parent, check policy settings and restart. You can explicitly point the agent to the trusted manifest for a manual trial. Chat-only use cannot inspect local files or guarantee persistence.

## Upgrade or remove

Export state privately before upgrades. Back up the old folder outside any skill directory. Replace the whole folder to avoid stale scripts, restart and repeat the check. To uninstall, remove only the installed skill folder. Manage [private state](../docs/usage.md) separately, preferably before uninstalling.
