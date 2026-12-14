import { useEffect, useRef } from 'react';
import { loadMotion } from '../../lib/motion';
import { motionReduced } from '../../lib/prefs';

/** '19', '100+', '~90': a whole number with an optional qualifier either side. Ranges like '2–3' stay as written. */
const COUNTABLE = /^([^\d]*)(\d+)([^\d]*)$/;

/**
 * A report figure that counts up from zero, once, the first time it comes into view.
 * The page is written with the final number (prerendered, no script, print), and only a
 * figure still below the screen when the page starts is set back to zero, so nothing that
 * is already on screen jumps. Its width is held at the final number's while it counts,
 * so the unit beside it does not move. Under reduced motion it is left as written.
 * Screen readers get the figure from its list item's text (see Figures), not this.
 */
export default function CountUp({ value }: { value: string }) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    const match = COUNTABLE.exec(value);
    if (!el || !match || motionReduced() || typeof IntersectionObserver === 'undefined') return;
    const [, before, digits, after] = match;
    const target = Number(digits);
    if (el.getBoundingClientRect().top < window.innerHeight) return;

    el.style.minWidth = `${el.getBoundingClientRect().width}px`;
    el.textContent = `${before}0${after}`;
    let stop: (() => void) | undefined;
    const finish = () => {
      stop?.();
      el.textContent = value;
      el.style.removeProperty('min-width');
    };

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        observer.disconnect();
        void loadMotion().then((motion) => {
          if (!motion || motionReduced()) return finish();
          const run = motion.animate(0, target, {
            duration: Math.min(1.4, 0.6 + target / 250),
            ease: [0.16, 1, 0.3, 1],
            onUpdate: (n) => {
              el.textContent = `${before}${Math.round(n)}${after}`;
            },
            onComplete: finish,
          });
          stop = () => run.stop();
        });
      },
      { threshold: 0.6 },
    );
    observer.observe(el);
    // Printing, or a jump past the figures, should never leave a zero behind.
    window.addEventListener('beforeprint', finish);
    return () => {
      observer.disconnect();
      window.removeEventListener('beforeprint', finish);
      finish();
    };
  }, [value]);

  return (
    <span ref={ref} className="figure-count">
      {value}
    </span>
  );
}
