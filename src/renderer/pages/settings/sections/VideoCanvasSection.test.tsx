/**
 * 设置页模型选择器的回归。
 *
 * 两个约束，都是「不报错、只有真机上看得出来」的：
 *  1. 展开列表里每个模型要带**积分消耗**和**平台说明** —— 以前只有名字，
 *     用户在设置页选模型时看不到价格，等于盲选。
 *  2. 关闭态触发器不能被说明撑高 —— 两个选择器并排，等高是硬约束。
 *     所以说明只进展开列表，触发器里只能有名字。
 */
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { i18n } from '@/i18n';
import { ToastProvider } from '@/components/Toast';
import { VideoCanvasSection } from './VideoCanvasSection';

const mocks = vi.hoisted(() => ({
  apiPostJson: vi.fn(),
}));

vi.mock('@/api/apiFetch', () => ({ apiPostJson: mocks.apiPostJson }));
vi.mock('@/utils/openExternal', () => ({ openExternal: vi.fn() }));
// 正式安装包永远有构建期地址；这里给一个，让连接态分支可测。
vi.mock('@/config/videoCanvasEndpoint', () => ({
  defaultVideoCanvasUrl: () => 'https://canvas.example.com',
}));

const CONNECTED = {
  connected: true,
  status: 'connected',
  baseUrl: 'https://canvas.example.com',
  imageModel: null,
  videoModel: null,
};

const IMAGE_MODELS = [
  {
    key: 'flash',
    label: 'Flash',
    hint: '出图快，适合草稿',
    pricing: { billing: 'per_call', unit: 10 },
    capabilities: {},
  },
  {
    key: 'pro',
    label: 'Pro',
    hint: '细节最好',
    pricing: { billing: 'per_second', per_second: 2, tiers: [{ on: true, unit: 1 }] },
    capabilities: {},
  },
];

function route(imageModels: unknown[] = IMAGE_MODELS) {
  mocks.apiPostJson.mockImplementation(async (path: string) => {
    if (path.endsWith('/status')) return { success: true, data: CONNECTED };
    if (path.endsWith('/credits')) return { success: true, data: { available: 100 } };
    if (path.endsWith('/models')) return { success: true, data: imageModels };
    return { success: true };
  });
}

async function renderSection() {
  return render(
    <ToastProvider>
      <VideoCanvasSection />
    </ToastProvider>,
  );
}

/** 等模型拉到、选择器可点，再展开列表。 */
async function openImagePicker() {
  const trigger = await screen.findByRole('button', { name: '生图模型' });
  await waitFor(() => expect(trigger).toBeEnabled());
  await userEvent.click(trigger);
  return trigger;
}

beforeEach(async () => {
  mocks.apiPostJson.mockReset();
  await i18n.changeLanguage('zh-CN');
});

describe('VideoCanvasSection model picker', () => {
  it('shows credit cost and platform hint for every model in the list', async () => {
    route();
    await renderSection();

    const trigger = await openImagePicker();

    expect(await screen.findByText('出图快，适合草稿')).toBeInTheDocument();
    expect(screen.getByText('细节最好')).toBeInTheDocument();
    expect(screen.getByText('10 积分/次')).toBeInTheDocument();
    // 规格价更便宜 → 带「起」
    expect(screen.getByText('1 积分/秒起')).toBeInTheDocument();

    // 说明不能同时出现在关闭态触发器里：两个选择器并排，等高是硬约束。
    expect(trigger).not.toHaveTextContent('出图快，适合草稿');
  });

  it('keeps price out of the list when the platform has not configured one', async () => {
    route([{ key: 'plain', label: 'Plain', capabilities: {} }]);
    await renderSection();

    await openImagePicker();

    expect(await screen.findByText('Plain')).toBeInTheDocument();
    // 没配价格就不显示价格 —— 显示 0 会让用户以为免费。
    expect(screen.queryByText(/积分/)).not.toBeInTheDocument();
  });

  // 平台偶尔回 `{}`：以前会把 `undefined` 写进 credits，渲染侧 `toLocaleString()`
  // 直接把整页抛崩。拿不到数字就当这次没拿到，保留「—」。
  it('survives a credits response without a number', async () => {
    route();
    mocks.apiPostJson.mockImplementation(async (path: string) => {
      if (path.endsWith('/status')) return { success: true, data: CONNECTED };
      if (path.endsWith('/credits')) return { success: true, data: {} };
      if (path.endsWith('/models')) return { success: true, data: IMAGE_MODELS };
      return { success: true };
    });

    await renderSection();

    expect(await screen.findByText('可用额度')).toBeInTheDocument();
    expect(screen.getByText('—')).toBeInTheDocument();
  });
});
