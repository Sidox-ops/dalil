Instead of trusting an assertion such as `input as string`, narrow the value at runtime.
```ts
const label = typeof input === "string" ? input.trim() : undefined
```
An empty label is still a string. Ask whether it satisfies the business rule.
