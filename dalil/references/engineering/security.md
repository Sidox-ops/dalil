# Trust boundaries and least privilege

Authentication establishes identity. Authorization checks each action on each resource. Map trusted actors, untrusted inputs and sensitive outputs.

## In practice

Scope a document read to the current tenant. Parameterize SQL, use contextual escaping against XSS and CSRF protection for cookie-authenticated mutations. Keep secrets outside source and logs.

## Trade-offs and traps

Client visibility checks cannot protect server resources. Review dependency provenance, sensitive fields and minimum privileges.

## Review evidence

Where is the access decision enforced? Explain the expected negative case and distinguish evidence from assumptions.

[Further reading](https://cheatsheetseries.owasp.org/)
