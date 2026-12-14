// The one Motion function the page uses, in a module of its own so the lazy chunk holds
// only it (a dynamic import of 'motion' itself would bring the whole library).
export { animate } from 'motion';
