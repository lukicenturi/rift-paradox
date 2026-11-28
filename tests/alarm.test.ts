import { describe, it, expect } from 'vitest';
import { ALARM_PERIOD, alarmCycle, alarmLight } from '../src/state/AlarmClock';

describe('the lander alarm', () => {
  it('the light is on while the siren sounds, and off between sirens', () => {
    for (let c = 0; c < 5; c++) {
      const start = c * ALARM_PERIOD;
      expect(alarmCycle(start + 0.01)).toBe(c);
      expect(alarmLight(start + 0.4)).toBe(1);
      expect(alarmLight(start + 1.1)).toBe(0);
    }
  });
});
