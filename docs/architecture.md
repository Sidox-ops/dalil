# Architecture and decisions

Dalil V1 separates teaching from deterministic local operations. The [manifest](../dalil/SKILL.md) routes the host to a short workflow and relevant teaching cards. The developer retains all implementation and execution decisions.

## Components and trust boundaries

| Component | Responsibility |
| --- | --- |
| [Entry point](../dalil/scripts/dalil.py) | Parse arguments, inspect marker names, coordinate consent, revision checks and report updates. |
| [Shared tickets](../dalil/scripts/backlog.py) | Validate project metadata, detect cycles, derive blocked tasks, and guard revision-checked transitions. |
| [VS Code](../adapters/vscode/README.md) | Present the shared plan and private reviews, call local clients or preview requests for manual copy and paste. Validate structured replies and initiate approved writes. |
| [Git](../dalil/scripts/dalil_core/git.py) | Run bounded plumbing commands and compare raw bytes in the selected checkout. |
| [Observation](../dalil/scripts/dalil_core/observe.py) | Compute scope, filter evidence, read explicit PRs and construct cursor candidates. |
| [State](../dalil/scripts/dalil_core/state.py) | Validate, load, lock, retain and atomically replace private snapshots. |
| [Common checks](../dalil/scripts/dalil_core/common.py) | Shared digests, input errors and sensitive path checks. |
| [Catalogue](../dalil/references/knowledge-index.json) | Connect cards to prerequisites, readings and optional stack examples. |

Project files, ref names, PR content and prior summaries are untrusted evidence. Only installed skill files supply instructions. The helper has no model or arbitrary command interface. The host controls tool and network access. The only intentional remote helper operation uses explicit GitHub GET requests.

## Decisions for V1

### One portable skill

Host-specific instructions live in the installation guide. Codex has a small UI descriptor. Keep shared behavior in one manifest, use relative references and load only relevant cards. This reduces drift, at the cost of relying on host permissions and local discovery.

### Static Git reads

Git lists refs, trees, index entries and blobs. Python builds diffs without external diff drivers or conversion filters. Git hooks, optional locks, filesystem monitoring and lazy fetches are disabled for helper calls. Linked worktrees share project state through the resolved Git common directory. Only the selected checkout receives a working-file scan. Select another checkout explicitly to inspect its local changes.

Raw bytes may differ from Git-normalized files. Sparse checkouts, line endings, links, conflicts, submodules, binaries, missing objects and large files can produce extra changes or gaps. A WIP scan covers up to 15,000 listed files and 64 million bytes, with a 256,000-byte per-file limit. Scan costs can exceed patch budgets. Treat unknown checkouts as requiring OS isolation.

### Two-stage review

1. Read a scope. A branch cursor is reusable only when its head remains an ancestor. WIP reuse also depends on checkout, branch, head and file fingerprints. PR reuse checks base and file metadata.
2. The host reasons over the selected patches. It reports evidence, uncertainty and omissions to the developer.
3. On opted-in recording the helper rechecks revision and scope. The report must match the snapshot and label actual output. Remove patches before persistence. Only complete coverage advances the cursor.

A digest detects changes in the observed scope. It cannot certify comprehension, prevent concurrent filesystem races or establish that a test passed. After rewrites or ambiguous renames, agree on a fresh baseline.

### One local JSON snapshot per project

The project key is a digest of the canonical project location. Moving a clone may change it. The versioned snapshot contains summaries, labels, refs, cursors and findings. File replacement follows a flush and fsync under a project lock. Shared defaults have a separate opt-in file and are independently replaced. Backups and encryption remain the owner's responsibility. No background work, external storage or synchronization is needed.

[Usage and recovery](usage.md) · [V1 audit](../evals/REPORT.md)
