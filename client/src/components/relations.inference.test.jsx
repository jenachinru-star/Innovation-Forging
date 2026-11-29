import { describe, it, expect } from 'vitest';
import {
  inferCoAppearance,
  mergeWithInferred,
  pairKey,
} from '@director/shared/rules/relations.js';

const scenes = [
  { sceneNumber: 1, characters: ['林导演', '老周', '阿英'] },
  { sceneNumber: 2, characters: ['林导演', '老周'] },
  { sceneNumber: 3, characters: ['阿英', '小陈'] },
];

describe('inferCoAppearance 同场共演推断', () => {
  it('两两配对并统计共演次数与场次', () => {
    const result = inferCoAppearance(scenes);
    const zhou = result.find((r) => pairKey(r.from, r.to) === pairKey('林导演', '老周'));

    expect(zhou.count).toBe(2);
    expect(zhou.sceneNumbers).toEqual([1, 2]);
    expect(zhou.inferred).toBe(true);
    expect(zhou.needsReview).toBe(true);
  });

  it('人物对按名字排序，无向且不重复', () => {
    const keys = inferCoAppearance(scenes).map((r) => pairKey(r.from, r.to));
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('空数据返回空数组', () => {
    expect(inferCoAppearance([])).toEqual([]);
  });
});

describe('mergeWithInferred', () => {
  it('已有显式关系的人物对不再重复推断', () => {
    const explicit = [
      { from: '林导演', to: '老周', relation: '搭档', needsReview: false },
    ];
    const merged = mergeWithInferred(explicit, scenes);

    expect(merged.filter((r) => pairKey(r.from, r.to) === pairKey('林导演', '老周'))).toHaveLength(1);
    expect(merged.some((r) => r.inferred && pairKey(r.from, r.to) === pairKey('阿英', '小陈'))).toBe(true);
  });
});
