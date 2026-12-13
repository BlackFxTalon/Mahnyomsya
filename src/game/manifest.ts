import { z } from "zod";
const unit = z.number().min(0).max(1);
const point = z.union([
  z.object({ x: unit, y: unit }),
  z.tuple([unit, unit]).transform(([x, y]) => ({ x, y })),
]);
const route = z.object({
  irisExit: point,
  mintEntry: point,
  via: point.optional(),
  step: point.optional(),
  pass: point.optional(),
  issue: point.optional(),
  lift: point.optional(),
});
const asset = z.object({
  id: z.string().min(1),
  file: z.string().regex(/^(?:[\w-]+\/)*[\w-]+\.(png|webp|jpg|avif)$/i),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  anchor: point,
  z: z.number(),
  hand: point.optional(),
});
const schema = z
  .object({
    version: z.union([z.string().min(1), z.number()]),
    status: z.literal("ready"),
    referenceFrames: z.union([
      z.record(z.string(), z.unknown()),
      z.array(z.unknown()),
    ]),
    assets: z.array(asset),
    routes: z.object({ desktop: route, mobile: route }),
  })
  .refine(({ assets }) => {
    const ids = new Set(assets.map((a) => a.id));
    return (
      ids.size === assets.length &&
      ["street", "mint", "iris", "anna", "envelope"].every((id) => ids.has(id))
    );
  });
export type Manifest = z.infer<typeof schema>;
export function readManifest(raw: unknown) {
  if (
    !raw ||
    (typeof raw === "object" && "status" in raw && raw.status === "draft")
  )
    return null;
  return schema.parse(raw);
}
