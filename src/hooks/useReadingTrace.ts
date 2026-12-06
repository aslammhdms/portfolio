import { useEffect, useRef } from 'react';
import { useReducedMotion } from '../lib/prefs';
import { followTrace } from '../lib/trace';
import useMediaQuery from './useMediaQuery';

/**
 * For the trace's steps written out in a case study: lights the diagram up to the last
 * step whose first line has crossed the middle of the screen, and back again when the
 * reader scrolls up (followTrace in lib/trace.ts). Only where the diagram stays pinned
 * beside the text (from 1024px, see work.css), only while the case study is open, and
 * never under reduced motion.
 *
 * The count is read from the steps' positions on scroll, once per frame, and only while
 * the list's row is on screen. The observer band of useActiveWorkRow would not do: a
 * step that jumps across the line between two frames (Page Down, a link to another
 * row) never enters the band, and the count would be left behind.
 */
export default function useReadingTrace<T extends HTMLElement = HTMLOListElement>(id: string, open: boolean) {
  const ref = useRef<T>(null);
  const beside = useMediaQuery('(min-width: 1024px)');
  const reduced = useReducedMotion();
  const on = open && beside && !reduced;

  useEffect(() => {
    const list = ref.current;
    const row = list?.closest('[data-work-row]');
    if (!on || !list || !row || typeof IntersectionObserver === 'undefined') return;

    const steps = Array.from(list.children);
    // What this hook last asked for. It starts at 0 without asking, so opening a case
    // study above its first step leaves a timed run from the button as it is.
    let shown = 0;
    let frame = 0;
    let listening = false;

    const read = () => {
      frame = 0;
      const line = window.innerHeight / 2;
      let reached = 0;
      while (reached < steps.length && steps[reached].getBoundingClientRect().top <= line) reached++;
      if (reached === shown) return;
      shown = reached;
      followTrace(id, reached);
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(read);
    };
    const listen = (next: boolean) => {
      if (next === listening) return;
      listening = next;
      if (next) {
        window.addEventListener('scroll', schedule, { passive: true });
        window.addEventListener('resize', schedule);
      } else {
        window.removeEventListener('scroll', schedule);
        window.removeEventListener('resize', schedule);
      }
    };

    // One more reading as the row arrives and as it leaves: a jump that takes it off the
    // screen can be reported here before its scroll event, and the count must not stay
    // where it was.
    const observer = new IntersectionObserver((entries) => {
      // Several records can arrive together; the last one is where the row is now.
      listen(entries[entries.length - 1].isIntersecting);
      schedule();
    });
    observer.observe(row);

    return () => {
      observer.disconnect();
      listen(false);
      if (frame) window.cancelAnimationFrame(frame);
      if (shown > 0) followTrace(id, 0);
    };
  }, [id, on]);

  return ref;
}
