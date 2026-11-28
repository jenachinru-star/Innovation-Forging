// 道具/景片：盒体几何，尺寸按类型与缩放派生。
export default function Prop3D({ object }) {
  const { position, kind, scale } = object;
  const s = Number.isFinite(scale) ? scale : 1;
  const width = (kind === 'table' ? 1.3 : 0.85) * s;
  const height = 0.75 * s;
  const depth = 0.65 * s;
  return (
    <group position={[position.x, 0, position.z]}>
      <mesh position={[0, height / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[width, height, depth]} />
        <meshStandardMaterial color="#4a3f33" roughness={0.85} metalness={0.05} />
      </mesh>
    </group>
  );
}
