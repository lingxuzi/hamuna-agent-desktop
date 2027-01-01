/**
 * setInterval that skips ticks while the window is hidden (minimized / behind
 * other apps) and fires once immediately when it becomes visible again.
 * Returns a stop function that clears both the timer and the listener.
 *
 * Use for polling whose only consumer is the visible UI; a hidden window
 * still gets every state update on the catch-up tick.
 */
export function startVisibleInterval(callback: () => void, ms: number): () => void {
  const timer = window.setInterval(() => {
    if (document.visibilityState === 'hidden') return;
    callback();
  }, ms);
  const onVisibilityChange = () => {
    if (document.visibilityState === 'visible') callback();
  };
  document.addEventListener('visibilitychange', onVisibilityChange);
  return () => {
    window.clearInterval(timer);
    document.removeEventListener('visibilitychange', onVisibilityChange);
  };
}
