<script setup lang="ts">
import Message from "primevue/message";
import { computed } from "vue";
import {
  bonus,
  condition,
  title,
  other,
  roles,
  displayDate,
  endDate,
  missing,
  type Terms,
  type Business,
} from "./domain/terms.ts";
const props = defineProps<{ t: Terms; previous?: Terms }>();
const labels: Record<keyof Business, string> = {
  name: "Название",
  niche: "Сфера",
  product: "Продукт",
  mode: "Бонус",
  gift: "Подарок",
  discount: "Скидка, %",
  minimum: "Минимум, ₽",
  newOnly: "Только новым",
  area: "Район",
  booking: "Запись",
  issued: "Выдачи",
  limit: "Лимит",
};
function format(value: string | boolean) {
  return value === true
    ? "да"
    : value === false
      ? "нет"
      : value === "gift"
        ? "подарок"
        : value === "discount"
          ? "скидка"
          : value || "не указано";
}
const changes = computed(() => {
  const { previous: p, t } = props;
  if (!p) return [];
  const rows: string[] = [];
  for (const k of ["start", "zone"] as const)
    if (p[k] !== t[k])
      rows.push(
        (k === "start" ? "Старт" : "Часовой пояс") +
          " · " +
          p[k] +
          " → " +
          t[k],
      );
  for (const r of roles)
    for (const k of Object.keys(labels) as (keyof Business)[])
      if (t[r][k] !== p[r][k])
        rows.push(
          title(t[r]) +
            " · " +
            labels[k] +
            " · " +
            format(p[r][k]) +
            " → " +
            format(t[r][k]),
        );
  return rows;
});
</script>
<template>
  <div v-if="changes.length" class="sample">
    <b>Что изменилось</b>
    <div v-for="change in changes">{{ change }}</div>
  </div>
  <p>
    С {{ displayDate(t.start) }} по
    {{ displayDate(endDate(t.start)) }} включительно · {{ t.zone }}
  </p>
  <article v-for="r of roles" class="review">
    <h3>{{ title(t[other(r)]) }} выдаёт → {{ title(t[r]) }} принимает</h3>
    <p>
      {{ title(t[other(r)]) }} предложит бонус {{ t[other(r)].issued }} клиентам
      после покупки. Бонус за счёт «{{ title(t[r]) }}» —
      <b>{{ bonus(t[r]) }}</b>.
    </p>
    <p>{{ condition(t[r]) }}. Лимит приёма — {{ t[r].limit }}.</p>
    <small
      >{{ t[r].niche }} · {{ t[r].area || "Адрес пока не указан" }} ·
      {{ t[r].booking || "Запись пока не указана" }}</small
    >
  </article>
  <Message v-if="missing(t).length" severity="warn">
    До согласования нужно дополнить условия. {{ missing(t).join(". ") }}
  </Message>
  <small
    >Команда выдаёт сертификаты после покупки и проверяет код, право на бонус и
    лимит при приёме.</small
  >
</template>
