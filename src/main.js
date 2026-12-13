import * as cronValidateModule from 'cron-validate';
import cronstrue from 'cronstrue';
import { parseCronExpression } from 'cron-schedule';
import CRONSTRUE_OPTIONS from './CRONSTRUE_OPTIONS.js';
import CRON_VALIDATE_OPTIONS from './CRON_VALIDATE_OPTIONS.js';
import SAMPLE_EXPRESSIONS from './SAMPLE_EXPRESSIONS.js';

const CRON_VALIDATE = cronValidateModule.default.default; // documented usage of cron-validate doesn't work
const EXPRESSION_INPUT_EL = document.getElementById('expression-input');
const EXPLANATION_EL = document.getElementById('explanation');
const NEXT_RUNS_EL = document.getElementById('next-runs');
const EXPAND_RUNS_BTN = document.getElementById('expand-runs-btn');
const FURTHER_RUNS_EL = document.getElementById('further-runs');
const FIRST_RUN_EL = document.getElementById('first-run');
const SECOND_RUN_EL = document.getElementById('second-run');
const THIRD_RUN_EL = document.getElementById('third-run');
const FOURTH_RUN_EL = document.getElementById('fourth-run');
const FIFTH_RUN_EL = document.getElementById('fifth-run');
const RUN_ELS = Object.freeze([FIRST_RUN_EL, SECOND_RUN_EL, THIRD_RUN_EL, FOURTH_RUN_EL, FIFTH_RUN_EL]);
const CRON_PARTS_MINUTE_SPAN = document.getElementById('cron-parts__minute');
const CRON_PARTS_HOUR_SPAN = document.getElementById('cron-parts__hour');
const CRON_PARTS_DAY_SPAN = document.getElementById('cron-parts__day');
const CRON_PARTS_MONTH_SPAN = document.getElementById('cron-parts__month');
const CRON_PARTS_WEEKDAY_SPAN = document.getElementById('cron-parts__weekday');
const CRON_PARTS_SPANS = Object.freeze([CRON_PARTS_MINUTE_SPAN, CRON_PARTS_HOUR_SPAN, CRON_PARTS_DAY_SPAN, CRON_PARTS_MONTH_SPAN, CRON_PARTS_WEEKDAY_SPAN]);
const PARTS_TABLE_FULL = document.getElementById('parts__full');
const PARTS_TABLE_MINUTE = document.getElementById('parts__minute');
const PARTS_TABLE_HOUR = document.getElementById('parts__hour');
const PARTS_TABLE_DAY = document.getElementById('parts__day');
const PARTS_TABLE_MONTH = document.getElementById('parts__month');
const PARTS_TABLE_WEEKDAY = document.getElementById('parts__weekday');
const PARTS_TABLES = Object.freeze([PARTS_TABLE_FULL, PARTS_TABLE_MINUTE, PARTS_TABLE_HOUR, PARTS_TABLE_DAY, PARTS_TABLE_MONTH, PARTS_TABLE_WEEKDAY]);
const RANDOM_BTN = document.getElementById('random-btn');
const COPY_BTN = document.getElementById('copy-btn');
const CRON_MACROS = Object.freeze(['@yearly', '@annually', '@monthly', '@weekly', '@daily', '@hourly', '@reboot']);

let sampleExpressionsIndex = -1;

readHash();

function handleExpressionInput({ target: { value } }) {
  setHash(value);
  process(value);
}

function process(expression) {
  showError(false);
  showPartErrors([]);
  const normalizedExpression = normalize(expression);

  if (CRON_MACROS.includes(normalizedExpression)) { // cron-validate doesn't recognize macros
    explain(normalizedExpression);

    if (normalizedExpression === '@reboot') // event-based; no equivalent cron schedule
      NEXT_RUNS_EL.classList.add('invisible');
    else populateNextRuns(normalizedExpression);

    return;
  }

  const cronResult = CRON_VALIDATE(normalizedExpression, CRON_VALIDATE_OPTIONS);

  if (cronResult.isValid()) {
    explain(normalizedExpression);
    populateNextRuns(normalizedExpression);
  } else {
    showError(true);
    showPartErrors(getErroredParts(cronResult.error));
  }
}

function getErroredParts(errors) {
  if (errors.length === 5) return ['minute', 'hour', 'day', 'month', 'weekday'];

  const partPatternMap = { minute: 'minutes', hour: 'hours', day: 'daysOfMonth', month: 'months', weekday: 'daysOfWeek' };
  const erroredParts = [];

  for (const [part, pattern] of Object.entries(partPatternMap)) {
    for (let i = 0; i < errors.length; i++) {
      const error = errors[i];
      if (error.includes(`of ${pattern} field`)) {
        erroredParts.push(part);
        break;
      }
    }
  }

  return erroredParts;
}

function explain(expression) {
  const explanation = cronstrue.toString(expression, CRONSTRUE_OPTIONS);
  EXPLANATION_EL.innerText = explanation;
}

function handleExpressionInputClick() {
  const selectedIndex = EXPRESSION_INPUT_EL.selectionStart;
  if (selectedIndex !== EXPRESSION_INPUT_EL.selectionEnd || EXPRESSION_INPUT_EL.value[0] === '@') {
    highlightSelectedPart('');
    togglePartsTable('full');
    return;
  }

  const indexMap = cronPartIndexes(EXPRESSION_INPUT_EL.value);
  let selectedPart;

  for (const [name, { start, end }] of Object.entries(indexMap)) {
    if (selectedIndex < start || selectedIndex > end) continue;

    selectedPart = name;
    break;
  }

  highlightSelectedPart(selectedPart);
  togglePartsTable(selectedPart);
}

