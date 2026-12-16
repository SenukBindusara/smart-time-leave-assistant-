import { addDays, datesBetween, dayOfWeek, mondayOf } from './dates.js';

describe('date helpers', () => {
  it('finds the Monday of a week', () => {
    expect(mondayOf('2026-12-09')).toBe('2026-12-07'); // Wednesday -> Monday
    expect(mondayOf('2026-12-13')).toBe('2026-12-07'); // Sunday -> same week's Monday
    expect(mondayOf('2026-12-07')).toBe('2026-12-07'); // Monday stays
  });

  it('adds days across a month and a year', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });

  it('numbers days Monday=1 to Sunday=7', () => {
    expect(dayOfWeek('2026-12-07')).toBe(1);
    expect(dayOfWeek('2026-12-13')).toBe(7);
  });

  it('lists every date in a range', () => {
    expect(datesBetween('2026-12-30', '2027-01-02')).toEqual([
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
    ]);
  });
});