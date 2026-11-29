import { useMemo, useState } from 'react';
import {
  Bookmark,
  Trash2,
  Search,
  Link2,
  StickyNote,
  Image as ImageIcon,
  FolderOpen,
  Send,
} from 'lucide-react';
import { splitBrief, DEPARTMENT_LABELS } from '@director/shared/rules/briefs.js';

export function isLink(text) {
  return /^https?:\/\//i.test(String(text || '').trim());
}

const TYPE_OPTIONS = [
  { id: 'all', label: '全部', Icon: Bookmark },
  { id: 'link', label: '链接', Icon: Link2 },
  { id: 'note', label: '备注', Icon: StickyNote },
  { id: 'image', label: '参考图', Icon: ImageIcon },
  { id: 'file', label: '文件', Icon: FolderOpen },
];

const DEPARTMENT_OPTIONS = Object.entries(DEPARTMENT_LABELS);

function TypeGlyph({ type }) {
  const found = TYPE_OPTIONS.find((option) => option.id === type);
  const Icon = found?.Icon || StickyNote;
  return <Icon size={15} aria-hidden />;
}

export default function CollectionPanel({ plan, dispatch }) {
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [activeTag, setActiveTag] = useState('');
  const [tagDrafts, setTagDrafts] = useState({});

  const collections = Array.isArray(plan?.collections) ? plan.collections : [];

  const allTags = useMemo(
    () => Array.from(new Set(collections.flatMap((item) => item.tags || []))),
    [collections]
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return collections.filter((item) => {
      if (typeFilter !== 'all' && item.type !== typeFilter) return false;
      if (activeTag && !(item.tags || []).includes(activeTag)) return false;
      if (q && !String(item.text || '').toLowerCase().includes(q)) return false;
      return true;
    });
  }, [collections, query, typeFilter, activeTag]);

  function add() {
    const value = text.trim();
    if (!value) return;
    dispatch?.({ type: 'addCollection', text: value });
    setText('');
  }

  function saveTag(item) {
    const value = String(tagDrafts[item.id] || '').trim();
    if (!value) return;
    const tags = Array.from(new Set([...(item.tags || []), value]));
    dispatch?.({ type: 'updateCollection', id: item.id, patch: { tags } });
    setTagDrafts((prev) => ({ ...prev, [item.id]: '' }));
  }

  function setDepartment(item, department) {
    dispatch?.({ type: 'updateCollection', id: item.id, patch: { department } });
  }

  function pushToDepartment(item) {
    const department = item.department || 'lighting';
    for (const brief of splitBrief(item.text)) {
      dispatch?.({ type: 'addBrief', brief: { ...brief, department } });
    }
  }

  return (
    <div className="collection-library" data-testid="collection-panel">
      <div className="collection-library-head">
        <span className="eyebrow">项目知识库</span>
        <h2 className="collection-library-title">
          <Bookmark size={18} aria-hidden /> 资料收藏（{collections.length}）
        </h2>
        <p className="muted collection-library-sub">
          链接、备注与参考资料统一归档，可检索、打标签，并一键推送给相关部门。
        </p>
      </div>

      <div className="collection-toolbar">
        <div className="collection-search">
          <Search size={15} aria-hidden />
          <input
            className="collection-search-input"
            aria-label="搜索收藏"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="全文检索收藏内容"
          />
        </div>
        <div className="collection-add">
          <input
            className="field"
            value={text}
            aria-label="收藏内容"
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') add();
            }}
            placeholder="粘贴链接或输入资料备注，回车收藏"
          />
          <button type="button" className="btn-seal btn-small" onClick={add}>
            收藏
          </button>
        </div>
      </div>

      <div className="collection-layout">
        <aside className="collection-filters">
          <div className="collection-filter-group">
            <h4 className="collection-filter-title">类型</h4>
            {TYPE_OPTIONS.map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                className={`collection-filter ${typeFilter === id ? 'is-active' : ''}`}
                onClick={() => setTypeFilter(id)}
              >
                <Icon size={14} aria-hidden /> {label}
              </button>
            ))}
          </div>
          <div className="collection-filter-group">
            <h4 className="collection-filter-title">标签</h4>
            {allTags.length === 0 ? (
              <p className="muted collection-filter-empty">暂无标签</p>
            ) : (
              allTags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  className={`collection-filter ${activeTag === tag ? 'is-active' : ''}`}
                  onClick={() => setActiveTag(activeTag === tag ? '' : tag)}
                >
                  # {tag}
                </button>
              ))
            )}
          </div>
        </aside>

        <div className="collection-main">
          {collections.length === 0 ? (
            <div className="collection-empty-state">
              <Bookmark size={26} aria-hidden />
              <p>还没有收藏，先在上方粘贴一条链接或输入备注试试。</p>
            </div>
          ) : visible.length === 0 ? (
            <div className="collection-empty-state">
              <Search size={22} aria-hidden />
              <p>没有符合当前筛选/检索的收藏，换个条件试试。</p>
            </div>
          ) : (
            <div className="collection-grid">
              {visible.map((item) => (
                <article key={item.id} className="collection-tile" data-testid={`collection-${item.id}`}>
                  <div className="collection-tile-head">
                    <span className="collection-tile-type">
                      <TypeGlyph type={item.type} />
                    </span>
                    <button
                      type="button"
                      aria-label="删除收藏"
                      className="collection-delete"
                      onClick={() => dispatch?.({ type: 'removeCollection', id: item.id })}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>

                  <div className="collection-tile-body">
                    {isLink(item.text) ? (
                      <a href={item.text} target="_blank" rel="noreferrer" className="collection-link">
                        {item.text}
                      </a>
                    ) : (
                      <p className="collection-tile-text">{item.text}</p>
                    )}
                  </div>

                  <div className="collection-tile-tags">
                    {(item.tags || []).map((tag) => (
                      <span key={tag} className="collection-tag">#{tag}</span>
                    ))}
                  </div>

                  <input
                    className="collection-tag-input"
                    aria-label={`为 ${item.text} 添加标签`}
                    value={tagDrafts[item.id] || ''}
                    onChange={(event) =>
                      setTagDrafts((prev) => ({ ...prev, [item.id]: event.target.value }))
                    }
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') saveTag(item);
                    }}
                    placeholder="加标签，回车"
                  />

                  <div className="collection-tile-footer">
                    <select
                      className="collection-dept-select"
                      aria-label={`为 ${item.text} 选择部门`}
                      value={item.department || ''}
                      onChange={(event) => setDepartment(item, event.target.value)}
                    >
                      <option value="">关联部门</option>
                      {DEPARTMENT_OPTIONS.map(([id, label]) => (
                        <option key={id} value={id}>{label}</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="collection-push"
                      onClick={() => pushToDepartment(item)}
                    >
                      <Send size={13} aria-hidden /> 推送
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
