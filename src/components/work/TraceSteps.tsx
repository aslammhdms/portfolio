import { traces } from '../../content';
import useReadingTrace from '../../hooks/useReadingTrace';
import { useTrace } from '../../lib/trace';

/**
 * A diagram's trace written out, for the case study: the same steps the button walks
 * through, as an ordered list. Each number repeats the badge that step puts on the
 * drawing, and is filled once the step is lit (data-on; data-now for the current one),
 * whichever way the trace runs: the button's timed run, or the reader's own scrolling
 * past these lines (useReadingTrace). The text is always there, so the list reads the
 * same with nothing lit.
 */
export default function TraceSteps({ id, open }: { id: string; open: boolean }) {
  const { step } = useTrace(id);
  const ref = useReadingTrace(id, open);

  return (
    <ol className="case-steps" role="list" ref={ref}>
      {traces[id].steps.map((item, index) => (
        <li key={item.id} data-on={index < step ? '' : undefined} data-now={index === step - 1 ? '' : undefined}>
          {item.text}
        </li>
      ))}
    </ol>
  );
}
