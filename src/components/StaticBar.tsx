import { sections } from '../content';
import { Wordmark } from './TopBar';

const BASE = import.meta.env.BASE_URL;

/** The top bar of the pages that run no script (404 and the project pages): plain links back to the home page. */
export default function StaticBar({ current }: { current?: string }) {
  return (
    <header className="topbar nf-bar" data-scrolled="">
      <div className="shell topbar-inner">
        <Wordmark href={BASE} />
        <nav aria-label="Sections">
          <ul className="nf-nav">
            {sections.map((s) => (
              <li key={s.id}>
                <a className="topbar-link" href={`${BASE}#${s.id}`} aria-current={s.id === current ? 'true' : undefined}>
                  {s.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  );
}
