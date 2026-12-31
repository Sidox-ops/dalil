# Contributing to Dalil

Please read the [code of conduct](CODE_OF_CONDUCT.md) and [architecture](docs/architecture.md). Use English for shared documentation. Discuss scope changes in an issue before a large patch. Small fixes can go directly to a pull request.

## Development

Use a trusted Dalil checkout, Python 3.10+ and Git 2.35+ with a disposable test directory. For maintenance checks use Python 3.14 and an isolated development environment. The skill needs no pip dependencies. The following commands are for contributors only.

```sh
python3 -m pip install -r requirements-dev.txt
python3 -B -m unittest discover -s tests -v
python3 -B tools/check.py
ruff check --select E9,F,S102,S103,S301,S307,S602,S604,S605,S606,S608,S701 dalil/scripts tests tools
python3 -B tools/bundle.py --test
```

On Windows use the selected environment's Python. Checks and packaging use Git's tracked file list and working tree bytes. Stage new files before validating. Inspect `git diff --cached --check` and the generated ZIP. CI uses read-only repository permissions and synthetic fixtures. Never require tokens, real repositories, a network call to an LLM or a learner's project to run a test.

## Where to contribute

| Change | Convention and evidence |
| --- | --- |
| Technology pack | Pick a lowercase hyphenated ID. Add `dalil/references/stacks/ID.md`, `dalil/assets/examples/ID.md` and a matching catalogue entry with `example`. Explain pitfalls, trade-offs and review evidence. Add a marker and test only if discovery can use filenames alone. |
| Engineering card | Add `dalil/references/engineering/ID.md` and an entry in `dalil/references/knowledge-index.json`. Match title and heading. Include an authoritative HTTPS resource, a realistic boundary case, prerequisites and an evidence question. Keep the graph acyclic. |
| Mentoring workflow | Edit the relevant reference first. Update routing only if necessary. Preserve choice, privacy and stateless fallback. Give a prompt, expected behavior and refusal case. |
| Python change | Keep helper dependencies in the standard library. Type interfaces, validate untrusted input and cap reads. Add a regression test that fails before the fix. Update schemas and CLI examples together. |
| Evaluation | Add a synthetic prompt and observable pass/fail criteria to `evals/SCENARIOS.md`. Record host, version, scope and limitations separately in `evals/REPORT.md`. Never publish transcripts or personal paths. |
| Host integration | Link upstream documentation in `adapters/README.md`. Reuse the shared folder, keep metadata minimal and document detection, invocation and conversation tests separately. |

Do not add project execution, automated edits, telemetry or network dependencies for local mentoring. Use brief, original examples with synthetic data. Report sensitive defects through [security guidance](SECURITY.md).

## Pull requests and releases

Keep commits focused. Describe the learner impact, risk, verification and remaining limitations. Update the changelog for user-visible changes. Contributions are distributed under the [MIT license](LICENSE).

Maintainers use semantic versions. V1 names the functional scope. The initial beta is a pre-1.0 release. Keep `VERSION`, manifest metadata, `package.json` and changelog aligned. Tag only an approved, tested commit as `vX.Y.Z` or `vX.Y.Z-beta.N`. Rebuild on a clean checkout, compare the SHA-256 digest and attach the ZIP and `SHA256SUMS` to the matching release draft. Verify permissions, checks and release notes before publication.
