import { describe, it, expect } from 'vitest';
import {
  STAGE_TEMPLATE_IDS,
  STAGE_TEMPLATES,
  getStageTemplate,
  pointInRect,
  pointInPolygon,
  isInsideStage,
  findOutOfBoundsActors,
} from './templates.js';

describe('舞台模板数据', () => {
  it('提供三种模板且 id 唯一', () => {
    expect(STAGE_TEMPLATES.map((t) => t.id)).toEqual([
      STAGE_TEMPLATE_IDS.PROSCENIUM,
      STAGE_TEMPLATE_IDS.THRUST,
      STAGE_TEMPLATE_IDS.BLACKBOX,
    ]);
  });

  it('未知模板 id 回退为镜框式', () => {
    expect(getStageTemplate('unknown').id).toBe(STAGE_TEMPLATE_IDS.PROSCENIUM);
  });

  it('黑匣子无台口框、有边界且默认开网格', () => {
    const tpl = getStageTemplate(STAGE_TEMPLATE_IDS.BLACKBOX);
    expect(tpl.frame).toBeNull();
    expect(tpl.bounds).toBeTruthy();
    expect(tpl.grid.showGrid).toBe(true);
  });

  it('伸出式有后区框与梯形前缘', () => {
    const tpl = getStageTemplate(STAGE_TEMPLATE_IDS.THRUST);
    expect(tpl.frame).toBeTruthy();
    expect(tpl.apron.points).toHaveLength(4);
  });
});

describe('pointInRect', () => {
  const rect = { x: 10, y: 20, width: 100, height: 80 };
  it('内部点为 true', () => {
    expect(pointInRect(50, 50, rect)).toBe(true);
  });
  it('外部点为 false', () => {
    expect(pointInRect(5, 5, rect)).toBe(false);
  });
  it('空矩形为 false', () => {
    expect(pointInRect(50, 50, null)).toBe(false);
  });
});

describe('pointInPolygon', () => {
  const points = [
    { x: 0, y: 0 },
    { x: 100, y: 0 },
    { x: 100, y: 100 },
    { x: 0, y: 100 },
  ];
  it('多边形内部为 true', () => {
    expect(pointInPolygon(50, 50, points)).toBe(true);
  });
  it('多边形外部为 false', () => {
    expect(pointInPolygon(150, 150, points)).toBe(false);
  });
  it('非法点集为 false', () => {
    expect(pointInPolygon(50, 50, [])).toBe(false);
  });
});

describe('isInsideStage', () => {
  it('镜框式：台口框内为 true，框外为 false', () => {
    const tpl = getStageTemplate(STAGE_TEMPLATE_IDS.PROSCENIUM);
    expect(isInsideStage(400, 300, tpl)).toBe(true);
    expect(isInsideStage(5, 5, tpl)).toBe(false);
  });

  it('伸出式：梯形前缘内（后区框外）也算在舞台内', () => {
    const tpl = getStageTemplate(STAGE_TEMPLATE_IDS.THRUST);
    expect(isInsideStage(400, 350, tpl)).toBe(true); // 落在 apron
    expect(isInsideStage(400, 150, tpl)).toBe(true); // 落在后区 frame
    expect(isInsideStage(30, 30, tpl)).toBe(false);
  });

  it('黑匣子：边界内为 true，边界外为 false', () => {
    const tpl = getStageTemplate(STAGE_TEMPLATE_IDS.BLACKBOX);
    expect(isInsideStage(400, 300, tpl)).toBe(true);
    expect(isInsideStage(5, 5, tpl)).toBe(false);
  });
});

describe('findOutOfBoundsActors', () => {
  it('只返回落在舞台区域外的角色 id', () => {
    const tpl = getStageTemplate(STAGE_TEMPLATE_IDS.PROSCENIUM);
    const actors = [
      { id: 'a', x: 400, y: 300 },
      { id: 'b', x: 5, y: 5 },
    ];
    expect(findOutOfBoundsActors(actors, tpl)).toEqual(['b']);
  });
});
