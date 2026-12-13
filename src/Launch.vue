<script setup lang="ts">
import Button from "primevue/button";
import type { Gift } from "./domain/terms.ts";
import Copy from "./Copy.vue";
import Certificate from "./Certificate.vue";
defineProps<{ gifts: Gift[]; demo: boolean }>();
const csv =
  "data:text/csv;charset=utf-8," +
  encodeURIComponent(
    "\ufeffДата;Направление;Выдано;Впервые оплатили;Сумма покупок;Затраты на покупки;Расходы на бонусы;Комментарий без личных данных\r\n",
  );
</script>
<template>
  <section class="launch">
    <h2>Комплект для запуска</h2>
    <p>
      До старта проверьте QR и объясните условия сотрудникам. На 7-й день
      сравните выдачи с оплатами. Через 14 дней подведите итог отдельно по
      направлениям.
    </p>
    <p>
      Код общий. Персонал проверяет визиты и лимит вручную. Сканирование не
      считается покупкой.
    </p>
    <Button variant="outlined" as="a" :href="csv" download="учёт.csv"
      >Скачать CSV</Button
    >
    <div class="pair">
      <div v-for="g in gifts" :key="g.publicId">
        <Certificate :gift="g" :demo="demo" />
        <Copy
          label="Скопировать фразу для выдачи"
          :value="
            'Спасибо за покупку! У нашего партнёра «' +
            g.receiver +
            '» для вас бонус — ' +
            g.offer +
            '. ' +
            g.condition +
            '. Покажите код ' +
            g.code +
            ' при записи. ' +
            g.booking +
            '.'
          "
        />
        <Copy
          label="Скопировать инструкцию"
          :value="
            'Проверьте код ' +
            g.code +
            ', даты, условия и первый визит по истории продаж. Сверьте с журналом лимит ' +
            g.limit +
            ' и повторное использование. После оплаты запишите сумму и направление в CSV без личных данных. При споре обратитесь к администратору «' +
            g.receiver +
            '».'
          "
        />
      </div>
    </div>
  </section>
</template>
