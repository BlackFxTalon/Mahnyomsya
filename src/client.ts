import { ref } from "vue";
export const storageProblem = ref(false);
export function read<T>(key: string, fallback: T, session = false): T {
  try {
    const raw = (session ? sessionStorage : localStorage).getItem("mah:" + key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    storageProblem.value = true;
    return fallback;
  }
}
export function write(key: string, value: unknown, session = false) {
  try {
    const store = session ? sessionStorage : localStorage;
    if (value == null) store.removeItem("mah:" + key);
    else store.setItem("mah:" + key, JSON.stringify(value));
    return true;
  } catch {
    storageProblem.value = true;
    return false;
  }
}
export class ApiError extends Error {
  status = 0;
}
export async function api<T>(
  url: string,
  token?: string,
  payload?: unknown,
): Promise<T> {
  const res = await fetch("/api/" + url, {
    method: payload ? "POST" : "GET",
    headers: {
      ...(token ? { Authorization: "Bearer " + token } : {}),
      ...(payload ? { "Content-Type": "application/json" } : {}),
    },
    body: payload ? JSON.stringify(payload) : undefined,
    signal: AbortSignal.timeout(10000),
  });
  const body = await res.json();
  if (!res.ok) {
    const e = new ApiError(body.error);
    e.status = res.status;
    throw e;
  }
  return body;
}
export const urlFor = (id: string, token: string) =>
  location.origin + "/exchange/" + id + "#" + token;
