<script setup lang="ts">
import SelectButton from "primevue/selectbutton";
import Slider from "primevue/slider";
import {
  MoveHorizontal,
  Footprints,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  SkipBack,
} from "@lucide/vue";
import Button from "primevue/button";
import { computed, ref, onMounted, onUnmounted, watch, nextTick } from "vue";
import {
  advance,
  dayAt,
  dayEnd,
  duration,
  schedule,
  snapshot,
} from "./game/timeline.ts";
import {
  roles,
  title,
  other,
  bonus,
  condition,
  type Terms,
  type Role,
} from "./domain/terms.ts";
import { rub, type Forecast } from "./domain/finance.ts";
import type { street } from "./game/street.ts";
import { art, type Frame } from "./game/scene.ts";
import VisitReceipt from "./VisitReceipt.vue";
const props = defineProps<{
  terms: Terms;
  forecasts: Partial<Record<Role, Forecast | null>>;
  role: Role;
  home?: boolean;
  demo: boolean;
  none?: boolean;
}>();
const host = ref<HTMLElement>();
const homeDirection = ref<Role>("A");
const direction = computed(() =>
  props.home ? homeDirection.value : props.role,
);
watch(direction, () => {
  if (story.value) storyMs.value = still.value || failed.value ? 5400 : 0;
  wake();
});
const envelopeStyle = ref<Record<string, string>>();
const ms = ref(0),
  playing = ref(false),
  speed = ref(1),
  story = ref(false),
  storyMs = ref(0);
const back = ref<{ $el: HTMLButtonElement }>(),
  trigger = ref<{ $el: HTMLButtonElement }>();
const failed = ref(false),
  still = ref(false);
const day = computed(() => dayAt(ms.value));
const ended = computed(() => ms.value >= duration);
const tracks = computed(() => ({
  A: schedule("A", props.forecasts.A),
  B: schedule("B", props.forecasts.B),
}));
const stats = computed(() => ({
  A: snapshot(tracks.value.A, ms.value, props.forecasts.A),
  B: snapshot(tracks.value.B, ms.value, props.forecasts.B),
}));
const motion = matchMedia("(prefers-reduced-motion: reduce)");
let surface: Awaited<ReturnType<typeof street>>, observer: ResizeObserver;
let timer = 0,
  previous = 0,
  control: AbortController,
  origin: HTMLElement | null = null;
