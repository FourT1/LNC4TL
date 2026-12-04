# Split Into Two Isolated Repositories and Databases

We split the monolithic LNC4TL codebase into two independent repositories—**Lưu Nhật Các** (`exp/personal-v2` here) and **Kim Mạch** (`d:\4Tech\KimMach`)—each backed by its own local SQLite schema and independent Supabase project. Keeping one codebase/database risked cross-app corruption during database failures and conflated two incompatible user mental models (quiet astrological reflection vs. fast personal finance and news).

## Considered Options

- **Monorepo (`apps/*`) with shared database**: Rejected because a local database or migration defect in one domain could impact the other, and Kim Mạch retains optional family ledger features that Lưu Nhật Các strictly forbids.
- **Two isolated repositories and databases**: Selected to guarantee zero blast radius across apps and allow independent Windows/Mobile release pacing.
