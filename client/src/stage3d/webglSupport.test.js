import { describe, it, expect, vi, afterEach } from 'vitest';
import { detectWebGL } from './webglSupport.js';

describe('detectWebGL', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('jsdom 无 WebGL 上下文时返回 false', () => {
    expect(detectWebGL()).toBe(false);
  });

  it('getContext 返回对象时判定为支持', () => {
    const getContext = vi.fn(() => ({}));
    vi.stubGlobal('WebGLRenderingContext', function () {});
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(getContext);
    expect(detectWebGL()).toBe(true);
  });

  it('getContext 抛错时安全返回 false', () => {
    vi.stubGlobal('WebGLRenderingContext', function () {});
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => {
      throw new Error('boom');
    });
    expect(detectWebGL()).toBe(false);
  });
});
