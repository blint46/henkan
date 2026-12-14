/** Containers whose text is never scanned or highlighted. */
export const SKIP_SELECTOR = [
  'script', 'style', 'noscript', 'textarea', 'input', 'select', 'option',
  'button', 'code', 'pre', 'svg', 'math', 'canvas', 'iframe', 'template',
  '[contenteditable]:not([contenteditable="false"])',
].join(',');

export const isInsideSkipped = (element: Element): boolean =>
  element.closest(SKIP_SELECTOR) !== null;
