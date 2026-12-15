import { createApp } from 'vue'
import { createRouter, createWebHistory, RouterView } from 'vue-router'
import { LOCALES, calm, fog, loadShop, locale, t } from './app.js'
import App from './App.vue'
import '@fontsource-variable/ysabeau-office'
import './styles.css'

// `dark` pages open with a dark photo, so the header starts light.
const children = [
  { path: '', name: 'home', component: () => import('./views/HomeView.vue') },
  { path: 'cabins/:slug', name: 'cabin', component: () => import('./views/CabinView.vue'), meta: { dark: true } },
  { path: 'booking', name: 'booking', component: () => import('./views/BookingView.vue') },
  { path: 'stay/:token', name: 'stay', component: () => import('./views/StayView.vue'), meta: { dark: true, hidden: true } },
  { path: 'admin', name: 'admin', component: () => import('./views/AdminView.vue'), meta: { hidden: true } },
  { path: ':rest(.*)*', name: 'lost', component: () => import('./views/LostView.vue'), meta: { dark: true, hidden: true } }
]
const first = () => localStorage.getItem('plai_locale') || (/^(uk|ru)/.test(navigator.language) ? 'uk' : 'en')

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', redirect: () => `/${LOCALES.includes(first()) ? first() : 'uk'}` },
    { path: '/:locale(uk|en)', component: RouterView, children },
    { path: '/:rest(.*)*', redirect: (to) => `/uk/${to.params.rest.join('/')}` }
  ],
  scrollBehavior(to, from, saved) {
    if (saved) return saved
    if (to.hash) return new Promise((r) => setTimeout(() => r({ el: to.hash, behavior: calm ? 'auto' : 'smooth' }), to.name === from.name ? 0 : 700))
    return to.name === from.name && to.params.slug === from.params.slug ? undefined : { top: 0 }
  }
})
router.beforeEach(async (to, from) => {
  if (from.name && (to.name !== from.name || to.params.slug !== from.params.slug)) await fog.cover()
  locale.value = to.params.locale
})
router.onError(() => fog.clear())
router.afterEach((to) => {
  localStorage.setItem('plai_locale', locale.value)
  document.documentElement.lang = locale.value
  if (to.name !== 'cabin') document.title = t(`seo.${to.name}`)
  document.querySelector('meta[name=description]').content = t('seo.description')
  const robots = document.querySelector('meta[name=robots]')
  if (to.meta.hidden && !robots) document.head.append(Object.assign(document.createElement('meta'), { name: 'robots', content: 'noindex' }))
  else if (!to.meta.hidden) robots?.remove()
  requestAnimationFrame(() => fog.clear())
})

loadShop()
createApp(App).use(router).mount('#app')
