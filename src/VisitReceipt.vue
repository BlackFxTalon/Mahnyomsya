<script setup lang="ts">
import { receipt, imageUrl } from "./game/scene.ts";
import { example, exampleCosts } from "./data.ts";
import { calculate, rub } from "./domain/finance.ts";
import { other, type Role } from "./domain/terms.ts";
const { receiver } = defineProps<{ receiver: Role }>();
const { terms } = example();
const costs = exampleCosts();
const visit = calculate(
  terms[receiver],
  terms[other(receiver)],
  costs[receiver],
)!.finance!;
</script>
<template>
  <div
    class="receipt"
    :style="
      receipt ? { backgroundImage: 'url(' + imageUrl(receipt) + ')' } : {}
    "
  >
    <h3>{{ terms[receiver].name }} · Один визит</h3>
    <div>
      {{ receiver === "A" ? "Маникюр" : "Букет" }}
      <b>{{ rub(visit.ticket) }}</b>
    </div>
    <div>
      Переменные затраты <b>−{{ rub(visit.variable) }}</b>
    </div>
    <div>
      {{ receiver === "A" ? "SPA-уход" : "Доставка" }}
      <b>−{{ rub(visit.bonus) }}</b>
    </div>
    <strong>{{ rub(visit.margin) }} с визита</strong>
    <small>До разовых расходов</small>
  </div>
</template>
