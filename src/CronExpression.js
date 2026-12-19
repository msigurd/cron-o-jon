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

    if (!errors.length) return [];

    if (errors.length === 5) return CRON_PARTS;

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

  get partsIndexes() {
    if (this._partsIndexes) return this._partsIndexes;

    let expression = this.#rawExpressionStr;

    const indexes = {
      minute: { start: undefined, end: undefined },
      hour: { start: undefined, end: undefined },
      day: { start: undefined, end: undefined },
      month: { start: undefined, end: undefined },
      weekday: { start: undefined, end: undefined },
    };
    const cronParts = Object.keys(indexes);
    const cronPartValues = expression.split(/\s+/).filter(Boolean);

    for (let i = 0; i < cronParts.length; i++) {
      const partValue = cronPartValues[i];

      if (!partValue) { /* expression is invalid with less than 5 parts, so use last part's indexes */
        indexes[cronParts[i]].start = indexes[cronParts[i-1]]?.start || 0;
        indexes[cronParts[i]].end = indexes[cronParts[i-1]]?.end || 0;
        continue;
      }

      const startIndex = expression.indexOf(partValue);
      const endIndex = startIndex + partValue.length;

      // indexes registered, replace part value with blank string of same length
      expression = expression.replace(partValue, ' '.repeat(partValue.length));

      indexes[cronParts[i]].start = startIndex;
      indexes[cronParts[i]].end = endIndex;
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
