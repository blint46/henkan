import { startSelectionConverter } from './selection';

export default defineContentScript({
  matches: ['<all_urls>'],
  runAt: 'document_idle',
  main(ctx) {
    startSelectionConverter(ctx);
  },
});
