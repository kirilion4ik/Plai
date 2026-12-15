<script setup>
import { RouterLink } from 'vue-router'
import { locale, t } from '../app.js'
import Photo from '../components/Photo.vue'
</script>

<template>
  <section class="lost dark">
    <Photo name="lost" at="50% 60%" eager />
    <div>
      <h1>{{ t('lost.title') }}</h1>
      <p>{{ t('lost.text') }}</p>
      <RouterLink class="btn" :to="{ name: 'home', params: { locale } }">{{ t('lost.home') }}</RouterLink>
    </div>
  </section>
</template>

<style scoped>
.lost { position: relative; display: grid; align-items: end; min-height: 100svh; padding: var(--bar) var(--edge) clamp(2.5rem, 8svh, 5rem); isolation: isolate; }
.photo { position: absolute; inset: 0; z-index: -2; }
.lost::before { content: ''; position: absolute; inset: 0; z-index: -1; background: linear-gradient(rgb(7 13 11 / 0.55), transparent 30%, rgb(7 13 11 / 0.8)); }
.lost div { display: grid; justify-items: start; gap: 1.2rem; }
h1 { font-weight: 300; font-size: clamp(3rem, 8vw, 7rem); max-width: 12ch; }
</style>
