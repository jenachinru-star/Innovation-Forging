import { describe, it, expect } from 'vitest';
import { computeSnap, SNAP_THRESHOLD } from './snapping.js';

const frame = { x: 60, y: 40, width: 680, height: 400 };

describe('computeSnap 磁吸纯函数', () => {
  it('无目标且关闭网格时位置不变、无辅助线', () => {
    const r = computeSnap({ x: 200, y: 200 }, { gridEnabled: false });
    expect(r.x).toBe(200);
    expect(r.y).toBe(200);
    expect(r.guides).toEqual([]);
  });

  it('阈值内吸附到其他角色中心 x，并返回垂直辅助线', () => {
    const target = { id: 'a', x: 300, y: 200 };
    const r = computeSnap({ x: 300 + SNAP_THRESHOLD - 1, y: 220 }, {
      targets: [target],
      frame: null,
      gridEnabled: false,
    });
    expect(r.x).toBe(300);
    expect(r.guides.some((g) => g.orientation === 'vertical' && g.x === 300)).toBe(true);
  });

  it('超过阈值不吸附', () => {
    const target = { id: 'a', x: 300, y: 200 };
    const r = computeSnap({ x: 300 + SNAP_THRESHOLD + 1, y: 250 }, {
      targets: [target],
      frame: null,
      gridEnabled: false,
    });
    expect(r.x).toBe(300 + SNAP_THRESHOLD + 1);
    expect(r.guides).toEqual([]);
  });

  it('吸附到舞台框中线（双轴）', () => {
    const centerX = frame.x + frame.width / 2;
    const centerY = frame.y + frame.height / 2;
    const r = computeSnap({ x: centerX + 2, y: centerY - 2 }, {
      targets: [],
      frame,
      gridEnabled: false,
    });
    expect(r.x).toBe(centerX);
    expect(r.y).toBe(centerY);
    expect(r.guides).toHaveLength(2);
  });

  it('网格磁吸静默吸附，不产生辅助线', () => {
    const r = computeSnap({ x: 121, y: 79 }, {
      targets: [],
      frame: null,
      gridSpacing: 40,
      gridEnabled: true,
    });
    expect(r.x).toBe(120);
    expect(r.y).toBe(80);
    expect(r.guides).toEqual([]);
  });

  it('多候选取距离最近者', () => {
    const targets = [
      { id: 'a', x: 200, y: 200 },
      { id: 'b', x: 204, y: 200 },
    ];
    const r = computeSnap({ x: 203, y: 250 }, { targets, frame: null, gridEnabled: false });
    expect(r.x).toBe(204);
  });

  it('结果始终被 clamp 在画布范围内', () => {
    const r = computeSnap({ x: -50, y: 9999 }, { gridEnabled: false });
    expect(r.x).toBe(0);
    expect(r.y).toBe(480);
  });

  it('边缘对齐候选（左缘/右缘/上缘/下缘）可吸附', () => {
    const target = { id: 'a', x: 100, y: 100, radius: 26 };
    const r = computeSnap({ x: 74, y: 100 }, { targets: [target], frame: null, gridEnabled: false });
    // 100 - 26 = 74，精确命中左缘
    expect(r.x).toBe(74);
    expect(r.guides.some((g) => g.x === 74)).toBe(true);
  });
});
