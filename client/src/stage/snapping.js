// 磁吸/对齐纯函数：不依赖 React、不碰 DOM，输入节点位置与目标几何，输出吸附位置与辅助线。
import { VIEW_W, VIEW_H, clamp } from './geometry.js';

export const SNAP_THRESHOLD = 8;
export const ACTOR_RADIUS = 26;

function pushActorCandidates(xCandidates, yCandidates, target) {
  const r = Number.isFinite(target.radius) ? target.radius : ACTOR_RADIUS;
  const { x, y } = target;

  // 垂直辅助线（x 对齐）：左缘 / 中心 / 右缘
  xCandidates.push({ value: x - r, guide: { x: x - r, y1: y - r, y2: y + r } });
  xCandidates.push({ value: x, guide: { x, y1: y - r, y2: y + r } });
  xCandidates.push({ value: x + r, guide: { x: x + r, y1: y - r, y2: y + r } });

  // 水平辅助线（y 对齐）：上缘 / 中心 / 下缘
  yCandidates.push({ value: y - r, guide: { y: y - r, x1: x - r, x2: x + r } });
  yCandidates.push({ value: y, guide: { y, x1: x - r, x2: x + r } });
  yCandidates.push({ value: y + r, guide: { y: y + r, x1: x - r, x2: x + r } });
}

function nearest(pos, candidates) {
  let best = null;
  for (const candidate of candidates) {
    const distance = Math.abs(candidate.value - pos);
    if (distance <= SNAP_THRESHOLD && (!best || distance < best.distance)) {
      best = { value: candidate.value, distance, guide: candidate.guide, silent: candidate.silent };
    }
  }
  return best;
}

/**
 * 计算单个节点的吸附结果。
 * @param {{x:number,y:number}} pos 节点当前位置（逻辑坐标）
 * @param {object} options
 * @param {Array<{id?:string,x:number,y:number,radius?:number}>} options.targets 其他角色
 * @param {{x:number,y:number,width:number,height:number}|null} options.frame 舞台框
 * @param {number} options.gridSpacing 网格间距
 * @param {boolean} options.gridEnabled 是否启用网格磁吸
 * @returns {{x:number,y:number,guides:Array}}
 */
export function computeSnap(pos, options = {}) {
  const { targets = [], frame = null, gridSpacing = 40, gridEnabled = true } = options;
  const xCandidates = [];
  const yCandidates = [];

  for (const target of targets) {
    if (!target || !Number.isFinite(target.x) || !Number.isFinite(target.y)) continue;
    pushActorCandidates(xCandidates, yCandidates, target);
  }

  if (frame && Number.isFinite(frame.x) && Number.isFinite(frame.width)) {
    const centerX = frame.x + frame.width / 2;
    const centerY = frame.y + frame.height / 2;
    xCandidates.push({
      value: centerX,
      guide: { x: centerX, y1: frame.y, y2: frame.y + frame.height },
    });
    yCandidates.push({
      value: centerY,
      guide: { y: centerY, x1: frame.x, x2: frame.x + frame.width },
    });
  }

  // 网格磁吸：静默吸附，不绘制辅助线
  if (gridEnabled && gridSpacing > 0) {
    xCandidates.push({ value: Math.round(pos.x / gridSpacing) * gridSpacing, silent: true });
    yCandidates.push({ value: Math.round(pos.y / gridSpacing) * gridSpacing, silent: true });
  }

  const bestX = nearest(pos.x, xCandidates);
  const bestY = nearest(pos.y, yCandidates);

  const guides = [];
  if (bestX?.guide) guides.push({ orientation: 'vertical', ...bestX.guide });
  if (bestY?.guide) guides.push({ orientation: 'horizontal', ...bestY.guide });

  return {
    x: clamp(bestX ? bestX.value : pos.x, 0, VIEW_W),
    y: clamp(bestY ? bestY.value : pos.y, 0, VIEW_H),
    guides,
  };
}
