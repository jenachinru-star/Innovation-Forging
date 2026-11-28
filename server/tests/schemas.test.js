import { describe, it, expect } from 'vitest';
import { registerSchema, loginSchema } from '../schemas/auth.js';
import { projectUpsertSchema } from '../schemas/project.js';
import {
  scriptGenerateSchema,
  characterImageSchema,
  visualGenerateSchema,
  videoTaskSchema,
  discussionAnalyzeSchema,
} from '../schemas/ai.js';
import { planSchema } from '../schemas/plan.js';

describe('auth schema', () => {
  it('合法注册通过', () => {
    const r = registerSchema.safeParse({ username: 'director', password: 'secret123' });
    expect(r.success).toBe(true);
  });

  it('空用户名 400', () => {
    const r = registerSchema.safeParse({ username: ' ', password: 'secret123' });
    expect(r.success).toBe(false);
  });

  it('短密码 400', () => {
    const r = registerSchema.safeParse({ username: 'u2', password: '123' });
    expect(r.success).toBe(false);
  });

  it('登录缺密码 400', () => {
    const r = loginSchema.safeParse({ username: 'ghost' });
    expect(r.success).toBe(false);
  });
});

describe('project schema（strip 过渡）', () => {
  it('宽松旧记录通过，未知字段被剔除', () => {
    const r = projectUpsertSchema.safeParse({
      name: '旧作品',
      unknownField: '应被剔除',
      plan: {
        name: '方案',
        cues: [{ id: 'cue-1', content: '加定点', status: 'draft' }],
        briefs: [{ id: 'brief-1', original: '原话', status: 'needsReview' }],
        impacts: [{ id: 'imp-1', reason: '台词删除', status: 'open' }],
      },
    });
    expect(r.success).toBe(true);
    expect(r.data.unknownField).toBeUndefined();
    expect(r.data.plan.cues).toHaveLength(1);
    expect(r.data.plan.briefs[0].status).toBe('needsReview');
  });

  it('非法影响项状态被拒', () => {
    const r = projectUpsertSchema.safeParse({
      plan: { impacts: [{ id: 'imp-1', status: 'not-a-status' }] },
    });
    expect(r.success).toBe(false);
  });

  it('数组缺失时兜底为空数组', () => {
    const r = projectUpsertSchema.safeParse({ plan: { name: 'x' } });
    expect(r.success).toBe(true);
    expect(r.data.plan.cues).toEqual([]);
    expect(r.data.plan.briefs).toEqual([]);
  });
});

