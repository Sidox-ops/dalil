# Python, packaging and services

Check pyproject, environment and supported Python versions. Type hints document interfaces. An iterator may be consumed only once.

## In practice

Stream rows with an iterator, translate a specific exception at a service boundary, and keep blocking calls off an async event loop. Check FastAPI validation, Django queryset evaluation and pytest fixture scopes.

## Trade-offs and traps

Broad exception suppression hides failures. Materializing a list trades memory for repeated access. Keep framework imports outside independent policy where useful.

## Review evidence

What owns the resource after an exception? Trace context managers, types and request lifetime.

[Further reading](https://docs.python.org/3/library/asyncio.html)
