import { useEffect, useRef } from 'react';
import { useReducedMotion } from '../lib/prefs';
import { followTrace } from '../lib/trace';
import useMediaQuery from './useMediaQuery';

/**
 * Where on the screen a step lights, as a share of its height: the first step at
 * FIRST_LINE, the last at LAST_LINE, the others evenly between. A band around the
 * middle and not one line, because the sentences are short: on one line all five light
 * within two turns of a mouse wheel, and the walk is over before it is noticed. The
 * band roughly doubles that distance. It cannot be much wider: the first step must not
 * light before the diagram is on screen, and the last must light while the diagram is
 * still pinned, which lasts only as long as the text below the list (see ProjectRow).
 */
const FIRST_LINE = 0.58;
const LAST_LINE = 0.42;

/**
 * For the trace's steps written out in a project's row: lights the diagram up to the
 * last step whose first line has passed its place around the middle of the screen, and
 * back again when the reader scrolls up (followTrace in lib/trace.ts). Only where the
 * diagram stays pinned beside the text (from 1024px, see work.css), and never under
 * reduced motion.
 *
 * The count is read from the steps' positions on scroll, once per frame, and only while
 * the list's row is on screen. The observer band of useActiveWorkRow would not do: a
 * step that jumps across the line between two frames (Page Down, a link to another
 * row) never enters the band, and the count would be left behind.
 */
export default function useReadingTrace<T extends HTMLElement = HTMLOListElement>(id: string) {
  const ref = useRef<T>(null);
  const beside = useMediaQuery('(min-width: 1024px)');
  const reduced = useReducedMotion();
  const on = beside && !reduced;

  useEffect(() => {
    const list = ref.current;
    const row = list?.closest('[data-work-row]');
    if (!on || !list || !row || typeof IntersectionObserver === 'undefined') return;

    const steps = Array.from(list.children);
    // What this hook last asked for. It starts at 0 without asking, so a row that is
    // still above its first step leaves a timed run from the button as it is.
    let shown = 0;
    let frame = 0;
    let listening = false;

    const read = () => {
      frame = 0;
      const height = window.innerHeight;
      const last = steps.length - 1;
      // The lines only move up from one step to the next, as the steps move down the
      // page, so the first step that has not passed its line ends the count.
      let reached = 0;
      while (reached < steps.length) {
        const share = last > 0 ? FIRST_LINE - ((FIRST_LINE - LAST_LINE) * reached) / last : 0.5;
        if (steps[reached].getBoundingClientRect().top > height * share) break;
        reached++;
      }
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
