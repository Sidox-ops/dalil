# Dalil for VS Code

A French-language sidebar for VS Code Desktop 1.150 or newer. Keep the current ticket visible while coding, mark your own progress, and revisit feedback from earlier reviews. The extension is an MIT-licensed preview tested on macOS.

## Try the offline exercise

Open the Command Palette and run **Dalil : Ouvrir le ticket**. In the secondary sidebar, select **expense_form.dart** to open a temporary Dart file. Click **Lancer une revue**, edit the validation, save and click **Faire revoir ma correction**. The exercise only recognises the original sample and a specific fix using `description.trim().isEmpty`. Other implementations need manual verification. No agent, Dart runtime or project files are required. The sample history lasts for this session.

## Review a project with Codex

1. [Install the Dalil skill for Codex](https://github.com/Sidox-ops/dalil#install-a-local-skill). The extension reads the Git helper and review guidelines from `~/.agents/skills/dalil`. Use a trusted Python 3.10+, Git 2.35+ and a signed-in Codex client. On macOS, the extension looks for the client bundled with ChatGPT first and otherwise uses `codex` on PATH.
2. Open one trusted local Git repository. Run **Dalil : Définir mon ticket**. Enter the title, instructions and up to 12 criteria separated by semicolons. Choose session-only storage or local storage in VS Code. Replacing the ticket replaces its history.
3. Save your changes. Choose **Lancer une revue** and select working changes or the latest commit. Inspect the preview including file names, patches, ticket and previous findings. Secret filtering is imperfect. Cancel if the prompt contains anything you cannot share with your provider.
4. **Envoyer à Codex** submits the prompt to an ephemeral Codex process. Account usage may apply. The extension rechecks the Git snapshot before accepting results. A partial review cannot verify a ticket. Static feedback does not establish that tests pass.

The checklist records your own assessment separately from the review. Local storage retains the ticket and up to 20 reports per workspace, including model-generated text. The extension does not save raw diffs in that history. It does not sync reports to the skill's private state or to desktop chats. Claude and Hermes are supported by the standalone skill only.

## Build and install a local VSIX

From the repository root with Node.js 22+ and npm, run the following. Packaging uses the official VS Code packaging tool via npx and may download it on first use.

```sh
npm --prefix adapters/vscode test
npm --prefix adapters/vscode run package
code --install-extension dist/dalil-mentor-0.1.0.vsix
```

[VS Code installation guide](https://code.visualstudio.com/docs/configure/extensions/extension-marketplace#_install-from-a-vsix). The skill ZIP and VSIX are separate artifacts.

## Development

From the repository root on macOS, launch a development window or run the offline smoke test with a temporary VS Code profile.

```sh
code --new-window --extensionDevelopmentPath="$PWD/adapters/vscode"
code --new-window --disable-extensions --user-data-dir "$(mktemp -d)" --extensionDevelopmentPath="$PWD/adapters/vscode" --extensionTestsPath="$PWD/adapters/vscode/smoke.js"
```

The smoke test checks webview startup and the first local review. It does not contact an AI provider.
