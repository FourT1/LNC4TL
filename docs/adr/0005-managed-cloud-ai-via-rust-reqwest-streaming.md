# Managed Cloud AI via Rust Reqwest Streaming

We remove the bundled Node.js local gateway (`scripts/ai-gateway/server.mjs`) and Windows `curl.exe` subprocesses, routing all Master Tử Vi AI calls through Rust `reqwest` (`rustls-tls`) directly to a Supabase Edge Function authenticated by the user's Supabase JWT. Upstream LLM API keys live exclusively in Supabase Secrets while responses stream incrementally over SSE to both Windows desktop and future Tauri v2 iOS/Android builds.

## Considered Options

- **BYOK (Bring Your Own Key) or Hybrid mode**: Rejected because public end users should experience seamless AI consultation without provisioning personal API keys, while keeping upstream keys out of distributable binaries.
