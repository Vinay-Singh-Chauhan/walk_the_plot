import { describe, expect, it } from 'vitest';
import { CASE_IDS, caseOfPack, currentCase, isOpen, markSolved, nextCase, readSolved } from './index.ts';

describe('case progress', () => {
  it('opens one case at a time, in order', () => {
    localStorage.clear();
    let solved = readSolved(localStorage);
    for (const [index, id] of CASE_IDS.entries()) {
      expect(currentCase(solved)).toBe(id);
      expect(CASE_IDS.filter((item) => isOpen(item, solved))).toEqual(CASE_IDS.slice(0, index + 1));
      solved = markSolved(localStorage, solved, id);
      expect(readSolved(localStorage)).toEqual(solved);
    }
    expect(currentCase(solved)).toBe(CASE_IDS[0]);
  });

  it('solving a case again changes nothing', () => {
    expect(markSolved(null, ['gayab-ghanti'], 'gayab-ghanti')).toEqual(['gayab-ghanti']);
  });

  it('survives storage that is broken, blocked or edited by hand', () => {
    expect(readSolved(null)).toEqual([]);
    expect(readSolved({ getItem: () => '{oops' })).toEqual([]);
    expect(readSolved({ getItem: () => '["nope","ulti-ghadi"]' })).toEqual(['ulti-ghadi']);
    const full = {
      getItem: () => null,
      setItem: () => {
        throw new Error('full');
      },
    };
    expect(markSolved(full, [], 'gayab-ghanti')).toEqual(['gayab-ghanti']);
  });

  it('reads the case from a pack ID', () => {
    expect(caseOfPack('ulti-ghadi-ta')).toBe('ulti-ghadi');
    expect(caseOfPack('gayab-ghanti-demo-hi')).toBe('gayab-ghanti');
    expect(caseOfPack('sample-hi')).toBeNull();
    expect(nextCase('aakhri-chiraag')).toBeNull();
  });
});
