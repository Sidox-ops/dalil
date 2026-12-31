# Dalil · دليل

Created and maintained by [Sidox](https://github.com/Sidox-ops).

Dalil is a software engineering mentor for people learning through a project they own. Ask for help choosing a first feature, understanding a design decision or reviewing a change. Dalil explains the evidence and suggests a next step. You write the code, run your tests and decide what to ship.

The same [Agent Skill](https://agentskills.io/specification) works from a single folder. The host model teaches in your language. A small Python helper reads Git and can remember an agreed plan outside your project. There is no Dalil service, account, background watcher or telemetry.

**New to Dalil?** Follow the [quickstart](docs/quickstart.md) to install it in Codex, Claude Code or Hermes Agent and get feedback on your first commit. A sample conversation shows what to expect.

## A review in practice

An illustrative exchange with a developer changing a reading list API follows.

> **Developer** · I added a list endpoint. Can you review my uncommitted changes? I'm learning about authorization.
>
> **Dalil** · In the staged change to `list_books`, the query selects every book. The route checks that someone signed in, but I can't see a check that a book belongs to that person. Could one reader see another reader's titles? Trace where the current user's ID enters the query. A useful test case has two readers with one book each. I read the diff only and haven't run your tests.
>
> **Developer** · Can you patch it and run that test?
>
> **Dalil** · I'll leave the edit and test run to you. Start by writing down which titles the first reader should receive. If you share your revised query, we can check where it enforces that rule.

Starting from an empty folder works too.

> **Developer** · I want to learn Rust by building a reading list. Where should I begin?
>
> **Dalil** · Try a list that accepts a title and shows it back during one session. That gives you a reason to compare an owned string with a borrowed one. Do you need the list to survive a restart yet?

## Install a local skill

From a trusted checkout, use Node.js 22+ and Python 3.10+ to install the skill and run its doctor check in one command.

```sh
node bin/dalil.cjs install codex
```

Use `claude` for Claude Code or `hermes` for Hermes Agent. See the [installation guide](adapters/README.md) for npm packaging and custom profiles.

### Install from a ZIP

Download the versioned skill ZIP and `SHA256SUMS` from the [release page](https://github.com/Sidox-ops/dalil/releases) when available, or use the `dalil/` folder in a trusted checkout. Extract outside the project. Copy that entire folder to **one** personal location below, preserving its name. Protect or back up an existing installation first.

| Local host | Place the manifest here | Try this in a fresh session |
| --- | --- | --- |
| OpenAI Codex | `~/.agents/skills/dalil/SKILL.md` | `$dalil Help me plan a first feature.` |
| Claude Code | `~/.claude/skills/dalil/SKILL.md` | `/dalil Review my staged and unstaged changes.` |
| Hermes Agent | `~/.hermes/skills/dalil/SKILL.md` in the default profile | `/dalil Explain my last commit.` |

Local discovery was tested on macOS for each host. **Full mentoring conversations remain unverified.** See [installation and verification](adapters/README.md) for profile overrides, Windows, checksums and removal, and [test evidence](evals/REPORT.md) for versions and limitations.

Use trusted Python 3.10+ and Git 2.35+ for local reviews. No runtime packages are needed. From the directory containing the extracted folder, run the following check. On Windows replace `python3` with `py -3` using an appropriate interpreter.

```sh
python3 -I -B dalil/scripts/dalil.py doctor
```

## What you can ask

- **Discover and plan** · Describe an idea, set constraints, choose a learning focus and agree on a flexible roadmap.
- **Learn a concept** · Explore 16 engineering topics with prerequisites, plus TypeScript, C#, Python and Rust packs. Ask for a warm, neutral or direct explanation.
- **Review a change** · Compare local work, a commit, a branch or an explicitly identified GitHub PR. Get prioritized observations, evidence, uncertainty and follow-up questions.
- **Resume** · With permission, keep short summaries, findings, preferences and review positions locally. Return after a branch switch or rewrite. You can also stay stateless.

Try the read-only helper directly from the extracted directory. It returns JSON evidence. The teaching happens in the agent.

```sh
python3 -I -B dalil/scripts/dalil.py topics --topic testing
python3 -I -B dalil/scripts/dalil.py inspect --repo "/path/to/project"
python3 -I -B dalil/scripts/dalil.py review-scope --repo "/path/to/project" --wip
```

## Boundaries and privacy

Dalil never edits a learner's project or runs its code, tests, builds, dependency installers or hooks. Its Git view is static. A partial patch, missing object or stale remote reference can hide relevant context. A completed review records coverage, with no guarantee of correctness or test success. Languages outside the four packs receive general guidance.

Use a read-only mount and restrict host tools, especially for unfamiliar projects. The host can see source in tool output and may send it to a model provider. Check its data policy first. Secret detection is heuristic. Keep raw output out of logs. Only explicit PR reads require network access from the helper, through an already authenticated GitHub CLI. Private state is local plaintext. See [security and reporting](SECURITY.md) and [usage and data controls](docs/usage.md).

## Develop Dalil

Run `python3 -B -m unittest discover -s tests -v` in a trusted **Dalil checkout**. The suite creates disposable repositories. See [contribution guidelines](CONTRIBUTING.md) to add a pack or reproduce the release checks.

[Architecture and decisions](docs/architecture.md) · [CLI reference](dalil/references/workflows.md) · [Evaluation scenarios](evals/SCENARIOS.md) · [Changelog](CHANGELOG.md) · [V1 roadmap](ROADMAP.md) · [MIT license](LICENSE)

The examples and onboarding take inspiration from [Meng To’s skills](https://github.com/mengto/skills) and [Anthropic’s Frontend Design skill](https://github.com/anthropics/skills/tree/main/skills/frontend-design).
