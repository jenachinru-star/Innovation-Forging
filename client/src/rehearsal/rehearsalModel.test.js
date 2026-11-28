import { describe, it, expect } from 'vitest';
import {
  defaultRehearsalNotes,
  normalizeRehearsalNotes,
  normalizeRehearsalEvent,
  splitLegacyRehearsals,
} from './rehearsalModel.js';

describe('normalizeRehearsalNotes', () => {
  it('空输入回退默认结构', () => {
    expect(normalizeRehearsalNotes(null)).toEqual(defaultRehearsalNotes());
  });

  it('规整文本与三类条目，过滤空值', () => {
    const out = normalizeRehearsalNotes({
      notes: '开场暗场',
      decisions: ['先暗场', '', 123],
      openQuestions: ['灯何时亮？'],
      todos: [{ text: '确认钥匙', done: true }, { text: '对台词' }],
    });
    expect(out.notes).toBe('开场暗场');
    expect(out.decisions).toEqual(['先暗场', '123']);
    expect(out.openQuestions).toEqual(['灯何时亮？']);
    expect(out.todos).toEqual([
      { text: '确认钥匙', done: true },
      { text: '对台词', done: false },
    ]);
  });
});

describe('normalizeRehearsalEvent', () => {
  it('规整日历事件字段', () => {
    const out = normalizeRehearsalEvent({
      id: 'reh-2',
      date: '2026-12-01',
      location: '排练厅A',
      castIds: ['老陈', ''],
      notes: ['带道具'],
    });
    expect(out).toEqual({
      id: 'reh-2',
      date: '2026-12-01',
      location: '排练厅A',
      castIds: ['老陈'],
      notes: ['带道具'],
    });
  });
});

describe('splitLegacyRehearsals', () => {
  it('无 date 的第一条归笔记，有 date 的归事件', () => {
    const legacy = [
      {
        id: 'reh-1',
        date: '',
        notes: '整体笔记',
        decisions: ['决策1'],
        openQuestions: [],
        todos: [],
      },
      {
        id: 'reh-2',
        date: '2026-12-01',
        location: 'A厅',
        notes: ['备注1'],
        castIds: ['老陈'],
      },
    ];
    const { notes, events } = splitLegacyRehearsals(legacy);
    expect(notes.notes).toBe('整体笔记');
    expect(notes.decisions).toEqual(['决策1']);
    expect(events).toHaveLength(1);
    expect(events[0].date).toBe('2026-12-01');
    expect(events[0].location).toBe('A厅');
  });

  it('空数组返回空笔记与空事件', () => {
    const { notes, events } = splitLegacyRehearsals([]);
    expect(notes).toEqual(defaultRehearsalNotes());
    expect(events).toEqual([]);
  });
});
