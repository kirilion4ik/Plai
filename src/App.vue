<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { RouterLink, RouterView, useRoute } from 'vue-router'
import { LOCALES, ScrollTrigger, calm, fog, locale, portfolio, setMotion, t } from './app.js'

const route = useRoute()
const veil = ref(null)
const admin = computed(() => route.name === 'admin')
// The same page in the other language, with its choices and its place
const there = (l) => ({ name: route.name || 'home', params: { ...route.params, locale: l }, query: route.query, hash: route.hash })

// The header lies on the photo at the top, leaves while reading down and comes back on the way up.
const top = ref(true)
const away = ref(false)
let last = 0
let size
function scrolled() {
  const y = scrollY
  top.value = y < 40
  if (Math.abs(y - last) > 6) {
    away.value = y > last && y > 200
    last = y
  }
}
onMounted(() => {
  fog.el = veil.value
  addEventListener('scroll', scrolled, { passive: true })
  // Late data changes the page height, so the scroll scenes have to be measured again.
  let wait
  size = new ResizeObserver(() => {
    clearTimeout(wait)
    wait = setTimeout(() => ScrollTrigger.refresh(), 150)
  })
  size.observe(document.body)
})
onBeforeUnmount(() => {
  removeEventListener('scroll', scrolled)
  size.disconnect()
})
</script>

<template>
  <header class="bar" :class="{ solid: !top, away, light: route.meta.dark }" @focusin="away = false">
    <RouterLink class="brand" :to="{ name: 'home', params: { locale } }">{{ t('brand') }}</RouterLink>
    <nav v-if="!admin" class="links" :aria-label="t('nav.main')">
      <RouterLink v-for="h in ['cabins', 'day', 'info']" :key="h" :to="{ name: 'home', params: { locale }, hash: `#${h}` }">{{ t(`nav.${h}`) }}</RouterLink>
    </nav>
    <div class="langs" role="group" :aria-label="t('nav.language')">
      <RouterLink v-for="l in LOCALES" :key="l" :to="there(l)" replace :lang="l" :hreflang="l">{{ l === 'uk' ? 'Укр' : 'Eng' }}</RouterLink>
    </div>
    <RouterLink v-if="!admin" class="book" :to="{ name: 'booking', params: { locale }, query: { cabin: route.params.slug || route.query.cabin, from: route.query.from, to: route.query.to } }">{{ t('nav.book') }}</RouterLink>
  </header>

  <main><RouterView /></main>

  <footer class="foot" :class="{ plain: admin }">
    <div v-if="!admin" id="info" class="foot__info">
      <h2>{{ t('info.title') }}</h2>
      <dl>
        <div v-for="k in ['in', 'out', 'pay', 'cancel', 'address']" :key="k"><dt>{{ t(`info.${k}`) }}</dt><dd>{{ t(`info.${k}Value`) }}</dd></div>
        <div><dt>{{ t('info.phone') }}</dt><dd><a class="num" href="tel:+380340000000">+380 34 000 00 00</a></dd></div>
      </dl>
    </div>
    <div class="foot__wood">
      <p class="foot__demo">{{ t('demo') }}</p>
      <a class="link" :href="portfolio()">{{ t('back') }}</a>
      <button class="link" type="button" @click="setMotion(calm)">{{ calm ? t('motion.on') : t('motion.off') }}</button>
    </div>
  </footer>

  <div ref="veil" class="veil" aria-hidden="true" />
</template>

<style scoped>
.bar {
  position: fixed;
  inset: 0 0 auto;
  z-index: 20;
  display: flex;
  align-items: center;
  gap: 0.4rem 2rem;
  height: var(--bar);
  padding: 0 var(--edge);
  color: var(--spruce);
  transition: transform 0.6s var(--ease), background-color 0.4s, color 0.4s;
}
.bar.light { color: var(--fog); }
.bar.solid { background: var(--fog); color: var(--spruce); }
.bar.away { transform: translateY(-100%); }
.brand { font-size: 1.9rem; font-weight: 600; line-height: 1; letter-spacing: -0.02em; text-decoration: none; }
.links { display: flex; gap: 1.8rem; margin-left: auto; }
.links a, .book { display: flex; align-items: center; min-height: 44px; font-weight: 600; text-decoration: none; background: linear-gradient(currentColor, currentColor) 0 78% / 0 1.5px no-repeat; transition: background-size 0.5s var(--ease); }
.links a:hover, .book:hover { background-size: 100% 1.5px; }
.langs { display: flex; margin-left: auto; }
.links + .langs { margin-left: 0; }
.langs a { display: inline-grid; place-items: center; color: inherit; text-decoration: none; min-width: 44px; min-height: 44px; border: 0; background: none; font-size: 1rem; font-weight: 600; }
.langs a[aria-current] { text-decoration: underline; text-underline-offset: 0.35em; text-decoration-thickness: 1.5px; }

.foot { position: relative; overflow: hidden; background: linear-gradient(var(--fog), var(--mist)); }
.foot__info { display: grid; gap: clamp(2rem, 4vw, 3.5rem); padding: clamp(5rem, 11vw, 10rem) var(--edge) 0; }
.foot dl { display: grid; grid-template-columns: repeat(3, 1fr); gap: 2.2rem 2rem; }
.foot dt { color: var(--moss); font-weight: 600; }
.foot dd { font-size: clamp(1.3rem, 1.9vw, 1.7rem); line-height: 1.25; max-width: 20ch; }
/* The same forest the page started with. */
.foot__wood {
  display: grid;
  grid-template-columns: 1fr auto;
  align-items: end;
  gap: 0.6rem 2rem;
  align-content: end;
  min-height: 46vw;
  padding: 0 var(--edge) 1.4rem;
  background: url(/photos/trees.webp) 50% 100% / max(100%, 900px) auto no-repeat;
  color: var(--fog);
}
.foot__demo { max-width: 60ch; font-size: 1.05rem; text-shadow: 0 0 10px var(--night); }
.foot .link { font-size: 1.05rem; text-shadow: 0 0 10px var(--night); }
.foot.plain { background: var(--spruce); }
.foot.plain .foot__wood { min-height: 0; padding-top: 1.4rem; background: none; }

.veil { position: fixed; inset: 0; z-index: 50; visibility: hidden; opacity: 0; background: var(--fog); pointer-events: none; }
.calm .veil { display: none; }
@media (max-width: 860px) {
  .links { display: none; }
  .links + .langs { margin-left: auto; }
  .bar { gap: 0.8rem; }
  .foot dl { grid-template-columns: 1fr 1fr; }
  .foot dl > div:nth-child(n + 5) { grid-column: 1 / -1; }
  .foot dd { max-width: none; }
  .foot__wood { grid-template-columns: 1fr; min-height: 420px; background-image: url(/photos/trees-m.webp); }
  .foot .link { justify-self: start; }
}
</style>
