import schema from './schema.sql'

const DAYS_AHEAD = 180
const MAX_NIGHTS = 14
const TUB_PRICE = 1500
const STATUSES = ['booked', 'done', 'no_show', 'cancelled']

class HttpError extends Error {
  constructor(status, code, fields) {
    super(code)
    this.status = status
    this.body = { error: code, ...(fields && { fields }) }
  }
}
const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...headers } })

const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Kyiv' }).format(new Date())
const addDays = (date, n) => new Date(Date.parse(`${date}T00:00Z`) + n * 864e5).toISOString().slice(0, 10)
const isDate = (s) => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && !Number.isNaN(Date.parse(s)) && addDays(s, 0) === s
const nightsOf = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / 864e5)

// ---------- input

async function body(request) {
  // A cross-site form cannot send this type, so it doubles as the CSRF check.
  if (!request.headers.get('content-type')?.startsWith('application/json')) throw new HttpError(415, 'json_only')
  try {
    const data = await request.json()
    if (data && typeof data === 'object') return data
  } catch {}
  throw new HttpError(400, 'bad_request')
}
const text = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '')

async function limit(db, key, max, seconds) {
  const now = Math.floor(Date.now() / 1000)
  const [, count] = await db.batch([
    db.prepare('DELETE FROM attempts WHERE at < ?').bind(now - 3600),
    db.prepare('SELECT count(*) AS n FROM attempts WHERE key = ? AND at > ?').bind(key, now - seconds)
  ])
  if (count.results[0].n >= max) throw new HttpError(429, 'too_many')
  await db.prepare('INSERT INTO attempts (key, at) VALUES (?, ?)').bind(key, now).run()
}
const ip = (request) => request.headers.get('cf-connecting-ip') || 'local'

// ---------- admin session: a signed expiry, so there is nothing to store

const enc = new TextEncoder()
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
async function sign(value, secret) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  return hex(await crypto.subtle.sign('HMAC', key, enc.encode(value)))
}
function same(a, b) {
  if (a.length !== b.length) return false
  let d = 0
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return d === 0
}
async function requireAdmin(request, env) {
  if (!env.ADMIN_PASSWORD) throw new HttpError(503, 'admin_not_configured')
  const [exp, mac] = (request.headers.get('cookie')?.match(/(?:^|;\s*)plai_admin=([^;]+)/)?.[1] || '').split('.')
  if (!mac || !(Number(exp) > Date.now()) || !same(mac, await sign(exp, env.ADMIN_PASSWORD))) throw new HttpError(401, 'unauthorized')
}
const cookie = (request, value, age) =>
  `plai_admin=${value}; Path=/api/admin; HttpOnly; SameSite=Strict; Max-Age=${age}${new URL(request.url).protocol === 'https:' ? '; Secure' : ''}`

// ---------- stays

const STAY = `SELECT s.id, s.token, s.kind, s.date_from, s.date_to, s.guests, s.tub, s.price, s.name, s.phone, s.comment, s.status,
  s.cabin_id, c.slug AS cabin, c.name_uk AS cabin_uk, c.name_en AS cabin_en FROM stays s JOIN cabins c ON c.id = s.cabin_id`

const take = (db, token, cabin, from, to) =>
  Array.from({ length: nightsOf(from, to) }, (_, i) => db.prepare('INSERT INTO nights (cabin_id, date, token) VALUES (?, ?, ?)').bind(cabin, addDays(from, i), token))

// The batch is one transaction: if any night is taken the stay is not written either.
async function reserve(db, statements) {
  try {
    await db.batch(statements)
  } catch (e) {
    if (/UNIQUE constraint failed: nights/.test(e.message)) throw new HttpError(409, 'dates_taken')
    throw e
  }
}
const newToken = () => crypto.randomUUID().replaceAll('-', '')
const goodRange = (from, to, max) => isDate(from) && isDate(to) && from >= today() && to > from && nightsOf(from, to) <= max && to <= addDays(today(), DAYS_AHEAD)

