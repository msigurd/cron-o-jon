import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { CronExpression } from './CronExpression.js'

describe('CronExpression', () => {
  describe('toString()', () => {
    it('returns the expression normalized', () => {
      const expression = new CronExpression(' * * * * * ')

      expect(expression.toString()).toEqual('* * * * *')
    })
  })

  describe('isValid()', () => {
    it('returns true with valid expression', () => {
      const expression = new CronExpression('* * * * *')

      expect(expression.isValid()).toBeTruthy()
    })

    it('returns false with invalid expression', () => {
      const expression = new CronExpression('60 * * * *')

      expect(expression.isValid()).toBeFalsy()
    })

    it('returns false with more than 5 parts', () => {
      const expression = new CronExpression('* * * * * *')

      expect(expression.isValid()).toBeFalsy()
    })

    it.each(['@yearly', '@annually', '@monthly', '@weekly', '@daily', '@hourly', '@reboot'])('returns true with %s', macro => {
      const expression = new CronExpression(macro)

      expect(expression.isValid()).toBeTruthy()
    })
  })

  describe('explain()', () => {
    it('returns an explanation of the expression', () => {
      const expression = new CronExpression('* * * * *')

      expect(expression.explain()).toEqual('Every minute')
    })
  })

  describe('nextDates()', () => {
    beforeEach(() => {
      vi.useFakeTimers()
      vi.setSystemTime(new Date('2026-01-01T00:00:00Z'))
    })

    afterEach(() => {
      vi.useRealTimers()
    })

    it('returns a given amount of next run dates for expression', () => {
      const expression = new CronExpression('* * * * *')

      expect(expression.nextDates(1)).toEqual([new Date('2026-01-01T00:01:00Z')])
      expect(expression.nextDates(2)).toEqual([new Date('2026-01-01T00:01:00Z'), new Date('2026-01-01T00:02:00Z')])
    })

    it('throws error if given amount is less than 1', () => {
      const expression = new CronExpression('* * * * *')

      expect(() => expression.nextDates(0)).toThrow()
    })
  })

  describe('isMacro()', () => {
    it('returns true if expression is a macro', () => {
      const expression = new CronExpression('@hourly')

      expect(expression.isMacro()).toBeTruthy()
    })

    it('returns false if expression is not a macro', () => {
      const expression = new CronExpression('* * * * *')

      expect(expression.isMacro()).toBeFalsy()
    })
  })

  describe('isTimeBased()', () => {
    it('returns true if expression is time based', () => {
      const expression = new CronExpression('* * * * *')

      expect(expression.isTimeBased()).toBeTruthy()
    })

    it('returns false if expression is not time based', () => {
      const expression = new CronExpression('@reboot')

      expect(expression.isTimeBased()).toBeFalsy()
    })
  })

  describe('partAt()', () => {
    it('returns part right after index', () => {
      const expression = new CronExpression('   * * * * *  ')

      expect(expression.partAt(5)).toEqual('hour')
    })

    it('returns part right before index', () => {
      const expression = new CronExpression('   * * * * *  ')

      expect(expression.partAt(6)).toEqual('hour')
    })

    it('returns part covered entirely by indexes', () => {
      const expression = new CronExpression('   * 23 * * *  ')

      expect(expression.partAt(5, 7)).toEqual('hour')
    })

    it('returns part covered partly by indexes', () => {
      const expression = new CronExpression('   * 23 * * *  ')

      expect(expression.partAt(5, 6)).toEqual('hour')
    })

    it('returns nothing when not at exact indexes', () => {
      const expression = new CronExpression('   * 23 * * *  ')

      expect(expression.partAt(5, 8)).toBeUndefined()
    })

    it('returns minute when index is on whitespace before it', () => {
      const expression = new CronExpression('   * * * * *  ')

      expect(expression.partAt(1)).toEqual('minute')
    })

    it('returns weekday when index is on whitespace after it', () => {
      const expression = new CronExpression('   * * * * *  ')

      expect(expression.partAt(13)).toEqual('weekday')
    })

    it('returns hour when index is on whitespace between it and day', () => {
      const expression = new CronExpression('* *  * * *')

      expect(expression.partAt(4)).toEqual('hour')
    })

    it('returns minute when no parts', () => {
      const expression = new CronExpression('       ')

      expect(expression.partAt(2)).toEqual('minute')
    })

    it('returns minute when empty expression', () => {
      const expression = new CronExpression('')

      expect(expression.partAt(0)).toEqual('minute')
    })

    it('returns last existing part when index is at the end with less than 5 parts', () => {
      const expression = new CronExpression('* * *  ')

      expect(expression.partAt(6)).toEqual('day')
    })

    it('throws error when start index is less than 0', () => {
      const expression = new CronExpression('* * * * *')

      expect(() => expression.partAt(-1)).toThrow()
    })

    it('throws error when start- or end index is larger than expression length', () => {
      const expression = new CronExpression('* * * * *')

      expect(() => expression.partAt(100)).toThrow()
      expect(() => expression.partAt(0, 100)).toThrow()
    })

    it('throws error when start index is larger than end index', () => {
      const expression = new CronExpression('* * * * *')

      expect(() => expression.partAt(2, 1)).toThrow()
    })
  })

  describe('erroredParts', () => {
    it('returns array of parts with errors', () => {
      const expression = new CronExpression('60 * 32 * *')

      expect(expression.erroredParts.toSorted()).toEqual(['minute', 'day'].toSorted())
    })

    it('returns empty array when no errors', () => {
      const expression = new CronExpression('* * * * *')

      expect(expression.erroredParts).toEqual([])
    })

    it('returns all parts when all have errors', () => {
      const expression = new CronExpression('60 24 32 13 8')

      expect(expression.erroredParts.toSorted()).toEqual(['minute', 'hour', 'day', 'month', 'weekday'].toSorted())
    })

    it('returns array of parts with errors and parts that are missing', () => {
      const expression = new CronExpression('* 24')

      expect(expression.erroredParts.toSorted()).toEqual(['hour', 'day', 'month', 'weekday'].toSorted())
    })

    it('returns all parts when all are missing', () => {
      const expression = new CronExpression('')

      expect(expression.erroredParts.toSorted()).toEqual(['minute', 'hour', 'day', 'month', 'weekday'].toSorted())
    })

    it('returns empty array when more than 5 parts', () => {
      const expression = new CronExpression('60 * * * * *')

      expect(expression.erroredParts).toEqual([])
    })

    it('returns empty array for valid macro', () => {
      const expression = new CronExpression('@hourly')

      expect(expression.erroredParts).toEqual([])
    })

    it('returns all parts for invalid macro', () => {
      const expression = new CronExpression('@horly')

      expect(expression.erroredParts.toSorted()).toEqual(['minute', 'hour', 'day', 'month', 'weekday'].toSorted())
    })
  })

  describe('partsIndexes', () => {
    it("returns an object of all parts' indexes", () => {
      const expression = new CronExpression('   30  6   * *     1-5     ')

      expect(expression.partsIndexes).toEqual({
        minute: { start: 3, end: 5 },
        hour: { start: 7, end: 8 },
        day: { start: 11, end: 12 },
        month: { start: 13, end: 14 },
        weekday: { start: 19, end: 22 }
      })
    })

    it("returns an object of all parts' indexes when less than 5 parts", () => {
      const expression = new CronExpression('   30  6   *     1-5     ')

      expect(expression.partsIndexes).toEqual({
        minute: { start: 3, end: 5 },
        hour: { start: 7, end: 8 },
        day: { start: 11, end: 12 },
        month: { start: 17, end: 20 },
        weekday: { start: 17, end: 20 }
      })
    })

    it("returns an object of all parts' indexes when more than 5 parts", () => {
      const expression = new CronExpression('   30  6   * *     1-5     *    ')

      expect(expression.partsIndexes).toEqual({
        minute: { start: 3, end: 5 },
        hour: { start: 7, end: 8 },
        day: { start: 11, end: 12 },
        month: { start: 13, end: 14 },
        weekday: { start: 19, end: 22 }
      })
    })

    it("returns an object of all parts' indexes as 0 when no parts", () => {
      const expression = new CronExpression('       ')

      expect(expression.partsIndexes).toEqual({
        minute: { start: 0, end: 0 },
        hour: { start: 0, end: 0 },
        day: { start: 0, end: 0 },
        month: { start: 0, end: 0 },
        weekday: { start: 0, end: 0 }
      })
    })

    it("returns an object of all parts' indexes as 0 when empty expression", () => {
      const expression = new CronExpression('')

      expect(expression.partsIndexes).toEqual({
        minute: { start: 0, end: 0 },
        hour: { start: 0, end: 0 },
        day: { start: 0, end: 0 },
        month: { start: 0, end: 0 },
        weekday: { start: 0, end: 0 }
      })
    })
  })
})
