import { useState } from 'react';
import { Bookmark, Trash2 } from 'lucide-react';

export function isLink(text) {
  return /^https?:\/\//i.test(String(text || '').trim());
}

export default function CollectionPanel({ plan, dispatch }) {
  const [text, setText] = useState('');
  const collections = Array.isArray(plan?.collections) ? plan.collections : [];

  function add() {
    const value = text.trim();
    if (!value) return;
    dispatch?.({ type: 'addCollection', text: value });
    setText('');
  }

  return (
    <div className="collection-library" data-testid="collection-panel">
      <div className="collection-library-head">
        <span className="eyebrow">项目知识库</span>
        <h2 className="collection-library-title">
          <Bookmark size={18} aria-hidden /> 资料收藏（{collections.length}）
        </h2>
        <p className="muted collection-library-sub">
          收藏参考链接、资料备注，随项目归档，可随时复用给灯光、舞美等部门。
        </p>
      </div>

      <div className="collection-card card rounded p-4">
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

        {collections.length === 0 ? (
          <p className="collection-empty">还没有收藏，资料链接、参考备注都可存这里。</p>
        ) : (
          <ul className="collection-list">
            {collections.map((item) => (
              <li key={item.id} data-testid={`collection-${item.id}`} className="collection-item">
                {isLink(item.text) ? (
                  <a
                    href={item.text}
                    target="_blank"
                    rel="noreferrer"
                    className="collection-link"
                  >
                    {item.text}
                  </a>
                ) : (
                  <span>{item.text}</span>
                )}
                <button
                  type="button"
                  aria-label="删除收藏"
                  className="collection-delete"
                  onClick={() => dispatch?.({ type: 'removeCollection', id: item.id })}
                >
                  <Trash2 size={14} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
