// 舞台设置（plan.staging.stage）：模板 / 舞台框 / 伸出前缘 / 空间边界 / 上下场口 / 网格。
// 默认值与迁移前硬编码严格一致，旧数据 stage=null 或缺字段自动兜底。

import { STAGE_TEMPLATE_IDS, STAGE_TEMPLATES } from './templates.js';

export const DEFAULT_STAGE_SETTINGS = {
  template: STAGE_TEMPLATE_IDS.PROSCENIUM,
  frame: { x: 60, y: 44, width: 680, height: 400 },
  apron: null,
  bounds: null,
  doors: {
    up: { x: 18, y: 200, width: 34, height: 88 },
    down: { x: 748, y: 200, width: 34, height: 88 },
  },
  grid: { showGrid: false, spacing: 40 },
};

const TEMPLATE_IDS = new Set(STAGE_TEMPLATES.map((tpl) => tpl.id));

function finiteOr(value, fallback) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

// 规整一个矩形（x/y/width/height），缺项回退默认。
export function normalizeRect(raw, fallback) {
  const r = raw && typeof raw === 'object' ? raw : {};
  return {
    x: finiteOr(r.x, fallback.x),
    y: finiteOr(r.y, fallback.y),
    width: finiteOr(r.width, fallback.width),
    height: finiteOr(r.height, fallback.height),
  };
}

// 规整伸出式梯形前缘：至少 3 个有限坐标点才保留，否则视为无。
function normalizeApron(raw) {
  const sourcePoints = raw && typeof raw === 'object' ? raw.points : null;
  const points = Array.isArray(sourcePoints)
    ? sourcePoints
        .filter((p) => p && Number.isFinite(Number(p.x)) && Number.isFinite(Number(p.y)))
        .map((p) => ({ x: Number(p.x), y: Number(p.y) }))
    : [];
  return points.length >= 3 ? { points } : null;
}

export function defaultStageSettings() {
  return mergeStageSettings(DEFAULT_STAGE_SETTINGS);
}

export function mergeStageSettings(raw) {
  const source = raw && typeof raw === 'object' ? raw : {};
  const doorSource = source.doors && typeof source.doors === 'object' ? source.doors : {};
  const gridSource = source.grid && typeof source.grid === 'object' ? source.grid : {};

  const template = TEMPLATE_IDS.has(source.template)
    ? source.template
    : DEFAULT_STAGE_SETTINGS.template;

  // 显式 null（黑匣子无框）保留 null；其余情况缺失/异常回退默认矩形。
  const frame =
    source.frame === null
      ? null
      : normalizeRect(source.frame, DEFAULT_STAGE_SETTINGS.frame);

  const apron = normalizeApron(source.apron);
  const bounds =
    source.bounds && typeof source.bounds === 'object'
      ? normalizeRect(source.bounds, DEFAULT_STAGE_SETTINGS.bounds || { x: 0, y: 0, width: 0, height: 0 })
      : null;

  const spacing = finiteOr(gridSource.spacing, DEFAULT_STAGE_SETTINGS.grid.spacing);

  return {
    template,
    frame,
    apron,
    bounds,
    doors: {
      up: normalizeRect(doorSource.up, DEFAULT_STAGE_SETTINGS.doors.up),
      down: normalizeRect(doorSource.down, DEFAULT_STAGE_SETTINGS.doors.down),
    },
    grid: {
      showGrid: gridSource.showGrid === true,
      spacing: spacing > 0 ? spacing : DEFAULT_STAGE_SETTINGS.grid.spacing,
    },
  };
}
