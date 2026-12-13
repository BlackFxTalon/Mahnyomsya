<script setup lang="ts">
import Message from "primevue/message";
import Fieldset from "primevue/fieldset";
import DatePicker from "primevue/datepicker";
import Select from "primevue/select";
import ToggleSwitch from "primevue/toggleswitch";
import Disclosure from "./Disclosure.vue";
import InputText from "primevue/inputtext";
import Button from "primevue/button";
import { business, presets } from "./data.ts";
import {
  roles,
  title,
  bonus,
  condition,
  other,
  zones,
  endDate,
  displayDate,
  termsSchema,
  type Terms,
} from "./domain/terms.ts";
import { parse } from "./domain/finance.ts";
const t = defineModel<Terms>({ required: true });
defineProps<{ draft: boolean }>();
function choose(index: number) {
  for (const [i, r] of roles.entries()) {
    const { niche, product, gift, minimum } = business(presets[index]?.[i]);
    Object.assign(t.value[r], { niche, product, gift, minimum, mode: "gift" });
  }
}
const ideas = [
  "Цветы дополняют подарок к празднику.",
  "Фитнес подходит тем, кто заботится о самочувствии.",
  "Фотограф помогает сохранить образ после визита.",
];
const minDate = new Date(2000, 0, 1);
const maxDate = new Date(2099, 11, 31);
function setStart(day: Date | (Date | null)[] | null | undefined) {
  if (Array.isArray(day)) return;
  const pad = (v: number) => String(v).padStart(2, "0");
  t.value.start = day
    ? [day.getFullYear(), pad(day.getMonth() + 1), pad(day.getDate())].join("-")
    : "";
}
</script>
<template>
  <section class="editor">
    <h2>{{ draft ? "С кем обменяемся подарками?" : "Изменить условия" }}</h2>
    <template v-if="draft"
      ><p>
        Выберите готовую пару или заполните обе стороны вручную. Все поля можно
        менять.
      </p>
      <div class="row presets">
        <Button
          variant="outlined"
          v-for="(pair, i) in presets"
          :key="i"
          :aria-pressed="pair[0][0] === t.A.niche && pair[1][0] === t.B.niche"
          @click="choose(i)"
        >
          {{ pair[0][0] }} × {{ pair[1][0] }}</Button
        ><Button variant="outlined" @click="choose(-1)">Другая пара</Button>
      </div>
      <Disclosure title="Как выбрать партнёра">
        <ul>
          <li v-for="idea in ideas">{{ idea }}</li>
        </ul>
        Если клиенту трудно объяснить связь, смените бонус или партнёра.
      </Disclosure></template
    >
    <div class="fields">
      <label
        >Первый день<DatePicker
          inputId="start"
          aria-label="Первый день"
          showIcon
          :manualInput="false"
          :modelValue="t.start ? new Date(t.start + 'T00:00:00') : null"
          @update:modelValue="setStart"
          :minDate="minDate"
          :maxDate="maxDate"
        /><small v-if="t.start"
          >По {{ displayDate(endDate(t.start)) }} включительно</small
        ></label
      >
      <label
        >Часовой пояс<Select
          v-model="t.zone"
          aria-label="Часовой пояс"
          :options="[...zones]"
      /></label>
    </div>
    <div class="pair">
      <Fieldset
        v-for="r of roles"
        :key="r"
        :legend="r === 'A' ? 'Автор' : 'Партнёр'"
      >
        <label
          >Название {{ r === "B" ? "(можно позже)" : ""
          }}<InputText maxlength="160" v-model="t[r].name"
        /></label>
        <label
          >Сфера деятельности<InputText maxlength="160" v-model="t[r].niche"
        /></label>
        <label
          >Основной продукт<InputText maxlength="160" v-model="t[r].product"
        /></label>
        <label
          >Вид бонуса<Select
            aria-label="Вид бонуса"
            v-model="t[r].mode"
            :options="[
              { name: 'Подарок', id: 'gift' },
              { name: 'Скидка', id: 'discount' },
            ]"
            optionLabel="name"
            optionValue="id"
        /></label>
        <label v-if="t[r].mode === 'gift'"
          >Подарок за счёт бизнеса<InputText
            maxlength="160"
            v-model="t[r].gift"
        /></label>
        <label v-else
          >Скидка, %<InputText
            inputmode="decimal"
            :invalid="parse(t[r].discount, 'percent') === null"
            v-model="t[r].discount"
        /></label>
        <label
          >Минимальная покупка, ₽<InputText
            inputmode="decimal"
            :invalid="parse(t[r].minimum) === null"
            v-model="t[r].minimum"
        /></label>
        <label class="check"
          ><ToggleSwitch
            aria-label="Только новым клиентам"
            v-model="t[r].newOnly"
          />
          Только новым клиентам</label
        >
        <label
          >Выдаст за 14 дней, человек<InputText
            inputmode="numeric"
            :invalid="!!t[r].issued && parse(t[r].issued, 'count') === null"
            v-model="t[r].issued"
        /></label>
        <label
          >Лимит приёма, покупок<InputText
            inputmode="numeric"
            :invalid="!!t[r].limit && parse(t[r].limit, 'count') === null"
            v-model="t[r].limit"
        /></label>
        <label
          >Адрес или район<InputText maxlength="160" v-model="t[r].area"
        /></label>
        <label
          >Как записаться<InputText maxlength="160" v-model="t[r].booking"
        /></label>
        <p class="sample">
          После покупки у «{{ title(t[other(r)]) }}» клиент получает от «{{
            title(t[r])
          }}» бонус «{{ bonus(t[r]) }}». {{ condition(t[r]) }}.
        </p>
      </Fieldset>
    </div>
    <Message v-if="!termsSchema.safeParse(t).success" severity="warn">
      Укажите название автора, обе сферы, дату, выдачи и лимиты целыми числами
      до миллиона. Для сумм допустимы значения от 0 до 10 млн ₽, для процентов
      от 0 до 100, до двух знаков после запятой.
    </Message>
  </section>
</template>
