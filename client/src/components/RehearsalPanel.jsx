import { useState } from 'react';
import { IMPACT_ACTION_OPTIONS, isImpactSettled } from '@director/shared/constants/status.js';
import { splitBrief, DEPARTMENT_LABELS } from '@director/shared/rules/briefs.js';

const IMPACT_ACTIONS = IMPACT_ACTION_OPTIONS;

const TODO_FILTERS = [
  ['all', '全部'],
  ['active', '未完成'],
  ['done', '已完成'],
];

export function organizeNotes(text) {
  const decisions = [];
  const openQuestions = [];
  const todos = [];
  const source = typeof text === 'string' ? text : '';

  for (const raw of source.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    if (line.endsWith('?') || line.endsWith('？')) {
      openQuestions.push(line);
    } else if (line.startsWith('#')) {
      const item = line.replace(/^#+\s*/, '').trim();
      if (item) todos.push({ text: item, done: false });
    } else {
      decisions.push(line);
    }
  }

  return { decisions, openQuestions, todos };
}

export function buildActivityLog(discussions) {
  const list = Array.isArray(discussions) ? discussions : [];
  return list
    .filter((item) => item && item.id)
    .map((item) => ({
      id: item.id,
      title: item.title || '未命名讨论',
      kind: item.kind === 'audio' ? 'audio' : 'text',
      createdAt: item.createdAt || '',
      status: item.status || 'draft',
    }))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

function formatLogTime(value) {
  if (!value) return '时间未知';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '时间未知';
  return new Intl.DateTimeFormat('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export default function RehearsalPanel({ plan, dispatch, scenes }) {
  void scenes;
  const saved = plan?.rehearsalNotes || null;
  const [notes, setNotes] = useState(typeof saved?.notes === 'string' ? saved.notes : '');
  const [todoFilter, setTodoFilter] = useState('all');
  const [organized, setOrganized] = useState(() => ({
    decisions: Array.isArray(saved?.decisions) ? saved.decisions : [],
    openQuestions: Array.isArray(saved?.openQuestions) ? saved.openQuestions : [],
    todos: Array.isArray(saved?.todos) ? saved.todos : [],
  }));

  const impacts = Array.isArray(plan?.impacts) ? plan.impacts : [];
  const activities = buildActivityLog(plan?.discussions);
  const rehearsalEvents = Array.isArray(plan?.rehearsalEvents) ? plan.rehearsalEvents : [];
  const latestEvent = rehearsalEvents[0] || null;

  const totalTodos = organized.todos.length;
  const doneTodos = organized.todos.filter((todo) => todo.done).length;
  const percent = totalTodos === 0 ? 0 : Math.round((doneTodos / totalTodos) * 100);
  const visibleTodos = organized.todos.filter((todo) => {
    if (todoFilter === 'active') return !todo.done;
    if (todoFilter === 'done') return todo.done;
    return true;
  });

  function persist(next, nextNotes = notes) {
    dispatch?.({
      type: 'setRehearsalNotes',
      payload: {
        notes: nextNotes,
        decisions: next.decisions,
        openQuestions: next.openQuestions,
        todos: next.todos,
      },
    });
  }

  function handleOrganize() {
    const next = organizeNotes(notes);
    setOrganized(next);
    persist(next);
  }

  function toggleTodo(index) {
    const realIndex = organized.todos.findIndex(
      (todo) => todo === visibleTodos[index]
    );
    const target = realIndex >= 0 ? realIndex : index;
    const next = {
      ...organized,
      todos: organized.todos.map((todo, i) =>
        i === target ? { ...todo, done: !todo.done } : todo
      ),
    };
    setOrganized(next);
    persist(next);
  }

  function convertImpactToBrief(impact) {
    const department = impact.department || 'lighting';
    for (const brief of splitBrief(impact.reason)) {
      dispatch?.({ type: 'addBrief', brief: { ...brief, department } });
    }
  }

  return (
    <div className="war-board" data-testid="rehearsal-panel">
      {/* ① 本次排练概览 */}
      <section className="war-overview">
        <div className="war-overview-meta">
          <span className="eyebrow">作战看板</span>
          <h3 className="war-overview-title">本次排练概览</h3>
          <p className="war-overview-line">
            日期：{latestEvent?.date || '待排期'}
          </p>
          <p className="war-overview-line">
            地点：{latestEvent?.location || '待确定'}
          </p>
          <div className="war-decisions">
            <h4 className="war-block-label">关键决策</h4>
            {organized.decisions.length === 0 ? (
              <p className="muted war-empty">暂无决策，整理笔记后自动归集</p>
            ) : (
              <ul className="war-decision-list">
                {organized.decisions.map((item, index) => (
                  <li key={`decision-${index}`}>{item}</li>
                ))}
              </ul>
            )}
          </div>
          <div className="war-questions" data-testid="rehearsal-questions">
            <h4 className="war-block-label">待确认问题</h4>
            {organized.openQuestions.length === 0 ? (
              <p className="muted war-empty">暂无待确认问题</p>
            ) : (
              <ul className="war-question-list">
                {organized.openQuestions.map((item, index) => (
                  <li key={`question-${index}`}>{item}</li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="war-ring-wrap">
          <div
            className="war-ring"
            style={{ background: `conic-gradient(var(--gold) ${percent * 3.6}deg, var(--line) 0deg)` }}
            role="img"
            aria-label={`待办完成率 ${percent}%`}
          >
            <div className="war-ring-inner">
              <b>{percent}%</b>
              <span data-testid="todo-rate" className="war-ring-rate">
                {doneTodos}/{totalTodos} · {percent}%
              </span>
            </div>
          </div>
          <span className="muted war-ring-caption">待办完成率</span>
        </div>
      </section>

      {/* 笔记录入（保留手动整理入口） */}
      <section className="war-input card">
        <label htmlFor="rehearsal-notes" className="war-block-label">
          排练笔记
        </label>
        <textarea
          id="rehearsal-notes"
          rows={3}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          placeholder="每行一条；以？结尾为待确认问题，以 # 开头为待办"
          className="field"
        />
        <button type="button" onClick={handleOrganize} className="btn-seal btn-small war-organize">
          整理
        </button>
      </section>

      {/* ② 自动回填待办 */}
      <section className="war-todos card" data-testid="rehearsal-todos">
        <div className="war-section-head">
          <h3 className="war-section-title">自动回填待办</h3>
          <div className="filter-group" role="group" aria-label="待办筛选">
            {TODO_FILTERS.map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={todoFilter === value}
                onClick={() => setTodoFilter(value)}
                className={`filter-chip ${todoFilter === value ? 'is-active' : ''}`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {totalTodos === 0 ? (
          <p className="muted war-empty">暂无待办，整理笔记或从讨论转入后自动出现</p>
        ) : visibleTodos.length === 0 ? (
          <p className="muted war-empty">该筛选下暂无待办</p>
        ) : (
          <ul className="war-todo-list">
            {visibleTodos.map((todo, index) => (
              <li key={`todo-${todo.text}-${index}`} className="war-todo-item">
                <label className="war-todo-label">
                  <input type="checkbox" checked={todo.done} onChange={() => toggleTodo(index)} />
                  <span className={todo.done ? 'muted line-through' : ''}>{todo.text}</span>
                </label>
                <div className="war-todo-meta">
                  <span className="war-owner">{todo.owner || '未指派'}</span>
                  <span className={`war-status ${todo.done ? 'is-done' : 'is-open'}`}>
                    {todo.done ? '已办' : '进行中'}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* ③ 变更影响跟进 */}
      <section className="war-impacts">
        <div className="war-section-head">
          <h3 className="war-section-title">变更影响跟进</h3>
        </div>
        {impacts.length === 0 ? (
          <p className="muted war-empty">暂无变更影响记录。</p>
        ) : (
          <ul className="war-impact-list">
            {impacts.map((impact) => {
              const settled = isImpactSettled(impact.status);
              return (
                <li key={impact.id} data-testid={`impact-${impact.id}`} className="war-impact-card card">
                  <div className="war-impact-top">
                    <span className={`state-dot ${settled ? 'state-done' : 'state-open'}`} />
                    <span className="war-dept-badge">
                      {DEPARTMENT_LABELS[impact.department] || '通用'}
                    </span>
                    <span className="war-impact-status">{impact.status}</span>
                  </div>
                  <p className="war-impact-reason">{impact.reason}</p>
                  {impact.suggestion && (
                    <p className="muted war-impact-suggestion">建议：{impact.suggestion}</p>
                  )}
                  <div className="war-impact-actions">
                    <button
                      type="button"
                      className="btn-ghost btn-small"
                      onClick={() => convertImpactToBrief(impact)}
                    >
                      转需求
                    </button>
                    {IMPACT_ACTIONS.map(([status, label]) => (
                      <button
                        key={status}
                        type="button"
                        onClick={() => dispatch?.({ type: 'resolveImpact', id: impact.id, status })}
                        className="btn-ghost btn-small"
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* 底部：讨论动态（活动日志，紧凑降级） */}
      <section className="war-activity">
        <h3 className="war-section-title">近期讨论动态</h3>
        {activities.length === 0 ? (
          <p className="muted war-empty">暂无讨论活动，可从顶栏「讨论」开始记录。</p>
        ) : (
          <ol data-testid="activity-log" className="war-activity-list">
            {activities.map((activity) => (
              <li key={activity.id} data-testid={`activity-${activity.id}`} className="war-activity-item">
                <span className={`timeline-dot ${activity.kind === 'audio' ? 'is-audio' : 'is-text'}`} />
                <span className="war-activity-title">{activity.title}</span>
                <span className="muted war-activity-kind">
                  {activity.kind === 'audio' ? '录音讨论' : '文字讨论'}
                </span>
                <small className="muted war-activity-time">{formatLogTime(activity.createdAt)}</small>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
