import { definePreset } from "@primeuix/themes";
import Aura from "@primeuix/themes/aura";

export const exchangeAura = definePreset(Aura, {
  semantic: {
    transitionDuration: "0.16s",
    primary: {
      50: "#f7f2ff",
      100: "#ece4ff",
      200: "#d7c7fa",
      300: "#c5a3ea",
      400: "#b079d5",
      500: "#9156b1",
      600: "#744091",
      700: "#52265f",
      800: "#421a49",
      900: "#321136",
      950: "#220b27",
    },
    formField: { borderRadius: "8px" },
    colorScheme: {
      light: {
        primary: {
          color: "{primary.700}",
          hoverColor: "{primary.800}",
          activeColor: "{primary.900}",
          contrastColor: "#ffffff",
        },
        formField: {
          focusBorderColor: "{primary.600}",
          invalidBorderColor: "#933e24",
        },
      },
    },
  },
  components: { button: { root: { borderRadius: "8px" } } },
});
