import ConfirmationService from "primevue/confirmationservice";
import { createApp } from "vue";
import PrimeVue from "primevue/config";
import { exchangeAura } from "./theme";
import { createRouter, createWebHistory, createWebHashHistory } from "vue-router";
import App from "./App.vue";
import "./style.css";
import "./ticket.css";
import "./workspace.css";
import Home from "./Home.vue";
const workspace = () => import("./Workspace.vue");
const router = createRouter({
  history: import.meta.env.MODE === "pages"
    ? createWebHashHistory(import.meta.env.BASE_URL)
    : createWebHistory(),
  routes: [
    { path: "/", component: Home },
    { path: "/demo", component: workspace, props: { kind: "demo" } },
    { path: "/new", component: workspace, props: { kind: "draft" } },
    {
      path: "/exchange/:id",
      component: workspace,
      props: (r) => ({ kind: "remote", id: r.params.id }),
    },
    {
      path: "/gift/:id",
      name: "public",
      component: () => import("./PublicGift.vue"),
      props: true,
    },
    { path: "/:pathMatch(.*)*", redirect: "/" },
  ],
  scrollBehavior: () => ({ top: 0 }),
});
if (import.meta.env.MODE === "pages") {
  router.beforeEach(to => to.path.startsWith("/exchange/") || to.name === "public" ? "/demo" : true);
}
createApp(App)
  .use(PrimeVue, {
    locale: {
      firstDayOfWeek: 1,
      dateFormat: "dd.mm.yy",
      today: "Сегодня",
      clear: "Очистить",
      dayNames:
        "Воскресенье Понедельник Вторник Среда Четверг Пятница Суббота".split(
          " ",
        ),
      dayNamesShort: "Вс Пн Вт Ср Чт Пт Сб".split(" "),
      dayNamesMin: "Вс Пн Вт Ср Чт Пт Сб".split(" "),
      monthNames:
        "Январь Февраль Март Апрель Май Июнь Июль Август Сентябрь Октябрь Ноябрь Декабрь".split(
          " ",
        ),
      monthNamesShort: "Янв Фев Мар Апр Май Июн Июл Авг Сен Окт Ноя Дек".split(
        " ",
      ),
      chooseDate: "Выбрать дату",
      chooseMonth: "Выбрать месяц",
      chooseYear: "Выбрать год",
      prevMonth: "Предыдущий месяц",
      nextMonth: "Следующий месяц",
      prevYear: "Предыдущий год",
      nextYear: "Следующий год",
      aria: { close: "Закрыть" },
    },
    theme: {
      preset: exchangeAura,
      options: { darkModeSelector: false, cssLayer: { name: "primevue" } },
    },
  })
  .use(ConfirmationService)
  .use(router)
  .mount("#app");
