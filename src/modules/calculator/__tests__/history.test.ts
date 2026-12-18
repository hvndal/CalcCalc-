import { addEntry, entryText, HISTORY_MAX, removeEntry, sanitizeHistory, trim, type HistoryEntry } from '../history';

const e = (expr: string, answer = '1', saved = false, at = 1): HistoryEntry => ({ expr, answer, saved, at });

describe('addEntry', () => {
  it('puts the newest first', () => expect(addEntry([e('1+1', '2')], e('2+2', '4')).map((x) => x.expr)).toEqual(['2+2', '1+1']));
  it('lists the same sum and answer once, moving it to the top', () => {
    const out = addEntry([e('2+2', '4', false, 1), e('1+1', '2')], e('2+2', '4', false, 9));
    expect(out.map((x) => x.expr)).toEqual(['2+2', '1+1']);
    expect(out[0].at).toBe(9);
  });
  it('keeps the pin when the same sum is answered again', () => {
    expect(addEntry([e('2+2', '4', true)], e('2+2', '4', false))[0].saved).toBe(true);
    expect(addEntry([e('2+2', '4', false)], e('2+2', '4', true))[0].saved).toBe(true);
  });
  it('ignores blanks', () => {
    expect(addEntry([], e('', '1'))).toEqual([]);
    expect(addEntry([], e('1', ' '))).toEqual([]);
  });
  it('holds at most 20', () => {
    let list: HistoryEntry[] = [];
    for (let i = 0; i < 30; i++) list = addEntry(list, e(`${i}+1`, `${i + 1}`));
    expect(list).toHaveLength(HISTORY_MAX);
    expect(list[0].expr).toBe('29+1');
    expect(list[19].expr).toBe('10+1');
  });
});

describe('trim', () => {
  it('drops the oldest plain entries before any saved one', () => {
    const list = [e('a', '1'), e('b', '1', true), e('c', '1'), e('d', '1', true)];
    expect(trim(list, 3).map((x) => x.expr)).toEqual(['a', 'b', 'd']);
    expect(trim(list, 2).map((x) => x.expr)).toEqual(['b', 'd']);
  });
  it('drops the oldest saved one only when everything is saved', () => {
    expect(trim([e('a', '1', true), e('b', '1', true), e('c', '1', true)], 2).map((x) => x.expr)).toEqual(['a', 'b']);
  });
});

describe('removeEntry / entryText', () => {
  it('removes one entry', () => expect(removeEntry([e('a', '1', false, 5), e('b', '1', false, 6)], 5, 'a').map((x) => x.expr)).toEqual(['b']));
  it('reads as one line', () => expect(entryText(e('3/4 + 1/8', '7/8'))).toBe('3/4 + 1/8 = 7/8'));
});

describe('sanitizeHistory', () => {
  it('keeps good entries and drops the rest', () => {
    const out = sanitizeHistory([{ expr: '1+1', answer: '2', saved: true, at: 5 }, null, 3, { expr: 1 }, { expr: '', answer: '2' }, { expr: '2+2', answer: '4' }]);
    expect(out).toEqual([{ expr: '1+1', answer: '2', saved: true, at: 5 }, { expr: '2+2', answer: '4', saved: false, at: 0 }]);
  });
  it('never throws on junk', () => {
    expect(sanitizeHistory(undefined)).toEqual([]);
    expect(sanitizeHistory('x')).toEqual([]);
    expect(sanitizeHistory({})).toEqual([]);
  });
  it('caps the length', () => expect(sanitizeHistory(Array.from({ length: 40 }, (_, i) => ({ expr: `${i}`, answer: '1' })))).toHaveLength(HISTORY_MAX));
});
