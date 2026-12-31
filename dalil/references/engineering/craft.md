# SOLID, cohesion and refactoring

Cohesion groups code that changes for the same reason. Coupling measures dependencies across those groups. SOLID offers ways to keep change local.

## In practice

Separate tax policy from PDF formatting. Substitute a policy only if it preserves the caller contract. Prefer small client-specific interfaces and dependency inversion at volatile edges.

## Trade-offs and traps

DRY applies to shared knowledge. KISS and YAGNI caution against a generic abstraction for coincidentally similar code.

## Review evidence

Which change forces unrelated edits? Look for repeated rules, long conditionals and changes spread over modules.

[Further reading](https://learn.microsoft.com/en-us/dotnet/architecture/modern-web-apps-azure/architectural-principles)
