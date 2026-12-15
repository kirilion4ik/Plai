<script setup>
import { onMounted, ref } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { api, day, errorText, loadShop, locale, money, nightsOf, nightsText, t, tr } from '../app.js'
import Photo from '../components/Photo.vue'

const route = useRoute()
const stay = ref(null)
const error = ref('')
const asking = ref(false)
const busy = ref(false)

async function load() {
  error.value = ''
  try {
    stay.value = await api(`/stays/${route.params.token}`)
  } catch (e) {
    error.value = e.status === 404 ? t('stay.missing') : errorText(e)
  }
}
async function cancel() {
  busy.value = true
  error.value = ''
  try {
    await api(`/stays/${route.params.token}/cancel`, { method: 'POST', body: {} })
    loadShop()
    await load()
  } catch (e) {
    error.value = errorText(e)
  }
  asking.value = busy.value = false
}
onMounted(load)
</script>

<template>
  <section class="stay dark">
    <Photo v-if="stay" :name="`${stay.cabin}-1`" :at="stay.cabin === 'smereka' ? '50% 70%' : '42% 50%'" eager />
    <div class="box">
      <template v-if="stay">
        <h1>{{ t(`stay.${stay.status}`) }}</h1>
        <p class="what num">
          {{ tr(stay, 'cabin') }}{{ stay.tub ? ` ${t('stay.tub')}` : '' }}<br />
          {{ day(stay.date_from) }} – {{ day(stay.date_to) }}, {{ nightsText(nightsOf(stay.date_from, stay.date_to)) }}<br />
          {{ t('stay.total', { price: money(stay.price) }) }}
        </p>
        <dl v-if="stay.status === 'booked'" class="num">
          <div><dt>{{ t('info.in') }}</dt><dd>{{ t('info.inValue') }}</dd></div>
          <div><dt>{{ t('info.out') }}</dt><dd>{{ t('info.outValue') }}</dd></div>
          <div><dt>{{ t('info.address') }}</dt><dd>{{ t('info.addressValue') }}</dd></div>
        </dl>
        <p v-if="stay.status === 'booked'">{{ t('stay.keep') }}</p>
        <p v-if="error" class="error" role="alert">{{ error }}</p>
        <div v-if="stay.can_cancel" class="act">
          <button v-if="!asking" class="btn btn--quiet" type="button" @click="asking = true">{{ t('stay.cancel') }}</button>
          <template v-else>
            <p>{{ t('stay.sure') }}</p>
            <button class="btn" type="button" @click="asking = false">{{ t('stay.no') }}</button>
            <button class="btn btn--quiet" type="button" :disabled="busy" @click="cancel">{{ t('stay.yes') }}</button>
          </template>
        </div>
        <RouterLink v-else class="btn" :to="{ name: 'booking', params: { locale } }">{{ t('stay.again') }}</RouterLink>
      </template>
      <template v-else-if="error">
        <p class="what" role="alert">{{ error }}</p>
        <div class="act"><button class="btn" type="button" @click="load">{{ t('retry') }}</button></div>
      </template>
      <p v-else>{{ t('loading') }}</p>
    </div>
  </section>
</template>

<style scoped>
.stay { position: relative; display: grid; align-items: end; min-height: 100svh; padding: calc(var(--bar) + 30svh) var(--edge) clamp(2.5rem, 7svh, 5rem); background: var(--night); isolation: isolate; }
.stay > .photo { position: absolute; inset: 0; z-index: -2; background: var(--night); }
.stay::before { content: ''; position: absolute; inset: 0; z-index: -1; background: linear-gradient(rgb(7 13 11 / 0.75), rgb(7 13 11 / 0.1) 24%, rgb(7 13 11 / 0.72) 52%, rgb(7 13 11 / 0.94) 75%); }
.box { display: grid; justify-items: start; gap: 1.3rem; max-width: 60rem; }
h1 { font-size: clamp(3rem, 8.5vw, 7.5rem); font-weight: 200; letter-spacing: -0.04em; }
.what { font-size: clamp(1.3rem, 2vw, 1.8rem); line-height: 1.4; }
dl { display: flex; flex-wrap: wrap; gap: 0.8rem 2.5rem; }
dt { color: var(--haze); }
.act { display: flex; flex-wrap: wrap; align-items: center; gap: 0.8rem 1rem; }
.act p { width: 100%; font-size: 1.3rem; }
</style>
