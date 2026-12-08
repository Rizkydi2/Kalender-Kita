import Lenis from 'lenis';
import 'lenis/dist/lenis.css';

let lenis = null;
export const lockScroll = (on) => (on ? lenis?.stop() : lenis?.start());
export const scrollToId = (id) => {
  const el = document.getElementById(id);
  if (!el) return;
  if (lenis) lenis.scrollTo(el, { offset: -80 });
  else el.scrollIntoView({ behavior: 'smooth' });
};

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const MAGNET = '.primary,.secondary,.outline,.danger,.icon-btn,.mobile-menu,.new-project-side';

// Smooth scrolling, spotlight, card tilt, and magnetic controls. No custom cursor or pointer dot.
export function initFx() {
  const off = [];
  const on = (target, event, handler, options) => {
    target.addEventListener(event, handler, options);
    off.push(() => target.removeEventListener(event, handler, options));
  };

  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!calm) {
    lenis = new Lenis({ lerp: 0.1 });
    let frame = requestAnimationFrame(function raf(time) {
      lenis?.raf(time);
      frame = requestAnimationFrame(raf);
    });
    off.push(() => {
      cancelAnimationFrame(frame);
      lenis?.destroy();
      lenis = null;
    });
  }

  if (!matchMedia('(hover: hover) and (pointer: fine)').matches || calm) {
    return () => off.forEach((cleanup) => cleanup());
  }

  const tracker = (selector, move, leave) => {
    let current = null;
    const handler = (event) => {
      const target = event.target.closest?.(selector) || null;
      if (current && current !== target) leave(current);
      current = target;
      if (target) move(target, event);
    };
    handler.reset = () => {
      if (current) leave(current);
      current = null;
    };
    return handler;
  };
  const relative = (target, event) => {
    const rect = target.getBoundingClientRect();
    return [event.clientX - rect.left, event.clientY - rect.top, rect];
  };

  const spotlight = tracker('.spot', (target, event) => {
    const [x, y] = relative(target, event);
    target.style.setProperty('--sx', `${x}px`);
    target.style.setProperty('--sy', `${y}px`);
  }, () => {});

  const tilt = tracker('.tilt', (target, event) => {
    const [x, y, rect] = relative(target, event);
    target.classList.add('live');
    target.style.setProperty('--rx', `${(0.5 - y / rect.height) * 8}deg`);
    target.style.setProperty('--ry', `${(x / rect.width - 0.5) * 10}deg`);
  }, (target) => {
    target.classList.remove('live');
    target.style.removeProperty('--rx');
    target.style.removeProperty('--ry');
  });

  const magnet = tracker(MAGNET, (target, event) => {
    if (target.disabled) return;
    const rect = target.getBoundingClientRect();
    const dx = event.clientX - (rect.left + rect.width / 2);
    const dy = event.clientY - (rect.top + rect.height / 2);
    target.style.translate = `${clamp(dx * 0.22, -8, 8)}px ${clamp(dy * 0.3, -6, 6)}px`;
  }, (target) => {
    target.style.translate = '';
  });

  on(document, 'pointermove', (event) => {
    if (event.pointerType === 'touch') return;
    spotlight(event);
    tilt(event);
    magnet(event);
  });
  on(document.documentElement, 'pointerleave', () => {
    tilt.reset();
    magnet.reset();
  });

  return () => off.forEach((cleanup) => cleanup());
}
