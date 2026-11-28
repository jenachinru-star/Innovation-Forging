// 基于角色 id 生成稳定的 HSL 配色，保证同一角色颜色恒定、不同角色可区分。
export function actorColor(id) {
  const str = String(id || '');
  let hash = 0;
  for (let i = 0; i < str.length; i += 1) {
    hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
  }
  return `hsl(${hash % 360}, 45%, 58%)`;
}
