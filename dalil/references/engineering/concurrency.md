# Concurrency, failures and cancellation

Concurrent operations can overlap and observe stale state. Cancellation and errors must reach the owner of the work.

## In practice

Two requests reserve the last seat. Use an atomic conditional update and inspect the affected row count. Propagate cancellation before irreversible work.

## Trade-offs and traps

Serializing unrelated requests harms throughput. Waiting on every spawned task is essential when failure affects the result.

## Review evidence

Which writes survive a timeout? Trace ownership and retry boundaries.

[Further reading](https://docs.python.org/3/library/asyncio-task.html)
