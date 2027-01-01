# Working with Dalil

For a walkthrough from download to first review, follow the [quickstart](quickstart.md).

Start a fresh local session after [installation](../adapters/README.md). Select the project explicitly. Give the host read-only access to that project and access to the trusted skill. Allow a separate private data directory for summaries. If you opt into a [shared backlog](../dalil/references/backlog.md), allow only the trusted backlog helper to write planning metadata inside `.dalil/`. Disable unrelated host integrations.

## A first session

Start with a rough idea or say “menu”. Dalil shows where you are and a few possible next steps. Choose a letter or answer in your own words. You can discuss architecture, clarify a business rule or choose a practice to work on. Say “menu” to return to the choices for your current task.

Try “Give me a first ticket for a reading list in Python. Explain testing as we go.” A ticket describes a small change and how to tell when it works. Write the code, check the example and ask Dalil to review your commit, local edits or snippet. Dalil compares the change with the ticket and revisits any issues when you share a revision. You can then explore a design choice or take another ticket.

For an existing repository, try “Review my branch against main. Focus on what happens when two readers reserve the last copy.” Specify the target instead of relying on a conventional branch name. Ask which files were excluded and how a finding could be checked. Run any experiments yourself.

## Helper examples

Use an absolute trusted script path. Run from a trusted directory. Use an up-to-date Python and Git from outside the project. The following examples use a POSIX shell and a fictional project.

```sh
helper="$HOME/.agents/skills/dalil/scripts/dalil.py"
project="/path/to/project"
python3 -I -B "$helper" review-scope --repo "$project" --branch feature --base main
python3 -I -B "$helper" review-scope --repo "$project" --commit HEAD
python3 -I -B "$helper" review-scope --repo "$project" --wip --mode quick
```

WIP separates staged, unstaged and untracked files. A commit uses its first parent. Without a base or usable ancestor cursor a branch review reads the full tree. On subsequent reviews omit the base for incremental work. Use `--full` to bypass reuse. Remote-tracking refs may be stale. Dalil never fetches. For an explicitly authorized GitHub read, supply `--pr OWNER/REPO/NUMBER`. This contacts github.com through the official authenticated `gh` CLI and uses the PR's net changes. Recording a PR review repeats the read to verify its snapshot.

| Mode | Files | Patch characters | Can advance a cursor |
| --- | ---: | ---: | --- |
| quick | 5 | 6,000 | Never |
| standard | 20 | 24,000 | Only on complete coverage |
| deep | 80 | 90,000 | Only on complete coverage |

Metadata is additional. Repeat `--path` for specific relative names. Selection, truncation, unavailable content and redactions make a review partial. Scan limits still apply before selection. Inspect the reported scope before recording anything.

## Private state

The default directory is `$XDG_DATA_HOME/dalil` or `~/.local/share/dalil` on Unix and `%LOCALAPPDATA%/Dalil` on Windows. Set `DALIL_HOME` to an absolute, private, persistent path outside all repositories for a custom location. Use mode 0700 with files at 0600 on Unix. On Windows restrict the directory ACL to your account. Shared or synchronized folders can expose metadata.

The following example opts into saving a fictional brief. Send UTF-8 JSON through stdin, up to 64 KiB. Never interpolate project text into a shell.

```sh
python3 -I -B "$helper" init-state --repo "$project" --confirm <<'END_DALIL'
{"brief":"Private reading list","focus":["testing"],"roadmap":["Save a title"]}
END_DALIL
python3 -I -B "$helper" status --repo "$project"
```

- `status` reads stored facts. `resume` refreshes an initialized inventory and increments its revision. Reload after any conflict.
- Use the latest `--revision N` for updates. Confirm substantial scope changes. Store only short summaries. See [all payloads](../dalil/references/workflows.md).
- `export-state --confirm` prints private data. Protect stdout. `delete-state --revision N --confirm` deletes the selected project's snapshot. Both require the correct `--repo`.
- A project retains the last 100 reviews and 100 resolved findings by default, configurable from 1 to 1,000. Open findings and archived references can persist until deletion. Only the last 40 observations are retained. The snapshot has a 16 MiB ceiling.
- Global defaults require `set-preferences --remember` and later `init-state --reuse`. They survive project deletion. Remove only `preferences.json` in the private directory to forget them.

If the helper reports an error, preserve existing data. Verify ownership and permissions before retrying. Back up the directory and ensure all writers have stopped before removing a stale empty lock directory. Restore corrupt files from your backup, choose a fresh directory or continue without persistence. Never paste the export into an issue.
