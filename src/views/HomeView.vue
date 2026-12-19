<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { SplitText } from 'gsap/SplitText'
import { ScrollTrigger, calm, gsap, loadShop, locale, money, shop, t, tr, useReveal } from '../app.js'
import CabinSpread from '../components/CabinSpread.vue'
import DateRange from '../components/DateRange.vue'
import Photo from '../components/Photo.vue'
import Wake from '../components/Wake.vue'

gsap.registerPlugin(SplitText)

const root = ref(null)
const route = useRoute()
const chosen = ref(1)
// A card leads to the calendar with its own house in the address
watch(() => [route.query.cabin, shop.cabins], ([slug, list]) => { chosen.value = list.find((c) => c.slug === slug)?.id || chosen.value }, { immediate: true })
const router = useRouter()
const from = ref(String(route.query.from || ''))
const to = ref(String(route.query.to || ''))
watch([chosen, from, to], ([id, a, b]) => {
  const slug = shop.cabins.find((c) => c.id === id)?.slug
  if (slug && route.name === 'home') router.replace({ query: { cabin: slug, from: a || undefined, to: b || undefined }, hash: route.hash })
})
// Phones show one big card and the edge of the next one
const row = ref(null)
const card = ref(0)
const slid = () => { card.value = Math.round(row.value.scrollLeft / (row.value.firstElementChild.offsetWidth + 10)) }
const slide = (way) => row.value.children[card.value + way]?.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', inline: 'start', block: 'nearest' })
const cabin = computed(() => shop.cabins.find((c) => c.id === chosen.value) || shop.cabins[0])
const steps = computed(() => t('day.steps'))
const hour = ref(0)

let ctx
useReveal(root)
onMounted(() => {
  if (calm) return
  ctx = gsap.context(() => {
    // The words settle into the fog; they are readable from the first frame.
    document.fonts.ready.then(() => ctx?.add(() => {
      const split = SplitText.create('.hero h1', { type: 'words', wordDelimiter: ' ' })
      gsap.from(split.words, { y: 34, duration: 1.4, stagger: 0.08, ease: 'power3.out' })
    }))
    gsap.from('.hero .homes', { yPercent: 40, duration: 1.2, ease: 'power3.out' })
    gsap.fromTo('.hero .drift', { xPercent: -12 }, { xPercent: 12, duration: 26, ease: 'sine.inOut', yoyo: true, repeat: -1 })

    // One walk: fog, through the spruces, and the lit house in the clearing.
    gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom bottom', scrub: 0.6 } })
      .to('.hero .mist', { scale: 1.14, duration: 5 }, 0)
      .to('.hero .title', { yPercent: 90, autoAlpha: 0, duration: 3 }, 0)
      .to('.hero .choose', { autoAlpha: 0, y: -40, duration: 1 }, 0)
      .to('.hero .trees', { scale: 2.3, yPercent: 8, duration: 5, ease: 'power1.in' }, 0)
      .fromTo('.hero .night', { autoAlpha: 0 }, { autoAlpha: 1, duration: 2 }, 3.2)
      .fromTo('.hero .night img', { scale: 1.35 }, { scale: 1, duration: 5.2, ease: 'power1.out' }, 3.2)
      .fromTo('.hero .night h2', { autoAlpha: 0, y: 60 }, { autoAlpha: 1, y: 0, duration: 1.6, ease: 'power1.out' }, 5.6)

    // The day: every next hour rises over the previous one and changes the light of the page.
    const shots = gsap.utils.toArray('.day .shot')
    const light = ['#e6eae8', '#c3d0c8', '#f0cd95', '#070d0b']
    const tl = gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: {
      trigger: '.day__track', start: 'top top', end: 'bottom bottom', scrub: 0.4,
      onUpdate: (s) => { hour.value = Math.min(3, Math.floor(s.progress * 3 + 0.5)) }
    } })
    shots.slice(1).forEach((shot, i) => {
      tl.fromTo(shot, { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.7 }, i + 0.15)
        .fromTo(shot.querySelector('img'), { scale: 1.3 }, { scale: 1, duration: 0.85 }, i + 0.15)
        .to(shots[i].querySelector('img'), { yPercent: -12, duration: 0.7 }, i + 0.15)
        .to('.day__stage', { backgroundColor: light[i + 1], duration: 0.3 }, i + 0.35)
    })
    tl.to({}, { duration: 0.15 }, 2.85)
  }, root.value)
  ScrollTrigger.refresh()
})
onBeforeUnmount(() => {
  ctx?.revert()
  ctx = null
})
</script>

