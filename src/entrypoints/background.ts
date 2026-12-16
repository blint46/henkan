import { createCurrencyDataService } from '@/lib/currencies/service';

export default defineBackground(() => {
  const currencyData = createCurrencyDataService({
    get: (key) => browser.storage.local.get(key),
    set: (items) => browser.storage.local.set(items),
  });

  browser.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (!message || typeof message !== 'object' || !('type' in message)) {
      return;
    }

    let response: Promise<unknown> | null = null;
    if (message.type === 'henkan:currency-options') {
      response = currencyData.getCurrencies();
    } else if (
      message.type === 'henkan:currency-rates' &&
      'base' in message &&
      typeof message.base === 'string'
    ) {
      response = currencyData.getRates(message.base);
    }

    if (!response) return;
    void response.then(
      (result) => sendResponse(result),
      (error: unknown) =>
        sendResponse({
          error: error instanceof Error ? error.message : 'Currency request failed',
        }),
    );
    return true;
  });
});
