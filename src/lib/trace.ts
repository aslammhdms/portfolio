import { useSyncExternalStore } from 'react';
import { traces, type DiagramStep } from '../content';
import { loadMotion } from './motion';
import { motionReduced } from './prefs';

/**
 * Diagram traces: one numbered walk through a diagram, never looping and never played
 * on a timer of the page's own. It runs in one of two ways. The diagram's button or the
 * terminal's `trace` plays a timed run (startTrace). Reading does the other: the steps
 * are written out in the project's row, beside the pinned diagram, and each one lights
 * as its sentence passes the middle of the screen and goes out again on the way back
 * up (followTrace, driven by useReadingTrace). The reader's scrolling is the clock.
 *
 * The highlight is set straight on the diagram's elements (data-lit = the step numbers
 * that lit a part), so the drawing needs no re-render; the button's pressed state, the
 * status line and the row's list of steps read this store. Reduced motion lights every
 * step of a timed run at once, and reading lights nothing.
 */
export interface TraceState {
  status: 'idle' | 'running' | 'done';
  /** The step shown (1-based), 0 before the first. */
  step: number;
  /** Set while the steps follow the reader's place in the row's list, not the timer. */
  reading?: boolean;
}

const IDLE: TraceState = { status: 'idle', step: 0 };
const NONE: Record<string, TraceState> = {};
let state: Record<string, TraceState> = NONE;
const listeners = new Set<() => void>();
const tokens: Record<string, number> = {};

/** At most this long from the first step to the last. */
const MAX_MS = 2500;
const STEP_MS = 450;

const set = (id: string, next: TraceState) => {
  state = { ...state, [id]: next };
  listeners.forEach((l) => l());
};

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function useTrace(id: string): TraceState {
  return useSyncExternalStore(subscribe, () => state[id] ?? IDLE, () => IDLE);
}

export const hasTrace = (id: string) => id in traces;

function root(id: string): HTMLElement | null {
  return document.querySelector<HTMLElement>(`.dg[data-diagram="${id}"]`);
}

/** The step each diagram last showed, so only a step forward flashes. */
const painted: Record<string, number> = {};

/**
 * The accent at 16% over a part's own fill: a see-through tint where the part has none,
 * a mixed solid where it has one (a filled chip must not turn see-through mid-flash).
 */
function washOver(rest: string, accent: string): string {
  const [r = 0, g = 0, b = 0, a = 1] = (rest.match(/[\d.]+/g) ?? []).map(Number);
  const [ar = 0, ag = 0, ab = 0] = accent.split(/[\s,]+/).map(Number);
  if (a === 0) return `rgba(${ar}, ${ag}, ${ab}, 0.16)`;
  const mix = (x: number, y: number) => Math.round(x * 0.84 + y * 0.16);
  return `rgba(${mix(r, ar)}, ${mix(g, ag)}, ${mix(b, ab)}, ${a})`;
}

/**
 * The parts a step has just lit take a wash of the accent that fades out over half a
 * second, so the eye goes to them; the inset line and the number stay (work.css). Only
 * on the way forward: stepping back, or a part lit again by a later step, would flash
 * what the reader has already seen. Skipped under reduced motion.
 */
function flash(nodes: HTMLElement[]) {
  if (!nodes.length || motionReduced()) return;
  void loadMotion().then((motion) => {
    if (!motion) return;
    const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent-ink').trim();
    if (!accent) return;
    nodes.forEach((node) => {
      if (!node.isConnected) return;
      const rest = getComputedStyle(node).backgroundColor;
      const run = motion.animate(
        node,
        { backgroundColor: [washOver(rest, accent), rest] },
        { duration: 0.6, ease: [0.2, 0, 0, 1] },
      );
      void run.finished.then(() => node.style.removeProperty('background-color'));
    });
  });
}

/** Light steps 1..upTo: each part gets the numbers of the steps that name it. */
function paint(id: string, upTo: number) {
  const el = root(id);
  const trace = traces[id];
  if (!el || !trace) return;
  el.querySelectorAll('[data-lit]').forEach((n) => {
    n.removeAttribute('data-lit');
    n.removeAttribute('data-lit-now');
  });
  const byNode = new Map<string, number[]>();
  trace.steps.slice(0, upTo).forEach((step, i) => step.nodes.forEach((n) => byNode.set(n, [...(byNode.get(n) ?? []), i + 1])));
  const all = Array.from(el.querySelectorAll<HTMLElement>('[data-node]'));
  byNode.forEach((numbers, nodeId) => {
    all
      .filter((n) => n.dataset.node === nodeId)
      .forEach((n) => {
        n.setAttribute('data-lit', numbers.join('·'));
        if (numbers[numbers.length - 1] === upTo) n.setAttribute('data-lit-now', '');
      });
  });
  el.setAttribute('data-trace-step', String(upTo));
  if (upTo > (painted[id] ?? 0)) {
    const fresh = new Set(trace.steps[upTo - 1]?.nodes ?? []);
    flash(all.filter((n) => fresh.has(n.dataset.node ?? '')));
  }
  painted[id] = upTo;
}

