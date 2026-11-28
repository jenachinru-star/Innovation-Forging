// 浏览器 WebGL 能力检测：不支持时返回 false，供 3D 视图降级到 2D。
export function detectWebGL() {
  if (typeof document === 'undefined' || typeof window === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    if (!window.WebGLRenderingContext) return false;
    const gl =
      canvas.getContext('webgl2') ||
      canvas.getContext('webgl') ||
      canvas.getContext('experimental-webgl');
    return Boolean(gl);
  } catch {
    return false;
  }
}
