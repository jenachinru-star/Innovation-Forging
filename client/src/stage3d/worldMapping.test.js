import { describe, it, expect } from 'vitest';
import {
  viewToWorld,
  pathToWorldPoints,
  headingFromSegment,
  STAGE_WIDTH_M,
  STAGE_DEPTH_M,
} from './worldMapping.js';

describe('viewToWorld', () => {
  it('视图中心映射到世界原点', () => {
    expect(viewToWorld(400, 240)).toEqual({ x: 0, y: 0, z: 0 });
  });

  it('左上角映射到舞台左后角', () => {
    const r = viewToWorld(0, 0);
    expect(r.x).toBeCloseTo(-STAGE_WIDTH_M / 2);
    expect(r.z).toBeCloseTo(-STAGE_DEPTH_M / 2);
    expect(r.y).toBe(0);
  });

  it('右下角映射到舞台右前角', () => {
    const r = viewToWorld(800, 480);
    expect(r.x).toBeCloseTo(STAGE_WIDTH_M / 2);
    expect(r.z).toBeCloseTo(STAGE_DEPTH_M / 2);
  });

  it('非法坐标回退到中心', () => {
    expect(viewToWorld(NaN, undefined)).toEqual({ x: 0, y: 0, z: 0 });
  });
});

describe('pathToWorldPoints', () => {
  it('逐点转换并过滤非法点', () => {
    const out = pathToWorldPoints([
      { x: 400, y: 240 },
      { x: 800, y: 480 },
      { x: NaN, y: 10 },
    ]);
    expect(out).toHaveLength(2);
    expect(out[0]).toEqual({ x: 0, y: 0, z: 0 });
    expect(out[1].x).toBeCloseTo(5);
  });

  it('非数组返回空数组', () => {
    expect(pathToWorldPoints(null)).toEqual([]);
  });
});

describe('headingFromSegment', () => {
  it('无位移时返回 0（面向观众）', () => {
    expect(headingFromSegment([{ x: 10, y: 10 }], 0)).toBe(0);
  });

  it('向视图右方移动时朝向 +π/2', () => {
    const h = headingFromSegment(
      [
        { x: 100, y: 100 },
        { x: 200, y: 100 },
      ],
      0
    );
    expect(h).toBeCloseTo(Math.PI / 2);
  });

  it('向视图下方移动时朝向 0', () => {
    const h = headingFromSegment(
      [
        { x: 100, y: 100 },
        { x: 100, y: 200 },
      ],
      0
    );
    expect(h).toBeCloseTo(0);
  });
});
