// 人物关系推断：从场次出场名单推导"同场共演"潜在关系，作为待核实线索。

export function pairKey(a, b) {
  return [a, b].sort().join('→');
}

/**
 * 统计每对人物共同出现在同一场次的次数与场次号。
 * 纯函数，返回的关系标记 inferred=true、needsReview=true，不与已确认关系混同。
 */
export function inferCoAppearance(scenes) {
  const map = new Map();

  for (const scene of Array.isArray(scenes) ? scenes : []) {
    const names = Array.from(
      new Set(Array.isArray(scene.characters) ? scene.characters.filter(Boolean) : [])
    );

    for (let i = 0; i < names.length; i += 1) {
      for (let j = i + 1; j < names.length; j += 1) {
        const [a, b] = [names[i], names[j]].sort();
        const key = pairKey(a, b);
        const entry = map.get(key) || {
          from: a,
          to: b,
          relation: '同场共演',
          needsReview: true,
          inferred: true,
          sceneNumbers: [],
          count: 0,
        };
        entry.count += 1;
        if (scene.sceneNumber != null) entry.sceneNumbers.push(scene.sceneNumber);
        map.set(key, entry);
      }
    }
  }

  return Array.from(map.values()).map((entry) => ({
    ...entry,
    sceneNumbers: Array.from(new Set(entry.sceneNumbers)),
  }));
}

/**
 * 合并显式关系与推断关系：已存在显式关系的人物对不再重复推断。
 */
export function mergeWithInferred(relationships, scenes) {
  const explicit = Array.isArray(relationships) ? relationships : [];
  const explicitKeys = new Set(
    explicit.map((rel) => pairKey(rel.from, rel.to))
  );
  const inferred = inferCoAppearance(scenes).filter(
    (rel) => !explicitKeys.has(pairKey(rel.from, rel.to))
  );
  return [...explicit, ...inferred];
}
