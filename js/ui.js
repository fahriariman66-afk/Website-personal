const TONES = {
  green: 'bg-emerald-500/15 text-emerald-400 ring-emerald-500/30', red: 'bg-rose-500/15 text-rose-400 ring-rose-500/30',
  yellow: 'bg-amber-500/15 text-amber-400 ring-amber-500/30', gray: 'bg-slate-500/15 text-slate-400 ring-slate-500/30' }
const EV_TONE = { SYSTEM_START: 'gray', MODE_CHANGED: 'yellow', MOTION_DETECTED: 'red', ACCESS_DENIED: 'red' }
const INPUT = 'rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none focus:border-sky-500'
const Ico = (n, c = 'size-5') => `<i data-lucide="${n}" class="${c}"></i>`
const Badge = (tone, text) => `<span class="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ring-1 ${TONES[tone]}"><i class="size-1.5 rounded-full bg-current"></i>${esc(text)}</span>`
const EventBadge = (t) => Badge(EV_TONE[t] ?? 'gray', t ?? 'UNKNOWN')
const Card = (title, body, { action = '', cls = '' } = {}) => `<section class="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 ${cls}">${title || action ? `<div class="mb-4 flex items-center justify-between gap-3"><h2 class="text-sm font-semibold text-slate-200">${title}</h2>${action}</div>` : ''}${body}</section>`
const StatCard = (icon, label, value, tone = 'gray', hint = '') => Card('', `<div class="flex items-start justify-between gap-3"><div><p class="text-sm text-slate-400">${label}</p><p class="mt-2 text-2xl font-semibold tracking-tight">${esc(value)}</p>${hint ? `<p class="mt-1 text-xs text-slate-500">${hint}</p>` : ''}</div><span class="rounded-xl p-2.5 ring-1 ${TONES[tone]}">${Ico(icon)}</span></div>`)
const Empty = (title = 'Belum ada data', text = 'Data akan muncul setelah perangkat mengirim log ke tabel iot_logs.') => `<div class="flex flex-col items-center gap-2 py-12 text-center">${Ico('inbox', 'size-8 text-slate-600')}<p class="font-medium text-slate-300">${title}</p><p class="max-w-sm text-sm text-slate-500">${text}</p></div>`
const Notice = (title, html) => `<div class="flex gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200">${Ico('alert-triangle', 'mt-0.5 size-4 shrink-0')}<div><p class="font-medium">${title}</p><div class="mt-1 text-amber-200/80">${html}</div></div></div>`
const Field = (label, inner) => `<label class="flex flex-col gap-1 text-xs text-slate-400">${label}${inner}</label>`
const DateRange = (f) => Field('Dari tanggal', `<input id="from" type="date" data-f="from" class="${INPUT}" value="${esc(f.from)}">`) + Field('Sampai tanggal', `<input id="to" type="date" data-f="to" class="${INPUT}" value="${esc(f.to)}">`)
const Select = (label, key, value, options) => Field(label, `<select id="${key}" data-f="${key}" class="${INPUT}"><option value="">Semua</option>${options.map((o) => `<option ${o === value ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`)
function Pagination(total, per, page) {
  const pages = Math.max(1, Math.ceil(total / per)), b = 'rounded-lg border border-slate-700 p-2 hover:bg-slate-800 disabled:opacity-40'
  return `<div class="mt-4 flex items-center justify-between text-sm text-slate-400"><span>${total} data · halaman ${page} dari ${pages}</span><div class="flex gap-2">
    <button aria-label="Sebelumnya" class="${b}" data-f="page" data-v="${page - 1}" ${page <= 1 ? 'disabled' : ''}>${Ico('chevron-left', 'size-4')}</button>
    <button aria-label="Berikutnya" class="${b}" data-f="page" data-v="${page + 1}" ${page >= pages ? 'disabled' : ''}>${Ico('chevron-right', 'size-4')}</button></div></div>`
}
const RecentList = (rows) => !rows.length ? Empty() : `<ul class="divide-y divide-slate-800">${rows.map((r) => `<li class="flex flex-wrap items-center justify-between gap-2 py-3"><div class="flex items-center gap-3">${EventBadge(r.event_type)}${r.uid ? `<code class="text-xs text-slate-400">${esc(r.uid)}</code>` : ''}</div><time class="text-xs text-slate-500">${fmt(r._t)}</time></li>`).join('')}</ul>`
const Timeline = (rows) => !rows.length ? Empty() : `<ol class="relative ml-2 space-y-5 border-l border-slate-800 pl-6">${rows.map((r) => `<li class="relative"><span class="absolute -left-[31px] top-1.5 size-2.5 rounded-full bg-slate-600 ring-4 ring-slate-950"></span><div class="flex flex-wrap items-center gap-2">${EventBadge(r.event_type)}<time class="text-xs text-slate-500">${fmt(r._t)}</time></div><p class="mt-1 text-sm text-slate-400">${esc([r.uid && 'UID ' + r.uid, r.system_state && 'Mode ' + r.system_state].filter(Boolean).join(' · ') || 'Tanpa detail')}</p></li>`).join('')}</ol>`
// Grafik (Chart.js): kanvas dibuat di sini, digambar oleh app.js setelah HTML masuk ke halaman.
const pending = []
const SERIES = { motion: ['Motion', '#fbbf24'], denied: ['Access Denied', '#fb7185'], rfid: ['RFID Activity', '#38bdf8'] }
function ChartBox(id, data, series = Object.keys(SERIES)) {
  if (!data.length) return Empty('Belum ada data grafik', 'Grafik dibuat dari log yang memiliki kolom waktu.')
  pending.push({ id, data, series })
  return `<div class="relative h-72"><canvas id="${id}"></canvas></div>`
}