export function clearTrace(id: string) {
  tokens[id] = (tokens[id] ?? 0) + 1;
  const el = root(id);
  el?.querySelectorAll('[data-lit]').forEach((n) => {
    n.removeAttribute('data-lit');
    n.removeAttribute('data-lit-now');
  });
  el?.removeAttribute('data-trace-step');
  el?.removeAttribute('data-trace');
  painted[id] = 0;
  set(id, IDLE);
}

/**
 * Run the trace. `onStep` is called as each step lights (the terminal prints it
 * then). Resolves when the last step has been shown; a newer start or a clear
 * cancels it silently.
 */
export async function startTrace(id: string, onStep?: (step: DiagramStep, index: number) => void): Promise<void> {
  const trace = traces[id];
  if (!trace) return;
  // One timed trace on the page at a time. A diagram that follows its reader is left
  // lit: its steps are still where they were, and nothing would light it again until
  // the next one crossed the line.
  Object.keys(traces).forEach((other) => {
    const current = state[other] ?? IDLE;
    if (other !== id && current.status !== 'idle' && !current.reading) clearTrace(other);
  });
  const token = (tokens[id] = (tokens[id] ?? 0) + 1);
  const el = root(id);
  el?.setAttribute('data-trace', 'on');
  const n = trace.steps.length;

  if (motionReduced()) {
    paint(id, n);
    trace.steps.forEach((s, i) => onStep?.(s, i));
    set(id, { status: 'done', step: n });
    return;
  }

  const interval = Math.min(STEP_MS, MAX_MS / n);
  for (let i = 0; i < n; i++) {
    paint(id, i + 1);
    set(id, { status: 'running', step: i + 1 });
    onStep?.(trace.steps[i], i);
    await new Promise((r) => window.setTimeout(r, interval));
    if (tokens[id] !== token) return;
  }
  set(id, { status: 'done', step: n });
}

/**
 * Light steps 1..step at once, with no timer: the reader's place in the row's list of
 * steps decides the step. 0 puts out what reading lit, and leaves a timed run alone.
 * A timed run that is still playing is left to finish: the visitor asked for it, the
 * terminal is printing its steps, and the page may still be scrolling to the diagram.
 * The next step to cross the line after it ends takes over. Other diagrams are not
 * touched: two rows can be on screen together, each following its own text, and they
 * would clear each other on every frame.
 */
export function followTrace(id: string, step: number) {
  const trace = traces[id];
  if (!trace) return;
  const current = state[id] ?? IDLE;
  if (current.status === 'running' && !current.reading) return;
  const upTo = Math.min(Math.max(step, 0), trace.steps.length);
  if (upTo === 0) {
    if (current.reading) clearTrace(id);
    return;
  }
  tokens[id] = (tokens[id] ?? 0) + 1;
  root(id)?.setAttribute('data-trace', 'on');
  paint(id, upTo);
  set(id, { status: upTo === trace.steps.length ? 'done' : 'running', step: upTo, reading: true });
}

/** The button. While the steps follow the reader it is not pressed, so it plays the timed run. */
export function toggleTrace(id: string) {
  const current = state[id] ?? IDLE;
  if (current.status === 'idle' || current.reading) void startTrace(id);
  else clearTrace(id);
}

/**
 * Bring a diagram into the clear part of the screen: below the top bar and above the
 * status bar or, if the terminal drawer is open, above the drawer. Resolves when the
 * scroll should be done.
 */
export async function revealDiagram(id: string): Promise<boolean> {
  const el = root(id);
  if (!el) return false;
  const rect = el.getBoundingClientRect();
  const drawer = document.getElementById('term-drawer');
  const drawerH = drawer && drawer.hasAttribute('data-open') ? drawer.offsetHeight : 0;
  const barH = document.querySelector('.statusbar')?.getBoundingClientRect().height ?? 0;
  const top = 72;
  const bottom = window.innerHeight - Math.max(drawerH, 0) - barH - 8;
  if (rect.top >= top - 8 && rect.bottom <= bottom) return true;
  const slack = Math.max(8, (bottom - top - rect.height) / 2);
  window.scrollTo({ top: window.scrollY + rect.top - top - slack, behavior: motionReduced() ? 'auto' : 'smooth' });
  await new Promise((res) => window.setTimeout(res, motionReduced() ? 50 : 700));
  return true;
}
