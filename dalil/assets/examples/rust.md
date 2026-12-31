Taking a String can force a caller to clone it. Borrow when the result is tied to the input.
```rust
fn first_word(text: &str) -> Option<&str> {
    text.split_whitespace().next()
}
```
An empty string is ordinary absence. Compare this with unwrapping the iterator result.
