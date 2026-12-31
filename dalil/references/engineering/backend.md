# HTTP contracts, data and SQL

An API contract describes accepted input, failure behavior and outputs. A transaction groups writes that must succeed together.

## In practice

Validate fields at the boundary, enforce uniqueness in storage, and order paginated queries by timestamp and unique ID. Use bound query parameters.

## Trade-offs and traps

Long transactions contend for resources. Per-row lookups can amplify queries. Review index usefulness against actual access patterns.

## Review evidence

What happens when the same request arrives twice? Trace transaction scope and error mapping.

[Further reading](https://www.postgresql.org/docs/current/tutorial-transactions.html)
