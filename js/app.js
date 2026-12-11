const NAV = [['overview', 'Overview', 'layout-dashboard'], ['live', 'Live Monitoring', 'radio'], ['access', 'Access Logs', 'credit-card'],
  ['motion', 'Motion Detection', 'activity'], ['history', 'Security History', 'history'], ['devices', 'Device Status', 'cpu'], ['settings', 'Settings', 'settings']]
const $ = (s) => document.querySelector(s)
let cur = 'overview', charts = []

function drawChart({ id, data, series }) {
  const axis = { ticks: { color: '#64748b', precision: 0 }, grid: { color: '#1e293b' } }
  charts.push(new Chart(document.getElementById(id), {
    type: 'line',
    data: { labels: data.map((d) => d.label), datasets: series.map((k) => ({ label: SERIES[k][0], data: data.map((d) => d[k]), borderColor: SERIES[k][1], backgroundColor: SERIES[k][1] + '26', fill: true, tension: 0.35 })) },
    options: { maintainAspectRatio: false, plugins: { legend: { labels: { color: '#cbd5e1' } } }, scales: { x: { ...axis, ticks: { color: '#64748b' } }, y: { ...axis, beginAtZero: true } } },
  }))
}
function render() {
  const h = location.hash.replace('#/', ''); cur = PAGES[h] ? h : 'overview'
  const a = document.activeElement, keep = a && a.id ? { id: a.id, pos: a.selectionStart } : null // jaga fokus saat mengetik
  charts.forEach((c) => c.destroy()); charts = []; pending.length = 0
  $('#nav').innerHTML = NAV.map(([id, label, icon]) => `<a href="#/${id}" ${cur === id ? 'aria-current="page"' : ''} class="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm ${cur === id ? 'bg-slate-800 text-white' : 'text-slate-400 hover:bg-slate-900 hover:text-slate-200'}">${Ico(icon, 'size-4')}${label}</a>`).join('')
  $('#title').textContent = NAV.find((n) => n[0] === cur)[1]
  $('#updated').textContent = 'Diperbarui: ' + fmt(S.at)
  const notice = S.error === 'ENV' ? Notice('Supabase belum dikonfigurasi', 'Isi <code>SUPABASE_URL</code> dan <code>SUPABASE_ANON_KEY</code> di <code>js/config.js</code>, lalu muat ulang halaman.')
    : S.error ? Notice('Gagal membaca tabel ' + esc(CONFIG.TABLE), esc(S.error) + '. Pastikan tabel ada dan policy SELECT untuk role anon sudah dibuat (lihat README).') : ''
  $('#view').innerHTML = notice + (S.loading ? '<p class="text-slate-500">Memuat data…</p>' : PAGES[cur]())
  pending.forEach(drawChart)
  lucide.createIcons()
  if (keep) { const el = document.getElementById(keep.id); if (el) { el.focus(); try { el.setSelectionRange(keep.pos, keep.pos) } catch {} } }
}
function setF(k, v) { const f = F[cur]; f[k] = k === 'page' ? +v : v; if (k !== 'page' && 'page' in f) f.page = 1; render() }
const menu = (open) => { $('#sidebar').classList.toggle('-translate-x-full', !open); $('#overlay').classList.toggle('hidden', !open) }

document.addEventListener('input', (e) => { if (e.target.dataset?.f && e.target.tagName !== 'BUTTON') setF(e.target.dataset.f, e.target.value) })
document.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-f]'); if (b) return setF(b.dataset.f, b.dataset.v)
  if (e.target.closest('[data-act="reload"]')) load()
  if (e.target.closest('#nav a')) menu(false)
})
$('#openMenu').onclick = () => menu(true)
$('#closeMenu').onclick = $('#overlay').onclick = () => menu(false)
addEventListener('hashchange', render)

render(); load()
setInterval(load, CONFIG.POLL_MS)
if (db) db.channel('iot_logs_live').on('postgres_changes', { event: '*', schema: 'public', table: CONFIG.TABLE }, load).subscribe()
