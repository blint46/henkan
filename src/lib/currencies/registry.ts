export type CurrencyRegistry = {
  codes: Set<string>;
  symbols: Record<string, string>;
  aliasPatternSource: string;
  normalizeCode: (code: string) => string;
  normalizeAlias: (alias: string) => string;
  getCodeForAlias: (alias: string) => string | undefined;
};

const createCurrencyRegistry = (): CurrencyRegistry => {
  const normalizeCode = (code: string): string => code.trim().toUpperCase();
  const normalizeAlias = (alias: string): string =>
    alias.normalize('NFKC').trim().toLowerCase();

  const codes = new Set(
    `AED AFN ALL AMD ANG AOA ARS AUD AWG AZN BAM BBD BDT BHD BIF BMD BND BOB
     BRL BSD BTN BWP BYN BZD CAD CDF CHF CLP CMD CNH CNY COP CRC CUP CVE CZK
     DJF DKK DOP DZD EGP ERN ETB EUR FJD FKP GBP GEL GGP GHS GIP GMD GNF GTQ
     GYD HKD HNL HTG HUF IDR ILS IMP INR IQD IRR ISK JEP JMD JOD JPY KES KGS
     KHR KMF KPW KRW KWD KYD KZT LAK LBP LKR LRD LSL LYD MAD MDL MGA MKD MMK
     MNT MOP MRU MUR MVR MWK MXN MYR MZN NAD NGN NIO NOK NPR NZD OMR PAB PEN
     PGK PHP PKR PLN PYG QAR RON RSD RUB RWF SAR SBD SCR SDG SEK SGD SHP SLE
     SOS SRD SSP STN SVC SYP SZL THB TJS TMT TND TOP TRY TTD TWD TZS UAH UGX
     USD UYU UZS VES VND VUV WST XAF XCD XCG XDR XOF XPF YER ZAR ZMW ZWG`
      .trim()
      .split(/\s+/),
  );

  const symbols: Record<string, string> = {
    '$': 'USD',
    '€': 'EUR',
    '£': 'GBP',
    '¥': 'JPY',
    Ft: 'HUF',
    '₹': 'INR',
    '₽': 'RUB',
    '₺': 'TRY',
    '₴': 'UAH',
    '₦': 'NGN',
    '₱': 'PHP',
    '฿': 'THB',
    '₫': 'VND',
    '₪': 'ILS',
    '₲': 'PYG',
    '₵': 'GHS',
    '₸': 'KZT',
    '₼': 'AZN',
    '₾': 'GEL',
  };

  const explicitAliases: Record<string, string> = {
    dollar: 'USD',
    dollars: 'USD',
    euro: 'EUR',
    euros: 'EUR',
    pound: 'GBP',
    pounds: 'GBP',
    'pound sterling': 'GBP',
    'pounds sterling': 'GBP',
    sterling: 'GBP',
    peso: 'MXN',
    pesos: 'MXN',
    forint: 'HUF',
    forints: 'HUF',
    yen: 'JPY',
    rupee: 'INR',
    rupees: 'INR',
    yuan: 'CNY',
  };

  const aliases = new Map<string, string>();
  for (const code of codes) aliases.set(normalizeAlias(code), code);
  for (const [alias, code] of Object.entries(explicitAliases)) {
    aliases.set(normalizeAlias(alias), code);
  }

  const displayNames = new Intl.DisplayNames(['en'], { type: 'currency' });
  const registerDisplayNameAliases = (): void => {
    for (const code of codes) {
      const name = displayNames.of(code);
      if (!name || normalizeCode(name) === code) continue;

      const normalized = normalizeAlias(name);
      if (!aliases.has(normalized)) aliases.set(normalized, code);

      // English display names are singular; accept their regular plural spelling.
      if (!normalized.endsWith('s') && !aliases.has(`${normalized}s`)) {
        aliases.set(`${normalized}s`, code);
      }
    }
  };
  registerDisplayNameAliases();

  const escapeRegExp = (value: string): string =>
    value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const aliasPatternSource = [...aliases.keys()]
    .sort((first, second) => second.length - first.length)
    .map(escapeRegExp)
    .join('|');

  return {
    codes,
    symbols,
    aliasPatternSource,
    normalizeCode,
    normalizeAlias,
    getCodeForAlias: (alias) => aliases.get(normalizeAlias(alias)),
  };
};

export const currencyRegistry = createCurrencyRegistry();
