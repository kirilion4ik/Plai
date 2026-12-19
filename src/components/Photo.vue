<script setup>
import { t } from '../app.js'

// Fills the box it is put in. `move` lets the picture drift inside the frame while the page scrolls.
defineProps({ name: { type: String, required: true }, sizes: { type: String, default: '100vw' }, at: { type: String, default: '50% 50%' }, eager: Boolean, move: Boolean })
</script>

<template>
  <span class="photo" :data-photo="move ? '' : null">
    <picture><source media="(max-width: 860px)" :srcset="`/photos/${name}-m.webp`" /><img
      :src="`/photos/${name}.webp`" :srcset="`/photos/${name}-m.webp 900w, /photos/${name}.webp 1800w`" :sizes="sizes" :alt="t('photos')[name] || ''"
      :loading="eager ? 'eager' : 'lazy'" :fetchpriority="eager ? 'high' : null" decoding="async" :style="{ objectPosition: at }"
    /></picture>
  </span>
</template>

<style scoped>
.photo { display: block; overflow: hidden; background: var(--mist); }
picture { display: contents; }
.photo img { width: 100%; height: 100%; object-fit: cover; }
</style>
