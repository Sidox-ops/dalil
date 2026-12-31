# Host integration

Copy the **dalil** directory intact only when you choose to install it. Use a personal skills location outside the learner project. Do not copy test fixtures or development docs. Start a fresh session or reload skills according to the host. Point the agent at the chosen project and keep DALIL_HOME private. If a location already exists, back it up and compare changes before updating.

| Host | Typical personal location | Explicit use |
| --- | --- | --- |
| Codex | ~/.agents/skills/dalil/ | `$dalil Review my working tree` |
| Claude Code | ~/.claude/skills/dalil/ | `/dalil Review my working tree` |
| Hermes Agent | ~/.hermes/skills/dalil/ under the active profile | `/dalil Review my working tree` |

If automatic discovery fails, ask the agent to read the installed SKILL.md explicitly. Use bounded, read-only host permissions and isolated Python. A chat-only host can discuss design but must disclose that it cannot see local changes or remember private state. If stdin or private writes are forbidden, avoid persistence. Shared state requires the same canonical project and private storage paths. Test tone, explicit invocation, CLI reads and non-mutation in a disposable project before relying on an integration.

Host references: [Codex](https://developers.openai.com/codex/skills/), [Claude Code](https://code.claude.com/docs/en/skills), [Hermes](https://github.com/NousResearch/hermes-agent/blob/main/apps/docs/content/en/user-guide/features/skills.md).
