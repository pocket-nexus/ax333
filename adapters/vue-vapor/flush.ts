// Synchronous frame flush bridge for Vue Vapor's microtask scheduler.
let flush: (() => void) | undefined;
export function installVueFrameFlush(callback: () => void): void {
  flush = callback;
}
export function flushVueUpdates(): void {
  flush?.();
}
