import { createApp } from 'vue'
import { createRouter, createWebHistory, RouterView } from 'vue-router'
import { calm, fog, loadShop, locale, t } from './app.js'
import { head, settle, shown, start } from './page.js'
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

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', redirect: '/uk' }, // on the site itself the Worker picks the language
    { path: '/:locale(uk|en)', component: RouterView, children },
    { path: '/:rest(.*)*', redirect: (to) => `/uk/${to.params.rest.join('/')}` }
  ],
  async scrollBehavior(to, from, saved) {
    await shown
    if (saved) return saved
    const same = to.name === from.name && to.params.slug === from.params.slug
    if (to !== from && same && to.hash === from.hash) return
    if (to.hash) return new Promise((r) => setTimeout(() => r({ el: to.hash, behavior: calm ? 'auto' : 'smooth' }), to.name === from.name ? 0 : 700))
    return same ? undefined : { top: 0 }
  }
})
router.beforeEach(async (to, from) => {
  if (from.name && (to.name !== from.name || to.params.slug !== from.params.slug)) await fog.cover()
  locale.value = to.params.locale
})
router.onError((e, to) => { fog.clear(); window.broken(to.fullPath) })
router.afterEach((to, from) => {
  document.cookie = `lang=${locale.value};path=/;max-age=31536000;samesite=lax`
  if (to.name !== 'cabin') head({ path: to.path, locale: locale.value, title: t(`seo.${to.name}`), text: t(`seo.${to.name}Text`, {}, t('seo.description')), site: t('brand'), hidden: to.meta.hidden })
  requestAnimationFrame(() => fog.clear())
  settle(to, from, to.name === from.name && to.params.slug === from.params.slug)
})

start(createApp(App), router, loadShop())
