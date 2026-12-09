// ============================================================================
// supabase_client.ts — Entry tương thích ngược: re-export toàn bộ client Supabase
// đã tách vào `core/supabase/` (config, session, gotrue, rest, functions…).
// Code mới có thể import trực tiếp từ './supabase'.
// ============================================================================

export * from './supabase/index';
