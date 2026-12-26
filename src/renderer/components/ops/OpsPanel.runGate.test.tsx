import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { i18n } from '@/i18n';
import { emptyOpsState, type OpsRun, type OpsState } from '../../../shared/ops';
import { ToastProvider } from '@/components/Toast';
import OpsPanel from './OpsPanel';

// 新建选题 / 新建素材前先看最新一轮收没收尾：没收尾要先问用户，
// 删旧轮会连它名下的选题、素材、复盘一起删掉，不能静默发生。

const mocks = vi.hoisted(() => ({
  invoke: vi.fn(),
  listenWithCleanup: vi.fn(),
  isTauri: true,
}));

vi.mock('@/utils/browserMock', () => ({ isTauriEnvironment: () => mocks.isTauri }));
vi.mock('@tauri-apps/api/core', () => ({ invoke: mocks.invoke }));
vi.mock('@/utils/tauriListen', () => ({ listenWithCleanup: mocks.listenWithCleanup }));

const WORKSPACE = '/ws/sino';

function runFixture(patch: Partial<OpsRun> & Pick<OpsRun, 'id'>): OpsRun {
  return {
    platform: '',
    goal: `轮次 ${patch.id}`,
    sampledAt: '2026-12-20T00:00:00.000Z',
    sources: [],
    conclusion: '',
    blockedOn: '',
    createdAt: '2026-12-20T00:00:00.000Z',
    updatedAt: '2026-12-20T00:00:00.000Z',
    ...patch,
  };
}

function ledgerWithRun(run: OpsRun): OpsState {
  const state = emptyOpsState();
  return {
    ...state,
    runs: [run],
    topics: [
      {
        id: 't-old',
        runId: run.id,
        title: '旧轮选题',
        note: '',
        angle: '旧角度',
        tags: [],
        status: 'idea',
        source: 'manual',
        sourceRefs: [],
        platform: 'xiaohongshu',
        hotness: 0,
        createdAt: '2026-12-20T00:00:00.000Z',
        updatedAt: '2026-12-20T00:00:00.000Z',
      },
    ],
  };
}

function renderPanel() {
  return render(
    <ToastProvider>
      <OpsPanel workspace={WORKSPACE} onClose={vi.fn()} onSendToAgent={vi.fn()} />
    </ToastProvider>,
  );
}

async function openDomain(name: string): Promise<void> {
  (await screen.findByRole('tab', { name })).click();
  await waitFor(() => expect(document.querySelector('[data-ops-pane="domains"]')).not.toBeNull());
}

