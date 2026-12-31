# UI state, rendering and cache

Local interaction state and remote data have different lifetimes. Derived values can be computed from their source.

## In practice

When filters change, key cached results by filter and user. Prevent a late response from replacing newer data. Compare server rendering with client interactivity needs.

## Trade-offs and traps

Caching complicates invalidation and can leak data between accounts. Avoid storing a separately synchronized copy of derived totals.

## Review evidence

Which response wins after two rapid changes? Inspect stale data and render boundaries.

[Further reading](https://react.dev/learn/choosing-the-state-structure)
