// M-07 存档与试玩记录（localStorage 不可用时降级为内存态，不阻断游戏）
export const SAVE_KEY = "xunxing.save.v1";
export const LOG_KEY = "xunxing.playlog.v1";
export const SAVE_VERSION = 1;
export const MAX_LOG_ENTRIES = 50;

function makeMemoryBackend() {
  const mem = new Map();
  return {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => {
      mem.set(k, String(v));
    },
    removeItem: (k) => {
      mem.delete(k);
    },
  };
}

/**
 * @param {object|null} backend 类似 localStorage 的对象（getItem/setItem/removeItem）
 */
export function createStorage(backend) {
  const memory = makeMemoryBackend();
  let degraded = false;
  let warning = null;
  let active = backend || null;

  // 探测可用性（隐私模式或配额满时立即降级）
  if (active) {
    try {
      const probe = "__xunxing_probe__";
      active.setItem(probe, "1");
      if (active.getItem(probe) !== "1") throw new Error("probe mismatch");
      active.removeItem(probe);
    } catch (e) {
      degraded = true;
      warning = "本地存档不可用，已降级为内存态，本局关闭页面后不保留。";
      active = null;
    }
  } else {
    degraded = true;
    warning = "本地存档不可用，已降级为内存态，本局关闭页面后不保留。";
  }

  function degrade() {
    degraded = true;
    warning = "本地存档写入失败，已降级为内存态，本局关闭页面后不保留。";
    active = null;
  }

  function read(key) {
    try {
      const raw = (active || memory).getItem(key);
      return raw;
    } catch (e) {
      return memory.getItem(key);
    }
  }

  function write(key, value) {
    if (active) {
      try {
        active.setItem(key, value);
        return { ok: true };
      } catch (e) {
        degrade();
      }
    }
    memory.setItem(key, value);
    return { ok: false, code: "E-006" };
  }

  function remove(key) {
    try {
      (active || memory).removeItem(key);
    } catch (e) {
      memory.removeItem(key);
    }
  }

  // 按姓分键：xunxing.save.v1（旧档／无参）与 xunxing.save.v1.<packId>（八姓各存一册）
  function keyFor(packId) {
    return packId ? `${SAVE_KEY}.${packId}` : SAVE_KEY;
  }

  return {
    get degraded() {
      return degraded;
    },
    get warning() {
      return warning;
    },

    /** 保存进度；传入 packId 则按姓分键存储；写入失败抛出以外的情形返回 {ok, code:'E-006'} 并转内存态 */
    saveProgress(snapshot, packId) {
      let raw;
      try {
        raw = JSON.stringify(snapshot);
      } catch (e) {
        return { ok: false, code: "E-006" };
      }
      if (raw.length > 64 * 1024) {
        // 单局存档体积上限（§8 性能约束）；超限时丢去 seasonLog 的中间态
        try {
          const slim = { ...snapshot, seasonLog: [], historyLog: [] };
          raw = JSON.stringify(slim);
        } catch (e) {
          return { ok: false, code: "E-006" };
        }
      }
      const res = write(keyFor(packId), raw);
      return res.ok ? { ok: true } : { ok: false, code: "E-006" };
    },

    /** 读取进度：版本不匹配或损坏返回 {data:null, error:{code:'E-004'}} 并清除旧档 */
    loadProgress(packId) {
      const key = keyFor(packId);
      let raw = read(key);
      // 陈姓旧档兼容：无分姓键时回落到旧单键
      if ((raw === null || raw === undefined) && packId === "chen") raw = read(SAVE_KEY);
      if (raw === null || raw === undefined) return { data: null, error: null };
      let data;
      try {
        data = JSON.parse(raw);
      } catch (e) {
        remove(key);
        if (packId === "chen") remove(SAVE_KEY);
        return { data: null, error: { code: "E-004", message: "存档已损坏，已安全重置" } };
      }
      if (!data || data.version !== SAVE_VERSION) {
        remove(key);
        if (packId === "chen") remove(SAVE_KEY);
        return {
          data: null,
          error: { code: "E-004", message: `存档版本 ${String(data && data.version)} 不兼容，已安全重置` },
        };
      }
      return { data, error: null };
    },

    clearProgress(packId) {
      remove(keyFor(packId));
      if (packId === "chen") remove(SAVE_KEY);
    },

    loadPlayLog() {
      const raw = read(LOG_KEY);
      if (!raw) return [];
      try {
        const arr = JSON.parse(raw);
        return Array.isArray(arr) ? arr : [];
      } catch (e) {
        remove(LOG_KEY);
        return [];
      }
    },

    /** 追加一条试玩记录，返回 {ok, entries, code?}；写入失败仍保留在内存 */
    appendPlayLog(entry) {
      const entries = createStorageLoad(active, memory, LOG_KEY);
      entries.push(entry);
      while (entries.length > MAX_LOG_ENTRIES) entries.shift();
      const res = write(LOG_KEY, JSON.stringify(entries));
      return res.ok ? { ok: true, entries } : { ok: false, code: "E-006", entries };
    },

    clearPlayLog() {
      remove(LOG_KEY);
    },
  };
}

function createStorageLoad(active, memory, key) {
  let raw = null;
  try {
    raw = (active || memory).getItem(key);
  } catch (e) {
    raw = memory.getItem(key);
  }
  if (!raw) return [];
  try {
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch (e) {
    return [];
  }
}

/** 浏览器默认存档（优先 localStorage；访问被禁时用内存态） */
export function createBrowserStorage() {
  let ls = null;
  try {
    ls = globalThis.localStorage || null;
  } catch (e) {
    ls = null;
  }
  return createStorage(ls);
}
