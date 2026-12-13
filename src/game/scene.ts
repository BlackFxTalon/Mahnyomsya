import type { Manifest } from "./manifest.ts";
declare const __ART__: Manifest | null;
export const art = __ART__;
export const receipt = art?.assets.find((a) => a.id === "receipt")?.file;
export type Frame = {
  home: boolean;
  a: number;
  b: number;
  story: number;
  ambient: boolean;
  evening: number;
  neutral: boolean;
  elapsed: number;
};
export function imageUrl(file: string) {
  return import.meta.env.BASE_URL + "art/" + file + "?v=" + encodeURIComponent(art!.version);
}
