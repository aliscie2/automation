# Memvid Research Report — for Pre-Redact Migration Decision

## TL;DR Verdict
- **Do NOT migrate `plugin-store`, `plugin-fs`, or ICP stable memory to Memvid.** They solve unrelated problems.
- **Memvid is a single-file RAG/embedding store** (semantic+BM25 search over text chunks), not a general KV store, filesystem abstraction, or blockchain-durable state backend.
- **Viable narrow fit:** local-only PII training data / embeddings / static audit archives (bucket #4 only), if you want a portable `.mv2` vector index. For that, `memvid-core` v2.0.139 on crates.io is legitimate and Rust-native.

## 1. What is Memvid
Memvid is an open-source library (Apache-2.0) plus a thin commercial entity (`memvid.com`, contact@memvid.com) offering a "single-file AI memory layer" for RAG. **Saleban Olow** (CTO/co-founder, original author of `Olow304/memvid`) is the public face. No disclosed funding/VC. **V1** (mid-2025) was Python, stored text as QR codes inside MP4 frames. **V2** (launched Jan 4, 2026) is a **complete Rust rewrite** that dropped MP4/video entirely and uses a custom binary `.mv2` format. GitHub `memvid/memvid` has ~14.9k stars, last pushed 2026-03-16, actively maintained. Status: production-tagged v2.0.139 but still young.

## 2. Capabilities

| Capability | Category | What it does | SDKs | Local/Cloud |
|---|---|---|---|---|
| Hybrid search (BM25 + HNSW vectors) | Retrieval | Semantic+lexical over text chunks | Rust, Python, Node, CLI | Local |
| Single-file `.mv2` store | Storage | Docs+embeddings+indices+WAL in one file | Rust, Python, Node | Local |
| ONNX embeddings | Embedding | Runs sentence-transformers offline | Rust, Python | Local |
| Password encryption (`.mv2e`) | Security | AES-GCM + Argon2 capsules | Rust feature flag | Local |
| CLIP/Whisper/PDF extraction | Ingestion | Image embeds, audio transcript, PDF text | Rust feature flags | Local |
| Temporal / time-travel queries | Retrieval | Point-in-time queries on WAL | Rust, Python | Local |

**Note:** V2 is **not** "video memory" — that was V1 marketing. V2 is a conventional HNSW+Tantivy binary file.

## 3. Local/Free Version
- **Fully open source, Apache-2.0** (both Rust core and Python SDK).
- GitHub: `https://github.com/memvid/memvid`.
- Crates: `memvid-core` v2.0.139 (4,090 downloads, published by memvid org, 2026-03-13). Also a separate community `memvid-rs` v1.2.0 by `AllenDang` (MIT, V1 QR-video era — avoid for new work).
- PyPI: `pip install memvid-sdk`.
- **No API key required** — local ONNX models bundled. Fully offline.
- Commercial "cloud/pro" tier is marketed but undocumented in pricing pages.

## 4. Data Model
- **V2:** custom binary `.mv2` file: 4096-byte header → WAL → data segments → HNSW vector index → Tantivy BM25 index → TOC with SHA-256 checksums. Append-only, crash-safe, deterministic.
- **Retrieval:** hybrid semantic + lexical search only. **Not** key-value, **not** SQL, **not** a filesystem.
- **Keying:** chunks are content-addressed by embedding + full-text index. You query by text, not by key.

## 5. Fit for Your Buckets

| Use case | Fit | Rationale |
|---|---|---|
| Tauri `plugin-store` (KV JSON settings) | ❌ | No KV API; semantic search is wrong primitive for `settings["theme"]="dark"` |
| Tauri `plugin-fs` (user file IO with permissions) | ❌ | Memvid is a library, not an OS filesystem bridge; no permission model |
| ICP stable memory (blockchain-durable canister state) | ❌ | Local-file only; zero consensus/replication/durability guarantees across nodes |
| PII training data / embeddings | ✅ | Exact sweet spot — portable `.mv2` with semantic search, Rust-native |
| Session logging / audit trail | ⚠ | WAL + timeline queries exist, but append-only re-encode cost + no row-level ACLs; Medium author warns it's unsuitable for compliance-heavy audit |

## 6. Rust Client
Yes. `memvid-core = "2.0"` on crates.io, Apache-2.0, published by the official memvid org, links to `github.com/memvid/memvid`, docs at `docs.memvid.com`. Feature flags: `vec`, `lex`, `encryption`, `pdf_extract`, `metal`, `whisper`, `clip`. Works natively inside a Tauri Rust backend — no HTTP/subprocess shim needed.

## 7. Deal-breakers (Privacy Context)
- **Phone-home:** No documented telemetry in README; local ONNX models, no API keys. Not independently audited — verify by running under Little Snitch before trusting.
- **Encryption at rest:** Optional via `encryption` feature (AES-GCM + Argon2 password-derived key, `.mv2e` capsules). Not on by default.
- **Offline:** Yes, fully offline with bundled models.
- **License:** Apache-2.0 — compatible with commercial desktop app, no copyleft concerns.

## 8. Alternatives per Bucket
- **`plugin-store` replacement:** keep `tauri-plugin-store`, or `sled` / `redb` (pure-Rust embedded KV).
- **`plugin-fs` replacement:** don't replace — it's the OS permissions bridge. `tokio::fs` for raw IO inside backend.
- **ICP stable memory replacement:** nothing local matches blockchain durability; closest if dropping ICP would be Postgres+Litestream, or keep ICP.
- **Embeddings store (if Memvid feels risky):** `qdrant` embedded, `lancedb` (Rust, Apache-2.0, more mature), or `sqlite-vec`.

## Skeptical Flags
- Marketing still says "video memory / photographic memory" — V2 is **not** video-based. Outdated framing.
- "+35% SOTA on LoCoMo" and "0.025ms P50" claims are unverified by third parties.
- Medium analyst flagged: not live-appendable without re-encoding, no row-level ACLs, poor fit for compliance audit trails — directly relevant to a PII app.

## Sources
- [github.com/memvid/memvid](https://github.com/memvid/memvid)
- [github.com/Olow304/memvid (V1 original)](https://github.com/Olow304/memvid)
- [crates.io/crates/memvid-core](https://crates.io/crates/memvid-core)
- [crates.io/crates/memvid-rs (V1 community port, MIT)](https://crates.io/crates/memvid-rs)
- [memvid.com](https://memvid.com/)
- [memvid.com/blog/introducing-memvid-v2](https://memvid.com/blog/introducing-memvid-v2-portable-deterministic-memory-for-ai)
- [docs.memvid.com/errors/reference](https://docs.memvid.com/errors/reference)
- [Medium: Memvid — What it is and isn't (aymane tahani)](https://medium.com/@aymane.tahani/memvid-for-ai-memory-what-it-is-what-it-isnt-and-how-to-use-it-with-open-weight-or-proprietary-7aa24eba61c6)
- [saketkmr.com/blog/memvid-video-based-rag](https://www.saketkmr.com/blog/memvid-video-based-rag)

**Bottom line:** Memvid V2 is a legit Apache-2.0 local RAG library with a real Rust SDK, but it is not a `plugin-store`, `plugin-fs`, or ICP stable-memory replacement — those are three different categories of storage. Keep current storage; only consider Memvid if/when you need a portable embeddings index for PII training data.
