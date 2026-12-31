# Delivery, reliability and observability

A deployment changes software and operational state. CI/CD, containers and infrastructure as code should make those changes repeatable and diagnosable.

## In practice

Expand a schema, migrate consumers, then remove the old column in a later release. Correlate service logs, traces and error-rate metrics with a deployment ID.

## Trade-offs and traps

Rollback of code cannot restore dropped data. Avoid sensitive logs and unbounded metric labels. Review configuration drift.

## Review evidence

Can both deployed versions use the schema? Identify the recovery point and signals of failure.

[Further reading](https://opentelemetry.io/docs/concepts/signals/)
