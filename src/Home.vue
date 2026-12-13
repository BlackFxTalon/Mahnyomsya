<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { ArrowUpRight } from "@lucide/vue";
import Street from "./Street.vue";
import PaperClip from "./PaperClip.vue";
import { example } from "./data.ts";
const { terms } = example();
const lively = ref(false);
let interval: number, reset: number;
onMounted(() => {
  interval = window.setInterval(() => {
    if (document.hidden || document.querySelector(".help-dialog")) return;
    lively.value = true;
    reset = window.setTimeout(() => (lively.value = false), 1400);
  }, 15000);
});
onUnmounted(() => {
  clearInterval(interval);
  clearTimeout(reset);
});
</script>
<template>
  <main class="home" :class="{ lively }">
    <Street :terms="terms" role="A" home demo :forecasts="{}" />
    <PaperClip />
    <footer>
      <span>«Мята» и «Ирис» — вымышленные компании</span>
      <RouterLink to="/demo"
        >Попробовать на примере <ArrowUpRight aria-hidden="true"
      /></RouterLink>
    </footer>
  </main>
</template>
