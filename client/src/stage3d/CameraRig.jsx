import { useEffect, useRef } from 'react';
import { useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';

// 相机预设：俯视编辑位、观众席、侧台；用户手动轨道后切回自由模式。
export const CAMERA_PRESETS = {
  top: { position: [0, 9.5, 0.01], target: [0, 0, 0] },
  audience: { position: [0, 2.6, -9.5], target: [0, 1, 0] },
  side: { position: [9.5, 3.2, 0], target: [0, 1, 0] },
};

export default function CameraRig({ preset, onUserInteract }) {
  const controlsRef = useRef();
  const camera = useThree((state) => state.camera);

  useEffect(() => {
    const cfg = CAMERA_PRESETS[preset];
    if (!cfg) return;
    camera.position.set(...cfg.position);
    controlsRef.current?.target.set(...cfg.target);
    controlsRef.current?.update();
  }, [preset, camera]);

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      onStart={onUserInteract}
      minDistance={3}
      maxDistance={20}
      maxPolarAngle={Math.PI / 2.04}
    />
  );
}
