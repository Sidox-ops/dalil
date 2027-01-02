# Dalil · AI mentor for code reviews and tickets

**What should your function return when the list is empty?** Dalil helps you spot questions like this in your own project. Choose a small ticket, implement it and ask for feedback. Follow a finding to the line, test your fix and request another review.

**Language** · Select **Français**, **English** or **العربية** at welcome or under **••• → Language**. French is the default. Dalil remembers your choice across projects and uses it for the sidebar and future mentor replies. Existing tickets and conversations keep their original text.

**Privacy** · Dalil is free under MIT. There is no Dalil account or telemetry. Your AI provider may retain code or charge for requests. Inspect the content before sharing. Agent chat sends immediately. Reviews are static and you run the tests.

## Start with one file

A French, English and Arabic sidebar for VS Code Desktop 1.150+ in one trusted local folder. The VSIX includes the helper and teaching references. No separate skill installation, Dalil account or telemetry.

**First review** · Run **Dalil : Ouvrir le panneau**. Open a small saved source file. Choose **Copier-coller → Continuer → Lancer une revue** and select **Fichier ouvert** if prompted. Check the preview before copying. You can try this in a fresh folder without Python, Git, Node.js or a local AI client.

[Share first-review feedback](https://github.com/Sidox-ops/dalil/issues/new?template=beta-feedback.yml) after setup or your first review. The form is public. Leave out code, prompts, logs and personal information.

| Feature | Requirements |
| --- | --- |
| Saved file and chat | Desktop VS Code. Without Python, an existing `.dalil` folder must be checked before continuing. |
| Working changes and latest commit | Python 3.10+, Git 2.35+ and the repository root open in VS Code. |
| Shared tickets, planning and history import | Python 3.10+ on macOS or Linux with protected directory operations. Invalid plans remain errors. |

On Windows, use standalone reviews and chat. The sidebar does not write shared tickets or verify existing plans on systems without protected directory operations. Native Windows testing is pending. For Python features, put `py -3`, `python3` or `python` on PATH and restart VS Code. Windows requires executable clients (.exe). Shell wrappers such as .cmd are skipped. Use Copier-coller if a client is unavailable.

## Install and choose a mentor

For a verified build, open a successful [CI run](https://github.com/Sidox-ops/dalil/actions/workflows/ci.yml) from a trusted commit and extract the **dalil-vsix** artifact if available. In a fresh directory, check the VSIX against its companion file. Stop on any mismatch.

- macOS · `shasum -a 256 -c *.vsix.sha256`
- Linux · `sha256sum -c *.vsix.sha256`
- PowerShell · Compare `Get-FileHash *.vsix -Algorithm SHA256` with `Get-Content *.vsix.sha256` for the same filename, ignoring case.

Install the verified file through **Extensions: Install from VSIX…**. No npm or Node.js installation is needed for this route.

The published skill ZIP does not include the extension. [Build the VSIX from source](#build-and-test) or select a trusted `dalil-mentor-0.2.5.vsix` with **Extensions: Install from VSIX…**. Open one trusted local folder. Run **Dalil : Ouvrir le panneau** and use the header selector.

| Option | How it works |
| --- | --- |
| Codex | Agent connection through the bundled macOS ChatGPT Codex executable or a local `codex` CLI. Dalil checks login status. |
| Claude Code | Agent connection through the separately authenticated `claude` CLI. Dalil checks its login status. |
| Hermes | Agent connection through `hermes`. Detection checks the executable only. |
| Copier-coller | Manual exchange with any AI app or agent. No local AI client or specific subscription required. |

### Choose a model before sending

Use **Model** above the send button or in **•••**. Dalil remembers a separate choice for each project and mentor. Pick a cached Codex model, a Claude Code alias, or enter an exact model ID supported by your client. Availability depends on your account. For copy and paste, choose the model in the receiving app.

For a small fix, select the changed file or Git diff and use **Model for this request** in the preview to try a smaller model once. The project setting stays unchanged. The character count measures the visible prompt. Token usage and charges depend on the provider, additional context and response length. **Agent chat sends immediately** using the project setting.

**Client decides** omits the model flag. Codex runs with `--ignore-user-config`, so its default may differ from your usual setting. Reviews and chat show the explicit model ID or alias requested. The provider may resolve an alias or route a request differently.

![Example using fictional data. The selector offers three agent connections and copy-paste. The review identifies an empty-list bug and suggests a test.](https://raw.githubusercontent.com/Sidox-ops/dalil/main/adapters/vscode/example.png)

## Start

1. Open **Projet** to see your shared plan. An active ticket opens automatically when available.
2. Use the command palette to jump to **Dalil : Définir mon ticket**, **Dalil : Discuter avec le mentor**, **Dalil : Reprendre une conversation** or **Dalil : Lancer une revue**.
3. Under **Projet**, describe your idea, resume a local conversation or create a ticket manually. Select your technology and learning focus. Inspect the request, then check or edit the proposed tasks and examples. Accepting writes `.dalil/project.json` and `.dalil/backlog.json`. These files may enter version control. Dalil never commits them.
4. Choose an available ticket. Starting another one pauses the first after confirmation. Blocked tickets remain visible with the IDs of unfinished prerequisites. The shared helper also rejects cycles, missing prerequisites and concurrent updates. Once you finish a ticket, reopen **Projet** to find unlocked work. Use **Proposer la suite** to append new tasks.
5. Under **Mentor**, ask a question or request a hint. Each agent and ticket has its own local threads during the session. Use Cmd/Ctrl+Enter to send. **Proposer des tickets** turns a discussion into a draft. The last eight messages, project, ticket and latest review provide context. Chat does not automatically attach files.
6. Select **Lancer une revue** to preview a saved source file (24,000 characters maximum), working changes or the latest commit. Without a ticket, standalone review is available. Inspect the complete request for sensitive information before sending. Select a finding to jump to the current local line. Review again after saving your correction. A complete current review must verify every criterion and have no blocking finding before **Terminer le ticket** appears. The learner explicitly decides to finish. Reports describe static evidence. No project tests run.

## Copier-coller

1. Choose **Copier-coller → Continuer**. Ask a question, propose tickets or start a review. Check **Requête complète** for sensitive data. Cancel if needed.
2. **Copier la demande** writes the preview to the system clipboard. Dalil never reads it. Clipboard managers and synced devices may keep copies. Choose the destination yourself, paste and send. Keep Dalil open.
3. Paste the answer into Dalil. Chat takes plain text. For reviews and plans, paste the complete JSON including `requestId`. Dalil checks the ID, required fields and types, then checks the review scope or validates the proposed backlog. Correct invalid answers in place. For example, `checks[0]` points to the first check. Use `ok`, `fix` or `unknown` in lowercase. Review the draft before accepting tickets.

A changed ticket or backlog invalidates the pending request. If the reviewed code changes, start a new review. The ID catches accidental mix-ups. It cannot authenticate an author or guarantee correct advice. Chat text has no embedded ID. Check it belongs to the current question.

![Example with fictional code. Preview a TypeScript file before copying, then paste the JSON review into Dalil.](https://raw.githubusercontent.com/Sidox-ops/dalil/main/adapters/vscode/exchange.png)

## History and privacy

- Installing the [standalone skill](https://github.com/Sidox-ops/dalil#install-a-local-skill) lets agents consult the same [backlog](https://github.com/Sidox-ops/dalil/blob/main/dalil/references/backlog.md) independently. With a branch switch, check which backlog is present. Anyone with file write access can edit it.
- **Importer un fil** queries recent project-matched local history. Codex uses App Server, Claude Code uses the project JSONL files and Hermes uses the local read-only session database. These formats can change. General cloud chats and sessions without a matching directory may be unavailable. Paste a brief into the planning form instead. Only recent assistant excerpts are proposed for extraction. The selected mentor may be different from the source. Check the preview and cancel if needed.
- Reviews and self-checks are separate from shared state. **••• → Conserver mes revues ici** opts into plaintext storage in VS Code for up to 20 reviews per ticket. Recheck after reopening before closing a ticket. Chat threads are temporary (20 per agent and ticket, 60 messages each). Clients and providers may retain their own histories or log requests. Secret filtering is heuristic. Use trusted agent installations and review their configuration. An agent process is not a security sandbox.
- Codex, Claude Code and Hermes are invoked in temporary directories. The extension requests read-only Codex execution with shell and search disabled, Claude print mode with empty tools, and Hermes one-shot mode with context rules disabled and an empty tool selection on the tested CLI. Hermes may warn about the unknown toolset `none`. Use a restricted host for unfamiliar content.

## Build and test

For a new checkout, run `git clone https://github.com/Sidox-ops/dalil.git` and then `cd dalil`. From the repository root with Node.js 22+ and npm, run the following. VSIX packaging can download the pinned VS Code packaging tool via npx.

```sh
npm --prefix adapters/vscode run package
python3 -B tools/verify_vsix.py
code --install-extension dist/dalil-mentor-0.2.5.vsix
```

If the `code` command is unavailable, choose [Extensions: Install from VSIX…](https://code.visualstudio.com/docs/configure/extensions/extension-marketplace#_install-from-a-vsix) and select the file in `dist/`.

Maintainers need Python 3.10+ for archive verification. On Windows use `py -3` in place of `python3`. For an approved GitHub Release, download the artifact from the reviewed commit, verify the checksum, and attach the unchanged VSIX and its .sha256 file to the release draft. Check both filenames and the extension version before manual publication. CI has read-only repository permissions.

### Contributor tests

```sh
npm --prefix adapters/vscode test
python3 -B adapters/vscode/history_test.py
python3 -B -m unittest discover -s tests -p test_backlog.py
```

To launch a development window or check local previews, manual replies, stale code and cancellation with no model request, use the following on macOS.

```sh
code --new-window --extensionDevelopmentPath="$PWD/adapters/vscode"
sample=$(mktemp -d)
printf 'pub fn count() {}\n' > "$sample/lib.rs"
code --new-window --disable-extensions --user-data-dir "$(mktemp -d)" --extensionDevelopmentPath="$PWD/adapters/vscode" --extensionTestsPath="$PWD/adapters/vscode/smoke.js" "$sample"
```
