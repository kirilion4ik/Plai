<script setup>
import { computed, ref, watch, watchEffect } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { loadShop, locale, money, nightsOf, nightsText, shop, t, tr, useReveal } from '../app.js'
import { head } from '../page.js'
import DateRange from '../components/DateRange.vue'
import Photo from '../components/Photo.vue'
import LostView from './LostView.vue'

const route = useRoute()
const root = ref(null)
const router = useRouter()
const from = ref(String(route.query.from || ''))
const to = ref(String(route.query.to || ''))
const cabin = computed(() => shop.cabins.find((c) => c.slug === route.params.slug))
const others = computed(() => shop.cabins.filter((c) => c !== cabin.value))
const nights = computed(() => nightsOf(from.value, to.value))
useReveal(root, () => cabin.value?.slug)
watch(() => route.params.slug, () => { from.value = to.value = '' })
watch([from, to], ([a, b]) => { if (route.name === 'cabin') router.replace({ query: { from: a || undefined, to: b || undefined }, hash: route.hash }) })
watchEffect(() => {
  if (route.name !== 'cabin' || shop.state === 'loading') return
  const c = cabin.value
  head({ path: route.path, locale: locale.value, title: t('seo.cabin', { name: c ? tr(c, 'name') : t('lost.title') }), text: c ? `${tr(c, 'line')} ${t('cabins.guests', { n: c.guests })}, ${t('cabins.night', { price: money(c.price) })}.` : t('lost.text'), site: t('brand'), hidden: !c })
})
</script>

<template>
  <p v-if="shop.state === 'loading'" class="page dark full">{{ t('loading') }}</p>
  <p v-else-if="shop.state === 'error'" class="page dark full">{{ t('errors.network') }} <button class="link" type="button" @click="loadShop">{{ t('retry') }}</button></p>
  <LostView v-else-if="!cabin" />
  <div v-else ref="root" :key="cabin.slug">
    <section class="top">
      <Photo :name="`${cabin.slug}-1`" :at="cabin.slug === 'smereka' ? '50% 66%' : '42% 50%'" move eager />
      <div class="top__text">
        <h1>{{ tr(cabin, 'name') }}</h1>
        <p>{{ tr(cabin, 'line') }}</p>
        <RouterLink class="btn" :to="{ query: route.query, hash: '#free' }">{{ t('cabin.dates') }}</RouterLink>
      </div>
    </section>

    <section class="about">
      <p class="about__text" data-rise>{{ tr(cabin, 'about') }}</p>
      <div class="about__has" data-rise>
        <h2>{{ t('cabin.has') }}</h2>
        <ul><li v-for="h in tr(cabin, 'has').split('|')" :key="h">{{ h }}</li></ul>
        <p class="num">{{ t('cabins.guests', { n: cabin.guests }) }}, {{ t('cabin.area', { n: cabin.area }) }}</p>
        <p>{{ t('info.in') }} {{ t('info.inValue') }}, {{ t('info.out').toLowerCase() }} {{ t('info.outValue') }}. {{ t('info.pay') }} {{ t('info.payValue') }}.</p>
      </div>
    </section>

    <section class="rooms" :class="cabin.slug">
      <Photo class="one" :name="`${cabin.slug}-2`" move sizes="(max-width: 860px) 100vw, 60vw" />
      <Photo class="two" :name="`${cabin.slug}-3`" move sizes="(max-width: 860px) 80vw, 45vw" />
    </section>

    <section id="free" class="free dark">
      <div>
        <h2 data-rise>{{ t('cabin.dates') }}</h2>
        <p class="price num">{{ t('cabins.night', { price: money(cabin.price) }) }}</p>
      </div>
      <div :data-live="t('loading')">
        <DateRange v-model:from="from" v-model:to="to" :taken="cabin.taken" />
        <div class="free__go">
          <RouterLink v-if="nights" class="btn" :to="{ name: 'booking', params: { locale }, query: { cabin: cabin.slug, from, to } }">{{ t('nav.book') }}</RouterLink>
          <button v-else class="btn" type="button" disabled>{{ t('nav.book') }}</button>
          <p v-if="nights" class="num">{{ nightsText(nights) }}, {{ money(nights * cabin.price) }}</p>
        </div>
      </div>
    </section>

    <section class="others" :aria-label="t('cabin.others')">
      <RouterLink v-for="c in others" :key="c.id" :to="{ name: 'cabin', params: { locale, slug: c.slug } }">
        <Photo :name="`${c.slug}-1`" :at="c.slug === 'smereka' ? '50% 70%' : '42% 50%'" sizes="(max-width: 860px) 100vw, 50vw" />
        <strong>{{ tr(c, 'name') }}</strong>
        <span>{{ tr(c, 'line') }}</span>
      </RouterLink>
    </section>
  </div>
