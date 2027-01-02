# Changelog

## VS Code 0.2.5

- Introduce the Arabic دليل wordmark for the extension icon and update the Marketplace banner. The mentoring features and requirements are unchanged from 0.2.4.

## VS Code 0.2.4

- Start a saved-file review in a fresh folder without Python or a Git repository. Shared planning still requires supported filesystem operations.
- Identify invalid fields in manual replies and keep the original request identity for corrections.
- Verify packaged files and provide a companion SHA-256 digest. The standalone skill retains its own version.
- Require the repository root for editor Git reviews so opening a subfolder cannot expand the review to sibling folders.
- Accept Windows Python launchers and executable clients, normalize nested paths and check the interpreter version before loading a project.
- Choose an agent connection through Codex, Claude Code or Hermes, or use **Copier-coller** with any AI app for questions, reviews and ticket proposals.
- Preview each manual request before copying. Dalil only writes to the clipboard on request. Paste plain text for chat or request-bound JSON for reviews and plans.
- Reject malformed and mismatched responses and recheck the backlog and review scope before applying results. The sidebar separates personal progress from review verdicts.

## 0.2.0-beta.1

- Added shared project planning, prerequisite checks and a single active ticket for the skill and the VS Code 0.2.1 preview.
- Added local Codex, Claude Code and Hermes conversation import, editable proposals, contextual mentor threads and per-ticket review history.

- Added the VS Code sidebar preview with an optional ticket checklist and opt-in Codex reviews of the active file, working changes or the latest commit. Findings link to your code.

- Guided starts and returns show a short menu based on the project. Learners can choose a ticket, discuss technical decisions or request a review directly.
- Ticket reviews check acceptance criteria and revisit corrections. Private tracking stays out of the conversation unless requested or needed to report a problem.
- Learners can share a first attempt for review as a snippet or local change before the first commit.
- Added a quickstart with agent-specific prompts and a worked commit review.
- Added a local installer for Codex, Claude Code and Hermes Agent.
- Credited Sidox as creator and maintainer.

## 0.1.0-beta.1 — prepared for private review

First packaged beta of the V1 mentoring scope.

- One portable Agent Skill for project discovery, planning, explanations and static reviews. Includes 16 engineering cards, four stack packs and four short examples.
- Local opt-in snapshots with preferences, review cursors, findings and explicit export or deletion. Added identity and permission checks before returning saved data.
- Isolated Git plumbing, bounded raw-byte reads and explicit GitHub PR requests. Broadened secret filtering and limited local file scans to the selected checkout.
- Added regression tests, manifest and catalogue validation, deterministic ZIP packaging with SHA-256 and a Linux, macOS and Windows workflow.
- Added English installation, usage, architecture, security and contribution guides. Adopted the MIT license.

See [validation evidence](evals/REPORT.md) for what has been tested. Full host conversations and live GitHub PR reviews remain outstanding.
