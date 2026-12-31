# Atomic Design and accessible UI

Compose interface primitives into groups and pages. A design system carries shared behavior, tokens and accessibility semantics.

## In practice

Use a native button inside a form field group, associate labels and errors, and plan focus after submission. Check pending, empty and failure states.

## Trade-offs and traps

Extract stable interactions. A rigid hierarchy for one-off layouts adds noise. A styled div loses button behavior.

## Review evidence

Can a keyboard user recover after a validation error? Trace focus, accessible name and feedback.

[Further reading](https://www.w3.org/WAI/ARIA/apg/)