<template>
  <div ref="root">
    <section class="hero">
      <div class="scene">
        <picture><source media="(max-width: 860px)" srcset="/photos/mist-m.webp" /><img class="layer mist" src="/photos/mist.webp" srcset="/photos/mist-m.webp 1400w, /photos/mist.webp 2600w" sizes="max(100vw, 150vh)" alt="" fetchpriority="high" /></picture>
        <div class="title"><h1>{{ t('hero.title') }}</h1></div>
        <img class="drift" src="/photos/drift.webp" alt="" />
        <picture><source media="(max-width: 860px)" srcset="/photos/trees-m.webp" /><img class="layer trees" src="/photos/trees.webp" srcset="/photos/trees-m.webp 1400w, /photos/trees.webp 2600w" sizes="max(100vw, 150vh)" alt="" fetchpriority="high" /></picture>
        <div class="choose">
          <ul ref="row" class="homes" @scroll.passive="slid">
            <li v-for="c in shop.cabins" :key="c.id"><RouterLink :to="{ name: 'cabin', params: { locale, slug: c.slug } }"><Photo :name="`${c.slug}-1`" :at="c.slug === 'smereka' ? '50% 66%' : '42% 50%'" sizes="17vw" eager /><strong>{{ tr(c, 'name') }}</strong><span class="num">{{ t('cabins.guests', { n: c.guests }) }}, {{ t('cabins.night', { price: money(c.price) }) }}</span></RouterLink></li>
          </ul>
          <div class="go">
            <RouterLink class="btn" :to="{ name: 'home', params: { locale }, query: route.query, hash: '#dates' }">{{ t('hero.cta') }}</RouterLink>
            <div v-if="shop.cabins.length" class="turn">
              <button type="button" :disabled="!card" :aria-label="t('hero.prev')" @click="slide(-1)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 5 8 12l6.5 7" /></svg></button>
              <span class="num" aria-live="polite">{{ card + 1 }} / {{ shop.cabins.length }}</span>
              <button type="button" :disabled="card >= shop.cabins.length - 1" :aria-label="t('hero.next')" @click="slide(1)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 5 16 12l-6.5 7" /></svg></button>
            </div>
            <Wake />
          </div>
        </div>
        <div class="night">
          <Photo name="vatra-1" at="38% 50%" />
          <h2>{{ t('night.title') }}</h2>
        </div>
      </div>
    </section>

    <section id="cabins" class="cabins">
      <div class="intro">
        <h2 data-rise>{{ t('cabins.title') }}</h2>
        <p data-rise>{{ t('cabins.text') }}</p>
      </div>
      <p v-if="shop.state === 'loading'" class="wait">{{ t('loading') }}</p>
      <p v-else-if="shop.state === 'error'" class="wait">{{ t('errors.network') }} <button class="link" type="button" @click="loadShop">{{ t('retry') }}</button></p>
      <CabinSpread v-for="c in shop.cabins" :key="c.id" :cabin="c" />
    </section>

    <section id="day" class="day" :class="calm ? 'day--calm' : `hour-${hour}`">
      <div class="day__track">
        <div class="day__stage">
          <h2>{{ t('day.title') }}</h2>
          <ol>
            <li v-for="(s, i) in steps" :key="i" :class="{ now: calm || hour === i }" :aria-hidden="calm || hour === i ? null : 'true'">
              <Photo v-if="calm" :name="`day-${i + 1}`" sizes="(max-width: 860px) 90vw, 24vw" />
              <p class="clock num">{{ s.hour }}</p>
              <h3>{{ s.title }}</h3>
              <p>{{ s.text }}</p>
            </li>
          </ol>
          <div v-if="!calm" class="shots">
            <Photo v-for="i in 4" :key="i" class="shot" :name="`day-${i}`" :at="['50% 72%', '50% 60%', '50% 35%', '62% 50%'][i - 1]" sizes="(max-width: 860px) 100vw, 56vw" />
          </div>
        </div>
      </div>
    </section>

    <section id="dates" class="dates dark">
      <div class="dates__head">
        <h2 data-rise>{{ t('dates.title') }}</h2>
        <p data-rise>{{ t('dates.text') }}</p>
      </div>
      <div v-if="cabin" class="dates__body">
        <fieldset class="houses">
          <legend class="hidden">{{ t('dates.cabin') }}</legend>
          <label v-for="c in shop.cabins" :key="c.id" :class="{ on: c.id === cabin.id }">
            <input v-model="chosen" class="hidden" type="radio" name="house" :value="c.id" />
            <strong>{{ tr(c, 'name') }}</strong><span>{{ t('cabins.guests', { n: c.guests }) }}</span>
          </label>
        </fieldset>
        <div :data-live="t('loading')">
          <DateRange v-model:from="from" v-model:to="to" :taken="cabin.taken" />
          <RouterLink v-if="to" class="btn next" :to="{ name: 'booking', params: { locale }, query: { cabin: cabin.slug, from, to } }">{{ t('dates.next') }}</RouterLink>
          <button v-else class="btn next" type="button" disabled>{{ t('dates.next') }}</button>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.hero { height: 240svh; background: var(--night); }
