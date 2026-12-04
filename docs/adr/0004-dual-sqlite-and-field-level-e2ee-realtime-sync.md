# Dual SQLite Storage and Field-Level E2EE Realtime Sync

Data persistence in Rust (`rusqlite` with `WAL` and `FTS5`) separates a read-only shipped `app_knowledge.db` from per-user isolated `luunhatcac_<user_id>.db` vaults attached at runtime. Only sensitive fields (personal birth info, natal chart JSON, event titles/descriptions, journal contents, AI readings, and chat messages) are encrypted client-side with `AES-256-GCM` using a password-wrapped `DEK` (`Argon2id`), while date/type/cursor columns remain plaintext and indexed for fast SQL and Postgres queries; signed-in sessions sync realtime by default via Supabase WebSocket with an explicit Offline Fallback popup and `sync_outbox` reconciliation.

## Considered Options

- **Full-file SQLCipher encryption**: Rejected because encrypting the entire database complicates indexed cross-queries with read-only knowledge tables and adds unnecessary key ceremony for non-sensitive date indexes.
- **Unencrypted local SQLite with manual Google Apps Script sync**: Rejected due to plaintext exposure of sensitive personal data and fragile consumer setup.
