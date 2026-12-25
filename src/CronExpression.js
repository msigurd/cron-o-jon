import cronstrue from 'cronstrue';
import { parseCronExpression } from 'cron-schedule';
import * as cronValidateModule from 'cron-validate';

const CRON_VALIDATE = cronValidateModule.default.default; // documented usage of cron-validate doesn't work
const CRON_VALIDATE_OPTIONS = Object.freeze({
  preset: 'npm-cron-schedule',
  override: {
    useSeconds: false,
  },
});
const CRONSTRUE_OPTIONS = Object.freeze({ verbose: false, use24HourTimeFormat: true });
const CRON_PARTS = Object.freeze(['minute', 'hour', 'day', 'month', 'weekday']);
const VALID_CRON_MACROS = Object.freeze(['@yearly', '@annually', '@monthly', '@weekly', '@daily', '@hourly', '@reboot']);

export class CronExpression {
  #expressionStr;
  #rawExpressionStr;

  constructor(expressionStr) {
    this.#expressionStr = this.#normalized(expressionStr);
    this.#rawExpressionStr = expressionStr;
  }

  toString() {
    return this.#expressionStr;
  }

  isValid() {
    return CRON_VALIDATE(this.#expressionStr, CRON_VALIDATE_OPTIONS).isValid() ||
      VALID_CRON_MACROS.includes(this.#expressionStr); // cron-validate doesn't recognize macros
  }

  explain() {
    this.#validate();

    return cronstrue.toString(this.#expressionStr, CRONSTRUE_OPTIONS);
  }

  nextDates(count) {
    this.#validate();

    if (count < 1) throw new Error('`count` must be 1 or greater');

    return parseCronExpression(this.#expressionStr).getNextDates(count);
  }

  isMacro() {
    return this.#expressionStr[0] === '@';
  }

  isTimeBased() {
    return this.#expressionStr !== '@reboot';
  }

  partAt(indexStart, indexEnd = undefined) {
    for (const [name, { start, end }] of Object.entries(this.partsIndexes)) {
      if (indexStart > end) continue;
      if (indexEnd && (indexStart < start || indexEnd > end)) continue;

      return name;
    }
  }

  get erroredParts() {
    const errors = CRON_VALIDATE(this.#expressionStr, CRON_VALIDATE_OPTIONS).error;

    if (!errors) return [];

    const partToPatternMap = { minute: 'minutes', hour: 'hours', day: 'daysOfMonth', month: 'months', weekday: 'daysOfWeek' };
    const joinedErrors = errors.join();
    const erroredParts = [];

    for (const [part, pattern] of Object.entries(partToPatternMap)) {
      if (!joinedErrors.includes(`of ${pattern} field`)) continue;

      erroredParts.push(part);
    }

    return erroredParts;
  }

  get partsIndexes() {
    if (this._partsIndexes) return this._partsIndexes;

    let expression = this.#rawExpressionStr;

    const indexes = {};
    const cronPartValues = expression.split(/\s+/).filter(Boolean);

    for (const [i, part] of CRON_PARTS.entries()) {
      let start, end;

      const partValue = cronPartValues[i];

      if (!partValue) { /* expression is invalid with less than 5 parts, so use last part's indexes */
        start = indexes[CRON_PARTS[i-1]]?.start || 0;
        end = indexes[CRON_PARTS[i-1]]?.end || 0;
      } else {
        start = expression.indexOf(partValue);
        end = start + partValue.length;

        // indexes registered, replace part value with blank string of same length
        expression = expression.replace(partValue, ' '.repeat(partValue.length));
      }

      indexes[part] = { start, end };
    }

    return this._partsIndexes = indexes;
  }

  #normalized(expressionStr) {
    return expressionStr.trim().split(/\s+/).join(' ');
  }

  #validate() {
    if (!this.isValid()) throw new Error(`Invalid expression: ${this.#expressionStr}`);
  }
}
