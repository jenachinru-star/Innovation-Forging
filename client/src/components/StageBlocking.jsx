import { useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import {
  Grid3x3,
  Box,
  List as ListIcon,
  Pencil,
  Lock,
  Play,
  Pause,
  ChevronLeft,
  ChevronRight,
  Lightbulb,
  Music,
  Package,
  Route,
  Clapperboard,
  Magnet,
} from 'lucide-react';
import { DEPARTMENTS, DEPARTMENT_LABELS } from '@director/shared/rules/briefs.js';
import { CUE_STATUS_OPTIONS, CUE_STATUS } from '@director/shared/constants/status.js';
import { nextId } from '../store/plan.js';
import { CHARACTER_IMAGE } from '../assets/samples/index.js';
import {
  VIEW_W,
  VIEW_H,
  clamp,
  defaultPosition,
  storedPosition,
  pointAtProgress,
} from '../stage/geometry.js';
import { getScene, hasScene, sceneLines, actorsFor } from '../stage/actors.js';
import StageCanvas from '../stage/StageCanvas.jsx';
import { mergeStageSettings } from '../stage/stageSettings.js';
import { computeSnap } from '../stage/snapping.js';
import { hitTest, toggleInSelection } from '../stage/selection.js';
import { findOutOfBoundsActors, STAGE_TEMPLATES } from '../stage/templates.js';

const DURATION = 330; // 时间轴总时长（秒），对齐设计稿 05:30

// 舞台子 Tab：舞台 / 调度 / 灯光 / 音乐音响 / 道具
const STAGE_TABS = [
  { id: 'stage', label: '舞台', icon: Clapperboard },
  { id: 'block', label: '调度', icon: Route },
  { id: 'light', label: '灯光', icon: Lightbulb },
  { id: 'musicSound', label: '音乐音响', icon: Music },
  { id: 'prop', label: '道具', icon: Package },
];

// 底部舞台调度卡片：动作 / 走位 / 提示
const DISPATCH_TABS = [
  { id: 'action', label: '动作' },
  { id: 'block', label: '走位' },
  { id: 'cue', label: '提示' },
];

function pad2(value) {
  return String(value).padStart(2, '0');
}

// 秒 → hh:mm:ss
function formatTime(sec) {
  const total = clamp(sec, 0, DURATION);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = Math.floor(total % 60);
  return `${pad2(hours)}:${pad2(minutes)}:${pad2(seconds)}`;
}

export default function StageBlocking({
  characters,
  scenes,
  sceneNumber = 1,
  plan,
  dispatch,
}) {
  const konvaStageRef = useRef(null);
  const stage3dRef = useRef(null);
  const dragRef = useRef(null);
  const pathRef = useRef([]);
  const [draggingId, setDraggingId] = useState(null);
  const [positions, setPositions] = useState({});
  const [objectPositions, setObjectPositions] = useState({});
  const [selectedObjectId, setSelectedObjectId] = useState('');
  const [objectKind, setObjectKind] = useState('table');
  const [recordPath, setRecordPath] = useState(false);
  const [pathDraft, setPathDraft] = useState([]);
  const [snapEnabled, setSnapEnabled] = useState(false);
  const [snapGuides, setSnapGuides] = useState([]);
  const snapGuidesRef = useRef([]);
  const [selectedActorIds, setSelectedActorIds] = useState([]);
  const [marquee, setMarquee] = useState(null);
  const multiDragRef = useRef(null);
  const positionsRef = useRef({});
  const [viewMode, setViewMode] = useState('plan');
  const [stageTab, setStageTab] = useState('stage');
  const [dispatchTab, setDispatchTab] = useState('cue');
  const [locked, setLocked] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [department, setDepartment] = useState(DEPARTMENTS[0] || 'lighting');
  const [content, setContent] = useState('');
  const [quote, setQuote] = useState('');
  const [action, setAction] = useState('');

  // —— 时间轴状态（GSAP 驱动）——
  const clockRef = useRef({ t: 0 });
  const tweenRef = useRef(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  const actors = actorsFor(characters, plan?.cast);
  const placements = plan?.staging?.placements;
  const lines = sceneLines(scenes, sceneNumber);
  const noScene = !hasScene(scenes, sceneNumber);
  const currentScene = getScene(scenes, sceneNumber);
  const sceneCues = (Array.isArray(plan?.cues) ? plan.cues : []).filter(
    (cue) => cue && Number(cue.sceneNumber) === Number(sceneNumber)
  );
  const sceneObjects = (Array.isArray(plan?.staging?.objects) ? plan.staging.objects : []).filter(
    (object) => object && Number(object.sceneNumber) === Number(sceneNumber)
  );
  const scenePaths = (Array.isArray(plan?.staging?.paths) ? plan.staging.paths : []).filter(
    (path) => path && Number(path.sceneNumber) === Number(sceneNumber)
  );
  const sceneDirections = Array.isArray(currentScene?.stageDirections)
    ? currentScene.stageDirections
    : [];

  const cuesWithTime = useMemo(
    () =>
      sceneCues.map((cue, i) => ({
        ...cue,
        timecode: Number.isFinite(cue.timecode) ? cue.timecode : (i + 1) * 45,
      })),
    [sceneCues]
  );

  // 子 Tab 联动：灯光/音乐音响过滤右侧 Cue
  const filteredCues = useMemo(() => {
    if (stageTab === 'light') return cuesWithTime.filter((c) => c.department === 'lighting');
    if (stageTab === 'musicSound')
      return cuesWithTime.filter((c) => c.department === 'musicSound');
    return cuesWithTime;
  }, [stageTab, cuesWithTime]);

  // 底部舞台调度卡片数据
  const dispatchItems = useMemo(() => {
    if (dispatchTab === 'action') {
      return sceneDirections.map((d, i) => ({ id: `action-${i}`, desc: d, time: i * 40 }));
    }
    if (dispatchTab === 'block') {
      return scenePaths.map((p, i) => ({
        id: p.id,
        desc: `${p.characterId} 走位（${p.points.length} 个点位）`,
        time: i * 20,
      }));
    }
    return cuesWithTime.map((c) => ({ id: c.id, desc: c.content, time: c.timecode }));
  }, [dispatchTab, sceneDirections, scenePaths, cuesWithTime]);

  // 初始化 GSAP 时间引擎：paused tween 驱动 clock.t
  useEffect(() => {
    const tween = gsap.to(clockRef.current, {
      t: DURATION,
      duration: DURATION,
      ease: 'none',
      paused: true,
      onUpdate: () => setCurrentTime(clockRef.current.t),
      onComplete: () => setIsPlaying(false),
    });
    tweenRef.current = tween;
    return () => tween.kill();
  }, []);

  // Esc 清空角色选择
  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setSelectedActorIds([]);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // 框选结束：命中当前场次角色，Shift 时追加、否则替换
  function handleMarqueeEnd(marqueeRect, shiftKey) {
    const ids = hitTest(marqueeRect, konvaActors.map((a) => ({ id: a.id, x: a.x, y: a.y, radius: 26 })));
    setSelectedActorIds((prev) => (shiftKey ? Array.from(new Set([...prev, ...ids])) : ids));
  }

  // 点选角色：Shift 切换、否则单选
  function handleActorSelect(actorId, shiftKey) {
    setSelectedActorIds((prev) => (shiftKey ? toggleInSelection(prev, actorId) : [actorId]));
  }

  function togglePlay() {
    const tween = tweenRef.current;
    if (!tween) return;
    if (tween.progress() >= 1) seekTo(0);
    if (isPlaying) {
      tween.pause();
      setIsPlaying(false);
    } else {
      tween.play();
      setIsPlaying(true);
    }
  }

  function seekTo(time) {
    const t = clamp(time, 0, DURATION);
    clockRef.current.t = t;
    tweenRef.current?.seek(t);
    setCurrentTime(t);
  }

  function positionFor(actor, index) {
    const local = positions[sceneNumber]?.[actor.characterId];
    if (local) return local;
    return storedPosition(placements, sceneNumber, actor.characterId) || defaultPosition(index, actors.length);
  }

  // 播放/已 seek 时沿路径插值，否则用静态（含拖拽）位置
  function renderPosition(actor, index) {
    const path = scenePaths.find((item) => item.characterId === actor.characterId);
    if (path && (isPlaying || currentTime > 0)) {
      const animated = pointAtProgress(path.points, currentTime / DURATION);
      if (animated) return animated;
    }
    return positionFor(actor, index);
  }

  function objectPositionFor(object) {
    const local = objectPositions[sceneNumber]?.[object.id];
    return local || { x: object.x, y: object.y };
  }

  function handlePointerDown(event, actor, position) {
    if (locked) return;
    event.preventDefault?.();
    dragRef.current = {
      kind: 'actor',
      id: actor.characterId,
      characterId: actor.characterId,
      x: position.x,
      y: position.y,
    };
    if (recordPath) {
      pathRef.current = [{ x: position.x, y: position.y }];
      setPathDraft(pathRef.current);
    }
    setDraggingId(actor.characterId);
  }

  function handleObjectPointerDown(event, object, position) {
    if (locked) return;
    event.preventDefault?.();
    setSelectedObjectId(object.id);
    dragRef.current = {
      kind: 'object',
      id: object.id,
      x: position.x,
      y: position.y,
    };
    setDraggingId(object.id);
  }

  function applyDrag(clientX, clientY, box) {
    const width = box.width || VIEW_W;
    const height = box.height || VIEW_H;
    const x = clamp((clientX - (box.left || 0)) * (VIEW_W / width), 0, VIEW_W);
    const y = clamp((clientY - (box.top || 0)) * (VIEW_H / height), 0, VIEW_H);
    dragRef.current = { ...dragRef.current, x, y };
    if (dragRef.current.kind === 'actor' && recordPath) {
      pathRef.current = [...pathRef.current, { x, y }];
      setPathDraft(pathRef.current);
    }
    if (dragRef.current.kind === 'object') {
      setObjectPositions((prev) => {
        const forScene = prev[sceneNumber] && typeof prev[sceneNumber] === 'object' ? prev[sceneNumber] : {};
        return {
          ...prev,
          [sceneNumber]: { ...forScene, [dragRef.current.id]: { x, y } },
        };
      });
    } else {
      setPositions((prev) => {
        const forScene = prev[sceneNumber] && typeof prev[sceneNumber] === 'object' ? prev[sceneNumber] : {};
        return {
          ...prev,
          [sceneNumber]: { ...forScene, [dragRef.current.characterId]: { x, y } },
        };
      });
    }
  }

  function handlePointerUp() {
    const drag = dragRef.current;
    if (!drag) return;
    dragRef.current = null;
    setDraggingId(null);

    const x = Number.isFinite(drag.x) ? drag.x : 0;
    const y = Number.isFinite(drag.y) ? drag.y : 0;
    if (drag.kind === 'object') {
      dispatch?.({ type: 'updateStageObject', id: drag.id, patch: { x, y } });
    } else {
      dispatch?.({
        type: 'setPlacement',
        placement: { sceneNumber, characterId: drag.characterId, x, y },
      });
      if (recordPath && pathRef.current.length > 1) {
        dispatch?.({
          type: 'addPath',
          path: {
            sceneNumber,
            characterId: drag.characterId,
            points: pathRef.current,
            triggerQuote: '',
          },
        });
      }
    }
    pathRef.current = [];
    setPathDraft([]);
  }

  // 指针拖出画布后松开/被系统取消时，容器上收不到 pointerup。
  // 在 window 上兜底结束拖拽；画布内正常松开会先清空 dragRef，这里不会重复提交。
  const endDragRef = useRef(handlePointerUp);
  endDragRef.current = handlePointerUp;
  useEffect(() => {
    const finish = () => endDragRef.current();
    window.addEventListener('pointerup', finish);
    window.addEventListener('pointercancel', finish);
    return () => {
      window.removeEventListener('pointerup', finish);
      window.removeEventListener('pointercancel', finish);
    };
  }, []);

  function handle3DPointerMove(event) {
    if (!dragRef.current) return;
    const box = stage3dRef.current?.getBoundingClientRect();
    if (!box) return;
    applyDrag(
      Number(event.clientX ?? event.nativeEvent?.clientX ?? 0),
      Number(event.clientY ?? event.nativeEvent?.clientY ?? 0),
      box
    );
  }

  // —— Konva 节点交互：节点直接工作在逻辑坐标，拖拽由 Konva 处理，事件回写 reducer ——
  function nodePosition(event) {
    return {
      x: clamp(event.target.x(), 0, VIEW_W),
      y: clamp(event.target.y(), 0, VIEW_H),
    };
  }

  function handleActorDragStart(event, actor) {
    if (locked) return;
    setDraggingId(actor.id);
    // 多选拖动：记录全部选中节点的起始位置，move 时按同一 delta 平移
    if (selectedActorIds.includes(actor.id) && selectedActorIds.length > 1) {
      const snapshot = {};
      for (const id of selectedActorIds) {
        const node = konvaActors.find((item) => item.id === id);
        if (node) snapshot[id] = { x: node.x, y: node.y };
      }
      multiDragRef.current = snapshot;
    } else {
      multiDragRef.current = null;
    }
    if (recordPath) {
      pathRef.current = [{ x: event.target.x(), y: event.target.y() }];
      setPathDraft(pathRef.current);
    }
  }

  function handleActorDragMove(event, actor) {
    const pos = nodePosition(event);
    setPositions((prev) => {
      const baseScene = prev[sceneNumber] && typeof prev[sceneNumber] === 'object' ? prev[sceneNumber] : {};
      let forScene;
      if (multiDragRef.current) {
        const dx = pos.x - multiDragRef.current[actor.id].x;
        const dy = pos.y - multiDragRef.current[actor.id].y;
        forScene = {};
        for (const id of Object.keys(multiDragRef.current)) {
          const start = multiDragRef.current[id];
          forScene[id] = {
            x: clamp(start.x + dx, 0, VIEW_W),
            y: clamp(start.y + dy, 0, VIEW_H),
          };
        }
      } else {
        forScene = { ...baseScene, [actor.id]: pos };
      }
      const next = { ...prev, [sceneNumber]: forScene };
      positionsRef.current = next;
      return next;
    });
    if (recordPath) {
      pathRef.current = [...pathRef.current, pos];
      setPathDraft(pathRef.current);
    }
    if (snapEnabled) setSnapGuides([...snapGuidesRef.current]);
  }

  function handleActorDragEnd(event, actor) {
    const pos = nodePosition(event);
    setDraggingId(null);
    snapGuidesRef.current = [];
    setSnapGuides([]);
    if (multiDragRef.current) {
      const scenePositions = positionsRef.current[sceneNumber] || {};
      for (const id of Object.keys(multiDragRef.current)) {
        const finalNodePos = scenePositions[id] || (id === actor.id ? pos : multiDragRef.current[id]);
        dispatch?.({
          type: 'setPlacement',
          placement: { sceneNumber, characterId: id, x: finalNodePos.x, y: finalNodePos.y },
        });
      }
      multiDragRef.current = null;
    } else {
      dispatch?.({
        type: 'setPlacement',
        placement: { sceneNumber, characterId: actor.id, x: pos.x, y: pos.y },
      });
    }
    if (recordPath && pathRef.current.length > 1) {
      dispatch?.({
        type: 'addPath',
        path: { sceneNumber, characterId: actor.id, points: pathRef.current, triggerQuote: '' },
      });
    }
    pathRef.current = [];
    setPathDraft([]);
  }

  function handleObjectDragStart(event, object) {
    if (locked) return;
    setSelectedObjectId(object.id);
    setDraggingId(object.id);
  }

  function handleObjectDragMove(event, object) {
    const pos = nodePosition(event);
    setObjectPositions((prev) => {
      const forScene = prev[sceneNumber] && typeof prev[sceneNumber] === 'object' ? prev[sceneNumber] : {};
      return { ...prev, [sceneNumber]: { ...forScene, [object.id]: pos } };
    });
  }

  function handleObjectDragEnd(event, object) {
    const pos = nodePosition(event);
    setDraggingId(null);
    dispatch?.({ type: 'updateStageObject', id: object.id, patch: { x: pos.x, y: pos.y } });
  }

  function handleObjectClick(object) {
    setSelectedObjectId(object.id);
  }

  // 舞台框/上下场口拖拽结束，回写 plan.stage。
  function handleFrameDragEnd(event) {
    dispatch?.({
      type: 'updateStageSettings',
      patch: {
        frame: {
          x: clamp(event.target.x(), 0, VIEW_W),
          y: clamp(event.target.y(), 0, VIEW_H),
        },
      },
    });
  }

  function handleDoorDragEnd(which, event) {
    dispatch?.({
      type: 'updateStageSettings',
      patch: {
        doors: {
          [which]: {
            x: clamp(event.target.x(), 0, VIEW_W),
            y: clamp(event.target.y(), 0, VIEW_H),
          },
        },
      },
    });
  }

  // 切换舞台模板：整体替换台口/前缘/边界/门/网格，走位坐标保留，越界角色给出警示。
  function handleTemplateChange(event) {
    dispatch?.({ type: 'applyStageTemplate', templateId: event.target.value });
  }

  // 导出当前画布为 2 倍像素 PNG。
  function handleExportPng() {
    const stage = konvaStageRef.current;
    if (!stage) return;
    const url = stage.toDataURL({ pixelRatio: 2 });
    const link = document.createElement('a');
    const safeName = String(plan?.name || '舞台').replace(/[\\/:*?"<>|]/g, '_');
    link.href = url;
    link.download = `${safeName}-场景${sceneNumber}.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  function handleAddObject() {
    const labels = { table: '桌', chair: '椅', entrance: '门口', prop: '道具' };
    dispatch?.({
      type: 'addStageObject',
      object: {
        id: nextId('object', plan?.staging?.objects),
        kind: objectKind,
        label: labels[objectKind] || '道具',
        sceneNumber,
        x: VIEW_W / 2,
        y: VIEW_H / 2,
        rotation: 0,
        scale: 1,
      },
    });
  }

  function handleAddCue() {
    const text = content.trim();
    if (!text) return;

    const quoteText = quote.trim();
    const actionText = action.trim();
    const cue = {
      id: nextId('cue', plan?.cues),
      department,
      sceneNumber,
      trigger: quoteText
        ? { type: 'line', quote: quoteText }
        : actionText
          ? { type: 'action', quote: actionText }
          : { type: 'free', quote: '' },
      content: text,
      status: CUE_STATUS.DRAFT,
      note: '',
      anchor: {
        kind: quoteText ? 'line' : actionText ? 'action' : 'scene',
        sceneId: currentScene?.id || '',
        quote: quoteText || actionText,
      },
    };
    dispatch?.({ type: 'addCue', cue });

    setContent('');
    setQuote('');
    setAction('');
    setShowForm(false);
  }

  const isWire = viewMode === 'wire';

  // 节点画布的展示数据：位置/尺寸在此算好，StageCanvas 只负责纯渲染。
  const konvaActors = actors.map((actor, index) => {
    const position = renderPosition(actor, index);
    const baseName = actor.characterId.split('#')[0];
    return {
      id: actor.characterId,
      label: actor.label,
      x: position.x,
      y: position.y,
      imageUrl: CHARACTER_IMAGE[baseName],
      dragging: draggingId === actor.characterId,
    };
  });
  const konvaObjects = sceneObjects.map((object) => {
    const position = objectPositionFor(object);
    const scale = object.scale || 1;
    return {
      id: object.id,
      label: object.label,
      kind: object.kind,
      x: position.x,
      y: position.y,
      width: 54 * scale * (object.kind === 'table' ? 1.5 : 1),
      height: 30 * scale,
      rotation: object.rotation,
      selected: selectedObjectId === object.id,
    };
  });
  const stageSettings = mergeStageSettings(plan?.staging?.stage);

  // 切换模板后落在有效舞台区域外的角色，用于节点警示与顶部提示。
  const outOfBoundsActorIds = useMemo(
    () => findOutOfBoundsActors(konvaActors, stageSettings),
    [konvaActors, stageSettings]
  );

  // 磁吸目标：当前场次其他角色（半径固定 26），拖拽中这些目标不动，快照随渲染刷新即可。
  const snapTargets = konvaActors
    .filter((actor) => actor.id !== draggingId)
    .map((actor) => ({ id: actor.id, x: actor.x, y: actor.y, radius: 26 }));

  // 生产模式拖拽约束：关闭时仅边界 clamp；开启时走磁吸纯函数，辅助线写 ref 供 onDragMove 渲染。
  function makeActorDragBound() {
    if (!snapEnabled) {
      return (pos) => ({ x: clamp(pos.x, 0, VIEW_W), y: clamp(pos.y, 0, VIEW_H) });
    }
    return (pos) => {
      const result = computeSnap(pos, {
        targets: snapTargets,
        frame: stageSettings.frame,
        gridSpacing: stageSettings.grid.spacing,
        gridEnabled: true,
      });
      snapGuidesRef.current = result.guides;
      return { x: result.x, y: result.y };
    };
  }

  const viewButtons = [
    { id: 'plan', label: '2D' },
    { id: '3d', label: '3D' },
    { id: 'wire', label: '白模' },
  ];
  const toolButtons = [
    {
      icon: Grid3x3,
      label: '网格',
      onClick: () => {
        setStageTab('stage');
        dispatch?.({
          type: 'updateStageSettings',
          patch: { grid: { showGrid: !stageSettings.grid.showGrid } },
        });
      },
      active: stageSettings.grid.showGrid,
      disabled: false,
    },
    { icon: Box, label: '对象', onClick: () => setStageTab('prop'), disabled: false },
    { icon: ListIcon, label: '列表', onClick: () => setShowForm((v) => !v), disabled: false },
    { icon: Pencil, label: '编辑', onClick: () => setShowForm((v) => !v), disabled: false },
    {
      icon: Lock,
      label: '锁定',
      onClick: () => setLocked((v) => !v),
      active: locked,
    },
  ];

  return (
    <div className="blocking-page">
      <div className="stage-view-switch" role="group" aria-label="舞台视图">
        <div className="view-switch-group">
          {viewButtons.map((item) => (
            <button
              key={item.id}
              type="button"
              className={viewMode === item.id ? 'is-active' : ''}
              onClick={() => setViewMode(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          className={recordPath ? 'is-active' : ''}
          aria-pressed={recordPath}
          onClick={() => setRecordPath((value) => !value)}
        >
          记录走位轨迹
        </button>
        <button
          type="button"
          className={snapEnabled ? 'is-active' : ''}
          aria-pressed={snapEnabled}
          data-testid="snap-toggle"
          title="磁吸对齐：角色边缘/中心、舞台中线、网格"
          onClick={() => setSnapEnabled((value) => !value)}
        >
          <Magnet size={14} aria-hidden /> 磁吸
        </button>
        <button type="button" data-testid="export-png" title="导出当前画布为 PNG" onClick={handleExportPng}>
          导出 PNG
        </button>
        <span>三种视图共享同一组位置数据</span>
      </div>

      <div className="blocking-layout">
        <aside className="blocking-notes panel-card">
          <h3 className="blocking-aside-title">场景备注</h3>
          {currentScene?.summary ? (
            <p className="text-sm">{currentScene.summary}</p>
          ) : (
            <p className="muted text-sm">
              {currentScene?.location ? `地点：${currentScene.location}` : '本场暂无备注。'}
            </p>
          )}
          {sceneDirections.length > 0 && (
            <ul className="blocking-note-list">
              {sceneDirections.map((d, i) => (
                <li key={`${d}-${i}`} className="text-xs">{d}</li>
              ))}
            </ul>
          )}
        </aside>

        <section className="blocking-stage">
          <div className="stage-card">
            <div className="stage-card-head">
              <div className="stage-tabs" role="tablist" aria-label="舞台子模块">
                {STAGE_TABS.map((tab) => {
                  const Icon = tab.icon;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={stageTab === tab.id}
                      className={'stage-tab' + (stageTab === tab.id ? ' is-active' : '')}
                      onClick={() => setStageTab(tab.id)}
                    >
                      <Icon size={14} strokeWidth={1.8} />
                      {tab.label}
                    </button>
                  );
                })}
              </div>
              <div className="stage-template-select" data-testid="stage-template-select">
                <label htmlFor="stage-template" className="sr-only">舞台模板</label>
                <select
                  id="stage-template"
                  className="field"
                  value={stageSettings.template}
                  onChange={handleTemplateChange}
                  aria-label="舞台模板"
                >
                  {STAGE_TEMPLATES.map((tpl) => (
                    <option key={tpl.id} value={tpl.id}>{tpl.label}</option>
                  ))}
                </select>
              </div>
              <div className="stage-tools" role="group" aria-label="舞台工具">
                {toolButtons.map((tool) => {
                  const Icon = tool.icon;
                  return (
                    <button
                      key={tool.label}
                      type="button"
                      className={'stage-tool' + (tool.active ? ' is-active' : '')}
                      aria-label={tool.label}
                      aria-pressed={!!tool.active}
                      disabled={tool.disabled}
                      onClick={tool.onClick}
                    >
                      <Icon size={16} strokeWidth={1.7} />
                    </button>
                  );
                })}
              </div>
            </div>

            {stageTab === 'prop' && (
              <div className="stage-object-tools">
                <label htmlFor="stage-object-kind">添加白模对象</label>
                <select
                  id="stage-object-kind"
                  className="field"
                  value={objectKind}
                  onChange={(event) => setObjectKind(event.target.value)}
                >
                  <option value="table">桌</option>
                  <option value="chair">椅子</option>
                  <option value="entrance">出入口</option>
                  <option value="prop">通用道具</option>
                </select>
                <button
                  type="button"
                  className="btn-ghost btn-small"
                  onClick={handleAddObject}
                >
                  放入舞台
                </button>
                {selectedObjectId && (
                  <span className="muted text-xs">选中对象后可在画布拖动调整</span>
                )}
              </div>
            )}

            {outOfBoundsActorIds.length > 0 && (
              <div className="stage-out-of-bounds" data-testid="stage-out-of-bounds" role="alert">
                {outOfBoundsActorIds.length} 个角色在当前舞台区域外：
                {outOfBoundsActorIds
                  .map((id) => konvaActors.find((a) => a.id === id)?.label)
                  .filter(Boolean)
                  .join('、')}
              </div>
            )}

            <div className="media-area overflow-hidden rounded-lg">
              {viewMode === '3d' ? (
                <div
                  ref={stage3dRef}
                  className="stage-3d-viewport"
                  onPointerMove={handle3DPointerMove}
                  onPointerUp={handlePointerUp}
                  aria-label="三维白模预览"
                >
                  {/* 灯光氛围：顶部聚光灯 */}
                  <div className="stage-light is-left" aria-hidden>
                    <span className="stage-light-beam" />
                    <span className="stage-light-head" />
                  </div>
                  <div className="stage-light is-right" aria-hidden>
                    <span className="stage-light-beam" />
                    <span className="stage-light-head" />
                  </div>
                  <div className="stage-footlight is-left" aria-hidden />
                  <div className="stage-footlight is-right" aria-hidden />
                  <div className="stage-light-wash" aria-hidden />

                  <span className="stage-3d-audience">观众方向</span>
                  <div className="stage-3d-floor">
                    <span className="stage-3d-door is-left">上场口</span>
                    <span className="stage-3d-door is-right">下场口</span>
                    {sceneObjects.map((object) => {
                      const position = objectPositionFor(object);
                      return (
                        <button
                          type="button"
                          key={object.id}
                          className={`stage-3d-object ${selectedObjectId === object.id ? 'is-selected' : ''}`}
                          style={{
                            left: `${(position.x / VIEW_W) * 100}%`,
                            top: `${(position.y / VIEW_H) * 100}%`,
                            transform: `translate(-50%, -50%) translateZ(8px) rotate(${object.rotation || 0}deg) scale(${object.scale || 1})`,
                          }}
                          onPointerDown={(event) => handleObjectPointerDown(event, object, position)}
                        >
                          {object.label || object.kind}
                        </button>
                      );
                    })}
                    {actors.map((actor, index) => {
                      const position = renderPosition(actor, index);
                      return (
                        <button
                          type="button"
                          key={actor.characterId}
                          data-testid={`actor-3d-${actor.characterId}`}
                          className="stage-3d-actor"
                          style={{
                            left: `${(position.x / VIEW_W) * 100}%`,
                            top: `${(position.y / VIEW_H) * 100}%`,
                          }}
                          onPointerDown={(event) => handlePointerDown(event, actor, position)}
                        >
                          <span>{actor.label}</span>
                        </button>
                      );
                    })}
                  </div>
                  <p className="stage-3d-caption">灯光为氛围预览 · 拖动演员调整平面位置</p>
                </div>
              ) : (
                <StageCanvas
                  actors={konvaActors}
                  objects={konvaObjects}
                  paths={scenePaths}
                  draftPoints={pathDraft}
                  settings={stageSettings}
                  isWire={isWire}
                  focusPath={stageTab === 'block'}
                  stageEditable={stageTab === 'stage'}
                  stageRef={konvaStageRef}
                  locked={locked}
                  guides={snapGuides}
                  makeActorDragBound={makeActorDragBound}
                  selectedActorIds={selectedActorIds}
                  outOfBoundsActorIds={outOfBoundsActorIds}
                  onMarqueeEnd={handleMarqueeEnd}
                  onActorSelect={handleActorSelect}
                  onFrameDragEnd={handleFrameDragEnd}
                  onDoorDragEnd={handleDoorDragEnd}
                  onActorDragStart={handleActorDragStart}
                  onActorDragMove={handleActorDragMove}
                  onActorDragEnd={handleActorDragEnd}
                  onObjectDragStart={handleObjectDragStart}
                  onObjectDragMove={handleObjectDragMove}
                  onObjectDragEnd={handleObjectDragEnd}
                  onObjectClick={handleObjectClick}
                />
              )}
            </div>

            <div className="timeline-controls" aria-label="时间轴控制">
              <button type="button" className="timeline-play" onClick={togglePlay} aria-label={isPlaying ? '暂停' : '播放'}>
                {isPlaying ? <Pause size={16} /> : <Play size={16} />}
              </button>
              <span className="timeline-clock">
                {formatTime(currentTime)} / {formatTime(DURATION)}
              </span>
              <input
                type="range"
                className="timeline-scrub"
                min="0"
                max={DURATION}
                step="1"
                value={Math.round(currentTime)}
                aria-label="时间轴进度"
                onChange={(event) => seekTo(Number(event.target.value))}
              />
              <button type="button" className="btn-ghost btn-small timeline-step" onClick={() => seekTo(currentTime - 5)} aria-label="后退5秒">
                <ChevronLeft size={15} />
              </button>
              <button type="button" className="btn-ghost btn-small timeline-step" onClick={() => seekTo(currentTime + 5)} aria-label="前进5秒">
                <ChevronRight size={15} />
              </button>
            </div>
          </div>

          {/* 底部舞台调度卡片 */}
          <div className="dispatch-card panel-card">
            <div className="dispatch-head">
              <h3 className="blocking-aside-title">舞台调度</h3>
              <div className="dispatch-tabs" role="tablist" aria-label="调度分类">
                {DISPATCH_TABS.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={dispatchTab === tab.id}
                    className={'dispatch-tab' + (dispatchTab === tab.id ? ' is-active' : '')}
                    onClick={() => setDispatchTab(tab.id)}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
            <ul className="dispatch-list">
              {dispatchItems.length === 0 ? (
                <li className="muted text-xs">暂无调度信息。</li>
              ) : (
                dispatchItems.map((item) => (
                  <li key={item.id} className="dispatch-row">
                    <span className="dispatch-dot" />
                    <span className="dispatch-desc">{item.desc}</span>
                    <span className="dispatch-time">{formatTime(item.time)}</span>
                  </li>
                ))
              )}
            </ul>
          </div>
        </section>

        <aside className="blocking-cues panel-card">
          <div className="blocking-cues-head">
            <h3 className="blocking-aside-title">技术提示 Cue</h3>
            <button
              type="button"
              onClick={() => setShowForm((value) => !value)}
              className="btn-seal px-3 py-1 text-xs"
            >
              添加提示
            </button>
          </div>

          {showForm && (
            <div className="cue-form">
              <label htmlFor="cue-department">部门</label>
              <select
                id="cue-department"
                value={department}
                onChange={(event) => setDepartment(event.target.value)}
                className="field"
              >
                {DEPARTMENTS.map((value) => (
                  <option key={value} value={value}>
                    {DEPARTMENT_LABELS[value] || value}
                  </option>
                ))}
              </select>

              <label htmlFor="cue-content">内容</label>
              <input
                id="cue-content"
                value={content}
                onChange={(event) => setContent(event.target.value)}
                placeholder="例如：加定点"
                className="field"
              />

              <label htmlFor="cue-quote">绑定台词</label>
              <select
                id="cue-quote"
                value={quote}
                onChange={(event) => setQuote(event.target.value)}
                className="field"
              >
                <option value="">不绑定</option>
                {lines.map((line) => (
                  <option key={line.text} value={line.text}>
                    {line.speaker ? `${line.speaker}：${line.text}` : line.text}
                  </option>
                ))}
              </select>

              <label htmlFor="cue-action">绑定动作</label>
              <select
                id="cue-action"
                value={action}
                onChange={(event) => {
                  setAction(event.target.value);
                  if (event.target.value) setQuote('');
                }}
                className="field"
              >
                <option value="">不绑定动作</option>
                {sceneDirections.map((d, i) => (
                  <option key={`${d}-${i}`} value={d}>{d}</option>
                ))}
              </select>

              <button
                type="button"
                onClick={handleAddCue}
                disabled={!content.trim()}
                className="btn-seal"
              >
                确认添加
              </button>
            </div>
          )}

          {filteredCues.length === 0 ? (
            <p className="muted mt-3 text-xs">
              {noScene ? '当前场次无提示' : '该分类下暂无提示。'}
            </p>
          ) : (
            <ul className="cue-timeline-list">
              {filteredCues.map((cue, i) => {
                const fired = currentTime >= cue.timecode;
                return (
                  <li
                    key={cue.id}
                    data-testid={`cue-${cue.id}`}
                    className={`cue-row ${fired ? 'is-fired' : ''}`}
                  >
                    <span className="cue-no">{pad2(i + 1)}</span>
                    <div className="cue-row-body">
                      <div className="cue-row-meta">
                        <span className="cue-dept">{DEPARTMENT_LABELS[cue.department] || cue.department}</span>
                        <span className="cue-time">{formatTime(cue.timecode)}</span>
                      </div>
                      <p className="cue-content-text">{cue.content}</p>
                      <div className="cue-row-actions">
                        <select
                          aria-label={`提示状态 ${cue.content}`}
                          value={cue.status || CUE_STATUS.DRAFT}
                          onChange={(event) =>
                            dispatch?.({ type: 'updateCue', id: cue.id, patch: { status: event.target.value } })
                          }
                          className="cue-status-select"
                        >
                          {CUE_STATUS_OPTIONS.map(([value, label]) => (
                            <option key={value} value={value}>
                              {label}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => dispatch?.({ type: 'removeCue', id: cue.id })}
                          className="text-action"
                        >
                          删除
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </aside>
      </div>
    </div>
  );
}
