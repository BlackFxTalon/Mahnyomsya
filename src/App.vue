<script setup lang="ts">
import { defineAsyncComponent } from "vue";
const Dialog = defineAsyncComponent(() => import("primevue/dialog"));
import { ArrowUpRight, CircleHelp } from "@lucide/vue";
import Button from "primevue/button";
import { ref } from "vue";
const help = ref(false);
</script>
<template>
  <nav
    v-if="$route.name !== 'public'"
    class="ticket-nav"
    :class="{ compact: $route.path !== '/' }"
  >
    <RouterLink to="/" class="brand">
      <svg
        viewBox="0 0 106 76"
        aria-hidden="true"
        stroke="currentColor"
        stroke-width="4.5"
      >
        <defs>
          <path
            id="coupon"
            d="M5 0H63Q68 0 68 5V15C58 15 58 29 68 29V39Q68 44 63 44H5Q0 44 0 39V29C10 29 10 15 0 15V5Q0 0 5 0Z"
          />
        </defs>
        <g>
          <use
            href="#coupon"
            transform="translate(40 14) rotate(16)"
            fill="#ff8522"
          />
        </g>
        <g>
          <use
            href="#coupon"
            transform="translate(4 28) rotate(-21)"
            fill="#af71dd"
          />
        </g></svg
      >Махнёмся?</RouterLink
    ><Button variant="outlined" class="secondary-action" @click="help = true"
      ><CircleHelp aria-hidden="true" />Как это работает</Button
    >
    <RouterLink
      v-if="$route.path === '/' || $route.path === '/demo'"
      class="create-action"
      to="/new"
    >
      Создать акцию <ArrowUpRight aria-hidden="true" />
    </RouterLink>
    <RouterLink
      v-else-if="$route.path === '/new'"
      class="create-action"
      to="/demo"
    >
      Пример акции <ArrowUpRight aria-hidden="true" />
    </RouterLink>
  </nav>
  <RouterView :key="$route.path" />
  <Dialog
    v-if="$route.name !== 'public'"
    v-model:visible="help"
    modal
    header="Как это работает"
    class="help-dialog"
  >
    <p>
      1. Придумайте два бонуса. Вы вручаете клиентам подарок партнёра, он
      предлагает ваш.
    </p>
    <p>
      2. Проверьте стоимость своего бонуса в расчёте. Эти данные останутся в
      браузере.
    </p>
    <p>
      3. Передайте партнёру приглашение. Он может ограничить число визитов или
      дополнить условия. После подтверждения одной версии вы оба получите
      сертификаты и таблицу.
    </p>
    <Button class="primary" @click="help = false">Понятно</Button>
  </Dialog>
</template>
