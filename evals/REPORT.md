# V1 audit and validation

The [original test log](baseline.txt) belongs to the supplied archive. The initial 18 tests also passed locally on macOS with Python 3.14.3 and Git 2.50.1 before changes. This baseline does not certify the packaged beta.

## Changes supported by the audit

| Observation | Correction | Evidence |
| --- | --- | --- |
| The CLI mixed storage, input validation, Git and review logic. | Separate typed modules and explicit imports, with one JSON entry point. | Command and export contract tests |
| Storage permissions were checked too late for reads. Snapshots could be copied to the wrong project key. | Check access before reading, verify identity and bound input and snapshot sizes. | Private permissions, mismatched key, lock and corruption tests |
| An inventory scanned other declared worktrees. CLI resolution could select a project binary. | Limit file scans to the selected checkout and reject in-project executables. | Worktree, executable lookup and non-mutation tests |
| Per-line masking could leave part of a multiline secret. Renamed files could disclose previous sensitive content. | Withhold suspect patches and obscure sensitive labels. | Synthetic key, path and PR rename tests |
| Empty or zero scope arguments could silently fall back to another review. An omitted label could be reported as read. | Require valid bounds, exact branch refs and actual patch labels. | Input, partial review and report tests |
| The catalogue and report schemas missed examples and observations. Distribution had no reproducibility gate. | Validate schemas, cards, dependency graph, version, ZIP entries and bytes. | Contract, catalogue and altered archive checks |

## Evidence and how to repeat it

The expanded suite passed 31 tests locally on macOS with Python 3.11.16 and the development schema validator. The [CI workflow](../.github/workflows/ci.yml) tests the source with development dependencies on Linux. It separately rebuilds, verifies, extracts and tests the distribution on Linux, macOS and Windows with Python 3.10 and 3.14. The schema contract test skips when jsonschema is absent. The POSIX mode test skips on Windows. See [run history](https://github.com/Sidox-ops/dalil/actions/workflows/ci.yml) for results by commit and [contributor commands](../CONTRIBUTING.md) to reproduce them.

Fixtures use real temporary Git repositories. They cover empty projects, staged and unstaged layers, Unicode paths, linked worktrees, detached heads, branch removal, amend, rebase, squash, revision conflicts and partial reads. The efficiency test compares JSON size for a synthetic single-file change against a full review. It does not measure teaching quality, model tokens or recall.

## Local host discovery on macOS

Each trial used an isolated temporary home and a copy of the skill. No learner files or authenticated model conversations were required.

| Host version | Observed result | Remaining work |
| --- | --- | --- |
| Codex CLI 0.180.0 | App server `skills/list` returned enabled `dalil` from the personal skills directory. | Conversation, permission and persistence trials |
| Claude Code 2.1.97 | Local stream initialization registered the `dalil` command and description. | Slash invocation through a live model |
| Hermes Agent 0.21.6+726.g7bc0508 | `skills list` displayed the local entry. The installed command scanner independently returned `/dalil`. Temporary runtime preparation reported a dependency error. | Clean CLI startup in a new profile and an end-to-end conversation |

The bundled Skill Creator quick validator accepted the manifest. Host discovery does not demonstrate that a model respects constraints. Complete the [acceptance protocol](SCENARIOS.md) for each host and model before claiming behavioral compatibility.

## Residual limitations

GitHub PR tests use simulated GET responses. Real PR permissions, rate limits and large paginated diffs need authorized trials. Static inspection cannot establish test results, development order, authorship or runtime safety. Renames and cross-scope finding reconciliation still require judgment. No framework snippets were compiled. Secret and private data scans can miss unfamiliar patterns. Review [security guidance](../SECURITY.md) and [operational limits](../docs/architecture.md) before use.
