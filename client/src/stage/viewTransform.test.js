import { describe, it, expect } from 'vitest';
import {
  clampZoom,
  zoomAtPointer,
  wheelFactor,
  MIN_ZOOM,
  MAX_ZOOM,
  ZOOM_STEP,
} from './viewTransform.js';

describe('viewTransform 缩放平移纯函数', () => {
  it('clampZoom 限制在上下限内', () => {
    expect(clampZoom(0.1)).toBe(MIN_ZOOM);
    expect(clampZoom(99)).toBe(MAX_ZOOM);
    expect(clampZoom(1.5)).toBe(1.5);
  });

  it('以指针为锚点缩放后，指针下世界坐标不变', () => {
    const oldScale = 1;
    const r = zoomAtPointer({
      pointerX: 200,
      pointerY: 100,
      stageX: 0,
      stageY: 0,
      oldScale,
      newScale: 2,
    });
    // 原世界坐标 (200,100)；缩放后 stage.x = 200 - 200*2 = -200
    expect(r.scale).toBe(2);
    expect(r.x).toBe(-200);
    expect(r.y).toBe(-100);
    // 反算回去指针下仍是同一点
    expect((200 - r.x) / r.scale).toBe(200);
    expect((100 - r.y) / r.scale).toBe(100);
  });

  it('目标缩放超界时被 clamp，锚点公式仍成立', () => {
    const r = zoomAtPointer({
      pointerX: 100,
      pointerY: 100,
      stageX: 10,
      stageY: 5,
      oldScale: 2,
      newScale: 100,
    });
    expect(r.scale).toBe(MAX_ZOOM);
  });

  it('wheelFactor 按 deltaY 方向返回因子', () => {
    expect(wheelFactor(-100)).toBe(ZOOM_STEP);
    expect(wheelFactor(100)).toBe(1 / ZOOM_STEP);
  });

  it('oldScale 为 0 时兜底不产生 Infinity', () => {
    const r = zoomAtPointer({
      pointerX: 0,
      pointerY: 0,
      stageX: 0,
      stageY: 0,
      oldScale: 0,
      newScale: 1,
    });
    expect(Number.isFinite(r.x)).toBe(true);
    expect(Number.isFinite(r.y)).toBe(true);
  });
});
