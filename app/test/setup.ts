import "@testing-library/jest-dom/vitest";

// Node 26+ exposes an experimental global localStorage that can be undefined
// without --localstorage-file, shadowing jsdom's Storage implementation.
if (
  typeof window !== "undefined" &&
  typeof window.localStorage?.setItem !== "function"
) {
  const store = new Map<string, string>();
  const mockStorage: Storage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(String(key), String(value));
    },
  };
  Object.defineProperty(window, "localStorage", {
    configurable: true,
    value: mockStorage,
  });
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: mockStorage,
  });
}
