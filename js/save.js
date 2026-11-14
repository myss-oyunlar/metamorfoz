// Game data persisted in the browser's localStorage.
// On file:// pages, Chrome and Edge keep one shared store for all local files, so every key
// is prefixed to keep this game's data apart from other local pages.
const Save = (() => {
  const prefix = 'adini_sonra_koyariz.';

  function load(key, fallback) {
    try {
      const raw = localStorage.getItem(prefix + key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch {
      return fallback;
    }
  }

  function store(key, value) {
    try {
      localStorage.setItem(prefix + key, JSON.stringify(value));
    } catch {
      // Storage can be blocked (private window, disabled site data); the game still runs.
    }
  }

  return { load, store };
})();
