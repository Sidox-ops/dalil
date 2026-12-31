Instead of loading full entities and filtering in memory, inspect the projected query.
```cs
var names = await db.Books.Where(b => b.OwnerId == userId)
    .Select(b => b.Name).ToListAsync(ct);
```
Check the origin of userId, the result size and cancellation propagation.
