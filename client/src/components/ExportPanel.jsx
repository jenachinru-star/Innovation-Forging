import { useState } from 'react';
import {
  ClipboardList,
  FileSpreadsheet,
  FileText,
  ScrollText,
  Archive,
  FileCode,
  Box,
  ListChecks,
  Users,
  Package,
  Image as ImageIcon,
  Mic,
} from 'lucide-react';
import {
  toCsv,
  toFountain,
  toHtml,
  toPropsCsv,
  toCharacterAppearanceCsv,
  toXlsxModel,
  toDocxModel,
} from '@director/shared/export/index.js';
import { DEPARTMENT_LABELS } from '@director/shared/rules/briefs.js';

const UNSUPPORTED_MESSAGE = '当前环境不支持下载，可改用浏览器打印（Ctrl+P）';

function pad2(value) {
  return String(value).padStart(2, '0');
}

function timestamp(date = new Date()) {
  return `${date.getFullYear()}${pad2(date.getMonth() + 1)}${pad2(date.getDate())}-${pad2(
    date.getHours()
  )}${pad2(date.getMinutes())}`;
}

function safeName(value, fallback) {
  const base = String(value || fallback || '舞台方案').trim();
  return base.replace(/[\\/:*?"<>|]/g, '-');
}

function joinList(value) {
  return (Array.isArray(value) ? value : []).map(String).filter(Boolean).join('、');
}

function download(filename, content, type) {
  if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
    return false;
  }
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  if (typeof anchor.click !== 'function') {
    if (typeof URL.revokeObjectURL === 'function') {
      URL.revokeObjectURL(url);
    }
    return false;
  }
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  if (typeof URL.revokeObjectURL === 'function') {
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }
  return true;
}

function downloadBlob(filename, blob) {
  if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
    return false;
  }
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  if (typeof anchor.click !== 'function') {
    URL.revokeObjectURL(url);
    return false;
  }
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 0);
  return true;
}

function scheduleCsv(scriptData) {
  const scenes = Array.isArray(scriptData?.scenes) ? scriptData.scenes : [];
  const rows = scenes.map((scene) => ({
    场次: scene.title || `第 ${scene.sceneNumber ?? ''} 场`,
    地点: scene.location || '',
    出场人物: joinList(scene.characters),
    在场人物: joinList(scene.presentCharacters),
    道具: joinList(scene.props),
    舞台说明: joinList(scene.stageDirections),
    时长: `${scene.estimatedMinutes ?? 0} 分钟`,
    剧情摘要: scene.summary || '',
  }));
  return toCsv(rows, ['场次', '地点', '出场人物', '在场人物', '道具', '舞台说明', '时长', '剧情摘要']);
}

function briefCsv(plan) {
  const briefs = Array.isArray(plan?.briefs) ? plan.briefs : [];
  const rows = briefs.map((brief) => ({
    部门: DEPARTMENT_LABELS[brief.department] || '待确认',
    场次: brief.sceneNumber != null ? `第 ${brief.sceneNumber} 场` : '',
    原话: brief.original || '',
    条目: joinList(brief.items),
    待确认: joinList(brief.uncertain),
    状态: brief.status || 'draft',
    截止: brief.dueDate || '',
  }));
  return toCsv(rows, ['部门', '场次', '原话', '条目', '待确认', '状态', '截止']);
}

function stagingCsv(plan) {
  const placements = Array.isArray(plan?.staging?.placements) ? plan.staging.placements : [];
  const cues = Array.isArray(plan?.cues) ? plan.cues : [];
  const rows = [
    ...placements.map((placement) => ({
      类型: '走位',
      部门: '',
      场次: placement.sceneNumber ?? '',
      内容: `${placement.characterId || ''} (${placement.x}, ${placement.y})`,
    })),
    ...cues.map((cue) => ({
      类型: '提示',
      部门: DEPARTMENT_LABELS[cue.department] || cue.department || '',
      场次: cue.sceneNumber ?? '',
      内容: `${cue.content || ''}${cue.trigger?.quote ? `（绑定：${cue.trigger.quote}）` : ''}`,
    })),
  ];
  return toCsv(rows, ['类型', '部门', '场次', '内容']);
}

