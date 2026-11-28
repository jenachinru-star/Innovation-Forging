// 排练数据模型：把原先混在 rehearsals 里的两类语义拆成
// 1) rehearsalNotes 排练笔记（单对象：notes 文本 + 决策/待确认问题/待办）
// 2) rehearsalEvents 日历事件（数组：按 date，含地点/参与人/备注）
// 纯函数，不依赖 React/DOM。

function asList(value) {
  return Array.isArray(value) ? value : [];
}
function asStr(value) {
  return typeof value === 'string' ? value : '';
}
function toText(value) {
  if (typeof value === 'string') return value;
  if (value == null) return '';
  return String(value);
}

export function defaultRehearsalNotes() {
  return { notes: '', decisions: [], openQuestions: [], todos: [] };
}

function normalizeTodo(raw) {
  if (raw && typeof raw === 'object') {
    return { text: toText(raw.text), done: raw.done === true };
  }
  return { text: toText(raw), done: false };
}

function textList(value) {
  return asList(value)
    .map(toText)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function normalizeRehearsalNotes(raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  return {
    notes: asStr(r.notes),
    decisions: textList(r.decisions),
    openQuestions: textList(r.openQuestions),
    todos: asList(r.todos)
      .map(normalizeTodo)
      .filter((todo) => todo.text),
  };
}

export function normalizeRehearsalEvent(raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  return {
    id: toText(r.id),
    date: toText(r.date),
    location: toText(r.location),
    castIds: asList(r.castIds).map(toText).filter(Boolean),
    notes: textList(r.notes),
  };
}

// 把旧的 rehearsals 数组拆分：有 date 的归日历事件；无 date 的第一条（笔记容器）归排练笔记。
export function splitLegacyRehearsals(list) {
  const items = asList(list);
  const events = [];
  let notesSource = null;

  for (const item of items) {
    if (!item || typeof item !== 'object') continue;
    if (item.date) {
      events.push(normalizeRehearsalEvent(item));
    } else if (!notesSource) {
      notesSource = item;
    }
  }

  return {
    notes: normalizeRehearsalNotes(notesSource || defaultRehearsalNotes()),
    events,
  };
}