</template>

<style scoped>
.full { min-height: 100svh; }
.top { position: relative; height: 100svh; min-height: 520px; overflow: hidden; background: var(--night); color: var(--fog); }
.top .photo { position: absolute; inset: 0; background: var(--night); }
.top::after { content: ''; position: absolute; inset: 0; background: linear-gradient(rgb(7 13 11 / 0.75), transparent 24%, transparent 45%, rgb(7 13 11 / 0.88)); }
.top__text { position: absolute; z-index: 1; inset: auto var(--edge) clamp(2rem, 7svh, 4.5rem); display: grid; grid-template-columns: 1fr auto; align-items: end; gap: 0.6rem 2rem; }
.top h1 { grid-column: 1 / -1; font-size: clamp(4.2rem, 13vw, 12rem); font-weight: 200; line-height: 0.85; letter-spacing: -0.05em; padding-bottom: 0.17em; }
.top p { font-size: clamp(1.3rem, 2vw, 1.8rem); }

.about { display: grid; grid-template-columns: 7fr 4fr; gap: 3rem clamp(2rem, 8vw, 8rem); padding: clamp(5rem, 10vw, 9rem) var(--edge); }
.about__text { max-width: 30ch; font-size: clamp(1.7rem, 3vw, 2.9rem); font-weight: 400; line-height: 1.22; letter-spacing: -0.01em; }
.about h2 { margin-bottom: 0.8rem; font-size: 1.5rem; font-weight: 600; letter-spacing: 0; }
.about li { padding: 0.6rem 0; border-bottom: 1px solid var(--line); }
.about__has p { margin-top: 1rem; font-weight: 600; }

.rooms { display: grid; grid-template-columns: repeat(12, 1fr); gap: 1.5rem; padding-bottom: clamp(5rem, 10vw, 9rem); }
.one { grid-column: 1 / 9; aspect-ratio: 3 / 2; }
.two { grid-column: 9 / 13; align-self: end; aspect-ratio: 4 / 5; margin: 0 var(--edge) -5vw 0; }
.smereka .one { grid-column: 2 / 7; aspect-ratio: 2 / 3; }
.smereka .two { grid-column: 7 / 13; aspect-ratio: 4 / 3; margin: 0; }
.tysha .one { grid-column: 4 / 13; }
.tysha .two { grid-column: 1 / 4; grid-row: 1; margin: 0 0 -5vw var(--edge); }

.free { display: grid; grid-template-columns: minmax(220px, 4fr) 8fr; gap: 2rem clamp(2rem, 7vw, 7rem); padding: clamp(5rem, 10vw, 9rem) var(--edge); }
.free h2 { margin-bottom: 1rem; font-weight: 300; }
.price { font-size: 1.4rem; color: var(--haze); }
.free__go { display: flex; flex-wrap: wrap; align-items: center; gap: 1rem 1.6rem; margin-top: 2rem; font-size: 1.3rem; }
.free .btn:disabled { background: #2b3a33; color: var(--haze); }

.others { display: grid; grid-template-columns: 1fr 1fr; }
.others a { position: relative; display: grid; align-content: end; min-height: 70svh; padding: 2.2rem var(--edge); overflow: hidden; color: var(--fog); text-decoration: none; isolation: isolate; }
.others .photo { position: absolute; inset: 0; z-index: -2; }
.others a::before { content: ''; position: absolute; inset: 40% 0 0; z-index: -1; background: linear-gradient(transparent, rgb(7 13 11 / 0.85)); }
.others :deep(img) { transition: transform 1.6s var(--ease); }
.others a:hover :deep(img) { transform: scale(1.05); }
.others strong { font-size: clamp(3rem, 6vw, 5.6rem); font-weight: 300; line-height: 1; letter-spacing: -0.03em; padding-bottom: 0.14em; }
@media (max-width: 860px) {
  .about, .free, .others { grid-template-columns: 1fr; }
  .top__text { grid-template-columns: 1fr; justify-items: start; }
  .one, .smereka .one, .tysha .one { grid-column: 1 / -1; grid-row: 1; aspect-ratio: 4 / 5; }
  .two, .smereka .two, .tysha .two { grid-column: 4 / -1; grid-row: 2; aspect-ratio: 4 / 3; margin: -18vw var(--edge) 0 0; }
  .rooms { column-gap: 0; }
  .others a { min-height: 56svh; }
}
</style>