function handleExpressionInputBlur() {
  normalizeExpression();
  highlightSelectedPart('');
  togglePartsTable('full');
}

function normalize(expression) {
  return expression.trim().split(/\s+/).join(' ');
}

function normalizeExpression() {
  EXPRESSION_INPUT_EL.value = normalize(EXPRESSION_INPUT_EL.value);
}

function showError(bool) {
  EXPRESSION_INPUT_EL.classList.toggle('error', bool);
  EXPLANATION_EL.classList.toggle('invisible', bool);
  NEXT_RUNS_EL.classList.toggle('invisible', bool);
}

async function copy() {
  await navigator.clipboard.writeText(EXPRESSION_INPUT_EL.value);
  COPY_BTN.innerText = 'Copied';
  setTimeout(() => COPY_BTN.innerText = 'Copy', 3000);
}

function handleCronPartsSpanClick({ target }) {
  if (EXPRESSION_INPUT_EL.value[0] === '@') return; // don't handle macros

  const part = target.innerText;
  const partIndexes = cronPartIndexes(EXPRESSION_INPUT_EL.value);
  EXPRESSION_INPUT_EL.focus();
  EXPRESSION_INPUT_EL.setSelectionRange(partIndexes[part]['start'], partIndexes[part]['end']);
  highlightSelectedPart(part);
  togglePartsTable(part);
}

function highlightSelectedPart(name) {
  CRON_PARTS_SPANS.forEach(span => {
    span.classList.toggle('selected', span.innerText === name);
  });
}

function togglePartsTable(name) {
  PARTS_TABLES.forEach(table => {
    table.hidden = table.id !== `parts__${name.toLowerCase()}`;
  });
}

function randomize() {
  sampleExpressionsIndex++;
  if (sampleExpressionsIndex >= SAMPLE_EXPRESSIONS.length) sampleExpressionsIndex = 0;

  const expression = SAMPLE_EXPRESSIONS[sampleExpressionsIndex];
  EXPRESSION_INPUT_EL.value = expression;
  setHash(expression);
  process(expression);
}

function populateNextRuns(expression) {
  const cron = parseCronExpression(expression);

  for (const [i, date] of cron.getNextDates(RUN_ELS.length).entries()) {
    RUN_ELS[i].innerText = formatDate(date);
  }

  NEXT_RUNS_EL.classList.remove('invisible');
}

function handleExpandRunsBtnClick() {
  toggleFurtherRuns();
}

function toggleFurtherRuns() {
  FURTHER_RUNS_EL.hidden = !FURTHER_RUNS_EL.hidden;
}

function showPartErrors(erroredParts) {
  CRON_PARTS_SPANS.forEach(span => {
    span.classList.toggle('error', erroredParts.includes(span.innerText));
  });
}

function formatDate(date) {
  const pad = n => String(n).padStart(2, '0');

  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ` +
    `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function expressionToHash(expression) {
  return expression.replace(/ /g, '_');
}

function hashToExpression(hash) {
  return hash.replace(/_/g, ' ');
}

function cronPartIndexes(expression) {
  const cronPartIndexes = {
    minute: { start: undefined, end: undefined },
    hour: { start: undefined, end: undefined },
    day: { start: undefined, end: undefined },
    month: { start: undefined, end: undefined },
    weekday: { start: undefined, end: undefined },
  };
  const cronParts = Object.keys(cronPartIndexes);
  const cronPartValues = expression.split(/\s+/).filter(Boolean);

  for (let i = 0; i < cronParts.length; i++) {
    const partValue = cronPartValues[i];

    if (!partValue) { /* expression is invalid with less than 5 parts, so use last part's indexes */
      cronPartIndexes[cronParts[i]].start = cronPartIndexes[cronParts[i-1]]?.start || 0;
      cronPartIndexes[cronParts[i]].end = cronPartIndexes[cronParts[i-1]]?.end || 0;
      continue;
    }

    const startIndex = expression.indexOf(partValue);
    const endIndex = startIndex + partValue.length;

    // indexes registered, replace part value with blank string of same length
    expression = expression.replace(partValue, ' '.repeat(partValue.length));

    cronPartIndexes[cronParts[i]].start = startIndex;
    cronPartIndexes[cronParts[i]].end = endIndex;
  }

  return cronPartIndexes;
}

function readHash() {
  const expression = hashToExpression(window.location.hash).replace('#', '');
  if (!expression) return;

  EXPRESSION_INPUT_EL.value = expression;
  process(expression);
}

function setHash(expression) {
  const normalizedExpression = normalize(expression);
  window.location.hash = expressionToHash(normalizedExpression);
}

EXPRESSION_INPUT_EL.addEventListener('input', handleExpressionInput);
EXPRESSION_INPUT_EL.addEventListener('click', handleExpressionInputClick);
EXPRESSION_INPUT_EL.addEventListener('blur', handleExpressionInputBlur);
RANDOM_BTN.addEventListener('click', randomize);
COPY_BTN.addEventListener('click', copy);
EXPAND_RUNS_BTN.addEventListener('click', handleExpandRunsBtnClick);
CRON_PARTS_SPANS.forEach(span => span.addEventListener('click', handleCronPartsSpanClick));
