import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { invoke } from '@tauri-apps/api/core';

import {
  SOCIAL_PLATFORMS,
  getSocialPlatform,
  loginCookieGroup,
  needsSelectorProbe,
  resolveLoginState,
  type SocialPlatformDefinition,
  type SocialPlatformId,
} from '../../../shared/socialPlatforms';
import type { OpsAccount, OpsLoginState } from '../../../shared/ops';
import { AccountDefaultsPanel } from './AccountDefaultsForm';
import { fullDate, platformLabel } from './opsFormat';
import { opsErrorMessage, opsUpsert } from './opsWrite';
import { useToastOptional } from '@/components/Toast';

// 与设置页同一套懒加载切分：这个面板拖着整套原生浏览器控制面，而运营台
// 本身不是应用启动的理由。
const LazyBrowserPanel = lazy(() => import('@/components/BrowserPanel'));

/** 一次登录最多等这么久：够走完短信 / 密码 + 验证码。 */
const LOGIN_TIMEOUT_MS = 5 * 60 * 1000;

/**
 * 多久问一次页面「登录元素在不在」。只有设了 `loggedInSelector` 的平台需要
 * （抖音：登录前后 URL 一模一样）。2s 远小于人扫码的节奏，不觉得卡；一次
 * `querySelector` 往返只有几百微秒。
 */
const LOGIN_POLL_MS = 2000;

/** 登录态色相。与 `.ops-chip` 的修饰类一一对应，不在此处写颜色。 */
const LOGIN_TONE: Record<OpsLoginState, string> = {
  success: 'good',
  expired: 'crit',
  unknown: 'mut',
};

/* ── 账号清单 ─────────────────────────────────────────── */

/** 共用微信登录的两个平台：左栏底部提示用。 */
const WX_PAIR: readonly SocialPlatformId[] = ['weixin-channels', 'wechat-mp'];

const DOT_TONE: Record<OpsLoginState, string> = {
  success: 'good',
  expired: 'bad',
  unknown: 'mut',
};

type AccFilter = 'all' | 'ready' | 'todo';

/** 登录卡里的提示图标（盾牌 / 链接 / 时钟 / 警示），全走 currentColor。 */
function AccIcon({ name }: { name: 'shield' | 'link' | 'clock' | 'alert' }) {
  const common = {
    width: 14,
    height: 14,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
  };
  if (name === 'shield') {
    return (
      <svg {...common}>
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      </svg>
    );
  }
  if (name === 'link') {
    return (
      <svg {...common}>
        <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
        <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
      </svg>
    );
  }
  if (name === 'clock') {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </svg>
    );
  }
  return (
    <svg {...common} width={16} height={16}>
      <circle cx="12" cy="12" r="10" />
      <path d="M12 8v4M12 16h.01" />
    </svg>
  );
}

export interface OpsAccountsProps {
  /** 工作区路径。账号台账就落在这个工作区里。 */
  workspace: string;
  /** 台账里的账号记录（可能一个都没有 —— 还没起过名、没登录过）。 */
  accounts: OpsAccount[];
  /** 点「去登录 / 重新登录」：父组件切到登录接管视图（或先弹确认）。 */
  onLogin: (platform: SocialPlatformId) => void;
  /** 已登录的平台在详情台里内联展开「开工默认」编辑器。冷启动登录向导
   *  只管登录，不传就只有登录面板。 */
  showDefaults?: boolean;
}

/**
 * 工作区账号页：左栏花名册 + 右栏账号详情台。
 *
 * 七个平台永远都在 —— 没账号不等于没这个平台，花名册本身就是「这个工作区
 * 要不要管这个平台」的入口。选中一个平台，右边看它的登录态、备注名和开工
 * 默认（登录完的平台），没登录就只看登录指引。
 *
 * 登录态是**缓存的确认**，不是实时状态：真正的权威是浏览器 cookie（每个工作区
 * 一套 profile，见 `src-tauri/src/browser_profile.rs`）。所以这里写的是
 * 「上次确认已登录」，不是一个保证。
 */
