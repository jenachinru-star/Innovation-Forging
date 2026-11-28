// 3D 世界坐标映射纯函数：把 2D 逻辑视图（800×480 像素）映射到以舞台中心为原点的世界坐标。
// 世界约定：地面为 x/z 平面，y 向上，台口（观众方向）朝 -z。
import { VIEW_W, VIEW_H, clamp } from '../stage/geometry.js';

export const STAGE_WIDTH_M = 10; // 固定物理尺寸（米）
export const STAGE_DEPTH_M = 6;

// 像素坐标 -> 世界坐标 {x,y,z}，角色脚底贴地 y=0。
export function viewToWorld(x, y) {
  const px = Number.isFinite(x) ? clamp(x, 0, VIEW_W) : VIEW_W / 2;
  const py = Number.isFinite(y) ? clamp(y, 0, VIEW_H) : VIEW_H / 2;
  return {
    x: (px / VIEW_W - 0.5) * STAGE_WIDTH_M,
    y: 0,
    z: (py / VIEW_H - 0.5) * STAGE_DEPTH_M,
  };
}

// 路径点（像素）序列 -> 世界坐标点数组。
export function pathToWorldPoints(points) {
  if (!Array.isArray(points)) return [];
  return points
    .filter((p) => p && Number.isFinite(p.x) && Number.isFinite(p.y))
    .map((p) => viewToWorld(p.x, p.y));
}

// 由相邻路径点推导朝向（绕 y 轴弧度）；无有效位移时返回 0（面向观众 -z）。
export function headingFromSegment(points, index) {
  if (!Array.isArray(points) || points.length < 2) return 0;
  const i = clamp(index, 0, points.length - 1);
  const next = points[i + 1] || points[i - 1];
  const cur = points[i];
  if (!next || !cur) return 0;
  const dx = next.x - cur.x;
  const dz = next.y - cur.y; // 2D 的 y 对应世界 z
  if (dx === 0 && dz === 0) return 0;
  return Math.atan2(dx, dz);
}
