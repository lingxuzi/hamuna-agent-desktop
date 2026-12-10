import { expect, it, vi } from 'vitest';
import { readWithIdleTimeout, StreamIdleTimeoutError } from './stream-idle';

function readerOf(chunks: Uint8Array[], stallForever = false): ReadableStreamDefaultReader<Uint8Array> {
  return new ReadableStream<Uint8Array>({
    pull(controller) {
      if (chunks.length > 0) controller.enqueue(chunks.shift()!);
      else if (!stallForever) controller.close();
      // stallForever: 永远不 settle，模拟上游静默（TCP 没断但不再回字节）
    },
  }).getReader();
}

it('上游静默时按 idleMs 超时，并先执行 onIdle 释放上游', async () => {
  const onIdle = vi.fn();
  const startedAt = Date.now();
  await expect(readWithIdleTimeout(readerOf([], true), 20, onIdle)).rejects.toBeInstanceOf(StreamIdleTimeoutError);
  expect(onIdle).toHaveBeenCalledTimes(1);
  expect(Date.now() - startedAt).toBeLessThan(1000);
});

it('有数据时正常返回，不触发 onIdle，也不残留计时器', async () => {
  const onIdle = vi.fn();
  const reader = readerOf([new Uint8Array([1])]);
  const first = await readWithIdleTimeout(reader, 20, onIdle);
  expect(first.done).toBe(false);
  expect(first.value).toEqual(new Uint8Array([1]));
  // 下一次读是正常 EOF，同样不该触发 onIdle
  const second = await readWithIdleTimeout(reader, 20, onIdle);
  expect(second.done).toBe(true);
  expect(onIdle).not.toHaveBeenCalled();
});
