import { useEffect, useRef, useState } from 'react';
import { Stage, Layer, Rect, Line, Text, Group } from 'react-konva';
import { VIEW_W, VIEW_H, clamp } from './geometry.js';
import { normalizeMarquee } from './selection.js';
import { themeFor } from './palette.js';
import GridLayer from './GridLayer.jsx';
import PathLayer from './PathLayer.jsx';
import PropNode from './PropNode.jsx';
import ActorNode from './ActorNode.jsx';
import GuideLayer from './GuideLayer.jsx';
import { zoomAtPointer, wheelFactor, ZOOM_STEP } from './viewTransform.js';

const bound = (pos) => ({
  x: clamp(pos.x, 0, VIEW_W),
  y: clamp(pos.y, 0, VIEW_H),
});

const touchDistance = (touches) =>
  Math.hypot(touches[0].clientX - touches[1].clientX, touches[0].clientY - touches[1].clientY);

const EDITABLE_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT']);

// 节点式 2D 画布：逻辑坐标固定 800x480，按容器宽度等比适配；用户可再缩放/平移（视图态不入库）。
export default function StageCanvas({
  actors,
  objects,
  paths,
  draftPoints,
  settings,
  isWire,
  focusPath,
  stageEditable,
  stageRef,
  locked,
  guides,
  makeActorDragBound,
  selectedActorIds,
  outOfBoundsActorIds,
  onMarqueeEnd,
  onActorSelect,
  onFrameDragEnd,
  onDoorDragEnd,
  onActorDragStart,
  onActorDragMove,
  onActorDragEnd,
  onObjectDragStart,
  onObjectDragMove,
  onObjectDragEnd,
  onObjectClick,
}) {
  const theme = themeFor(isWire);
  const wrapRef = useRef(null);
  const [scale, setScale] = useState(1);
  const [view, setView] = useState({ zoom: 1, x: 0, y: 0 });
  const [spacePanning, setSpacePanning] = useState(false);
  const pinchRef = useRef(null);
  const marqueeStartRef = useRef(null);
  const [marquee, setMarquee] = useState(null);
  const { frame, doors, grid, apron, bounds } = settings;
  const fixedDraggable = stageEditable && !locked;

  // 容器宽度 → 适配缩放
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const update = () => setScale((el.clientWidth || VIEW_W) / VIEW_W);
    update();
    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(update);
      observer.observe(el);
      return () => observer.disconnect();
    }
    return undefined;
  }, []);

  // 空格按住平移（输入框内不拦截空格）
  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.code === 'Space' && !EDITABLE_TAGS.has(event.target?.tagName)) {
        event.preventDefault();
        setSpacePanning(true);
      }
    };
    const onKeyUp = (event) => {
      if (event.code === 'Space') setSpacePanning(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  const totalScale = scale * view.zoom;

  function containerRect() {
    return stageRef.current?.container().getBoundingClientRect();
  }

  function applyZoom(pointerX, pointerY, nextTotal) {
    const result = zoomAtPointer({
      pointerX,
      pointerY,
      stageX: view.x,
      stageY: view.y,
      oldScale: totalScale,
      newScale: nextTotal,
    });
    setView({ zoom: result.scale / scale, x: result.x, y: result.y });
  }

  function handleWheel(event) {
    event.evt.preventDefault();
    const rect = containerRect();
    const pointerX = event.evt.clientX - (rect?.left ?? 0);
    const pointerY = event.evt.clientY - (rect?.top ?? 0);
    applyZoom(pointerX, pointerY, totalScale * wheelFactor(event.evt.deltaY));
  }

  // 统一在 Stage 层处理鼠标按下：中键平移；左键点空白（Stage 本身或背景层）启动框选。
  // 不依赖背景 Rect 的事件命中——jsdom 下 Konva 像素命中会回退为 Stage，真实浏览器则命中背景 Rect。
  function handleStageMouseDown(event) {
    const native = event.evt;
    if (native.button === 1) {
      native.preventDefault();
      stageRef.current?.startDrag();
      return;
    }
    const target = event.target;
    const isBlank = target === stageRef.current || target.id() === 'stage-background';
    if (native.button !== 0 || !isBlank || spacePanning) return;

    const start = stageRef.current.getRelativePointerPosition();
    marqueeStartRef.current = { x: start.x, y: start.y };
    setMarquee({ x1: start.x, y1: start.y, x2: start.x, y2: start.y });

    const onMove = () => {
      const point = stageRef.current.getRelativePointerPosition();
      setMarquee((prev) => prev && { ...prev, x2: point.x, y2: point.y });
    };
    const onUp = (nativeEvent) => {
      const point = stageRef.current.getRelativePointerPosition();
      const start = marqueeStartRef.current;
      const finalMarquee = { x1: start.x, y1: start.y, x2: point.x, y2: point.y };
      marqueeStartRef.current = null;
      setMarquee(null);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      onMarqueeEnd?.(finalMarquee, nativeEvent.shiftKey);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  }

  function handleStageDragMove(event) {
    setView((prev) => ({ ...prev, x: event.target.x(), y: event.target.y() }));
  }

  function handleTouchStart(event) {
    const touches = event.evt.touches;
    if (touches.length === 2) {
      pinchRef.current = { dist: touchDistance(touches), scale: totalScale };
    }
  }

  function handleTouchMove(event) {
    const touches = event.evt.touches;
    if (touches.length !== 2 || !pinchRef.current) return;
    event.evt.preventDefault();
    const rect = containerRect();
    const midX = (touches[0].clientX + touches[1].clientX) / 2 - (rect?.left ?? 0);
    const midY = (touches[0].clientY + touches[1].clientY) / 2 - (rect?.top ?? 0);
    const nextTotal = pinchRef.current.scale * (touchDistance(touches) / pinchRef.current.dist);
    const result = zoomAtPointer({
      pointerX: midX,
      pointerY: midY,
      stageX: view.x,
      stageY: view.y,
      oldScale: totalScale,
      newScale: nextTotal,
    });
    setView({ zoom: result.scale / scale, x: result.x, y: result.y });
  }

  function handleTouchEnd() {
    pinchRef.current = null;
  }

  function zoomByButton(factor) {
    const rect = containerRect();
    const centerX = (rect?.width ?? VIEW_W) / 2;
    const centerY = (rect?.height ?? VIEW_H) / 2;
    applyZoom(centerX, centerY, totalScale * factor);
  }

  function resetView() {
    setView({ zoom: 1, x: 0, y: 0 });
  }

  return (
    <div
      ref={wrapRef}
      data-testid="konva-stage-wrap"
      className="w-full touch-none select-none"
      style={{ height: VIEW_H * scale, position: 'relative', overflow: 'hidden' }}
    >
      <Stage
        ref={stageRef}
        width={VIEW_W}
        height={VIEW_H}
        scaleX={totalScale}
        scaleY={totalScale}
        x={view.x}
        y={view.y}
        draggable={spacePanning}
        dragButton={0}
        onMouseDown={handleStageMouseDown}
        onDragMove={handleStageDragMove}
        onWheel={handleWheel}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        <Layer>
          <Rect
            id="stage-background"
            x={0}
            y={0}
            width={VIEW_W}
            height={VIEW_H}
            fill={theme.bg}
          />

          <Text
            x={300}
            y={8}
            width={200}
            align="center"
            fontSize={15}
            fill={theme.mutedText}
            text="观众方向"
          />

          {grid.showGrid && <GridLayer spacing={grid.spacing} theme={theme} />}

          {frame && (
            <Group
              id="stage-frame-group"
              x={frame.x}
              y={frame.y}
              draggable={fixedDraggable && !spacePanning}
              dragBoundFunc={bound}
              onDragEnd={(event) => onFrameDragEnd?.(event)}
            >
              <Rect
                x={0}
                y={0}
                width={frame.width}
                height={frame.height}
                cornerRadius={10}
                fill={theme.frameFill}
                stroke={fixedDraggable ? theme.cue : theme.frameStroke}
                dash={fixedDraggable ? [6, 6] : undefined}
                strokeWidth={2}
              />
            </Group>
          )}

          {apron && (
            <Line
              id="stage-apron"
              points={apron.points.flatMap((p) => [p.x, p.y])}
              closed
              fill={theme.frameFill}
              stroke={fixedDraggable ? theme.cue : theme.frameStroke}
              strokeWidth={2}
              listening={false}
            />
          )}

          {bounds && (
            <Rect
              id="stage-bounds"
              x={bounds.x}
              y={bounds.y}
              width={bounds.width}
              height={bounds.height}
              fill="transparent"
              stroke={theme.frameStroke}
              strokeWidth={1.5}
              dash={[3, 5]}
              opacity={0.55}
              listening={false}
            />
          )}

          <PathLayer paths={paths} draftPoints={draftPoints} theme={theme} focusPath={focusPath} />

          {objects.map((object) => (
            <PropNode
              key={object.id}
              object={object}
              theme={theme}
              locked={locked || spacePanning}
              onDragStart={onObjectDragStart}
              onDragMove={onObjectDragMove}
              onDragEnd={onObjectDragEnd}
              onClick={onObjectClick}
            />
          ))}

          <Group
            id="stage-door-up"
            x={doors.up.x}
            y={doors.up.y}
            draggable={fixedDraggable && !spacePanning}
            dragBoundFunc={bound}
            onDragEnd={(event) => onDoorDragEnd?.('up', event)}
          >
            <Rect
              x={0}
              y={0}
              width={doors.up.width}
              height={doors.up.height}
              cornerRadius={4}
              fill={theme.doorFill}
              stroke={fixedDraggable ? theme.cue : theme.doorStroke}
              strokeWidth={2}
            />
            <Text
              x={0}
              y={40}
              width={doors.up.width}
              align="center"
              fontSize={12}
              fill={theme.inkText}
              text="上场口"
            />
          </Group>

          <Group
            id="stage-door-down"
            x={doors.down.x}
            y={doors.down.y}
            draggable={fixedDraggable && !spacePanning}
            dragBoundFunc={bound}
            onDragEnd={(event) => onDoorDragEnd?.('down', event)}
          >
            <Rect
              x={0}
              y={0}
              width={doors.down.width}
              height={doors.down.height}
              cornerRadius={4}
              fill={theme.doorFill}
              stroke={fixedDraggable ? theme.cue : theme.doorStroke}
              strokeWidth={2}
            />
            <Text
              x={0}
              y={40}
              width={doors.down.width}
              align="center"
              fontSize={12}
              fill={theme.inkText}
              text="下场口"
            />
          </Group>

          {actors.map((actor) => (
            <ActorNode
              key={actor.id}
              actor={actor}
              theme={theme}
              isWire={isWire}
              locked={locked || spacePanning}
              selected={selectedActorIds?.includes(actor.id)}
              outOfBounds={outOfBoundsActorIds?.includes(actor.id)}
              dragBoundFunc={makeActorDragBound?.()}
              onSelect={(shiftKey) => onActorSelect?.(actor.id, shiftKey)}
              onDragStart={onActorDragStart}
              onDragMove={onActorDragMove}
              onDragEnd={onActorDragEnd}
            />
          ))}
        </Layer>
        {marquee && (() => {
          const rect = normalizeMarquee(marquee);
          return (
            <Layer listening={false}>
              <Rect
                x={rect.x}
                y={rect.y}
                width={rect.width}
                height={rect.height}
                fill="rgba(56, 189, 248, 0.12)"
                stroke="#38bdf8"
                strokeWidth={1}
                dash={[4, 4]}
              />
            </Layer>
          );
        })()}
        <GuideLayer guides={guides} />
      </Stage>

      <div
        data-testid="zoom-controls"
        className="stage-zoom-controls"
        style={{
          position: 'absolute',
          right: 12,
          bottom: 12,
          display: 'flex',
          alignItems: 'center',
          gap: 4,
          padding: '4px 8px',
          borderRadius: 8,
          background: 'rgba(15, 18, 28, 0.82)',
          border: '1px solid rgba(148, 163, 184, 0.25)',
          fontSize: 12,
          color: '#cbd5e1',
        }}
      >
        <button type="button" aria-label="缩小" onClick={() => zoomByButton(1 / ZOOM_STEP)} style={ctrlBtn}>
          −
        </button>
        <span data-testid="zoom-level" style={{ minWidth: 42, textAlign: 'center' }}>
          {Math.round(view.zoom * 100)}%
        </span>
        <button type="button" aria-label="放大" onClick={() => zoomByButton(ZOOM_STEP)} style={ctrlBtn}>
          +
        </button>
        <button type="button" data-testid="zoom-reset" onClick={resetView} style={{ ...ctrlBtn, marginLeft: 4 }}>
          复位
        </button>
      </div>
    </div>
  );
}

const ctrlBtn = {
  border: 'none',
  background: 'transparent',
  color: '#cbd5e1',
  cursor: 'pointer',
  padding: '2px 6px',
  borderRadius: 4,
  fontSize: 13,
};
