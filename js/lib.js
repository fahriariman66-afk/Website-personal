const EVENTS = ['SYSTEM_START', 'MODE_CHANGED', 'MOTION_DETECTED', 'ACCESS_DENIED']
const TS_COLUMNS = ['created_at', 'timestamp', 'inserted_at', 'time', 'date']
const S = { loading: true, rows: [], ts: null, error: null, at: null }
const db = CONFIG.SUPABASE_URL && CONFIG.SUPABASE_ANON_KEY ? window.supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY) : null

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
const fmt = (d) => (d ? d.toLocaleString('id-ID') : '—')
const isRfid = (r) => Boolean(r.uid)
const resultOf = (r) => (r.event_type === 'ACCESS_DENIED' ? 'Denied' : 'Granted')
const inRange = (r, from, to) => {
  if (!from && !to) return true
  if (!r._t) return false
  const t = r._t.getTime()
  return (!from || t >= new Date(from + 'T00:00:00').getTime()) && (!to || t <= new Date(to + 'T23:59:59').getTime())
}
function bucket(rows, unit = 'hour') {
  const m = new Map()
  for (const r of rows) {
    if (!r._t) continue
    const d = new Date(r._t); d.setMinutes(0, 0, 0); if (unit === 'day') d.setHours(0)
    const k = d.getTime()
    const b = m.get(k) ?? { k, motion: 0, denied: 0, rfid: 0,
      label: d.toLocaleString('id-ID', unit === 'day' ? { day: '2-digit', month: 'short' } : { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) }
    if (r.event_type === 'MOTION_DETECTED') b.motion++
    if (r.event_type === 'ACCESS_DENIED') b.denied++
    if (isRfid(r)) b.rfid++
    m.set(k, b)
  }
  return [...m.values()].sort((a, b) => a.k - b.k)
}
const modeOf = (rows) => rows.find((r) => r.system_state)?.system_state ?? null
const modeTone = (s) => (!s ? 'gray' : /^armed/i.test(s) ? 'green' : /disarm/i.test(s) ? 'gray' : 'yellow')
const fresh = (r, sec) => Boolean(r?._t) && Date.now() - r._t.getTime() < sec * 1000
function pirState(rows) {
  if (!rows.length) return { tone: 'gray', label: 'Belum ada data' }
  return fresh(rows.find((x) => x.event_type === 'MOTION_DETECTED'), 30) ? { tone: 'red', label: 'Motion Detected' } : { tone: 'green', label: 'No Motion' }
}
function rfidState(rows) {
  if (!rows.length) return { tone: 'gray', label: 'Belum ada data' }
  const r = rows.find(isRfid)
  return fresh(r, 15) ? { tone: r.event_type === 'ACCESS_DENIED' ? 'red' : 'green', label: 'Card Detected' } : { tone: 'yellow', label: 'Waiting for Card' }
}
// Hanya status yang benar-benar bisa diturunkan dari iot_logs. WiFi/Blynk/koneksi ESP32 tidak dikirim ke database.
function deviceInfo() {
  const { rows, error, at, ts, loading } = S
  const card = rows.find(isRfid), motion = rows.find((r) => r.event_type === 'MOTION_DETECTED'), boot = rows.find((r) => r.event_type === 'SYSTEM_START')
  const na = [['Catatan', 'Status ini tidak dikirim ke tabel ' + CONFIG.TABLE]]
  return [
    { key: 'esp32', name: 'ESP32', tone: 'gray', label: rows.length ? 'Status tidak dikirim' : 'Belum ada data',
      info: [['Aktivitas terakhir', fmt(rows[0]?._t)], ['Boot terakhir (SYSTEM_START)', fmt(boot?._t)], ['Total event', rows.length]] },
    { key: 'rfid', name: 'RFID RC522', ...rfidState(rows), info: [['UID terakhir', card?.uid ?? '—'], ['Waktu', fmt(card?._t)], ['Total aktivitas', rows.filter(isRfid).length]] },
    { key: 'pir', name: 'PIR Sensor', ...pirState(rows), info: [['Gerakan terakhir', fmt(motion?._t)], ['Total gerakan', rows.filter((r) => r.event_type === 'MOTION_DETECTED').length]] },
    { key: 'wifi', name: 'WiFi', tone: 'gray', label: 'Tidak tersedia', info: na },
    { key: 'blynk', name: 'Blynk', tone: 'gray', label: 'Tidak tersedia', info: na },
    { key: 'supabase', name: 'Supabase', tone: error ? 'red' : loading ? 'gray' : 'green', label: error ? 'Error' : loading ? 'Menghubungkan' : 'Connected',
      info: [['Tabel', CONFIG.TABLE], ['Kolom waktu', ts ?? 'Belum terdeteksi'], ['Baris dimuat', rows.length], ['Pembaruan terakhir', fmt(at)]] },
  ]
}
async function load() {
  if (!db) { S.loading = false; S.error = 'ENV'; return render() }
  const probe = await db.from(CONFIG.TABLE).select('*').limit(1) // cek struktur kolom dulu
  if (probe.error) { S.loading = false; S.error = probe.error.message; return render() }
  const sample = probe.data[0]
  const ts = sample ? TS_COLUMNS.find((c) => c in sample) ?? null : null
  const order = ts ?? (sample && 'id' in sample ? 'id' : null)
  let q = db.from(CONFIG.TABLE).select('*').limit(CONFIG.LIMIT)
  if (order) q = q.order(order, { ascending: false })
  const { data, error } = await q
  Object.assign(S, { loading: false, ts, error: error?.message ?? null, at: new Date(),
    rows: (data ?? []).map((r) => ({ ...r, _t: ts && r[ts] ? new Date(r[ts]) : null })) })
  render()
}
