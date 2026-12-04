# Dual SQLite Storage, Field-Level E2EE, and Email OTP Key Recovery

Data persistence in Rust (`rusqlite` with `WAL` and `FTS5`) separates a read-only shipped `app_knowledge.db` from per-user isolated `luunhatcac_<user_id>.db` vaults attached at runtime. Sensitive fields (personal birth info, natal chart JSON, event titles/descriptions, journal contents, AI readings, and chat messages) are encrypted with `AES-256-GCM` using a random 256-bit `DEK`, while date/type/cursor columns remain plaintext and indexed for fast SQL and Postgres queries; signed-in sessions sync realtime by default via Supabase WebSocket with an explicit Offline Fallback popup and `sync_outbox` reconciliation.

To prevent permanent data loss during password resets for everyday public users, the `DEK` uses **Server-Assisted Envelope Encryption (`Dual-Wrapped DEK`)**: one client-side `wrapped_dek` (`Argon2id` from the user's password for instant offline/multi-device unlock) and one `server_escrow_dek` protected by `SERVER_MASTER_KEY` inside a Supabase Edge Function (`vault-key-escrow`) that unwraps only after verifying a valid **6-digit Email OTP** session for both registration and forgot-password flows (5-minute TTL, 60-second resend cooldown, max 5 failed attempts per code, max 5 requests/hour/email).

## Considered Options

- **Client-only Recovery Key phrase (Zero-Knowledge strict)**: Rejected because everyday users frequently misplace manual recovery phrases, resulting in irreversible loss of `Bản Mệnh` and journals even after passing Email OTP.
- **Full-file SQLCipher encryption**: Rejected because encrypting the entire database complicates indexed cross-queries with read-only knowledge tables.
- **Unencrypted local SQLite with manual Google Apps Script sync**: Rejected due to plaintext exposure of sensitive personal data and fragile consumer setup.
