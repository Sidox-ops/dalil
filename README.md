# Dalil · دليل

<img src="adapters/vscode/icon.png" width="116" alt="Dalil · دليل">

**Build your project. Learn to review your own code.** Dalil is a free, open-source AI mentor. Turn a feature into small tickets, write the code yourself and get feedback tied to a line in your diff. Fix it and ask for another review.

[![CI](https://github.com/Sidox-ops/dalil/actions/workflows/ci.yml/badge.svg)](https://github.com/Sidox-ops/dalil/actions/workflows/ci.yml)
[![MIT](https://img.shields.io/badge/license-MIT-52dec9)](LICENSE)
[![VS Code Desktop](https://img.shields.io/badge/VS_Code-1.150%2B-007ACC)](adapters/vscode/README.md)
[![Install in VS Code](https://img.shields.io/badge/Install_in_VS_Code-Dalil-007ACC?style=for-the-badge)](https://marketplace.visualstudio.com/items?itemName=sidox-ops.dalil-mentor)

[![Download Dalil VSIX](https://img.shields.io/badge/Download_VSIX-0.2.5-007ACC?style=for-the-badge)](https://github.com/Sidox-ops/dalil/releases/download/vscode-v0.2.5/dalil-mentor-0.2.5.vsix)

[SHA-256](https://github.com/Sidox-ops/dalil/releases/download/vscode-v0.2.5/dalil-mentor-0.2.5.vsix.sha256) · [Verify and install](docs/vsix.md) · [Try a commit review with the standalone skill](docs/quickstart.md)

French sidebar · No Dalil account or telemetry · Your chosen AI provider may process code and charge for usage.

Install from the Marketplace or run `code --install-extension sidox-ops.dalil-mentor`. For a downloaded file, use **Extensions: Install from VSIX…**. Then run **Dalil : Ouvrir le panneau**. For a first review, open a saved file in a trusted folder and choose **Copier-coller → Continuer → Lancer une revue**.

## Choose one way to start

| Your goal | Start here |
| --- | --- |
| Review a commit with Codex, Claude Code or Hermes | [Quickstart with the published skill ZIP](docs/quickstart.md) · 0.1.0-beta.1 · No Node.js required |
| Share project tickets with your agent on macOS or Linux | [Install the skill from main](#install-a-local-skill) · 0.2.0-beta.1 |
| Use the French VS Code sidebar, including copy-paste with any AI app | [Install the extension](adapters/vscode/README.md) · 0.2.5 · Includes its own helper |

[Sample review](#a-review-in-practice) · [Privacy](#boundaries-and-privacy)

## How Dalil works

![Pick a change, ask Dalil, trace the diff together, then edit and test the code yourself.](docs/images/workflow.svg)

Ask about a change in your project. A small Python helper reads Git. Your agent uses that evidence to explain what it sees and suggest a next step. You write the code, run your tests and decide what to ship.

The same skill folder works across all three agents. With permission, the skill from main can share a [project backlog](dalil/references/backlog.md) through two JSON files in `.dalil/`. Private learning summaries stay outside the project. Dalil has no hosted service, account or telemetry.

## Install a local skill

Use this path for shared tickets. If you already installed the ZIP, [back it up before switching](adapters/README.md#upgrade-or-remove).

With Git 2.35+, Node.js 22+ and Python 3.10+, open a trusted checkout of Dalil. Skip this step if you are already in the repository root.

```sh
git clone https://github.com/Sidox-ops/dalil.git
cd dalil
```

Run **one** command for your agent. The installer checks the setup automatically.

**Codex**

```sh
node bin/dalil.cjs install codex
```

**Claude Code**

```sh
node bin/dalil.cjs install claude
```

**Hermes Agent**

```sh
node bin/dalil.cjs install hermes
```

Open a **fresh agent session** in your project. For a first review, try `$dalil Review my last commit.` in Codex or `/dalil Review my last commit.` in Claude Code or Hermes Agent.

Continue with [your first review](docs/quickstart.md#2-ask-for-feedback). See the [installation guide](adapters/README.md) for custom profiles and removal.

Local discovery was tested on macOS for each host. **Full mentoring conversations remain unverified.** See [installation and verification](adapters/README.md) for profile overrides, Windows, checksums and removal, and [test evidence](evals/REPORT.md) for versions and limitations.

## VS Code sidebar · 0.2.5

The [VS Code sidebar](adapters/vscode/README.md) runs independently of the skill in VS Code Desktop 1.150+. On the main branch, choose Français, English or العربية at welcome or under **••• → Language**. Open one trusted local folder and try **Copier-coller** on a saved file. Git reviews require Python 3.10+ and Git 2.35+. Shared tickets require Python and POSIX filesystem support on macOS or Linux. On Windows, use standalone reviews and chat. [Native CI](https://github.com/Sidox-ops/dalil/actions/runs/53225189968) tested the helper and adapter on all three systems. The installed VS Code UI was tested on macOS only.

Use the [verified VSIX instructions](docs/vsix.md) to install a release without Node.js. The skill ZIP does not include a VSIX. From the Dalil repository root with Node.js 22+ and npm, build and install the extension locally. Packaging may fetch the pinned VSCE tool.

```sh
npm --prefix adapters/vscode run package
code --install-extension dist/dalil-mentor-0.2.5.vsix
```

Run **Dalil : Ouvrir le panneau** and choose a mode in the header.

- **Codex**, **Claude Code** and **Hermes** each use their own configured local client. Review and plan requests have a preview. Sending a chat message immediately shares its context with the selected client.
- **Copier-coller** works with any AI app or agent, without a local AI client. Preview the full request, click **Copier la demande**, choose where to send it and paste the answer back into Dalil. Use plain text for questions and JSON with the original `requestId` for reviews and ticket proposals.

Dalil never reads your clipboard. Clipboard history, device sync and AI providers may retain copied content. Check requests for secrets. Accepted plans write shared files under `.dalil/`. See [commands and privacy limits](adapters/vscode/README.md) before sharing code.

![Example with fictional data showing the four mentor options and a manual review of a reading list](adapters/vscode/example.png)

## A review in practice

[Share first-review feedback](https://github.com/Sidox-ops/dalil/issues/new?template=beta-feedback.yml) after setup or your first review. The form is public. Leave out code, prompts, logs and personal information.

A developer is adding an endpoint to a reading list API. Here’s an example of how Dalil can help them check who can see each book.

**Developer**

I added a list endpoint. Can you review my uncommitted changes? I'm learning about authorization.

> **Dalil**
>
> In the staged change to `list_books`, the query selects every book. The route checks that someone signed in, but I can't see a check that a book belongs to that person. Could one reader see another reader's titles? Trace where the current user's ID enters the query. A useful test case has two readers with one book each. I read the diff only and haven't run your tests.

**Developer**

Can you patch it and run that test?

> **Dalil**
>
> I'll leave the edit and test run to you. Start by writing down which titles the first reader should receive. If you share your revised query, we can check where it enforces that rule.

### Starting from an empty folder

**Developer**

I want to build a reading list in Rust. Where should I begin?

> **Dalil**
>
> We'll pick a small task (a ticket). You code it and share a commit or draft. I'll review it with you and we'll check any corrections.
>
> We're deciding how to add the first book. Where would you like to start?
>
> - A. Get a ticket to add a title
> - B. Decide what to do with blank or duplicate titles
> - C. Explore writing a test first
>
> I recommend A because we can review one small Rust function together. Pick a letter or tell me what you'd prefer.

**Developer**

A

> **Dalil**
>
> **First ticket · Add a book title**
>
> A reader should be able to save a title without accidentally adding blank entries. Start with `add_title` in `src/lib.rs`. Let the list own the cleaned title so it can outlive the input.
>
> Starting with an empty list, adding `" Dune "` and then `" "` should leave just `"Dune"`. Check those two inputs, then share a focused commit or your draft for review.

## What you can ask

### <img src="docs/images/plan.svg" width="36" alt=""> Discover and plan

Describe an idea or say “menu” to see your options. Choose a ticket, discuss the stack or architecture, or pick a practice to focus on. Ask directly for a ticket to start coding right away.

### <img src="docs/images/learn.svg" width="36" alt=""> Learn a concept

Explore 16 engineering topics with prerequisites, plus TypeScript, C#, Python and Rust packs. Ask for a warm, neutral or direct explanation.

### <img src="docs/images/review.svg" width="36" alt=""> Review a change

Compare local work, a commit, a branch or an explicitly identified GitHub PR. Get prioritized observations, evidence, uncertainty and follow-up questions.

### <img src="docs/images/resume.svg" width="36" alt=""> Resume

With permission, keep short summaries, findings, preferences and review positions locally. Return after a branch switch or rewrite. You can also stay stateless.

### Inspect local evidence

Try the read-only helper directly from the extracted directory. It returns JSON evidence. The teaching happens in the agent.

```sh
python3 -I -B dalil/scripts/dalil.py topics --topic testing
python3 -I -B dalil/scripts/dalil.py inspect --repo "/path/to/project"
python3 -I -B dalil/scripts/dalil.py review-scope --repo "/path/to/project" --wip
```

## Boundaries and privacy

<img src="docs/images/control.svg" width="600" alt="The helper reads Git, the agent explains the change and you run the tests.">

Dalil only writes explicitly approved planning metadata in the project. It never edits learner code or runs its code, tests, builds, dependency installers or hooks. Its Git view is static. A partial patch, missing object or stale remote reference can hide relevant context. A completed review records coverage, with no guarantee of correctness or test success. Languages outside the four packs receive general guidance.

Use a read-only mount and restrict host tools, especially for unfamiliar projects. The host can see source in tool output and may send it to a model provider. Check its data policy first. Secret detection is heuristic. Keep raw output out of logs. Only explicit PR reads require network access from the helper, through an already authenticated GitHub CLI. Private state is local plaintext. See [security and reporting](SECURITY.md) and [usage and data controls](docs/usage.md).

## Develop Dalil

Created and maintained by [Sidox](https://github.com/Sidox-ops).

Run `python3 -B -m unittest discover -s tests -v` in a trusted **Dalil checkout**. The suite creates disposable repositories. See [contribution guidelines](CONTRIBUTING.md) to add a pack or reproduce the release checks.

[Architecture and decisions](docs/architecture.md) · [CLI reference](dalil/references/workflows.md) · [Evaluation scenarios](evals/SCENARIOS.md) · [Changelog](CHANGELOG.md) · [V1 roadmap](ROADMAP.md) · [MIT license](LICENSE)

The examples and onboarding take inspiration from [Meng To’s skills](https://github.com/mengto/skills) and [Anthropic’s Frontend Design skill](https://github.com/anthropics/skills/tree/main/skills/frontend-design).


## Support

[Buy Sidox a coffee](https://buymeacoffee.com/prosidox8) to support maintenance. Dalil is free under the MIT license. You can also help by [sharing your first review experience](https://github.com/Sidox-ops/dalil/issues/new?template=beta-feedback.yml) or [contributing an example](CONTRIBUTING.md).
