import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { resolve, relative, isAbsolute } from "node:path";
import sharp from "sharp";
import { readManifest } from "./src/game/manifest.ts";

const path = "art/manifest.json";
const source = existsSync(path)
  ? readManifest(JSON.parse(readFileSync(path, "utf8")))
  : null;
const unused = new Set(["master", "mintFurnished", "irisFurnished", "bouquet"]);
const files = source?.assets.filter((a) => !unused.has(a.id)) ?? [];
const encoded = (file: string) => file + ".webp";
function safePath(file: string) {
  const src = realpathSync(resolve("art", file));
  const rel = relative(realpathSync("art"), src);
  if (isAbsolute(rel) || rel.startsWith("..")) throw Error(file);
  return src;
}
export default defineConfig(({ command }) => {
  const art = source && {
    ...source,
    assets: files.map((a) => ({
      ...a,
      file: command === "build" ? encoded(a.file) : a.file,
    })),
  };
  return {
    define: {
      __ART__: JSON.stringify(art),
      __APPROVED__: JSON.stringify(!!art),
    },
    plugins: [
      vue(),
      {
        name: "approved-art",
        async generateBundle() {
          await Promise.all(
            files.map(async (a) => {
              const img = sharp(safePath(a.file));
              const meta = await img.metadata();
              if (meta.width !== a.width || meta.height !== a.height)
                throw Error(
                  "Размер слоя " + a.id + " не совпадает с манифестом",
                );
              const bytes = await img
                .webp({ quality: 90, alphaQuality: 100 })
                .toBuffer();
              this.emitFile({
                type: "asset",
                fileName: "art/" + encoded(a.file),
                source: bytes,
              });
            }),
          );
        },
      },
    ],
    server: {
      proxy: { "/api": "http://127.0.0.1:3100" },
      fs: { deny: ["**/data/**", "**/.env*", "**/.git/**", "**/*.sqlite*"] },
    },
  };
});