function DeliveryCard({ Icon, label, format, description, onClick }) {
  return (
    <article className="delivery-card">
      <div className="delivery-icon" aria-hidden>
        <Icon size={18} />
      </div>
      <div className="delivery-info">
        <button type="button" className="delivery-name" aria-label={label} onClick={onClick}>
          {label}
        </button>
        <p className="delivery-desc">{description}</p>
      </div>
      <span className="delivery-format">{format}</span>
    </article>
  );
}

export default function ExportPanel({ title, scriptData, plan }) {
  const planName = title || plan?.name || '舞台方案';
  const [notice, setNotice] = useState('');
  const [includeImages, setIncludeImages] = useState(true);
  const [includeAudio, setIncludeAudio] = useState(true);

  function announce(ok) {
    setNotice(ok ? '' : UNSUPPORTED_MESSAGE);
  }

  function exportCsv(label, content) {
    announce(download(
      `${safeName(planName)}-${label}-${timestamp()}.csv`,
      content,
      'text/csv;charset=utf-8'
    ));
  }

  function exportAll() {
    const html = toHtml({ title: planName, scriptData, plan, now: new Date() });
    announce(download(
      `${safeName(planName)}-排演材料-${timestamp()}.html`,
      html,
      'text/html;charset=utf-8'
    ));
  }

  function exportFountain() {
    announce(download(
      `${safeName(planName)}-${timestamp()}.fountain`,
      toFountain({ title: planName, scriptData }),
      'text/plain;charset=utf-8'
    ));
  }

  function exportProjectArchive() {
    const archivedPlan = { ...plan };
    if (!includeImages) delete archivedPlan.imageAssets;
    if (!includeAudio) delete archivedPlan.audioBlobs;
    const archive = {
      format: 'kaipai-project',
      version: 1,
      exportedAt: new Date().toISOString(),
      options: { includeImages, includeAudio },
      project: {
        name: planName,
        summary: scriptData?.summary || '',
        updatedAt: new Date().toISOString(),
        scriptData,
        plan: archivedPlan,
      },
    };
    announce(download(
      `${safeName(planName)}-项目归档-${timestamp()}.kaipai.json`,
      JSON.stringify(archive, null, 2),
      'application/json;charset=utf-8'
    ));
  }

  async function exportXlsx() {
    try {
      const { buildXlsxBlob } = await import('../exporters/xlsx.js');
      const blob = await buildXlsxBlob(toXlsxModel({ kind: 'all', scriptData, plan }));
      announce(downloadBlob(`${safeName(planName)}-Excel工作簿-${timestamp()}.xlsx`, blob));
    } catch (error) {
      setNotice('导出失败，请重试或改用浏览器打印（Ctrl+P）');
    }
  }

  async function exportDocx(label, kind) {
    try {
      const { buildDocxBlob } = await import('../exporters/docx.js');
      const blob = await buildDocxBlob(toDocxModel({ kind, title: planName, scriptData, plan }));
      announce(downloadBlob(`${safeName(planName)}-${label}-${timestamp()}.docx`, blob));
    } catch (error) {
      setNotice('导出失败，请重试或改用浏览器打印（Ctrl+P）');
    }
  }

  const groups = [
    {
      id: 'dept',
      title: '各部门执行单',
      Icon: ClipboardList,
      items: [
        { label: '排演准备表', format: 'CSV', Icon: ListChecks, description: '场次、地点、人物、道具与时长一览', onClick: () => exportCsv('排演准备表', scheduleCsv(scriptData)) },
        { label: '部门需求单', format: 'CSV', Icon: ClipboardList, description: '按部门归集的需求与待确认事项', onClick: () => exportCsv('部门需求单', briefCsv(plan)) },
        { label: '走位与提示', format: 'CSV', Icon: Package, description: '走位坐标与灯光/音乐提示点', onClick: () => exportCsv('走位与提示', stagingCsv(plan)) },
        { label: '道具清单', format: 'CSV', Icon: Box, description: '全剧道具及所属场次', onClick: () => exportCsv('道具清单', toPropsCsv(scriptData)) },
        { label: '人物出场', format: 'CSV', Icon: Users, description: '每个人物的出场场次统计', onClick: () => exportCsv('人物出场', toCharacterAppearanceCsv(scriptData)) },
      ],
    },
    {
      id: 'office',
      title: 'Office 合集',
      Icon: FileSpreadsheet,
      items: [
        { label: 'Excel 工作簿', format: 'XLSX', Icon: FileSpreadsheet, description: '一个工作簿含排演表、需求、走位、道具等多 sheet', onClick: exportXlsx },
        { label: 'Word 剧本', format: 'DOCX', Icon: FileText, description: '排版好的剧本文档', onClick: () => exportDocx('Word剧本', 'script') },
        { label: 'Word 排演表', format: 'DOCX', Icon: FileText, description: '可打印的排演准备表', onClick: () => exportDocx('Word排演表', 'schedule') },
        { label: 'Word 需求单', format: 'DOCX', Icon: FileText, description: '按部门整理的需求文档', onClick: () => exportDocx('Word需求单', 'briefs') },
      ],
    },
    {
      id: 'source',
      title: '剧本源文件',
      Icon: ScrollText,
      items: [
        { label: 'Fountain 剧本', format: 'FOUNTAIN', Icon: FileCode, description: '通用纯文本剧本格式，便于二次编辑', onClick: exportFountain },
        { label: '全部', format: 'HTML', Icon: ScrollText, description: '单个 HTML 汇总全部排演材料，可直接浏览/打印', onClick: exportAll },
      ],
    },
  ];

  return (
    <div className="delivery-center" data-testid="export-panel">
      <div className="delivery-head">
        <span className="eyebrow">交付中心</span>
        <h2 className="delivery-title">导出与归档</h2>
        <p className="muted delivery-sub">
          按使用对象分组导出，文件名自动带方案名与时间戳。
        </p>
      </div>

      {notice && (
        <p role="status" className="alert-note delivery-notice">
          {notice}
        </p>
      )}

      {groups.map((group) => (
        <section key={group.id} className="delivery-group">
          <h3 className="delivery-group-title">
            <group.Icon size={16} aria-hidden /> {group.title}
          </h3>
          <div className="delivery-grid">
            {group.items.map((item) => (
              <DeliveryCard key={item.label} {...item} />
            ))}
          </div>
        </section>
      ))}

      <section className="delivery-group">
        <h3 className="delivery-group-title">
          <Archive size={16} aria-hidden /> 项目归档
        </h3>
        <div className="archive-panel card">
          <div className="archive-options">
            <label className="archive-option">
              <input
                type="checkbox"
                checked={includeImages}
                onChange={(event) => setIncludeImages(event.target.checked)}
              />
              <ImageIcon size={14} aria-hidden /> 包含图片素材
            </label>
            <label className="archive-option">
              <input
                type="checkbox"
                checked={includeAudio}
                onChange={(event) => setIncludeAudio(event.target.checked)}
              />
              <Mic size={14} aria-hidden /> 包含录音
            </label>
          </div>
          <p className="muted archive-hint">
            生成 .kaipai.json 完整工程包，可在「开排」中重新导入恢复。
          </p>
          <button type="button" className="btn-seal btn-small" aria-label="项目归档" onClick={exportProjectArchive}>
            项目归档
          </button>
        </div>
      </section>
    </div>
  );
}
