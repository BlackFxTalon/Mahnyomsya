import { Application, Container } from "pixi.js";
import { art, type Frame } from "./scene.ts";
import type { Role } from "../domain/terms.ts";
import { diorama } from "./diorama.ts";
import { temporary } from "./temporary.ts";
declare const __APPROVED__: boolean;
export async function street(
  host: HTMLElement,
  signal: AbortSignal,
  click: (role: Role) => void,
  neutral: boolean,
  transparent = false,
) {
  const app = new Application();
  const world = new Container();
  let initialized = false,
    disposed = false;
  let model: Awaited<ReturnType<typeof diorama>> | ReturnType<typeof temporary>;
  function destroy() {
    if (disposed) return;
    disposed = true;
    if (initialized) app.destroy({ removeView: true }, { children: true });
    model?.cleanup();
  }
  try {
    await app.init({
      autoStart: false,
      preference: "webgl",
      background: transparent ? 0x000000 : art ? 0xfbf1e1 : 0xeff4f1,
      backgroundAlpha: transparent ? 0 : 1,
      antialias: true,
      resolution: Math.min(devicePixelRatio, 2),
      autoDensity: true,
    });
    initialized = true;
    if (signal.aborted) {
      destroy();
      return;
    }
    app.stage.addChild(world);
    model = __APPROVED__
      ? await diorama(world, art!, signal, click, neutral)
      : temporary(world, click);
    if (signal.aborted || !model) {
      destroy();
      return;
    }
    let width = 0,
      height = 0;
    function render(frame: Frame) {
      const w = host.clientWidth,
        h = host.clientHeight;
      if (!w || !h || disposed) return;
      if (width !== w || height !== h) {
        width = w;
        height = h;
        app.renderer.resize(w, h);
      }
      const envelope = model!.draw(frame, w, h);
      app.render();
      return envelope;
    }
    host.appendChild(app.canvas);
    return { render, destroy, loading: model.loading };
  } catch (e) {
    destroy();
    throw e;
  }
}
