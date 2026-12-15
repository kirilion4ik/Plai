<script setup>
import { onMounted, reactive, ref } from 'vue'
import { addDays, api, day, errorText, loadShop, money, nightsOf, nightsText, t, tr } from '../app.js'

const signed = ref(null)
const password = ref('')
const error = ref('')
const offError = ref('')
const saved = ref(0)
const board = reactive({ today: '', last: '', stays: [], cabins: [] })
const off = reactive({ cabin_id: 1, from: '', to: '', comment: '' })

// Any 401 sends the staff back to the password.
async function run(work, into = error) {
  into.value = ''
  try {
    await work()
    return true
  } catch (e) {
    if (e.status === 401 && e.message !== 'wrong_password') signed.value = false
    else into.value = errorText(e)
  }
}
const load = () => run(async () => {
  const data = await api('/admin/board')
  Object.assign(board, data, { cabins: data.cabins.map((c) => ({ ...c, is_active: !!c.is_active })) })
  off.from ||= data.today
  off.to ||= addDays(data.today, 1)
  signed.value = true
})
const login = () => run(async () => {
  await api('/admin/login', { method: 'POST', body: { password: password.value } })
  password.value = ''
  await load()
})
const logout = () => run(async () => {
  await api('/admin/logout', { method: 'POST', body: {} })
  signed.value = false
})
async function setStatus(s, status) {
  await run(() => api(`/admin/stays/${s.id}`, { method: 'PATCH', body: { status } }))
  const message = error.value
  board.stays = [] // a refused change must put the select back
  await load()
  error.value ||= message
  loadShop()
}
async function close() {
  if (!(await run(() => api('/admin/off', { method: 'POST', body: off }), offError))) return
  off.comment = ''
  load()
  loadShop()
}
const save = (c) => run(async () => {
  saved.value = 0
  await api(`/admin/cabins/${c.id}`, { method: 'PATCH', body: { price: Number(c.price), is_active: c.is_active } })
  saved.value = c.id
  loadShop()
})
onMounted(async () => {
  await load()
  signed.value ??= false
})
</script>

<template>
  <section class="page admin">
    <form v-if="signed === false" class="login" @submit.prevent="login">
      <h1>{{ t('admin.title') }}</h1>
      <label class="field"><span>{{ t('admin.password') }}</span><input v-model="password" class="input" type="password" autocomplete="current-password" required /></label>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <button class="btn" type="submit">{{ t('admin.login') }}</button>
    </form>

    <template v-else-if="signed">
      <div class="head"><h1>{{ t('admin.stays') }}</h1><button class="btn btn--quiet" type="button" @click="logout">{{ t('admin.logout') }}</button></div>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <p v-if="!board.stays.length">{{ t('admin.empty') }}</p>
      <ul class="rows">
        <li v-for="s in board.stays" :key="s.id" :class="s.kind === 'off' ? 'closed' : s.status">
          <div class="num"><strong>{{ day(s.date_from) }} – {{ day(s.date_to) }}</strong><span>{{ nightsText(nightsOf(s.date_from, s.date_to)) }}</span></div>
          <div><strong>{{ tr(s, 'cabin') }}</strong><span v-if="s.kind === 'stay'" class="num">{{ t('booking.who') }}: {{ s.guests }}{{ s.tub ? `, ${t('admin.tub')}` : '' }}, {{ money(s.price) }}</span><span v-else>{{ t('admin.off') }}{{ s.comment ? `: ${s.comment}` : '' }}</span></div>
          <div v-if="s.kind === 'stay'"><strong>{{ s.name }}</strong><a class="num" :href="`tel:${s.phone}`">{{ s.phone }}</a><span v-if="s.comment">{{ s.comment }}</span></div>
          <button v-if="s.kind === 'off'" class="btn btn--quiet" type="button" @click="setStatus(s, 'cancelled')">{{ t('admin.open') }}</button>
          <label v-else><span class="hidden">{{ t('admin.status') }}</span><select class="input" :value="s.status" @change="(e) => setStatus(s, e.target.value)"><option v-for="k in ['booked', 'done', 'no_show', 'cancelled']" :key="k" :value="k">{{ t(`admin.statuses.${k}`) }}</option></select></label>
        </li>
      </ul>

      <h2>{{ t('admin.close') }}</h2>
      <form class="line" @submit.prevent="close">
        <label class="field"><span>{{ t('booking.where') }}</span><select v-model="off.cabin_id" class="input"><option v-for="c in board.cabins" :key="c.id" :value="c.id">{{ tr(c, 'name') }}</option></select></label>
        <label class="field"><span>{{ t('calendar.from') }}</span><input v-model="off.from" class="input" type="date" :min="board.today" :max="board.last" required /></label>
        <label class="field"><span>{{ t('calendar.to') }}</span><input v-model="off.to" class="input" type="date" :min="board.today" :max="board.last" required /></label>
        <label class="field"><span>{{ t('admin.reason') }}</span><input v-model="off.comment" class="input" maxlength="200" /></label>
        <button class="btn" type="submit">{{ t('admin.close') }}</button>
        <p v-if="offError" class="error" role="alert">{{ offError }}</p>
      </form>

      <h2>{{ t('admin.prices') }}</h2>
      <form v-for="c in board.cabins" :key="c.id" class="line" @submit.prevent="save(c)">
        <strong>{{ tr(c, 'name') }}</strong>
        <label class="field"><span>{{ t('admin.price') }}</span><input v-model="c.price" class="input num" type="number" min="1" max="1000000" step="1" required /></label>
        <label class="check"><input v-model="c.is_active" type="checkbox" />{{ t('admin.active') }}</label>
        <button class="btn" type="submit">{{ t(saved === c.id ? 'admin.saved' : 'admin.save') }}</button>
      </form>
    </template>
  </section>
</template>

<style scoped>
.login { display: grid; gap: 1.2rem; max-width: 420px; }
.head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 1rem; margin-bottom: 1.5rem; }
h1 { font-size: clamp(2.3rem, 4vw, 3.4rem); }
h2 { margin: 4rem 0 1.2rem; font-size: 2rem; }
.rows li { display: grid; grid-template-columns: 1.3fr 1.4fr 1.4fr 200px; gap: 0.5rem 1.5rem; align-items: center; padding: 1rem 0; border-top: 1px solid var(--line); }
.rows li > div { display: grid; overflow-wrap: anywhere; }
.rows .closed > div:nth-child(2) { grid-column: 2 / 4; }
.rows .cancelled > div { color: var(--moss); text-decoration: line-through; }
.line { display: flex; flex-wrap: wrap; align-items: end; gap: 1rem; padding: 1rem 0; border-top: 1px solid var(--line); }
.line .field { flex: 1 1 170px; }
.line strong { flex: 0 0 120px; align-self: center; font-size: 1.4rem; }
.line .check { align-self: center; }
.line .error { width: 100%; }
@media (max-width: 860px) {
  .rows li { grid-template-columns: 1fr; }
  .rows .closed > div:nth-child(2) { grid-column: auto; }
}
</style>
