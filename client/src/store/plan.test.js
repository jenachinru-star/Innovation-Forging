import { describe, it, expect } from 'vitest';
import { createPlan, planReducer } from './plan.js';

describe('createPlan', () => {
  it('创建空的舞台制作方案', () => {
    const plan = createPlan('stage', '我的舞台方案');
    expect(plan.type).toBe('stage');
    expect(plan.name).toBe('我的舞台方案');
    expect(plan.sourceMaterial).toBe('');
    expect(plan.segments).toEqual([]);
    expect(plan.cues).toEqual([]);
    expect(plan.briefs).toEqual([]);
    expect(plan.impacts).toEqual([]);
  });
});

describe('planReducer', () => {
  it('setSourceMaterial 写入原始素材且不改动其他字段', () => {
    const state = createPlan('stage', '方案');
    const next = planReducer(state, {
      type: 'setSourceMaterial',
      material: '一对老朋友在病房重逢。',
    });
    expect(next.sourceMaterial).toBe('一对老朋友在病房重逢。');
    expect(next.name).toBe('方案');
    expect(state.sourceMaterial).toBe('');
  });

  it('setSourceMaterial 收到非字符串时回退为空串', () => {
    const state = createPlan('stage', '方案');
    const next = planReducer(state, { type: 'setSourceMaterial', material: 123 });
    expect(next.sourceMaterial).toBe('');
  });

  it('addCue 追加草稿状态的提示点并保留 sceneNumber', () => {
    const state = createPlan('stage', '方案');
    const next = planReducer(state, {
      type: 'addCue',
      cue: { department: 'lighting', sceneId: 'sc-1', sceneNumber: 1, content: '面光渐亮' },
    });

    expect(next.cues).toHaveLength(1);
    expect(next.cues[0].status).toBe('draft');
    expect(next.cues[0].content).toBe('面光渐亮');
    expect(next.cues[0].sceneId).toBe('sc-1');
    expect(next.cues[0].sceneNumber).toBe(1);
    expect(next).not.toBe(state);
    expect(state.cues).toHaveLength(0);
  });

  it('addCue 缺少 sceneNumber 时不从 sceneId 反推编号，sceneNumber 为 null', () => {
    const state = createPlan('stage', '方案');
    const next = planReducer(state, {
      type: 'addCue',
      cue: { department: 'music', sceneId: 'sc-7', content: '音乐起' },
    });

    expect(next.cues[0].sceneNumber).toBeNull();
    expect(next.cues[0].sceneId).toBe('sc-7');

    const withoutScene = planReducer(state, {
      type: 'addCue',
      cue: { department: 'music', content: '无场次' },
    });
    expect(withoutScene.cues[0].sceneNumber).toBeNull();
    expect(withoutScene.cues[0].sceneId).toBe('');
  });

  it('addBrief 保留 sceneNumber', () => {
    const state = createPlan('stage', '方案');
    const next = planReducer(state, {
      type: 'addBrief',
      brief: { department: 'lighting', sceneId: 'sc-2', sceneNumber: 2, original: '加定点' },
    });

    expect(next.briefs[0].sceneNumber).toBe(2);
    expect(next.briefs[0].sceneId).toBe('sc-2');
  });

  it('removeCue 移除提示点并把引用它的 brief.cueId 置为 null', () => {
    const state = {
      ...createPlan('stage', '方案'),
      cues: [
        { id: 'cue-1', department: 'lighting', status: 'draft', content: 'x' },
        { id: 'cue-2', department: 'music', status: 'draft', content: 'y' },
      ],
      briefs: [
        { id: 'brief-1', cueId: 'cue-1', department: 'lighting', original: 'a' },
        { id: 'brief-2', cueId: 'cue-2', department: 'music', original: 'b' },
      ],
    };

    const next = planReducer(state, { type: 'removeCue', id: 'cue-1' });

    expect(next.cues).toHaveLength(1);
    expect(next.briefs[0].cueId).toBeNull();
    expect(next.briefs[1].cueId).toBe('cue-2');
    expect(state.briefs[0].cueId).toBe('cue-1');
  });

  it('setPlacement 按 sceneNumber + characterId 覆盖而不重复新增', () => {
    let state = createPlan('stage', '方案');
    state = planReducer(state, {
      type: 'setPlacement',
      placement: { sceneNumber: 1, characterId: '老陈', x: 10, y: 20 },
    });
    state = planReducer(state, {
      type: 'setPlacement',
      placement: { sceneNumber: 1, characterId: '老陈', x: 30, y: 40 },
    });

    expect(state.staging.placements).toHaveLength(1);
    expect(state.staging.placements[0]).toMatchObject({
      sceneNumber: 1,
      characterId: '老陈',
      x: 30,
      y: 40,
    });

    state = planReducer(state, {
      type: 'setPlacement',
      placement: { sceneNumber: 2, characterId: '老陈', x: 50, y: 60 },
    });
    expect(state.staging.placements).toHaveLength(2);
  });

  it('resolveImpact 按状态更新影响记录', () => {
    const state = {
      ...createPlan('stage', '方案'),
      impacts: [{ id: 'impact-1', status: 'open', reason: '台词已删除' }],
    };

    const next = planReducer(state, { type: 'resolveImpact', id: 'impact-1', status: 'accepted' });

    expect(next.impacts[0].status).toBe('accepted');
    expect(state.impacts[0].status).toBe('open');
  });

  it('addImpact 对相同 target 的 open 影响去重', () => {
    const state = {
      ...createPlan('stage', '方案'),
      impacts: [
        {
          id: 'impact-1',
          status: 'open',
          target: { kind: 'cue', refId: 'cue-1' },
        },
      ],
    };

    const duplicate = planReducer(state, {
      type: 'addImpact',
      impact: {
        id: 'impact-2',
        target: { kind: 'cue', refId: 'cue-1' },
        reason: '重复',
      },
    });
    expect(duplicate.impacts).toHaveLength(1);
    expect(duplicate).toBe(state);

    const distinct = planReducer(state, {
      type: 'addImpact',
      impact: {
        id: 'impact-3',
        target: { kind: 'cue', refId: 'cue-2' },
        reason: '另一条',
      },
    });
    expect(distinct.impacts).toHaveLength(2);
  });

  it('addImpact 在已有同 target 但已解决时仍允许新增', () => {
    const state = {
      ...createPlan('stage', '方案'),
      impacts: [
        {
          id: 'impact-1',
          status: 'accepted',
          target: { kind: 'cue', refId: 'cue-1' },
        },
      ],
    };

    const next = planReducer(state, {
      type: 'addImpact',
      impact: { target: { kind: 'cue', refId: 'cue-1' }, reason: '再次出现' },
    });
    expect(next.impacts).toHaveLength(2);
  });

  it('addImpact 在 id 与已存在记录冲突时重新分配，resolve 只影响目标记录', () => {
    let state = createPlan('stage', '方案');

    state = planReducer(state, {
      type: 'addImpact',
      impact: {
        id: 'imp-1',
        target: { kind: 'cue', refId: 'cue-1' },
        reason: '第一次',
        status: 'open',
      },
    });
    expect(state.impacts).toHaveLength(1);
    expect(state.impacts[0].id).toBe('imp-1');

    state = planReducer(state, { type: 'resolveImpact', id: 'imp-1', status: 'accepted' });
    expect(state.impacts[0].status).toBe('accepted');

    state = planReducer(state, {
      type: 'addImpact',
      impact: {
        id: 'imp-1',
        target: { kind: 'cue', refId: 'cue-1' },
        reason: '再次出现',
        status: 'open',
      },
    });

    expect(state.impacts).toHaveLength(2);
    const [first, second] = state.impacts;
    expect(first.id).toBe('imp-1');
    expect(second.id).not.toBe('imp-1');
    expect(second.id).not.toBe(first.id);

    const next = planReducer(state, {
      type: 'resolveImpact',
      id: second.id,
      status: 'keptOld',
    });

    expect(next.impacts.find((impact) => impact.id === first.id).status).toBe('accepted');
    expect(next.impacts.find((impact) => impact.id === second.id).status).toBe('keptOld');
  });

  it('setRehearsalNotes 把整理结果写入排练笔记对象（与日历事件分离）', () => {
    const state = createPlan('stage', '方案');
    const payload = {
      notes: '开场先暗场\n灯什么时候亮？\n#确认钥匙位置',
      decisions: ['开场先暗场'],
      openQuestions: ['灯什么时候亮？'],
      todos: [{ text: '确认钥匙位置', done: false }],
    };

    const next = planReducer(state, { type: 'setRehearsalNotes', payload });

    expect(next.rehearsalNotes.notes).toBe(payload.notes);
    expect(next.rehearsalNotes.decisions).toEqual(['开场先暗场']);
    expect(next.rehearsalNotes.openQuestions).toEqual(['灯什么时候亮？']);
    expect(next.rehearsalNotes.todos).toEqual([{ text: '确认钥匙位置', done: false }]);
    // 日历事件不受影响，仍为空
    expect(next.rehearsalEvents).toEqual([]);

    const again = planReducer(next, {
      type: 'setRehearsalNotes',
      payload: { ...payload, decisions: ['改主意'] },
    });
    expect(again.rehearsalNotes.decisions).toEqual(['改主意']);
  });

  it('addRehearsal 写入日历事件，不碰排练笔记', () => {
    const state = createPlan('stage', '方案');
    const next = planReducer(state, {
      type: 'addRehearsal',
      rehearsal: { date: '2026-12-01', location: 'A厅', notes: ['带道具'] },
    });
    expect(next.rehearsalEvents).toHaveLength(1);
    expect(next.rehearsalEvents[0].date).toBe('2026-12-01');
    expect(next.rehearsalEvents[0].id).toBeTruthy();
    expect(next.rehearsalNotes.notes).toBe('');
  });

  it('可重命名作品并保存视觉风格', () => {
    const state = createPlan('stage', '旧名字');
    const renamed = planReducer(state, { type: 'renamePlan', name: '钥匙' });
    expect(renamed.name).toBe('钥匙');

    const styled = planReducer(renamed, {
      type: 'setStyle',
      style: { familyId: 'noir', directorId: 'alfred-hitchcock', prompt: '视觉提示' },
    });
    expect(styled.style).toMatchObject({
      familyId: 'noir',
      directorId: 'alfred-hitchcock',
      prompt: '视觉提示',
    });

    const consented = planReducer(styled, { type: 'setAIConsent', value: true });
    expect(consented.aiConsent.text).toBe(true);
    expect(consented.aiConsent.mediaConfirmRequired).toBe(true);
    expect(consented.aiConsent.authorizedAt).toBeTruthy();

    const withAsset = planReducer(consented, {
      type: 'upsertAsset',
      asset: { id: 'character-老陈', type: 'character', url: 'http://img/1.png' },
    });
    expect(withAsset.assets).toHaveLength(1);

    const replaced = planReducer(withAsset, {
      type: 'upsertAsset',
      asset: { id: 'character-老陈', type: 'character', status: 'stale' },
    });
    expect(replaced.assets).toHaveLength(1);
    expect(replaced.assets[0].status).toBe('stale');
  });

  it('媒体确认总开关可独立切换且保留授权信息', () => {
    const initial = planReducer(createPlan('stage', '方案'), {
      type: 'setAIConsent',
      value: true,
    });
    const turnedOff = planReducer(initial, {
      type: 'setMediaConfirmRequired',
      value: false,
    });
    expect(turnedOff.aiConsent.mediaConfirmRequired).toBe(false);
    expect(turnedOff.aiConsent.text).toBe(true);
    expect(turnedOff.aiConsent.authorizedAt).toBe(initial.aiConsent.authorizedAt);

    const turnedOn = planReducer(turnedOff, {
      type: 'setMediaConfirmRequired',
      value: true,
    });
    expect(turnedOn.aiConsent.mediaConfirmRequired).toBe(true);
  });

  it('可添加、变换和删除舞台白模对象', () => {
    const state = createPlan('stage', '方案');
    const added = planReducer(state, {
      type: 'addStageObject',
      object: { id: 'object-1', kind: 'table', label: '桌', sceneNumber: 1, x: 200, y: 180 },
    });
    expect(added.staging.objects).toHaveLength(1);

    const updated = planReducer(added, {
      type: 'updateStageObject',
      id: 'object-1',
      patch: { x: 320, rotation: 30, scale: 1.2 },
    });
    expect(updated.staging.objects[0]).toMatchObject({ x: 320, rotation: 30, scale: 1.2 });

    const removed = planReducer(updated, { type: 'removeStageObject', id: 'object-1' });
    expect(removed.staging.objects).toHaveLength(0);
  });
});
