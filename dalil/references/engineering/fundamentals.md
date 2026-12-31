# Complexity and data structures

A cost model describes how work and memory grow with input size. Count repeated scans before tuning syntax.

## In practice

For a list of orders and customers, index customers by ID once. Expected lookup time is constant with a suitable hash map. Compare total allocations against a linear scan for a single order.

## Trade-offs and traps

Avoid extra indexes on tiny, rarely read lists. Watch for nested searches and hidden copies.

## Review evidence

What doubles when the input doubles? Identify sizes, hot operations and evidence from measurements.

[Further reading](https://docs.python.org/3/tutorial/datastructures.html)
