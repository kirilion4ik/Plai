<script setup>
import { ref } from 'vue'
import { RouterLink } from 'vue-router'
import { locale, money, t, tr, useReveal } from '../app.js'
import Photo from './Photo.vue'

defineProps({ cabin: { type: Object, required: true } })
const root = ref(null)
useReveal(root)
// Each house has its own composition; the second photo is the one that sits on top.
const PICTURES = { vatra: ['vatra-2', 'vatra-3'], smereka: ['smereka-1', 'smereka-2'], tysha: ['tysha-1', 'tysha-2'] }
</script>

<template>
  <article ref="root" class="spread" :class="cabin.slug">
    <Photo class="big" :name="PICTURES[cabin.slug][0]" move :at="cabin.slug === 'smereka' ? '50% 70%' : '50% 60%'" />
    <Photo class="small" :name="PICTURES[cabin.slug][1]" move sizes="(max-width: 860px) 60vw, 30vw" />
    <div class="text">
        <h3 data-rise>{{ tr(cabin, 'name') }}</h3>
        <p class="line" data-rise>{{ tr(cabin, 'line') }}</p>
        <p class="facts num" data-rise>{{ t('cabins.guests', { n: cabin.guests }) }}, {{ t('cabins.night', { price: money(cabin.price) }) }}</p>
        <RouterLink class="btn" :to="{ name: 'home', params: { locale }, query: { cabin: cabin.slug }, hash: '#dates' }">{{ t('hero.cta') }}<span class="hidden">: {{ tr(cabin, 'name') }}</span></RouterLink>
    </div>
    <RouterLink class="cover" :to="{ name: 'cabin', params: { locale, slug: cabin.slug } }" :aria-label="t('cabins.open', { name: tr(cabin, 'name') })" />
  </article>
</template>

<style scoped>
.spread { position: relative; display: grid; grid-template-columns: repeat(12, 1fr); column-gap: 1.5rem; }
/* The whole card opens the house, the button on top of it goes to the calendar */
.cover { position: absolute; inset: 0; z-index: 3; }
.btn { position: relative; z-index: 4; justify-self: start; margin-top: 0.8rem; }
.text { position: relative; display: grid; align-content: start; gap: 0.5rem; }
h3 { font-size: clamp(3.4rem, 8.5vw, 8rem); font-weight: 300; line-height: 0.95; letter-spacing: -0.035em; padding-bottom: 0.14em; }
.line { font-size: clamp(1.3rem, 1.9vw, 1.7rem); line-height: 1.25; max-width: 22ch; }
.facts { font-weight: 600; }
.small { z-index: 1; }

/* wide room, the name hangs on its lower edge */
.vatra .big { grid-area: 1 / 1 / 2 / 10; height: min(88svh, 62vw); }
.vatra .small { grid-area: 1 / 9 / 2 / 13; align-self: end; aspect-ratio: 4 / 5; margin: 0 var(--edge) -7vw 0; }
.vatra .text { grid-area: 2 / 1 / 3 / 9; padding: 2rem 0 0 var(--edge); }

/* tall winter night on the right */
.smereka .big { grid-area: 1 / 7 / 3 / 13; height: min(118svh, 74vw); }
.smereka .small { grid-area: 2 / 4 / 3 / 8; align-self: end; aspect-ratio: 3 / 4; margin-bottom: 5vw; }
.smereka .text { grid-area: 1 / 1 / 2 / 7; padding: 8vw 0 3rem var(--edge); }

/* the whole screen goes dark, only the window is lit */
.tysha { color: var(--fog); background: var(--night); }
.tysha .big { grid-area: 2 / 1 / 3 / 13; height: max(92svh, 58vw); margin-top: -4vw; background: none; mask-image: linear-gradient(transparent, #000 22%); }
.tysha .text { grid-area: 1 / 1 / 2 / 13; padding: clamp(5rem, 8vw, 9rem) var(--edge) 0; }
.tysha .small { grid-area: 3 / 7 / 4 / 13; aspect-ratio: 3 / 2; margin: -9vw var(--edge) 0 0; }

@media (max-width: 860px) {
  .spread { column-gap: 0; }
  .vatra .big, .smereka .big { grid-area: 1 / 1 / 2 / 13; height: auto; aspect-ratio: 4 / 5; }
  .vatra .small, .smereka .small { grid-area: 2 / 6 / 3 / 13; aspect-ratio: 4 / 3; margin: -16vw var(--edge) 0 0; }
  .smereka .small { grid-area: 2 / 1 / 3 / 7; aspect-ratio: 3 / 4; margin: -22vw 0 0 var(--edge); }
  .vatra .text, .smereka .text { grid-area: 3 / 1 / 4 / 13; padding: 1.4rem var(--edge) 0; }
  .tysha .big { height: 76svh; }
  .tysha .small { grid-area: 3 / 2 / 4 / 13; margin-top: -14vw; }
}
</style>
