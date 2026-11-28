import { describe, it, expect } from 'vitest';
import {
  normalizeMarquee,
  circleHitsRect,
  hitTest,
  toggleInSelection,
} from './selection.js';

describe('selection 框选纯函数', () => {
  it('normalizeMarquee 归一化反向拖拽', () => {
    const r = normalizeMarquee({ x1: 300, y1: 200, x2: 100, y2: 50 });
    expect(r).toEqual({ x: 100, y: 50, width: 200, height: 150 });
  });

  it('圆心在矩形内命中', () => {
    const rect = { x: 0, y: 0, width: 200, height: 200 };
    expect(circleHitsRect({ x: 100, y: 100, radius: 26 }, rect)).toBe(true);
  });

  it('圆心在矩形外但距离小于半径仍命中（相交）', () => {
    const rect = { x: 0, y: 0, width: 100, height: 100 };
    // 圆心 (110,100)，最近点 (100,100)，距离 10 < 26
    expect(circleHitsRect({ x: 110, y: 100, radius: 26 }, rect)).toBe(true);
  });

  it('完全不相交不命中', () => {
    const rect = { x: 0, y: 0, width: 50, height: 50 };
    expect(circleHitsRect({ x: 400, y: 400, radius: 26 }, rect)).toBe(false);
  });

  it('hitTest 返回命中节点 id', () => {
    const nodes = [
      { id: 'a', x: 100, y: 100 },
      { id: 'b', x: 500, y: 300 },
    ];
    expect(hitTest({ x1: 0, y1: 0, x2: 200, y2: 200 }, nodes)).toEqual(['a']);
  });

  it('hitTest 空选框返回空数组', () => {
    expect(hitTest(null, [{ id: 'a', x: 1, y: 1 }])).toEqual([]);
  });

  it('toggleInSelection 已选移除、未选追加', () => {
    expect(toggleInSelection(['a', 'b'], 'b')).toEqual(['a']);
    expect(toggleInSelection(['a'], 'c')).toEqual(['a', 'c']);
  });
});
