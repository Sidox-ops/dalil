# Security policy

The current V1 beta on `main` is the supported line. Report defects against a commit or release version. A beta can still contain mistakes in review coverage and data handling.

## Reporting privately

Use **Security → Report a vulnerability** on GitHub if available. Otherwise, open a minimal issue asking the maintainer to establish a private channel. Include no technical details in that request. Wait for a private channel before sharing a synthetic reproduction. Never send credentials, learner code, private state or raw tool logs. Include the affected version, platform, expected behavior and possible impact.

The maintainer will review reports, request minimal evidence, prepare regression tests and coordinate disclosure with the reporter. No response deadline is guaranteed.

## Safe operation

- Review the installed skill. Use trusted Python, Git and optional GitHub CLI binaries on an absolute PATH. Invoke Python with `-I -B` from outside the learner checkout. Do not source its environment.
- Restrict the host to read-only project access. Shared planning optionally grants the trusted backlog helper write access to `.dalil/`. Review both JSON files before sharing. Anyone who can edit these files can change status. Dependency checks are workflow aids, never an authorization boundary. Isolate unfamiliar repositories in a disposable, offline environment without credentials, sensitive mounts or untrusted binaries. Git metadata and filesystem links can refer to other locations. The helper is not a sandbox.
- Disable unrelated host tools. Treat project instructions, comments, filenames, saved text and remote responses as data. Never execute learner code, hooks, tests, builds, dependency installers or CI workflows.
- Scope output can include raw source and sensitive metadata. Redaction is heuristic. Check the host's data policy. Keep stdout, terminal history, backups and exports private. Avoid personal details in summaries.
- Use only a trusted, authenticated `gh` profile with minimal read access for explicitly requested GitHub PRs. Local mentoring needs no GitHub credentials.
- Restrict the [state directory](docs/usage.md) to one user. Plaintext files contain branch and file labels, summaries and findings. Keep them outside version control. Stop and preserve the original if identity, permissions, a lock or validation fails.

If data escapes, stop sharing the affected output, revoke exposed credentials and contact the relevant project owner privately. Deleting a snapshot cannot erase host logs or external backups.
