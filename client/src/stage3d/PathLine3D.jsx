import { Line } from '@react-three/drei';

// 走位路径：蓝色虚线，贴地绘制。
export default function PathLine3D({ path }) {
  const points = path.points.map((p) => [p.x, 0.05, p.z]);
  return (
    <Line
      points={points}
      color="#38bdf8"
      lineWidth={2}
      dashed
      dashSize={0.22}
      gapSize={0.14}
    />
  );
}
