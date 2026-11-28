// 3D 只读派生：由 plan 中的持久化数据（placements/paths/objects）整理出场景渲染模型。
// 不依赖 React/DOM，输出全部为世界坐标，供 Stage3D 组件直接消费。
import { storedPosition, defaultPosition } from '../stage/geometry.js';
import { viewToWorld, pathToWorldPoints, headingFromSegment } from './worldMapping.js';
import { actorColor } from './actorColor.js';

// actors: actorsFor 结果；scenePaths/sceneObjects 已按场景过滤。
export function deriveStage3d({ actors, placements, scenePaths = [], sceneObjects = [], sceneNumber }) {
  const list = Array.isArray(actors) ? actors : [];

  const actorModels = list.map((actor, index) => {
    const path = scenePaths.find((p) => p?.characterId === actor.characterId);
    const pixel =
      storedPosition(placements, sceneNumber, actor.characterId) ||
      defaultPosition(index, list.length);
    const position = viewToWorld(pixel.x, pixel.y);
    const heading = path ? headingFromSegment(path.points, 0) : 0;
    return {
      id: actor.characterId,
      label: actor.label,
      position,
      heading,
      color: actorColor(actor.characterId),
    };
  });

  const pathModels = scenePaths
    .filter((p) => p && Array.isArray(p.points) && p.points.length > 1)
    .map((p) => ({
      id: p.id || `path-${p.characterId}`,
      characterId: p.characterId,
      points: pathToWorldPoints(p.points),
    }));

  const objectModels = sceneObjects
    .filter((o) => o && Number.isFinite(o.x) && Number.isFinite(o.y))
    .map((o) => ({
      id: o.id,
      label: o.label || o.kind || '道具',
      kind: o.kind,
      position: viewToWorld(o.x, o.y),
      scale: Number.isFinite(o.scale) ? o.scale : 1,
    }));

  return { actors: actorModels, paths: pathModels, objects: objectModels };
}
