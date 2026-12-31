# Test boundaries and regression tests

A test documents observable behavior. Choose unit tests for pure rules, integration for real boundaries, contract tests for consumers and E2E for critical journeys.

## In practice

For a quantity rule cover zero, one and a normal value. Stub a clock, use a fake store for state, mock a side effect only when the interaction itself matters.

## Trade-offs and traps

Coverage counts exercised paths and can miss weak assertions. Avoid coupling tests to private calls.

## Review evidence

Would an off-by-one regression be detected? Read assertions and fixtures without running them.

[Further reading](https://learn.microsoft.com/en-us/dotnet/core/testing/unit-testing-best-practices)
