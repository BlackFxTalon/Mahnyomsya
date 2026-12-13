import { expect, test } from "vitest";
import { readManifest } from "../src/game/manifest.ts";
test("нет передачи до ready, запрещён выход за art/", () => {
  expect(readManifest(null)).toBeNull();
  expect(readManifest({ status: "draft" })).toBeNull();
  const route = { irisExit: [0.7, 0.5], mintEntry: [0.25, 0.4] };
  const m = {
    status: "ready",
    version: "1",
    referenceFrames: {},
    routes: { desktop: route, mobile: route },
    assets: ["street", "mint", "iris", "anna", "envelope"].map((id) => ({
      id,
      file: id + ".png",
      anchor: [0.5, 1],
      width: 1,
      height: 1,
      z: 1,
    })),
  };
  expect(readManifest(m)?.routes.mobile.irisExit.x).toBe(0.7);
  m.assets[0].file = "../private.png";
  expect(() => readManifest(m)).toThrow();
});
