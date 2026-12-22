import { useEffect, useRef, useState } from 'react';
import { projectPageHref, workAnchorId, type ProjectId } from '../../content';
import { copyText } from '../../lib/clipboard';
import { LinkIcon } from '../icons';

type CopyState = 'idle' | 'copied' | 'failed';

const LABEL: Record<CopyState, string> = { idle: 'Copy link', copied: 'Copied', failed: 'Not copied' };
const ANNOUNCE: Record<CopyState, string> = {
  idle: '',
  copied: 'Link copied',
  failed: 'Could not copy. The link is now in the address bar.',
};

/**
 * Copies the address of the project's own page (…/work/<id>/), which unfurls with that
 * project's title and picture where a #fragment would show the home page's, and confirms in place: the label
 * flips to 'Copied' for two seconds. All three labels share one grid cell, so the
 * button never changes width. The URL is built at click time from the current page,
 * so it works on any host and base path.
 */
export default function CopyLink({ id, name }: { id: ProjectId; name: string }) {
  const [state, setState] = useState<CopyState>('idle');
  const timer = useRef(0);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const onClick = async () => {
    const ok = await copyText(new URL(projectPageHref(id), window.location.origin).href);
    // If the clipboard refused, put the row's address where it can still be copied by hand.
    if (!ok) window.history.replaceState(null, '', `#${workAnchorId(id)}`);
    setState(ok ? 'copied' : 'failed');
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setState('idle'), 2000);
  };

  return (
    <>
      <button type="button" className="copy-link" onClick={onClick} aria-label={`Copy link to ${name}`}>
        <LinkIcon />
        <span className="swap" aria-hidden="true">
          {(Object.keys(LABEL) as CopyState[]).map((key) => (
            <span key={key} data-on={key === state ? '' : undefined}>
              {LABEL[key]}
            </span>
          ))}
        </span>
      </button>
      <span className="sr-only" role="status">
        {ANNOUNCE[state]}
      </span>
    </>
  );
}
