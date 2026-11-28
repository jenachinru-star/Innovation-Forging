// 媒体生成确认总开关：绑定 aiConsent.mediaConfirmRequired
export default function MediaConfirmToggle({ aiConsent, dispatch }) {
  const required = Boolean(aiConsent?.mediaConfirmRequired);
  return (
    <label className="media-confirm-switch">
      <input
        type="checkbox"
        checked={required}
        onChange={(e) =>
          dispatch({ type: 'setMediaConfirmRequired', value: e.target.checked })
        }
      />
      <span>生成媒体前逐项确认（含费用提示）</span>
    </label>
  );
}
