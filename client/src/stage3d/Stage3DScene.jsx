import StageFloor from './StageFloor.jsx';
import Actor3D from './Actor3D.jsx';
import PathLine3D from './PathLine3D.jsx';
import Prop3D from './Prop3D.jsx';
import CameraRig from './CameraRig.jsx';

// Canvas 内场景：暗场灯光 + 舞台 + 路径/道具/角色（全部只读）。
export default function Stage3DScene({ model, cameraPreset, onUserInteract }) {
  return (
    <>
      <ambientLight intensity={0.5} />
      <directionalLight
        position={[5, 9, -4]}
        intensity={1.15}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />
      <directionalLight position={[-6, 4, 5]} intensity={0.28} />

      <StageFloor />

      {model.paths.map((p) => (
        <PathLine3D key={p.id} path={p} />
      ))}
      {model.objects.map((o) => (
        <Prop3D key={o.id} object={o} />
      ))}
      {model.actors.map((a) => (
        <Actor3D key={a.id} actor={a} />
      ))}

      <CameraRig preset={cameraPreset} onUserInteract={onUserInteract} />
    </>
  );
}
