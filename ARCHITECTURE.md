# Architecture

GIF Library is a hybrid-lite design: a separate library window opened from a chat bar button, plus read-only integration with Discord's favorites. Discord's native GIF picker is intentionally not patched.

| Approach | Pros | Cons |
| --- | --- | --- |
| Patch Discord's GIF picker | Feels native | Needs regex patches against minified, frequently changing code, breaks silently on Discord updates |
| Separate library (chosen) | Uses only stable Vencord APIs (`ChatButtons`, `ContextMenu`, modals, `DataStore`) and changes nothing in Discord's behaviour | One extra click compared with a built-in tab |
| Both | Best UX | Inherits the fragility of the first, a sensible future step |

## Data

- Stored in Vencord's `DataStore` (IndexedDB, key `GifLibrary_library`). Only metadata is stored, never GIF files. A GIF's link is its unique key, so the same GIF can't be stored twice.
- Saves are debounced (300ms) and flushed when the plugin stops. Unreadable stored data is copied to a `GifLibrary_library_backup_<time>` key rather than discarded.
- Favorites are read from `UserSettingsProtoStore.frecencyWithoutFetchingLatest.favoriteGifs.gifs` and never written.
- Expired Discord attachment thumbnails are renewed through `/attachments/refresh-urls`, once per link per session.

## Files

| File | Role |
| --- | --- |
| `library.ts` | Pure data model and operations (no Discord imports, unit tested) |
| `search.ts` | Pure ranking and search (name > tags > categories > notes > link) |
| `storage.ts` | Persistence, change notifications, `useLibrary()` hook |
| `favorites.ts` | Read-only access to Discord favorites |
| `refreshUrls.ts` | Renews expired Discord thumbnail links |
| `actions.ts` | Settings, sending or inserting a GIF |
| `components/` | Library window and the edit, add, import and bulk dialogs |
| `index.tsx` | Plugin definition, chat bar button, message context menu |
| `tests/` | Unit tests for the pure layer |
