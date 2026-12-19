<script setup>
import { computed, ref, watch } from 'vue'
import { addDays, day, nightsOf, nightsText, shop, t } from '../app.js'

// Arrival and departure in one calendar. `taken` is a list of busy nights;
// the first busy night after arrival can still be the day of departure.
const props = defineProps({ taken: { type: Array, required: true } })
const from = defineModel('from', { type: String, default: '' })
const to = defineModel('to', { type: String, default: '' })

const busy = computed(() => new Set(props.taken))
// The calendar opens on the month of the chosen dates
const month = ref(from.value > shop.today ? Math.max(0, (Number(from.value.slice(0, 4)) - Number(shop.today.slice(0, 4))) * 12 + Number(from.value.slice(5, 7)) - Number(shop.today.slice(5, 7))) : 0)
const hover = ref('')
const dropped = ref(false)
const choosingEnd = computed(() => !!from.value && !to.value)
const free = (d) => d >= shop.today && d < shop.last && !busy.value.has(d)
const limit = computed(() => {
  if (!from.value) return ''
  let d = addDays(from.value, 1)
  while (d < shop.last && !busy.value.has(d) && nightsOf(from.value, d) < shop.maxNights) d = addDays(d, 1)
  return d
})
const canEnd = (d) => choosingEnd.value && d > from.value && d <= limit.value
const can = (d) => free(d) || canEnd(d)
const until = computed(() => to.value || (canEnd(hover.value) ? hover.value : ''))

function pick(d) {
  if (canEnd(d)) to.value = d
  else {
    from.value = d
    to.value = ''
  }
  dropped.value = false
  hover.value = ''
}
function clear() {
  from.value = to.value = ''
}
// Another cabin has other busy nights.
watch(() => props.taken, () => {
  if (!from.value) return
  const end = to.value
  if (free(from.value) && !(end && (end <= from.value || end > limit.value))) return
  clear()
  dropped.value = true
}, { immediate: true })

const months = computed(() => {
  const [y, m] = shop.today.split('-').map(Number)
  return [0, 1].map((i) => {
    const first = new Date(Date.UTC(y, m - 1 + month.value + i, 1)).toISOString().slice(0, 10)
    const length = new Date(Date.UTC(y, m + month.value + i, 0)).getUTCDate()
    return { first, blank: (new Date(`${first}T00:00Z`).getUTCDay() + 6) % 7, days: Array.from({ length }, (_, n) => addDays(first, n)) }
  })
})
const lastMonth = computed(() => months.value[1].days.at(-1) >= shop.last)
const WEEK = Array.from({ length: 7 }, (_, i) => addDays('2024-01-01', i)) // a Monday
const label = (d) => `${day(d, { weekday: 'long', day: 'numeric', month: 'long' })}${d === from.value ? `, ${t('calendar.from')}` : d === to.value ? `, ${t('calendar.to')}` : busy.value.has(d) ? `, ${t('calendar.taken')}` : ''}`
const state = (d) => ({
  busy: busy.value.has(d) && !canEnd(d),
  start: d === from.value,
  end: d === until.value,
  in: from.value && until.value && d > from.value && d < until.value,
  ranged: !!until.value
})
</script>

<template>
  <div class="cal" @pointerleave="hover = ''">
    <div class="cal__head">
      <p aria-live="polite">
        <template v-if="from && to">{{ day(from) }} – {{ day(to) }}, {{ nightsText(nightsOf(from, to)) }}</template>
        <template v-else><strong v-if="dropped">{{ t('calendar.dropped') }} </strong>{{ t(from ? 'calendar.pickTo' : 'calendar.pickFrom') }}</template>
      </p>
      <button v-if="from" class="link" type="button" @click="clear">{{ t('calendar.clear') }}</button>
      <div class="cal__nav">
        <button type="button" :aria-label="t('calendar.prev')" :disabled="!month" @click="month--"><svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M14.5 5 8 12l6.5 7" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg></button>
        <button type="button" :aria-label="t('calendar.next')" :disabled="lastMonth" @click="month++"><svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M9.5 5 16 12l-6.5 7" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg></button>
      </div>
    </div>
    <div class="cal__months">
      <section v-for="m in months" :key="m.first" :aria-label="day(m.first, { month: 'long', year: 'numeric' })">
        <h3>{{ day(m.first, { month: 'long' }) }}</h3>
        <div class="grid week" aria-hidden="true"><span v-for="w in WEEK" :key="w">{{ day(w, { weekday: 'short' }) }}</span></div>
        <div class="grid num">
          <button
            v-for="(d, i) in m.days" :key="d" type="button" :class="state(d)" :style="i ? null : { gridColumnStart: m.blank + 1 }"
            :disabled="!can(d)" :aria-label="label(d)" :aria-pressed="d === from || d === to" @click="pick(d)" @pointerenter="hover = d" @focus="hover = d"
          ><span>{{ i + 1 }}</span></button>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.cal { --mark: var(--spruce); --on: var(--fog); }
.dark .cal { --mark: var(--ember); --on: var(--night); }
.cal__head { display: flex; flex-wrap: wrap; align-items: center; gap: 0.2rem 1.5rem; min-height: 48px; margin-bottom: 1.2rem; }
.cal__head p { font-size: 1.3rem; }
.cal__nav { display: flex; margin-left: auto; }
.cal__nav button { display: grid; place-items: center; width: 48px; height: 48px; border: 0; border-radius: 50%; background: none; }
.cal__nav button:hover:not(:disabled) { background: color-mix(in srgb, currentColor 12%, transparent); }
.cal__nav button:disabled { opacity: 0.35; cursor: default; }
.cal__months { display: grid; grid-template-columns: 1fr 1fr; gap: clamp(1.5rem, 4vw, 4rem); }
h3 { margin-bottom: 0.8rem; font-size: 1.5rem; }
h3::first-letter { text-transform: uppercase; }
.grid { display: grid; grid-template-columns: repeat(7, 1fr); row-gap: 4px; }
.week { margin-bottom: 0.3rem; text-align: center; font-size: 1rem; color: var(--moss); }
.dark .week { color: var(--haze); }
.grid button { position: relative; aspect-ratio: 1; min-height: 42px; max-height: 60px; width: 100%; padding: 0; border: 0; background: none; font-weight: 600; isolation: isolate; }
.grid button::before { content: ''; position: absolute; inset: 0; z-index: -2; background: color-mix(in srgb, var(--mark) 20%, transparent); opacity: 0; }
.grid .in::before { opacity: 1; }
.grid .start.ranged::before { opacity: 1; left: 50%; }
.grid .end::before { opacity: 1; right: 50%; }
.grid button span { display: grid; place-items: center; height: 100%; aspect-ratio: 1; margin: 0 auto; border-radius: 50%; transition: background-color 0.2s; }
.grid button:hover:not(:disabled) span { background: color-mix(in srgb, currentColor 14%, transparent); }
.grid .start span, .grid .end span { text-decoration: underline; text-underline-offset: 0.2em; }
.grid .start span, .grid .end span, .grid .start:hover:not(:disabled) span, .grid .end:hover:not(:disabled) span { background: var(--mark); color: var(--on); }
.grid button:disabled { font-weight: 400; color: color-mix(in srgb, currentColor 45%, transparent); cursor: default; }
.grid .busy { text-decoration: line-through; }
@media (max-width: 760px) {
  .cal__months { grid-template-columns: 1fr; }
  .cal__months section:last-child { display: none; }
}
</style>
