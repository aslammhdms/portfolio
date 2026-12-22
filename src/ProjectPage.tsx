import { Fragment, StrictMode } from 'react';
import {
  colophon,
  featuredProjects,
  mailtoHref,
  profile,
  projectPageHref,
  resumeHref,
  workAnchorId,
  type ProjectId,
} from './content';
// Imported here only, not from the content index: the home page's bundle has no use for it.
import { deepDives, type DeepDive } from './content/deepDives';
import StaticBar from './components/StaticBar';
import { ArrowRightIcon, ArrowUpRightIcon, DownloadIcon } from './components/icons';
import { PageVisual } from './components/work/diagrams/Visual';
import { Cells, FrameHead } from './components/work/diagrams/parts';
import { CaseStudyList, Facts, ProjectMeta, StackLine } from './components/work/parts';

const BASE = import.meta.env.BASE_URL;

function OutLink({ href, children }: { href: string; children: string }) {
  return (
    <a className="text-link" href={href} target="_blank" rel="noopener noreferrer">
      {children}
      <ArrowUpRightIcon />
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  );
}

/**
 * A featured project's own page, work/<id>/: prerendered (scripts/prerender.mjs), with its
 * own title, description, link preview and structured data, so a link to one project can be
 * sent, unfurled and found on its own. Everything comes from src/content, like the row on
 * the home page; nothing is hidden behind a button, and there is no app bundle.
 */
export default function ProjectPage({ id }: { id: ProjectId }) {
  const index = featuredProjects.findIndex((p) => p.id === id);
  const project = featuredProjects[index];
  const next = featuredProjects[(index + 1) % featuredProjects.length];
  const dive = deepDives[id];
  const { visual } = project;
  const trace = visual.kind === 'scope' || visual.kind === 'screens' ? undefined : visual.trace;
  const steps = visual.kind === 'scope' || visual.kind === 'screens' ? undefined : (trace?.steps ?? visual.steps);

  return (
    <StrictMode>
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <StaticBar current="work" />
      <main id="main" className="shell pp" tabIndex={-1} data-visual={visual.kind}>
        <header className="pp-head">
          <a className="pp-back" href={`${BASE}#${workAnchorId(id)}`}>
            <ArrowRightIcon />
            All work
          </a>
          <h1 className="pp-title">{project.name}</h1>
          <p className="pp-summary">{project.summary}</p>
          <ProjectMeta project={project} />
          {project.link && (
            <p className="pp-link">
              <OutLink href={project.link.href}>{project.link.label}</OutLink>
            </p>
          )}
        </header>

        <div className="pp-visual">
          <PageVisual visual={visual} />
        </div>

        <div className="pp-body">
          <Facts facts={project.facts} />
          <section aria-labelledby="pp-case">
            <h2 id="pp-case">Case study</h2>
            <CaseStudyList study={project.caseStudy} />
          </section>
          <section aria-labelledby="pp-built">
            <h2 id="pp-built">What I built</h2>
            <ul className="row-bullets" role="list">
              {project.bullets.map((bullet) => (
                <li key={bullet.lead}>
                  <b>{bullet.lead}</b> {bullet.text}
                </li>
              ))}
            </ul>
          </section>
          {steps && (
            <section aria-labelledby="pp-steps">
              <h2 id="pp-steps">{trace ? trace.button : 'How it fits together'}</h2>
              <ol className="trace-steps" role="list">
                {steps.map((step) => (
                  <li key={step.id}>{step.text}</li>
                ))}
              </ol>
            </section>
          )}
          <StackLine items={project.stack} id="pp" />
        </div>

        {dive && <Dive dive={dive} />}

        <nav className="pp-next" aria-label="More">
          <a className="pp-next-link" href={projectPageHref(next.id)}>
            <span className="mono-label">Next project</span>
            <span className="pp-next-name">
              {next.name}
              <ArrowRightIcon />
            </span>
          </a>
          <div className="pp-actions">
            <a className="pill pill-primary" href={mailtoHref}>
              Email me
            </a>
            <a className="pill pill-outline" href={resumeHref} download={profile.resume.fileName}>
              Resume
              <DownloadIcon />
            </a>
          </div>
        </nav>
      </main>
      <footer className="shell pp-foot">
        <p>{colophon.copyright}</p>
      </footer>
    </StrictMode>
  );
}

/** Below the case study, for public code: the path of a change, the decisions, the limits. */
function Dive({ dive }: { dive: DeepDive }) {
  return (
    <>
      <section className="pp-flow" aria-labelledby="pp-flow">
        <div>
          <h2 id="pp-flow">How a change reaches the sheet</h2>
          <ol className="trace-steps" role="list">
            {dive.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </div>
        <figure className="dg-figure" aria-label={dive.flow.title}>
          <div className="dg">
            <p className="dg-label">{dive.flow.label}</p>
            <div className="dg-body dg-run">
              {dive.flow.frames.map((frame, i) => (
                <Fragment key={frame.id}>
                  {i > 0 && <div className="dg-arrow" aria-hidden="true" />}
                  <div className="dg-frame dg-lane" data-owner={frame.owner}>
                    <FrameHead node={frame} />
                    <Cells nodes={frame.items} label={frame.label} className={frame.items.length === 3 ? 'dg-cells-3' : 'dg-cells-2'} />
                  </div>
                </Fragment>
              ))}
            </div>
          </div>
        </figure>
      </section>

      <section className="pp-decisions" aria-labelledby="pp-decisions">
        <h2 id="pp-decisions">Where sync goes wrong, and what stops it</h2>
        <ol role="list">
          {dive.decisions.map((d) => (
            <li key={d.title}>
              <h3>{d.title}</h3>
              <div>
                <p>{d.problem}</p>
                <p className="pp-decision">{d.decision}</p>
                <p className="pp-proof">
                  <span>
                    Code: <OutLink href={d.code.href}>{d.code.label}</OutLink>
                  </span>
                  <span>
                    Test: <OutLink href={d.test.href}>{d.test.label}</OutLink>
                  </span>
                </p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="pp-limits" aria-labelledby="pp-limits">
        <h2 id="pp-limits">What it does not do</h2>
        <ul className="row-bullets" role="list">
          {dive.limits.map((limit) => (
            <li key={limit}>{limit}</li>
          ))}
        </ul>
      </section>
    </>
  );
}
