import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { i18n } from '@/i18n';
import { emptyOpsState } from '../../../shared/ops';
import { ToastProvider } from '@/components/Toast';
import OpsPanel from './OpsPanel';

// 窄屏顶栏：线索 / 爆款 / 账号 / 物料库四个入口收成一个图标 + 下拉菜单。
//
// 平铺时这四颗按钮会被顶栏横向滚动挤出视野（容器 <900px），所以窄屏换成菜单。
// 这里锁行为：图标能展开四项、选中后关闭菜单并切视图、再选一次退回台账，
// 且当前停在辅助视图时图标保持 pressed 态（否则顶栏看不出自己在哪）。

const mocks = vi.hoisted(() => ({
  invoke: vi.fn(),
  listenWithCleanup: vi.fn(),
  isTauri: true,
}));

vi.mock('@/utils/browserMock', () => ({ isTauriEnvironment: () => mocks.isTauri }));
vi.mock('@tauri-apps/api/core', () => ({ invoke: mocks.invoke }));
vi.mock('@/utils/tauriListen', () => ({ listenWithCleanup: mocks.listenWithCleanup }));

function renderPanel() {
  return render(
    <ToastProvider>
      <OpsPanel workspace="/ws/sino" onClose={vi.fn()} onSendToAgent={vi.fn()} />
    </ToastProvider>,
  );
}

describe('OpsPanel 辅助入口菜单', () => {
  beforeEach(async () => {
    mocks.invoke.mockReset();
    mocks.listenWithCleanup.mockReset();
    mocks.isTauri = true;
    mocks.invoke.mockResolvedValue(emptyOpsState());
    await i18n.changeLanguage('zh-CN');
  });

  it('点图标展开四项，选中后收起菜单并切视图，再选一次退回台账', async () => {
    const user = userEvent.setup();
    renderPanel();

    const trigger = await screen.findByRole('button', { name: '更多' });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).toHaveAttribute('aria-pressed', 'false');

    await user.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    const items = screen.getAllByRole('menuitemradio');
    expect(items.map((item) => item.textContent)).toEqual(['线索', '爆款', '账号', '物料库']);
    expect(items.every((item) => item.getAttribute('aria-checked') === 'false')).toBe(true);

    await user.click(screen.getByRole('menuitemradio', { name: '爆款' }));
    expect(screen.queryByRole('menuitemradio')).toBeNull();
    expect(trigger).toHaveAttribute('aria-pressed', 'true');
    expect(await screen.findByText('对标爆款')).toBeInTheDocument();

    await user.click(trigger);
    expect(screen.getByRole('menuitemradio', { name: '爆款' })).toHaveAttribute('aria-checked', 'true');
    await user.click(screen.getByRole('menuitemradio', { name: '爆款' }));
    expect(trigger).toHaveAttribute('aria-pressed', 'false');
  });
});
