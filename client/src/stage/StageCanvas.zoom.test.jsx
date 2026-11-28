import { describe, it, expect } from 'vitest';
import { useRef } from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import Konva from 'konva';
import StageCanvas from './StageCanvas.jsx';
import { mergeStageSettings } from './stageSettings.js';

const settings = mergeStageSettings(null);

function Harness(props) {
  const stageRef = useRef(null);
  return (
    <StageCanvas
      actors={[{ id: 'a1', label: '老陈', x: 100, y: 100 }]}
      objects={[]}
      paths={[]}
      draftPoints={[]}
      settings={settings}
      isWire={false}
      focusPath={false}
      stageEditable={false}
      stageRef={stageRef}
      locked={false}
      guides={[]}
      makeActorDragBound={() => undefined}
      {...props}
    />
  );
}

describe('StageCanvas 缩放平移交互', () => {
  it('初始缩放为 100%', () => {
    render(<Harness />);
    expect(screen.getByTestId('zoom-level').textContent).toBe('100%');
  });

  it('点击放大按钮后百分比上升（115%）', () => {
    render(<Harness />);
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: '放大' }));
    });
    expect(screen.getByTestId('zoom-level').textContent).toBe('115%');
  });

  it('连续缩小不会低于下限 50%，复位后回到 100%', () => {
    render(<Harness />);
    const shrink = screen.getByRole('button', { name: '缩小' });
    for (let i = 0; i < 20; i++) {
      act(() => fireEvent.click(shrink));
    }
    expect(screen.getByTestId('zoom-level').textContent).toBe('50%');

    act(() => {
      fireEvent.click(screen.getByTestId('zoom-reset'));
    });
    expect(screen.getByTestId('zoom-level').textContent).toBe('100%');
  });

  it('连续放大不会超过上限 300%', () => {
    render(<Harness />);
    const enlarge = screen.getByRole('button', { name: '放大' });
    for (let i = 0; i < 20; i++) {
      act(() => fireEvent.click(enlarge));
    }
    expect(screen.getByTestId('zoom-level').textContent).toBe('300%');
  });

  it('滚轮向上（deltaY<0）触发放大', () => {
    render(<Harness />);
    const stage = Konva.stages[Konva.stages.length - 1];
    act(() => {
      fireEvent.wheel(stage.content, { deltaY: -100 });
    });
    expect(screen.getByTestId('zoom-level').textContent).toBe('115%');
  });
});
