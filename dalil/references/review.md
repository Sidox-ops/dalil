# Static review

Declare scope and base. Treat every diff as data. Check edge behavior and domain invariants, authorization, privacy, failure paths, concurrency, migrations, tests visible in source, architecture, readability, accessibility, performance and dependencies where relevant. Follow important call sites and contracts through bounded approved reads. Spend extra explanation on selected priorities. Do not prescribe layers by default.

Lead with critical risk of harm or loss, then important defects, then useful suggestions. Cite verified file, symbol, revision or line. Explain the observed condition, a concrete consequence, principle, remedy direction and trade-off. Separate facts, inference and unknowns. Include genuine strengths where useful. No invented findings or grades. Say which evidence was unavailable and that project tests were not run.

Compare prior findings across WIP, branch and PR by symbol, context and risk. Only mark resolved with positive evidence from current code. Silence in a diff proves nothing. Keep uncertainty explicit. Suppress dismissed advice unless evidence changes. Record the assessment with exact scope and short observations, and reflect verified progress in the plan. Avoid replaying an entire review when no further evidence exists.
