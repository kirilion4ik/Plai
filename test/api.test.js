import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { unstable_startWorker } from 'wrangler'

let worker
let today
const call = async (path, { method = 'GET', body, cookie, type = 'application/json', ip = '10.0.0.1' } = {}) => {
  const r = await worker.fetch(`http://localhost/api${path}`, {
    method,
    headers: { 'cf-connecting-ip': ip, ...(body && { 'content-type': type }), ...(cookie && { cookie }) },
    body: body && JSON.stringify(body)
  })
  return { status: r.status, data: await r.json(), cookie: r.headers.get('set-cookie')?.split(';')[0] }
}
const post = (path, body, more) => call(path, { method: 'POST', body, ...more })
const plus = (n) => new Date(Date.parse(today) + n * 864e5).toISOString().slice(0, 10)
const guest = { name: 'Тест', phone: '+380 44 000 00 01', agree: true, guests: 2 }
const taken = async (id) => (await call('/shop')).data.cabins.find((c) => c.id === id).taken

before(async () => {
  worker = await unstable_startWorker({
    config: 'wrangler.jsonc',
    bindings: { ADMIN_PASSWORD: { type: 'plain_text', value: 'test-password' } },
    dev: { persist: false, server: { port: 0 }, inspector: false, logLevel: 'error' }
  })
  today = (await call('/shop')).data.today
})
after(() => worker.dispose())

test('two guests racing for overlapping nights: one stay, one refusal', async () => {
  const a = { ...guest, cabin_id: 1, from: plus(10), to: plus(13), tub: true }
  const both = await Promise.all([post('/stays', a), post('/stays', { ...a, from: plus(12), to: plus(15), phone: '+380440000002' })])
  assert.deepEqual(both.map((r) => r.status).sort(), [201, 409])
  assert.equal(both.find((r) => r.status === 409).data.error, 'dates_taken')
  assert.equal((await taken(1)).length, 3)

  const { token } = both.find((r) => r.status === 201).data
  const stay = (await call(`/stays/${token}`)).data
  assert.equal(stay.price, 6800 * 3 + 1500)
  assert.equal(stay.phone, undefined)
  // the day of departure is free for the next guest
  assert.equal((await post('/stays', { ...a, from: stay.date_to, to: new Date(Date.parse(stay.date_to) + 864e5).toISOString().slice(0, 10), phone: '+380440000003' })).status, 201)

  assert.equal((await post(`/stays/${token}/cancel`, {})).status, 200)
  assert.equal((await taken(1)).length, 1)
  assert.equal((await post(`/stays/${token}/cancel`, {})).status, 409)
})

test('bad input is refused', async () => {
  const good = { ...guest, cabin_id: 2, from: plus(20), to: plus(22) }
  const bad = (extra) => post('/stays', { ...good, ...extra }, { ip: '10.0.0.3' })
  assert.deepEqual((await bad({ name: '', phone: 'abc', agree: false, from: 'x' })).data.fields, { name: 'required', phone: 'phone', agree: 'required', dates: 'dates' })
  for (const r of [{ to: plus(20) }, { from: plus(-1) }, { to: plus(40) }, { from: plus(179), to: plus(181) }]) assert.equal((await bad(r)).data.fields?.dates, 'dates')
  assert.equal((await bad({ guests: 3 })).data.fields.guests, 'guests')
  assert.equal((await bad({ cabin_id: 99 })).data.error, 'cabin_gone')
  assert.equal((await call('/stays', { method: 'POST', body: good, type: 'text/plain' })).status, 415)
})

test('admin needs the password, can close nights and change a price', async () => {
  assert.equal((await call('/admin/board')).status, 401)
  assert.equal((await call('/admin/board', { cookie: `plai_admin=${Date.now() + 1e6}.${'0'.repeat(64)}` })).status, 401)
  assert.equal((await post('/admin/login', { password: 'nope' })).status, 401)
  const { cookie } = await post('/admin/login', { password: 'test-password' })

  const off = { cabin_id: 3, from: plus(5), to: plus(8) }
  assert.equal((await post('/admin/off', off, { cookie })).status, 201)
  assert.equal((await post('/admin/off', off, { cookie })).status, 409)
  assert.equal((await post('/stays', { ...guest, ...off }, { ip: '10.0.0.4' })).status, 409)
  const row = (await call('/admin/board', { cookie })).data.stays.find((s) => s.kind === 'off')
  assert.equal((await call(`/admin/stays/${row.id}`, { method: 'PATCH', body: { status: 'cancelled' }, cookie })).status, 200)
  assert.deepEqual(await taken(3), [])

  assert.equal((await call('/admin/cabins/3', { method: 'PATCH', body: { price: 0, is_active: true }, cookie })).status, 422)
  assert.equal((await call('/admin/cabins/3', { method: 'PATCH', body: { price: 5500, is_active: true }, cookie })).status, 200)
  assert.equal((await call('/shop')).data.cabins[2].price, 5500)
})

test('one address cannot flood the calendar', async () => {
  let last
  for (let i = 0; i < 11; i++) last = await post('/stays', { ...guest, phone: `+38044111110${i}`, cabin_id: 2, from: plus(60), to: plus(61) }, { ip: '10.0.0.9' })
  assert.equal(last.status, 429)
})
