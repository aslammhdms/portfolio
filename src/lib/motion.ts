/**
 * Motion (motion.dev), loaded on first use so it never weighs on the first paint. Two
 * places use it: a diagram part flashes as a trace step lights it (lib/trace.ts), and
 * the report figures count up once as they come into view (components/work/CountUp.tsx).
 * Both check reduced motion before calling this, and the page reads the same without it.
 */
type MotionModule = typeof import('./motion-animate');

let loading: Promise<MotionModule | null> | null = null;

export function loadMotion(): Promise<MotionModule | null> {
  loading ??= import('./motion-animate').catch(() => {
    loading = null;
    return null;
  });
  return loading;
}
