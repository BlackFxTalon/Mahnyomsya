<script setup lang="ts">
import Accordion from "primevue/accordion";
import AccordionPanel from "primevue/accordionpanel";
import AccordionHeader from "primevue/accordionheader";
import AccordionContent from "primevue/accordioncontent";
defineProps<{ title: string; open?: boolean }>();
</script>
<template>
  <Accordion :value="open ? 'info' : undefined">
    <AccordionPanel value="info">
      <AccordionHeader>{{ title }}</AccordionHeader>
      <AccordionContent><slot /></AccordionContent>
    </AccordionPanel>
  </Accordion>
</template>
