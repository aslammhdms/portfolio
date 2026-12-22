import CountUp from './CountUp';
import { STATUS_LABEL, periodParts, type CaseStudy, type Figure, type Project, type ProjectFacts, type ProjectStatus } from '../../content';

/** Private / In progress / Live: a quiet label, not a button (no hover, no colour). */
export function StatusPill({ status }: { status: ProjectStatus }) {
  return (
    <span className="status-pill" data-status={status}>
      {STATUS_LABEL[status]}
    </span>
  );
}

/**
 * Employer, period, role and status. A row's rail on wide screens (one item per line)
 * and a single wrapping meta line on narrow ones; the labels are for screen readers.
 * A current period ends in 'now', the one mark in colour.
 */
export function ProjectMeta({ project, showRole = true }: { project: Project; showRole?: boolean }) {
  const period = periodParts(project.period);
  return (
    <dl className="project-meta">
      <div>
        <dt className="sr-only">Employer</dt>
        <dd>{project.org}</dd>
      </div>
      <div>
        <dt className="sr-only">Period</dt>
        <dd className="whitespace-nowrap">
          {period.start === period.end ? period.start : <>{period.start} – {period.current ? <span className="now">{period.end}</span> : period.end}</>}
        </dd>
      </div>
      {showRole && (
        <div>
          <dt className="sr-only">Role</dt>
          <dd>{project.role}</dd>
        </div>
      )}
      <div className="project-meta-status">
        <dt className="sr-only">Status</dt>
        <dd>
          <StatusPill status={project.status} />
        </dd>
      </div>
    </dl>
  );
}

/** The Cascadia stack line. Items wrap whole; no wrapped line starts with '·'. */
export function StackLine({ items, id }: { items: string[]; id: string }) {
  const labelId = `${id}-stack`;
  return (
    <div className="stack-line">
      <span className="stack-line-label" id={labelId}>
        Stack
      </span>
      <ul className="dot-list" role="list" aria-labelledby={labelId}>
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Report figures: condensed light numerals with the unit in Cascadia caps beside them,
 * top-aligned. Qualifiers ('~', '+') are set at full size, in ink. Where the symbols
 * would be read out literally, a spoken version replaces them for screen readers.
 * The numerals count up once on the way in (CountUp).
 */
export function Figures({ figures }: { figures: Figure[] }) {
  return (
    <ul className="figures" role="list" aria-label="Figures">
      {figures.map((figure) => (
        <li key={figure.unit} className="figure">
          {/* The numeral counts up as it comes into view (CountUp), so screen readers get
              the figure from the line below and never hear the count. */}
          <span className="figure-value" aria-hidden="true">
            <CountUp value={figure.value} />
          </span>{' '}
          <span className="figure-unit" aria-hidden="true">
            {figure.unit}
          </span>
          <span className="sr-only">{figure.spoken ?? `${figure.value} ${figure.unit}`}</span>
        </li>
      ))}
    </ul>
  );
}

/** Figures between hairlines, or the honest status or scope line in their place. */
export function Facts({ facts }: { facts: ProjectFacts }) {
  if (facts.kind === 'figures') return <Figures figures={facts.figures} />;
  return (
    <p className="row-line" data-kind={facts.kind}>
      <span className="row-line-label">
        {facts.kind === 'status' ? 'Status' : 'Scope'}
        <span className="sr-only">:</span>
      </span>{' '}
      <span className="row-line-text">
        {facts.kind === 'status' && <span className="dot" aria-hidden="true" />}
        {facts.text}
      </span>
    </p>
  );
}

/** Problem / Approach / Outcome as ledger rows. */
export function CaseStudyList({ study }: { study: CaseStudy }) {
  return (
    <dl className="case-study">
      <div>
        <dt>Problem</dt>
        <dd>{study.problem}</dd>
      </div>
      <div>
        <dt>Approach</dt>
        <dd>{study.approach}</dd>
      </div>
      <div>
        <dt>Outcome</dt>
        <dd>{study.outcome}</dd>
      </div>
    </dl>
  );
}
