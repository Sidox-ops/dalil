A blanket except hides failures in unrelated operations. Limit the protected expression.
```py
try:
    quantity = int(raw_text)
except ValueError as cause:
    raise InvalidQuantity() from cause
```
This assumes a string input. Where should negative values be rejected?
