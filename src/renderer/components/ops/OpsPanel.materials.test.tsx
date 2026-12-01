// 资产库入口的回归护栏：顶栏那个按钮必须真的把一个视图接出来。
//
// 单独一条是因为 `pane: 'materials'` 曾经只活在小面板的类型里 —— 类型成立、
// 按钮没有、分支没有，整个视图在 UI 上不存在。类型系统拦不住这种。

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { i18n } from '@/i18n';
import { emptyOpsState } from '../../../shared/ops';
import { ToastProvider } from '@/components/Toast';
import OpsPanel from './OpsPanel';

const mocks = vi.hoisted(() => ({
  invoke: vi.fn(),
  listenWithCleanup: vi.fn(),
  dirExpand: vi.fn(),
}));

vi.mock('@/utils/browserMock', () => ({ isTauriEnvironment: () => true }));
vi.mock('@tauri-apps/api/core', () => ({ invoke: mocks.invoke }));
vi.mock('@/utils/tauriListen', () => ({ listenWithCleanup: mocks.listenWithCleanup }));
// 稳定引用（同 OpsMaterials.test.tsx）：每次渲染返回新对象会打转。
const fileService = {
  dirExpand: mocks.dirExpand,
  copyPaths: vi.fn(),
  readFileAsBlobUrl: vi.fn(),
};
vi.mock('@/hooks/useWorkspaceFileService', () => ({
  useWorkspaceFileService: () => fileService,
}));

const WORKSPACE = '/ws/sino';

describe('OpsPanel 资产库入口', () => {
  beforeEach(async () => {
    mocks.invoke.mockReset();
    mocks.listenWithCleanup.mockReset();
    mocks.dirExpand.mockReset();
    mocks.invoke.mockResolvedValue(emptyOpsState());
    mocks.dirExpand.mockResolvedValue({ children: [], loaded: true });
    await i18n.changeLanguage('zh-CN');
  });

  it('顶栏的「物料库」切到 materials 视图，再点一次退回台账', async () => {
    const user = userEvent.setup();
    render(
      <ToastProvider>
        <OpsPanel workspace={WORKSPACE} onClose={vi.fn()} onSendToAgent={vi.fn()} />
      </ToastProvider>,
    );

    await user.click(await screen.findByRole('button', { name: '物料库' }));

    // 顶栏按钮和卡片标题同名，两个都在。
    expect((await screen.findAllByText('物料库')).length).toBeGreaterThan(1);
    expect(document.querySelector('[data-ops-pane="materials"]')).not.toBeNull();
    expect(mocks.dirExpand).toHaveBeenCalledWith({ path: 'ops/materials' });

    // 物料库里域胶囊不消失，但它没有选中的域 —— 再点一次「物料库」就回台账。
    // 之前这里是一颗「返回台账」按钮：辅助视图把六个胶囊整排换掉，回「方向」
    // 要先退到台账再点一次，两步；而且「台账」这个词在界面上别处都没出现过。
    expect(document.querySelector('.ops-pills')).not.toBeNull();
    await user.click(screen.getByRole('button', { name: '物料库' }));

    expect(document.querySelector('[data-ops-pane="domains"]')).not.toBeNull();
  });
});
