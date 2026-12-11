const F = { access: { q: '', from: '', to: '', state: '', res: '', page: 1 }, motion: { from: '', to: '' }, history: { ev: '', page: 1 } }
const PAGES = {}
const grid = (cls, items) => `<div class="grid gap-4 ${cls}">${items.join('')}</div>`
const count = (t) => S.rows.filter((r) => r.event_type === t).length

PAGES.overview = () => {
  const { rows } = S, mode = modeOf(rows), motion = count('MOTION_DETECTED'), denied = count('ACCESS_DENIED')
  const day = rows.filter((r) => r._t && Date.now() - r._t.getTime() < 864e5)
  const conn = deviceInfo().filter((d) => ['esp32', 'wifi', 'blynk', 'supabase'].includes(d.key))
  return grid('sm:grid-cols-2 xl:grid-cols-4', [
      StatCard('shield-check', 'Security Status', mode ?? 'Belum ada data', modeTone(mode), 'Dari system_state terbaru'),
      StatCard('activity', 'Total Motion Detected', motion, motion ? 'red' : 'gray'),
      StatCard('shield-alert', 'Total Access Denied', denied, denied ? 'red' : 'gray'),
      StatCard('credit-card', 'Total RFID Activity', rows.filter(isRfid).length, 'gray', 'Log yang memiliki UID')])
    + grid('sm:grid-cols-2 xl:grid-cols-4', conn.map((d) => Card('', `<p class="text-sm text-slate-400">${d.name}</p><div class="mt-2">${Badge(d.tone, d.label)}</div>`)))
    + `<div class="grid gap-6 xl:grid-cols-3">${Card(day.length ? 'Aktivitas 24 jam terakhir' : 'Aktivitas per hari', ChartBox('c-overview', day.length ? bucket(day, 'hour') : bucket(rows, 'day')), { cls: 'xl:col-span-2' })}${Card('Recent Activity', RecentList(rows.slice(0, 8)))}</div>`
}

PAGES.live = () => {
  const { rows } = S, mode = modeOf(rows)
  const items = [['PIR Sensor', pirState(rows), 'Motion Detected jika ada gerakan dalam 30 detik terakhir'], ['RFID Reader', rfidState(rows), 'Card Detected jika ada kartu dalam 15 detik terakhir'],
    ['Security Mode', { tone: modeTone(mode), label: mode ?? 'Belum ada data' }, 'Dari system_state terbaru'],
    ['Device Connection', { tone: 'gray', label: 'Tidak diketahui' }, 'Belum ada heartbeat di database. Aktivitas terakhir: ' + fmt(rows[0]?._t)]]
  return grid('sm:grid-cols-2 xl:grid-cols-4', items.map(([n, s, note]) => Card('', `<p class="text-sm text-slate-400">${n}</p><div class="mt-3">${Badge(s.tone, s.label)}</div><p class="mt-3 text-xs text-slate-500">${esc(note)}</p>`)))
    + Card('Aktivitas terbaru', RecentList(rows.slice(0, 12)))
}

PAGES.access = () => {
  const f = F.access, PER = 10, all = S.rows.filter(isRfid)
  const rows = all.filter((r) => (!f.q || String(r.uid).toLowerCase().includes(f.q.toLowerCase())) && inRange(r, f.from, f.to) && (!f.state || r.system_state === f.state) && (!f.res || resultOf(r) === f.res))
  const th = (h) => `<th class="px-3 py-2 text-left text-xs font-medium text-slate-400">${h}</th>`
  const table = `<div class="overflow-x-auto"><table class="w-full text-sm"><thead class="border-b border-slate-800"><tr>${['Timestamp', 'Card UID', 'Event Type', 'Security Status', 'Access Result'].map(th).join('')}</tr></thead><tbody class="divide-y divide-slate-800">${rows.slice((f.page - 1) * PER, f.page * PER).map((r) => `<tr><td class="whitespace-nowrap px-3 py-3 text-slate-300">${fmt(r._t)}</td><td class="px-3 py-3 font-mono text-xs">${esc(r.uid)}</td><td class="px-3 py-3">${EventBadge(r.event_type)}</td><td class="px-3 py-3 text-slate-300">${esc(r.system_state ?? '—')}</td><td class="px-3 py-3">${resultOf(r) === 'Denied' ? Badge('red', 'Denied · tidak dikenali') : Badge('green', 'Granted · dikenali')}</td></tr>`).join('')}</tbody></table></div>${Pagination(rows.length, PER, f.page)}`
  return Card('', `<div class="mb-4 flex flex-wrap items-end gap-3">${Field('Cari UID', `<input id="q" data-f="q" class="${INPUT}" placeholder="mis. A1B2C3D4" value="${esc(f.q)}">`)}${DateRange(f)}${Select('Security Status', 'state', f.state, [...new Set(all.map((r) => r.system_state).filter(Boolean))])}${Select('Access Result', 'res', f.res, ['Granted', 'Denied'])}</div>`
    + (rows.length ? table : Empty(all.length ? 'Tidak ada hasil' : 'Belum ada aktivitas RFID', all.length ? 'Ubah pencarian atau filter.' : 'Log dengan UID akan muncul di sini.')))
}

