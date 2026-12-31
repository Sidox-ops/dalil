# CQRS, events and idempotence

CQRS separates read and write models. Asynchronous message delivery can repeat or arrive late. Idempotence keeps repeat processing safe.

## In practice

Persist an outgoing event with the transaction and deduplicate consumption by durable event ID. Define read model lag and failure recovery.

## Trade-offs and traps

Independent microservices introduce operational boundaries and partial failure. Avoid split stores for a simple CRUD screen.

## Review evidence

What if delivery repeats after a crash? Trace side effects, retry limits and consistency windows.

[Further reading](https://learn.microsoft.com/en-us/azure/architecture/patterns/cqrs)