.scene { position: sticky; top: 0; height: 100svh; min-height: 480px; overflow: hidden; background: var(--mist); }
.layer { position: absolute; inset: 0; width: 100%; height: 100%; max-width: none; object-fit: cover; object-position: 70% 100%; }
.mist { transform-origin: 50% 0; }
.trees { transform-origin: 46% 78%; will-change: transform; }
.title { position: absolute; inset: calc(var(--bar) + 5svh) var(--edge) auto; }
.title h1 { max-width: 17ch; font-size: clamp(2.9rem, min(7.6vw, 13svh), 6.8rem); font-weight: 300; line-height: 0.98; letter-spacing: -0.035em; }
.drift { position: absolute; left: -10%; bottom: 22%; width: 120%; max-width: none; height: 26%; opacity: 0.6; pointer-events: none; }
.choose { position: absolute; inset: auto var(--edge) clamp(1.6rem, 6svh, 4rem); display: flex; flex-direction: row-reverse; align-items: end; justify-content: space-between; gap: 2rem; }
.go { display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem 1.4rem; }
.turn { display: none; align-items: center; gap: 0.3rem; color: var(--fog); font-weight: 600; }
.turn button { display: grid; place-items: center; width: 48px; height: 48px; border: 0; border-radius: 50%; background: var(--night); color: inherit; }
.turn button:disabled { opacity: 0.5; cursor: default; }
.turn span { min-width: 3.2rem; text-align: center; text-shadow: 0 0 8px var(--night), 0 0 3px var(--night); }
.turn svg { width: 24px; height: 24px; fill: none; stroke: currentColor; stroke-width: 1.8; }
.go :deep(.wake) { color: var(--fog); text-shadow: 0 0 8px var(--night), 0 0 3px var(--night); }
.homes { display: grid; grid-template-columns: repeat(3, 1fr); gap: 0.8rem; width: min(56vw, 46rem); color: var(--fog); }
.homes a { position: relative; display: grid; align-content: end; height: min(31svh, 17rem); padding: 0.8rem 1rem; overflow: hidden; border-radius: 4px; text-decoration: none; isolation: isolate; }
.homes .photo { position: absolute; inset: 0; z-index: -1; }
.homes .photo::after { content: ''; position: absolute; inset: 35% 0 0; background: linear-gradient(transparent, rgb(7 13 11 / 0.88)); }
.homes :deep(img) { transition: transform 1.4s var(--ease); }
.homes a:hover :deep(img) { transform: scale(1.06); }
.homes strong { font-size: clamp(1.4rem, 2.3vw, 2.1rem); font-weight: 400; line-height: 1.1; }
.night { position: absolute; inset: 0; }
html:not(.calm) .night { visibility: hidden; }
.night .photo { position: absolute; inset: 0; }
.night::after { content: ''; position: absolute; inset: 45% 0 0; background: linear-gradient(transparent, rgb(7 13 11 / 0.82)); }
.night h2 { position: absolute; z-index: 1; left: var(--edge); right: var(--edge); bottom: clamp(2rem, 8svh, 5rem); max-width: 19ch; color: var(--fog); font-weight: 300; }
.calm .hero { height: auto; }
.calm .scene { position: relative; height: auto; overflow: visible; background: none; }
.calm .layer { height: 100svh; }
.calm .scene::before { content: ''; display: block; height: 100svh; }
.calm .choose { position: absolute; bottom: auto; top: 100svh; translate: 0 calc(-100% - clamp(1.6rem, 6svh, 4rem)); }
.calm .drift { display: none; }
.calm .night { position: relative; height: 100svh; }

