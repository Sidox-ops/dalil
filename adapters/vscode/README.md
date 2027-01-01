# Dalil for VS Code

A French-language sidebar for VS Code Desktop 1.150 or newer. Tested on macOS with a single trusted local folder. Requires Python 3.10+ and Git 2.35+ for Git reviews. Shared planning uses POSIX file operations on macOS and Linux. The VSIX bundles the helper and teaching references. No additional skill installation is necessary for the sidebar.

## Start

1. Open a project and run **Dalil : Ouvrir le panneau**. An accepted active ticket appears immediately.
2. Choose a locally installed, authenticated mentor from the header. The selector checks the local login for Codex and Claude. Hermes detection checks the executable only. Account quotas and model availability are verified when a request runs. Codex uses the macOS ChatGPT client or the executable on PATH. Claude uses Claude Code. Hermes uses its CLI and configured provider. In **••• → Modèle** you can override the Hermes model for this workspace. The agent may charge for usage.
3. Under **Projet**, describe your idea, resume a local conversation or create a ticket manually. Select your technology and learning focus. Inspect the request, then check or edit the proposed tasks and examples. Accepting writes `.dalil/project.json` and `.dalil/backlog.json`. These files may enter version control. Dalil never commits them.
4. Choose an available ticket. Starting another one pauses the first after confirmation. Blocked tickets remain visible with the IDs of unfinished prerequisites. The shared helper also rejects cycles, missing prerequisites and concurrent updates. Once you finish a ticket, reopen **Projet** to find unlocked work. Use **Proposer la suite** to append new tasks.
5. Under **Mentor**, ask a question or request a hint. Each agent and ticket has its own local threads during the session. Use Cmd/Ctrl+Enter to send. **Proposer des tickets** turns a discussion into a draft. The last eight messages, project, ticket and latest review provide context. Chat does not automatically attach files.
6. Select **Lancer une revue** to preview a saved source file (24,000 characters maximum), working changes or the latest commit. Without a ticket, standalone review is available. Inspect the complete request for sensitive information before sending. Select a finding to jump to the current local line. Review again after saving your correction. A complete current review must verify every criterion and have no blocking finding before **Terminer le ticket** appears. The learner explicitly decides to finish. Reports describe static evidence. No project tests run.

## History and privacy

- Installing the [standalone skill](https://github.com/Sidox-ops/dalil#install-a-local-skill) lets agents consult the same [backlog](https://github.com/Sidox-ops/dalil/blob/main/dalil/references/backlog.md) independently. With a branch switch, check which backlog is present. Anyone with file write access can edit it.
- **Importer un fil** queries recent project-matched local history. Codex uses App Server, Claude Code uses the project JSONL files and Hermes uses the local read-only session database. These formats can change. General cloud chats and sessions without a matching directory may be unavailable. Paste a brief into the planning form instead. Only recent assistant excerpts are proposed for extraction. The selected mentor may be different from the source. Check the preview and cancel if needed.
- Reviews and self-checks are separate from shared state. **••• → Conserver mes revues ici** opts into plaintext storage in VS Code for up to 20 reviews per ticket. Recheck after reopening before closing a ticket. Chat threads are temporary (20 per agent and ticket, 60 messages each). Clients and providers may retain their own histories or log requests. Secret filtering is heuristic. Use trusted agent installations and review their configuration. An agent process is not a security sandbox.
- Codex, Claude and Hermes are invoked in temporary directories. The extension requests read-only Codex execution with shell and search disabled, Claude print mode with empty tools, and Hermes one-shot mode with context rules disabled and an empty tool selection on the tested CLI. Hermes may warn about the unknown toolset `none`. Use a restricted host for unfamiliar content.

## Build and test

From the repository root with Node.js 22+ and npm, run the following. VSIX packaging can download the pinned VS Code packaging tool via npx.

```sh
npm --prefix adapters/vscode test
python3 -B adapters/vscode/history_test.py
python3 -B -m unittest discover -s tests -p test_backlog.py
npm --prefix adapters/vscode run package
code --install-extension dist/dalil-mentor-0.2.1.vsix
```

[VS Code installation guide](https://code.visualstudio.com/docs/configure/extensions/extension-marketplace#_install-from-a-vsix). To launch a development window or check local preview and cancellation with no model request, use the following on macOS.

```sh
code --new-window --extensionDevelopmentPath="$PWD/adapters/vscode"
sample=$(mktemp -d)
printf 'pub fn count() {}\n' > "$sample/lib.rs"
code --new-window --disable-extensions --user-data-dir "$(mktemp -d)" --extensionDevelopmentPath="$PWD/adapters/vscode" --extensionTestsPath="$PWD/adapters/vscode/smoke.js" "$sample"
```