PAGES.motion = () => {
  const f = F.motion, rows = S.rows.filter((r) => r.event_type === 'MOTION_DETECTED' && inRange(r, f.from, f.to))
  const short = f.from && f.to && new Date(f.to) - new Date(f.from) <= 2 * 864e5, pir = pirState(S.rows)
  return `<div class="flex flex-wrap items-end gap-3">${DateRange(f)}</div>`
    + grid('sm:grid-cols-2', [StatCard('activity', 'Total gerakan terdeteksi', rows.length, rows.length ? 'red' : 'gray', f.from || f.to ? 'Sesuai filter tanggal' : 'Semua data'),
      Card('', `<p class="text-sm text-slate-400">Status sensor PIR</p><div class="mt-3">${Badge(pir.tone, pir.label)}</div>`)])
    + `<div class="grid gap-6 xl:grid-cols-3">${Card('Grafik deteksi gerakan', ChartBox('c-motion', bucket(rows, short ? 'hour' : 'day'), ['motion']), { cls: 'xl:col-span-2' })}`
    + Card('Riwayat waktu deteksi', rows.length ? `<ul class="max-h-72 divide-y divide-slate-800 overflow-y-auto">${rows.map((r) => `<li class="py-2.5 text-sm text-slate-300">${fmt(r._t)}</li>`).join('')}</ul>` : Empty('Tidak ada gerakan', 'Belum ada MOTION_DETECTED pada rentang ini.')) + '</div>'
}

PAGES.history = () => {
  const f = F.history, PER = 15, rows = S.rows.filter((r) => !f.ev || r.event_type === f.ev)
  const chip = (on) => `rounded-full border px-3 py-1.5 text-xs ${on ? 'border-sky-500 bg-sky-500/10 text-sky-300' : 'border-slate-700 text-slate-400 hover:bg-slate-800'}`
  return Card('', `<div class="mb-6 flex flex-wrap gap-2">${['', ...EVENTS].map((e) => `<button class="${chip(f.ev === e)}" data-f="ev" data-v="${e}">${e || 'Semua'}</button>`).join('')}</div>`
    + Timeline(rows.slice((f.page - 1) * PER, f.page * PER)) + (rows.length ? Pagination(rows.length, PER, f.page) : ''))
}

PAGES.devices = () =>
  Notice('Hanya data dari database yang ditampilkan', 'Status WiFi, Blynk, dan koneksi ESP32 belum dikirim ke iot_logs, jadi tidak ditebak. Tambahkan event heartbeat dari Arduino jika ingin status Online/Offline.')
  + grid('md:grid-cols-2 xl:grid-cols-3', deviceInfo().map((d) => Card(d.name, `<dl class="space-y-2 text-sm">${d.info.map(([k, v]) => `<div class="flex justify-between gap-4"><dt class="text-slate-500">${k}</dt><dd class="text-right text-slate-300">${esc(v)}</dd></div>`).join('')}</dl>`, { action: Badge(d.tone, d.label) })))

PAGES.settings = () => {
  const host = CONFIG.SUPABASE_URL ? new URL(CONFIG.SUPABASE_URL).host : null
  const rows = [['Supabase host', host ?? 'Belum diatur'], ['Anon key', host ? '•••••••• (ada di js/config.js, tidak ditampilkan)' : 'Belum diatur'], ['Tabel', CONFIG.TABLE],
    ['Kolom waktu terdeteksi', S.ts ?? 'Belum terdeteksi'], ['Pembaruan otomatis', `Realtime + polling ${CONFIG.POLL_MS / 1000} detik`], ['Batas data dimuat', CONFIG.LIMIT + ' log terbaru']]
  return Card('Konfigurasi (hanya baca)', `<dl class="divide-y divide-slate-800 text-sm">${rows.map(([k, v]) => `<div class="flex flex-wrap justify-between gap-2 py-3"><dt class="text-slate-500">${k}</dt><dd class="text-slate-300">${esc(v)}</dd></div>`).join('')}</dl><p class="mt-4 text-xs text-slate-500">Ubah konfigurasi di js/config.js. Dashboard ini tidak mengontrol perangkat.</p>`,
    { action: `<button data-act="reload" class="flex items-center gap-2 rounded-lg border border-slate-700 px-3 py-1.5 text-sm hover:bg-slate-800">${Ico('refresh-cw', 'size-4')}Muat ulang</button>` })
}
