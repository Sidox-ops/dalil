# TDD, BDD and ATDD

Test-driven development starts with an expected failing example, then minimal implementation and refactoring. BDD describes shared behavior. ATDD agrees acceptance examples before implementation.

## In practice

Given a cancelled booking, when a refund is retried, then it is issued once. Start with a single observable outcome and widen the examples.

## Trade-offs and traps

Avoid freezing internal structure during exploration. A final diff cannot prove development order or a passing test.

## Review evidence

What failure was expected first? Separate visible assertions from the learner's account of the process.

[Further reading](https://martinfowler.com/bliki/TestDrivenDevelopment.html)
