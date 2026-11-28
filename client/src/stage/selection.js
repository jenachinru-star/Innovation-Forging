// 框选/多选纯函数：矩形归一化、圆形节点命中、选择集合切换，不依赖 DOM。
import { clamp } from './geometry.js';

// 把两点描述的选框归一化为 {x,y,width,height}（兼容反向拖拽）
export function normalizeMarquee(raw) {
  const x = Math.min(raw.x1, raw.x2);
  const y = Math.min(raw.y1, raw.y2);
  return {
    x,
    y,
    width: Math.abs(raw.x2 - raw.x1),
    height: Math.abs(raw.y2 - raw.y1),
  };
}

// 圆形节点与矩形是否相交：取矩形上离圆心最近的点，距离 ≤ 半径即命中
export function circleHitsRect(node, rect) {
  const radius = Number.isFinite(node.radius) ? node.radius : 26;
  const closestX = clamp(node.x, rect.x, rect.x + rect.width);
  const closestY = clamp(node.y, rect.y, rect.y + rect.height);
  const dx = node.x - closestX;
  const dy = node.y - closestY;
  return dx * dx + dy * dy <= radius * radius;
}

// 框选命中的节点 id 列表
export function hitTest(rawMarquee, nodes) {
  if (!rawMarquee) return [];
  const rect = normalizeMarquee(rawMarquee);
  return nodes
    .filter((node) => node && Number.isFinite(node.x) && Number.isFinite(node.y))
    .filter((node) => circleHitsRect(node, rect))
    .map((node) => node.id);
}

// 点选切换：已选则移除，未选则追加
export function toggleInSelection(current, id) {
  return current.includes(id) ? current.filter((x) => x !== id) : [...current, id];
}
