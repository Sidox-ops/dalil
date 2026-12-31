# Dalil V1 validation

The portable source was exercised on Linux with Python 3.12.16 and Git 2.56.1. The bundled run log contains 18 passing tests. The skill manifest passed the standard quick validator. A Codex CLI 0.172.0-alpha.2 app-server skills/list call detected the manifest in a temporary discovery fixture. Full Codex conversation execution was blocked by the nested runtime's read-only filesystem and sandbox limitations. Claude Code and Hermes were unavailable. Windows, macOS and Python 3.10 have not been exercised. The GitHub adapter was exercised with synthetic GET responses only. No project or public account was modified.

## Evidence

- Temporary repositories cover no Git, unborn HEAD, new projects, multiple branches, branch archival, amend, rebase, squash, linked worktrees, detached HEAD, WIP layers, Unicode paths, secret exclusion, preferences, ignored findings, stale revision, scope mutation, partial reads, JSON corruption and unsafe storage. Non-mutation checks include working files, index and refs.
- The catalogue and example paths were checked along with prerequisite graph integrity and discovery of all four stack markers. These are structural checks. Framework example compilation and expert review of the course material remain unverified.
- Simulated GitHub responses cover complete, repeated and truncated listings. No authenticated live request was made. CLI tests do not prove model behavior. See SCENARIOS.md for the pending model and host acceptance trials.
- Synthetic budget comparison after one edit in 26 small files emitted 11,352 JSON characters for a full read and 416 for an incremental read. Both returned the seeded changed line. This measures scope payload only. No model-token, latency or finding-recall guarantee follows. Detailed command counts and model recall await host trials.

## Known limitations

- A pure Python raw-byte comparison avoids Git content conversion. Git attributes, sparse checkouts, executable flags, CRLF normalization, submodules, links, conflicts and large files can lead to conservative extra entries or partial coverage. A WIP scan reads eligible tracked files locally to detect changes and can be costly. A sensitive tracked file may require a partial WIP review even if unchanged. Objects unavailable offline cannot be reviewed. Large listings or worktrees can reach safety limits and require a smaller checkout or user-provided diff.
- Review reuse is scoped to a branch, worktree or PR. Reconciliation across scopes and semantic deduplication require mentor judgment. Partial reports do not advance cursors. No reconstruction of previous uncommitted content from hashes. Renames, disappearing commits, history rewrites and moved clones can require user confirmation or a fresh baseline.
- Private storage has no cloud backup or application-layer encryption. Summaries, branch names and file labels are metadata. Redaction uses heuristics, and credentials must never be supplied to Dalil. The host controls tool permissions and data handling. Use isolation for untrusted projects. The state version is 1. No previous release to migrate. Corruption handling is fail-closed with manual restoration. A stale lock requires manual inspection.
- No assessment of name availability. MIT remains a draft pending owner confirmation. No publication or installation was performed.