describe('plan 新模块字段持久化（P0 回归）', () => {
  const fullPlan = {
    name: '新方案',
    sourceMaterial: '一对老朋友在病房重逢，老陈瞒着家人确诊重病。',
    shots: [
      {
        id: 'shot-1',
        sceneId: 'sc-1',
        sceneNumber: 1,
        shotNumber: 1,
        shotType: '中景',
        title: '第 1 场',
        description: '两人对峙',
        dialogue: '你来了',
        assetId: 'asset-1',
        durationSec: 45,
      },
    ],
    characterArcs: [
      {
        id: 'arc-1',
        characterName: '老陈',
        beats: [
          {
            id: 'beat-1',
            sceneId: 'sc-1',
            sceneNumber: 1,
            state: '隐忍',
            intensity: 52,
            note: '攥紧拳头',
            quote: '你来了',
          },
        ],
      },
    ],
    conflicts: [
      {
        id: 'conflict-1',
        type: 'interpersonal',
        parties: ['老陈', '阿明'],
        sceneId: 'sc-1',
        sceneNumber: 1,
        title: '老陈与阿明',
        description: '正面冲突',
        intensity: 4,
        status: 'open',
      },
    ],
    callSheetNotes: {
      1: { callTime: '09:00', contact: '前台' },
    },
    cast: {
      老陈: ['演员A', '演员B'],
    },
    assistantMessages: [
      {
        id: 'msg-1',
        role: 'user',
        content: '帮我设计灯光',
        images: [],
      },
      {
        id: 'msg-2',
        role: 'assistant',
        content: '参考图如下',
        images: [{ url: 'https://example.com/a.png', prompt: '暖光定点' }],
      },
    ],
  };

  it('五模块与助手消息经保存校验后完整保留', () => {
    const r = projectUpsertSchema.safeParse({ name: '作品', plan: fullPlan });
    expect(r.success).toBe(true);
    const plan = r.data.plan;
    expect(plan.sourceMaterial).toBe('一对老朋友在病房重逢，老陈瞒着家人确诊重病。');
    expect(plan.shots).toHaveLength(1);
    expect(plan.shots[0].description).toBe('两人对峙');
    expect(plan.characterArcs[0].beats[0].intensity).toBe(52);
    expect(plan.conflicts[0].parties).toEqual(['老陈', '阿明']);
    expect(plan.callSheetNotes[1].callTime).toBe('09:00');
    expect(plan.cast.老陈).toEqual(['演员A', '演员B']);
    expect(plan.assistantMessages).toHaveLength(2);
    expect(plan.assistantMessages[1].images[0].prompt).toBe('暖光定点');
  });

  it('新模块缺失时兜底为空数组/对象，不报错', () => {
    const r = projectUpsertSchema.safeParse({ plan: { name: 'x' } });
    expect(r.success).toBe(true);
    expect(r.data.plan.sourceMaterial).toBe('');
    expect(r.data.plan.shots).toEqual([]);
    expect(r.data.plan.characterArcs).toEqual([]);
    expect(r.data.plan.conflicts).toEqual([]);
    expect(r.data.plan.assistantMessages).toEqual([]);
    expect(r.data.plan.callSheetNotes).toEqual({});
    expect(r.data.plan.cast).toEqual({});
  });
});

describe('ai 入参 schema', () => {
  it('剧本生成缺素材 400', () => {
    expect(scriptGenerateSchema.safeParse({}).success).toBe(false);
    expect(scriptGenerateSchema.safeParse({ material: 'x' }).success).toBe(true);
  });

  it('人物图缺名称或描述 400', () => {
    expect(characterImageSchema.safeParse({ name: '甲' }).success).toBe(false);
    expect(
      characterImageSchema.safeParse({ name: '甲', description: '书生' }).success
    ).toBe(true);
  });

  it('视觉缺描述 400，尺寸格式非法 400', () => {
    expect(visualGenerateSchema.safeParse({}).success).toBe(false);
    expect(
      visualGenerateSchema.safeParse({ description: '戏台', size: 'big' }).success
    ).toBe(false);
    expect(
      visualGenerateSchema.safeParse({ description: '戏台', size: '1024x1024' }).success
    ).toBe(true);
  });

  it('视频缺镜头 400，比例格式非法 400，时长越界 400', () => {
    expect(videoTaskSchema.safeParse({}).success).toBe(false);
    expect(videoTaskSchema.safeParse({ prompt: '推进', ratio: 'wide' }).success).toBe(false);
    expect(videoTaskSchema.safeParse({ prompt: '推进', duration: 99 }).success).toBe(false);
    expect(
      videoTaskSchema.safeParse({ prompt: '推进', ratio: '16:9', duration: 5 }).success
    ).toBe(true);
  });

  it('讨论分析 kind 限 audio/text，其余字段可选', () => {
    expect(discussionAnalyzeSchema.safeParse({ kind: 'video' }).success).toBe(false);
    expect(
      discussionAnalyzeSchema.safeParse({ kind: 'text', text: '讨论' }).success
    ).toBe(true);
  });
});

describe('plan schema 媒体确认', () => {
  const basePlan = { id: 'plan-1', name: '方案' };

  it('未提供 aiConsent 时 mediaConfirmRequired 默认 true', () => {
    const r = planSchema.parse(basePlan);
    expect(r.aiConsent.mediaConfirmRequired).toBe(true);
  });

  it('显式 false 时保留 false', () => {
    const r = planSchema.parse({
      ...basePlan,
      aiConsent: { text: true, mediaConfirmRequired: false },
    });
    expect(r.aiConsent.mediaConfirmRequired).toBe(false);
    expect(r.aiConsent.text).toBe(true);
  });
});
