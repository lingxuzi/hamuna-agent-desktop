// 台账列表的共用件：搜索框 + 分段筛选 + 分页（「加载更多」）。
//
// 线索 120 条、爆款 40 张、选题/素材几十条时，整页平铺到底既长又没有入口缩小范围
// —— 这三处各自实现一遍会漂移，所以搜索/筛选/分页的状态与样式收在这里一份。

import { useState } from 'react';
import { Search } from 'lucide-react';
import { useTranslation } from 'react-i18next';

/** 一次露出多少条；「加载更多」按这个数追加。 */
export const OPS_LIST_PAGE = 12;

export interface OpsListFilterOption<K extends string> {
  key: K;
  label: string;
  count?: number;
}

/** 只露出前 N 页。`resetKey`（筛选/搜索词）一变就回到第一页。 */
export function useOpsListPage<T>(items: readonly T[], pageSize: number, resetKey: string) {
  // resetKey 变了就当回到第一页：用 state 里记的 key 派生，不开 effect 回写
  // （effect 里 setState 会级联渲染，react-hooks/set-state-in-effect 也会拦）。
  const [state, setState] = useState({ key: resetKey, pages: 1 });
  const pages = state.key === resetKey ? state.pages : 1;
  const limit = pages * pageSize;
  const visible = items.slice(0, limit);
  return {
    visible,
    total: items.length,
    remaining: Math.max(0, items.length - limit),
    more: () => setState({ key: resetKey, pages: pages + 1 }),
  };
}

export function OpsListTools<K extends string>({
  query,
  onQuery,
  searchPlaceholder,
  filters,
  activeFilter,
  onFilter,
  filterLabel,
  shown,
  total,
}: {
  query: string;
  onQuery: (value: string) => void;
  searchPlaceholder: string;
  filters?: Array<OpsListFilterOption<K>>;
  activeFilter?: K;
  onFilter?: (key: K) => void;
  filterLabel?: string;
  shown: number;
  total: number;
}) {
  const { t } = useTranslation('chat');
  return (
    <div className="ops-list-tools">
      <label className="ops-search">
        <Search size={14} aria-hidden="true" />
        <input
          className="ops-input"
          type="search"
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          placeholder={searchPlaceholder}
          aria-label={searchPlaceholder}
        />
      </label>
      {filters && filters.length > 0 && onFilter && (
        <div className="ops-seg ops-list-seg" role="group" aria-label={filterLabel}>
          {filters.map((item) => (
            <button
              key={item.key}
              type="button"
              aria-pressed={activeFilter === item.key}
              onClick={() => onFilter(item.key)}
            >
              {item.label}
              {typeof item.count === 'number' && <small>{item.count}</small>}
            </button>
          ))}
        </div>
      )}
      <span className="ops-list-count" aria-live="polite">
        {t('ops.list.count', { shown, total })}
      </span>
    </div>
  );
}

export function OpsListMore({ remaining, onMore }: { remaining: number; onMore: () => void }) {
  const { t } = useTranslation('chat');
  if (remaining <= 0) return null;
  return (
    <div className="ops-list-more">
      <button type="button" className="ops-act sm" onClick={onMore}>
        {t('ops.list.more', { count: remaining })}
      </button>
    </div>
  );
}

/** 大小写不敏感的包含判断；空搜索词恒真。 */
export function opsListMatches(haystack: string, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return haystack.toLowerCase().includes(q);
}
