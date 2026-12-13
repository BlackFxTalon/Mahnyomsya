<script setup lang="ts">
import { Printer } from "@lucide/vue";
import Button from "primevue/button";
import { ref, watch } from "vue";
import { displayDate, endDate, type Gift } from "./domain/terms.ts";
import QRCode from "qrcode";
const props = defineProps<{
  gift: Gift;
  demo: boolean;
  standalone?: boolean;
}>();
const qr = ref(""),
  url = ref("");
watch(
  () => props.gift.publicId,
  async (id) => {
    url.value = import.meta.env.MODE === "pages"
      ? location.origin + import.meta.env.BASE_URL + "#/demo"
      : location.origin + "/gift/" + id;
    qr.value = await QRCode.toDataURL(url.value, {
      width: 320,
      errorCorrectionLevel: "M",
    });
  },
  { immediate: true },
);
function print() {
  document.body.dataset.print = props.gift.publicId;
  document
    .querySelectorAll(".certificate")
    .forEach((el) =>
      el.classList.toggle("printed", el.id === props.gift.publicId),
    );
  window.print();
  delete document.body.dataset.print;
}
</script>
<template>
  <article class="certificate sheet" :id="gift.publicId">
    <header>
      <div class="stamp"><strong>14</strong> дней</div>
      <div class="gift-brand">Махнёмся?</div>
      <b>{{ demo ? "Демо, подарок не действует" : gift.status }}</b>
    </header>
    <component :is="standalone ? 'h1' : 'h3'" class="gift-title">{{
      gift.offer
    }}</component>
    <p>
      Выдаёт «{{ gift.issuer }}» · принимает и оплачивает «{{ gift.receiver }}»
    </p>
    <p>
      {{ gift.condition }}. Всего доступно {{ gift.limit }} покупок с бонусом.
    </p>
    <p>{{ gift.area }} · {{ gift.booking }}</p>
    <b
      >{{ displayDate(gift.start) }} —
      {{ displayDate(endDate(gift.start)) }} включительно</b
    >
    <small>{{ gift.zone }}</small>
    <div class="gift-stub">
      <a :href="url" target="_blank" rel="noopener"
        ><img v-if="qr" :src="qr" alt="QR с условиями подарка"
      /></a>
      <div>
        <strong class="code">{{ gift.code }}</strong>
        <small
          >Покажите код сотруднику. Наличие свободных мест уточняйте при
          записи.</small
        >
      </div>
    </div>
    <Button class="primary" @click="print"
      ><Printer aria-hidden="true" />Печать или PDF</Button
    >
  </article>
</template>
