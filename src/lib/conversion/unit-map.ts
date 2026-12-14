import type { Unit } from 'convert';
import type { UnitCategory } from '@/lib/units/types';

/** A conversion target offered in a popover. */
export type Peer = {
  /** Literal unit name accepted by `convert`. */
  unit: Unit;
  /** Short label shown in the popover. */
  label: string;
};

/**
 * Our stable unit IDs mapped to `convert` unit names. Units absent from this
 * map are highlighted but get no popover — see ROADMAP for expanding coverage.
 */
const CONVERT_UNITS = {
  // Temperature
  'temperature-celsius': '°C',
  'temperature-fahrenheit': '°F',
  'temperature-kelvin': 'K',
  'temperature-rankine': 'R',

  // Length
  'length-meter': 'm',
  'length-kilometer': 'km',
  'length-centimeter': 'cm',
  'length-millimeter': 'mm',
  'length-micrometer': 'µm',
  'length-nanometer': 'nm',
  'length-inch': 'in',
  'length-foot': 'ft',
  'length-yard': 'yd',
  'length-mile': 'mi',
  'length-nautical-mile': 'nmi',
  'length-light-year': 'ly',
  'length-parsec': 'pc',

  // Mass
  'mass-gram': 'g',
  'mass-kilogram': 'kg',
  'mass-milligram': 'mg',
  'mass-microgram': 'mcg',
  'mass-tonne': 't',
  'mass-pound': 'lb',
  'mass-ounce': 'oz',
  'mass-stone': 'st',

  // Volume
  'volume-liter': 'L',
  'volume-milliliter': 'mL',
  'volume-centiliter': 'cL',
  'volume-deciliter': 'dL',
  'volume-microliter': 'µL',
  'volume-cubic-meter': 'm³',
  'volume-cubic-centimeter': 'cm³',
  'volume-cubic-millimeter': 'mm³',
  'volume-cubic-inch': 'in³',
  'volume-cubic-foot': 'ft³',
  'volume-cubic-yard': 'yd³',
  'volume-gallon': 'gal',
  'volume-quart': 'qt',
  'volume-pint': 'pt',
  'volume-cup': 'cup',
  'volume-fluid-ounce': 'fl oz',
  'volume-tablespoon': 'tbsp',
  'volume-teaspoon': 'tsp',

  // Area
  'area-square-meter': 'm²',
  'area-square-kilometer': 'km²',
  'area-square-centimeter': 'cm²',
  'area-square-millimeter': 'mm²',
  'area-hectare': 'ha',
  'area-acre': 'ac',
  'area-square-inch': 'in²',
  'area-square-foot': 'ft²',
  'area-square-yard': 'yd²',
  'area-square-mile': 'mi²',

  // Energy
  'energy-joule': 'J',
  'energy-kilojoule': 'kJ',
  'energy-megajoule': 'MJ',
  'energy-gigajoule': 'GJ',
  'energy-watt-hour': 'Wh',
  'energy-kilowatt-hour': 'kWh',
  'energy-megawatt-hour': 'MWh',
  'energy-gigawatt-hour': 'GWh',

  // Pressure
  'pressure-pascal': 'Pa',
  'pressure-kilopascal': 'kPa',
  'pressure-megapascal': 'MPa',
  'pressure-gigapascal': 'GPa',
  'pressure-hectopascal': 'hPa',
  'pressure-bar': 'bar',
  'pressure-millibar': 'mbar',
  'pressure-pound-per-square-inch': 'psi',
  'pressure-atmosphere': 'atm',
  'pressure-inch-of-mercury': 'inHg',
  'pressure-torr': 'torr',

  // Power
  'power-watt': 'W',
  'power-kilowatt': 'kW',
  'power-megawatt': 'MW',
  'power-gigawatt': 'GW',
  'power-terawatt': 'TW',
  'power-horsepower': 'hp',

  // Force
  'force-newton': 'N',
  'force-kilonewton': 'kN',
  'force-meganewton': 'MN',
  'force-pound-force': 'lbf',
  'force-kilogram-force': 'kgf',
  'force-dyne': 'dyn',
  'force-kip': 'kip',

  // Time
  'time-second': 's',
  'time-millisecond': 'ms',
  'time-microsecond': 'µs',
  'time-nanosecond': 'ns',
  'time-minute': 'min',
  'time-hour': 'h',
  'time-day': 'd',
  'time-week': 'wk',
  'time-month': 'mo',
  'time-year': 'yr',
  'time-decade': 'decade',
  'time-century': 'century',

  // Data
  'data-byte': 'B',
  'data-kilobyte': 'KB',
  'data-megabyte': 'MB',
  'data-gigabyte': 'GB',
  'data-terabyte': 'TB',
  'data-petabyte': 'PB',
  'data-kibibyte': 'KiB',
  'data-mebibyte': 'MiB',
  'data-gibibyte': 'GiB',
  'data-tebibyte': 'TiB',
  'data-bit': 'bit',
  'data-kilobit': 'Kb',
  'data-megabit': 'Mb',
  'data-gigabit': 'Gb',
  'data-terabit': 'Tb',

  // Angle
  'angle-radian': 'rad',
  'angle-arcminute': 'arcmin',
  'angle-arcsecond': 'arcsec',
  'angle-gradian': 'grad',

  // Frequency
  'frequency-hertz': 'Hz',
  'frequency-kilohertz': 'kHz',
  'frequency-megahertz': 'MHz',
  'frequency-gigahertz': 'GHz',
  'frequency-terahertz': 'THz',
} satisfies Record<string, Unit>;