.cabins { overflow: hidden; }
.intro { display: grid; grid-template-columns: 7fr 5fr; align-items: end; gap: 1.5rem 3rem; padding: clamp(6rem, 12vw, 11rem) var(--edge) clamp(3rem, 5vw, 5rem); }
.intro h2 { font-size: clamp(2.8rem, 7vw, 6rem); font-weight: 300; }
.intro p { max-width: 36ch; font-size: 1.3rem; line-height: 1.4; }
.wait { padding: 0 var(--edge) 6rem; }
.spread + .spread { margin-top: clamp(6rem, 11vw, 12rem); }

.day { --ink: var(--spruce); color: var(--ink); background: var(--night); }
.day__track { height: 460svh; }
.day__stage { position: sticky; top: 0; display: grid; grid-template-columns: 44fr 56fr; height: 100svh; background: var(--fog); transition: color 0.3s; }
.hour-3 { color: var(--fog); }
.day h2 { grid-area: 1 / 1; padding: calc(var(--bar) + 1.5rem) 1rem 0 var(--edge); font-size: clamp(1.5rem, 2.2vw, 2rem); font-weight: 600; letter-spacing: 0; }
.day ol { grid-area: 1 / 1; position: relative; }
.day li { position: absolute; inset: auto 2.5rem clamp(2.5rem, 10svh, 7rem) var(--edge); opacity: 0; transform: translateY(28px); transition: opacity 0.35s, transform 0.8s var(--ease); pointer-events: none; }
.day li.now { opacity: 1; transform: none; transition-delay: 0.12s; }
.clock { margin-bottom: 1rem; font-size: clamp(5rem, 12vw, 12rem); font-weight: 200; line-height: 0.85; letter-spacing: -0.05em; }
.day h3 { margin-bottom: 0.5rem; font-size: clamp(1.7rem, 2.8vw, 2.6rem); }
.day li p:last-child { max-width: 36ch; font-size: 1.25rem; }
.shots { grid-area: 1 / 2; position: relative; overflow: hidden; }
.shot { position: absolute; inset: 0; }
.day--calm { background: var(--fog); }
.day--calm .day__track { height: auto; }
.day--calm .day__stage { position: static; display: block; height: auto; padding: clamp(5rem, 10vw, 9rem) var(--edge); }
.day--calm h2 { padding: 0 0 2.5rem; font-size: clamp(2.3rem, 5vw, 4.6rem); font-weight: 400; }
.day--calm ol { display: grid; grid-template-columns: repeat(4, 1fr); gap: 2.5rem 1.5rem; }
.day--calm li { position: static; }
.day--calm .photo { aspect-ratio: 3 / 4; margin-bottom: 1.4rem; }
.day--calm .clock { font-size: clamp(3rem, 5vw, 4.6rem); }
.day--calm h3 { font-size: 1.6rem; }
.day--calm li p:last-child { font-size: 1.15rem; }

