/**
 * Store.js — 统一数据存储层
 *
 * 存储优先级：IndexedDB → localStorage → data.js
 * IndexedDB 用于存储大容量数据（含 base64 图片），localStorage 作为快速回退
 * 管理面板编辑后保存到 IndexedDB，网站页面读取时优先 IndexedDB
 */
var Store = (function () {
  var DB_NAME = "portfolio_db";
  var DB_VERSION = 1;
  var STORE_NAME = "kv";
  var DATA_KEY = "siteData";

  // ===== IndexedDB 基础操作 =====
  function openDB() {
    return new Promise(function (resolve, reject) {
      if (!window.indexedDB) { reject(new Error("IndexedDB not supported")); return; }
      var req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = function (e) {
        var db = e.target.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = function (e) { resolve(e.target.result); };
      req.onerror = function (e) { reject(e.target.error); };
    });
  }

  function idbGet(key) {
    return openDB().then(function (db) {
      return new Promise(function (resolve) {
        var tx = db.transaction(STORE_NAME, "readonly");
        var req = tx.objectStore(STORE_NAME).get(key);
        req.onsuccess = function (e) { resolve(e.target.result || null); };
        req.onerror = function () { resolve(null); };
      });
    }).catch(function () { return null; });
  }

  function idbSet(key, value) {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(STORE_NAME, "readwrite");
        tx.objectStore(STORE_NAME).put(value, key);
        tx.oncomplete = function () { resolve(true); };
        tx.onerror = function (e) { reject(e.target.error); };
      });
    });
  }

  // ===== 数据迁移：补全新字段 =====
  function slugify(text) {
    if (!text) return "project";
    return text.toLowerCase().trim()
      .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, "-")
      .replace(/^-+|-+$/g, "") || "project";
  }

  function migrate(data) {
    if (!data) return data;
    if (!data.recentWorkTitle && data.recentWorkTitle !== "") data.recentWorkTitle = "recent work";
    if (!data.workSubtitle && data.workSubtitle !== "") data.workSubtitle = "";
    if (data.recentWork) {
      data.recentWork.forEach(function (item) {
        if (!item.id) item.id = slugify(item.title);
        if (!item.thumbnail && item.image) item.thumbnail = item.image;
        if (!item.thumbnail) item.thumbnail = "";
      });
    }
    if (data.projects) {
      data.projects.forEach(function (item, idx) {
        if (!item.id) item.id = slugify(item.title) + (idx > 0 ? "-" + idx : "");
        if (!item.thumbnail && item.image) item.thumbnail = item.image;
        if (!item.thumbnail) item.thumbnail = "";
        if (!item.tags || !Array.isArray(item.tags)) {
          item.tags = [];
          if (item.tag) item.tags.push(item.tag);
        }
        if (!item.tag && item.tag !== "") item.tag = "";
        if (!item.description) item.description = "";
        if (!item.gallery) item.gallery = [];
        if (!item.videos) item.videos = [];
        // 内容区块：如果旧数据没有 contentBlocks，从 description + videos + gallery 自动生成
        if (!item.contentBlocks || !Array.isArray(item.contentBlocks)) {
          item.contentBlocks = [];
          if (item.description) item.contentBlocks.push({ type: "text", text: item.description });
          if (item.videos && item.videos.length) {
            item.videos.forEach(function (v) {
              item.contentBlocks.push({ type: "video", videoType: v.type, src: v.src || "", title: v.title || "" });
            });
          }
          if (item.gallery && item.gallery.length) {
            item.gallery.forEach(function (src) {
              item.contentBlocks.push({ type: "image", src: src });
            });
          }
        }
      });
    }
    // About 页面
    if (!data.about) data.about = {};
    if (!data.about.title && data.about.title !== "") data.about.title = "About";
    if (!data.about.introCn) data.about.introCn = [];
    if (!data.about.introEn) data.about.introEn = [];
    if (!data.about.bodyExtra && data.about.bodyExtra !== "") data.about.bodyExtra = "";
    if (!data.about.portrait && data.about.portrait !== "") data.about.portrait = "";
    if (!data.about.skills) data.about.skills = [];
    if (!data.about.contact) data.about.contact = {};
    if (!data.about.contact.links) data.about.contact.links = [];
    return data;
  }

  // ===== 公开 API =====
  return {
    /**
     * 异步加载：IndexedDB → localStorage → data.js
     * 返回 Promise<data>
     */
    load: function () {
      return idbGet(DATA_KEY).then(function (data) {
        if (data) return migrate(data);
        // 回退到 localStorage
        try {
          var ls = localStorage.getItem("adminData");
          if (ls) return migrate(JSON.parse(ls));
        } catch (e) {}
        // 回退到 data.js
        if (typeof SITE_DATA !== "undefined") return migrate(JSON.parse(JSON.stringify(SITE_DATA)));
        return null;
      });
    },

    /**
     * 同步加载（即时，可能缺少 IndexedDB 中的最新编辑）
     * 用于页面首次渲染，避免空白闪烁
     */
    loadSync: function () {
      try {
        var ls = localStorage.getItem("adminData");
        if (ls) return migrate(JSON.parse(ls));
      } catch (e) {}
      if (typeof SITE_DATA !== "undefined") return migrate(JSON.parse(JSON.stringify(SITE_DATA)));
      return null;
    },

    /**
     * 保存到 IndexedDB（同时尝试写入 localStorage 作为备份）
     * 返回 Promise<boolean>
     */
    save: function (data) {
      // 先尝试 localStorage（小数据可行时作为快速备份）
      try {
        localStorage.setItem("adminData", JSON.stringify(data));
      } catch (e) {
        // localStorage 满了（图片太多），忽略——IndexedDB 会保存
      }
      // 保存到 IndexedDB
      return idbSet(DATA_KEY, data).then(function () { return true; }).catch(function (e) {
        console.warn("IndexedDB save failed:", e);
        return false;
      });
    },

    /**
     * 清除 IndexedDB 中的数据（恢复到 data.js 默认）
     */
    clear: function () {
      return openDB().then(function (db) {
        return new Promise(function (resolve) {
          var tx = db.transaction(STORE_NAME, "readwrite");
          tx.objectStore(STORE_NAME).delete(DATA_KEY);
          tx.oncomplete = function () { resolve(true); };
          tx.onerror = function () { resolve(false); };
        });
      }).catch(function () { return false; });
    },

    slugify: slugify,
    migrate: migrate
  };
})();
