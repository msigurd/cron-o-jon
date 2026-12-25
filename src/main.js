import { CronExpression } from './CronExpression.js';

import SAMPLE_EXPRESSIONS from './SAMPLE_EXPRESSIONS.js';

const EXPRESSION_INPUT_EL = document.getElementById('expression-input');
const EXPLANATION_EL = document.getElementById('explanation');
const NEXT_RUNS_EL = document.getElementById('next-runs');
const EXPAND_RUNS_BTN = document.getElementById('expand-runs-btn');
const FURTHER_RUNS_EL = document.getElementById('further-runs');
const RUN_ELS = document.querySelectorAll('.run');
const CRON_PARTS_SPANS = document.querySelectorAll('.cron-part');
const PARTS_TABLES = document.querySelectorAll('.parts-table');
const RANDOM_BTN = document.getElementById('random-btn');
const COPY_BTN = document.getElementById('copy-btn');

let expression;
let sampleExpressionsIndex = -1;

process(EXPRESSION_INPUT_EL.value);
readHash();

function handleExpressionInput({ target: { value } }) {
  process(value);
  setHash();
}

function process(expressionStr) {
  showError(false);
  showPartErrors([]);

  setExpression(expressionStr);

  if (!expression.isValid()) {
    showError(true);
    showPartErrors(expression.erroredParts);
    return;
  }

  setExplanation();

  expression.isTimeBased() ? populateNextRuns() : NEXT_RUNS_EL.classList.add('invisible');
}

function setExpression(expressionStr) {
  expression = new CronExpression(expressionStr);
}

function setExplanation() {
  EXPLANATION_EL.innerText = expression.explain();
}

function handleExpressionInputClick({ target: { selectionStart }}) {
  if (expression.isMacro()) {
    dehighlight();
    return;
  }

  const selectedPart = expression.partAt(selectionStart);

  highlight(selectedPart ? selectedPart : 'weekday');
}

function handleExpressionInputSelect({ target: { selectionStart, selectionEnd } }) {
  if (expression.isMacro()) {
    dehighlight();
    return;
  }

  const selectedPart = expression.partAt(selectionStart, selectionEnd);

  selectedPart ? highlight(selectedPart) : dehighlight();
}

function handleExpressionInputBlur() {
  normalizeExpression();
  dehighlight();
}

function highlight(part) {
  highlightSelectedPart(part);
  togglePartsTable(part);
}

function dehighlight() {
  highlightSelectedPart('');
  togglePartsTable('full');
}

function normalizeExpression() {
  EXPRESSION_INPUT_EL.value = expression.toString();
  setExpression(EXPRESSION_INPUT_EL.value); // updates CronExpression#rawExpressionStr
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
  if (expression.isMacro()) return; // don't handle macros

  const part = target.innerText;
  const partIndexes = expression.partsIndexes;
  EXPRESSION_INPUT_EL.focus();
  EXPRESSION_INPUT_EL.setSelectionRange(partIndexes[part]['start'], partIndexes[part]['end']);
  highlight(part);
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
  process(expression);
  setHash();
}

function populateNextRuns() {
  for (const [i, date] of expression.nextDates(RUN_ELS.length).entries()) {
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

function readHash() {
  const expression = hashToExpression(window.location.hash).replace('#', '');
  if (!expression) return;

  EXPRESSION_INPUT_EL.value = expression;
  process(expression);
}

function setHash() {
  window.location.hash = expressionToHash(expression.toString());
}

EXPRESSION_INPUT_EL.addEventListener('input', handleExpressionInput);
EXPRESSION_INPUT_EL.addEventListener('click', handleExpressionInputClick);
EXPRESSION_INPUT_EL.addEventListener('keyup', handleExpressionInputClick);
EXPRESSION_INPUT_EL.addEventListener('select', handleExpressionInputSelect);
EXPRESSION_INPUT_EL.addEventListener('blur', handleExpressionInputBlur);
RANDOM_BTN.addEventListener('click', randomize);
COPY_BTN.addEventListener('click', copy);
EXPAND_RUNS_BTN.addEventListener('click', handleExpandRunsBtnClick);
CRON_PARTS_SPANS.forEach(span => span.addEventListener('click', handleCronPartsSpanClick));