describe('OpsPanel 新建前轮次门控', () => {
  beforeEach(async () => {
    mocks.invoke.mockReset();
    mocks.listenWithCleanup.mockReset();
    mocks.listenWithCleanup.mockResolvedValue(() => {});
    mocks.isTauri = true;
    await i18n.changeLanguage('zh-CN');
  });

  it('最新轮次已有结论 → 直接开表单，不弹确认、不删旧轮', async () => {
    const user = userEvent.setup();
    const initial = ledgerWithRun(
      runFixture({ id: 'run-done', goal: '已完成的轮次', conclusion: '产出 3 条并复盘完' }),
    );
    mocks.invoke.mockImplementation(async (cmd: string, args?: Record<string, unknown>) => {
      if (cmd === 'cmd_ops_read') return initial;
      if (cmd === 'cmd_ops_upsert') {
        const item = (args as { item: { kind: string; title?: string } }).item;
        return { state: initial, id: item.kind === 'run' ? 'run-new' : 'asset-new' };
      }
      if (cmd === 'cmd_ops_delete') return initial;
      return initial;
    });
    renderPanel();
    await openDomain('素材');
    await user.click(screen.getByRole('button', { name: '新建素材' }));

    expect(await screen.findByRole('dialog', { name: '新建素材' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '删除旧轮，开始新一轮' })).toBeNull();
    expect(mocks.invoke.mock.calls.some(([cmd]) => cmd === 'cmd_ops_delete')).toBe(false);

    await user.type(screen.getByLabelText('标题'), '冬天卧室取暖新拍法');
    await user.click(screen.getByRole('button', { name: '保存' }));
    await waitFor(() => {
      const upserts = mocks.invoke.mock.calls
        .filter(([cmd]) => cmd === 'cmd_ops_upsert')
        .map(([, args]) => (args as { item: Record<string, unknown> }).item);
      expect(upserts.map((u) => u.kind)).toEqual(['run', 'asset']);
      expect(upserts[0].goal).toBe('冬天卧室取暖新拍法');
    });
  });

  it('最新轮次只写了 blockedOn 也算收尾', async () => {
    const user = userEvent.setup();
    const initial = ledgerWithRun(runFixture({ id: 'run-blocked', blockedOn: '抖音号没实名' }));
    mocks.invoke.mockResolvedValue(initial);
    renderPanel();
    await openDomain('选题');
    await user.click(await screen.findByRole('button', { name: '手动加选题' }));
    expect(await screen.findByRole('dialog', { name: '新建选题' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '删除旧轮，开始新一轮' })).toBeNull();
  });

  it('最新轮次没收尾 → 取消不删；确认后先删旧轮再开新轮并挂新选题', async () => {
    const user = userEvent.setup();
    const openRun = runFixture({ id: 'run-open', goal: '还在跑的轮次' });
    const initial = ledgerWithRun(openRun);
    let deletedRun = false;
    mocks.invoke.mockImplementation(async (cmd: string, args?: Record<string, unknown>) => {
      if (cmd === 'cmd_ops_read') return initial;
      if (cmd === 'cmd_ops_delete') {
        expect(args).toMatchObject({ workspace: WORKSPACE, kind: 'run', id: 'run-open' });
        deletedRun = true;
        return { ...initial, runs: [], topics: [] };
      }
      if (cmd === 'cmd_ops_upsert') {
        const item = (args as { item: { kind: string } }).item;
        expect(deletedRun).toBe(true); // 旧轮必须先删，否则 upsert_run 会拒
        return { state: initial, id: item.kind === 'run' ? 'run-next' : 'topic-next' };
      }
      return initial;
    });
    renderPanel();
    await openDomain('选题');
    await user.click(await screen.findByRole('button', { name: '手动加选题' }));

    // 第一次：取消 → 原封不动
    expect(await screen.findByRole('button', { name: '删除旧轮，开始新一轮' })).toBeInTheDocument();
    expect(screen.getByText(/还在跑的轮次/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '取消' }));
    expect(mocks.invoke.mock.calls.some(([cmd]) => cmd === 'cmd_ops_delete')).toBe(false);
    expect(screen.queryByRole('dialog', { name: '新建选题' })).toBeNull();

    // 第二次：确认 → 删旧轮 → 开表单 → 保存先建新 run 再建 topic
    await user.click(screen.getByRole('button', { name: '手动加选题' }));
    await user.click(await screen.findByRole('button', { name: '删除旧轮，开始新一轮' }));
    await screen.findByRole('dialog', { name: '新建选题' });
    expect(
      mocks.invoke.mock.calls.some(([cmd]) => cmd === 'cmd_ops_delete'),
    ).toBe(true);

    await user.type(screen.getByLabelText('标题'), '深夜加班速食测评');
    await user.type(screen.getByLabelText('切入角度'), '只看配料表前三位');
    await user.click(screen.getByRole('button', { name: '保存' }));

    await waitFor(() => {
      const upserts = mocks.invoke.mock.calls
        .filter(([cmd]) => cmd === 'cmd_ops_upsert')
        .map(([, args]) => (args as { item: Record<string, unknown> }).item);
      expect(upserts.map((u) => u.kind)).toEqual(['run', 'topic']);
      expect(upserts[1].runId).toBe('run-next');
    });
  });
});