.dates { padding: clamp(5rem, 10vw, 9rem) var(--edge); background: linear-gradient(var(--night), var(--spruce) 40%); }
.dates__head { display: grid; gap: 1rem; margin-bottom: clamp(2.5rem, 5vw, 4.5rem); }
.dates__head h2 { font-size: clamp(2.8rem, 7vw, 6rem); font-weight: 300; }
.dates__head p { max-width: 44ch; font-size: 1.25rem; color: var(--haze); }
.dates__body { display: grid; grid-template-columns: minmax(220px, 4fr) 8fr; gap: 3rem clamp(2rem, 7vw, 7rem); align-items: start; }
.houses { display: grid; min-width: 0; }
.houses label { position: relative; display: flex; align-items: baseline; justify-content: space-between; gap: 1rem; padding: 0.9rem 0; border-bottom: 1px solid var(--line); cursor: pointer; transition: color 0.3s; color: var(--haze); }
.houses strong { font-size: clamp(2rem, 3vw, 2.8rem); font-weight: 300; line-height: 1.1; transition: transform 0.6s var(--ease); }
.houses label:hover, .houses .on { color: var(--fog); }
.houses .on { color: var(--ember); }
.houses .on strong { transform: translateX(0.4rem); }
.houses label:has(:focus-visible) { outline: 3px solid currentColor; outline-offset: 4px; }
.next { margin-top: 2rem; }
.next:disabled { background: #2b3a33; color: var(--haze); }

@media (max-width: 860px) {
  .layer { object-position: 88% 100%; }
  .hero { height: 180svh; }
  .title { inset: calc(var(--bar) + 2.5svh) var(--edge) auto; }
  .title h1 { font-size: clamp(2.2rem, min(11.5vw, 7.4svh), 4rem); }
  .drift { height: 18%; bottom: 34%; }
  .choose { left: 0; right: 0; bottom: 1.2rem; display: grid; gap: 0.9rem; }
  .homes { display: flex; gap: 10px; width: auto; overflow-x: auto; padding: 0 var(--edge); scroll-padding: 0 var(--edge); scroll-snap-type: x mandatory; scrollbar-width: none; }
  .homes::-webkit-scrollbar { display: none; }
  .homes li { flex: 0 0 80%; scroll-snap-align: start; }
  .homes a { height: clamp(9rem, 38svh, 22rem); }
  .go { padding: 0 var(--edge); justify-content: space-between; }
  .turn { display: flex; }
  .calm .choose { translate: 0 calc(-100% - 1.2rem); }
  .day__track { height: 320svh; }
  .intro, .dates__body { grid-template-columns: 1fr; }
  .day__stage { grid-template-columns: 1fr; grid-template-rows: 60svh 1fr; }
  .shots { grid-area: 1 / 1; }
  .day h2 { z-index: 2; align-self: end; padding: 0 var(--edge) 1rem; color: var(--fog); text-shadow: 0 0 16px var(--night), 0 0 4px var(--night); }
  .day ol { grid-area: 2 / 1; }
  .day li { inset: 1.6rem var(--edge) auto; }
  .clock { margin-bottom: 0.7rem; font-size: 5rem; }
  .day--calm h2 { padding: 0 0 1.5rem; color: inherit; text-shadow: none; }
  .day--calm ol { grid-template-columns: 1fr; }
  .day--calm .photo { aspect-ratio: 4 / 3; }
}
@media (max-height: 560px) and (orientation: landscape) { .title h1 { font-size: 2rem; max-width: none; } .homes a { height: 36svh; } }
</style>
