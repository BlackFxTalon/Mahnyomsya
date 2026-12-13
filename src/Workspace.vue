<script setup lang="ts">
import Message from "primevue/message";
import ConfirmDialog from "primevue/confirmdialog";
import SelectButton from "primevue/selectbutton";
import Disclosure from "./Disclosure.vue";
import { useConfirm } from "primevue/useconfirm";
import Button from "primevue/button";
import { computed, ref, watch, nextTick } from "vue";
import { useRouter } from "vue-router";
import {
  api,
  ApiError,
  read,
  write,
  urlFor,
  storageProblem,
} from "./client.ts";
import { blank, example, exampleCosts, demoGifts } from "./data.ts";
import { calculate, emptyCosts, type Mode } from "./domain/finance.ts";
import {
  title,
  bonus,
  copy,
  missing,
  termsSchema,
  validity,
  other,
  type Exchange,
  type Role,
  type Terms,
} from "./domain/terms.ts";
import Editor from "./Editor.vue";
import Review from "./Review.vue";
import Economy from "./Economy.vue";
import Street from "./Street.vue";
import Copy from "./Copy.vue";
import Launch from "./Launch.vue";
import PaperClip from "./PaperClip.vue";

const props = defineProps<{ kind: "demo" | "draft" | "remote"; id?: string }>();
const localDraft = import.meta.env.MODE === "pages" && props.kind === "draft";
const demo = props.kind === "demo",
  draft = props.kind === "draft",
  remote = props.kind === "remote";
const id = props.id || "",
  router = useRouter();
const path = "exchanges/" + id;
const token = remote
  ? location.hash.slice(1) || read("token:" + id, "", true)
  : "";
if (remote && token && write("token:" + id, token, true))
  history.replaceState(history.state, "", location.pathname);
const invite = ref(remote ? read("invite:" + id, "", true) : "");
const sharing = ref<HTMLElement>();
const x = ref<Exchange>(
  demo ? example() : { ...example(), terms: blank(), id },
);
const editing = ref(draft),
  preview = ref(false),
  loaded = ref(!remote),
  error = ref(""),
  busy = ref(false),
  conflict = ref(false);
const role = computed(() => x.value.role);
const form = ref(draft ? read("draft", blank()) : blank());
const terms = computed(() => (editing.value ? form.value : x.value.terms));
const costs = ref(
  demo
    ? exampleCosts()
    : {
        A: draft ? read("draft-costs", emptyCosts()) : emptyCosts(),
        B: emptyCosts(),
      },
);
const privateKey = (id: string, r: Role) => "costs:" + id + ":" + r;
const mode = ref<Mode>("gift"),
  discount = ref("15");
const version = ref(1),
  epoch = ref(0);
