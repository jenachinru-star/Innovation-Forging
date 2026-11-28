import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MediaConfirmProvider, useMediaConfirm } from './MediaConfirmProvider.jsx';

function Trigger({ request }) {
  const mediaConfirm = useMediaConfirm();
  return (
    <button
      type="button"
      onClick={async () => {
        const result = await mediaConfirm.confirm(request);
        screen.getByTestId('result').textContent = String(result);
      }}
    >
      触发
    </button>
  );
}

function setup(request) {
  return render(
    <MediaConfirmProvider>
      <Trigger request={request} />
      <span data-testid="result" />
    </MediaConfirmProvider>
  );
}

const request = { kind: 'image', targetLabel: '舞美置景', prompt: '雨夜窗边' };

describe('MediaConfirmProvider', () => {
  it('初始不渲染确认弹窗', () => {
    setup(request);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('confirm 后展示目标与提示词', async () => {
    setup(request);
    fireEvent.click(screen.getByText('触发'));
    const dialog = await screen.findByRole('dialog');
    expect(dialog.textContent).toContain('舞美置景');
    expect(dialog.textContent).toContain('雨夜窗边');
  });

  it('点击确认生成 resolve true', async () => {
    setup(request);
    fireEvent.click(screen.getByText('触发'));
    await screen.findByRole('dialog');
    fireEvent.click(screen.getByTestId('media-confirm-ok'));
    await waitFor(() =>
      expect(screen.getByTestId('result').textContent).toBe('true')
    );
  });

  it('点击取消 resolve false 并关闭弹窗', async () => {
    setup(request);
    fireEvent.click(screen.getByText('触发'));
    await screen.findByRole('dialog');
    fireEvent.click(screen.getByText('取消'));
    await waitFor(() =>
      expect(screen.getByTestId('result').textContent).toBe('false')
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
