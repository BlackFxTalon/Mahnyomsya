import type { Directive } from "vue";
import { gsap } from "gsap";

const effects = new WeakMap<HTMLElement, gsap.core.Tween>();
function stop(el: HTMLElement) {
  effects.get(el)?.kill();
  effects.delete(el);
  el.style.removeProperty("transform");
}
export const vResultMotion: Directive<HTMLElement, number> = {
  updated(el, { value, oldValue }) {
    if (value === oldValue) return;
    stop(el);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    effects.set(
      el,
      gsap.fromTo(
        el,
        { y: 4 },
        {
          y: 0,
          duration: 0.2,
          ease: "power2.out",
          clearProps: "transform",
        },
      ),
    );
  },
  beforeUnmount: stop,
};
