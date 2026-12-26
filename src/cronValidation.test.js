import { describe, expect, it } from 'vitest'
import cronstrue from 'cronstrue'
import { parseCronExpression } from 'cron-schedule'
import { invalidFields, isValidCron } from './cronValidation.js'

describe('isValidCron()', () => {
  it.each([
    '* * * * *',
    '0 0 1 1 0',
    '59 23 31 12 7',
    '05 007 * * *',
    '1,2,3 * * * *',
    '*,5 * * * *',
    '1-5 * * * *',
    '5-5 * * * *',
    '*/15 * * * *',
    '1-30/5,45 * * * *',
    '* * * jan,MAR-Dec *',
    '* * * * mon-FRI',
    '* * * * sun-fri',
    '* * * * fri-sun',
    '* * * * 7-5',
    '  *  * * * *  ',
  ])('returns true for "%s"', expression => {
    expect(isValidCron(expression)).toBe(true)
  })

  it.each([
    '60 * * * *',
    '* 24 * * *',
    '* * 0 * *',
    '* * 32 * *',
    '* * * 0 *',
    '* * * 13 *',
    '* * * * 8',
    '5-1 * * * *',
    '1-60 * * * *',
    '1-2-3 * * * *',
    '*/0 * * * *',
    '*/ * * * *',
    '*/-1 * * * *',
    '*/5/5 * * * *',
    '5/10 * * * *',
    '1, * * * *',
    ',1 * * * *',
    '*-5 * * * *',
    '1.5 * * * *',
    'foo * * * *',
    'constructor * * * *',
    'jan * * * *',
    '* * ? * *',
    '* * L * *',
    '* * 5W * *',
    '* * * * 1#2',
    '* * * * monday',
    '* * * * sat-mon',
  ])('returns false for "%s"', expression => {
    expect(isValidCron(expression)).toBe(false)
  })

  it('reads the first of 6 fields as second', () => {
    expect(isValidCron('59 59 23 31 12 7')).toBe(true)
    expect(isValidCron('*/10 * * * * *')).toBe(true)
    expect(isValidCron('60 * * * * *')).toBe(false)
    expect(isValidCron('0 0 24 * * *')).toBe(false)
  })

  it.each(['', '   ', '*', '* * * *', '* * * * * * *'])('returns false with wrong number of fields: "%s"', expression => {
    expect(isValidCron(expression)).toBe(false)
  })

  it.each([undefined, null, 5, {}, ['* * * * *']])('returns false when not a string: %s', expression => {
    expect(isValidCron(expression)).toBe(false)
  })

  it.each(['@yearly', '@annually', '@monthly', '@weekly', '@daily', '@hourly'])('returns true for %s', macro => {
    expect(isValidCron(macro)).toBe(true)
  })

  it.each(['@minutely', '@midnight', '@reboot', '@DAILY', ' @daily', '@horly'])('returns false for "%s"', macro => {
    expect(isValidCron(macro)).toBe(false)
  })

  it.each([
    ['*/60 * * * * *', '*/61 * * * * *'],
    ['*/60 * * * *', '*/61 * * * *'],
    ['* */24 * * *', '* */25 * * *'],
    ['* * */30 * *', '* * */31 * *'],
    ['* * * */12 *', '* * * */13 *'],
    ['* * * * */7', '* * * * */8'],
    ['1,*/60 * * * *', '1,*/61 * * * *'],
  ])('allows steps up to one full cycle of the field, or 30 for day: "%s", but not "%s"', (valid, invalid) => {
    expect(isValidCron(valid)).toBe(true)
    expect(isValidCron(invalid)).toBe(false)
  })

  it.each([
    ['1-5/4 * * * *', '1-5/5 * * * *'],
    ['1,10-20/10 * * * *', '1,10-20/11 * * * *'],
    ['* * * jan-mar/2 *', '* * * jan-mar/3 *'],
    ['* * * * 7-5/5', '* * * * 7-5/6'],
    ['* * * * 0-7/6', '* * * * 0-7/7'],
    ['0-7/7 * * * *', '0-7/8 * * * *'],
    ['5-5 * * * *', '5-5/1 * * * *'],
  ])('allows steps that match at least two values of the range: "%s", but not "%s"', (valid, invalid) => {
    expect(isValidCron(valid)).toBe(true)
    expect(isValidCron(invalid)).toBe(false)
  })

  it.each(['-0', '+5', '1,-0', '1,+5', '+1-5', '1-+5', '*/+5'])('returns false for signed numbers: "%s"', part => {
    expect(isValidCron(`${part} * * * *`)).toBe(false)
  })

  it('separates fields by spaces only, but ignores other whitespace around lists', () => {
    expect(isValidCron('*\t* * * *')).toBe(false)
    expect(isValidCron('* \t* * * *')).toBe(false)
    expect(isValidCron('* \t1,2 * * *')).toBe(true)
  })

  it('requires 6 fields to also be valid with a year last when weekday has 4 digits in a row', () => {
    expect(isValidCron('0 0 1 1 1 0005')).toBe(true)
    expect(isValidCron('0 0 0 1 1 0005')).toBe(false)
    expect(isValidCron('0 0 1 1 1 0005-sun')).toBe(false)
    expect(isValidCron('0 0 0 1 1 1,0005')).toBe(true)
    expect(isValidCron('0 0 1 1 0005')).toBe(true)
  })
})

