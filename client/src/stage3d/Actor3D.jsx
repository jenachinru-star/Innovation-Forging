import { Capsule, Cone, Html } from '@react-three/drei';

// 单个角色：低模胶囊 + 朝向锥体（指向 -z 前方）+ 名字标签。
export default function Actor3D({ actor }) {
  const { position, heading, color, label } = actor;
  return (
    <group
      position={[position.x, position.y, position.z]}
      rotation={[0, heading, 0]}
      data-testid={`stage3d-actor-${label}`}
    >
      <Capsule args={[0.28, 0.7, 8, 16]} position={[0, 0.62, 0]}>
        <meshStandardMaterial color={color} roughness={0.6} metalness={0.1} />
      </Capsule>
      <Cone
        args={[0.13, 0.32, 12]}
        position={[0, 0.18, -0.34]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.25} />
      </Cone>
      <Html position={[0, 1.4, 0]} center className="stage3d-label" pointerEvents="none">
        {label}
      </Html>
    </group>
  );
}
