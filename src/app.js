import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import uk from './locales/uk.json'
import en from './locales/en.json'

gsap.registerPlugin(ScrollTrigger)
ScrollTrigger.config({ ignoreMobileResize: true })
export { gsap, ScrollTrigger }

// ---------- language

const texts = { uk, en }
export const LOCALES = ['uk', 'en']
export const locale = ref('uk')
export function t(key, vars = {}, other = key) {
  const s = key.split('.').reduce((o, k) => o?.[k], texts[locale.value])
  return typeof s === 'string' ? s.replace(/\{(\w+)\}/g, (_, k) => vars[k]) : s ?? other
}
export const tr = (row, field) => row?.[`${field}_${locale.value}`] ?? ''
const tag = computed(() => (locale.value === 'uk' ? 'uk-UA' : 'en-GB'))
export const money = (n) => `${new Intl.NumberFormat(tag.value).format(n)} ₴`
export const nightsText = (n) => t(`nights.${new Intl.PluralRules(tag.value).select(n)}`, { n })

// ---------- dates are plain YYYY-MM-DD strings

export const addDays = (date, n) => new Date(Date.parse(`${date}T00:00Z`) + n * 864e5).toISOString().slice(0, 10)
export const nightsOf = (from, to) => (from && to ? Math.round((Date.parse(to) - Date.parse(from)) / 864e5) : 0)
export const day = (date, options = { day: 'numeric', month: 'long' }) =>
  new Intl.DateTimeFormat(tag.value, { ...options, timeZone: 'UTC' }).format(new Date(`${date}T00:00Z`))

// ---------- api

export async function api(path, { method = 'GET', body } = {}) {
  let res
  let data = null
  try {
    res = await fetch(`/api${path}`, { method, headers: body ? { 'content-type': 'application/json' } : {}, body: body && JSON.stringify(body) })
    data = await res.json()
  } catch {}
  if (!res?.ok || !data) throw Object.assign(new Error(data?.error || 'network'), { status: res?.status, fields: data?.fields })
  return data
}
export const errorText = (e) => t(`errors.${uk.errors[e.message] ? e.message : 'server_error'}`)

export const shop = reactive({ state: 'loading', cabins: [], today: '', last: '', maxNights: 14, tub: 0 })
export async function loadShop() {
  if (!shop.cabins.length) shop.state = 'loading'
  try {
    Object.assign(shop, await api('/shop'), { state: 'ready' })
  } catch {
    if (!shop.cabins.length) shop.state = 'error'
  }
}

// ---------- motion: the system setting decides until the visitor uses the switch. index.html reads both before the first paint.

const KEY = 'plai_motion'
const asked = new URLSearchParams(location.search).get('motion')
if (asked === 'on' || asked === 'off') localStorage.setItem(KEY, asked)
export const calm = document.documentElement.classList.contains('calm')
export const hushed = calm && !localStorage.getItem(KEY) // off only because of the system
export function setMotion(on) {
  localStorage.setItem(KEY, on ? 'on' : 'off')
  const url = new URL(location.href)
  url.searchParams.delete('motion')
  history.replaceState(history.state, '', url)
  location.reload()
}

// ---------- way back to the portfolio

export const portfolio = () => `https://kirilion${import.meta.env.VITE_COPY ?? ''}.kirilion4ik0608.workers.dev/${locale.value}#plai`

// Photos open like a curtain and drift inside their frames, text rises. `key` re-runs it when the content is replaced.
// A nested component mounts first and takes its own elements, the page skips them.
const taken = new WeakSet()
export function useReveal(root, key) {
  if (calm) return
  let ctx
  const start = () => {
    ctx?.revert()
    if (!root.value) return
    const own = (selector) => [...root.value.querySelectorAll(selector)].filter((el) => !taken.has(el) && taken.add(el))
    ctx = gsap.context(() => {
      own('[data-photo]').forEach((el) => {
        const img = el.querySelector('img')
        gsap.fromTo(img, { yPercent: -7, scale: 1.16 }, { yPercent: 7, scale: 1.16, ease: 'none', scrollTrigger: { trigger: el, start: 'clamp(top bottom)', end: 'bottom top', scrub: true } })
        if (el.getBoundingClientRect().top > innerHeight) gsap.from(el, { clipPath: 'inset(22% 14% 22% 14%)', duration: 1.5, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 88%' } })
      })
      own('[data-rise]').forEach((el) => gsap.from(el, { y: 46, autoAlpha: 0, duration: 1.2, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 92%' } }))
    }, root.value)
  }
  onMounted(start)
  if (key) watch(key, () => nextTick(start))
  onBeforeUnmount(() => ctx?.revert())
}

// Page change: fog covers the old page and clears over the new one.
export const fog = {
  el: null,
  on: false,
  async cover() {
    if (calm || !fog.el || fog.on) return
    fog.on = true
    // The race keeps navigation alive in a background tab, where frames do not run.
    await Promise.race([gsap.to(fog.el, { autoAlpha: 1, duration: 0.35, ease: 'power2.out' }), new Promise((r) => setTimeout(r, 600))])
  },
  clear() {
    if (!fog.on) return
    fog.on = false
    gsap.to(fog.el, { autoAlpha: 0, duration: 0.7, delay: 0.1, ease: 'power2.inOut', overwrite: true })
  }
}
