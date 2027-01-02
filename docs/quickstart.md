# Quickstart · Your first review with Dalil

This exercise uses the published **0.1.0-beta.1** skill ZIP. You need Python 3.10+, Git 2.35+ and a working local session in Codex, Claude Code or Hermes. No Node.js or VS Code extension is needed.

Already installed Dalil? [Start the review](#2-ask-for-feedback). For shared tickets, use [the skill from main](../README.md#install-a-local-skill) on macOS or Linux. For the sidebar, follow the [VS Code guide](../adapters/vscode/README.md).

## 1. Install

1. Download the [skill ZIP](https://github.com/Sidox-ops/dalil/releases/download/v0.1.0-beta.1/dalil-v0.1.0-beta.1.zip) and [SHA256SUMS](https://github.com/Sidox-ops/dalil/releases/download/v0.1.0-beta.1/SHA256SUMS). [Verify the archive](../adapters/README.md#verify-the-release-zip), then unzip it outside your project.
2. Copy the whole extracted `dalil` folder into the personal skills folder for your agent. Create the parent folder if needed. If Dalil is already installed, follow the [upgrade instructions](../adapters/README.md#upgrade-or-remove).

| Agent | Copy `dalil` into | Check that this file exists |
| --- | --- | --- |
| Codex | `~/.agents/skills/` | `~/.agents/skills/dalil/SKILL.md` |
| Claude Code | `~/.claude/skills/` | `~/.claude/skills/dalil/SKILL.md` |
| Hermes Agent | `~/.hermes/skills/` | `~/.hermes/skills/dalil/SKILL.md` |

`~` is your user home on macOS, Linux and Windows. If you use a custom profile, see [personal skill locations](../adapters/README.md#choose-a-host).

Open the installed `SKILL.md` and check that `metadata.version` is `0.1.0-beta.1` for this ZIP.

## 2. Ask for feedback

Open a **new local agent session** in a Git repository with at least one commit. For your first try, choose a practice repository with sample code you can share with your agent. Paste the prompt for your host into its chat.

**Codex**

```text
$dalil Review my last commit. Explain one thing I can learn from the diff and suggest one way I can check it. Keep the session stateless.
```

**Claude Code or Hermes Agent**

```text
/dalil Review my last commit. Explain one thing I can learn from the diff and suggest one way I can check it. Keep the session stateless.
```

## 3. Try the suggested next step

Imagine your last commit added this function to a practice project.

```diff
+def average(scores):
+    return sum(scores) / len(scores)
```

An illustrative answer from Dalil might look like this.

> **What I see** — In the commit, `average` divides by the number of scores. If the list is empty, the denominator is zero.
>
> **What to try** — Pick the behavior you want for an empty list. Then write one test that captures that decision before changing the function. I reviewed the diff and did not run tests.

You can follow up with “Help me turn that into a test case. Walk me through the inputs and expected behavior.” You decide what to implement and run.

If your agent can’t find Dalil, check that the manifest is one folder below the skills directory, such as `skills/dalil/SKILL.md`, and restart the agent. If it can’t read the commit, check that the session opened in your project and that Git and Python are available. See the [usage guide](usage.md) for private state and more review examples.

[Share first-review feedback](https://github.com/Sidox-ops/dalil/issues/new?template=beta-feedback.yml) after setup or your first review. The form is public. Leave out code, prompts, logs and personal information.