const allowed = computed(() => x.value.status === "pending");
const active = computed(() => terms.value[role.value]);
const forecasts = computed(() => {
  function forecast(r: Role) {
    if (!demo && r !== role.value) return null;
    const t = terms.value;
    return calculate(
      t[r],
      t[other(r)],
      costs.value[r],
      mode.value === "none"
        ? "none"
        : r === role.value
          ? mode.value
          : t[r].mode,
      r === role.value ? discount.value : t[r].discount,
    );
  }
  return { A: forecast("A"), B: forecast("B") };
});
const current = computed(() => forecasts.value[role.value]);
const agreedForecast = computed(() =>
  calculate(
    active.value,
    terms.value[other(role.value)],
    costs.value[role.value],
  ),
);
const expanded = ref(demo || draft);
const invalid = computed(() => !termsSchema.safeParse(terms.value).success);
const expired = computed(
  () =>
    !invalid.value &&
    validity(terms.value.start, terms.value.zone) === "Завершено",
);
const canAccept = computed(
  () =>
    !expired.value &&
    !missing(terms.value).length &&
    role.value !== x.value.author,
);
const message = computed(
  () =>
    "Привет! Предлагаю на две недели обменяться подарками для клиентов. От «" +
    title(terms.value.A) +
    "» — " +
    bonus(terms.value.A) +
    ", от «" +
    title(terms.value.B) +
    "» — " +
    bonus(terms.value.B) +
    ". По ссылке можно посмотреть условия, посчитать свою выгоду и предложить правку. " +
    urlFor(id, invite.value),
);
const shareable = !!navigator.share;
async function share() {
  try {
    await navigator.share({ text: message.value });
  } catch {
    error.value = "Отправка не завершена. Можно скопировать сообщение.";
  }
}
function compareDefault() {
  mode.value = active.value.mode;
  discount.value = active.value.discount;
}
watch(
  [role, () => active.value.mode, () => active.value.discount],
  compareDefault,
  { immediate: true },
);
watch(
  form,
  (v) => {
    if (draft) write("draft", v);
  },
  { deep: true },
);
watch(
  costs,
  (v) => {
    if (draft) write("draft-costs", v.A);
    if (remote && loaded.value)
      write(privateKey(id, role.value), v[role.value]);
  },
  { deep: true },
);
function begin() {
  form.value = copy(x.value.terms);
  version.value = x.value.version;
  editing.value = true;
  preview.value = false;
  error.value = "";
  conflict.value = false;
  top();
}
function apply() {
  const selected = mode.value,
    percent = discount.value;
  if (!editing.value) begin();
  if (selected !== "none") {
    active.value.mode = selected;
    if (selected === "discount") active.value.discount = percent;
  }
  top();
}
function top() {
  nextTick(() => window.scrollTo(0, 0));
}
const confirmation = useConfirm();
function ask(message: string, accept: () => void) {
  confirmation.require({
    header: "Подтверждение",
    message,
    accept,
    rejectLabel: "Отмена",
    acceptLabel: "Продолжить",
    defaultFocus: "reject",
    acceptProps: { severity: "danger" },
    rejectProps: { variant: "outlined" },
  });
}
function reset() {
  if (draft)
    return ask("Очистить свой черновик вместе с расходами?", resetState);
  resetState();
}
function resetState() {
  if (demo) {
    x.value = example();
    costs.value = exampleCosts();
  }
  if (draft) {
    form.value = blank();
    costs.value.A = emptyCosts();
    write("draft", null);
    write("draft-costs", null);
  }
  editing.value = draft;
  preview.value = false;
  error.value = "";
  compareDefault();
  epoch.value++;
  top();
}
function switchRole(r: Role) {
  editing.value = false;
  preview.value = false;
  x.value.role = r;
  error.value = "";
  top();
}
function showError(e: unknown) {
  error.value =
    e instanceof ApiError
      ? e.message
      : "Нет связи с сервером. Ввод сохранён на странице. Повторите попытку.";
  top();
}
async function load() {
  busy.value = true;
  error.value = "";
  try {
    const latest = await api<Exchange>(path, token);
    x.value = latest;
    if (!loaded.value) {
      costs.value[latest.role] = read(
        privateKey(id, latest.role),
        emptyCosts(),
      );
      loaded.value = true;
      expanded.value = latest.role === "A" || !!current.value;
    }
    if (!latest.canInvite && latest.role === "A") {
      write("invite:" + id, null, true);
      invite.value = "";
    }
    if (!editing.value) compareDefault();
  } catch (e) {
    showError(e);
  } finally {
    busy.value = false;
  }
}
if (remote) load();
function demoAction(op: string, t?: Terms) {
  const state = x.value;
  if (t) {
    if (JSON.stringify(state.terms) === JSON.stringify(t))
      throw new ApiError("Сначала измените условия.");
    state.previous = state.terms;
    state.terms = t;
    state.version++;
    state.author = role.value;
  } else if (op === "accept") {
    state.status = "accepted";
    state.gifts = demoGifts(state.terms);
  } else state.status = "declined";
}
async function send(
  op: "create" | "revisions" | "accept" | "decline" | "invite",
) {
  if (busy.value) return;
  busy.value = true;
  error.value = "";
  try {
    const t =
      op === "create" || op === "revisions"
        ? termsSchema.parse(form.value)
        : undefined;
    if (t)
      for (const r of ["A", "B"] as const) {
        if (t[r].mode === "discount") t[r].gift = "";
        else t[r].discount = "15";
      }
    if (demo) demoAction(op, t);
    else if (op === "create") {
      const result = await api<{ id: string; owner: string; invite: string }>(
        "exchanges",
        undefined,
        t,
      );
      write(privateKey(result.id, "A"), costs.value.A);
      write("invite:" + result.id, result.invite, true);
      await router.replace("/exchange/" + result.id + "#" + result.owner);
      return;
    } else if (op === "invite") {
      const res = await api<{ invite: string }>(path + "/invite", token, {
        version: x.value.version,
      });
      invite.value = res.invite;
      write("invite:" + id, res.invite, true);
    } else {
      x.value = await api<Exchange>(path + "/" + op, token, {
        version: t ? version.value : x.value.version,
        terms: t,
      });
    }
    editing.value = false;
    preview.value = false;
    compareDefault();
    top();
  } catch (e) {
    if (e instanceof ApiError && e.status === 409) {
      await load();
      conflict.value = editing.value;
    }
    showError(e);
  } finally {
    busy.value = false;
  }
}
function renew() {
  const t = copy(x.value.terms);
  t.start = blank().start;
  if (role.value === "B") [t.A, t.B] = [t.B, t.A];
  function replaceDraft() {
    write("draft", t);
    write("draft-costs", costs.value[role.value]);
    router.push("/new");
  }
  if (read("draft", null))
    ask("Заменить текущий черновик условиями этой акции?", replaceDraft);
  else replaceDraft();
}
</script>
<template>
  <main class="workspace">
    <ConfirmDialog />
    <Message v-if="storageProblem" severity="warn">
      Браузер ограничил хранение. Скопируйте ссылки до закрытия страницы.
    </Message>
    <Message v-if="error" severity="error">
      {{ error }}
      <Button variant="outlined" v-if="remote && !editing" @click="load"
        >Повторить</Button
      >
    </Message>
    <p v-if="!loaded && busy">Загружаем предложение…</p>
    <template v-if="loaded">
      <header class="row between">
        <h1>
          {{
            demo
              ? "Пример на 14 дней"
              : draft
                ? "Собрать свою акцию"
                : title(x.terms.A) + " × " + title(x.terms.B)
          }}
        </h1>
        <div v-if="demo" class="row">
          <SelectButton
            aria-label="Роль"
            :modelValue="role"
            :options="
              (['A', 'B'] as const).map((id) => ({
                id,
                name: 'Я — ' + title(x.terms[id]),
              }))
            "
            optionLabel="name"
            optionValue="id"
            :allowEmpty="false"
            :disabled="editing"
            @update:modelValue="switchRole"
          /><Button variant="outlined" @click="reset">Сбросить демо</Button>
        </div>
        <Button variant="outlined" v-if="draft" @click="reset"
          >Очистить черновик</Button
        >
        <div v-if="remote && !editing" class="row">
          <Button v-if="x.canInvite" class="primary" @click="sharing?.focus()">
            Пригласить партнёра</Button
          ><Button variant="outlined" :disabled="busy" @click="load"
            >Обновить статус</Button
          >
        </div>
      </header>
      <Message v-if="localDraft" severity="info">
        Черновик сохраняется в этом браузере. На GitHub Pages можно проверить расчёт
        и посмотреть приглашение. Для отправки партнёру нужна серверная версия.
      </Message>
      <div v-if="!draft" class="exchange-status">
        <p>
          <b
            >Версия {{ x.version }} ·
            {{
              allowed
                ? "Ждём ответа от «" + title(x.terms[other(x.author)]) + "»"
                : x.status === "accepted"
                  ? "Согласовано"
                  : "Отклонено"
            }}</b
          >
          · Вы — {{ title(x.terms[role]) }}
        </p>
        <small v-if="demo" class="demoNote"
          >Компании и цифры вымышлены. Для ответа смените роль.</small
        >
      </div>
      <section v-if="conflict" class="warning">
        <h2>Текущая версия на сервере</h2>
        <Review :t="x.terms" :previous="x.previous" />
        <Button
          variant="outlined"
          @click="
            editing = false;
            preview = false;
            conflict = false;
            error = '';
          "
        >
          Перейти к текущим условиям
        </Button>
        <Button
          variant="outlined"
          v-if="allowed"
          @click="
            version = x.version;
            conflict = false;
            preview = false;
            error = '';
          "
        >
          Оставить мой вариант для повторной проверки
        </Button>
      </section>
      <section v-if="preview" class="narrow sheet invitation">
        <PaperClip />
        <h2>Вот что увидит партнёр</h2>
        <Review
          :t="terms"
          :previous="editing && !draft ? x.terms : x.previous"
        />
        <p>
          Только общие условия. Передача ссылки даёт право ответить от лица
          участника. Это рабочее согласование без проверки личности и
          юридической подписи.
        </p>
        <div class="row">
          <Button variant="outlined" @click="preview = false">
            {{ editing ? "Вернуться к правке" : "Назад" }}
          </Button>
          <Button
            v-if="editing && !localDraft"
            class="primary"
            :disabled="busy || invalid || conflict || expired"
            @click="send(draft ? 'create' : 'revisions')"
          >
            {{
              draft
                ? "Создать ссылки и подтвердить условия"
                : "Подтвердить правку"
            }}
          </Button>
          <Button
            v-else-if="demo"
            class="primary"
            @click="switchRole(other(role))"
          >
            Посмотреть за партнёра
          </Button>
        </div>
        <Message v-if="expired" severity="warn">
          Период уже завершён. Измените дату начала.
        </Message>
      </section>
      <template v-else>
        <Launch v-if="x.status === 'accepted'" :gifts="x.gifts" :demo="demo" />
        <Button variant="outlined" v-if="remote && !allowed" @click="renew">
          Повторить с новыми датами
        </Button>
        <div class="layout" :class="{ editing }">
          <div class="work-column" :class="{ sheet: editing }">
            <Editor v-if="editing" v-model="form" :draft="draft" />
            <template v-else>
              <Street
                v-if="demo || current"
                :key="epoch"
                :terms="terms"
                :role="role"
                :demo="demo"
                :forecasts="forecasts"
                :none="mode === 'none'" />
              <section class="terms sheet">
                <div class="row between">
                  <h2>Общие условия</h2>
                  <Button
                    variant="outlined"
                    v-if="allowed"
                    @click="
                      preview = true;
                      top();
                    "
                  >
                    Предпросмотр приглашения
                  </Button>
                </div>
                <Review :t="terms" :previous="x.previous" /></section
            ></template>
            <div v-if="allowed" class="actions">
              <Message
                v-if="(agreedForecast?.finance?.result ?? 0) < 0"
                severity="warn"
              >
                По общим условиям возможен убыток. Проверьте бонус и лимит перед
                подтверждением.
              </Message>
              <Message v-if="expired" severity="warn">
                Срок акции истёк. Предложите другие даты.
              </Message>
              <div class="row" v-if="editing">
                <Button
                  variant="outlined"
                  v-if="!draft"
                  @click="
                    editing = false;
                    conflict = false;
                    compareDefault();
                  "
                >
                  Отменить
                </Button>
                <Button
                  class="primary"
                  :disabled="invalid || conflict"
                  @click="
                    preview = true;
                    top();
                  "
                >
                  Предпросмотр приглашения
                </Button>
              </div>
              <div class="row" v-else>
                <Button
                  v-if="role !== x.author"
                  class="primary"
                  :disabled="busy || !canAccept"
                  @click="send('accept')"
                >
                  Согласовать
                </Button>
                <Button variant="outlined" :disabled="busy" @click="begin">
                  Предложить правку
                </Button>
                <Button
                  variant="outlined"
                  v-if="role !== x.author"
                  :disabled="busy"
                  @click="send('decline')"
                >
                  Отказаться
                </Button>
              </div>
            </div>
            <section
              v-if="remote && !editing"
              class="links sheet"
              ref="sharing"
              tabindex="-1"
            >
              <h2>Ссылки и доступ</h2>
              <p>
                Кто владеет ссылкой, может действовать от имени участника.
                Подтверждения личности нет.
              </p>
              <template v-if="x.canInvite">
                <h3>Ссылка для партнёра</h3>
                <template v-if="invite"
                  ><Copy
                    :value="urlFor(id, invite)"
                    label="Скопировать ссылку"
                    secret
                  />
                  <Copy :value="message" label="Скопировать сообщение" />
                  <Button variant="outlined" v-if="shareable" @click="share">
                    Поделиться
                  </Button></template
                >
                <Button
                  variant="outlined"
                  class="secondary-action"
                  :disabled="busy"
                  @click="send('invite')"
                >
                  Перевыпустить приглашение
                </Button>
                <small>Старая ссылка партнёра перестанет работать.</small>
              </template>
              <Disclosure :open="x.canInvite" title="Моя ссылка для управления">
                <p>Сохраните у себя. Не пересылайте эту ссылку.</p>
                <Copy
                  :value="urlFor(id, token)"
                  label="Скопировать мою ссылку"
                  secret
                />
              </Disclosure>
            </section>
          </div>
          <Economy
            v-if="expanded || editing"
            v-model:costs="costs[role]"
            v-model:mode="mode"
            v-model:discount="discount"
            :t="terms"
            :role="role"
            :demo="demo"
            :forecast="current"
            :editable="allowed"
            @apply="apply"
          />
          <aside v-else class="sheet estimate">
            <PaperClip />
            <h2>Моя выгода</h2>
            <p>
              Проверьте, сколько покупок нужно для окупаемости. Ваши расходы
              останутся в этом браузере.
            </p>
            <Button class="primary" @click="expanded = true">
              Посчитать свою выгоду
            </Button>
          </aside>
        </div>
      </template>
    </template>
  </main>
</template>
