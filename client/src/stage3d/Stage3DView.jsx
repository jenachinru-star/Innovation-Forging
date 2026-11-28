import { useMemo, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { actorsFor } from '../stage/actors.js';
import { deriveStage3d } from './deriveStage3d.js';
import Stage3DScene from './Stage3DScene.jsx';

const PRESET_BUTTONS = [
  { id: 'top', label: '俯视' },
  { id: 'audience', label: '观众席' },
  { id: 'side', label: '侧台' },
  { id: 'free', label: '自由' },
];

// 3D 只读预览顶层：派生数据 + 相机预设 UI + R3F Canvas。
export default function Stage3DView({ characters, plan, sceneNumber }) {
  const [cameraPreset, setCameraPreset] = useState('audience');

  const model = useMemo(() => {
    const actors = actorsFor(characters, plan?.cast);
    const placements = plan?.staging?.placements;
    const scenePaths = (plan?.staging?.paths || []).filter(
      (p) => Number(p?.sceneNumber) === Number(sceneNumber)
    );
    const sceneObjects = (plan?.staging?.objects || []).filter(
      (o) => Number(o?.sceneNumber) === Number(sceneNumber)
    );
    return deriveStage3d({
      actors,
      placements,
      scenePaths,
      sceneObjects,
      sceneNumber,
    });
  }, [characters, plan, sceneNumber]);

  return (
    <div className="stage3d-view" data-testid="stage3d-view">
      <div className="stage3d-toolbar">
        {PRESET_BUTTONS.map((b) => (
          <button
            key={b.id}
            type="button"
            className={cameraPreset === b.id ? 'stage3d-cam is-active' : 'stage3d-cam'}
            onClick={() => setCameraPreset(b.id)}
          >
            {b.label}
          </button>
        ))}
      </div>
      <Canvas
        shadows
        camera={{ position: [0, 2.6, -9.5], fov: 50, near: 0.1, far: 100 }}
        onCreated={({ gl }) => gl.setClearColor('#0d0a08')}
      >
        <Stage3DScene
          model={model}
          cameraPreset={cameraPreset}
          onUserInteract={() => setCameraPreset('free')}
        />
      </Canvas>
    </div>
  );
}
