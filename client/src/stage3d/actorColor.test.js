import { describe, it, expect } from 'vitest';
import { actorColor } from './actorColor.js';

describe('actorColor', () => {
  it('同一 id 颜色稳定', () => {
    expect(actorColor('老陈')).toBe(actorColor('老陈'));
  });

  it('返回合法 hsl 字符串', () => {
    expect(actorColor('阿岚')).toMatch(/^hsl\(\d{1,3}, 45%, 58%\)$/);
  });

  it('空值不报错', () => {
    expect(actorColor(undefined)).toMatch(/^hsl\(/);
  });
});