export const getConvertUnit = (id: string): Unit | undefined =>
  Object.prototype.hasOwnProperty.call(CONVERT_UNITS, id)
    ? CONVERT_UNITS[id as keyof typeof CONVERT_UNITS]
    : undefined;

/**
 * All distinct units `convert` knows for each supported category, keyed by our
 * category names. Aliases are collapsed into one labelled row per unit.
 */
export const PEERS_BY_CATEGORY: Partial<
  Record<UnitCategory, readonly Peer[]>
> = {
  temperature: [
    { unit: '°C', label: '°C' },
    { unit: '°F', label: '°F' },
    { unit: 'K', label: 'K' },
    { unit: 'R', label: '°R' },
  ],
  length: [
    { unit: 'mm', label: 'mm' },
    { unit: 'cm', label: 'cm' },
    { unit: 'm', label: 'm' },
    { unit: 'km', label: 'km' },
    { unit: 'in', label: 'in' },
    { unit: 'ft', label: 'ft' },
    { unit: 'yd', label: 'yd' },
    { unit: 'mi', label: 'mi' },
    { unit: 'nmi', label: 'nmi' },
    { unit: 'ly', label: 'ly' },
    { unit: 'pc', label: 'pc' },
  ],
  mass: [
    { unit: 'mg', label: 'mg' },
    { unit: 'g', label: 'g' },
    { unit: 'kg', label: 'kg' },
    { unit: 't', label: 't' },
    { unit: 'oz', label: 'oz' },
    { unit: 'lb', label: 'lb' },
    { unit: 'st', label: 'st' },
  ],
  volume: [
    { unit: 'mm³', label: 'mm³' },
    { unit: 'cm³', label: 'cm³' },
    { unit: 'mL', label: 'mL' },
    { unit: 'cL', label: 'cL' },
    { unit: 'dL', label: 'dL' },
    { unit: 'L', label: 'L' },
    { unit: 'm³', label: 'm³' },
    { unit: 'tsp', label: 'tsp' },
    { unit: 'tbsp', label: 'tbsp' },
    { unit: 'fl oz', label: 'fl oz' },
    { unit: 'cup', label: 'cup' },
    { unit: 'pt', label: 'pt' },
    { unit: 'qt', label: 'qt' },
    { unit: 'gal', label: 'gal' },
    { unit: 'in³', label: 'in³' },
    { unit: 'ft³', label: 'ft³' },
    { unit: 'yd³', label: 'yd³' },
  ],
  area: [
    { unit: 'mm²', label: 'mm²' },
    { unit: 'cm²', label: 'cm²' },
    { unit: 'm²', label: 'm²' },
    { unit: 'km²', label: 'km²' },
    { unit: 'in²', label: 'in²' },
    { unit: 'ft²', label: 'ft²' },
    { unit: 'yd²', label: 'yd²' },
    { unit: 'ac', label: 'ac' },
    { unit: 'ha', label: 'ha' },
    { unit: 'mi²', label: 'mi²' },
  ],
  energy: [
    { unit: 'J', label: 'J' },
    { unit: 'kJ', label: 'kJ' },
    { unit: 'MJ', label: 'MJ' },
    { unit: 'GJ', label: 'GJ' },
    { unit: 'Wh', label: 'Wh' },
    { unit: 'kWh', label: 'kWh' },
    { unit: 'MWh', label: 'MWh' },
    { unit: 'GWh', label: 'GWh' },
  ],
  pressure: [
    { unit: 'Pa', label: 'Pa' },
    { unit: 'hPa', label: 'hPa' },
    { unit: 'kPa', label: 'kPa' },
    { unit: 'MPa', label: 'MPa' },
    { unit: 'GPa', label: 'GPa' },
    { unit: 'mbar', label: 'mbar' },
    { unit: 'bar', label: 'bar' },
    { unit: 'torr', label: 'torr' },
    { unit: 'atm', label: 'atm' },
    { unit: 'psi', label: 'psi' },
    { unit: 'inHg', label: 'inHg' },
  ],
  power: [
    { unit: 'W', label: 'W' },
    { unit: 'kW', label: 'kW' },
    { unit: 'MW', label: 'MW' },
    { unit: 'GW', label: 'GW' },
    { unit: 'TW', label: 'TW' },
    { unit: 'hp', label: 'hp' },
  ],
  force: [
    { unit: 'dyn', label: 'dyn' },
    { unit: 'N', label: 'N' },
    { unit: 'kN', label: 'kN' },
    { unit: 'MN', label: 'MN' },
    { unit: 'kgf', label: 'kgf' },
    { unit: 'lbf', label: 'lbf' },
    { unit: 'kip', label: 'kip' },
  ],
  time: [
    { unit: 'ns', label: 'ns' },
    { unit: 'µs', label: 'µs' },
    { unit: 'ms', label: 'ms' },
    { unit: 's', label: 's' },
    { unit: 'min', label: 'min' },
    { unit: 'h', label: 'h' },
    { unit: 'd', label: 'd' },
    { unit: 'wk', label: 'wk' },
    { unit: 'mo', label: 'mo' },
    { unit: 'yr', label: 'yr' },
    { unit: 'decade', label: 'decade' },
    { unit: 'century', label: 'century' },
  ],
  data: [
    { unit: 'bit', label: 'bit' },
    { unit: 'Kb', label: 'Kb' },
    { unit: 'Mb', label: 'Mb' },
    { unit: 'Gb', label: 'Gb' },
    { unit: 'Tb', label: 'Tb' },
    { unit: 'B', label: 'B' },
    { unit: 'KB', label: 'KB' },
    { unit: 'MB', label: 'MB' },
    { unit: 'GB', label: 'GB' },
    { unit: 'TB', label: 'TB' },
    { unit: 'PB', label: 'PB' },
    { unit: 'KiB', label: 'KiB' },
    { unit: 'MiB', label: 'MiB' },
    { unit: 'GiB', label: 'GiB' },
    { unit: 'TiB', label: 'TiB' },
  ],
  angle: [
    { unit: 'rad', label: 'rad' },
    { unit: 'deg', label: 'deg' },
    { unit: 'grad', label: 'grad' },
    { unit: 'arcmin', label: 'arcmin' },
    { unit: 'arcsec', label: 'arcsec' },
    { unit: 'turn', label: 'turn' },
  ],
  frequency: [
    { unit: 'Hz', label: 'Hz' },
    { unit: 'kHz', label: 'kHz' },
    { unit: 'MHz', label: 'MHz' },
    { unit: 'GHz', label: 'GHz' },
    { unit: 'THz', label: 'THz' },
  ],
};
