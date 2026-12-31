# C#, ASP.NET Core and EF Core

Inspect the target framework and nullable settings. Dependency injection lifetimes must match the objects that consume them.

## In practice

Use request-scoped DbContext, async calls with CancellationToken and DTO projections. Keep domain rules reusable outside controllers. Verify boundary cases in xUnit/NUnit sources.

## Trade-offs and traps

A singleton capturing scoped state risks cross-request leakage. Lazy navigation in a loop can trigger N+1 queries. Avoid sync-over-async.

## Review evidence

Where does cancellation stop? Trace scopes, EF query materialization, API response mapping and invariants.

[Further reading](https://learn.microsoft.com/en-us/dotnet/core/extensions/dependency-injection)
