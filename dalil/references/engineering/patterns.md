# Design patterns and composition

A pattern names a recurring problem and a structure that addresses its forces.

## In practice

A factory selects a parser, an adapter normalizes a provider response, and a strategy selects a pricing rule. Compose only the variations that actually exist.

## Trade-offs and traps

Indirection can obscure a single stable branch. Beware of one implementation wrapped in multiple interfaces.

## Review evidence

Where does the second implementation plug in? Compare affected call sites and contract tests.

[Further reading](https://learn.microsoft.com/en-us/azure/architecture/patterns/)
