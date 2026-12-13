import { Graphics, Container } from "pixi.js";
import type { Frame } from "./scene.ts";
import type { Role } from "../domain/terms.ts";
function building(color: number) {
  const g = new Graphics();
  g.roundRect(-106, -136, 212, 136, 6)
    .fill(0xfffdf7)
    .stroke({ color: 0x647774, width: 2 });
  g.rect(-84, -84, 86, 62).fill(0xd0e3e1).rect(24, -87, 58, 87).fill(0x567475);
  g.rect(30, -81, 46, 54).fill(0xd0e3e1).circle(36, -17, 3).fill(0xffffff);
  g.rect(-115, -140, 230, 18).fill(color);
  for (let i = 0; i < 10; i++)
    g.roundRect(-115 + i * 23, -122, 23, 24, 5).fill(i % 2 ? 0xffffff : color);
  return g;
}
function walker() {
  const actor = new Container();
  const legs = [-4, 4].map((x) => {
    const leg = new Graphics().roundRect(-2, 0, 5, 16, 2).fill(0x37484a);
    leg.position.set(x, -16);
    actor.addChild(leg);
    return leg;
  });
  actor.addChild(
    new Graphics()
      .roundRect(-10, -41, 20, 27, 6)
      .fill(0xe4ac2a)
      .circle(0, -49, 10)
      .fill(0x714e41)
      .circle(1, -47, 8)
      .fill(0xffd9b7),
  );
  const letter = new Graphics()
    .rect(-11, -9, 22, 17)
    .fill(0xfffdf4)
    .stroke({ width: 1.6, color: 0x344742 })
    .moveTo(-11, -9)
    .lineTo(0, 0)
    .lineTo(11, -9)
    .stroke({ width: 1.6, color: 0x344742 });
  actor.addChild(letter);
  return { actor, legs, letter };
}

export function temporary(world: Container, click: (role: Role) => void) {
  const shapes = [building(0x70ad9c), building(0xb194b9)];
  const road = new Graphics();
  world.addChild(road, ...shapes);
  const people = (["A", "B"] as const).map((role) => {
    const w = walker();
    w.actor.eventMode = "static";
    w.actor.cursor = "pointer";
    w.actor.on("pointertap", () => click(role));
    world.addChild(w.actor);
    return w;
  });
  let width = 0,
    height = 0;
  function draw(frame: Frame, w: number, h: number) {
    const scale = Math.min(1, w / 520, h / 240);
    if (width !== w || height !== h) {
      width = w;
      height = h;
      road
        .clear()
        .rect(0, h * 0.72, w, h * 0.28)
        .fill(0xdce5e0)
        .rect(0, h * 0.84, w, 3)
        .fill(0xffffff);
      shapes.forEach((s, i) => {
        s.scale.set(scale);
        s.position.set(w * (i ? 0.76 : 0.24), h * 0.73);
      });
    }
    people.forEach(({ actor, legs, letter }, i) => {
      const progress = i ? frame.b : frame.a;
      actor.visible = progress >= 0;
      if (!actor.visible) return;
      const p = i ? 1 - progress : progress;
      const x = w * (0.76 - 0.52 * p);
      const step = Math.sin(x * 0.31);
      actor.position.set(
        x,
        h * (0.75 + Math.sin(Math.PI * p) * (i ? 0.16 : 0.08)) -
          Math.abs(step) * 1.5,
      );
      actor.scale.set(
        (i ? 1 : -1) * Math.max(0.75, scale),
        Math.max(0.75, scale),
      );
      legs[0].rotation = step * 0.55;
      legs[1].rotation = -step * 0.55;
      letter.visible = !frame.ambient;
      letter.position.set(13, -29);
    });
  }
  return { draw, cleanup: () => {}, loading: Promise.resolve() };
}
