import { describe, expect, it } from 'vitest';
import { CheckFailure, requireConsistent } from '../../src/checks/index.js';

const days = (answer: string): number | undefined => {
  const match = /(\d+)\s*days?/i.exec(answer);
  return match?.[1] === undefined ? undefined : Number(match[1]);
};

describe('requireConsistent', () => {
  it('passes when the keys agree', () => {
    expect(() => {
      requireConsistent(['Refunds within 90 days.', 'You have 90 days to return it.', '90 DAYS'], {
        key: days,
      });
    }).not.toThrow();
  });

  it('compares whole outputs as JSON by default', () => {
    expect(() => {
      requireConsistent([{ label: 'spam' }, { label: 'spam' }]);
    }).not.toThrow();
    expect(() => {
      requireConsistent([{ label: 'spam' }, { label: 'ham' }]);
    }).toThrow('Inconsistent answers: {"label":"spam"} (#1) vs {"label":"ham"} (#2)');
  });

  it('groups outputs and names them with labels', () => {
    expect(() => {
      requireConsistent(['90 days', 'within 30 days', 'ninety', '90 days or so'], {
        key: days,
        labels: ['plain', 'formal', 'slang', 'typo'],
      });
    }).toThrow(
      new CheckFailure(
        'Inconsistent answers: 90 (plain, typo) vs 30 (formal) vs undefined (slang)',
      ),
    );
  });

  it('quotes string keys so empty strings stay visible', () => {
    expect(() => {
      requireConsistent(['a', ''], { key: (s) => s });
    }).toThrow('"a" (#1) vs "" (#2)');
  });

  it('needs at least two outputs', () => {
    expect(() => {
      requireConsistent(['only one']);
    }).toThrow(RangeError);
  });
});
