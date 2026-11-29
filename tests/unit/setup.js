// Node 25+ ships its own global `localStorage` and `sessionStorage` (Web
// Storage). Without `--localstorage-file` they are undefined, and they sit on
// the global before Vitest's jsdom environment loads, so jsdom's working
// storage never replaces them. Every test that touched `localStorage` then
// threw "Cannot read properties of undefined". Point both globals back at the
// jsdom window's storage. Harmless on Node 22 and 24, where they already are.
for (const name of ['localStorage', 'sessionStorage']) {
  Object.defineProperty(globalThis, name, {
    configurable: true,
    get: () => globalThis.jsdom.window[name],
  })
}
