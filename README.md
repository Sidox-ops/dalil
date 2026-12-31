# Dalil · دليل

A patient engineering mentor for people learning through their own software projects. The host model teaches and reviews. The local Python helper computes review scopes and stores small private summaries. No background process, Dalil account, telemetry or inference API is required.

## Try it

1. Extract the archive. Keep the source distribution outside the learner's repository. Use a trusted Python 3.10+ and modern Git on PATH. The optional GitHub reader requires an already authenticated official gh CLI. Check the interpreter, Git and gh paths before reviewing unfamiliar code.
2. Run `python3 -I -B dalil/scripts/dalil.py doctor` from the extracted directory. On Windows substitute `py -3` for `python3`. Use the absolute installed script path from other directories.
3. Follow [host instructions](adapters/README.md) to make the single dalil folder available to your chosen host. No installation runs automatically.
4. Ask “Dalil, I want to build a reading list in Python and understand testing. Help me choose a small first feature.” For existing code try “Dalil, review my local changes. I care about error handling and performance.” Ask for a warmer, neutral or direct tone anytime.
5. On a later visit ask “Dalil, what changed on my branches?” The mentor checks state when invoked. It will never react automatically to a push. You choose how to proceed.

## How it works

The host reads dalil/SKILL.md, loads narrowly selected references, calls the helper and explains its findings. No framework packages are required. The catalogue contains sixteen cross-cutting cards, four stack cards and four language examples. Use `topics --topic testing` to explore a subset. See [the CLI guide](dalil/references/workflows.md) for all commands and payloads.

For a first read without opting into persistence, run the following from the extracted directory, replacing the project path.

```sh
python3 -I -B dalil/scripts/dalil.py inspect --repo "/path/to/project"
python3 -I -B dalil/scripts/dalil.py review-scope --repo "/path/to/project" --wip
```

A committed branch scope with no prior cursor or explicit base compares the full tree. Prefer --base with the agreed target first. Scope selection defaults to 20 files and 24,000 patch characters. Quick uses 5 and 6,000. Deep uses 80 and 90,000. Metadata, the model's answer and surrounding context are additional. Filters, redactions or truncation make coverage partial. Complete review cursors advance only after an explicit report with the current snapshot, revision and complete label list. A digest identifies a scope, it cannot verify human comprehension or model accuracy. Status reads the last saved inventory, resume refreshes it.

## Privacy and safety

Grant read-only access to the project and write access only to a private, persistent data directory. Host-enforced isolation matters. Text instructions alone cannot constrain a tool-capable model. Use trusted host binaries and an isolated environment for unknown repositories. Read the host's data policy before exposing private source. Raw code appears in transient scope output. Avoid logging stdout. Secret detection is best effort. Never type secrets, source or complete diffs in saved summaries.

The default location is `$XDG_DATA_HOME/dalil` or `~/.local/share/dalil` on Unix and `%LOCALAPPDATA%/Dalil` on Windows. Set DALIL_HOME to a dedicated absolute path outside any repository, local and private (0700 on Unix). A single versioned JSON snapshot per project keeps reviews, metadata, observations and plan consistent on replacement. A directory lock prevents concurrent writes. There is no cross-device sync. Global preferences require --remember and --reuse. To forget them, remove only the private preferences.json manually. To erase one project use delete-state after checking the revision and confirming. Use export-state privately before upgrades. Old reviews and resolved issues are compacted by count. Open findings stay available.

If a lock remains after an interruption, ensure all writers have stopped and back up the directory before clearing the empty lock manually. Restore corrupted state from your own backup or use another private location. Version 1 rejects unknown schema versions and has no legacy format to migrate. Use stateless mentoring where storage or Git is unavailable.
 
## Engineering and release

Run `python3 -B -m unittest discover -s tests -v` from this distribution. Tests create temporary repositories and never invoke learner code. See [validation and limitations](evals/REPORT.md) and [host scenarios](evals/SCENARIOS.md). All references are English. Answer in the learner's language. Scope is V1 only. The MIT text is a proposed license pending owner confirmation before public release. No external publication or name clearance is implied.
