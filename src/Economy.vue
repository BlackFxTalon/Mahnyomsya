<script setup lang="ts">
import Message from "primevue/message";
import SelectButton from "primevue/selectbutton";
import Disclosure from "./Disclosure.vue";
import PaperClip from "./PaperClip.vue";
import { vResultMotion } from "./resultMotion";
import InputText from "primevue/inputtext";
import Button from "primevue/button";
import { computed } from "vue";
import { receipt, imageUrl } from "./game/scene.ts";
import {
  calculate,
  parse,
  rub,
  pct,
  type Costs,
  type Forecast,
  type Mode,
} from "./domain/finance.ts";
import { title, other, type Terms, type Role } from "./domain/terms.ts";
const props = defineProps<{
  t: Terms;
  role: Role;
  demo: boolean;
  forecast: Forecast | null;
  editable: boolean;
}>();
const mode = defineModel<Mode>("mode", { required: true });
const discount = defineModel<string>("discount", { required: true });
const costs = defineModel<Costs>("costs", { required: true });
defineEmits(["apply"]);
const f = computed(() => props.forecast?.finance);
const business = computed(() => props.t[props.role]);
const diff = computed(() => {
  const gift = calculate(
    business.value,
    props.t[other(props.role)],
    costs.value,
    "gift",
  )?.finance;
  if (!gift || !f.value) return;
  return gift.result - f.value.result;
});
const fields: Record<keyof Costs, string> = {
  rate: "Доля первых оплат, %",
  ticket: "Чек до бонуса, ₽",
  variable: "Затраты без бонуса, ₽",
  gift: "Себестоимость подарка, ₽",
  fixed: "Разовые расходы, ₽",
};
</script>
<template>
  <section class="economy sheet">
    <PaperClip />
    <h2>
      Моя выгода
      <span v-if="business.name || business.niche"
        >· {{ title(business) }}</span
      >
    </h2>
    <small>{{
      demo
        ? "Вымышленный пример на 14 дней"
        : "Ваша оценка. Расходы сохраняются только в этом браузере."
    }}</small>
    <SelectButton
      class="modes"
      dataKey="id"
      aria-label="Вариант акции"
      v-model="mode"
      :allowEmpty="false"
      optionLabel="name"
      optionValue="id"
      :options="[
        ...(demo ? [{ name: 'Без акции', id: 'none' }] : []),
        {
          name: mode === 'discount' ? 'Вернуть подарок' : 'Подарок',
          id: 'gift',
        },
        {
          name:
            parse(discount, 'percent') === null
              ? 'Скидка'
              : 'Скидка ' + discount.trim() + '%',
          id: 'discount',
        },
      ]"
    />
    <label v-if="mode === 'discount'"
      >Для сравнения, %<InputText
        inputmode="decimal"
        v-model="discount"
        :invalid="parse(discount, 'percent') === null"
    /></label>
    <template v-if="mode === 'none'"
      ><strong class="amount">0 ₽</strong>Нет дополнительных покупок и расходов
      на запуск.</template
    >
    <template v-else>
      <template v-if="forecast && f">
        <div
          v-if="mode === 'discount' && diff !== undefined"
          class="comparison"
          :style="
            receipt ? { '--sheet': 'url(' + imageUrl(receipt) + ')' } : {}
          "
        >
          <div>
            Подарок<strong>{{ rub(f.result + diff) }}</strong
            ><small
              >{{ title(business) }} · 14 дней ·
              {{ forecast.visits }} покупок</small
            >
          </div>
          <div>
            Скидка {{ discount }}%<strong
              v-result-motion="f.result"
              class="amount"
              >{{ rub(f.result) }}</strong
            ><small
              >{{
                diff
                  ? "На " +
                    rub(Math.abs(diff)) +
                    (diff > 0 ? " меньше" : " больше")
                  : "Такой же результат"
              }}
              при том же числе покупок</small
            >
          </div>
        </div>
        <strong
          v-else
          v-result-motion="f.result"
          class="amount"
          :class="{ loss: f.result < 0 }"
          >{{ rub(f.result) }}</strong
        >
        <div>
          после расходов на акцию при {{ forecast.visits }} новых покупках
        </div>
        <Message severity="warn" v-if="forecast.capped">
          Лимит достигнут. Принято {{ forecast.visits }} из
          {{ forecast.potential }} возможных. За пределами лимита —
          {{ forecast.potential - forecast.visits }}.
        </Message>
        <Message severity="warn" v-if="f.margin < 0">
          Каждая покупка увеличивает убыток. Уменьшите стоимость бонуса.
        </Message>
        <p v-else-if="!f.margin">
          Маржа нулевая. Покупки не покрывают разовые расходы.
        </p>
        <Message severity="warn" v-else-if="!f.reachable">
          Окупаемость недостижима. Увеличьте лимит или число выдач до
          {{ f.threshold }}, либо сократите расходы.
        </Message>
        <template v-else>
          <p v-if="!f.fixed">
            Нет затрат на старт. Первая покупка принесёт прибыль.
          </p>
          <p v-else>
            Для окупаемости нужно
            <b>{{ f.threshold }} из {{ forecast.n }}</b> оплат ({{
              pct(f.conversion!)
            }}).
            {{
              f.firstProfit! > Math.min(forecast.n, forecast.limit)
                ? "При этом лимите можно только выйти в ноль."
                : "Первая прибыль с покупки № " + f.firstProfit + "."
            }}
          </p>
          <Message v-if="f.result < 0" severity="warn">
            {{
              forecast.visits + 1 === f.threshold
                ? "Ещё одна такая покупка покроет запуск."
                : "При этой конверсии расходы не окупятся."
            }}
          </Message>
          <p v-else-if="f.result === 0 && f.fixed">Вышли в ноль.</p>
        </template>
        <p v-if="mode === 'discount' && diff !== undefined" class="sample">
          Скидка стоит {{ rub(f.bonus) }} за визит. Разница с подарком —
          {{ rub(Math.abs(f.bonus - parse(costs.gift)!)) }} за покупку.
          Сравниваем при одинаковом количестве покупок.
        </p>
        <Disclosure title="Как посчитали">
          <p>
            {{ forecast.n }} выдач × {{ costs.rate }}% =
            {{ forecast.potential }} возможных покупок с округлением вниз. Лимит
            — {{ forecast.limit }}.
          </p>
          <p>
            С визита остаётся {{ rub(f.ticket) }} − {{ rub(f.variable) }} −
            {{ rub(f.bonus) }} = {{ rub(f.margin) }}.
          </p>
          <p>
            Выручка {{ rub(f.revenue) }}. Маржа {{ rub(f.gross) }} − запуск
            {{ rub(f.fixed) }} = {{ rub(f.result) }}.
          </p>
        </Disclosure></template
      >
      <p v-else>
        Для расчёта заполните выдачи партнёра, свой лимит и расходы. Поделиться
        предложением можно и без расчёта.
      </p>
      <small
        >Все покупки считаем дополнительными при свободной мощности. Результат
        идёт на постоянные расходы и прибыль. Будущие и замещённые продажи не
        учтены.</small
      >
      <div class="fields">
        <template v-for="(label, key) in fields">
          <label v-if="key !== 'gift' || mode === 'gift'"
            ><span>{{ label }}</span
            ><InputText
              v-model="costs[key]"
              inputmode="decimal"
              :invalid="
                !!costs[key] &&
                parse(costs[key], key === 'rate' ? 'percent' : 'money') === null
              "
            />
            <small v-if="key === 'variable'"
              >Закупка, материалы, оплата работы</small
            ><small v-if="key === 'rate'"
              >Ваше предположение, 0–100</small
            ></label
          >
        </template>
      </div>
      <small
        >Неизвестные суммы оставьте пустыми. Допустимо до 10 млн ₽ с точностью
        до копейки.</small
      >
      <Button
        v-if="
          editable &&
          (business.mode !== mode ||
            (mode === 'discount' && business.discount !== discount))
        "
        variant="outlined"
        class="secondary-action"
        @click="$emit('apply')"
      >
        Предложить этот вариант
      </Button>
    </template>
  </section>
</template>