function draw() {
  if (!surface) return;
  const path = (r: Role) => {
    if (story.value)
      return r === direction.value
        ? Math.min(1, Math.max(0, (storyMs.value - 800) / 2000))
        : -1;
    if (props.home) return direction.value === r ? 0.5 : -1;
    if (props.none) return still.value ? 0 : ms.value / duration;
    // Both businesses keep their payment schedules, but only the selected
    // business's incoming customer walks across the demo street.
    if (props.demo && r !== direction.value) return -1;
    if (props.demo && (!playing.value || still.value)) return 0.5;
    if (still.value) return -1;
    const next = stats.value[r].next;
    return next && next.at - ms.value <= 840
      ? 1 - (next.at - ms.value) / 840
      : -1;
  };
  const phase = ((ms.value * 14) / duration) % 1;
  const evening =
    story.value || still.value || !playing.value
      ? 0
      : Math.max(0, 1 - Math.abs(phase - 0.9) * 10);
  const frame: Frame = {
    home: !!props.home,
    a: path("A"),
    b: path("B"),
    story: story.value ? storyMs.value : -1,
    ambient: !!props.none && !story.value,
    evening,
    neutral: !props.demo,
  };
  try {
    const bounds = surface.render(frame);
    if (props.home && bounds) envelopeStyle.value = bounds;
  } catch {
    failed.value = true;
    surface.destroy();
    surface = undefined;
  }
}
function tick(now: number) {
  timer = 0;
  if (document.hidden) return;
  const dt = previous ? now - previous : 0;
  previous = now;
  if (playing.value) {
    ms.value = advance(ms.value, dt, speed.value);
    if (ended.value) playing.value = false;
  }
  if (story.value) storyMs.value = Math.min(5400, storyMs.value + dt);
  draw();
  if (playing.value || (story.value && storyMs.value < 5400))
    timer = requestAnimationFrame(tick);
}
function wake() {
  cancelAnimationFrame(timer);
  previous = 0;
  timer = requestAnimationFrame(tick);
}
function pause() {
  playing.value = false;
  wake();
}
function seek(time: number) {
  ms.value = time;
  pause();
}
function toggle(event: MouseEvent) {
  if (event.detail > 1) return;
  if (playing.value) {
    pause();
    return;
  }
  if (ended.value) ms.value = 0;
  playing.value = true;
  wake();
}
function openStory() {
  if (!props.demo || props.none || story.value) return;
  origin = document.activeElement as HTMLElement;
  pause();
  story.value = true;
  storyMs.value = still.value || failed.value ? 5400 : 0;
  nextTick(() => back.value?.$el.focus({ preventScroll: true }));
}
function closeStory() {
  if (!story.value) return;
  story.value = false;
  wake();
  nextTick(() =>
    (origin?.isConnected && origin !== document.body
      ? origin
      : trigger.value?.$el
    )?.focus({ preventScroll: true }),
  );
}
function flip() {
  if (story.value) return;
  homeDirection.value = other(homeDirection.value);
  wake();
}
function visibility() {
  if (document.hidden) {
    playing.value = false;
    cancelAnimationFrame(timer);
  } else wake();
}
function reduced() {
  still.value = motion.matches;
  if (still.value) storyMs.value = 5400;
  if (!surface && !control) init();
  wake();
}
async function init() {
  control?.abort();
  control = new AbortController();
  const signal = control.signal;
  failed.value = false;
  try {
    const lib = await import("./game/street.ts");
    if (signal.aborted || !host.value) return;
    const s = await lib.street(
      host.value,
      signal,
      () => (props.home ? flip() : openStory()),
      !props.demo,
      !!art,
    );
    if (signal.aborted) {
      s?.destroy();
      return;
    }
    surface = s;
    draw();
    wake();
    s?.loading.then(() => {
      if (!signal.aborted) draw();
    });
  } catch {
    if (!signal.aborted) failed.value = true;
  }
}
watch(
  () => props.forecasts,
  () => {
    if (props.none) story.value = false;
    playing.value = false;
    wake();
  },
);
onMounted(() => {
  observer = new ResizeObserver(draw);
  observer.observe(host.value!);
  document.addEventListener("visibilitychange", visibility);
  motion.addEventListener("change", reduced);
  reduced();
});
onUnmounted(() => {
  control?.abort();
  cancelAnimationFrame(timer);
  observer.disconnect();
  document.removeEventListener("visibilitychange", visibility);
  motion.removeEventListener("change", reduced);
  surface?.destroy();
});
</script>
<template>
  <section
    class="street"
    :class="{ sheet: !home }"
    @keydown.esc="closeStory"
    @keydown.capture="
      $event.repeat &&
      ['Enter', ' '].includes($event.key) &&
      $event.preventDefault()
    "
  >
    <div
      class="composition"
      :class="{ art: !!art, withCheck: !home && story && storyMs >= 3500 }"
    >
      <div class="stage" :class="{ 'is-unavailable': failed }">
        <div v-if="!home" class="signs">
          <div v-for="r of roles" :key="r">
            <b>{{
              story ? (r === "A" ? "Мята" : "Ирис") : title(terms[r])
            }}</b><small v-if="!story && forecasts[r]"
              >{{ stats[r].paid }} оплат ·
              {{
                stats[r].result === null ? "Нет расчёта" : rub(stats[r].result!)
              }}</small
            >
          </div>
        </div>
        <div ref="host" class="canvas" v-show="!failed"></div>
        <svg
          v-if="home && art && !story && !failed"
          class="trail"
          aria-hidden="true"
          viewBox="0 0 1440 880"
          fill="none"
          stroke="#172268"
          stroke-width="6"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path
            stroke-dasharray="17 18"
            d="M315 684Q331 742 412 754M506 768Q682 834 914 782Q1087 756 1108 684"
          />
          <path d="M297 707l17-28 28 16M1080 697l30-17 16 28" />
        </svg>
        <Button
          variant="outlined"
          v-if="home && !story"
          class="envelope"
          :style="art && !failed ? envelopeStyle : undefined"
          aria-label="Перевернуть конверт"
          @click="flip"
        >
          <svg
            v-if="!art || failed"
            width="36"
            height="28"
            viewBox="0 0 36 28"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
          >
            <rect x="2" y="2" width="32" height="24" rx="3" />
            <path d="M3 4L18 16 33 4" />
          </svg>
        </Button>
        <div
          v-if="!home && story && storyMs < 3500"
          class="caption"
          aria-live="polite"
        >
          {{
            storyMs < 800
              ? direction === "A"
                ? "День 1 · Букет и конверт"
                : "День 1 · Маникюр и конверт"
              : storyMs < 2100
                ? "Через три дня"
                : direction === "A"
                  ? "День 4 · Первый маникюр"
                  : "День 4 · Букет с доставкой"
          }}
        </div>
        <div v-else-if="!story && !home && !none" class="payments">
          <span v-for="r of roles" :key="r"
            >{{
              stats[r].next && stats[r].next!.size > 1
                ? "Группа ×" + stats[r].next!.size
                : ""
            }}{{
              forecasts[r]?.capped && stats[r].paid === forecasts[r]?.limit
                ? demo && r === "B" && terms.B.mode === "gift"
                  ? "Доставки по акции закончились"
                  : "Лимит достигнут"
                : forecasts[r]?.finance?.threshold === stats[r].paid &&
                    stats[r].paid
                  ? "Запуск окупился"
                  : ""
            }}</span
          >
        </div>
      </div>
      <VisitReceipt
        v-if="!home && story && storyMs >= 3500"
        :key="direction"
        :receiver="direction"
      />
      <div v-if="home" class="businesses">
        {{ terms.A.name }}
        <Button
          v-if="!story"
          class="swap"
          aria-label="Обратное направление"
          title="Поменять направление обмена"
          @click="flip"
        >
          <MoveHorizontal aria-hidden="true" />
        </Button>
        <Footprints v-else aria-hidden="true" />
        {{ terms.B.name }}
      </div>
    </div>
    <div v-if="failed || still" class="row">
      <small>{{
        failed ? "Графика недоступна. Статичный режим." : "Статичный режим"
      }}</small><Button
        variant="outlined"
        @click="
          still = false;
          surface ? wake() : init();
        "
      >
        {{ failed ? "Повторить загрузку" : "Включить движение" }}
      </Button>
    </div>
    <div v-if="home" class="stub">
      <template v-if="!story">
        <div class="stamp"><strong>14</strong> дней</div>
        <h1>Подарок<br />за подарок</h1>
        <p>Привлекайте новых клиентов вместе с партнёром.</p>
        <details :key="direction" class="offer" aria-live="polite">
          <summary>
            <b
              >{{ terms[other(direction)].name }} →
              {{ terms[direction].name }}</b
            >
            {{ bonus(terms[direction]) }}
          </summary>
          {{ condition(terms[direction]) }}
        </details>
        <Button ref="trigger" class="ticket-action" @click="openStory">
          Путь клиента
          <Play aria-hidden="true" fill="currentColor" />
        </Button>
        <div class="barcode" aria-hidden="true"></div>
      </template>
      <template v-else>
        <div class="journey" aria-live="polite">
          <template v-if="direction === 'A'">
            <h1>Путь Анны</h1>
            <p>
              Анна купила в «Ирисе» букет за 3&nbsp;500&nbsp;₽ и получила
              сертификат на SPA‑уход.
            </p>
            <p v-if="storyMs >= 2100">
              На четвёртый день пришла в «Мяту» на первый маникюр.
            </p>
          </template>
          <template v-else>
            <h1>Путь Максима</h1>
            <p>
              После маникюра в «Мяте» Максим получил сертификат на доставку
              букета.
            </p>
            <p v-if="storyMs >= 2100">
              На четвёртый день заказал в «Ирисе» букет с бесплатной доставкой.
            </p>
          </template>
          <VisitReceipt v-if="storyMs >= 3500" :receiver="direction" />
        </div>
        <Button ref="back" class="ticket-action" @click="closeStory"
          >Назад к улице</Button
        >
      </template>
    </div>
    <div v-else-if="story" class="story">
      <template v-if="direction === 'A'">
        <h3>Анна · вымышленный пример</h3>
        <p>
          В первый день Анна купила букет за 3 500 ₽ в «Ирисе» и получила
          конверт. Эта покупка в расчёт не входит.
        </p>
        <p>
          На четвёртый день впервые пришла в «Мяту». Из 2 500 ₽ за маникюр 1 000
          ₽ ушла на материалы и работу, 150 ₽ на уход. До разовых расходов
          осталось 1 350 ₽.
        </p>
      </template>
      <template v-else>
        <h3>Максим · вымышленный пример</h3>
        <p>
          В первый день после маникюра в «Мяте» Максим получил сертификат на
          доставку букета. Маникюр в расчёт «Ириса» не входит.
        </p>
        <p>
          На четвёртый день Максим впервые заказал букет в «Ирисе». Доставку
          оплатил магазин.
        </p>
      </template>
      <small>Исходный пример. История не меняет счётчики.</small>
      <Button variant="outlined" ref="back" @click="closeStory"
        >Назад к улице</Button
      >
    </div>
    <template v-else>
      <div class="playback">
        <div class="row between">
          <b>День {{ day }} из 14</b>
          <SelectButton
            class="speeds"
            aria-label="Скорость"
            :allowEmpty="false"
            v-model="speed"
            :options="[1, 2, 5].map((id) => ({ id, name: '×' + id }))"
            optionLabel="name"
            optionValue="id"
          />
        </div>
        <Slider
          class="slider"
          aria-label="День акции"
          :min="0"
          :max="14"
          :step="1"
          :modelValue="ms ? day : 0"
          @update:modelValue="seek(dayEnd(Number($event)))"
        />
        <div class="row between marks">
          <Button
            variant="outlined"
            v-for="d in [1, 7, 14]"
            @click="seek(dayEnd(d))"
          >
            {{ d }}
          </Button>
        </div>
      </div>
      <div class="row controls">
        <Button class="primary" @click="toggle"
          ><component
            :is="playing ? Pause : ended ? RotateCcw : Play"
            aria-hidden="true"
          />
          {{
            playing
              ? "Пауза"
              : ended
                ? "Повторить"
                : ms
                  ? "Продолжить"
                  : "Прожить 14 дней за " +
                    20 / speed +
                    (speed === 5 ? " секунды" : " секунд")
          }}
        </Button>
        <Button variant="outlined" @click="seek(0)"
          ><SkipBack aria-hidden="true" />В начало</Button
        ><Button variant="outlined" @click="seek(duration)"
          ><SkipForward aria-hidden="true" />К итогу</Button
        >
        <Button
          v-if="demo && !none"
          ref="trigger"
          variant="outlined"
          class="secondary-action"
          @click="openStory"
          ><Footprints aria-hidden="true" />
          История клиента
        </Button>
      </div>
      <p v-if="ended && demo" class="total">
        За 14 дней у обоих бизнесов
        <b>{{
          stats.A.result === null || stats.B.result === null
            ? "не хватает данных"
            : rub(stats.A.result + stats.B.result)
        }}</b>
      </p>
      <small v-if="none"
        >Прохожие идут по своим делам. Без обмена подарками нет дополнительных
        оплат и расходов на запуск.</small
      >
      <small v-else
        >Модель по вашим допущениям. Счётчики учитывают только оплаты. Разовые
        расходы списаны в начале.</small
      >
    </template>
  </section>
</template>
