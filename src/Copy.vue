<script setup lang="ts">
import Textarea from "primevue/textarea";
import { Copy, Check } from "@lucide/vue";
import { watch } from "vue";
import Button from "primevue/button";
import { ref } from "vue";
const props = defineProps<{ value: string; label: string; secret?: boolean }>();
const state = ref(""),
  area = ref<{ $el: HTMLTextAreaElement }>();
watch(
  () => props.value,
  () => {
    state.value = "";
  },
);
async function copyText() {
  try {
    await navigator.clipboard.writeText(props.value);
    state.value = "Скопировано";
  } catch {
    state.value = "Выделенный текст можно скопировать вручную.";
    area.value?.$el.focus();
    area.value?.$el.select();
  }
}
</script>
<template>
  <div class="copy">
    <Textarea
      readonly
      ref="area"
      :aria-label="label"
      :modelValue="value"
      @focus="area?.$el.select()"
      :rows="secret ? 2 : 3"
    ></Textarea
    ><Button variant="outlined" @click="copyText"
      ><component
        :is="state === 'Скопировано' ? Check : Copy"
        aria-hidden="true"
      />{{ label }}</Button
    >
    <small role="status">{{ state }}</small>
  </div>
</template>
