import { traces } from '../../content';
import useReadingTrace from '../../hooks/useReadingTrace';
import { useTrace } from '../../lib/trace';

/**
 * A diagram's trace written out in the project's row: the same steps the button walks
 * through, as an ordered list under the trace's name. Each number repeats the badge
 * that step puts on the drawing, and is filled once the step is lit (data-on; data-now
 * for the current one), whichever way the trace runs: the button's timed run, or the
 * reader's own scrolling past these lines (useReadingTrace). The text is always there,
 * so the list reads the same with nothing lit.
 */
export default function TraceSteps({ id, labelId }: { id: string; labelId: string }) {
  const trace = traces[id];
  const { step } = useTrace(id);
  const ref = useReadingTrace(id);

  return (
    <div className="row-trace">
      <p className="row-trace-label" id={labelId}>
        {trace.button}
      </p>
      <ol className="trace-steps" role="list" aria-labelledby={labelId} ref={ref}>
        {trace.steps.map((item, index) => (
          <li key={item.id} data-on={index < step ? '' : undefined} data-now={index === step - 1 ? '' : undefined}>
            {item.text}
          </li>
        ))}
      </ol>
    </div>
  );
}
