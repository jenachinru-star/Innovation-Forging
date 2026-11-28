import { createContext, useContext, useRef, useState, useCallback } from 'react';

const MediaConfirmContext = createContext(null);

const KIND_LABEL = {
  image: '图片',
  video: '视频',
  character: '角色形象',
};

function kindLabel(kind) {
  return KIND_LABEL[kind] || '媒体内容';
}

// 提供 Promise 化的媒体生成确认；弹窗内展示目标与提示词，用户确认/取消后 resolve 布尔值。
export function MediaConfirmProvider({ children }) {
  const [spec, setSpec] = useState(null);
  const resolverRef = useRef(null);

  const confirm = useCallback(
    (request) =>
      new Promise((resolve) => {
        resolverRef.current = resolve;
        setSpec(request);
      }),
    []
  );

  function settle(result) {
    setSpec(null);
    resolverRef.current?.(result);
    resolverRef.current = null;
  }

  return (
    <MediaConfirmContext.Provider value={{ confirm }}>
      {children}
      {spec && (
        <div className="media-confirm-overlay" data-testid="media-confirm-overlay">
          <div
            className="media-confirm-dialog panel-card"
            role="dialog"
            aria-modal="true"
            aria-label="确认媒体生成"
          >
            <h3 className="media-confirm-title">确认生成{kindLabel(spec.kind)}</h3>
            {spec.targetLabel && <p className="text-sm">目标：{spec.targetLabel}</p>}
            {spec.prompt && (
              <p className="media-confirm-prompt muted">提示词：{spec.prompt}</p>
            )}
            <p className="media-confirm-fee muted">该操作调用外部模型，可能产生费用。</p>
            <div className="media-confirm-actions">
              <button
                type="button"
                className="btn-ghost"
                onClick={() => settle(false)}
              >
                取消
              </button>
              <button
                type="button"
                className="btn-seal"
                data-testid="media-confirm-ok"
                onClick={() => settle(true)}
              >
                确认生成
              </button>
            </div>
          </div>
        </div>
      )}
    </MediaConfirmContext.Provider>
  );
}

export function useMediaConfirm() {
  return useContext(MediaConfirmContext);
}
