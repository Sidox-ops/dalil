# Rust, Cargo and asynchronous services

Ownership controls destruction. Borrows and lifetimes express how long references remain valid. Inspect Cargo edition and feature flags.

## In practice

Accept borrowed data when no ownership transfer is needed. Use Option for absence and Result for failure. Bound a trait by the behavior needed. In Axum map errors without leaking details and keep blocking work off Tokio tasks.

## Trade-offs and traps

Cloning may simplify ownership at a memory cost. Avoid holding synchronous locks across await or using unwrap on recoverable input. Read unit and integration test sources.

## Review evidence

Who owns data across the await point? Trace allocation, Send requirements, error propagation and dropped futures.

[Further reading](https://doc.rust-lang.org/book/)
