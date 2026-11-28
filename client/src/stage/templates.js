// 舞台模板：数据驱动台口框 / 伸出前缘 / 空间边界 / 上下场口 / 网格。
// 全部工作在逻辑坐标（800x480，观众在下方），纯数据 + 纯几何函数，不依赖 React/DOM。

export const STAGE_TEMPLATE_IDS = {
  PROSCENIUM: 'proscenium',
  THRUST: 'thrust',
  BLACKBOX: 'blackbox',
};

// 镜框式：单向观众，台口框在后、上下场口在两侧（取值与历史默认严格一致）。
const PROSCENIUM_TEMPLATE = {
  id: STAGE_TEMPLATE_IDS.PROSCENIUM,
  label: '镜框式',
  frame: { x: 60, y: 44, width: 680, height: 400 },
  apron: null,
  bounds: null,
  doors: {
    up: { x: 18, y: 200, width: 34, height: 88 },
    down: { x: 748, y: 200, width: 34, height: 88 },
  },
  grid: { showGrid: false, spacing: 40 },
};

// 伸出式：后区为较窄台口，梯形前缘从后区伸出并向观众方向变宽（三面观众）。
const THRUST_TEMPLATE = {
  id: STAGE_TEMPLATE_IDS.THRUST,
  label: '伸出式',
  frame: { x: 200, y: 40, width: 400, height: 230 },
  apron: {
    points: [
      { x: 230, y: 270 },
      { x: 570, y: 270 },
      { x: 660, y: 425 },
      { x: 140, y: 425 },
    ],
  },
  bounds: null,
  doors: {
    up: { x: 150, y: 110, width: 34, height: 88 },
    down: { x: 616, y: 110, width: 34, height: 88 },
  },
  grid: { showGrid: false, spacing: 40 },
};

// 黑匣子：无实体台口，仅淡色空间边界，默认开启网格，门位灵活。
const BLACKBOX_TEMPLATE = {
  id: STAGE_TEMPLATE_IDS.BLACKBOX,
  label: '黑匣子',
  frame: null,
  apron: null,
  bounds: { x: 60, y: 40, width: 680, height: 400 },
  doors: {
    up: { x: 18, y: 200, width: 34, height: 88 },
    down: { x: 748, y: 200, width: 34, height: 88 },
  },
  grid: { showGrid: true, spacing: 40 },
};

export const STAGE_TEMPLATES = [PROSCENIUM_TEMPLATE, THRUST_TEMPLATE, BLACKBOX_TEMPLATE];

export function getStageTemplate(id) {
  return STAGE_TEMPLATES.find((tpl) => tpl.id === id) || PROSCENIUM_TEMPLATE;
}

// ---------- 几何判定 ----------

export function pointInRect(x, y, rect) {
  if (!rect) return false;
  return (
    x >= rect.x &&
    x <= rect.x + rect.width &&
    y >= rect.y &&
    y <= rect.y + rect.height
  );
}

// 射线法判断点是否在闭合多边形内。
export function pointInPolygon(x, y, points) {
  if (!Array.isArray(points) || points.length < 3) return false;
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const xi = points[i].x;
    const yi = points[i].y;
    const xj = points[j].x;
    const yj = points[j].y;
    const intersects =
      yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
}

// 点是否落在当前模板的有效表演区域（台口框 / 伸出前缘 / 黑匣子边界任一）。
export function isInsideStage(x, y, settings) {
  if (pointInRect(x, y, settings.frame)) return true;
  if (settings.apron && pointInPolygon(x, y, settings.apron.points)) return true;
  if (pointInRect(x, y, settings.bounds)) return true;
  return false;
}

// 返回落在舞台区域外的角色 id 列表（用于切换模板后的越界提示）。
export function findOutOfBoundsActors(actors, settings) {
  const list = Array.isArray(actors) ? actors : [];
  return list.filter((actor) => !isInsideStage(actor.x, actor.y, settings)).map((actor) => actor.id);
}
