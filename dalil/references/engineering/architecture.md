# Clean and hexagonal architecture

Keep business decisions independent of delivery and storage details. A port expresses what the use case needs, an adapter connects infrastructure.

## In practice

A renewal use case accepts a clock and a subscription store. Supply the real store at the composition root. Look for ORM objects escaping into policy.

## Trade-offs and traps

A modular monolith can preserve boundaries without deployment overhead. Small CRUD handlers may need few layers.

## Review evidence

Can a scheduled job reuse the same policy? Trace import direction and where concrete dependencies are selected.

[Further reading](https://learn.microsoft.com/en-us/dotnet/architecture/modern-web-apps-azure/common-web-application-architectures)
