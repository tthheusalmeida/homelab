import { describe, expect, it } from 'vitest';

import { initialsOf, planName, trialDaysLeft, usageText, validityText } from './account-text';

const DAY = 86_400_000;

describe('account text', () => {
  it.each([
    ['trial', 'Teste grátis'],
    ['pro', 'Pro'],
    ['expired', 'Teste encerrado'],
    [null, '—'],
  ] as const)('when the plan is %s, should name it %s', (plan, name) => {
    expect(planName({ plan })).toBe(name);
  });

  it('when the trial ends in 36 hours, should count 2 days (rounded up)', () => {
    expect(trialDaysLeft({ plan: 'trial', trialEndsAt: 36 * 3_600_000 }, 0)).toBe(2);
  });

  it('when the trial time is over or the plan is not the trial, should not count days', () => {
    expect(trialDaysLeft({ plan: 'trial', trialEndsAt: -DAY }, 0)).toBe(0);
    expect(trialDaysLeft({ plan: 'pro', trialEndsAt: DAY }, 0)).toBeNull();
    expect(trialDaysLeft({ plan: 'trial', trialEndsAt: null }, 0)).toBeNull();
  });

  it.each([
    [1, 1, '1 de 1'],
    [0, 1, '0 de 1'],
    [4, null, '4 (sem limite)'],
  ])('when %i were made with limit %s, should write "%s"', (used, limit, text) => {
    expect(usageText(used, limit)).toBe(text);
  });

  it.each([
    ['Ana Souza', 'a@b.c', 'AS'],
    ['Ana', 'a@b.c', 'A'],
    ['ana maria de souza', null, 'AS'],
    [null, 'bia@exemplo.com', 'B'],
    [null, null, '?'],
  ])('when the name is %j and the email %j, should use the initials %s', (name, email, initials) => {
    expect(initialsOf(name, email)).toBe(initials);
  });

  it('when there is no date for the plan, should return nothing', () => {
    expect(
      validityText({ plan: 'expired', trialEndsAt: 1, proValidUntil: null, cancelsAtPeriodEnd: false }),
    ).toBeNull();
  });
});
