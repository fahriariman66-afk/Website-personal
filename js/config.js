// Konfigurasi Supabase. Pakai ANON key saja (jangan service_role). Kunci ini terlihat di browser,
// jadi keamanan data diatur lewat Row Level Security di Supabase (lihat README).
const CONFIG = {
  SUPABASE_URL: 'https://dhkifgdoisbjkhlxcuip.supabase.co',        // contoh: https://xxxx.supabase.co
  SUPABASE_ANON_KEY: 'sb_publishable_TCl1cceq-vOXGxCCJbzAng_fQimJWWN',
  TABLE: 'iot_logs',
  POLL_MS: 15000,
  LIMIT: 2000,
}
