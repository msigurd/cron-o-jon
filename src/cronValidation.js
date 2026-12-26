/*
 * Validates cron expressions of 5 fields (minute to weekday) or 6 fields (starting with second).
 * An expression is valid when both cron-schedule and cronstrue can parse it, with two exceptions:
 * - Steps so large that they only match the first value of the field or range are invalid.
 *   For example, every 90 minutes would run hourly. Steps of exactly one full cycle are
 *   still valid for *, as every 60 minutes does run hourly.
 * - Signed numbers, like -0 and +5, are invalid.
 */

const MACROS = Object.freeze(['@yearly', '@annually', '@monthly', '@weekly', '@daily', '@hourly']);
// maxStep is the largest n allowed in */n. For most fields, it's the number of values before the field
// starts over, like 60 for minutes. The number of days varies by month, so day uses 30 instead: */30
// matches day 1 and 31, while */31 would only match day 1.
const FIELDS = Object.freeze([
  { name: 'second', min: 0, max: 59, maxStep: 60 },
  { name: 'minute', min: 0, max: 59, maxStep: 60 },
  { name: 'hour', min: 0, max: 23, maxStep: 24 },
  { name: 'day', min: 1, max: 31, maxStep: 30 },
  {
    name: 'month', min: 1, max: 12, maxStep: 12,
    aliases: { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 },
  },
  {
    name: 'weekday', min: 0, max: 7, maxStep: 7,
    aliases: { mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6, sun: 7 },
  },
]);
const FIELDS_WITHOUT_SECOND = Object.freeze(FIELDS.slice(1));

const NUMBER = /^\d+$/;
const RANGE = /^(?:\*|([^-/]+)-([^-/]+))(?:\/(\d+))?$/; // *, */step, start-end, start-end/step

export function isValidCron(expression) {
  if (MACROS.includes(expression)) return true;

  const parts = split(expression);

  return fieldsFor(parts) !== undefined && invalidFieldsOf(parts).length === 0;
}

// Returns no fields when the number of fields is wrong, as no single field is at fault
export function invalidFields(expression) {
  if (MACROS.includes(expression)) return [];

  const parts = split(expression);

  return fieldsFor(parts) ? invalidFieldsOf(parts) : [];
}

function split(expression) {
  return typeof expression === 'string' ? expression.trim().split(/ +/) : [];
}

function fieldsFor(parts) {
  return [FIELDS_WITHOUT_SECOND, FIELDS].find(fields => fields.length === parts.length);
}

function invalidFieldsOf(parts) {
  const invalid = fieldsFor(parts).filter((field, i) => !isValidPart(parts[i], field)).map(({ name }) => name);

  if (parts.length === FIELDS.length && !invalid.includes('weekday') && !isValidIfReadAsYear(parts)) {
    invalid.push('weekday');
  }

  return invalid;
}

function isValidPart(part, field) {
  if (!part.includes(',')) return isValidItem(part, field);

  // Lists tolerate surrounding whitespace, such as tabs
  return part.trim().split(',').every(item => isValidItem(item, field));
}

function isValidItem(item, field) {
  const range = RANGE.exec(item);
  if (!range) return isWithin(toNumber(item, field), field);

  const [, startStr, endStr, stepStr] = range;
  const step = stepStr === undefined ? undefined : Number(stepStr);
  if (startStr === undefined) return isValidStep(step, field.maxStep); // * or */step

  let start = toNumber(startStr, field);
  const end = toNumber(endStr, field);
  if (field.name === 'weekday' && start === 7 && end !== 7) start = 0; // sunday can also start a range

  if (!isWithin(start, field) || !isWithin(end, field) || start > end) return false;

  const length = end - start;

  return isValidStep(step, field.name === 'weekday' ? Math.min(length, 6) : length); // 0 and 7 are both sunday
}

function isValidStep(step, max) {
  return step === undefined || (step >= 1 && step <= max);
}

function toNumber(value, { aliases = {} }) {
  const alias = value.toLowerCase();
  if (Object.hasOwn(aliases, alias)) return aliases[alias];

  return NUMBER.test(value) ? Number(value) : NaN;
}

function isWithin(number, { min, max }) {
  return number >= min && number <= max;
}

// With 6 fields, cronstrue takes a last field with 4 digits in a row (like 0005) for a year.
// It then reads the first five fields as minute to weekday, so they must be valid as those too.
function isValidIfReadAsYear(parts) {
  const last = parts.at(-1);
  if (!looksLikeYear(last)) return true;

  return !/[a-z]/i.test(last) && FIELDS_WITHOUT_SECOND.every((field, i) => isValidPart(parts[i], field));
}

function looksLikeYear(part) {
  const items = part.trim().split(',');

  // Leading zeros are dropped from single numbers in lists, including ranges like 0005-5
  return items.some(item => /\d{4}/.test(item) && !(items.length > 1 && isSingleNumber(item)));
}

function isSingleNumber(item) {
  const [, start, end] = /^(\d+)-(\d+)$/.exec(item) ?? [];

  return NUMBER.test(item) || (start !== undefined && Number(start) === Number(end));
}
