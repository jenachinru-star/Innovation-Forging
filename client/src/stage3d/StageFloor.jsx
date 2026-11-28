import { Grid } from '@react-three/drei';
import { STAGE_WIDTH_M, STAGE_DEPTH_M } from './worldMapping.js';

// 舞台：暗场地面 + 标尺网格 + 台口（观众方向 -z）亮线 + 左右台门 + 后墙参考线。
export default function StageFloor() {
  const halfW = STAGE_WIDTH_M / 2;
  const halfD = STAGE_DEPTH_M / 2;
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[STAGE_WIDTH_M, STAGE_DEPTH_M]} />
        <meshStandardMaterial color="#17120f" roughness={0.95} metalness={0.05} />
      </mesh>

      <Grid
        position={[0, 0.012, 0]}
        args={[STAGE_WIDTH_M, STAGE_DEPTH_M]}
        cellSize={0.5}
        cellThickness={0.5}
        cellColor="#3a3128"
        sectionSize={1}
        sectionThickness={1}
        sectionColor="#5a4a36"
        fadeDistance={16}
        fadeStrength={1}
        infiniteGrid={false}
      />

      {/* 台口：-z 边缘金色亮线 */}
      <mesh position={[0, 0.02, -halfD]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[STAGE_WIDTH_M, 0.08]} />
        <meshBasicMaterial color="#c9a227" />
      </mesh>

      {/* 后墙参考线：+z 边缘 */}
      <mesh position={[0, 0.02, halfD]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[STAGE_WIDTH_M, 0.04]} />
        <meshBasicMaterial color="#6b5a44" />
      </mesh>

      {/* 左右台门 */}
      {[-halfW, halfW].map((x) => (
        <mesh key={x} position={[x, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.06, STAGE_DEPTH_M]} />
          <meshBasicMaterial color="#7d6a4f" />
        </mesh>
      ))}
    </group>
  );
}
