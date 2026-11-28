// 视图缩放/平移纯函数：只做数学，不碰 DOM，便于单测与复用。
import { clamp } from './geometry.js';

export const MIN_ZOOM = 0.5;
export const MAX_ZOOM = 3;
export const ZOOM_STEP = 1.15;

export function clampZoom(zoom) {
  return clamp(zoom, MIN_ZOOM, MAX_ZOOM);
}

/**
 * 以指针位置为锚点缩放：缩放前后指针下的世界坐标保持不动。
 * @param {object} input
 * @param {number} input.pointerX 指针相对 Stage 的 x
 * @param {number} input.pointerY 指针相对 Stage 的 y
 * @param {number} input.stageX Stage 当前 x
 * @param {number} input.stageY Stage 当前 y
 * @param {number} input.oldScale 当前总缩放
 * @param {number} input.newScale 目标缩放
 * @returns {{scale:number,x:number,y:number}}
 */
export function zoomAtPointer({ pointerX, pointerY, stageX, stageY, oldScale, newScale }) {
  const safeOld = oldScale || 1;
  const scale = clampZoom(newScale);
  const worldX = (pointerX - stageX) / safeOld;
  const worldY = (pointerY - stageY) / safeOld;
  return {
    scale,
    x: pointerX - worldX * scale,
    y: pointerY - worldY * scale,
  };
}

// 滚轮上下 → 缩放因子（deltaY 为负放大）
export function wheelFactor(deltaY) {
  return deltaY < 0 ? ZOOM_STEP : 1 / ZOOM_STEP;
}
