# Domain-driven design (DDD)

Use shared business language within a bounded context. An entity has identity, a value object is defined by value and an aggregate protects invariants.

## In practice

Map OrderPlaced and OrderCancelled with domain experts in Event Storming. Within ordering, keep positive quantities in a value object and enforce cancellation rules in the order aggregate.

## Trade-offs and traps

Do not mirror every database table as an aggregate. Large aggregates limit concurrency. Use simple records for genuinely simple data.

## Review evidence

Can an import bypass the rule? Trace entry points and distinguish events representing facts from requests to act.

[Further reading](https://learn.microsoft.com/en-us/azure/architecture/microservices/model/domain-analysis)
