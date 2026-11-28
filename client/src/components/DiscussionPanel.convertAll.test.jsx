import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import DiscussionPanel from './DiscussionPanel.jsx';

function makePlan() {
  return {
    briefs: [],
    rehearsals: [{ id: 'reh-1', notes: '', decisions: [], openQuestions: [], todos: [] }],
    discussions: [
      {
        id: 'disc-1',
        kind: 'text',
        title: '排演讨论',
        status: 'done',
        summary: {
          overview: '第三场调整',
          todos: ['补排第三场走位', '确认演员服装'],
          changes: ['第三场灯光改为暖光'],
          decisions: [],
          questions: [],
        },
        converted: {},
      },
    ],
  };
}

describe('DiscussionPanel 一键全部转入', () => {
  it('一次点击同时写入待办与变更，且每条讨论只更新一次 converted', () => {
    const dispatch = vi.fn();
    render(<DiscussionPanel open onClose={() => {}} plan={makePlan()} dispatch={dispatch} />);

    fireEvent.click(screen.getByTestId('convert-all'));

    // 待办合并进排练盘
    expect(dispatch).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'setRehearsalNotes' })
    );

    // 变更拆成部门需求
    const addBriefCalls = dispatch.mock.calls.filter((c) => c[0].type === 'addBrief');
    expect(addBriefCalls.length).toBeGreaterThan(0);

    // 该讨论只更新一次，且 converted 同时含 todos 与 changes（回归覆盖 bug）
    const updates = dispatch.mock.calls.filter((c) => c[0].type === 'updateDiscussion');
    expect(updates.length).toBe(1);
    expect(updates[0][0].patch.converted).toMatchObject({ todos: true, changes: true });
  });
});
