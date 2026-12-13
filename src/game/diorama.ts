import { Container, Sprite, Texture, Graphics } from "pixi.js";
import { gsap } from "gsap";
import { imageUrl, type Frame } from "./scene.ts";
import type { Manifest } from "./manifest.ts";
import type { Role } from "../domain/terms.ts";

// Project art/HANDOFF.md coordinates from the 1440 × 880 master onto either canvas.
const layout: Record<string, [number, number, number]> = {
  street: [720, 841, 1434],
  tree: [716, 612, 373],
  lamp: [725, 655, 116],
  mint: [379, 690, 630],
  iris: [1061, 690, 630],
  mintClosed: [379, 690, 630],
  irisClosed: [1061, 690, 630],
  florist: [1090, 620, 227],
  station: [368, 632, 287],
  counter: [1070, 633, 235],
  sign: [455, 800, 106],
};
const poses = [
  "annaStop",
  "annaPass",
  "anna",
  "annaLift",
  "annaStep",
  "annaStop",
];
const sizes = [238, 263, 270, 244, 258, 238];
const firstFrame = new Set([
  "street",
  "tree",
  "mint",
  "iris",
  "station",
  "counter",
  "anna",
  "envelope",
  "sign",
  "walker",
  "florist",
]);
export async function diorama(
  world: Container,
  art: Manifest,
  signal: AbortSignal,
  click: (role: Role) => void,
  neutral: boolean,
) {
  const assets = new Map(art.assets.map((a) => [a.id, a]));
  const textures = new Map<string, Texture>();
  const props = new Map<string, Sprite>();
  const cut = { zoom: 1, hand: 0 };
  const timeline = gsap
    .timeline({ paused: true })
    .to(cut, { zoom: 1.05, duration: 0.75 }, 0)
    .to(cut, { zoom: 1, duration: 0.85 }, 0.8)
    .to(cut, { hand: 1, duration: 0.55, ease: "power1.inOut" }, 2.9);
  let disposed = false;
  const cleanup = () => {
    if (disposed) return;
    disposed = true;
    timeline.kill();
    for (const tex of textures.values()) tex.destroy(true);
    textures.clear();
  };
  signal.addEventListener("abort", cleanup, { once: true });
  world.sortableChildren = true;
  function layer(
    id: string,
    tex: Texture,
    x: number,
    y: number,
    width: number,
    source = id,
  ) {
    const a = assets.get(source)!;
    const s = new Sprite(tex);
    s.anchor.set(a.anchor.x, a.anchor.y);
    s.zIndex = a.z;
    s.position.set(x, y);
    s.scale.set(width / a.width);
    if (id === "florist") {
      // Clip behind the solid front panel, above the gap under the counter.
      const mask = new Graphics()
        .rect(x - width, y - s.height, width * 2, s.height - 60)
        .fill(0xffffff);
      world.addChild(mask);
      s.mask = mask;
    }
    props.set(id, s);
    world.addChild(s);
  }
  async function load(id: string) {
    const a = assets.get(id);
    if (!a) return;
    const img = new Image();
    img.src = imageUrl(a.file);
    await img.decode();
    if (disposed) return;
    if (img.naturalWidth !== a.width || img.naturalHeight !== a.height)
      throw Error(id);
    const tex = Texture.from(img, true);
    tex.source.autoGenerateMipmaps = true;
    textures.set(id, tex);
    if (layout[id]) layer(id, tex, ...layout[id]);
    if (id === "neutral") {
      layer("left", tex, 379, 690, 630, id);
      layer("right", tex, 1061, 690, 630, id);
    }
  }
  const initial =
    neutral && assets.has("neutral")
      ? ["street", "tree", "neutral", "anna", "envelope", "sign"]
      : [...firstFrame];
  try {
    await Promise.all(initial.map(load));
  } catch (e) {
    cleanup();
    throw e;
  }
  if (disposed) return;
  const extras = neutral
    ? ["annaStep", "annaPass", "annaStop"]
    : [
        "annaStep",
        "annaPass",
        "annaStop",
        "annaLift",
        "walkerPass",
        "mintClosed",
        "irisClosed",
        "lamp",
      ];
  // Delayed layers are optional. A failed decorative layer cannot block a payment.
  const loading = Promise.allSettled(extras.map(load));
  const people = (["A", "B"] as const).map((role) => {
    const person = new Sprite(textures.get("anna")!);
    const letter = new Sprite(textures.get("envelope")!);
    const shadow = new Graphics();
    for (let n = 1; n <= 10; n++)
      shadow
        .ellipse(0, 0, n * 15, n * 2.4)
        .fill({ color: 0x5c371b, alpha: 0.034 });
    shadow.zIndex = 39;
    person.zIndex = assets.get("anna")!.z;
    letter.zIndex = assets.get("envelope")!.z;
    letter.anchor.set(0.5, 1);
    for (const s of [person, letter]) {
      s.eventMode = "static";
      s.cursor = "pointer";
      s.on("pointertap", () => click(role));
    }
    world.addChild(shadow, person, letter);
    return { person, letter, shadow };
  });
  const routePoints = (route: Manifest["routes"]["desktop"]) => {
    const a = route.irisExit,
      b = route.mintEntry;
    const between = (k: number) => ({
      x: a.x + (b.x - a.x) * k,
      y: a.y + (b.y - a.y) * k + 0.09,
    });
    return [
      a,
      route.pass ?? between(0.25),
      route.via ?? between(0.5),
      route.lift ?? between(0.65),
      route.step ?? between(0.75),
      b,
    ];
  };
  const routes = {
    desktop: routePoints(art.routes.desktop),
    mobile: routePoints(art.routes.mobile),
  };
  function draw(f: Frame, w: number, h: number) {
    const mobile = w < 560;
    const route = mobile ? "mobile" : "desktop";
    const path = routes[route];
    const issue = f.story >= 0 && f.story < 800;
    const fromMint = !f.neutral && f.b >= 0 && f.a < 0;
    const counterX = fromMint ? 430 : 1010;
    timeline.time(Math.max(0, f.story) / 1000);
    const scale = w / 1440;
    world.pivot.set(counterX, 478);
    world.position.set(counterX * scale, (478 + (mobile ? 30 : 0)) * scale);
    world.scale.set(scale * cut.zoom);
    const night = f.evening;
    for (const [id, s] of props) {
      s.alpha =
        id === "florist"
          ? (fromMint ? f.story >= 2100 : issue)
            ? 1
            : 0
          : id === "lamp" || id.endsWith("Closed")
            ? night
            : id === "station" ||
                id === "counter" ||
                id === "mint" ||
                id === "iris"
              ? 1 - night
              : 1;
    }
    let envelope;
    for (let i = 0; i < 2; i++) {
      const { person, letter, shadow } = people[i];
      person.eventMode = letter.eventMode = f.ambient ? "none" : "static";
      const progress = i ? f.b : f.a;
      shadow.visible = person.visible = letter.visible = progress >= 0;
      if (progress < 0) continue;
      const reverse = !!i;
      const q = reverse ? 1 - progress : progress;
      const p = q <= 0.5 ? q * 4 : 2 + (q - 0.5) * 6;
      const k = Math.min(4, Math.floor(p)),
        u = p - k;
      const source = path[k],
        target = path[k + 1];
      const origin = issue && !fromMint ? art.routes[route].issue : undefined;
      // Passers-by stay on the pavement, away from both shop entrances.
      const x = f.ambient
        ? reverse
          ? 185 + 865 * progress
          : 1210 - 970 * progress
        : (origin?.x ?? source.x + (target.x - source.x) * u) * 1440;
      const y = f.ambient
        ? (reverse ? 790 : 705) - (mobile ? 30 : 0)
        : ((origin?.y ?? source.y + (target.y - source.y) * u) * h) / scale -
          (mobile ? 30 : 0);
      const idx =
        p < 0.13 ? 0 : p > 4.9 ? 5 : Math.max(1, Math.min(4, Math.round(p)));
      const walking = progress > 0 && progress < 1;
      const stride =
        walking && Math.floor(progress * (f.ambient ? 60 : 10)) % 2 === 1;
      const candidate =
        reverse && !f.neutral
          ? stride || !textures.has("walkerPass")
            ? "walker"
            : "walkerPass"
          : f.ambient
            ? stride
              ? "annaPass"
              : "anna"
            : poses[idx];
      const pose = textures.has(candidate) ? candidate : "anna";
      const a = assets.get(pose)!;
      const withDog = pose === "walker" || pose === "walkerPass";
      const width = withDog
        ? 385
        : f.ambient
          ? 238
          : issue
            ? 247
            : sizes[k] + (sizes[k + 1] - sizes[k]) * u;
      const flip = withDog ? 1 : issue || reverse ? -1 : 1;
      person.texture = textures.get(pose)!;
      person.anchor.set(a.anchor.x, a.anchor.y);
      person.position.set(x, y);
      person.scale.set((flip * width) / a.width, width / a.width);
      shadow.position.set(x + (withDog ? 0 : 48), y + 5);
      shadow.scale.set(withDog ? 1 : width / 270);
      // Free hand in each 820×710 walking pose. Keep the fingers over the flap.
      const hand =
        pose === "walker"
          ? { x: 108 / a.width, y: 397 / a.height }
          : pose === "walkerPass"
            ? { x: 159 / a.width, y: 410 / a.height }
            : (a.hand ?? { x: 0.16, y: 0.3 });
      const handX = x + (hand.x - a.anchor.x) * width * flip;
      const handY =
        y + (hand.y - a.anchor.y) * person.height + (withDog ? 0 : 3);
      letter.zIndex = withDog ? person.zIndex - 1 : assets.get("envelope")!.z;
      letter.scale.set(
        (issue ? 106 : mobile ? 125 : 110) / assets.get("envelope")!.width,
      );
      const gripX = withDog ? handX - letter.width * 0.27 : handX;
      const gripY = withDog ? handY + letter.height * 0.88 : handY;
      letter.position.set(
        issue && !fromMint
          ? counterX
          : gripX + cut.hand * (fromMint ? 90 : -90),
        issue && !fromMint ? 478 : gripY + cut.hand * (fromMint ? -70 : 38),
      );
      letter.alpha = f.ambient ? 0 : 1 - cut.hand;
      // The idle home scene has no camera zoom. Match the HTML hit area
      // to the sprite's bottom-center anchor in canvas CSS pixels.
      if (f.home && f.story < 0) {
        envelope = {
          left: letter.x * scale + "px",
          top:
            (letter.y + (mobile ? 30 : 0) - letter.height / 2) * scale + "px",
          "--letter-width": letter.width * scale + "px",
          "--letter-height": letter.height * scale + "px",
        };
      }
    }
    return envelope;
  }
  return { draw, cleanup, loading };
}