export function OpsAccounts({ workspace, accounts, onLogin, showDefaults = false }: OpsAccountsProps) {
  const { t, i18n } = useTranslation('chat');
  const toast = useToastOptional();
  const [filter, setFilter] = useState<AccFilter>('all');
  const [selectedId, setSelectedId] = useState<SocialPlatformId | null>(null);

  const byPlatform = useMemo(() => {
    const map = new Map<SocialPlatformId, OpsAccount>();
    for (const account of accounts) map.set(account.platform, account);
    return map;
  }, [accounts]);

  const signedIn = useMemo(
    () => accounts.filter((account) => account.loginState === 'success').length,
    [accounts],
  );

  const stateOf = (id: SocialPlatformId): OpsLoginState =>
    byPlatform.get(id)?.loginState ?? 'unknown';

  // 默认停在第一个已登录平台（右侧直接是有内容的详情台），全都没登录就停第一个。
  const selected =
    SOCIAL_PLATFORMS.find((p) => p.id === selectedId) ??
    SOCIAL_PLATFORMS.find((p) => stateOf(p.id) === 'success') ??
    SOCIAL_PLATFORMS[0];
  const selectedAccount = byPlatform.get(selected.id);
  const state: OpsLoginState = selectedAccount?.loginState ?? 'unknown';

  const visible = SOCIAL_PLATFORMS.filter((platform) => {
    if (filter === 'all') return true;
    const ok = stateOf(platform.id) === 'success';
    return filter === 'ready' ? ok : !ok;
  });

  const writeDisplayName = useCallback(
    async (platform: SocialPlatformId, displayName: string) => {
      try {
        await opsUpsert(workspace, { kind: 'account', platform, displayName });
      } catch (err) {
        toast?.error(t('ops.account.saveFailed', { message: opsErrorMessage(err) }));
      }
    },
    [workspace, toast, t],
  );

  const segCount = (key: AccFilter) =>
    key === 'all'
      ? SOCIAL_PLATFORMS.length
      : key === 'ready'
        ? signedIn
        : SOCIAL_PLATFORMS.length - signedIn;
  const segLabel: Record<AccFilter, string> = {
    all: t('ops.account.segAll', { n: segCount('all') }),
    ready: t('ops.account.segReady', { n: segCount('ready') }),
    todo: t('ops.account.segTodo', { n: segCount('todo') }),
  };

  const selectedName = platformLabel(t, selected.id);
  const sharedLogin = loginCookieGroup(getSocialPlatform(selected.id)).siblings.length > 0;

  return (
    <section className="ops-card ops-c-acc">
      <div className="ops-card-head">
        <h2>{t('ops.account.title')}</h2>
        <span className="ops-sp" />
        <span className="ops-meta">
          {t('ops.account.summary', { logged: signedIn, total: SOCIAL_PLATFORMS.length })}
        </span>
      </div>

      <div className="ops-acc-b">
        <aside className="ops-acc-list">
          <div className="ops-acc-seg" role="group" aria-label={t('ops.account.title')}>
            {(['all', 'ready', 'todo'] as const).map((key) => (
              <button
                key={key}
                type="button"
                className="ops-acc-seg-btn"
                data-on={filter === key ? '' : undefined}
                aria-pressed={filter === key}
                onClick={() => setFilter(key)}
              >
                {segLabel[key]}
              </button>
            ))}
          </div>

          <div className="ops-acc-items">
            {visible.map((platform) => {
              const account = byPlatform.get(platform.id);
              const rowState: OpsLoginState = account?.loginState ?? 'unknown';
              const name = platformLabel(t, platform.id);
              const sub = account?.displayName?.trim() || t(`ops.account.status.${rowState}`);
              return (
                <button
                  key={platform.id}
                  type="button"
                  className="ops-acc-row"
                  data-p={platform.id}
                  data-on={selected.id === platform.id ? '' : undefined}
                  aria-current={selected.id === platform.id ? 'true' : undefined}
                  onClick={() => setSelectedId(platform.id)}
                >
                  {/* 平台色块：与卡片列表里的 `.ops-lg` 同一枚组件，同一平台在
                      面板任何位置都是同一个颜色方块。 */}
                  <span className="ops-lg" data-p={platform.id} aria-hidden="true">
                    {platform.badge}
                  </span>
                  <span className="ops-acc-row-txt">
                    <span className="ops-acc-row-name">{name}</span>
                    <span className="ops-acc-row-sub">{sub}</span>
                  </span>
                  <span className={`ops-acc-dot ${DOT_TONE[rowState]}`} aria-hidden="true" />
                </button>
              );
            })}
          </div>

          <div className="ops-acc-wx">
            <div className="ops-acc-wx-top">
              {WX_PAIR.map((id) => {
                const p = getSocialPlatform(id);
                return (
                  <span
                    key={id}
                    className="ops-lg ops-acc-wx-lg"
                    data-p={id}
                    aria-hidden="true"
                  >
                    {p.badge}
                  </span>
                );
              })}
              <span className="ops-acc-wx-tag">
                <AccIcon name="link" />
                {t('ops.account.wxShared')}
              </span>
            </div>
            <p>{t('ops.account.wxNote')}</p>
          </div>
        </aside>

        <section className="ops-acc-detail">
          <header className="ops-acc-hero">
            <span
              className="ops-lg"
              data-p={selected.id}
              data-size="lg"
              aria-hidden="true"
            >
              {selected.badge}
            </span>
            <div className="ops-acc-hero-txt">
              <div className="ops-acc-hero-name">
                <h2>{selectedName}</h2>
                <span className={`ops-chip ${LOGIN_TONE[state]}`}>
                  {t(`ops.account.status.${state}`)}
                </span>
              </div>
              <input
                key={selected.id}
                className="ops-acc-alias"
                placeholder={t('ops.account.aliasPlaceholder')}
                defaultValue={selectedAccount?.displayName ?? ''}
                aria-label={t('ops.account.nameLabel', { platform: selectedName })}
                onBlur={(e) => {
                  const next = e.target.value.trim();
                  if (next === (selectedAccount?.displayName ?? '')) return;
                  void writeDisplayName(selected.id, next);
                }}
              />
            </div>
            <div className="ops-acc-hero-meta">
              <span>
                {selectedAccount?.lastCheckedAt
                  ? t('ops.account.lastChecked', {
                      date: fullDate(selectedAccount.lastCheckedAt, i18n.language),
                    })
                  : t('ops.account.neverChecked')}
              </span>
              <span>{t('ops.account.scopeHint')}</span>
            </div>
            {state !== 'unknown' && (
              <div className="ops-acc-hero-acts">
                <button
                  type="button"
                  className="ops-acc-act"
                  onClick={() => onLogin(selected.id)}
                >
                  {t('ops.account.relogin')}
                </button>
              </div>
            )}
          </header>

          {state === 'success' ? (
            showDefaults && (
              <AccountDefaultsPanel
                key={selected.id}
                workspace={workspace}
                platform={selected.id}
                account={selectedAccount}
              />
            )
          ) : (
            <div className="ops-acc-login">
              {state === 'expired' && (
                <div className="ops-acc-banner" role="status">
                  <AccIcon name="alert" />
                  <span>{t('ops.account.expiredBanner')}</span>
                </div>
              )}
              <div className="ops-acc-login-hero">
                <span
                  className="ops-lg"
                  data-p={selected.id}
                  data-size="lg"
                  aria-hidden="true"
                >
                  {selected.badge}
                </span>
                <div className="ops-acc-login-txt">
                  <h3>
                    {state === 'expired'
                      ? t('ops.account.reloginHeroTitle', { platform: selectedName })
                      : t('ops.account.loginHeroTitle', { platform: selectedName })}
                  </h3>
                  <p>{t('ops.account.loginHeroHint')}</p>
                </div>
                <button
                  type="button"
                  className="ops-acc-act"
                  data-tone="solid"
                  data-size="lg"
                  onClick={() => onLogin(selected.id)}
                >
                  {state === 'expired'
                    ? t('ops.account.reloginConfirm')
                    : t('ops.account.login')}
                </button>
              </div>
              <div className="ops-acc-tips">
                <div className="ops-acc-tip">
                  <span className="ops-acc-tip-ic">
                    <AccIcon name="shield" />
                  </span>
                  <span>{t('ops.account.tipIsolated')}</span>
                </div>
                {sharedLogin ? (
                  <div className="ops-acc-tip">
                    <span className="ops-acc-tip-ic">
                      <AccIcon name="link" />
                    </span>
                    <span>{t('ops.account.tipWxShared')}</span>
                  </div>
                ) : (
                  <div className="ops-acc-tip">
                    <span className="ops-acc-tip-ic">
                      <AccIcon name="clock" />
                    </span>
                    <span>{t('ops.account.tipDefaults')}</span>
                  </div>
                )}
              </div>
              {showDefaults && (
                <div className="ops-acc-locked">
                  <span>{t('ops.account.lockedTitle')}</span>
                  <span>{t('ops.account.lockedHint')}</span>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </section>
  );
}

/* ── 登录接管 ─────────────────────────────────────────── */

export interface OpsAccountLoginProps {
  workspace: string;
  platform: SocialPlatformDefinition;
  /**
   * 重新登录：要清空的 cookie 域。给了 = 这是「重新登录」，接管后先清登录态、
   * 再重新打开登录页；不给 = 第一次登录，页面原样打开。
   *
   * **为什么必须清**：cookie 还在 jar 里时，登录探针一个 tick 内就判成功 ——
   * 用户点了「重新登录」，面板立刻自己关掉，还把 `loginState: 'success'`
   * 写回台账。台账从此记录着一场没发生的登录，比什么都不做更坏。
   */
  reloginDomains?: string[];
  /**
   * cookie 清完了。父组件据此改台账：本人 + 受牵连的兄弟平台都变成「已失效」。
   *
   * 返回 Promise 时会被等待 —— 台账必须先落定，探测才能开始，否则「已退出」
   * 可能盖在「登录成功」上面。
   */
  onReloginCleared?: () => void | Promise<void>;
  /** 退出接管：回账号清单。 */
  onClose: () => void;
}

/**
 * 登录接管：整个运营台面板让给浏览器。
 *
 * **为什么是接管而不是内联小卡**：原生 webview 是 OS 级浮层，位置来自
 * `getBoundingClientRect`，CSS 的 `overflow: hidden` 裁不到它。内联小卡一旦
 * 比可视区高，webview 就会浮到面板外面去盖住别的东西。接管让浏览器容器正好
 * 填满面板，矩形就落在面板里。
 *
 * **为什么带 workspace 不带 sessionId**：带 workspace 走的是这个工作区自己的
 * 浏览器 profile（cookie 与该工作区的聊天浏览器面板通用，所以用户在那边登录
 * 过这里也是登录态）；不带 sessionId 意味着这个浏览器**不归任何聊天会话**，
 * Agent 的 `hamuna browser` 摸不到它 —— 登录页不该被 Agent 拿去打字。
 */
export function OpsAccountLogin({
  workspace,
  platform,
  reloginDomains,
  onReloginCleared,
  onClose,
}: OpsAccountLoginProps) {
  const { t } = useTranslation('chat');
  const toast = useToastOptional();
  const [browserAlive, setBrowserAlive] = useState(false);
  /**
   * 「可以开始判登录了」没？
   *
   * 重新登录时它要等 cookie 清完、登录页重开之后才为真。在那之前到达的
   * URL / DOM 读数都还带着**旧会话**的痕迹 —— 判出来的「已登录」是上一场
   * 会话的残留，正是「重新登录点了等于没点」的根因。
   *
   * 由 props 派生而不是 effect 里 set：第一次登录（没有 `reloginDomains`）
   * 从第一帧就该是就绪的，多绕一圈 effect 只会多一帧「未就绪」。
   */
  const needsRelogin = Boolean(reloginDomains?.length);
  const [reloginCleared, setReloginCleared] = useState(false);
  const ready = !needsRelogin || reloginCleared;
  const readyRef = useRef(ready);
  useEffect(() => {
    readyRef.current = ready;
  }, [ready]);
  /** 清 cookie 只做一次：依赖里混着 `t` 之类的会变的值，靠它挡住重复执行。 */
  const reloginStartedRef = useRef(false);

  // 页面当前 URL。只给选择器判定的平台用（免得探针在非 http 页面上报成功），
  // 也不能进 state —— 每次导航都重渲染整个接管视图没必要。
  const currentUrlRef = useRef('');

  // 回调与入参放进 ref：父组件每次渲染都给出新函数，而下面的「清 cookie」
  // effect 只该跑一次。ref 让 effect 的依赖保持稳定。
  const reloginDomainsRef = useRef(reloginDomains);
  const onReloginClearedRef = useRef(onReloginCleared);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    reloginDomainsRef.current = reloginDomains;
    onReloginClearedRef.current = onReloginCleared;
    onCloseRef.current = onClose;
  });

  const writeLoginState = useCallback(
    async (loginState: OpsLoginState) => {
      try {
        await opsUpsert(workspace, {
          kind: 'account',
          platform: platform.id,
          loginState,
          // 与 Rust 的 `now_iso()` 同一个格式（ISO 8601，毫秒，Z）。
          lastCheckedAt: new Date().toISOString(),
        });
      } catch (err) {
        toast?.error(t('ops.account.saveFailed', { message: opsErrorMessage(err) }));
      }
    },
    [workspace, platform.id, toast, t],
  );

  const finishLogin = useCallback(() => {
    onClose();
    void writeLoginState('success');
    toast?.success(t('ops.account.loginSuccess', { platform: platformLabel(t, platform.id) }));
  }, [onClose, writeLoginState, toast, t, platform.id]);

  // URL 驱动的平台走这里。Rust 在 `on_navigation` 与 `on_page_load` 两处都发
  // `browser:url-changed`，所以登录后的跳转一提交就被抓到，不用等控制台加载
  // 完。抖音永远进不到这个分支 —— 见下面的轮询。
  const handleUrlChange = useCallback(
    (url: string) => {
      currentUrlRef.current = url;
      // 重新登录时，cookie 清完之前到达的 URL 一律不看：那时的页面还带着
      // 旧会话，判出来的「已登录」不是这一场登录的结果。
      if (!readyRef.current) return;
      if (needsSelectorProbe(platform)) return;
      if (!resolveLoginState(platform, { url })) return;
      finishLogin();
    },
    [platform, finishLogin],
  );

  /**
   * 重新登录：先清登录态，再重新打开登录页。
   *
   * **顺序不能反**。清 cookie 必须等 webview 建起来（jar 在那儿），探测必须
   * 等清完 —— 中间这段就是 `ready` 的职责。
   *
   * 清完还要**再导航一次登录页**：光清 cookie 不够，当前页面还是上一场会话
   * 渲染出来的创作者后台，用户看到的是「已经登录的后台」，没有二维码可扫。
   */
  useEffect(() => {
    if (!browserAlive || !needsRelogin || reloginCleared) return;
    if (reloginStartedRef.current) return;
    reloginStartedRef.current = true;

    const domains = reloginDomainsRef.current ?? [];
    const tabId = `ops-login-${platform.id}`;
    // 清掉之前记下的 URL：那是上一场会话的页面，拿它判登录就是判错。
    currentUrlRef.current = '';
    void (async () => {
      try {
        await invoke('cmd_browser_clear_login_cookies', { tabId, domains });
        await invoke('cmd_browser_navigate', { tabId, url: platform.loginUrl });
        // 台账先落定（「已退出」），探测才开始 —— 反过来的话，「已退出」可能
        // 盖在「登录成功」上面，台账最后记的是没发生过的那一场。
        await onReloginClearedRef.current?.();
        setReloginCleared(true);
      } catch (err) {
        // 清不掉就别让人白扫一次码：会话还在，退回账号清单，台账原样不动
        // （说「已退出」而其实没退出，比不说更糟）。
        console.error('[ops] 重新登录：清理登录态失败', err);
        toast?.error(t('ops.account.reloginFailed', { message: opsErrorMessage(err) }));
        onCloseRef.current();
      }
    })();
  }, [browserAlive, needsRelogin, reloginCleared, platform.id, platform.loginUrl, toast, t]);

  // 补一下 ready 之前被丢掉的那个 URL。清 cookie + 重开登录页 + 写台账这段
  // 里页面可能已经跳到了工作台，那条 `browser:url-changed` 被上面的门挡掉了；
  // 不回头看一次，这次登录就会永远等不到下一个事件。
  useEffect(() => {
    if (!ready) return;
    if (needsSelectorProbe(platform)) return;
    if (!currentUrlRef.current) return;
    if (resolveLoginState(platform, { url: currentUrlRef.current })) finishLogin();
  }, [ready, platform, finishLogin]);

  // 选择器驱动的平台：抖音扫码前后 URL 一模一样，没有事件可听。问两样东西：
  //
  // 1. **cookie**（权威）。登录态的权威是浏览器 cookie，登录成功那一刻 cookie
  //    已经写进 jar，而页面正在导航（`/` → `/creator-micro/home`）—— DOM 探针
  //    在被销毁的上下文里会抛，读回来的 `false` 与「没登录」分不开。抖音的
  //    `sessionid` 还是 HttpOnly 的，`document.cookie` 根本看不到它。
  // 2. **DOM**（兜底）。cookie 还没种下时用登录后元素 + 登录墙消失这对手性
  //    信号（Easel 的 `douyin_publish.py` 判的是同一对）。
  useEffect(() => {
    // `ready` 之前不开探针：重新登录时那会儿 jar 里还留着旧会话，
    // 探针会立刻读到上一场登录的 cookie。
    if (!ready) return;
    if (!needsSelectorProbe(platform)) return;

    const tabId = `ops-login-${platform.id}`;
    let stopped = false;
    let timer: number | undefined;

    const probe = async () => {
      try {
        // cookie 优先：命中就是登录成功，直接收工。
        if (platform.loggedInCookieNames?.length) {
          const found = await invoke<string[]>('cmd_browser_cookie_names', {
            tabId,
            url: platform.loginUrl,
            names: platform.loggedInCookieNames,
          });
          if (stopped) return;
          if (found.length > 0) {
            stopped = true;
            finishLogin();
            return;
          }
        }

        const loggedInVisible = await invoke<boolean>('cmd_browser_query_visible', {
          tabId,
          selector: platform.loggedInSelector,
        });
        if (stopped) return;
        let loggedOutVisible = false;
        if (platform.loggedOutSelector) {
          loggedOutVisible = await invoke<boolean>('cmd_browser_query_visible', {
            tabId,
            selector: platform.loggedOutSelector,
          });
          if (stopped) return;
        }
        if (
          resolveLoginState(platform, {
            url: currentUrlRef.current,
            loggedInVisible,
            loggedOutVisible,
          })
        ) {
          stopped = true;
          finishLogin();
          return;
        }
      } catch (err) {
        // webview 还在启动 / 正在导航：正在被替换的上下文里 `querySelectorAll`
        // 会抛。继续问。
        //
        // 但**不能把失败吞掉** —— 2026-11 那次「登录成功却一直停在创作者中心」
        // 就是被这里的空 `catch {}` 变成完全不可见的：判定永远不成立，界面上
        // 只表现为「用户没扫码成功」。日志走 renderer 的 console 通道，
        // 会落进统一日志。
        console.warn('[ops] 登录探针失败，继续重试', err);
      }
      if (!stopped) timer = window.setTimeout(probe, LOGIN_POLL_MS);
    };

    // 立刻问一次，而不是先等一个轮询周期：用户可能本来就是已登录态（重新
    // 接管一个已登录的平台），没必要让他对着创作者中心白等 2 秒。
    void probe();
    return () => {
      stopped = true;
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [ready, platform, finishLogin]);

  // 超时作废：写「已失效」而不是留着「已登录」。留着的后果是 Agent 拿着一份
  // 过期的确认去发布，发布到一半才发现要重新登录。
  useEffect(() => {
    const timer = window.setTimeout(() => {
      onClose();
      void writeLoginState('expired');
      toast?.error(t('ops.account.loginTimeout'));
    }, LOGIN_TIMEOUT_MS);
    return () => window.clearTimeout(timer);
  }, [onClose, writeLoginState, toast, t]);

  return (
    <div className="ops-takeover">
      <div className="ops-takeover-head">
        <span className="ops-takeover-title">
          {t('ops.account.loginTitle', { platform: platformLabel(t, platform.id) })}
        </span>
        <span className="ops-takeover-hint">{t('ops.account.loginHint')}</span>
      </div>

      <div className="ops-takeover-web">
        <Suspense fallback={null}>
          <LazyBrowserPanel
            // 按平台重挂：Rust 用 tabId 给原生 webview 建索引，同一个 id 还活着
            // 时再建一次会被拒。
            key={platform.id}
            tabId={`ops-login-${platform.id}`}
            url={platform.loginUrl}
            // 这个工作区自己的浏览器 profile：登录态因此只在本工作区有效。
            workspace={workspace}
            isVisible
            isDraggingSplit={false}
            // 一次只开一个页面：下面的探针问的是「这个属主选中的那个标签」，
            // 多开一个标签会把选择权从登录页上抢走，探针就永远看不到登录态。
            singleTab
            onBrowserCreated={() => setBrowserAlive(true)}
            onCreateFailed={onClose}
            onClose={onClose}
            onUrlChange={handleUrlChange}
          />
        </Suspense>
      </div>
    </div>
  );
}
