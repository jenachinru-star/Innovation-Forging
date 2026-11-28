import { describe, it, expect } from 'vitest';
import { deriveStage3d } from './deriveStage3d.js';

const actors = [
  { characterId: '老陈', label: '老陈' },
  { characterId: '阿岚', label: '阿岚' },
];

describe('deriveStage3d', () => {
  it('无 placement 时回退默认站位并映射世界坐标', () => {
    const out = deriveStage3d({ actors, sceneNumber: 1 });
    expect(out.actors).toHaveLength(2);
    // 第一个默认站位 x = 800/3 ≈ 267 → worldX 为负
    expect(out.actors[0].position.y).toBe(0);
    expect(Number.isFinite(out.actors[0].position.x)).toBe(true);
    expect(out.actors[0].color).toMatch(/^hsl\(/);
  });

  it('有 placement 时采用存储位置', () => {
    const placements = [
      { sceneNumber: 1, characterId: '老陈', x: 400, y: 240 },
    ];
    const out = deriveStage3d({ actors, placements, sceneNumber: 1 });
    expect(out.actors[0].position).toEqual({ x: 0, y: 0, z: 0 });
  });

  it('路径派生为世界点并据此给角色朝向', () => {
    const scenePaths = [
      {
        id: 'p1',
        characterId: '老陈',
        points: [
          { x: 100, y: 100 },
          { x: 200, y: 100 },
        ],
      },
    ];
    const out = deriveStage3d({ actors, scenePaths, sceneNumber: 1 });
    expect(out.paths).toHaveLength(1);
    expect(out.paths[0].points).toHaveLength(2);
    expect(out.actors[0].heading).toBeCloseTo(Math.PI / 2);
  });

  it('单点路径被过滤', () => {
    const out = deriveStage3d({
      actors,
      scenePaths: [{ id: 'p', characterId: '老陈', points: [{ x: 1, y: 1 }] }],
      sceneNumber: 1,
    });
    expect(out.paths).toHaveLength(0);
  });

  it('道具派生位置与缩放', () => {
    const out = deriveStage3d({
      actors,
      sceneObjects: [
        { id: 'o1', label: '桌', kind: 'table', x: 400, y: 240, scale: 1.5 },
      ],
      sceneNumber: 1,
    });
    expect(out.objects).toHaveLength(1);
    expect(out.objects[0].position).toEqual({ x: 0, y: 0, z: 0 });
    expect(out.objects[0].scale).toBe(1.5);
  });

  it('非法坐标道具被过滤', () => {
    const out = deriveStage3d({
      actors,
      sceneObjects: [{ id: 'o', x: NaN, y: 10 }],
      sceneNumber: 1,
    });
    expect(out.objects).toHaveLength(0);
  });
});