async function createStay(request, env) {
  const db = env.DB
  const b = await body(request)
  const fields = {}
  const name = text(b.name, 80)
  const phone = text(b.phone, 32).replace(/[\s()-]/g, '')
  if (name.length < 2) fields.name = 'required'
  if (!/^\+?\d{9,15}$/.test(phone)) fields.phone = 'phone'
  if (!b.agree) fields.agree = 'required'
  if (!goodRange(b.from, b.to, MAX_NIGHTS)) fields.dates = 'dates'
  if (Object.keys(fields).length) throw new HttpError(422, 'invalid', fields)
  const cabin = await db.prepare('SELECT * FROM cabins WHERE id = ? AND is_active').bind(Number(b.cabin_id) || 0).first()
  if (!cabin) throw new HttpError(422, 'cabin_gone')
  const guests = Number(b.guests)
  if (!Number.isInteger(guests) || guests < 1 || guests > cabin.guests) throw new HttpError(422, 'invalid', { guests: 'guests' })

  await limit(db, `book:${ip(request)}`, 10, 3600)
  const held = await db.prepare(`SELECT count(*) AS n FROM stays WHERE phone = ? AND status = 'booked' AND date_to >= ?`).bind(phone, today()).first()
  if (held.n >= 3) throw new HttpError(409, 'too_many_stays')

  const token = newToken()
  const price = cabin.price * nightsOf(b.from, b.to) + (b.tub ? TUB_PRICE : 0)
  await reserve(db, [
    db.prepare('INSERT INTO stays (token, cabin_id, date_from, date_to, guests, tub, price, name, phone, comment) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(token, cabin.id, b.from, b.to, guests, b.tub ? 1 : 0, price, name, phone, text(b.comment, 500)),
    ...take(db, token, cabin.id, b.from, b.to)
  ])
  return json({ token }, 201)
}

async function stayByToken(db, token) {
  const row = await db.prepare(`${STAY} WHERE s.token = ? AND s.kind = 'stay'`).bind(token).first()
  if (!row) throw new HttpError(404, 'not_found')
  return row
}
const setStatus = (db, token, status) => db.batch([
  db.prepare('UPDATE stays SET status = ? WHERE token = ?').bind(status, token),
  ...(status === 'cancelled' ? [db.prepare('DELETE FROM nights WHERE token = ?').bind(token)] : [])
])

// ---------- routes

async function route(request, env, method, path, url) {
  const db = env.DB
  let m
  if (method === 'GET' && path === '/shop') {
    const now = today()
    const [cabins, nights] = await db.batch([
      db.prepare('SELECT * FROM cabins WHERE is_active ORDER BY id'),
      db.prepare('SELECT cabin_id, date FROM nights WHERE date >= ? ORDER BY date').bind(now)
    ])
    return json({
      today: now, last: addDays(now, DAYS_AHEAD), maxNights: MAX_NIGHTS, tub: TUB_PRICE,
      cabins: cabins.results.map(({ is_active, ...c }) => ({ ...c, taken: nights.results.filter((n) => n.cabin_id === c.id).map((n) => n.date) }))
    })
  }
  if (method === 'POST' && path === '/stays') return createStay(request, env)
  if (method === 'GET' && (m = path.match(/^\/stays\/([0-9a-f]{32})$/))) {
    const { id, phone, ...stay } = await stayByToken(db, m[1])
    return json({ ...stay, can_cancel: stay.status === 'booked' && stay.date_from > today() })
  }
  if (method === 'POST' && (m = path.match(/^\/stays\/([0-9a-f]{32})\/cancel$/))) {
    await body(request)
    const s = await stayByToken(db, m[1])
    if (s.status !== 'booked' || s.date_from <= today()) throw new HttpError(409, 'too_late')
    await setStatus(db, m[1], 'cancelled')
    return json({ ok: true })
  }

  if (path === '/admin/login' && method === 'POST') {
    if (!env.ADMIN_PASSWORD) throw new HttpError(503, 'admin_not_configured')
    const { password } = await body(request)
    await limit(db, `login:${ip(request)}`, 8, 900)
    if (typeof password !== 'string' || !same(await sign(password, 'compare'), await sign(env.ADMIN_PASSWORD, 'compare'))) throw new HttpError(401, 'wrong_password')
    const exp = String(Date.now() + 12 * 3600e3)
    return json({ ok: true }, 200, { 'set-cookie': cookie(request, `${exp}.${await sign(exp, env.ADMIN_PASSWORD)}`, 12 * 3600) })
  }
  if (path.startsWith('/admin/')) {
    await requireAdmin(request, env)
    if (path === '/admin/logout' && method === 'POST') return json({ ok: true }, 200, { 'set-cookie': cookie(request, '', 0) })
    if (path === '/admin/board' && method === 'GET') {
      const [stays, cabins] = await db.batch([
        db.prepare(`${STAY} WHERE s.date_to >= ? AND NOT (s.kind = 'off' AND s.status = 'cancelled') ORDER BY s.date_from, s.id`).bind(today()),
        db.prepare('SELECT * FROM cabins ORDER BY id')
      ])
      return json({ today: today(), last: addDays(today(), DAYS_AHEAD), stays: stays.results, cabins: cabins.results })
    }
    if (method === 'PATCH' && (m = path.match(/^\/admin\/stays\/(\d+)$/))) {
      const { status } = await body(request)
      const row = await db.prepare('SELECT * FROM stays WHERE id = ?').bind(Number(m[1])).first()
      if (!row) throw new HttpError(404, 'not_found')
      if (!STATUSES.includes(status)) throw new HttpError(422, 'invalid')
      // Bringing a cancelled stay back has to win its nights again.
      if (row.status === 'cancelled' && status !== 'cancelled') {
        await reserve(db, [db.prepare('UPDATE stays SET status = ? WHERE id = ?').bind(status, row.id), ...take(db, row.token, row.cabin_id, row.date_from, row.date_to)])
      } else await setStatus(db, row.token, status)
      return json({ ok: true })
    }
    if (path === '/admin/off' && method === 'POST') {
      const b = await body(request)
      const cabin = Number(b.cabin_id) || 0
      if (!goodRange(b.from, b.to, 60) || !(await db.prepare('SELECT 1 FROM cabins WHERE id = ?').bind(cabin).first())) throw new HttpError(422, 'bad_range')
      const token = newToken()
      await reserve(db, [
        db.prepare(`INSERT INTO stays (token, kind, cabin_id, date_from, date_to, comment) VALUES (?, 'off', ?, ?, ?, ?)`).bind(token, cabin, b.from, b.to, text(b.comment, 200)),
        ...take(db, token, cabin, b.from, b.to)
      ])
      return json({ ok: true }, 201)
    }
    if (method === 'PATCH' && (m = path.match(/^\/admin\/cabins\/(\d+)$/))) {
      const b = await body(request)
      const price = Number(b.price)
      if (!Number.isInteger(price) || price < 1 || price > 1000000) throw new HttpError(422, 'invalid')
      const r = await db.prepare('UPDATE cabins SET price = ?, is_active = ? WHERE id = ?').bind(price, b.is_active ? 1 : 0, Number(m[1])).run()
      if (!r.meta.changes) throw new HttpError(404, 'not_found')
      return json({ ok: true })
    }
  }
  throw new HttpError(404, 'not_found')
}

// shortcut: the schema is created on the first request, switch to `wrangler d1 migrations` once it has to change on live data
let ready
const prepare = (db) => (ready ||= db.batch(schema.replace(/--.*$/gm, '').split(/;\s*$/m).map((s) => s.trim()).filter(Boolean).map((s) => db.prepare(s)))
  .catch((e) => { ready = null; throw e }))

// Pages are saved HTML files. `/` picks the language, private addresses get an empty page that the app fills in, an unknown address is a real 404.
function page(request, env, url) {
  if (url.pathname === '/') {
    const lang = request.headers.get('cookie')?.match(/\blang=(uk|en)\b/)?.[1] || (/^(uk|ru)/i.test(request.headers.get('accept-language') || 'uk') ? 'uk' : 'en')
    return new Response(null, { status: 302, headers: { location: `/${lang}${url.search}`, vary: 'accept-language, cookie' } })
  }
  const own = url.pathname.match(/^\/(uk|en)\/(?:admin|stay\/[^/]+)\/?$/)
  return env.ASSETS.fetch(own ? new Request(new URL(`/${own[1]}/shell`, url), request) : request)
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    if (!url.pathname.startsWith('/api/')) return page(request, env, url)
    try {
      await prepare(env.DB)
      return await route(request, env, request.method, url.pathname.slice(4), url)
    } catch (e) {
      if (e instanceof HttpError) return json(e.body, e.status)
      console.error(e)
      return json({ error: 'server_error' }, 500)
    }
  }
}
