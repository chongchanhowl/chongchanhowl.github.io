/**
 * zip.js — 零依赖 ZIP 打包器（纯前端，使用浏览器原生 Blob / TextEncoder）
 *
 * 采用 ZIP "stored"（不压缩）模式：图片/视频本身已压缩，直接存储最稳妥，
 * 且无需引入任何第三方库。对任意二进制/文本文件生成标准 .zip 文件。
 *
 * 用法（浏览器）：
 *   var blob = window.buildZip([{ name: "data.js", data: Uint8Array }, ...]);
 *   // blob 可直接用 URL.createObjectURL 下载
 *
 * 用法（Node）：
 *   var { buildZip } = require("./zip.js");
 */
(function (global) {
  "use strict";

  // ===== CRC32 表与计算 =====
  var CRC_TABLE = (function () {
    var table = new Array(256);
    for (var n = 0; n < 256; n++) {
      var c = n;
      for (var k = 0; k < 8; k++) {
        c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      }
      table[n] = c >>> 0;
    }
    return table;
  })();

  function crc32(buf) {
    var crc = 0xFFFFFFFF;
    for (var i = 0; i < buf.length; i++) {
      crc = (crc >>> 8) ^ CRC_TABLE[(crc ^ buf[i]) & 0xFF];
    }
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }

  // ===== ZIP 构建 =====
  // files: [{ name: string, data: Uint8Array }]
  function buildZip(files) {
    var enc = new TextEncoder();
    var localParts = [];
    var centralParts = [];
    var offset = 0;

    for (var f = 0; f < files.length; f++) {
      var file = files[f];
      var nameBytes = enc.encode(file.name);
      var data = file.data;
      var crc = crc32(data);
      var size = data.length;

      // --- 本地文件头（30 字节） ---
      var lh = new Uint8Array(30);
      var dv = new DataView(lh.buffer);
      dv.setUint32(0, 0x04034b50, true);      // 本地文件头签名
      dv.setUint16(4, 20, true);              // 版本
      dv.setUint16(6, 0x0800, true);          // 通用标志：bit11=UTF-8 文件名
      dv.setUint16(8, 0, true);               // 压缩方法 0=stored
      dv.setUint16(10, 0, true);              // 修改时间
      dv.setUint16(12, 0, true);              // 修改日期
      dv.setUint32(14, crc, true);            // CRC32
      dv.setUint32(18, size, true);           // 压缩后大小
      dv.setUint32(22, size, true);           // 未压缩大小
      dv.setUint16(26, nameBytes.length, true); // 文件名长度（字节）
      dv.setUint16(28, 0, true);              // 扩展字段长度
      localParts.push(lh);
      localParts.push(nameBytes);
      localParts.push(data);

      // --- 中央目录头（46 字节） ---
      var ch = new Uint8Array(46);
      var cdv = new DataView(ch.buffer);
      cdv.setUint32(0, 0x02014b50, true);     // 中央目录头签名
      cdv.setUint16(4, 20, true);             // 版本（made by）
      cdv.setUint16(6, 20, true);             // 版本（needed）
      cdv.setUint16(8, 0x0800, true);         // 通用标志：UTF-8 文件名
      cdv.setUint16(10, 0, true);             // 压缩方法
      cdv.setUint16(12, 0, true);             // 时间
      cdv.setUint16(14, 0, true);             // 日期
      cdv.setUint32(16, crc, true);
      cdv.setUint32(20, size, true);
      cdv.setUint32(24, size, true);
      cdv.setUint16(28, nameBytes.length, true);
      cdv.setUint16(30, 0, true);             // 扩展字段
      cdv.setUint16(32, 0, true);             // 注释长度
      cdv.setUint16(34, 0, true);             // 磁盘编号
      cdv.setUint16(36, 0, true);             // 内部属性
      cdv.setUint32(38, 0, true);             // 外部属性
      cdv.setUint32(42, offset, true);        // 本地头偏移
      centralParts.push(ch);
      centralParts.push(nameBytes);

      offset += 30 + nameBytes.length + size;
    }

    // --- 中央目录总大小与偏移 ---
    var centralSize = 0;
    for (var c = 0; c < centralParts.length; c++) centralSize += centralParts[c].length;
    var centralOffset = offset;

    // --- 中央目录结束记录（22 字节） ---
    var eo = new Uint8Array(22);
    var edv = new DataView(eo.buffer);
    edv.setUint32(0, 0x06054b50, true);      // 结束签名
    edv.setUint16(4, 0, true);               // 当前磁盘
    edv.setUint16(6, 0, true);               // 起始磁盘
    edv.setUint16(8, files.length, true);    // 本磁盘文件数
    edv.setUint16(10, files.length, true);   // 总文件数
    edv.setUint32(12, centralSize, true);    // 中央目录大小
    edv.setUint32(16, centralOffset, true);  // 中央目录偏移
    edv.setUint16(20, 0, true);              // 注释长度

    var all = localParts.concat(centralParts, [eo]);
    return new Blob(all, { type: "application/zip" });
  }

  var api = { buildZip: buildZip, crc32: crc32 };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  } else {
    global.buildZip = buildZip;
  }
})(typeof window !== "undefined" ? window : this);
