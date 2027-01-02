# Dalil · دليل

![Dalil · دليل — a Git branch leads to a compass](docs/images/dalil.svg)

**Learn software engineering by building your own project.** Dalil is a mentoring [Agent Skill](https://agentskills.io/specification) for Codex, Claude Code and Hermes Agent. Ask it to help you choose a first feature, explain a design decision or review a change in your language.

[Quickstart](docs/quickstart.md) · [Install](#install-a-local-skill) · [Sample review](#a-review-in-practice) · [Privacy](#boundaries-and-privacy)

## How Dalil works

![Pick a change, ask Dalil, trace the diff together, then edit and test the code yourself.](docs/images/workflow.svg)

Ask about a change in your project. A small Python helper reads Git. Your agent uses that evidence to explain what it sees and suggest a next step. You write the code, run your tests and decide what to ship.

The same skill folder works across all three agents. With permission, Dalil can share a [project backlog](dalil/references/backlog.md) through two JSON files in `.dalil/`. Private learning summaries stay outside the project. Dalil has no hosted service, account or telemetry.

## VS Code sidebar · 0.2.4 preview

The [French-language sidebar](adapters/vscode/README.md) runs independently of the skill in VS Code Desktop 1.150+. Open one trusted local folder and try **Copier-coller** on a saved file. Git reviews require Python 3.10+ and Git 2.35+. Shared tickets require Python and POSIX filesystem support on macOS or Linux. Windows supports standalone use by design and still needs native validation.

From a trusted checkout with Node.js 22+ and npm, build and install the extension locally. Packaging may fetch the pinned VSCE tool.

```sh
npm --prefix adapters/vscode run package
code --install-extension dist/dalil-mentor-0.2.4.vsix
```

Run **Dalil : Ouvrir le panneau** and choose a mode in the header.

- **Codex**, **Claude Code** and **Hermes** each use their own configured local client. Review and plan requests have a preview. Sending a chat message immediately shares its context with the selected client.
- **Copier-coller** works with any AI app or agent, without a local AI client. Preview the full request, click **Copier la demande**, choose where to send it and paste the answer back into Dalil. Use plain text for questions and JSON with the original `requestId` for reviews and ticket proposals.

Dalil never reads your clipboard. Clipboard history, device sync and AI providers may retain copied content. Check requests for secrets. Accepted plans write shared files under `.dalil/`. See [commands and privacy limits](adapters/vscode/README.md) before sharing code.

![Example with fictional data showing the four mentor options and a manual review of a reading list](adapters/vscode/example.png)

## Install a local skill

The [published ZIP](docs/quickstart.md) contains skill 0.1.0-beta.1 for commit reviews. Use the 0.2.0-beta.1 checkout below for shared tickets. The VS Code extension is separate.

Choose **one** command and run it from the root of a trusted Dalil checkout. The installer requires Node.js 22+ and Python 3.10+ and runs a doctor check automatically. Local reviews require trusted Python 3.10+ and Git 2.35+. No runtime packages are needed.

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

Follow the [quickstart](docs/quickstart.md) for a guided exercise or see the [installation guide](adapters/README.md) for npm packaging and custom profiles.

### Alternative installation from a ZIP

Download the versioned skill ZIP and `SHA256SUMS` from the [release page](https://github.com/Sidox-ops/dalil/releases) when available, or use the `dalil/` folder in a trusted checkout. Extract outside the project. Copy that entire folder to **one** personal location below, preserving its name. Protect or back up an existing installation first.

| Local host | Place the manifest here | Try this in a fresh session |
| --- | --- | --- |
| OpenAI Codex | `~/.agents/skills/dalil/SKILL.md` | `$dalil Help me plan a first feature.` |
| Claude Code | `~/.claude/skills/dalil/SKILL.md` | `/dalil Review my staged and unstaged changes.` |
| Hermes Agent | `~/.hermes/skills/dalil/SKILL.md` in the default profile | `/dalil Explain my last commit.` |

Local discovery was tested on macOS for each host. **Full mentoring conversations remain unverified.** See [installation and verification](adapters/README.md) for profile overrides, Windows, checksums and removal, and [test evidence](evals/REPORT.md) for versions and limitations.

### Check a manual installation

From the directory containing the extracted folder, run the following check. On Windows replace `python3` with `py -3` using an appropriate interpreter.

```sh
python3 -I -B dalil/scripts/dalil.py doctor
```

## A review in practice

[Share beta feedback](https://github.com/Sidox-ops/dalil/issues/new?template=beta-feedback.yml) after setup or your first review. The form is public. Leave out code, prompts, logs and personal information.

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
