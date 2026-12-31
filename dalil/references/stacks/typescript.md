# TypeScript, Node and React

Static types describe checked code. Runtime HTTP and stored values still need boundary validation. Inspect tsconfig strictness and the installed framework versions.

## In practice

Narrow unknown data before using it. In React use stable identity, explicit loading/error states and cleanup for async work. In Next.js keep private values server-side. Handle rejected Node promises.

## Trade-offs and traps

Type assertions can hide missing checks. Use Vitest/Jest for pure cases and Playwright for important browser paths. Explain tsc and ESLint diagnostics from supplied output only.

## Review evidence

Can malformed JSON reach a typed component? Inspect runtime guards, server/client boundaries and cache keys.

[Further reading](https://www.typescriptlang.org/docs/handbook/2/narrowing.html)
