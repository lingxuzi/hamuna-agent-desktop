/**
 * 流式响应空闲超时。
 *
 * 2026-12-10 事故：上游连接静默（TCP 没断、但不再回任何字节），bridge 在
 * "响应头已到、body 不再来数据" 这个阶段没有任何边界。turn 一直挂到 10 分钟
 * 看门狗，期间死连接留在 undici 连接池里继续重传，后续请求复用它继续卡。
 *
 * 规则：`idleMs` 内没有收到任何上游字节 = 判定超时 → 调用方 abort 上游
 * （释放 socket）→ 下游流报错 → 交给 SDK 既有重试。首字节前和流中途同一套。
 */
export const STREAM_IDLE_TIMEOUT_MS = 20_000;

export class StreamIdleTimeoutError extends Error {
  constructor(idleMs: number) {
    super(`Upstream stream idle for ${idleMs}ms`);
    this.name = 'StreamIdleTimeoutError';
  }
}

/**
 * 带空闲上限的 `reader.read()`。每次调用重新计时，收到数据即取消计时。
 * 超时先执行 `onIdle()`（abort 上游，让连接被销毁而不是留在池里），再 reject
 * `StreamIdleTimeoutError`，让调用方走错误路径而不是永远 pending。
 */
export function readWithIdleTimeout<T>(
  reader: ReadableStreamDefaultReader<T>,
  idleMs: number,
  onIdle: () => void,
): Promise<ReadableStreamReadResult<T>> {
  return new Promise<ReadableStreamReadResult<T>>((resolve, reject) => {
    const timer = setTimeout(() => {
      try { onIdle(); } catch { /* ignore */ }
      reject(new StreamIdleTimeoutError(idleMs));
    }, idleMs);
    reader.read().then(
      (result) => { clearTimeout(timer); resolve(result); },
      (err) => { clearTimeout(timer); reject(err); },
    );
  });
}
