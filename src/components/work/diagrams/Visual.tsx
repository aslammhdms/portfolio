import { useState } from 'react';
import { DIAGRAM_CAPTION, traces, asset, type Diagram, type ProjectVisual, type ScopePanel, type Screen, type ScreensPanel } from '../../../content';
import { toggleTrace, useTrace } from '../../../lib/trace';
import { ArrowUpRightIcon } from '../../icons';
import { DisclosurePanel, DisclosureToggle } from '../Disclosure';
import ModuleMap from './ModuleMap';
import ParallelRun from './ParallelRun';
import ProductMap from './ProductMap';

/** The visual column of a project row: a diagram for private work, a scope panel or real screens for public work. */
export default function Visual({ visual }: { visual: ProjectVisual }) {
  if (visual.kind === 'scope') return <ScopeFigure panel={visual} />;
  if (visual.kind === 'screens') return <ScreensFigure panel={visual} screens={visual.screens.slice(0, 2)} />;
  return <DiagramFigure diagram={visual} />;
}

/** The same visual on the project's own page, which runs no script: nothing to press. */
export function PageVisual({ visual }: { visual: ProjectVisual }) {
  if (visual.kind === 'scope') return <ScopeFigure panel={visual} />;
  if (visual.kind === 'screens') return <ScreensFigure panel={visual} screens={visual.screens} />;
  return (
    <figure className="dg-figure" aria-label={visual.title}>
      <div className="dg">
        <p className="dg-label">{visual.label}</p>
        <DiagramBody diagram={visual} />
      </div>
      <figcaption className="dg-caption">{DIAGRAM_CAPTION}</figcaption>
    </figure>
  );
}

function DiagramBody({ diagram }: { diagram: Diagram }) {
  switch (diagram.kind) {
    case 'module-map':
      return <ModuleMap map={diagram} />;
    case 'parallel-run':
      return <ParallelRun run={diagram} />;
    case 'product-map':
      return <ProductMap map={diagram} />;
  }
}

/**
 * A diagram in its panel, the caption, and 'Read as text': an ordered list that says
 * the same thing in sentences (closed by default). The steps carry data-step and
 * data-nodes, so a later terminal `trace` can walk them.
 */
function DiagramFigure({ diagram }: { diagram: Diagram }) {
  const [textOpen, setTextOpen] = useState(false);
  const textId = `dg-${diagram.id}-text`;

  return (
    <figure className="dg-figure" aria-label={diagram.title}>
      <div className="dg" data-diagram={diagram.id}>
        <p className="dg-label">{diagram.label}</p>
        <DiagramBody diagram={diagram} />
      </div>
      {traces[diagram.id] && <TraceControl id={diagram.id} />}
      <figcaption className="dg-caption">
        <span>{DIAGRAM_CAPTION}</span>
        <DisclosureToggle
          className="text-toggle"
          open={textOpen}
          controls={textId}
          onToggle={() => setTextOpen((open) => !open)}
        >
          Read as text
        </DisclosureToggle>
      </figcaption>
      <DisclosurePanel id={textId} open={textOpen}>
        <ol className="dg-text" role="list" data-diagram-text={diagram.id}>
          {diagram.steps.map((step) => (
            <li key={step.id} data-step={step.id} data-nodes={step.nodes.join(' ')}>
              {step.text}
            </li>
          ))}
        </ol>
      </DisclosurePanel>
    </figure>
  );
}

/**
 * 'Trace a ticket' / 'Trace a receipt': follows one example through the drawing, one
 * numbered step at a time (lib/trace.ts). Pressing again clears it. The current step is
 * also written out in a status line, so the walk-through never depends on seeing the
 * highlight.
 *
 * While the steps follow the reader through the row's own list instead (`reading`),
 * the button is not pressed and nothing is announced: the sentence is the one being
 * read, so the line only counts, 'Step 2 of 5'. That also keeps the figure's height
 * still while it is pinned.
 */
function TraceControl({ id }: { id: string }) {
  const trace = traces[id];
  const { status, step, reading } = useTrace(id);
  const current = status === 'idle' ? null : trace.steps[step - 1];
  const pressed = status !== 'idle' && !reading;
  return (
    <div className="dg-trace">
      <button type="button" className="pill pill-outline trace-btn" data-active={pressed ? '' : undefined} onClick={() => toggleTrace(id)}>
        {trace.button}
        {pressed && <span className="sr-only"> (press again to clear)</span>}
      </button>
      {/* One announcement when a timed walk ends; the per-step line below is for eyes only. */}
      <span className="sr-only" role="status">
        {status === 'done' && !reading ? `Trace finished: ${trace.steps.length} steps. The same list is under Read as text.` : ''}
      </span>
      <p className="trace-status" aria-hidden="true">
        {current && (
          <>
            <span className="trace-n">
              Step {step} of {trace.steps.length}
            </span>
            {!reading && <> {current.text}</>}
          </>
        )}
      </p>
    </div>
  );
}

/** Public work without screenshots: what was built, typeset, and a link to the live site. */
function ScopeFigure({ panel }: { panel: ScopePanel }) {
  return (
    <figure className="dg-figure" aria-label={`${panel.domain}: scope`}>
      <div className="dg dg-scope" data-diagram={panel.id}>
        <p className="dg-label">{panel.title}</p>
        <p className="scope-domain">{panel.domain}</p>
        <ul className="scope-pages" role="list" aria-label="Pages">
          {panel.pages.map((page) => (
            <li key={page.id} data-node={page.id}>
              <span className="dg-name">{page.label}</span>
              {page.detail && <span className="dg-detail">{page.detail}</span>}
            </li>
          ))}
        </ul>
        <ul className="dot-list scope-build" role="list" aria-label="How it is built">
          {panel.build.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>
      <figcaption className="dg-caption">
        <a className="dg-caption-link" href={panel.href} target="_blank" rel="noopener noreferrer">
          {panel.domain} · Visit live
          <ArrowUpRightIcon />
          <span className="sr-only">(opens in a new tab)</span>
        </a>
      </figcaption>
    </figure>
  );
}

/** App screens side by side. The dark shot of a pair is swapped in by CSS with the page's theme. */
function ScreensFigure({ panel, screens }: { panel: ScreensPanel; screens: Screen[] }) {
  const image = (screen: Screen, src: string, theme?: 'light' | 'dark') => (
    <img src={asset(src)} alt={screen.alt} width={panel.width} height={panel.height} loading="lazy" decoding="async" data-shot={theme} />
  );
  return (
    <figure className="dg-figure" aria-label={panel.title}>
      <ul className="shots" role="list">
        {screens.map((screen) => (
          <li key={screen.id}>
            {image(screen, screen.light, screen.dark ? 'light' : undefined)}
            {screen.dark && image(screen, screen.dark, 'dark')}
            <span className="shot-caption">{screen.caption}</span>
          </li>
        ))}
      </ul>
      <figcaption className="dg-caption">
        <span>{panel.note}</span>
        <a className="dg-caption-link" href={panel.link.href} target="_blank" rel="noopener noreferrer">
          {panel.link.label}
          <ArrowUpRightIcon />
          <span className="sr-only">(opens in a new tab)</span>
        </a>
      </figcaption>
    </figure>
  );
}
