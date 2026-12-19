<script setup>
import { computed, nextTick, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { addDays, api, day, errorText, loadShop, locale, money, nightsOf, nightsText, shop, t, tr } from '../app.js'
import DateRange from '../components/DateRange.vue'
import DemoNote from '../components/DemoNote.vue'
import Photo from '../components/Photo.vue'

const route = useRoute()
const router = useRouter()
const isDate = (s) => /^\d{4}-\d\d-\d\d$/.test(s) && !Number.isNaN(Date.parse(s)) && addDays(s, 0) === s
const q = route.query
const ranged = isDate(q.from) && isDate(q.to)
const form = reactive({ cabin_id: null, from: ranged ? q.from : '', to: ranged ? q.to : '', guests: Number(q.guests) > 0 ? Math.floor(Number(q.guests)) : 2, tub: q.tub === '1', name: '', phone: '', comment: '', agree: false })
const fields = ref({})
const error = ref('')
const busy = ref(false)
const el = ref(null)

const cabin = computed(() => shop.cabins.find((c) => c.id === form.cabin_id))
const nights = computed(() => nightsOf(form.from, form.to))
const total = computed(() => (cabin.value && nights.value ? cabin.value.price * nights.value + (form.tub ? shop.tub : 0) : 0))
watch(() => shop.cabins, (list) => {
  if (list.length && !cabin.value) form.cabin_id = (list.find((c) => c.slug === q.cabin) || list[0]).id
}, { immediate: true })
watch(cabin, (c) => { if (c) form.guests = Math.min(form.guests, c.guests) }, { immediate: true })
// The choice lives in the address: reload, "back" and the language switch keep it. Personal details never go there.
watch(() => [cabin.value?.slug, form.from, form.to, form.guests, form.tub], ([slug, from, to, guests, tub]) => {
  if (slug && route.name === 'booking') router.replace({ query: { cabin: slug, from: from || undefined, to: to || undefined, guests, tub: tub ? 1 : undefined }, hash: route.hash })
}, { immediate: true })
const next = computed(() => (!form.from ? 'calendar.pickFrom' : !form.to ? 'calendar.pickTo' : 'booking.next'))
const fill = () => Object.assign(form, { name: t('demoNote.name'), phone: '+380 00 000 00 00', agree: true })
for (const k of ['name', 'phone', 'agree']) watch(() => form[k], () => { delete fields.value[k] })
watch(() => form.to, () => { delete fields.value.dates })
const problem = (k) => fields.value[k] && t(`errors.${{ phone: 'phone_field', dates: 'dates_field', guests: 'guests_field' }[fields.value[k]] || 'required'}`)

async function send() {
  if (busy.value) return
  busy.value = true
  error.value = ''
  fields.value = {}
  try {
    const { token } = await api('/stays', { method: 'POST', body: form })
    await router.push({ name: 'stay', params: { locale: locale.value, token } })
    loadShop() // only after the page has changed: the new days would rewrite the address and cancel the move
  } catch (e) {
    fields.value = e.fields || {}
    error.value = errorText(e)
    if (e.message === 'dates_taken') {
      form.from = form.to = ''
      loadShop()
    }
    await nextTick()
    const bad = el.value?.querySelector('[aria-invalid="true"], [data-bad]')
    bad?.scrollIntoView({ block: 'center' })
    bad?.focus?.({ preventScroll: true })
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <section class="page">
    <h1>{{ t('booking.title') }}</h1>
    <div class="live" :data-live="t('loading')">
    <p v-if="shop.state === 'loading'" role="status">{{ t('loading') }}</p>
    <p v-else-if="shop.state === 'error'" role="alert">{{ t('errors.network') }} <button class="link" type="button" @click="loadShop">{{ t('retry') }}</button></p>
    <form v-else-if="cabin" ref="el" class="form" novalidate @submit.prevent="send">
      <div class="steps">
        <fieldset>
          <legend>{{ t('booking.where') }}</legend>
          <div class="houses">
            <label v-for="c in shop.cabins" :key="c.id" :class="{ on: c.id === cabin.id }">
              <input v-model="form.cabin_id" class="hidden" type="radio" name="cabin" :value="c.id" />
              <Photo :name="`${c.slug}-1`" :at="c.slug === 'smereka' ? '50% 72%' : '42% 50%'" sizes="(max-width: 760px) 40vw, 18vw" />
              <strong>{{ tr(c, 'name') }}</strong>
              <span class="num">{{ t('cabins.guests', { n: c.guests }) }}<br />{{ t('cabins.night', { price: money(c.price) }) }}</span>
            </label>
          </div>
          <p class="has"><b>{{ tr(cabin, 'name') }}:</b> {{ [t('cabins.guests', { n: cabin.guests }), t('cabin.area', { n: cabin.area }), ...tr(cabin, 'has').split('|')].join(', ') }}. {{ t('info.in') }} {{ t('info.inValue') }}, {{ t('info.out').toLowerCase() }} {{ t('info.outValue') }}.</p>
        </fieldset>

        <fieldset :data-bad="fields.dates ? '' : null">
          <legend>{{ t('booking.when') }}</legend>
          <DateRange v-model:from="form.from" v-model:to="form.to" :taken="cabin.taken" />
          <p class="note">{{ t('booking.tooLong', { n: shop.maxNights }) }}</p>
          <p v-if="fields.dates" class="error">{{ problem('dates') }}</p>
        </fieldset>

        <fieldset>
          <legend>{{ t('booking.who') }}</legend>
          <div class="count">
            <span id="guests">{{ t('booking.guests') }}</span>
            <div role="group" aria-labelledby="guests">
              <button type="button" :aria-label="t('booking.less')" :disabled="form.guests <= 1" @click="form.guests--"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M5 12h14" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" /></svg></button>
              <output class="num" aria-live="polite">{{ form.guests }}</output>
              <button type="button" :aria-label="t('booking.more')" :disabled="form.guests >= cabin.guests" @click="form.guests++"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M5 12h14M12 5v14" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" /></svg></button>
            </div>
          </div>
          <label class="check tub"><input v-model="form.tub" type="checkbox" /><span><strong>{{ t('booking.tub') }}</strong><br />{{ t('booking.tubText', { price: money(shop.tub) }) }}</span></label>
        </fieldset>

        <fieldset class="contacts">
          <legend>{{ t('booking.contacts') }}</legend>
          <DemoNote class="wide" @fill="fill" />
          <label class="field"><span>{{ t('booking.name') }}</span><input v-model="form.name" class="input" autocomplete="off" :placeholder="t('demoNote.name')" maxlength="80" :aria-invalid="!!fields.name" /><span v-if="fields.name" class="error">{{ problem('name') }}</span></label>
          <label class="field"><span>{{ t('booking.phone') }}</span><input v-model="form.phone" class="input num" type="tel" autocomplete="off" maxlength="32" placeholder="+380 00 000 00 00" :aria-invalid="!!fields.phone" /><span v-if="fields.phone" class="error">{{ problem('phone') }}</span><small v-else>{{ t('booking.phoneHint') }}</small></label>
          <label class="field wide"><span>{{ t('booking.comment') }}</span><textarea v-model="form.comment" class="input" maxlength="500" /></label>
          <label class="check wide"><input v-model="form.agree" type="checkbox" :aria-invalid="!!fields.agree" /><span>{{ t('booking.agree') }}<span v-if="fields.agree" class="error"><br />{{ problem('agree') }}</span></span></label>
        </fieldset>
      </div>

      <aside class="sum dark">
        <Photo :name="`${cabin.slug}-1`" :at="cabin.slug === 'smereka' ? '50% 72%' : '42% 50%'" sizes="(max-width: 960px) 100vw, 30vw" />
        <div>
          <h2>{{ tr(cabin, 'name') }}</h2>
          <dl class="num" aria-live="polite">
            <div><dt>{{ t('calendar.from') }}</dt><dd>{{ form.from ? day(form.from) : t('booking.noDates') }}</dd></div>
            <div><dt>{{ t('calendar.to') }}</dt><dd>{{ form.to ? day(form.to) : t('booking.noDates') }}</dd></div>
            <div><dt>{{ t('booking.rate') }}</dt><dd>{{ t('cabins.night', { price: money(cabin.price) }) }}</dd></div>
            <div v-if="nights"><dt>{{ nightsText(nights) }}</dt><dd>{{ money(cabin.price * nights) }}</dd></div>
            <div v-if="form.tub"><dt>{{ t('booking.tub') }}</dt><dd>{{ money(shop.tub) }}</dd></div>
            <div v-if="total" class="total"><dt>{{ t('booking.total') }}</dt><dd>{{ money(total) }}</dd></div>
          </dl>
          <p class="step">{{ t(next) }}</p>
          <button class="btn" type="submit" :disabled="busy">{{ t(busy ? 'booking.sending' : 'booking.submit') }}</button>
          <p v-if="error" class="error" role="alert">{{ error }}</p>
          <p class="pay">{{ t('booking.pay') }}</p>
        </div>
      </aside>
      <p class="stick num" aria-hidden="true"><span><b>{{ tr(cabin, 'name') }}</b><template v-if="nights">, {{ nightsText(nights) }}</template><br />{{ nights ? `${day(form.from)} – ${day(form.to)}` : t(next) }}</span><b>{{ nights ? money(total) : t('cabins.night', { price: money(cabin.price) }) }}</b></p>
    </form>
    </div>
  </section>
</template>

<style scoped>
.live { min-height: 70svh; }
.has { margin-top: 1rem; max-width: 60ch; }
.step { margin-top: 0.8rem; }
.stick { display: none; }
h1 { margin-bottom: clamp(1.2rem, 4vw, 3.4rem); font-weight: 300; }
.form { display: grid; grid-template-columns: minmax(0, 1fr) clamp(300px, 29vw, 420px); gap: 3rem clamp(2rem, 6vw, 6rem); align-items: start; }
.steps { display: grid; gap: clamp(3rem, 5vw, 4.5rem); }
fieldset { min-width: 0; }
legend { padding: 0; margin-bottom: 1.2rem; font-size: clamp(1.6rem, 2.4vw, 2.2rem); line-height: 1.1; }
.houses { display: grid; grid-template-columns: repeat(3, 1fr); gap: 1.2rem; }
.houses label { display: grid; align-content: start; cursor: pointer; line-height: 1.35; }
.houses .photo { aspect-ratio: 4 / 3; margin-bottom: 0.7rem; border-radius: var(--round); outline: 3px solid transparent; outline-offset: 3px; transition: outline-color 0.3s; }
.houses .on .photo { outline-color: var(--spruce); }
.houses .on strong::before { content: '✓ '; }
.houses label:has(:focus-visible) .photo { outline: 3px dashed var(--spruce); }
.houses strong { font-size: 1.5rem; font-weight: 600; }
.note { margin-top: 1rem; color: var(--moss); }
.count { display: flex; align-items: center; justify-content: space-between; gap: 1rem; padding-bottom: 1rem; border-bottom: 1px solid var(--line); font-weight: 600; }
.count > div { display: flex; align-items: center; }
.count button { display: grid; place-items: center; width: 48px; height: 48px; border: 1.5px solid currentColor; border-radius: 50%; background: none; }
.count button:hover:not(:disabled) { background: var(--spruce); color: var(--fog); }
.count button:disabled { opacity: 0.35; cursor: default; }
.count output { min-width: 3.4rem; text-align: center; font-size: 1.6rem; }
.tub { padding-top: 1.2rem; }
.contacts { display: grid; grid-template-columns: 1fr 1fr; gap: 1.4rem 1.2rem; align-items: start; }
.wide { grid-column: 1 / -1; }

.sum { position: sticky; top: calc(var(--bar) + 1rem); overflow: hidden; border-radius: var(--round); }
.sum .photo { height: clamp(130px, 24svh, 220px); }
.sum > div { padding: 1.4rem 1.5rem 1.6rem; }
.sum h2 { margin-bottom: 0.7rem; font-size: 2.4rem; font-weight: 300; }
.sum dl > div { display: flex; justify-content: space-between; gap: 1rem; padding: 0.35rem 0; }
.sum dt { color: var(--haze); }
.sum .total { margin-top: 0.4rem; padding-top: 0.7rem; border-top: 1px solid var(--line); font-size: 1.5rem; }
.sum .btn { width: 100%; margin: 1.1rem 0 0.8rem; }
.sum .btn:disabled { background: #2b3a33; color: var(--haze); }
.pay { font-size: 1.05rem; color: var(--haze); }
@media (max-width: 960px) {
  .form { grid-template-columns: 1fr; }
  .sum { position: static; }
  .stick { position: sticky; bottom: 0; z-index: 3; display: flex; justify-content: space-between; align-items: center; gap: 1rem; margin: 0 calc(var(--edge) * -1); padding: 0.7rem var(--edge) calc(0.7rem + env(safe-area-inset-bottom)); background: var(--night); color: var(--fog); font-size: 1.05rem; line-height: 1.3; }
  .stick > b { white-space: nowrap; }
}
@media (max-width: 560px) {
  .houses { grid-template-columns: 1fr; gap: 0.9rem; }
  .houses label { grid-template-columns: 42% 1fr; column-gap: 1rem; align-content: center; }
  .houses .photo { grid-row: 1 / 3; margin: 0; }
  .houses strong { align-self: end; }
  .contacts { grid-template-columns: 1fr; }
}
@media (max-height: 460px) { .stick { position: static; } }
</style>
