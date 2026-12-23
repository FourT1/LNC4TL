import React, { useState, useEffect } from 'react';
import { Check, Copy, Sparkles } from 'lucide-react';
import { getSupabaseConfig, saveSupabaseConfig, SUPABASE_SCHEMA_SQL } from '../../core/auth';

interface SupabaseConfigPanelProps {
  /** Mô tả ngắn ở đầu form (hiện ở màn Đăng nhập) */
  showGuideBanner?: boolean;
  onSaved?: (enabled: boolean) => void;
}

/**
 * Form cấu hình Supabase Auth & PostgreSQL dùng chung giữa LoginScreen và AccountSwitchModal.
 */
const SupabaseConfigPanel: React.FC<SupabaseConfigPanelProps> = ({
  showGuideBanner = false,
  onSaved,
}) => {
  const [sbUrl, setSbUrl] = useState('');
  const [sbKey, setSbKey] = useState('');
  const [sbEnabled, setSbEnabled] = useState(true);
  const [copiedSql, setCopiedSql] = useState(false);

  useEffect(() => {
    const sb = getSupabaseConfig();
    setSbUrl(sb.url);
    setSbKey(sb.anonKey);
    setSbEnabled(sb.enabled);
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const saved = saveSupabaseConfig({
      url: sbUrl,
      anonKey: sbKey,
      enabled: sbEnabled,
    });
    onSaved?.(saved.enabled);
  };

  const copySql = async () => {
    try {
      await navigator.clipboard.writeText(SUPABASE_SCHEMA_SQL);
      setCopiedSql(true);
      setTimeout(() => setCopiedSql(false), 2500);
    } catch {
      // ignore
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      {showGuideBanner && (
        <div className="p-3 rounded-xl bg-emerald-600/10 border border-emerald-600/30 text-xs text-emerald-700 space-y-1">
          <p className="font-bold flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            Phương án A: Đồng bộ Tài khoản &amp; Gia đình qua Supabase PostgreSQL
          </p>
          <p className="text-ink-soft">
            Khi điền Project URL &amp; Anon Key của Supabase, tài khoản và danh sách thành viên
            gia đình sẽ tự động đồng bộ giữa PC, Android (ColorOS 17) và iPhone (iOS). Khi chưa
            điền hoặc mất mạng, ứng dụng vẫn chạy hoàn toàn bình thường trên SQLite cục bộ.
          </p>
        </div>
      )}

      <div>
        <label className="block text-xs text-ink-soft mb-1">Supabase Project URL</label>
        <input
          type="url"
          value={sbUrl}
          onChange={(e) => setSbUrl(e.target.value)}
          placeholder="https://xxxx.supabase.co"
          className="input-field text-xs font-mono"
        />
      </div>

      <div>
        <label className="block text-xs text-ink-soft mb-1">Supabase Anon Key</label>
        <input
          type="password"
          value={sbKey}
          onChange={(e) => setSbKey(e.target.value)}
          placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
          className="input-field text-xs font-mono"
        />
      </div>

      <div className="flex items-center justify-between">
        <label className="inline-flex items-center gap-2 text-xs text-ink-soft cursor-pointer">
          <input
            type="checkbox"
            checked={sbEnabled}
            onChange={(e) => setSbEnabled(e.target.checked)}
            className="rounded border-line-strong bg-paper-sunk text-emerald-700"
          />
          <span>Bật đồng bộ Supabase Cloud</span>
        </label>
        <button
          type="button"
          onClick={() => void copySql()}
          className="px-2.5 py-1 rounded-lg bg-paper-sunk hover:bg-line border border-line text-xs text-accent-fg flex items-center gap-1.5"
        >
          {copiedSql ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copiedSql ? 'Đã copy SQL' : 'Copy SQL Schema'}</span>
        </button>
      </div>

      <button
        type="submit"
        className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 max-md:bg-accent max-md:hover:bg-accent-hover text-accent-on font-bold text-xs transition-all"
      >
        Lưu Cấu Hình Supabase
      </button>
    </form>
  );
};

export default SupabaseConfigPanel;