describe('invalidFields()', () => {
  it.each(['* * * * *', '* * * * * *', '@daily'])('returns empty array for valid expression "%s"', expression => {
    expect(invalidFields(expression)).toEqual([])
  })

  it('returns names of the invalid fields', () => {
    expect(invalidFields('60 * 32 * *')).toEqual(['minute', 'day'])
    expect(invalidFields('60 24 32 13 8')).toEqual(['minute', 'hour', 'day', 'month', 'weekday'])
  })

  it('includes fields with too large steps', () => {
    expect(invalidFields('*/61 */24 * * */8')).toEqual(['minute', 'weekday'])
  })

  it('includes second with 6 fields', () => {
    expect(invalidFields('60 * * * * 8')).toEqual(['second', 'weekday'])
  })

  it('returns weekday when it is taken for a year', () => {
    expect(invalidFields('0 0 0 1 1 0005')).toEqual(['weekday'])
  })

  it.each(['', '* * * 13', '60 * * * * * *', undefined])('returns empty array with wrong number of fields: "%s"', expression => {
    expect(invalidFields(expression)).toEqual([])
  })
})

describe('agreement with cron-schedule and cronstrue', () => {
  const succeeds = fn => {
    try {
      fn()
      return true
    } catch {
      return false
    }
  }
  const bothParse = expression =>
    succeeds(() => parseCronExpression(expression)) && succeeds(() => cronstrue.toString(expression))

  const matchedCount = (indexFromEnd, item) => {
    const cron = parseCronExpression(Array(6).fill('*').with(indexFromEnd, item).join(' '))

    return [cron.seconds, cron.minutes, cron.hours, cron.days, cron.months, cron.weekdays].at(indexFromEnd).length
  }

  // The deliberate exceptions, as both libraries accept steps of any size, and some signed numbers.
  // A step is too large when cron-schedule only gets a single value from it, unless it's one full cycle of the field.
  const hasTooLargeStep = expression => {
    const parts = expression.split(' ')

    const cycles = [60, 60, 24, undefined, 12, 7].slice(-parts.length)

    return parts.some((part, i) => part.split(',').some(item => {
      const [range, step] = item.split('/')
      if (step === undefined || (range === '*' && Number(step) === cycles[i])) return false

      return matchedCount(i - parts.length, item) === 1
    }))
  }
  const hasSignedNumber = expression => /(^|[ ,/-])[+-]\d/.test(expression)

  const values = [
    '*', '0', '1', '5', '7', '8', '12', '13', '23', '24', '31', '32', '59', '60', '007', '0005', '-0', '-1', '+5',
    '', '?', 'L', '5W', '1#2', '1.5', '1e1', 'sun', 'MON', 'Fri', 'jan', 'DEC', 'foo',
  ]
  const parts = [
    ...values,
    ...values.flatMap(a => values.flatMap(b => [`${a}-${b}`, `${a},${b}`, `${a}/${b}`])),
    ...['*', '1-5', '5-1', 'sun-fri', 'fri-sun', '7-7'].flatMap(range =>
      ['0', '1', '02', '100', '0005'].flatMap(step => [`${range}/${step}`, `1,${range}/${step}`])),
    ...['*', '0-6', '0-7', '1-7', '1-12', '1-31', '0-23', '0-59'].flatMap(range =>
      [5, 6, 7, 8, 10, 11, 12, 13, 22, 23, 24, 25, 29, 30, 31, 58, 59, 60, 61].map(step => `${range}/${step}`)),
  ].filter(Boolean)
  const templates = [
    ['*', '*', '*', '*', '*'],
    ['0', '0', '1', '1', '1'],
    ['*', '*', '*', '*', '*', '*'],
    ['0', '0', '0', '1', '1', '1'],
    ['0', '0', '1', '1', '1', '1'],
  ]

  it.each(templates.map(template => [template.join(' '), template]))('agrees when varying each field of "%s"', (_, template) => {
    const disagreements = template.flatMap((_, i) => parts.map(part => template.with(i, part).join(' ')))
      .filter(expression => isValidCron(expression) !== (bothParse(expression) && !hasSignedNumber(expression) && !hasTooLargeStep(expression)))

    expect(disagreements).toEqual([])
  })

  it.each([
    '@yearly', '@annually', '@monthly', '@weekly', '@daily', '@hourly', '@minutely', '@midnight', '@reboot', '@DAILY',
    ' @daily', '', ' ', '* * * *', '* * * * * * *', '\t* * * * *\n', '*\t* * * *', '* \t* * * *', '* \t1,2 * * *',
  ])('agrees on "%s"', expression => {
    expect(isValidCron(expression)).toBe(bothParse(expression))
  })
})
