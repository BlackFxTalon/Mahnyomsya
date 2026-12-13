<script setup lang="ts">
import Button from "primevue/button";
import { ref } from "vue";
import { api } from "./client.ts";
import { demoGifts, example } from "./data.ts";
import type { Gift } from "./domain/terms.ts";
import Certificate from "./Certificate.vue";
const props = defineProps<{ id: string }>();
const demo = /^demo-[AB]$/.test(props.id);
const gift = ref<Gift>(),
  failed = ref(false);
async function load() {
  failed.value = false;
  try {
    gift.value = demo
      ? demoGifts(example().terms).find((g) => g.publicId === props.id)
      : await api<Gift>("gifts/" + props.id);
  } catch {
    failed.value = true;
  }
}
load();
</script>
<template>
  <main class="narrow gift-page">
    <Certificate v-if="gift" :gift="gift" :demo="demo" standalone />
    <section v-else-if="failed" class="gift-status sheet" role="alert">
      <h1>Не удалось открыть подарок</h1>
      <p>Проверьте ссылку и подключение к интернету.</p>
      <Button class="primary" @click="load">Повторить</Button>
    </section>
    <p v-else class="gift-status" role="status">Загрузка…</p>
  </main>
</template>
<style scoped>
.gift-status {
  margin: clamp(32px, 12vh, 120px) auto;
  text-align: center;
}
.gift-status p {
  margin-bottom: 24px;
}
</style>
