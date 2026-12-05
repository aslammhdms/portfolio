import { useEffect, useRef } from 'react';

/**
 * For a project row's visual column: keeps --visual-h (the height of the figure
 * inside it, in px) up to date on the column element. work.css pins the figure beside
 * the row's text and uses the value to tell a figure that fits between the top bar
 * and the status bar from one that does not. The height changes with the breakpoint,
 * when the fonts arrive and when 'Read as text' opens, so it is observed, not read
 * once. Nothing is set on the server or the first render; until then the CSS treats
 * the figure as fitting.
 */
export default function useVisualHeight<T extends HTMLElement = HTMLDivElement>() {
  const ref = useRef<T>(null);

  useEffect(() => {
    const column = ref.current;
    const figure = column?.firstElementChild;
    if (!column || !figure || typeof ResizeObserver === 'undefined') return;

    const observer = new ResizeObserver(() => {
      column.style.setProperty('--visual-h', `${Math.ceil(figure.getBoundingClientRect().height)}px`);
    });
    observer.observe(figure);
    return () => {
      observer.disconnect();
      column.style.removeProperty('--visual-h');
    };
  }, []);

  return ref;
}
