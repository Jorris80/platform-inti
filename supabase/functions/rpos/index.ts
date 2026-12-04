// @ts-nocheck
// Retail POS · Edge Function "rpos" (Tahap 3) — build 3-20261204. JANGAN diedit tangan: dibangun ulang oleh build.py.
// Pasang: GitHub Actions "Deploy Edge Function rpos" (disarankan) atau  supabase functions deploy rpos --no-verify-jwt
// WAJIB: Verify JWT = OFF (toko online, struk & jadwal dipanggil tanpa login; aksi pengguna diperiksa sendiri di dalam).
import { createClient } from 'npm:@supabase/supabase-js@2';

/* Mesin Retail POS (kode .gs asli + shim + supa-api) untuk dijalankan di server. Satu instans per permintaan/toko. */
function createRpos(W) {
  var window = W, self = W, localStorage = W.localStorage, navigator = W.navigator, location = W.location, console = W.console;
/* Layanan Google Apps Script tiruan untuk browser (dipakai mesin Retail POS versi Supabase).
 * Tidak ada Spreadsheet di sini: lapisan data (Db.gs) diganti oleh mesin agar membaca data dari Supabase. */
(function (G) {
  // ---- SHA-256 & HMAC sinkron (byte array) ----
  var K = [0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
  function sha256(bytes) {
    var H = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19], l = bytes.length, m = bytes.slice(); m.push(0x80);
    while (m.length % 64 !== 56) m.push(0); var bl = l * 8; for (var i = 7; i >= 0; i--) m.push(i > 3 ? 0 : (bl >>> (i * 8)) & 0xff);
    var w = new Array(64);
    for (var o = 0; o < m.length; o += 64) {
      for (var t = 0; t < 16; t++) w[t] = (m[o + t * 4] << 24) | (m[o + t * 4 + 1] << 16) | (m[o + t * 4 + 2] << 8) | m[o + t * 4 + 3];
      for (t = 16; t < 64; t++) { var s0 = ror(w[t - 15], 7) ^ ror(w[t - 15], 18) ^ (w[t - 15] >>> 3), s1 = ror(w[t - 2], 17) ^ ror(w[t - 2], 19) ^ (w[t - 2] >>> 10); w[t] = (w[t - 16] + s0 + w[t - 7] + s1) | 0; }
      var a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
      for (t = 0; t < 64; t++) { var S1 = ror(e, 6) ^ ror(e, 11) ^ ror(e, 25), ch = (e & f) ^ (~e & g), t1 = (h + S1 + ch + K[t] + w[t]) | 0, S0 = ror(a, 2) ^ ror(a, 13) ^ ror(a, 22), mj = (a & b) ^ (a & c) ^ (b & c), t2 = (S0 + mj) | 0;
        h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0; }
      H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0; H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
    }
    var out = []; H.forEach(function (x) { out.push((x >>> 24) & 255, (x >>> 16) & 255, (x >>> 8) & 255, x & 255); }); return out;
  }
  function ror(x, n) { return (x >>> n) | (x << (32 - n)); }
  function utf8(s) { s = unescape(encodeURIComponent(String(s))); var a = []; for (var i = 0; i < s.length; i++) a.push(s.charCodeAt(i)); return a; }
  function fromUtf8(bytes) { var s = ''; bytes.forEach(function (b) { s += String.fromCharCode(b & 255); }); return decodeURIComponent(escape(s)); }
  function hmac(key, msg) { if (key.length > 64) key = sha256(key); while (key.length < 64) key = key.concat([0]); var ip = key.map(function (b) { return b ^ 0x36; }), op = key.map(function (b) { return b ^ 0x5c; }); return sha256(op.concat(sha256(ip.concat(msg)))); }
  function signed(a) { return a.map(function (b) { b = b & 255; return b > 127 ? b - 256 : b; }); }
  var B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  function b64e(bytes) { var s = ''; for (var i = 0; i < bytes.length; i += 3) { var n = ((bytes[i] & 255) << 16) | (((bytes[i + 1] || 0) & 255) << 8) | ((bytes[i + 2] || 0) & 255); s += B64[n >> 18 & 63] + B64[n >> 12 & 63] + (i + 1 < bytes.length ? B64[n >> 6 & 63] : '=') + (i + 2 < bytes.length ? B64[n & 63] : '='); } return s; }
  function b64d(s) { s = String(s).replace(/[^A-Za-z0-9+/]/g, ''); var out = []; for (var i = 0; i < s.length; i += 4) { var n = (B64.indexOf(s[i]) << 18) | (B64.indexOf(s[i + 1]) << 12) | ((B64.indexOf(s[i + 2]) & 63) << 6) | (B64.indexOf(s[i + 3]) & 63); out.push(n >> 16 & 255); if (s[i + 2] !== undefined && s[i + 2] !== '') out.push(n >> 8 & 255); if (s[i + 3] !== undefined && s[i + 3] !== '') out.push(n & 255); } return out; }
  function toBytes(v) { return typeof v === 'string' ? utf8(v) : v.map(function (b) { return b & 255; }); }


  function signedBytes(a) { return a.map(function (b) { b = b & 255; return b > 127 ? b - 256 : b; }); }
  function notHere(what) { return new Error(what + ' belum tersedia di versi Supabase.'); }

  var PROPS = {};
  var Props = {
    getProperty: function (k) { return PROPS[k] === undefined ? null : PROPS[k]; },
    setProperty: function (k, v) { PROPS[k] = String(v); return Props; },
    deleteProperty: function (k) { delete PROPS[k]; return Props; },
    getProperties: function () { var o = {}; for (var k in PROPS) o[k] = PROPS[k]; return o; }
  };
  G.PropertiesService = { getScriptProperties: function () { return Props; } };

  // Cache sementara; selama aksi tulis perubahan ditahan (PEND) dan baru berlaku setelah tersimpan di database
  var CACHE = {}, PEND = null;
  var Cache = {
    get: function (k) { var c = PEND && (k in PEND) ? PEND[k] : CACHE[k]; return c && c.e > Date.now() ? c.v : null; },
    put: function (k, v, s) { (PEND || CACHE)[k] = { v: String(v), e: Date.now() + (s || 600) * 1000 }; },
    getAll: function (ks) { var o = {}; ks.forEach(function (k) { var v = Cache.get(k); if (v !== null) o[k] = v; }); return o; },
    putAll: function (o, s) { for (var k in o) Cache.put(k, o[k], s); },
    remove: function (k) { if (PEND) PEND[k] = null; else delete CACHE[k]; }, removeAll: function (ks) { ks.forEach(function (k) { Cache.remove(k); }); }
  };
  G.CacheService = { getScriptCache: function () { return Cache; } };
  G.LockService = { getScriptLock: function () { return { tryLock: function () { return true; }, waitLock: function () {}, releaseLock: function () {}, hasLock: function () { return true; } }; } };
  G.Session = { getScriptTimeZone: function () { return 'Asia/Jakarta'; } };

  // ---- tanggal per zona waktu (Intl) ----
  var DTF = {};
  function parts(d, tz) {
    var f = DTF[tz];
    if (!f) {
      try { f = new Intl.DateTimeFormat('en-GB', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }); }
      catch (e) { f = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }); }
      DTF[tz] = f;
    }
    var o = {}; f.formatToParts(d).forEach(function (p) { o[p.type] = p.value; });
    if (o.hour === '24') o.hour = '00';
    return o;
  }
  function formatDate(d, tz, fmt) {
    if (!(d instanceof Date)) d = new Date(d);
    var p = parts(d, tz || 'Asia/Jakarta');
    return String(fmt).replace(/yyyy|yy|MM|dd|HH|mm|ss|SSS/g, function (t) {
      switch (t) {
        case 'yyyy': return p.year; case 'yy': return p.year.slice(-2); case 'MM': return p.month; case 'dd': return p.day;
        case 'HH': return p.hour; case 'mm': return p.minute; case 'ss': return p.second; default: return ('00' + d.getMilliseconds()).slice(-3);
      }
    });
  }

  function blob(bytes, mime, name) {
    bytes = toBytes(bytes || []);
    return {
      getBytes: function () { return signedBytes(bytes); }, getDataAsString: function () { return fromUtf8(bytes); },
      getContentType: function () { return mime || 'application/octet-stream'; }, getName: function () { return name || ''; },
      setName: function (n) { name = n; return this; }, setContentType: function (m) { mime = m; return this; }
    };
  }
  G.Utilities = {
    getUuid: function () {
      if (G.crypto && G.crypto.randomUUID) return G.crypto.randomUUID();
      return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) { var r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); });
    },
    formatDate: formatDate,
    DigestAlgorithm: { SHA_256: 'SHA_256' }, Charset: { UTF_8: 'UTF_8' },
    computeDigest: function (alg, v) { return signedBytes(sha256(toBytes(v))); },
    computeHmacSha256Signature: function (v, k) { return signedBytes(hmac(toBytes(k), toBytes(v))); },
    base64Encode: function (b) { return b64e(toBytes(b)); },
    base64EncodeWebSafe: function (b) { return b64e(toBytes(b)).replace(/\+/g, '-').replace(/\//g, '_'); },
    base64Decode: function (s) { return signedBytes(b64d(s)); },
    base64DecodeWebSafe: function (s) { return signedBytes(b64d(String(s).replace(/-/g, '+').replace(/_/g, '/'))); },
    newBlob: blob, sleep: function () {}
  };
  // ---- Tahap 3: berkas (Supabase Storage) & layanan luar (fetch) lewat "putar ulang" ----
  // Kode .gs memanggil Drive/UrlFetch secara SINKRON. Di sini panggilan pertama mencatat kebutuhan
  // (fileNeed / fetchNeed) lalu berhenti; supa-api mengambil datanya (async) dan menjalankan ulang aksi.
  // defer(url): panggilan "kirim saja" (WhatsApp Fonnte) ditunda sampai data aksi tersimpan (diisi supa-api di server)
  var IO = { org: '', appUrl: '', defer: null, fetchCache: [], fetchIdx: 0, fetchNeed: null, files: {}, fileNeed: null, uploads: [], trash: [], html: null, mail: [], deferred: [] };
  IO.reset = function () { IO.fetchIdx = 0; IO.fetchNeed = null; IO.fileNeed = null; IO.uploads = []; IO.trash = []; IO.html = null; IO.mail = []; IO.deferred = []; };
  IO.clear = function () { IO.reset(); IO.fetchCache = []; };
  G.__RPOS_IO = IO;
  var driveMsg = 'Berkas ini masih tersimpan di Google Drive (data lama). Jalankan pemindahan foto & lampiran (10_PindahFoto.gs) agar bisa dibuka di versi Supabase.';
  var KIND = { 'Retail POS - Foto Produk': 'foto', 'Retail POS - Bukti Pembayaran': 'lampiran' };
  function fileHandle(id) {
    var isSb = /^sb:/.test(id);
    return {
      getId: function () { return id; }, getUrl: function () { return ''; }, getName: function () { return String(id).split('/').pop(); },
      setTrashed: function (t) { if (t !== false && isSb) IO.trash.push(id.slice(3)); return this; },
      setSharing: function () { return this; },
      getBlob: function () {
        if (!isSb) throw new Error(driveMsg);
        var f = IO.files[id];
        if (!f) { IO.fileNeed = id; throw new Error('NEED_FILE:' + id); }
        return blob(b64d(f.b64), f.mime, this.getName());
      },
      makeCopy: function () { throw notHere('Salinan berkas'); }
    };
  }
  function folder(kind) {
    return {
      getId: function () { return 'sb-folder:' + kind; }, getName: function () { return kind; },
      createFile: function (b) {
        var name = String(b.getName() || 'berkas').replace(/[^A-Za-z0-9._-]+/g, '-').slice(-60);
        var path = (IO.org || 'tanpa-org') + '/' + kind + '/' + G.Utilities.getUuid().replace(/-/g, '').slice(0, 16) + '-' + name;
        var b64 = b64e(toBytes(b.getBytes()));
        IO.uploads.push({ path: path, b64: b64, mime: b.getContentType() });
        IO.files['sb:' + path] = { b64: b64, mime: b.getContentType() };
        return fileHandle('sb:' + path);
      }
    };
  }
  G.DriveApp = {
    getFileById: function (id) { return fileHandle(String(id || '')); },
    getFolderById: function (id) { var m = /^sb-folder:(\w+)$/.exec(String(id)); if (!m) throw new Error('Folder lama di Google Drive'); return folder(m[1]); },
    createFolder: function (name) { return folder(KIND[name] || 'berkas'); },
    getRootFolder: function () { return folder('berkas'); }
  };
  function fetchOpts(o) {
    o = o || {};
    var x = { method: String(o.method || 'get').toUpperCase(), headers: Object.assign({}, o.headers || {}) };
    if (o.payload !== undefined && o.payload !== null) {
      if (typeof o.payload === 'string') { x.body = o.payload; if (o.contentType) x.headers['Content-Type'] = o.contentType; }
      else {
        if (/json/i.test(o.contentType || '')) { x.body = JSON.stringify(o.payload); x.headers['Content-Type'] = o.contentType; }
        else { x.body = Object.keys(o.payload).map(function (k) { return encodeURIComponent(k) + '=' + encodeURIComponent(o.payload[k]); }).join('&'); x.headers['Content-Type'] = o.contentType || 'application/x-www-form-urlencoded'; }
      }
      if (x.method === 'GET') x.method = 'POST';
    }
    return x;
  }
  function fetchResp(c) {
    return {
      getResponseCode: function () { return c.status; }, getContentText: function () { return c.text; },
      getHeaders: function () { return c.headers || {}; }, getAllHeaders: function () { return c.headers || {}; },
      getBlob: function () { return blob(toBytes(c.text), (c.headers || {})['content-type'] || 'application/octet-stream'); }
    };
  }
  G.UrlFetchApp = {
    fetch: function (url, o) {
      var i = IO.fetchIdx++, c = IO.fetchCache[i];
      if (IO.defer && IO.defer(String(url))) { IO.deferred.push({ url: String(url), opts: fetchOpts(o) }); return fetchResp({ status: 200, text: '{"status":true,"detail":"terkirim setelah data tersimpan"}' }); }
      if (!c || c.url !== String(url)) { IO.fetchNeed = { i: i, url: String(url), opts: fetchOpts(o) }; throw new Error('NEED_FETCH:' + url); }
      if (c.error) throw new Error(c.error);
      if (c.status >= 400 && !(o && o.muteHttpExceptions)) throw new Error('Request failed for ' + String(url).split('/')[2] + ' returned code ' + c.status + '. Truncated server response: ' + String(c.text).slice(0, 200));
      return fetchResp(c);
    },
    fetchAll: function (list) { return list.map(function (r) { return G.UrlFetchApp.fetch(r.url, r); }); }
  };
  G.MailApp = { sendEmail: function (to, subj, body) { IO.mail.push({ to: to, subject: subj }); }, getRemainingDailyQuota: function () { return 0; } };
  G.ScriptApp = {
    getService: function () { return { getUrl: function () { return IO.appUrl || ''; } }; }, getScriptId: function () { return 'supabase'; },
    getProjectTriggers: function () { return []; }, deleteTrigger: function () {},
    newTrigger: function () { throw notHere('Pemicu terjadwal'); }
  };
  G.SpreadsheetApp = {
    getActiveSpreadsheet: function () { return null; }, openById: function () { throw notHere('Google Sheets'); },
    create: function () { throw notHere('Google Sheets'); }, getUi: function () { throw notHere('Menu Google Sheets'); }
  };
  G.HtmlService = { XFrameOptionsMode: { ALLOWALL: 1 },
    createHtmlOutput: function (html) { var out = { html: String(html || ''), setTitle: function () { return out; }, addMetaTag: function () { return out; }, setXFrameOptionsMode: function () { return out; }, getContent: function () { return out.html; }, append: function (h) { out.html += h; return out; } }; IO.html = out; return out; },
    createHtmlOutputFromFile: function () { throw notHere('Halaman Apps Script'); } };
  G.ContentService = { MimeType: { JSON: 1 }, createTextOutput: function (s) { return { s: s, setMimeType: function () { return this; } }; } };
  G.Logger = { log: function () {} };
  G.__RPOS_SHIM = { PROPS: PROPS, CACHE: CACHE, formatDate: formatDate,
    begin: function () { PEND = {}; },
    commit: function () { if (PEND) for (var k in PEND) { if (PEND[k]) CACHE[k] = PEND[k]; else delete CACHE[k]; } PEND = null; },
    rollback: function () { PEND = null; } };
})(typeof window !== 'undefined' ? window : globalThis);

  var CacheService = W.CacheService, ContentService = W.ContentService, DriveApp = W.DriveApp, HtmlService = W.HtmlService, LockService = W.LockService, Logger = W.Logger, MailApp = W.MailApp, PropertiesService = W.PropertiesService, ScriptApp = W.ScriptApp, Session = W.Session, SpreadsheetApp = W.SpreadsheetApp, UrlFetchApp = W.UrlFetchApp, Utilities = W.Utilities, __RPOS_IO = W.__RPOS_IO, __RPOS_SHIM = W.__RPOS_SHIM;
(function () {
/* ===== Db.gs ===== */
/**
 * Retail POS Enterprise — GAS Edition
 * Db.gs — lapisan data Google Sheets (skema, baca/tulis, kunci, penghitung, potongan sel > 50.000 karakter)
 */

var RPOS_SCHEMA = {
  Settings:      ['key', 'value', 'updatedAt'],
  Users:         ['id', 'username', 'fullName', 'role', 'outletIds', 'passHash', 'salt', 'pinHash', 'active', 'failCount', 'lockedUntil', 'lastLogin', 'createdAt'],
  Outlets:       ['id', 'code', 'name', 'address', 'phone', 'npwp', 'isPkp', 'receiptFooter', 'active', 'createdAt', 'lat', 'lng', 'hours', 'mapInfo', 'wa', 'postal'],
  Categories:    ['id', 'name', 'createdAt'],
  Products:      ['id', 'sku', 'barcode', 'barcodes', 'name', 'categoryId', 'unit', 'cost', 'price', 'minPrice', 'taxable', 'minStock', 'active', 'updatedAt', 'photoId', 'photoVer', 'online', 'onlinePrice', 'comparePrice', 'weight', 'description'],
  Stock:         ['key', 'outletId', 'productId', 'qty', 'updatedAt'],
  StockLedger:   ['id', 'ts', 'outletId', 'productId', 'productName', 'type', 'delta', 'balanceAfter', 'unitCost', 'refType', 'refId', 'user', 'notes'],
  Promos:        ['id', 'name', 'type', 'productId', 'categoryId', 'minQty', 'value', 'minSpend', 'startDate', 'endDate', 'outletId', 'active'],
  Customers:     ['id', 'name', 'phone', 'email', 'points', 'totalSpent', 'visits', 'createdAt', 'lastVisit', 'creditLimit', 'termDays'],
  Shifts:        ['id', 'outletId', 'register', 'userId', 'cashierName', 'status', 'openedAt', 'closedAt', 'openingCash', 'cashSales', 'nonCashSales', 'cashIn', 'cashOut', 'cashRefund', 'expectedCash', 'actualCash', 'discrepancy', 'trxCount', 'notes', 'closedBy'],
  CashMoves:     ['id', 'shiftId', 'outletId', 'ts', 'type', 'amount', 'notes', 'user'],
  Sales:         ['id', 'receiptNo', 'outletId', 'shiftId', 'register', 'cashierId', 'cashierName', 'customerId', 'customerName', 'createdAt', 'date', 'grossSubtotal', 'discountTotal', 'taxBase', 'taxTotal', 'rounding', 'grandTotal', 'paidTotal', 'change', 'cogsTotal', 'payMethods', 'payments', 'promos', 'status', 'offline', 'syncedAt', 'syncedBy', 'notes', 'flags', 'pointsEarned', 'pointsUsed', 'refundTotal', 'channel', 'orderNo'],
  SaleItems:     ['saleId', 'receiptNo', 'date', 'outletId', 'productId', 'sku', 'name', 'unit', 'qty', 'unitPrice', 'originalPrice', 'isCustom', 'customReason', 'discAuto', 'discManual', 'subtotal', 'unitCost', 'approvedBy', 'returnedQty', 'syncedAt'],
  Returns:       ['id', 'returnNo', 'saleId', 'receiptNo', 'outletId', 'ts', 'type', 'reason', 'notes', 'requestedBy', 'approvedBy', 'refund', 'refundMethod', 'restocked', 'items'],
  Suppliers:     ['id', 'name', 'contact', 'phone', 'address', 'terms', 'active', 'createdAt'],
  POs:           ['id', 'poNo', 'outletId', 'supplierId', 'supplierName', 'status', 'createdAt', 'createdBy', 'approvedBy', 'approvedAt', 'receivedAt', 'total', 'notes'],
  POItems:       ['poId', 'productId', 'name', 'qty', 'receivedQty', 'cost'],
  Transfers:     ['id', 'trfNo', 'fromOutlet', 'toOutlet', 'status', 'createdAt', 'createdBy', 'approvedBy', 'approvedAt', 'dispatchedAt', 'receivedAt', 'receivedBy', 'driver', 'plate', 'notes'],
  TransferItems: ['trfId', 'productId', 'name', 'qtyReq', 'qtySent', 'qtyRecv', 'unitCost'],
  Opnames:       ['id', 'opNo', 'outletId', 'status', 'blind', 'createdAt', 'createdBy', 'submittedAt', 'approvedBy', 'approvedAt', 'notes', 'varianceValue'],
  OpnameItems:   ['opId', 'productId', 'name', 'systemQty', 'countedQty', 'variance', 'unitCost', 'notes'],
  Journals:      ['id', 'ts', 'date', 'outletId', 'refType', 'refId', 'account', 'accountName', 'debit', 'credit', 'memo'],
  AuditLog:      ['id', 'ts', 'category', 'severity', 'action', 'actor', 'role', 'outletId', 'target', 'description', 'amount', 'meta', 'prevHash', 'hash'],
  Counters:      ['key', 'value'],
  Photos:        ['productId', 'thumb', 'updatedAt'],
  Debts:         ['id', 'docNo', 'kind', 'partyType', 'partyId', 'partyName', 'partyPhone', 'outletId', 'refType', 'refId', 'date', 'dueDate', 'amount', 'paid', 'adjusted', 'balance', 'status', 'account', 'notes', 'createdBy', 'createdAt', 'updatedAt'],
  DebtPays:      ['id', 'payId', 'debtId', 'docNo', 'kind', 'partyId', 'partyName', 'ts', 'date', 'amount', 'method', 'ref', 'notes', 'user', 'outletId', 'shiftId', 'type'],
  OutletPhotos:  ['id', 'outletId', 'thumb', 'fileId', 'caption', 'sort', 'updatedAt'],
  ShopOrders:    ['id', 'orderNo', 'channel', 'extId', 'outletId', 'status', 'payStatus', 'payMethod', 'customerId', 'customerName', 'phone', 'email', 'address', 'city', 'postal', 'lat', 'lng', 'notes',
                  'items', 'subtotal', 'discount', 'voucherCode', 'shipMethod', 'courier', 'service', 'shipCost', 'shipDiscount', 'codFee', 'taxTotal', 'grandTotal', 'uniqueCode', 'payTotal',
                  'affiliateCode', 'affiliateFee', 'platformFee', 'netTotal', 'weight', 'awb', 'saleId', 'receiptNo', 'accessKey', 'createdAt', 'paidAt', 'processedAt', 'shippedAt', 'doneAt',
                  'cancelledAt', 'cancelReason', 'expiresAt', 'pgRef', 'pgUrl', 'pgCheckedAt', 'codSettled', 'history', 'updatedAt'],
  ShopVouchers:  ['id', 'code', 'name', 'type', 'value', 'maxDisc', 'minOrder', 'quota', 'used', 'perPhone', 'start', 'end', 'active', 'public', 'createdAt'],
  ShopAffiliates:['id', 'code', 'name', 'phone', 'rate', 'active', 'clicks', 'orders', 'sales', 'commission', 'paid', 'bank', 'createdAt'],
  ShopChats:     ['id', 'threadId', 'orderNo', 'sender', 'name', 'phone', 'text', 'image', 'ts', 'readStore', 'readCust'],
  ShopTickets:   ['id', 'ticketNo', 'orderNo', 'type', 'reason', 'detail', 'items', 'status', 'resolution', 'refund', 'returnNo', 'createdAt', 'updatedAt', 'handledBy'],
  ShopReviews:   ['id', 'orderNo', 'productId', 'rating', 'text', 'name', 'ts', 'visible', 'reply'],
  ShopSkuMap:    ['id', 'channel', 'extSku', 'productId', 'extItemId', 'extModelId', 'updatedAt'],
  Attachments:   ['id', 'refType', 'refId', 'docNo', 'kind', 'partyName', 'source', 'name', 'mime', 'size', 'fileId', 'thumb', 'user', 'ts', 'deleted'],
  Chunks:        ['key', 'idx', 'data']
};

/** Kolom yang selalu disimpan sebagai teks (mencegah nol di depan hilang / auto-tanggal). */
var RPOS_TEXT_COLS = {
  sku: 1, barcode: 1, barcodes: 1, phone: 1, npwp: 1, code: 1, receiptNo: 1, register: 1, date: 1,
  startDate: 1, endDate: 1, dueDate: 1, docNo: 1, poNo: 1, trfNo: 1, opNo: 1, returnNo: 1, plate: 1, username: 1, key: 1,
  orderNo: 1, extId: 1, postal: 1, awb: 1, extSku: 1, extItemId: 1, extModelId: 1, ticketNo: 1, voucherCode: 1, threadId: 1, start: 1, end: 1
};

/** Batas aman isi sel (Google Sheets maksimum 50.000 karakter per sel). */
var RPOS_CELL_LIMIT = 45000;
var RPOS_CHUNK_PREFIX = '@@CHUNK:';

var RPOS_MEMO = {};      // cache baca per eksekusi
var RPOS_HDR = {};       // cache header per eksekusi

function rposSS_() {
  if (RPOS_MEMO.__ss) return RPOS_MEMO.__ss;
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    var id = PropertiesService.getScriptProperties().getProperty('RPOS_SHEET_ID');
    if (id) ss = SpreadsheetApp.openById(id);
  }
  if (!ss) throw new Error('Spreadsheet tidak ditemukan. Jalankan setup dari dalam Google Sheet (Ekstensi > Apps Script).');
  RPOS_MEMO.__ss = ss;
  return ss;
}

/** Ambil sheet; buat otomatis dengan header bila belum ada; tambah kolom baru bila skema bertambah (migrasi aman). */
function rposSheet_(name) {
  var key = '__sh_' + name;
  if (RPOS_MEMO[key]) return RPOS_MEMO[key];
  var ss = rposSS_();
  var schema = RPOS_SCHEMA[name];
  if (!schema) throw new Error('Tabel tidak dikenal: ' + name);
  var sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.getRange(1, 1, 1, schema.length).setValues([schema]);
    sh.setFrozenRows(1);
  } else {
    var lastCol = Math.max(1, sh.getLastColumn());
    var hdr = sh.getRange(1, 1, 1, lastCol).getValues()[0].map(String);
    var missing = schema.filter(function (c) { return hdr.indexOf(c) < 0; });
    if (missing.length) {
      sh.getRange(1, hdr.length + 1, 1, missing.length).setValues([missing]);
    }
  }
  RPOS_MEMO[key] = sh;
  return sh;
}

function rposHeader_(name) {
  if (RPOS_HDR[name]) return RPOS_HDR[name];
  var sh = rposSheet_(name);
  var lastCol = Math.max(1, sh.getLastColumn());
  var hdr = sh.getRange(1, 1, 1, lastCol).getValues()[0].map(String);
  RPOS_HDR[name] = hdr;
  return hdr;
}

/** Konversi nilai JS -> nilai sel (aman injeksi formula, kolom teks, dan batas 50rb karakter). */
function rposToCell_(table, col, v, rowId) {
  if (v === null || v === undefined) return '';
  if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE';
  if (typeof v === 'number' && RPOS_TEXT_COLS[col]) return "'" + String(v);
  if (typeof v === 'number') return isFinite(v) ? v : 0;
  if (typeof v === 'object') v = JSON.stringify(v);
  v = String(v);
  if (v.length > RPOS_CELL_LIMIT) {
    var ck = table + ':' + col + ':' + (rowId || Utilities.getUuid());
    rposPutChunks_(ck, v);
    return RPOS_CHUNK_PREFIX + ck;
  }
  if (RPOS_TEXT_COLS[col] && v !== '') return "'" + v;
  if (/^[=+\-@]/.test(v)) return "'" + v;               // cegah formula/CSV injection
  if (/^\d{4}-\d{2}-\d{2}/.test(v)) return "'" + v;      // cegah konversi otomatis ke tanggal
  if (/^\s*[\d.,%]+\s*$/.test(v) || /^(true|false)$/i.test(v)) return "'" + v;  // pertahankan sebagai teks
  return v;
}

function rposFromCell_(v) {
  if (v instanceof Date) {
    var tz = rposTz_();
    var hms = Utilities.formatDate(v, tz, 'HH:mm:ss');
    return hms === '00:00:00' ? Utilities.formatDate(v, tz, 'yyyy-MM-dd') : v.toISOString();
  }
  if (typeof v === 'string' && v.indexOf(RPOS_CHUNK_PREFIX) === 0) return rposGetChunks_(v.substring(RPOS_CHUNK_PREFIX.length));
  return v;
}

function rposTz_() {
  if (RPOS_MEMO.__tz) return RPOS_MEMO.__tz;
  var tz = 'Asia/Jakarta';
  try { tz = PropertiesService.getScriptProperties().getProperty('RPOS_TZ') || Session.getScriptTimeZone() || tz; } catch (e) { }
  RPOS_MEMO.__tz = tz;
  return tz;
}

/* ---------- Penyimpanan potongan (chunk) untuk teks > 45.000 karakter ---------- */
function rposPutChunks_(key, text) {
  rposDeleteChunks_(key);
  var sh = rposSheet_('Chunks');
  var rows = [];
  for (var i = 0, n = 0; i < text.length; i += RPOS_CELL_LIMIT, n++) {
    rows.push(["'" + key, n, "'" + text.substring(i, i + RPOS_CELL_LIMIT)]);
  }
  sh.getRange(sh.getLastRow() + 1, 1, rows.length, 3).setValues(rows);
  delete RPOS_MEMO.__chunks;
}

function rposChunkIndex_() {
  if (RPOS_MEMO.__chunks) return RPOS_MEMO.__chunks;
  var sh = rposSheet_('Chunks');
  var last = sh.getLastRow();
  var idx = {};
  if (last > 1) {
    var vals = sh.getRange(2, 1, last - 1, 3).getValues();
    for (var i = 0; i < vals.length; i++) {
      var k = String(vals[i][0]);
      if (!k) continue;
      (idx[k] = idx[k] || []).push({ r: i + 2, n: Number(vals[i][1]), d: String(vals[i][2]) });
    }
  }
  RPOS_MEMO.__chunks = idx;
  return idx;
}

function rposGetChunks_(key) {
  var parts = rposChunkIndex_()[key] || [];
  return parts.slice().sort(function (a, b) { return a.n - b.n; }).map(function (p) { return p.d; }).join('');
}

function rposDeleteChunks_(key) {
  var parts = rposChunkIndex_()[key];
  if (!parts || !parts.length) return;
  var sh = rposSheet_('Chunks');
  parts.map(function (p) { return p.r; }).sort(function (a, b) { return b - a; }).forEach(function (r) { sh.deleteRow(r); });
  delete RPOS_MEMO.__chunks;
}

/* ---------- CRUD tabel ---------- */

/** Baca seluruh baris sebagai objek. Setiap objek memiliki properti _r (nomor baris). */
function rposRows_(name) {
  var key = '__rows_' + name;
  if (RPOS_MEMO[key]) return RPOS_MEMO[key];
  var sh = rposSheet_(name);
  var hdr = rposHeader_(name);
  var last = sh.getLastRow();
  var out = [];
  if (last > 1) {
    var vals = sh.getRange(2, 1, last - 1, hdr.length).getValues();
    for (var i = 0; i < vals.length; i++) {
      var row = vals[i];
      if (row.join('') === '') continue;
      var o = { _r: i + 2 };
      for (var c = 0; c < hdr.length; c++) o[hdr[c]] = rposFromCell_(row[c]);
      out.push(o);
    }
  }
  RPOS_MEMO[key] = out;
  return out;
}

/** Baca baris terakhir saja (untuk tabel transaksi besar). sinceFn(obj) => false menghentikan pembacaan mundur. */
function rposRecentRows_(name, keepFn, stopFn, blockSize) {
  var sh = rposSheet_(name);
  var hdr = rposHeader_(name);
  var last = sh.getLastRow();
  var out = [];
  blockSize = blockSize || 500;
  var end = last;
  while (end > 1) {
    var start = Math.max(2, end - blockSize + 1);
    var vals = sh.getRange(start, 1, end - start + 1, hdr.length).getValues();
    var stop = false;
    for (var i = vals.length - 1; i >= 0; i--) {
      var o = { _r: start + i };
      for (var c = 0; c < hdr.length; c++) o[hdr[c]] = rposFromCell_(vals[i][c]);
      if (stopFn && stopFn(o)) { stop = true; break; }
      if (!keepFn || keepFn(o)) out.push(o);
    }
    if (stop) break;
    end = start - 1;
  }
  return out.reverse();
}

function rposRowArray_(name, obj) {
  var hdr = rposHeader_(name);
  return hdr.map(function (h) { return rposToCell_(name, h, obj[h], obj.id || obj.key || obj.saleId); });
}

function rposInsert_(name, objs) {
  if (!objs) return;
  if (!Array.isArray(objs)) objs = [objs];
  if (!objs.length) return;
  var sh = rposSheet_(name);
  var start = sh.getLastRow() + 1;
  var rows = objs.map(function (o) { return rposRowArray_(name, o); });
  sh.getRange(start, 1, rows.length, rows[0].length).setValues(rows);
  var memo = RPOS_MEMO['__rows_' + name];
  objs.forEach(function (o, i) {
    o._r = start + i;
    if (memo) memo.push(o);
  });
  return objs;
}

function rposUpdate_(name, obj) {
  if (!obj || !obj._r) throw new Error('Baris tidak valid untuk diperbarui (' + name + ')');
  var sh = rposSheet_(name);
  var row = rposRowArray_(name, obj);
  sh.getRange(obj._r, 1, 1, row.length).setValues([row]);
  return obj;
}

/** Perbarui banyak baris sekaligus; baris berurutan ditulis dalam satu panggilan. */
function rposUpdateMany_(name, objs) {
  if (!objs || !objs.length) return;
  var sorted = objs.slice().sort(function (a, b) { return a._r - b._r; });
  var sh = rposSheet_(name);
  var i = 0;
  while (i < sorted.length) {
    var j = i;
    while (j + 1 < sorted.length && sorted[j + 1]._r === sorted[j]._r + 1) j++;
    var rows = sorted.slice(i, j + 1).map(function (o) { return rposRowArray_(name, o); });
    sh.getRange(sorted[i]._r, 1, rows.length, rows[0].length).setValues(rows);
    i = j + 1;
  }
}

function rposFind_(name, field, value) {
  var rows = rposRows_(name);
  for (var i = 0; i < rows.length; i++) if (String(rows[i][field]) === String(value)) return rows[i];
  return null;
}

function rposFilter_(name, field, value) {
  return rposRows_(name).filter(function (r) { return String(r[field]) === String(value); });
}

/** Hapus baris (hanya untuk tabel master; tabel transaksi tidak pernah dihapus). */
function rposDeleteRow_(name, obj) {
  rposSheet_(name).deleteRow(obj._r);
  delete RPOS_MEMO['__rows_' + name];
}

/* ---------- Kunci & penghitung ---------- */
function rposWithLock_(fn) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) throw new Error('Server sedang sibuk memproses transaksi lain. Coba lagi beberapa detik lagi.');
  try { return fn(); } finally { lock.releaseLock(); }
}

/** Penghitung berurutan (dipanggil di dalam kunci). */
function rposNextSeq_(key) {
  var row = rposFind_('Counters', 'key', key);
  if (!row) {
    row = { key: key, value: 1 };
    rposInsert_('Counters', row);
    return 1;
  }
  row.value = Number(row.value || 0) + 1;
  rposUpdate_('Counters', row);
  return row.value;
}

/* ---------- Utilitas umum ---------- */
function rposId_(prefix) {
  return (prefix ? prefix + '-' : '') + Utilities.getUuid().replace(/-/g, '').substring(0, 12);
}
/** Fungsi henti pembacaan mundur: berhenti bila baris disisipkan sebelum tanggal (yyyy-MM-dd) dikurangi 1 hari. */
function rposStopBefore_(dateStr) {
  var cut = new Date(new Date(String(dateStr).substring(0, 10) + 'T00:00:00Z').getTime() - 36 * 3600000).toISOString();
  return function (r) { var t = String(r.syncedAt || r.ts || r.createdAt || ''); return t !== '' && t < cut; };
}
function rposNow_() { return new Date().toISOString(); }
function rposToday_() { return Utilities.formatDate(new Date(), rposTz_(), 'yyyy-MM-dd'); }
function rposDateOf_(iso) {
  var d = iso ? new Date(iso) : new Date();
  if (isNaN(d.getTime())) d = new Date();
  return Utilities.formatDate(d, rposTz_(), 'yyyy-MM-dd');
}
function rposStamp_() { return Utilities.formatDate(new Date(), rposTz_(), 'yyMMdd'); }
function rposNum_(v) { var n = Number(v); return isFinite(n) ? n : 0; }
function rposBool_(v) { return v === true || v === 'TRUE' || v === 'true' || v === 1 || v === '1'; }
function rposJson_(v, def) {
  if (v === null || v === undefined || v === '') return def;
  if (typeof v === 'object') return v;
  try { return JSON.parse(v); } catch (e) { return def; }
}
function rposStr_(v, max) {
  v = (v === null || v === undefined) ? '' : String(v).trim();
  return max ? v.substring(0, max) : v;
}
function rposClean_(o) {
  var c = {};
  for (var k in o) if (k !== '_r' && k !== 'passHash' && k !== 'salt' && k !== 'pinHash') c[k] = o[k];
  return c;
}
function rposHex_(bytes) {
  return bytes.map(function (b) { return ('0' + (b & 0xff).toString(16)).slice(-2); }).join('');
}
function rposSha256_(s) {
  return rposHex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8));
}

/* ===== Auth.gs ===== */
/**
 * Auth.gs — akun pengguna, hash kata sandi, token sesi bertanda tangan HMAC, PIN supervisor, RBAC
 */

var RPOS_ROLES = {
  SUPER_ADMIN:     'Pemilik / Super Admin',
  COMPANY_ADMIN:   'Admin Kantor Pusat',
  AREA_MANAGER:    'Manajer Area',
  STORE_MANAGER:   'Kepala Toko',
  CASHIER:         'Kasir',
  INVENTORY_STAFF: 'Staf Gudang',
  FINANCE:         'Keuangan',
  AUDITOR:         'Auditor'
};

/** Matriks izin (mengikuti dokumen 04-matriks-rbac, ditegakkan di server). */
var RPOS_PERMS = {
  'pos.sell':          ['SUPER_ADMIN', 'COMPANY_ADMIN', 'STORE_MANAGER', 'CASHIER'],
  'pos.approve':       ['SUPER_ADMIN', 'COMPANY_ADMIN', 'AREA_MANAGER', 'STORE_MANAGER'],
  'sales.view':        ['SUPER_ADMIN', 'COMPANY_ADMIN', 'AREA_MANAGER', 'STORE_MANAGER', 'CASHIER', 'FINANCE', 'AUDITOR'],
  'sales.void':        ['SUPER_ADMIN', 'COMPANY_ADMIN', 'STORE_MANAGER', 'CASHIER'],   // kasir wajib PIN supervisor
  'shift.force':       ['SUPER_ADMIN', 'COMPANY_ADMIN', 'AREA_MANAGER', 'STORE_MANAGER'],
  'catalog.view':      ['SUPER_ADMIN', 'COMPANY_ADMIN', 'AREA_MANAGER', 'STORE_MANAGER', 'CASHIER', 'INVENTORY_STAFF', 'FINANCE', 'AUDITOR'],
  'catalog.manage':    ['SUPER_ADMIN', 'COMPANY_ADMIN'],
  'promo.manage':      ['SUPER_ADMIN', 'COMPANY_ADMIN', 'AREA_MANAGER'],
  'customer.manage':   ['SUPER_ADMIN', 'COMPANY_ADMIN', 'AREA_MANAGER', 'STORE_MANAGER', 'CASHIER'],
  'stock.view':        ['SUPER_ADMIN', 'COMPANY_ADMIN', 'AREA_MANAGER', 'STORE_MANAGER', 'CASHIER', 'INVENTORY_STAFF', 'FINANCE', 'AUDITOR'],
  'stock.ledger':      ['SUPER_ADMIN', 'COMPANY_ADMIN', 'AREA_MANAGER', 'STORE_MANAGER', 'INVENTORY_STAFF', 'FINANCE', 'AUDITOR'],
  'stock.receive':     ['SUPER_ADMIN', 'COMPANY_ADMIN', 'STORE_MANAGER', 'INVENTORY_STAFF'],
  'stock.adjust':      ['SUPER_ADMIN', 'COMPANY_ADMIN', 'AREA_MANAGER', 'STORE_MANAGER'],
  'stock.count':       ['SUPER_ADMIN', 'COMPANY_ADMIN', 'STORE_MANAGER', 'INVENTORY_STAFF'],
  'stock.approve':     ['SUPER_ADMIN', 'COMPANY_ADMIN', 'AREA_MANAGER', 'STORE_MANAGER'],
  'transfer.request':  ['SUPER_ADMIN', 'COMPANY_ADMIN', 'AREA_MANAGER', 'STORE_MANAGER', 'INVENTORY_STAFF'],
  'transfer.approve':  ['SUPER_ADMIN', 'COMPANY_ADMIN', 'AREA_MANAGER'],
  'po.manage':         ['SUPER_ADMIN', 'COMPANY_ADMIN', 'AREA_MANAGER', 'STORE_MANAGER', 'INVENTORY_STAFF'],
  'po.approve':        ['SUPER_ADMIN', 'COMPANY_ADMIN', 'AREA_MANAGER', 'FINANCE'],
  'report.sales':      ['SUPER_ADMIN', 'COMPANY_ADMIN', 'AREA_MANAGER', 'STORE_MANAGER', 'FINANCE', 'AUDITOR'],
  'report.margin':     ['SUPER_ADMIN', 'COMPANY_ADMIN', 'AREA_MANAGER', 'FINANCE', 'AUDITOR'],
  'report.cross':      ['SUPER_ADMIN', 'COMPANY_ADMIN', 'AREA_MANAGER', 'FINANCE', 'AUDITOR'],
  'finance.view':      ['SUPER_ADMIN', 'COMPANY_ADMIN', 'FINANCE', 'AUDITOR'],
  'debt.view':        ['SUPER_ADMIN', 'COMPANY_ADMIN', 'AREA_MANAGER', 'STORE_MANAGER', 'FINANCE', 'AUDITOR'],
  'debt.manage':      ['SUPER_ADMIN', 'COMPANY_ADMIN', 'STORE_MANAGER', 'FINANCE'],
  'ar.collect':       ['SUPER_ADMIN', 'COMPANY_ADMIN', 'STORE_MANAGER', 'CASHIER', 'FINANCE'],
  'audit.view':        ['SUPER_ADMIN', 'COMPANY_ADMIN', 'AREA_MANAGER', 'STORE_MANAGER', 'FINANCE', 'AUDITOR'],
  'user.manage':       ['SUPER_ADMIN', 'COMPANY_ADMIN'],
  'org.manage':        ['SUPER_ADMIN', 'COMPANY_ADMIN'],
  'settings.manage':   ['SUPER_ADMIN', 'COMPANY_ADMIN'],
  'license.manage':    ['SUPER_ADMIN'],
  'map.view':          ['SUPER_ADMIN', 'COMPANY_ADMIN', 'AREA_MANAGER', 'STORE_MANAGER', 'CASHIER', 'INVENTORY_STAFF', 'FINANCE', 'AUDITOR'],
  'shop.view':         ['SUPER_ADMIN', 'COMPANY_ADMIN', 'AREA_MANAGER', 'STORE_MANAGER', 'CASHIER', 'INVENTORY_STAFF', 'FINANCE', 'AUDITOR'],
  'shop.fulfil':       ['SUPER_ADMIN', 'COMPANY_ADMIN', 'STORE_MANAGER', 'CASHIER', 'INVENTORY_STAFF'],
  'shop.manage':       ['SUPER_ADMIN', 'COMPANY_ADMIN', 'STORE_MANAGER', 'FINANCE'],
  'shop.chat':         ['SUPER_ADMIN', 'COMPANY_ADMIN', 'STORE_MANAGER', 'CASHIER'],
  'market.manage':     ['SUPER_ADMIN', 'COMPANY_ADMIN']
};

var RPOS_ALL_OUTLET_ROLES = ['SUPER_ADMIN', 'COMPANY_ADMIN', 'FINANCE', 'AUDITOR'];

function rposCan_(user, perm) {
  var list = RPOS_PERMS[perm];
  return !!(user && list && list.indexOf(user.role) >= 0);
}

function rposRequire_(user, perm) {
  if (!rposCan_(user, perm)) {
    rposAudit_('AUTH', 'WARNING', 'AKSES_DITOLAK', user, '', perm, 'Percobaan akses tanpa izin: ' + perm, 0);
    throw new Error('Akses ditolak. Peran ' + (RPOS_ROLES[user && user.role] || '-') + ' tidak memiliki izin "' + perm + '".');
  }
}

function rposOutletIds_(user) {
  if (!user) return [];
  if (RPOS_ALL_OUTLET_ROLES.indexOf(user.role) >= 0 || String(user.outletIds) === '*') {
    return rposRows_('Outlets').map(function (o) { return o.id; });
  }
  return String(user.outletIds || '').split(',').map(function (s) { return s.trim(); }).filter(String);
}

function rposRequireOutlet_(user, outletId) {
  if (!outletId) throw new Error('Outlet belum dipilih.');
  if (rposOutletIds_(user).indexOf(String(outletId)) < 0) {
    rposAudit_('AUTH', 'WARNING', 'AKSES_OUTLET_DITOLAK', user, outletId, outletId, 'Akses ke outlet di luar penugasan', 0);
    throw new Error('Anda tidak ditugaskan pada outlet ini.');
  }
}

/* ---------- Rahasia & hash ---------- */
function rposSecret_() {
  var p = PropertiesService.getScriptProperties();
  var s = p.getProperty('RPOS_SECRET');
  if (!s) {
    s = Utilities.getUuid() + Utilities.getUuid();
    p.setProperty('RPOS_SECRET', s);
  }
  return s;
}

/** Hash kata sandi: SHA-256 bergaram dengan peregangan kunci (menggantikan sandi teks polos di versi asli). */
function rposHashPass_(password, salt) {
  var h = salt + ':' + password;
  for (var i = 0; i < 300; i++) h = rposSha256_(h + ':' + salt);
  return h;
}

function rposB64u_(s) {
  return Utilities.base64EncodeWebSafe(s, Utilities.Charset.UTF_8).replace(/=+$/, '');
}
function rposB64uDecode_(s) {
  while (s.length % 4) s += '=';
  return Utilities.newBlob(Utilities.base64DecodeWebSafe(s)).getDataAsString('UTF-8');
}
function rposHmac_(data, secret) {
  var sig = Utilities.computeHmacSha256Signature(data, secret || rposSecret_());
  return Utilities.base64EncodeWebSafe(sig).replace(/=+$/, '');
}

function rposSign_(payload) {
  var body = rposB64u_(JSON.stringify(payload));
  return body + '.' + rposHmac_(body);
}

function rposVerifySigned_(token) {
  if (!token || typeof token !== 'string' || token.indexOf('.') < 0) return null;
  var parts = token.split('.');
  if (parts.length !== 2) return null;
  if (rposHmac_(parts[0]) !== parts[1]) return null;
  try { return JSON.parse(rposB64uDecode_(parts[0])); } catch (e) { return null; }
}

/* ---------- Login & sesi ---------- */
function rposLogin_(p) {
  var username = rposStr_(p.username).toLowerCase();
  var password = String(p.password || '');
  var user = rposRows_('Users').filter(function (u) { return String(u.username).toLowerCase() === username; })[0];
  if (!user || !rposBool_(user.active)) {
    rposAudit_('AUTH', 'WARNING', 'LOGIN_GAGAL', null, '', username, 'Username tidak dikenal / nonaktif', 0);
    throw new Error('Username atau kata sandi salah.');
  }
  var now = Date.now();
  if (user.lockedUntil && new Date(user.lockedUntil).getTime() > now) {
    throw new Error('Akun terkunci sementara karena terlalu banyak percobaan. Coba lagi setelah ' +
      Utilities.formatDate(new Date(user.lockedUntil), rposTz_(), 'HH:mm') + '.');
  }
  if (rposHashPass_(password, user.salt) !== user.passHash) {
    user.failCount = rposNum_(user.failCount) + 1;
    if (user.failCount >= 5) {
      user.lockedUntil = new Date(now + 5 * 60000).toISOString();
      user.failCount = 0;
      rposAudit_('AUTH', 'CRITICAL', 'AKUN_TERKUNCI', user, '', user.username, '5x salah kata sandi, akun dikunci 5 menit', 0);
    } else {
      rposAudit_('AUTH', 'WARNING', 'LOGIN_GAGAL', user, '', user.username, 'Kata sandi salah (' + user.failCount + 'x)', 0);
    }
    rposUpdate_('Users', user);
    throw new Error('Username atau kata sandi salah.');
  }
  user.failCount = 0;
  user.lockedUntil = '';
  user.lastLogin = rposNow_();
  rposUpdate_('Users', user);
  var hours = rposNum_(rposSettings_().sessionHours) || 14;
  var token = rposSign_({ u: user.id, pv: String(user.passHash).substring(0, 10), exp: now + hours * 3600000 });
  rposAudit_('AUTH', 'INFO', 'LOGIN', user, '', user.username, 'Login berhasil', 0);
  return { token: token, user: rposPublicUser_(user) };
}

function rposPublicUser_(u) {
  return {
    id: u.id, username: u.username, fullName: u.fullName, role: u.role, roleLabel: RPOS_ROLES[u.role] || u.role,
    outletIds: rposOutletIds_(u), hasPin: !!u.pinHash,
    perms: Object.keys(RPOS_PERMS).filter(function (k) { return RPOS_PERMS[k].indexOf(u.role) >= 0; })
  };
}

/** Validasi token sesi; mengembalikan baris pengguna. allowExpired dipakai saat sinkron antrean offline. */
function rposAuthUser_(token, allowExpiredHours) {
  var data = rposVerifySigned_(token);
  if (!data || !data.u) throw new Error('SESI_TIDAK_VALID: Silakan login kembali.');
  var grace = (allowExpiredHours || 0) * 3600000;
  if (Date.now() > Number(data.exp) + grace) throw new Error('SESI_KEDALUWARSA: Sesi berakhir, silakan login kembali.');
  var user = rposFind_('Users', 'id', data.u);
  if (!user || !rposBool_(user.active)) throw new Error('SESI_TIDAK_VALID: Akun nonaktif.');
  if (String(user.passHash).substring(0, 10) !== data.pv) throw new Error('SESI_TIDAK_VALID: Kata sandi telah diubah, silakan login kembali.');
  return user;
}

/* ---------- PIN supervisor & token persetujuan ---------- */
var RPOS_APPROVER_ROLES = ['SUPER_ADMIN', 'COMPANY_ADMIN', 'AREA_MANAGER', 'STORE_MANAGER'];

/** Cari supervisor dengan PIN cocok yang berwenang di outlet terkait. */
function rposMatchPin_(pin, outletId) {
  pin = String(pin || '').trim();
  if (!/^\d{4,8}$/.test(pin)) return null;
  var users = rposRows_('Users');
  for (var i = 0; i < users.length; i++) {
    var u = users[i];
    if (!rposBool_(u.active) || !u.pinHash || RPOS_APPROVER_ROLES.indexOf(u.role) < 0) continue;
    if (outletId && rposOutletIds_(u).indexOf(String(outletId)) < 0) continue;
    if (rposHashPass_(pin, u.salt + ':pin') === u.pinHash) return u;
  }
  return null;
}

function rposVerifyPin_(user, p) {
  var key = 'pinfail:' + user.id;
  var cache = CacheService.getScriptCache();
  var fails = Number(cache.get(key) || 0);
  if (fails >= 5) throw new Error('Terlalu banyak PIN salah. Tunggu 5 menit.');
  var sup = rposMatchPin_(p.pin, p.outletId);
  if (!sup) {
    cache.put(key, String(fails + 1), 300);
    rposAudit_('AUTH', 'WARNING', 'PIN_SALAH', user, p.outletId, p.action, 'PIN supervisor salah untuk aksi ' + p.action, rposNum_(p.amount));
    throw new Error('PIN supervisor salah atau tidak berwenang di outlet ini.');
  }
  cache.remove(key);
  var tok = rposSign_({ t: 'appr', s: sup.id, n: sup.fullName, a: String(p.action || ''), o: p.outletId, iat: Date.now(), exp: Date.now() + 15 * 60000 });
  rposAudit_('AUTH', 'INFO', 'OTORISASI_SPV', user, p.outletId, p.action, 'Disetujui oleh ' + sup.fullName, rposNum_(p.amount));
  return { approvalToken: tok, supervisorName: sup.fullName, supervisorId: sup.id };
}

/**
 * Validasi persetujuan untuk satu aksi. approval = {token} (online) atau {pin} (offline, diverifikasi saat sinkron).
 * refTime = waktu transaksi (agar token yang dipakai saat offline tetap sah bila transaksi terjadi < 15 menit setelah terbit).
 */
function rposCheckApproval_(approval, outletId, refTime) {
  if (!approval) return null;
  if (approval.token) {
    var d = rposVerifySigned_(approval.token);
    if (d && d.t === 'appr') {
      var t = refTime ? new Date(refTime).getTime() : Date.now();
      if (t <= Number(d.exp) && t >= Number(d.iat) - 60000) return { id: d.s, name: d.n };
    }
  }
  if (approval.pin) {
    var sup = rposMatchPin_(approval.pin, outletId);
    if (sup) return { id: sup.id, name: sup.fullName };
  }
  return null;
}

/* ---------- Manajemen pengguna ---------- */
function rposSaveUser_(actor, p) {
  rposRequire_(actor, 'user.manage');
  var u = p.id ? rposFind_('Users', 'id', p.id) : null;
  var username = rposStr_(p.username, 40).toLowerCase();
  if (!/^[a-z0-9._-]{3,40}$/.test(username)) throw new Error('Username 3-40 karakter: huruf kecil, angka, titik, minus, garis bawah.');
  var dup = rposRows_('Users').filter(function (x) { return String(x.username).toLowerCase() === username && (!u || x.id !== u.id); })[0];
  if (dup) throw new Error('Username sudah dipakai.');
  if (!RPOS_ROLES[p.role]) throw new Error('Peran tidak valid.');
  if (p.role === 'SUPER_ADMIN' && actor.role !== 'SUPER_ADMIN') throw new Error('Hanya Pemilik yang dapat membuat akun Pemilik.');
  if (u && u.role === 'SUPER_ADMIN' && actor.role !== 'SUPER_ADMIN') throw new Error('Akun Pemilik hanya dapat diubah oleh Pemilik.');
  var isNew = !u;
  if (isNew) {
    rposLicenseCheckLimit_('users', rposRows_('Users').filter(function (x) { return rposBool_(x.active); }).length + 1);
    u = { id: rposId_('USR'), createdAt: rposNow_(), salt: Utilities.getUuid(), failCount: 0 };
    if (!p.password || String(p.password).length < 6) throw new Error('Kata sandi minimal 6 karakter.');
  }
  u.username = username;
  u.fullName = rposStr_(p.fullName, 80) || username;
  u.role = p.role;
  u.outletIds = Array.isArray(p.outletIds) ? p.outletIds.join(',') : rposStr_(p.outletIds);
  u.active = p.active === undefined ? true : !!p.active;
  if (p.password) {
    if (String(p.password).length < 6) throw new Error('Kata sandi minimal 6 karakter.');
    u.salt = Utilities.getUuid();
    u.passHash = rposHashPass_(String(p.password), u.salt);
    if (u.pinHash && !p.pin) u.pinHash = '';   // salt berubah -> PIN wajib di-set ulang
  }
  if (p.pin !== undefined && p.pin !== '') {
    if (!/^\d{6}$/.test(String(p.pin))) throw new Error('PIN supervisor harus 6 digit angka.');
    if (RPOS_APPROVER_ROLES.indexOf(u.role) < 0) throw new Error('PIN hanya untuk peran penyetuju (Kepala Toko ke atas).');
    u.pinHash = rposHashPass_(String(p.pin), u.salt + ':pin');
  }
  if (p.clearPin) u.pinHash = '';
  if (isNew) rposInsert_('Users', u); else rposUpdate_('Users', u);
  rposAudit_('AUTH', 'INFO', isNew ? 'USER_DIBUAT' : 'USER_DIUBAH', actor, '', u.username, (isNew ? 'Membuat' : 'Mengubah') + ' akun ' + u.fullName + ' (' + u.role + ')', 0);
  return rposUserList_(actor);
}

function rposUserList_(actor) {
  rposRequire_(actor, 'user.manage');
  return rposRows_('Users').map(function (u) {
    var c = rposClean_(u);
    c.hasPin = !!u.pinHash;
    c.roleLabel = RPOS_ROLES[u.role];
    return c;
  });
}

function rposChangeOwnPassword_(user, p) {
  if (rposHashPass_(String(p.oldPassword || ''), user.salt) !== user.passHash) throw new Error('Kata sandi lama salah.');
  if (!p.newPassword || String(p.newPassword).length < 6) throw new Error('Kata sandi baru minimal 6 karakter.');
  var oldPin = user.pinHash;
  user.salt = Utilities.getUuid();
  user.passHash = rposHashPass_(String(p.newPassword), user.salt);
  user.pinHash = '';
  if (oldPin && p.pin) user.pinHash = rposHashPass_(String(p.pin), user.salt + ':pin');
  rposUpdate_('Users', user);
  rposAudit_('AUTH', 'INFO', 'GANTI_SANDI', user, '', user.username, 'Pengguna mengganti kata sandi sendiri', 0);
  return { ok: true, pinReset: !!oldPin && !p.pin };
}

/* ===== Calc.gs ===== */
/**
 * Calc.gs — mesin hitung keranjang (promo, diskon, PPN, pembulatan).
 * FUNGSI MURNI: kode yang sama persis disalin ke Index.html agar hasil hitung offline = hasil hitung server.
 *
 * cart = { items:[{productId, qty, unitPrice?, isCustom?, customReason?, discManual?}], pointsUsed? }
 * ctx  = { products:{id:product}, promos:[...], settings:{...}, outlet:{isPkp}, today:'yyyy-MM-dd', outletId }
 */
function RPOS_calcCart(cart, ctx) {
  var S = ctx.settings || {};
  var R = function (n) { return Math.round(Number(n) || 0); };
  var items = [];
  var gross = 0, discAuto = 0, discManual = 0, totalQty = 0;
  var promoLabels = [];
  var needsApproval = [];
  var maxPct = Number(S.maxCashierDiscPct);
  if (!isFinite(maxPct)) maxPct = 5;

  var activePromos = (ctx.promos || []).filter(function (p) {
    var on = p.active === true || p.active === 'TRUE' || p.active === 'true';
    if (!on) return false;
    if (p.outletId && ctx.outletId && String(p.outletId) !== String(ctx.outletId)) return false;
    if (p.startDate && ctx.today && String(p.startDate).substring(0, 10) > ctx.today) return false;
    if (p.endDate && ctx.today && String(p.endDate).substring(0, 10) < ctx.today) return false;
    return true;
  });

  (cart.items || []).forEach(function (it, idx) {
    var prod = (ctx.products || {})[it.productId];
    if (!prod) return;
    var qty = Number(it.qty);
    if (!isFinite(qty) || qty <= 0) return;
    qty = Math.round(qty * 1000) / 1000;
    var listPrice = R(prod.price);
    var hasCustom = it.isCustom === true && it.unitPrice !== undefined && it.unitPrice !== null && it.unitPrice !== '' && isFinite(Number(it.unitPrice)) && Number(it.unitPrice) >= 0;
    var unitPrice = hasCustom ? R(it.unitPrice) : (it.unitPrice !== undefined && it.unitPrice !== null && it.unitPrice !== '' && !it.isCustom ? R(it.unitPrice) : listPrice);
    var isCustom = hasCustom && unitPrice !== listPrice;
    var lineGross = R(unitPrice * qty);

    // Promo otomatis HANYA untuk harga normal (perbaikan: versi asli tetap memberi promo pada harga nego)
    var bestDisc = 0, bestLabel = '';
    if (!isCustom) {
      activePromos.forEach(function (p) {
        var t = String(p.type);
        if (t.indexOf('TRX_') === 0) return;
        var match = (p.productId && String(p.productId) === String(prod.id)) ||
          (!p.productId && p.categoryId && String(p.categoryId) === String(prod.categoryId));
        if (!match) return;
        var minQty = Number(p.minQty) || 1;
        if (qty < minQty) return;
        var v = Number(p.value) || 0, d = 0;
        if (t === 'ITEM_AMOUNT') d = v * Math.floor(qty);
        else if (t === 'ITEM_PERCENT') d = lineGross * Math.min(100, v) / 100;
        else if (t === 'BUNDLE') d = Math.floor(qty / minQty) * v;
        d = Math.min(R(d), lineGross);
        if (d > bestDisc) { bestDisc = d; bestLabel = p.name; }
      });
    }
    if (bestLabel && promoLabels.indexOf(bestLabel) < 0) promoLabels.push(bestLabel);

    var manual = Math.max(0, R(it.discManual));
    manual = Math.min(manual, lineGross - bestDisc);           // perbaikan: diskon tidak boleh melebihi harga
    var subtotal = lineGross - bestDisc - manual;

    var floor = Number(prod.minPrice) > 0 ? Number(prod.minPrice) : Number(prod.cost) || 0;
    if (isCustom && unitPrice < floor) needsApproval.push({ idx: idx, reason: 'HARGA_DI_BAWAH_MINIMUM', detail: prod.name + ' Rp' + unitPrice + ' < batas Rp' + floor });
    if (manual > 0 && lineGross > 0 && (manual / lineGross) * 100 > maxPct) needsApproval.push({ idx: idx, reason: 'DISKON_MELEBIHI_BATAS', detail: prod.name + ' diskon ' + Math.round(manual / lineGross * 100) + '% > ' + maxPct + '%' });

    gross += lineGross; discAuto += bestDisc; discManual += manual; totalQty += qty;
    items.push({
      productId: prod.id, sku: prod.sku || '', barcode: prod.barcode || '', name: prod.name, unit: prod.unit || 'PCS',
      qty: qty, unitPrice: unitPrice, originalPrice: listPrice, isCustom: isCustom,
      customReason: isCustom ? (it.customReason || 'Tawar-menawar') : '',
      discAuto: bestDisc, discManual: manual, subtotal: subtotal,
      taxable: !(prod.taxable === false || prod.taxable === 'FALSE' || prod.taxable === 'false'),
      unitCost: R(prod.cost), promo: bestLabel
    });
  });

  var linesNet = gross - discAuto - discManual;

  // Promo level transaksi (pilih satu yang terbaik)
  var discTrx = 0, trxLabel = '';
  activePromos.forEach(function (p) {
    var t = String(p.type);
    if (t !== 'TRX_AMOUNT' && t !== 'TRX_PERCENT') return;
    if (linesNet < (Number(p.minSpend) || 0)) return;
    var v = Number(p.value) || 0;
    var d = t === 'TRX_AMOUNT' ? v : linesNet * Math.min(100, v) / 100;
    d = Math.min(R(d), linesNet);
    if (d > discTrx) { discTrx = d; trxLabel = p.name; }
  });
  if (trxLabel) promoLabels.push(trxLabel);

  // Penukaran poin member
  var pointValue = Number(S.pointValue) || 0;
  var pointsUsed = Math.max(0, Math.floor(Number(cart.pointsUsed) || 0));
  var discPoints = pointValue > 0 ? Math.min(R(pointsUsed * pointValue), linesNet - discTrx) : 0;
  if (pointValue > 0 && discPoints < pointsUsed * pointValue) pointsUsed = Math.floor(discPoints / pointValue);
  if (pointValue <= 0) pointsUsed = 0;

  var net = Math.max(0, linesNet - discTrx - discPoints);

  // PPN: hanya bila diaktifkan & outlet PKP; dihitung dari porsi barang kena pajak
  var taxOn = (S.taxEnabled === true || S.taxEnabled === 'TRUE' || S.taxEnabled === 'true') &&
    !(ctx.outlet && (ctx.outlet.isPkp === false || ctx.outlet.isPkp === 'FALSE' || ctx.outlet.isPkp === 'false'));
  if (cart.taxOff === true) taxOn = false;
  var rate = Number(S.taxRate);
  if (!isFinite(rate)) rate = 11;
  var taxableLines = 0;
  items.forEach(function (i) { if (i.taxable) taxableLines += i.subtotal; });
  var taxableNet = linesNet > 0 ? R(net * taxableLines / linesNet) : 0;
  var tax = 0, taxBase = net, grand = net;
  if (taxOn && rate > 0 && taxableNet > 0) {
    if (S.taxMode === 'EXCLUSIVE') {
      tax = R(taxableNet * rate / 100);
      taxBase = net;
      grand = net + tax;
    } else {
      var dpp = R(taxableNet * 100 / (100 + rate));
      tax = taxableNet - dpp;
      taxBase = net - tax;
      grand = net;
    }
  }

  // Pembulatan ke bawah (mis. Rp100) — selisih dicatat
  var roundTo = Number(S.roundTo) || 0;
  var rounding = 0;
  if (roundTo > 0 && cart.noRounding !== true) {
    var rounded = Math.floor(grand / roundTo) * roundTo;
    rounding = rounded - grand;
    grand = rounded;
  }

  return {
    items: items, grossSubtotal: gross, discAuto: discAuto, discManual: discManual, discTrx: discTrx,
    discPoints: discPoints, pointsUsed: pointsUsed, discountTotal: discAuto + discManual + discTrx + discPoints,
    net: net, taxEnabled: taxOn, taxRate: taxOn ? rate : 0, taxMode: S.taxMode === 'EXCLUSIVE' ? 'EXCLUSIVE' : 'INCLUSIVE',
    taxBase: taxBase, taxTotal: tax, rounding: rounding, grandTotal: grand, totalQty: totalQty,
    promos: promoLabels, needsApproval: needsApproval
  };
}

/* ===== Catalog.gs ===== */
/**
 * Catalog.gs — outlet, kategori, produk (multi-barcode, impor massal), promo, pelanggan/member, supplier
 */

/* ---------- Outlet ---------- */
function rposSaveOutlet_(user, p) {
  rposRequire_(user, 'org.manage');
  var o = p.id ? rposFind_('Outlets', 'id', p.id) : null;
  var code = rposStr_(p.code, 12).toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!code) throw new Error('Kode outlet wajib (huruf/angka, maks 12).');
  var dup = rposRows_('Outlets').filter(function (x) { return String(x.code).toUpperCase() === code && (!o || x.id !== o.id); })[0];
  if (dup) throw new Error('Kode outlet sudah dipakai.');
  var isNew = !o;
  if (isNew) {
    rposLicenseCheckLimit_('outlets', rposRows_('Outlets').filter(function (x) { return rposBool_(x.active); }).length + 1);
    o = { id: rposId_('OUT'), createdAt: rposNow_() };
  }
  o.code = code;
  o.name = rposStr_(p.name, 80) || code;
  o.address = rposStr_(p.address, 200);
  o.phone = rposStr_(p.phone, 30);
  o.npwp = rposStr_(p.npwp, 30);
  o.isPkp = p.isPkp === undefined ? true : !!p.isPkp;
  o.receiptFooter = rposStr_(p.receiptFooter, 300);
  o.active = p.active === undefined ? true : !!p.active;
  // lokasi peta (opsional)
  var lat = p.lat === '' || p.lat === undefined || p.lat === null ? '' : Number(p.lat), lng = p.lng === '' || p.lng === undefined || p.lng === null ? '' : Number(p.lng);
  if (lat !== '' && (!isFinite(lat) || lat < -90 || lat > 90)) throw new Error('Garis lintang (latitude) tidak valid.');
  if (lng !== '' && (!isFinite(lng) || lng < -180 || lng > 180)) throw new Error('Garis bujur (longitude) tidak valid.');
  if ((lat === '') !== (lng === '')) throw new Error('Isi latitude dan longitude sekaligus, atau kosongkan keduanya.');
  o.lat = lat === '' ? '' : Math.round(lat * 1e6) / 1e6;
  o.lng = lng === '' ? '' : Math.round(lng * 1e6) / 1e6;
  o.hours = rposStr_(p.hours, 120);
  o.mapInfo = rposStr_(p.mapInfo, 500);
  o.wa = rposStr_(p.wa, 20).replace(/[^0-9+]/g, '');
  o.postal = rposStr_(p.postal, 10).replace(/[^0-9]/g, '');
  if (isNew) rposInsert_('Outlets', o); else rposUpdate_('Outlets', o);
  rposAudit_('SYSTEM', 'INFO', isNew ? 'OUTLET_DIBUAT' : 'OUTLET_DIUBAH', user, o.id, o.code, o.name, 0);
  return rposRows_('Outlets').map(rposClean_);
}

/* ---------- Kategori ---------- */
function rposSaveCategory_(user, p) {
  rposRequire_(user, 'catalog.manage');
  var name = rposStr_(p.name, 60);
  if (!name) throw new Error('Nama kategori wajib.');
  var c = p.id ? rposFind_('Categories', 'id', p.id) : null;
  if (!c) {
    var ex = rposRows_('Categories').filter(function (x) { return String(x.name).toLowerCase() === name.toLowerCase(); })[0];
    if (ex) return ex;
    c = { id: rposId_('CAT'), name: name, createdAt: rposNow_() };
    rposInsert_('Categories', c);
  } else { c.name = name; rposUpdate_('Categories', c); }
  return rposClean_(c);
}

/* ---------- Produk ---------- */
function rposProductMap_() {
  if (RPOS_MEMO.__pmap) return RPOS_MEMO.__pmap;
  var m = {};
  rposRows_('Products').forEach(function (p) { m[p.id] = p; });
  RPOS_MEMO.__pmap = m;
  return m;
}

function rposBarcodeIndex_(exceptId) {
  var idx = {};
  rposRows_('Products').forEach(function (p) {
    if (p.id === exceptId) return;
    [String(p.barcode || '')].concat(String(p.barcodes || '').split(',')).forEach(function (b) {
      b = b.trim();
      if (b) idx[b] = p;
    });
  });
  return idx;
}

function rposNormalizeProduct_(p, existing) {
  var o = existing || { id: rposId_('PRD') };
  o.sku = rposStr_(p.sku, 40) || o.sku || ('SKU' + String(Date.now()).slice(-7));
  o.barcode = rposStr_(p.barcode, 40).replace(/\s/g, '');
  o.barcodes = (Array.isArray(p.barcodes) ? p.barcodes.join(',') : rposStr_(p.barcodes, 300)).replace(/\s/g, '');
  o.name = rposStr_(p.name, 120);
  if (!o.name) throw new Error('Nama produk wajib diisi.');
  o.categoryId = rposStr_(p.categoryId);
  o.unit = rposStr_(p.unit, 10).toUpperCase() || 'PCS';
  o.cost = Math.max(0, Math.round(rposNum_(p.cost)));
  o.price = Math.max(0, Math.round(rposNum_(p.price)));
  o.minPrice = Math.max(0, Math.round(rposNum_(p.minPrice)));
  if (o.price <= 0) throw new Error('Harga jual "' + o.name + '" harus lebih dari 0.');
  o.taxable = p.taxable === undefined ? true : !!p.taxable;
  o.minStock = Math.max(0, rposNum_(p.minStock));
  o.active = p.active === undefined ? true : !!p.active;
  // toko online (dipertahankan bila tidak dikirim, mis. impor CSV kasir)
  if (p.online !== undefined) o.online = !!p.online; else if (o.online === undefined) o.online = false;
  if (p.onlinePrice !== undefined) o.onlinePrice = Math.max(0, Math.round(rposNum_(p.onlinePrice)));
  if (p.comparePrice !== undefined) o.comparePrice = Math.max(0, Math.round(rposNum_(p.comparePrice)));
  if (p.weight !== undefined) o.weight = Math.max(0, Math.round(rposNum_(p.weight)));
  if (p.description !== undefined) o.description = rposStr_(p.description, 3000);
  o.updatedAt = rposNow_();
  return o;
}

function rposSaveProduct_(user, p) {
  rposRequire_(user, 'catalog.manage');
  var ex = p.id ? rposFind_('Products', 'id', p.id) : null;
  var before = ex ? { price: ex.price, cost: ex.cost, name: ex.name } : null;
  if (!ex) rposLicenseCheckLimit_('products', rposRows_('Products').length + 1);
  var o = rposNormalizeProduct_(p, ex);
  var idx = rposBarcodeIndex_(o.id);
  [o.barcode].concat(String(o.barcodes).split(',')).forEach(function (b) {
    if (b && idx[b]) throw new Error('Barcode ' + b + ' sudah dipakai produk "' + idx[b].name + '".');
  });
  var skuDup = rposRows_('Products').filter(function (x) { return x.id !== o.id && String(x.sku) === String(o.sku); })[0];
  if (skuDup) throw new Error('SKU ' + o.sku + ' sudah dipakai "' + skuDup.name + '".');
  if (ex) rposUpdate_('Products', o); else rposInsert_('Products', o);
  delete RPOS_MEMO.__pmap;
  if (before && (before.price !== o.price || before.cost !== o.cost)) {
    rposAudit_('INVENTORY', 'WARNING', 'HARGA_DIUBAH', user, '', o.sku, o.name + ': harga ' + before.price + ' → ' + o.price + ', HPP ' + before.cost + ' → ' + o.cost, o.price, { before: before });
  } else {
    rposAudit_('INVENTORY', 'INFO', ex ? 'PRODUK_DIUBAH' : 'PRODUK_DIBUAT', user, '', o.sku, o.name, o.price);
  }
  if (!ex && rposNum_(p.initialStock) > 0 && p.outletId) {
    rposRequireOutlet_(user, p.outletId);
    rposMoveStock_(p.outletId, o, rposNum_(p.initialStock), 'OPENING_BALANCE', 'PRODUK', o.id, user, 'Stok awal', o.cost);
  }
  return rposClean_(o);
}

/** Impor massal produk dari CSV (sudah diurai di klien). Baris dengan SKU yang sama akan diperbarui. */
function rposImportProducts_(user, p) {
  rposRequire_(user, 'catalog.manage');
  var rows = p.rows || [];
  if (rows.length > 2000) throw new Error('Maksimal 2.000 baris per impor.');
  var bySku = {};
  rposRows_('Products').forEach(function (x) { bySku[String(x.sku)] = x; });
  var catByName = {};
  rposRows_('Categories').forEach(function (c) { catByName[String(c.name).toLowerCase()] = c; });
  var inserts = [], updates = [], errors = [];
  var newCount = 0;
  rows.forEach(function (r, i) {
    try {
      var catName = rposStr_(r.category);
      var cat = catName ? catByName[catName.toLowerCase()] : null;
      if (catName && !cat) {
        cat = { id: rposId_('CAT'), name: catName, createdAt: rposNow_() };
        rposInsert_('Categories', cat);
        catByName[catName.toLowerCase()] = cat;
      }
      var ex = bySku[String(r.sku)];
      if (!ex) newCount++;
      var o = rposNormalizeProduct_({
        sku: r.sku, barcode: r.barcode, name: r.name, categoryId: cat ? cat.id : '', unit: r.unit,
        cost: r.cost, price: r.price, minPrice: r.minPrice, minStock: r.minStock,
        taxable: r.taxable === undefined || r.taxable === '' ? true : !/^(0|n|no|tidak|false)$/i.test(String(r.taxable))
      }, ex);
      if (ex) updates.push(o); else { inserts.push(o); bySku[o.sku] = o; }
    } catch (e) { errors.push('Baris ' + (i + 2) + ': ' + e.message); }
  });
  rposLicenseCheckLimit_('products', rposRows_('Products').length + newCount);
  rposInsert_('Products', inserts);
  rposUpdateMany_('Products', updates);
  delete RPOS_MEMO.__pmap;
  rposAudit_('INVENTORY', 'INFO', 'IMPOR_PRODUK', user, '', 'CSV', inserts.length + ' baru, ' + updates.length + ' diperbarui, ' + errors.length + ' gagal', 0);
  return { inserted: inserts.length, updated: updates.length, errors: errors.slice(0, 50) };
}

/* ---------- Promo ---------- */
var RPOS_PROMO_TYPES = {
  ITEM_AMOUNT: 'Potongan Rp per unit (min. qty)',
  ITEM_PERCENT: 'Diskon % per baris (min. qty)',
  BUNDLE: 'Paket: setiap N unit potong Rp',
  TRX_AMOUNT: 'Potongan Rp per transaksi (min. belanja)',
  TRX_PERCENT: 'Diskon % per transaksi (min. belanja)'
};

function rposSavePromo_(user, p) {
  rposRequire_(user, 'promo.manage');
  rposLicenseCheckFeature_('promo');
  if (!RPOS_PROMO_TYPES[p.type]) throw new Error('Jenis promo tidak valid.');
  var o = p.id ? rposFind_('Promos', 'id', p.id) : null;
  var isNew = !o;
  if (isNew) o = { id: rposId_('PRM') };
  o.name = rposStr_(p.name, 80) || 'Promo';
  o.type = p.type;
  o.productId = p.type.indexOf('TRX_') === 0 ? '' : rposStr_(p.productId);
  o.categoryId = p.type.indexOf('TRX_') === 0 || o.productId ? '' : rposStr_(p.categoryId);
  if (p.type.indexOf('TRX_') !== 0 && !o.productId && !o.categoryId) throw new Error('Pilih produk atau kategori untuk promo ini.');
  o.minQty = Math.max(1, rposNum_(p.minQty) || 1);
  o.value = Math.max(0, rposNum_(p.value));
  if (/PERCENT/.test(p.type) && o.value > 100) throw new Error('Persentase maksimal 100.');
  o.minSpend = Math.max(0, rposNum_(p.minSpend));
  o.startDate = rposStr_(p.startDate, 10);
  o.endDate = rposStr_(p.endDate, 10);
  o.outletId = rposStr_(p.outletId);
  o.active = p.active === undefined ? true : !!p.active;
  if (isNew) rposInsert_('Promos', o); else rposUpdate_('Promos', o);
  rposAudit_('TRANSACTION', 'INFO', isNew ? 'PROMO_DIBUAT' : 'PROMO_DIUBAH', user, o.outletId, o.name, RPOS_PROMO_TYPES[o.type] + ' nilai ' + o.value, 0);
  return rposRows_('Promos').map(rposClean_);
}

/* ---------- Pelanggan / Member ---------- */
function rposNormPhone_(ph) {
  ph = String(ph || '').replace(/[^\d+]/g, '');
  if (ph.indexOf('+62') === 0) ph = '0' + ph.substring(3);
  else if (ph.indexOf('62') === 0 && ph.length > 9) ph = '0' + ph.substring(2);
  return ph;
}

function rposSaveCustomer_(user, p) {
  rposRequire_(user, 'customer.manage');
  rposLicenseCheckFeature_('member');
  var phone = rposNormPhone_(p.phone);
  var c = p.id ? rposFind_('Customers', 'id', p.id) : null;
  if (!c && phone) c = rposFind_('Customers', 'phone', phone);
  var isNew = !c;
  if (isNew) c = { id: p.id && /^CUS-/.test(p.id) ? p.id : rposId_('CUS'), points: 0, totalSpent: 0, visits: 0, createdAt: rposNow_() };
  c.name = rposStr_(p.name, 80) || c.name || 'Pelanggan';
  if (phone) c.phone = phone;
  c.email = rposStr_(p.email, 80) || c.email || '';
  if (p.creditLimit !== undefined || p.termDays !== undefined) {
    if (!rposCan_(user, 'debt.manage')) { if (!isNew) throw new Error('Batas kredit hanya dapat diubah oleh Kepala Toko / Keuangan.'); }
    else {
      if (p.creditLimit !== undefined) c.creditLimit = Math.max(0, Math.round(rposNum_(p.creditLimit)));
      if (p.termDays !== undefined) c.termDays = Math.max(0, Math.min(365, Math.round(rposNum_(p.termDays))));
    }
  }
  if (isNew) rposInsert_('Customers', c); else rposUpdate_('Customers', c);
  return rposClean_(c);
}

/* ---------- Supplier ---------- */
function rposSaveSupplier_(user, p) {
  rposRequire_(user, 'po.manage');
  var s = p.id ? rposFind_('Suppliers', 'id', p.id) : null;
  var isNew = !s;
  if (isNew) s = { id: rposId_('SUP'), createdAt: rposNow_() };
  s.name = rposStr_(p.name, 100);
  if (!s.name) throw new Error('Nama supplier wajib.');
  s.contact = rposStr_(p.contact, 80);
  s.phone = rposStr_(p.phone, 30);
  s.address = rposStr_(p.address, 200);
  s.terms = rposStr_(p.terms, 40);
  s.active = p.active === undefined ? true : !!p.active;
  if (isNew) rposInsert_('Suppliers', s); else rposUpdate_('Suppliers', s);
  return rposRows_('Suppliers').map(rposClean_);
}


/* ---------- Foto produk ----------
 * Foto ukuran penuh (±800 px) disimpan sebagai file di Google Drive (folder "Retail POS - Foto Produk").
 * Thumbnail kecil (≤45.000 karakter, aman untuk batas 50.000/sel) disimpan di sheet Photos agar bisa
 * di-cache perangkat kasir & tampil saat offline. Bootstrap hanya membawa photoVer (angka kecil)
 * sehingga login tetap ringan.
 */
var RPOS_THUMB_MAX = 45000;
var RPOS_PHOTO_MAX = 1500000;

function rposPhotoFolder_() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('RPOS_PHOTO_FOLDER');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) { } }
  var f = DriveApp.createFolder('Retail POS - Foto Produk');
  props.setProperty('RPOS_PHOTO_FOLDER', f.getId());
  return f;
}

function rposSavePhoto_(user, p) {
  rposRequire_(user, 'catalog.manage');
  var prod = rposFind_('Products', 'id', p.productId);
  if (!prod) throw new Error('Produk tidak ditemukan.');
  var row = rposFind_('Photos', 'productId', prod.id);
  if (prod.photoId) { try { DriveApp.getFileById(prod.photoId).setTrashed(true); } catch (e) { } }
  if (p.remove) {
    prod.photoId = ''; prod.photoVer = '';
    rposUpdate_('Products', prod);
    if (row) rposDeleteRow_('Photos', row);
    rposAudit_('INVENTORY', 'INFO', 'FOTO_DIHAPUS', user, '', prod.sku, prod.name, 0);
    return { photoId: '', photoVer: '' };
  }
  var full = String(p.full || ''), thumb = String(p.thumb || '');
  var m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+\/=]+)$/.exec(full);
  if (!m) throw new Error('Format foto tidak didukung (JPEG/PNG/WebP).');
  if (full.length > RPOS_PHOTO_MAX) throw new Error('Foto terlalu besar. Maksimal ±1 MB setelah dikompres.');
  if (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+\/=]+$/.test(thumb) || thumb.length > RPOS_THUMB_MAX) throw new Error('Thumbnail tidak valid atau melebihi 45.000 karakter.');
  var ext = m[1] === 'jpeg' ? 'jpg' : m[1];
  var blob = Utilities.newBlob(Utilities.base64Decode(m[2]), 'image/' + m[1], (prod.sku || prod.id) + '.' + ext);
  var file = rposPhotoFolder_().createFile(blob);
  prod.photoId = file.getId();
  prod.photoVer = Date.now();
  prod.updatedAt = rposNow_();
  rposUpdate_('Products', prod);
  if (row) { row.thumb = thumb; row.updatedAt = rposNow_(); rposUpdate_('Photos', row); }
  else rposInsert_('Photos', { productId: prod.id, thumb: thumb, updatedAt: rposNow_() });
  delete RPOS_MEMO.__pmap;
  rposAudit_('INVENTORY', 'INFO', 'FOTO_DIUNGGAH', user, '', prod.sku, prod.name, 0);
  return { photoId: prod.photoId, photoVer: prod.photoVer };
}

/** Thumbnail banyak produk sekaligus: {ids:[...]} → {productId: dataUrl} */
function rposPhotoThumbs_(user, p) {
  rposRequire_(user, 'catalog.view');
  var want = {};
  (p.ids || []).slice(0, 150).forEach(function (id) { want[String(id)] = 1; });
  var out = {};
  rposRows_('Photos').forEach(function (r) { if (want[r.productId]) out[r.productId] = r.thumb; });
  return out;
}

/** Foto ukuran penuh untuk zoom: dibaca dari Drive (tidak perlu berbagi publik). */
function rposPhotoFull_(user, p) {
  rposRequire_(user, 'catalog.view');
  var prod = rposFind_('Products', 'id', p.productId);
  if (!prod || !prod.photoId) throw new Error('Produk ini belum punya foto.');
  var blob = DriveApp.getFileById(prod.photoId).getBlob();
  return { productId: prod.id, photoVer: prod.photoVer, data: 'data:' + blob.getContentType() + ';base64,' + Utilities.base64Encode(blob.getBytes()) };
}


/* ---------- Peta outlet: lokasi, jam buka & galeri foto ----------
 * Foto asli di Drive (folder foto produk), thumbnail JPEG ≤ 45.000 karakter per baris OutletPhotos.
 */
var RPOS_OUTLET_PHOTO_MAX = 8;

/** Status buka sekarang dari teks jam buka, mis. "08:00-21:00" atau "Sen-Sab 08:00-21:00; Min 09:00-17:00". */
function rposOpenNow_(hours, d) {
  hours = String(hours || '').trim();
  if (!hours) return null;
  if (/24\s*jam/i.test(hours)) return true;
  d = d || new Date();
  var day = new Date(Utilities.formatDate(d, rposTz_(), 'yyyy-MM-dd') + 'T12:00:00Z').getUTCDay();   // 0=Min..6=Sab
  var hm = Utilities.formatDate(d, rposTz_(), 'HH:mm');
  var names = { min: 0, sen: 1, sel: 2, rab: 3, kam: 4, jum: 5, sab: 6 };
  var any = null;
  hours.split(/[;\n]/).forEach(function (part) {
    var m = /(\d{1,2})[.:](\d{2})\s*[-–]\s*(\d{1,2})[.:](\d{2})/.exec(part);
    if (!m) return;
    var days = null, dm = /(min|sen|sel|rab|kam|jum|sab)\w*\s*(?:[-–]\s*(min|sen|sel|rab|kam|jum|sab)\w*)?/i.exec(part.slice(0, m.index));
    if (dm) {
      var a = names[dm[1].toLowerCase()], b = dm[2] ? names[dm[2].toLowerCase()] : a; days = [];
      for (var i = a; ; i = (i + 1) % 7) { days.push(i); if (i === b || days.length > 7) break; }
    }
    if (days && days.indexOf(day) < 0) { if (any === null) any = false; return; }
    var from = ('0' + m[1]).slice(-2) + ':' + m[2], to = ('0' + m[3]).slice(-2) + ':' + m[4];
    var open = to > from ? (hm >= from && hm < to) : (hm >= from || hm < to);
    any = any || open;
  });
  return any;
}

function rposOutletPhotosOf_(outletId, withThumb) {
  return rposRows_('OutletPhotos').filter(function (r) { return r.outletId === outletId; })
    .sort(function (a, b) { return rposNum_(a.sort) - rposNum_(b.sort); })
    .map(function (r) { return { id: r.id, caption: r.caption, thumb: withThumb ? r.thumb : '', hasFull: !!r.fileId }; });
}

/** Data peta untuk staf: semua outlet yang boleh dilihat + foto + ringkasan hari ini (sesuai izin). */
function rposOutletMap_(user) {
  rposRequire_(user, 'map.view');
  var ids = rposOutletIds_(user), today = rposToday_();
  var sales = {}, stockLow = {};
  if (rposCan_(user, 'report.sales')) {
    rposRecentRows_('Sales', function (r) { return String(r.date) === today; }, rposStopBefore_(today)).forEach(function (r) {
      if (r.status === 'VOIDED') return;
      var x = sales[r.outletId] = sales[r.outletId] || { omzet: 0, trx: 0, online: 0 };
      x.omzet += rposNum_(r.grandTotal) - rposNum_(r.refundTotal); x.trx++;
      if (r.channel && r.channel !== 'POS') x.online++;
    });
  }
  if (rposCan_(user, 'stock.view')) {
    var pm = rposProductMap_();
    rposRows_('Stock').forEach(function (s) {
      var pr = pm[s.productId];
      if (pr && rposBool_(pr.active) && rposNum_(pr.minStock) > 0 && rposNum_(s.qty) <= rposNum_(pr.minStock)) stockLow[s.outletId] = (stockLow[s.outletId] || 0) + 1;
    });
  }
  var openOrders = {};
  if (rposLicenseHas_('shop') && rposCan_(user, 'shop.view')) {
    rposRows_('ShopOrders').forEach(function (o) { if (['NEW', 'PAID', 'PROCESSING'].indexOf(o.status) >= 0) openOrders[o.outletId] = (openOrders[o.outletId] || 0) + 1; });
  }
  return rposRows_('Outlets').filter(function (o) { return ids.indexOf(o.id) >= 0; }).map(function (o) {
    var c = rposClean_(o);
    c.photos = rposOutletPhotosOf_(o.id, true);
    c.openNow = rposOpenNow_(o.hours);
    c.today = sales[o.id] || (rposCan_(user, 'report.sales') ? { omzet: 0, trx: 0, online: 0 } : null);
    c.lowStock = rposCan_(user, 'stock.view') ? (stockLow[o.id] || 0) : null;
    c.openOrders = openOrders[o.id] || 0;
    return c;
  });
}

function rposOutletPhotoSave_(user, p) {
  rposRequire_(user, 'org.manage');
  var o = rposFind_('Outlets', 'id', p.outletId);
  if (!o) throw new Error('Outlet tidak ditemukan.');
  var thumb = String(p.thumb || ''), full = String(p.full || '');
  if (!/^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(thumb) || thumb.length > RPOS_THUMB_MAX) throw new Error('Thumbnail foto tidak valid.');
  if (full && (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+\/=]+$/.test(full) || full.length > RPOS_PHOTO_MAX)) throw new Error('Foto terlalu besar atau format tidak didukung.');
  var list = rposRows_('OutletPhotos').filter(function (r) { return r.outletId === o.id; });
  var row = p.id ? list.filter(function (r) { return r.id === p.id; })[0] : null;
  if (!row && list.length >= RPOS_OUTLET_PHOTO_MAX) throw new Error('Maksimal ' + RPOS_OUTLET_PHOTO_MAX + ' foto per outlet.');
  if (full) {
    var mm = /^data:(image\/[a-z]+);base64,(.+)$/.exec(full);
    var file = rposPhotoFolder_().createFile(Utilities.newBlob(Utilities.base64Decode(mm[2]), mm[1], 'outlet-' + o.code + '-' + Date.now() + '.jpg'));
    if (row && row.fileId) { try { DriveApp.getFileById(row.fileId).setTrashed(true); } catch (e) { } }
    if (row) row.fileId = file.getId(); else p.fileId = file.getId();
  }
  if (row) {
    row.thumb = thumb; row.caption = rposStr_(p.caption, 120); row.updatedAt = rposNow_();
    rposUpdate_('OutletPhotos', row);
  } else {
    row = { id: rposId_('OPH'), outletId: o.id, thumb: thumb, fileId: p.fileId || '', caption: rposStr_(p.caption, 120), sort: list.length, updatedAt: rposNow_() };
    rposInsert_('OutletPhotos', row);
  }
  rposAudit_('SYSTEM', 'INFO', 'FOTO_OUTLET', user, o.id, o.code, 'Foto outlet disimpan' + (row.caption ? ': ' + row.caption : ''), 0);
  return rposOutletPhotosOf_(o.id, true);
}

function rposOutletPhotoDelete_(user, p) {
  rposRequire_(user, 'org.manage');
  var row = rposFind_('OutletPhotos', 'id', p.id);
  if (!row) throw new Error('Foto tidak ditemukan.');
  if (row.fileId) { try { DriveApp.getFileById(row.fileId).setTrashed(true); } catch (e) { } }
  rposDeleteRow_('OutletPhotos', row);
  return rposOutletPhotosOf_(row.outletId, true);
}

function rposOutletPhotoOrder_(user, p) {
  rposRequire_(user, 'org.manage');
  var rows = rposRows_('OutletPhotos').filter(function (r) { return r.outletId === p.outletId; });
  (p.ids || []).forEach(function (id, i) { rows.forEach(function (r) { if (r.id === id) r.sort = i; }); });
  rposUpdateMany_('OutletPhotos', rows);
  return rposOutletPhotosOf_(p.outletId, true);
}

/** Foto ukuran penuh (dari Drive). Publik hanya untuk outlet aktif. */
function rposOutletPhotoFull_(user, p) {
  var row = rposFind_('OutletPhotos', 'id', p.id);
  if (!row) throw new Error('Foto tidak ditemukan.');
  var o = rposFind_('Outlets', 'id', row.outletId);
  if (!o || (!user && !rposBool_(o.active))) throw new Error('Foto tidak tersedia.');
  if (!row.fileId) return { id: row.id, data: row.thumb };
  var blob = DriveApp.getFileById(row.fileId).getBlob();
  return { id: row.id, data: 'data:' + blob.getContentType() + ';base64,' + Utilities.base64Encode(blob.getBytes()) };
}

/* ===== Sales.gs ===== */
/**
 * Sales.gs — shift kasir, sinkron antrean offline, checkout (idempoten), void, retur sebagian, riwayat & struk digital
 */

var RPOS_PAY_ACCOUNT = { CASH: '1010', QRIS: '1030', DEBIT: '1040', CREDIT: '1040', TRANSFER: '1020', PIUTANG: '1060', PG: '1035', MARKETPLACE: '1070', COD: '1080' };
var RPOS_PAY_LABEL = { CASH: 'Tunai', QRIS: 'QRIS', DEBIT: 'Kartu Debit', CREDIT: 'Kartu Kredit', TRANSFER: 'Transfer Bank', PIUTANG: 'Tempo/Kasbon', PG: 'Pembayaran Online', MARKETPLACE: 'Saldo Marketplace', COD: 'COD' };

/* ---------- Sinkron antrean operasi dari perangkat kasir ---------- */
/**
 * ops: [{opId, op:'shift.open'|'cash.move'|'sale'|'shift.close'|'customer', data:{...}, at}]
 * Diproses berurutan & idempoten. Hasil per operasi dikembalikan agar klien dapat menghapus antrean yang sukses.
 */
function rposSync_(user, p) {
  var ops = (p.ops || []).slice(0, 60);
  var results = [];
  rposWithLock_(function () {
    ops.forEach(function (o) {
      try {
        var r;
        if (o.op === 'shift.open') r = rposShiftOpen_(user, o.data);
        else if (o.op === 'cash.move') r = rposCashMove_(user, o.data);
        else if (o.op === 'sale') r = rposProcessSale_(user, o.data);
        else if (o.op === 'shift.close') r = rposShiftClose_(user, o.data);
        else if (o.op === 'customer') r = rposSaveCustomer_(user, o.data);
        else if (o.op === 'debt.pay') r = rposDebtPay_(user, o.data);
        else if (o.op === 'attach') r = rposAttachSave_(user, o.data);
        else throw new Error('Operasi tidak dikenal: ' + o.op);
        results.push({ opId: o.opId, ok: true, data: r });
      } catch (e) {
        // buang perubahan setengah jadi agar operasi gagal tidak memotong stok / menulis jurnal
        RPOS_STOCK_DIRTY = {}; RPOS_LEDGER_BUF = []; RPOS_JOURNAL_BUF = [];
        ['__sidx', '__rows_Stock', '__rows_Shifts', '__rows_Customers', '__rows_Sales', '__rows_Counters', '__pmap', '__rows_Products'].forEach(function (k) { delete RPOS_MEMO[k]; });
        results.push({ opId: o.opId, ok: false, error: String(e.message || e) });
      }
      // tulis setiap operasi agar operasi berikutnya membaca data terbaru
      rposFlushStock_();
      rposFlushJournal_();
    });
  });
  return { results: results, serverTime: rposNow_() };
}

/* ---------- Shift ---------- */
function rposShiftOpen_(user, d) {
  rposRequire_(user, 'pos.sell');
  rposRequireOutlet_(user, d.outletId);
  var ex = rposFind_('Shifts', 'id', d.id);
  if (ex) return rposClean_(ex);                                         // idempoten
  var register = rposStr_(d.register, 10).toUpperCase() || 'K1';
  var clash = rposRows_('Shifts').filter(function (s) { return s.status === 'OPEN' && s.outletId === d.outletId && String(s.register) === register; })[0];
  if (clash) {
    rposAudit_('TRANSACTION', 'WARNING', 'SHIFT_GANDA', user, d.outletId, register, 'Shift ' + clash.id + ' (' + clash.cashierName + ') masih terbuka di register yang sama', 0);
  }
  var s = {
    id: rposStr_(d.id, 40) || rposId_('SHF'), outletId: d.outletId, register: register, userId: d.cashierId || user.id,
    cashierName: d.cashierName || user.fullName, status: 'OPEN', openedAt: d.openedAt || rposNow_(), openingCash: Math.max(0, Math.round(rposNum_(d.openingCash))),
    cashSales: 0, nonCashSales: 0, cashIn: 0, cashOut: 0, cashRefund: 0, expectedCash: Math.max(0, Math.round(rposNum_(d.openingCash))), trxCount: 0, notes: rposStr_(d.notes, 200)
  };
  rposInsert_('Shifts', s);
  rposAudit_('TRANSACTION', 'INFO', 'SHIFT_BUKA', user, d.outletId, register, 'Modal awal Rp' + s.openingCash, s.openingCash);
  return rposClean_(s);
}

function rposShiftExpected_(s) {
  return rposNum_(s.openingCash) + rposNum_(s.cashSales) + rposNum_(s.cashIn) - rposNum_(s.cashOut) - rposNum_(s.cashRefund);
}

function rposCashMove_(user, d) {
  var s = rposFind_('Shifts', 'id', d.shiftId);
  if (!s) throw new Error('Shift tidak ditemukan (sinkronkan pembukaan shift terlebih dahulu).');
  if (rposFind_('CashMoves', 'id', d.id)) return { duplicate: true };
  var type = String(d.type);
  if (['DROP', 'PAYOUT', 'PAYIN'].indexOf(type) < 0) throw new Error('Jenis kas tidak valid.');
  var amt = Math.max(0, Math.round(rposNum_(d.amount)));
  if (!amt) throw new Error('Nominal harus lebih dari 0.');
  var m = { id: d.id || rposId_('CSH'), shiftId: s.id, outletId: s.outletId, ts: d.ts || rposNow_(), type: type, amount: amt, notes: rposStr_(d.notes, 200), user: d.userName || user.fullName };
  rposInsert_('CashMoves', m);
  if (type === 'PAYIN') s.cashIn = rposNum_(s.cashIn) + amt; else s.cashOut = rposNum_(s.cashOut) + amt;
  s.expectedCash = rposShiftExpected_(s);
  rposUpdate_('Shifts', s);
  var label = { DROP: 'Setor kas (cash drop)', PAYOUT: 'Kas keluar / biaya', PAYIN: 'Kas masuk' }[type];
  if (type === 'PAYOUT') rposJournal_(s.outletId, 'CASH', m.id, [{ a: '6020', d: amt, m: m.notes || 'Kas keluar' }, { a: '1010', c: amt }], label, m.ts);
  if (type === 'DROP') rposJournal_(s.outletId, 'CASH', m.id, [{ a: '1020', d: amt }, { a: '1010', c: amt }], label, m.ts);
  if (type === 'PAYIN') rposJournal_(s.outletId, 'CASH', m.id, [{ a: '1010', d: amt }, { a: '3010', c: amt }], label, m.ts);
  rposAudit_('TRANSACTION', 'INFO', 'KAS_' + type, user, s.outletId, s.register, label + ' Rp' + amt + (m.notes ? ' — ' + m.notes : ''), amt);
  return rposClean_(m);
}

function rposShiftClose_(user, d) {
  var s = rposFind_('Shifts', 'id', d.shiftId);
  if (!s) throw new Error('Shift tidak ditemukan.');
  if (s.status !== 'OPEN') return rposClean_(s);
  if (s.userId !== user.id && !rposCan_(user, 'shift.force')) throw new Error('Shift milik kasir lain hanya dapat ditutup paksa oleh Kepala Toko.');
  var actual = Math.round(rposNum_(d.actualCash));
  s.expectedCash = rposShiftExpected_(s);
  s.actualCash = actual;
  s.discrepancy = actual - s.expectedCash;
  s.status = s.userId === user.id ? 'CLOSED' : 'FORCE_CLOSED';
  s.closedAt = d.closedAt || rposNow_();
  s.closedBy = user.fullName;
  s.notes = [s.notes, rposStr_(d.notes, 200)].filter(String).join(' | ');
  rposUpdate_('Shifts', s);
  if (s.discrepancy) {
    var v = Math.abs(s.discrepancy);
    if (s.discrepancy < 0) rposJournal_(s.outletId, 'SHIFT', s.id, [{ a: '6020', d: v }, { a: '1010', c: v }], 'Selisih kurang kas shift', s.closedAt);
    else rposJournal_(s.outletId, 'SHIFT', s.id, [{ a: '1010', d: v }, { a: '7010', c: v }], 'Selisih lebih kas shift', s.closedAt);
  }
  var sev = !s.discrepancy ? 'INFO' : (Math.abs(s.discrepancy) >= 50000 ? 'CRITICAL' : 'WARNING');
  rposAudit_('TRANSACTION', sev, 'SHIFT_TUTUP', user, s.outletId, s.register,
    'Kas seharusnya Rp' + s.expectedCash + ', fisik Rp' + actual + ', selisih Rp' + s.discrepancy, s.discrepancy);
  return rposShiftReport_(user, { shiftId: s.id });
}

function rposShiftReport_(user, p) {
  var s = rposFind_('Shifts', 'id', p.shiftId);
  if (!s) throw new Error('Shift tidak ditemukan.');
  rposRequireOutlet_(user, s.outletId);
  var since = rposDateOf_(s.openedAt);
  var sales = rposRecentRows_('Sales', function (r) { return r.shiftId === s.id; }, rposStopBefore_(since));
  var pay = {};
  var voided = 0, refunds = 0;
  sales.forEach(function (x) {
    if (x.status === 'VOIDED') { voided++; return; }
    rposJson_(x.payments, []).forEach(function (pm) { pay[pm.method] = (pay[pm.method] || 0) + rposNum_(pm.amount) - (pm.method === 'CASH' ? rposNum_(x.change) : 0); });
    refunds += rposNum_(x.refundTotal);
  });
  var moves = rposFilter_('CashMoves', 'shiftId', s.id).map(rposClean_);
  var o = rposClean_(s);
  o.expectedCash = rposShiftExpected_(s);
  o.payments = pay;
  o.voidCount = voided;
  o.refunds = refunds;
  o.moves = moves;
  o.salesCount = sales.length - voided;
  return o;
}

function rposShiftList_(user, p) {
  rposRequireOutlet_(user, p.outletId);
  var since = p.from || rposDateOf_(new Date(Date.now() - 7 * 86400000).toISOString());
  return rposRows_('Shifts').filter(function (s) {
    return s.outletId === p.outletId && (s.status === 'OPEN' || rposDateOf_(s.openedAt) >= since) &&
      (rposCan_(user, 'report.sales') || s.userId === user.id);
  }).reverse().map(function (s) { var c = rposClean_(s); c.expectedCash = rposShiftExpected_(s); return c; });
}

/* ---------- Checkout / penjualan ---------- */
function rposSaleExists_(id) {
  var cache = CacheService.getScriptCache();
  if (cache.get('sale:' + id)) return true;
  var since = rposDateOf_(new Date(Date.now() - 3 * 86400000).toISOString());
  var hit = rposRecentRows_('Sales', function (r) { return r.id === id; }, rposStopBefore_(since), 300);
  return hit.length ? hit[0] : null;
}

function rposProcessSale_(user, d) {
  if (!d || !d.id) throw new Error('Data penjualan tidak lengkap (id).');
  var exist = rposSaleExists_(d.id);
  if (exist) return { duplicate: true, id: d.id, receiptNo: exist.receiptNo || d.receiptNo };   // idempoten

  // Kasir pencatat (bisa berbeda dari pengguna yang menyinkronkan antrean)
  var cashier = d.cashierId ? rposFind_('Users', 'id', d.cashierId) : user;
  if (!cashier || !rposCan_(cashier, 'pos.sell')) throw new Error('Kasir pencatat tidak berwenang melakukan penjualan.');
  rposRequireOutlet_(cashier, d.outletId);
  rposRequireOutlet_(user, d.outletId);
  var outlet = rposFind_('Outlets', 'id', d.outletId);
  if (!outlet) throw new Error('Outlet tidak ditemukan.');
  var shift = rposFind_('Shifts', 'id', d.shiftId);
  var flags = [];
  if (!shift) flags.push('TANPA_SHIFT');
  else if (shift.status !== 'OPEN') flags.push('SHIFT_SUDAH_TUTUP');

  var S = rposSettings_();
  var pm = rposProductMap_();
  var createdAt = d.createdAt || rposNow_();
  var date = rposDateOf_(createdAt);

  // Hitung ulang di server (sumber kebenaran) memakai harga yang ditagihkan
  var calc = RPOS_calcCart({ items: d.items, pointsUsed: d.pointsUsed, taxOff: d.taxOff, noRounding: d.noRounding }, {
    products: pm, promos: rposLicenseHas_('promo') ? rposRows_('Promos') : [], settings: S, outlet: outlet, today: date, outletId: d.outletId
  });
  if (!calc.items.length) throw new Error('Keranjang kosong / produk tidak dikenal.');
  if (calc.items.length !== (d.items || []).length) flags.push('PRODUK_TIDAK_DIKENAL');

  // Harga basi (cache perangkat berbeda dengan katalog)
  calc.items.forEach(function (i) {
    if (!i.isCustom && i.unitPrice !== Math.round(rposNum_(pm[i.productId].price))) flags.push('HARGA_BERBEDA:' + i.sku);
  });

  // Persetujuan supervisor (harga nego di bawah minimum / diskon melebihi batas)
  var approvals = d.approvals || {};
  var approvedBy = {};
  calc.needsApproval.forEach(function (na) {
    if (RPOS_APPROVER_ROLES.indexOf(cashier.role) >= 0) { approvedBy[na.idx] = cashier.fullName + ' (mandiri)'; return; }
    var ok = rposCheckApproval_(approvals[na.idx], d.outletId, createdAt);
    if (ok) approvedBy[na.idx] = ok.name;
    else {
      flags.push('TANPA_OTORISASI:' + na.reason);
      rposAudit_('TRANSACTION', 'CRITICAL', 'OTORISASI_TIDAK_SAH', cashier, d.outletId, d.receiptNo, na.detail + ' tanpa PIN supervisor yang sah', 0);
    }
  });

  // Bandingkan total klien vs server
  var clientGrand = Math.round(rposNum_(d.grandTotal));
  var useClient = d.calc && Math.abs(clientGrand - calc.grandTotal) > 1;
  if (useClient) {
    flags.push('TOTAL_BERBEDA:server=' + calc.grandTotal + ',klien=' + clientGrand);
    rposAudit_('TRANSACTION', 'WARNING', 'TOTAL_BERBEDA', cashier, d.outletId, d.receiptNo,
      'Total struk Rp' + clientGrand + ' berbeda dengan hitungan server Rp' + calc.grandTotal + ' (data perangkat basi/offline). Nilai struk dipakai.', clientGrand - calc.grandTotal);
    var c = d.calc;
    calc.grossSubtotal = Math.round(rposNum_(c.grossSubtotal)); calc.discountTotal = Math.round(rposNum_(c.discountTotal));
    calc.taxBase = Math.round(rposNum_(c.taxBase)); calc.taxTotal = Math.round(rposNum_(c.taxTotal));
    calc.rounding = Math.round(rposNum_(c.rounding)); calc.grandTotal = clientGrand; calc.promos = c.promos || calc.promos;
  }

  // Pembayaran
  var pays = (d.payments || []).map(function (x) {
    return { method: RPOS_PAY_ACCOUNT[x.method] ? x.method : 'CASH', amount: Math.max(0, Math.round(rposNum_(x.amount))), ref: rposStr_(x.ref, 60), card: rposStr_(x.card, 30) };
  }).filter(function (x) { return x.amount > 0; });
  var paid = pays.reduce(function (a, x) { return a + x.amount; }, 0);
  var nonCash = pays.filter(function (x) { return x.method !== 'CASH'; }).reduce(function (a, x) { return a + x.amount; }, 0);
  if (nonCash > calc.grandTotal) flags.push('NONTUNAI_LEBIH');
  if (paid < calc.grandTotal) flags.push('KURANG_BAYAR:' + (calc.grandTotal - paid));
  var change = Math.max(0, paid - calc.grandTotal);
  var cashNet = Math.max(0, pays.filter(function (x) { return x.method === 'CASH'; }).reduce(function (a, x) { return a + x.amount; }, 0) - change);

  // Nomor struk unik
  var receiptNo = rposStr_(d.receiptNo, 40) || (outlet.code + '-' + (d.register || 'K1') + '-' + rposStamp_() + '-' + rposNextSeq_('RCP-' + outlet.code));
  var since = rposDateOf_(new Date(Date.now() - 2 * 86400000).toISOString());
  var clash = rposRecentRows_('Sales', function (r) { return r.receiptNo === receiptNo; }, rposStopBefore_(since), 300);
  if (clash.length) { flags.push('NO_STRUK_GANDA'); receiptNo = receiptNo + '-' + d.id.substring(0, 4).toUpperCase(); }

  // Stok, HPP & baris item
  var allowNeg = rposBool_(S.allowNegativeStock);
  var cogs = 0;
  var itemRows = calc.items.map(function (i, idx) {
    var prod = pm[i.productId];
    var bal = rposMoveStock_(d.outletId, prod, -i.qty, 'SALE', 'SALE', receiptNo, cashier, 'Penjualan ' + receiptNo, prod.cost);
    if (bal < 0 && !allowNeg) flags.push('STOK_MINUS:' + i.sku);
    cogs += Math.round(i.qty * rposNum_(prod.cost));
    return {
      saleId: d.id, receiptNo: receiptNo, date: date, outletId: d.outletId, productId: i.productId, sku: i.sku, name: i.name, unit: i.unit,
      qty: i.qty, unitPrice: i.unitPrice, originalPrice: i.originalPrice, isCustom: i.isCustom, customReason: i.customReason,
      discAuto: i.discAuto, discManual: i.discManual, subtotal: i.subtotal, unitCost: Math.round(rposNum_(prod.cost)), approvedBy: approvedBy[idx] || '', returnedQty: 0, syncedAt: rposNow_()
    };
  });

  // Member & poin (dihitung dulu, ditulis setelah penjualan tersimpan)
  var cust = null, earned = 0;
  if (d.customerId) {
    cust = rposFind_('Customers', 'id', d.customerId);
    if (!cust && d.customer) cust = rposFind_('Customers', 'id', rposSaveCustomer_(cashier, d.customer).id);
    if (cust) {
      var ppr = rposNum_(S.pointsPerRp);
      earned = ppr > 0 ? Math.floor(calc.grandTotal / ppr) : 0;
      if ((calc.pointsUsed || 0) > rposNum_(cust.points)) flags.push('POIN_TIDAK_CUKUP');
    }
  }

  // Penjualan tempo / kasbon → piutang pelanggan (batas kredit, jatuh tempo)
  var creditAmt = pays.filter(function (x) { return x.method === 'PIUTANG'; }).reduce(function (a, x) { return a + x.amount; }, 0);
  var arDue = '';
  if (creditAmt > 0) {
    if (!rposLicenseHas_('debt') || !rposBool_(S.arEnabled)) flags.push('PIUTANG_NONAKTIF');
    if (!cust) flags.push('PIUTANG_TANPA_PELANGGAN');
    else {
      var lim = rposNum_(cust.creditLimit);
      var owed = rposArBalances_()[cust.id] || 0;
      if (lim > 0 && owed + creditAmt > lim) {
        var okLim = RPOS_APPROVER_ROLES.indexOf(cashier.role) >= 0 ? { name: cashier.fullName } : rposCheckApproval_(approvals.credit, d.outletId, createdAt);
        if (!okLim) {
          flags.push('MELEBIHI_LIMIT_PIUTANG');
          rposAudit_('TRANSACTION', 'CRITICAL', 'LIMIT_PIUTANG_DILANGGAR', cashier, d.outletId, d.receiptNo, cust.name + ': piutang Rp' + owed + ' + Rp' + creditAmt + ' > limit Rp' + lim + ' tanpa PIN', creditAmt);
        }
      }
    }
    var termDays = cust && rposNum_(cust.termDays) > 0 ? rposNum_(cust.termDays) : (rposNum_(S.arDueDays) || 30);
    arDue = /^\d{4}-\d{2}-\d{2}$/.test(String(d.dueDate || '')) ? String(d.dueDate) : rposDateOf_(new Date(new Date(createdAt).getTime() + termDays * 86400000).toISOString());
  }

  var sale = {
    id: d.id, receiptNo: receiptNo, outletId: d.outletId, shiftId: d.shiftId || '', register: rposStr_(d.register, 10), cashierId: cashier.id, cashierName: cashier.fullName,
    customerId: cust ? cust.id : '', customerName: cust ? cust.name : '', createdAt: createdAt, date: date,
    grossSubtotal: calc.grossSubtotal, discountTotal: calc.discountTotal, taxBase: calc.taxBase, taxTotal: calc.taxTotal, rounding: calc.rounding,
    grandTotal: calc.grandTotal, paidTotal: paid, change: change, cogsTotal: cogs,
    payMethods: pays.map(function (x) { return x.method; }).join(','), payments: pays, promos: calc.promos,
    status: 'COMPLETED', offline: !!d.offline, syncedAt: rposNow_(), syncedBy: user.fullName, notes: rposStr_(d.notes, 300),
    flags: flags.join(';'), pointsEarned: earned, pointsUsed: calc.pointsUsed || 0, refundTotal: 0
  };
  // Jurnal berpasangan: kas/piutang vs pendapatan + PPN; HPP vs persediaan; MDR
  var lines = [];
  pays.forEach(function (x) {
    var amt = x.method === 'CASH' ? cashNet : x.amount;
    lines.push({ a: RPOS_PAY_ACCOUNT[x.method], d: amt, m: RPOS_PAY_LABEL[x.method] + (x.ref ? ' ' + x.ref : '') });
  });
  var received = lines.reduce(function (a, l) { return a + l.d; }, 0);
  var revenue = calc.grandTotal - calc.taxTotal;
  lines.push({ a: '4010', c: revenue });
  if (calc.taxTotal) lines.push({ a: '2010', c: calc.taxTotal });
  var gap = received - calc.grandTotal;                 // kurang/lebih bayar dicatat ke selisih
  if (gap > 0) lines.push({ a: '7010', c: gap }); else if (gap < 0) lines.push({ a: '6020', d: -gap, m: 'Kurang bayar' });
  rposJournal_(d.outletId, 'SALE', receiptNo, lines, 'Penjualan ' + receiptNo, createdAt);
  if (cogs) rposJournal_(d.outletId, 'SALE', receiptNo, [{ a: '5010', d: cogs }, { a: '1050', c: cogs }], 'HPP ' + receiptNo, createdAt);
  var mdr = 0;
  pays.forEach(function (x) {
    var rate = 0;
    if (x.method === 'QRIS') rate = (rposBool_(S.qrisMicroFree) && x.amount <= 500000) ? 0 : rposNum_(S.mdrQris);
    if (x.method === 'DEBIT') rate = rposNum_(S.mdrDebit);
    if (x.method === 'CREDIT') rate = rposNum_(S.mdrCredit);
    var fee = Math.round(x.amount * rate / 100);
    if (fee) { mdr += fee; rposJournal_(d.outletId, 'SALE', receiptNo, [{ a: '6010', d: fee }, { a: RPOS_PAY_ACCOUNT[x.method], c: fee }], 'MDR ' + x.method + ' ' + rate + '%', createdAt); }
  });

  rposInsert_('Sales', sale);
  rposInsert_('SaleItems', itemRows);
  var arDoc = null;
  if (creditAmt > 0) {
    arDoc = rposDebtCreate_({
      id: 'AR-' + d.id, kind: 'AR', partyType: cust ? 'CUSTOMER' : 'OTHER', partyId: cust ? cust.id : '', partyName: cust ? cust.name : (rposStr_(d.customerName, 80) || 'Pelanggan umum'),
      partyPhone: cust ? cust.phone : '', outletId: d.outletId, refType: 'SALE', refId: receiptNo, date: date, dueDate: arDue, amount: creditAmt, account: '1060',
      notes: 'Penjualan tempo ' + receiptNo, createdBy: cashier.fullName
    });
  }
  CacheService.getScriptCache().put('sale:' + d.id, '1', 21600);

  if (cust) {
    cust.points = Math.max(0, rposNum_(cust.points) - (calc.pointsUsed || 0)) + earned;
    cust.totalSpent = rposNum_(cust.totalSpent) + calc.grandTotal;
    cust.visits = rposNum_(cust.visits) + 1;
    cust.lastVisit = createdAt;
    rposUpdate_('Customers', cust);
  }

  // Shift
  if (shift) {
    shift.cashSales = rposNum_(shift.cashSales) + cashNet;
    shift.nonCashSales = rposNum_(shift.nonCashSales) + nonCash;
    shift.trxCount = rposNum_(shift.trxCount) + 1;
    shift.expectedCash = rposShiftExpected_(shift);
    rposUpdate_('Shifts', shift);
  }

  var high = calc.grandTotal >= rposNum_(S.highValueThreshold);
  var custom = calc.items.filter(function (i) { return i.isCustom; }).length;
  if (high || custom || flags.length) {
    rposAudit_('TRANSACTION', flags.some(function (f) { return /TANPA_OTORISASI|KURANG_BAYAR/.test(f); }) ? 'CRITICAL' : (high ? 'HIGH_VALUE' : 'WARNING'),
      high ? 'PENJUALAN_NILAI_TINGGI' : 'PENJUALAN_DITANDAI', cashier, d.outletId, receiptNo,
      'Total Rp' + calc.grandTotal + (custom ? ', ' + custom + ' harga nego' : '') + (flags.length ? ', tanda: ' + flags.join(', ') : '') + (d.offline ? ' [offline]' : ''), calc.grandTotal);
  }
  return { id: sale.id, receiptNo: receiptNo, grandTotal: calc.grandTotal, flags: flags, pointsEarned: earned, customerPoints: cust ? cust.points : null, mdr: mdr,
    arDocNo: arDoc ? arDoc.docNo : '', arDue: arDue, arBalance: cust && creditAmt ? (rposArBalances_()[cust.id] || 0) : null };
}

/* ---------- Riwayat & detail ---------- */
function rposSalesList_(user, p) {
  rposRequire_(user, 'sales.view');
  var outletId = p.outletId;
  rposRequireOutlet_(user, outletId);
  var from = p.from || rposToday_(), to = p.to || from;
  var q = rposStr_(p.q).toLowerCase();
  var onlyMine = !rposCan_(user, 'report.sales');
  var rows = rposRecentRows_('Sales', function (r) {
    if (r.outletId !== outletId || String(r.date) > to || String(r.date) < from) return false;
    if (onlyMine && r.cashierId !== user.id) return false;
    if (p.method && p.method !== 'ALL' && String(r.payMethods).indexOf(p.method) < 0) return false;
    if (p.status && p.status !== 'ALL' && r.status !== p.status) return false;
    if (q && (r.receiptNo + ' ' + r.customerName + ' ' + r.cashierName).toLowerCase().indexOf(q) < 0) return false;
    return true;
  }, rposStopBefore_(from));
  return rows.reverse().slice(0, 300).map(function (r) {
    var c = rposClean_(r); c.payments = rposJson_(r.payments, []); c.promos = rposJson_(r.promos, []); return c;
  });
}

function rposSaleGet_(user, p) {
  var s = null;
  var since = rposDateOf_(new Date(Date.now() - (rposNum_(p.days) || 120) * 86400000).toISOString());
  var hit = rposRecentRows_('Sales', function (r) { return r.id === p.id || (p.receiptNo && r.receiptNo === p.receiptNo); }, rposStopBefore_(since));
  s = hit[hit.length - 1];
  if (!s) throw new Error('Transaksi tidak ditemukan (dicari ' + (rposNum_(p.days) || 120) + ' hari terakhir).');
  if (user) rposRequireOutlet_(user, s.outletId);
  var items = rposRecentRows_('SaleItems', function (r) { return r.saleId === s.id; }, rposStopBefore_(rposDateOf_(s.syncedAt || s.createdAt)));
  var o = rposClean_(s);
  o.payments = rposJson_(s.payments, []);
  o.promos = rposJson_(s.promos, []);
  o.items = items.map(rposClean_);
  o.outlet = rposClean_(rposFind_('Outlets', 'id', s.outletId) || {});
  o.returns = rposFilter_('Returns', 'saleId', s.id).map(function (r) { var c = rposClean_(r); c.items = rposJson_(r.items, []); return c; });
  return o;
}

/* ---------- Void (batal penuh) ---------- */
function rposVoidSale_(user, p) {
  rposRequire_(user, 'sales.void');
  return rposWithLock_(function () {
    var sale = rposSaleGet_(user, { id: p.id, receiptNo: p.receiptNo });
    if (sale.status !== 'COMPLETED') throw new Error('Transaksi berstatus ' + sale.status + ', tidak dapat di-void.');
    if (rposNum_(sale.refundTotal) > 0) throw new Error('Transaksi sudah memiliki retur sebagian. Gunakan retur untuk sisa item.');
    var appr = RPOS_APPROVER_ROLES.indexOf(user.role) >= 0 ? { name: user.fullName } : rposCheckApproval_(p.approval, sale.outletId);
    if (!appr) throw new Error('Void wajib disetujui PIN supervisor.');
    if (!rposStr_(p.reason)) throw new Error('Alasan void wajib diisi.');
    return rposReverse_(user, sale, sale.items.map(function (i) { return { productId: i.productId, qty: rposNum_(i.qty) }; }), {
      type: 'VOID', reason: p.reason, notes: p.notes, restock: p.restock !== false, refundMethod: p.refundMethod, approver: appr.name
    });
  });
}

/* ---------- Retur sebagian ---------- */
function rposReturnSale_(user, p) {
  rposRequire_(user, 'sales.void');
  return rposWithLock_(function () {
    var sale = rposSaleGet_(user, { id: p.id, receiptNo: p.receiptNo });
    if (['COMPLETED', 'PARTIALLY_REFUNDED'].indexOf(sale.status) < 0) throw new Error('Transaksi berstatus ' + sale.status + ', tidak dapat diretur.');
    var appr = RPOS_APPROVER_ROLES.indexOf(user.role) >= 0 ? { name: user.fullName } : rposCheckApproval_(p.approval, sale.outletId);
    if (!appr) throw new Error('Retur wajib disetujui PIN supervisor.');
    if (!rposStr_(p.reason)) throw new Error('Alasan retur wajib diisi.');
    var lines = (p.items || []).filter(function (x) { return rposNum_(x.qty) > 0; });
    if (!lines.length) throw new Error('Pilih item dan jumlah yang diretur.');
    return rposReverse_(user, sale, lines, {
      type: 'RETURN', reason: p.reason, notes: p.notes, restock: p.condition !== 'DAMAGED', refundMethod: p.refundMethod, approver: appr.name, condition: p.condition
    });
  });
}

/** Membalik penjualan (penuh/sebagian): stok, jurnal, kas shift, poin member. */
function rposReverse_(user, sale, lines, o) {
  var pm = rposProductMap_();
  var S = rposSettings_();
  var itemRows = rposRecentRows_('SaleItems', function (r) { return r.saleId === sale.id; }, rposStopBefore_(rposDateOf_(sale.syncedAt || sale.createdAt)));
  var linesNet = itemRows.reduce(function (a, i) { return a + rposNum_(i.subtotal); }, 0);
  var factor = linesNet > 0 ? rposNum_(sale.grandTotal) / linesNet : 1;       // alokasi diskon transaksi/poin/pembulatan
  var taxRatio = rposNum_(sale.grandTotal) > 0 ? rposNum_(sale.taxTotal) / rposNum_(sale.grandTotal) : 0;
  var refund = 0, cost = 0, retItems = [];
  lines.forEach(function (l) {
    var row = itemRows.filter(function (i) { return i.productId === l.productId && rposNum_(i.qty) - rposNum_(i.returnedQty) > 0; })[0];
    if (!row) throw new Error('Item tidak ada pada struk atau sudah diretur penuh.');
    var avail = rposNum_(row.qty) - rposNum_(row.returnedQty);
    var q = Math.min(avail, rposNum_(l.qty));
    var amt = Math.round(rposNum_(row.subtotal) / rposNum_(row.qty) * q * factor);
    refund += amt;
    cost += Math.round(q * rposNum_(row.unitCost));
    row.returnedQty = rposNum_(row.returnedQty) + q;
    retItems.push({ productId: row.productId, name: row.name, qty: q, refund: amt });
    if (o.restock && pm[row.productId]) {
      rposMoveStock_(sale.outletId, pm[row.productId], q, o.type === 'VOID' ? 'SALE_VOID' : 'SALE_RETURN', o.type, sale.receiptNo, user, o.reason, row.unitCost);
    }
  });
  rposUpdateMany_('SaleItems', itemRows);
  var full = itemRows.every(function (i) { return rposNum_(i.returnedQty) >= rposNum_(i.qty); });
  if (o.type === 'VOID' || full) refund = rposNum_(sale.grandTotal) - rposNum_(sale.refundTotal);   // hindari selisih pembulatan
  var tax = Math.round(refund * taxRatio);

  // Metode pengembalian dana: default sesuai metode bayar utama
  var pays = sale.payments || [];
  // penjualan tempo: kurangi sisa piutang lebih dulu, sisanya dikembalikan lewat metode lain
  var arDebt = pays.some(function (x) { return x.method === 'PIUTANG'; }) ?
    rposRows_('Debts').filter(function (x) { return x.kind === 'AR' && x.refType === 'SALE' && x.refId === sale.receiptNo && x.status !== 'VOID'; })[0] : null;
  var arPart = arDebt ? Math.min(refund, rposDebtBalance_(arDebt)) : 0;
  var rest = refund - arPart;
  var firstOther = pays.filter(function (x) { return x.method !== 'PIUTANG'; })[0];
  var method = o.refundMethod && o.refundMethod !== 'PIUTANG' ? o.refundMethod : (firstOther ? firstOther.method : 'CASH');
  if (!RPOS_PAY_ACCOUNT[method] || method === 'PIUTANG') method = 'CASH';
  var methodLabel = arPart && rest ? 'PIUTANG+' + method : (arPart ? 'PIUTANG' : method);

  var stamp = rposStamp_();
  var ret = {
    id: rposId_('RET'), returnNo: (o.type === 'VOID' ? 'VOID-' : 'RET-') + stamp + '-' + rposNextSeq_('RET-' + stamp), saleId: sale.id, receiptNo: sale.receiptNo,
    outletId: sale.outletId, ts: rposNow_(), type: o.type, reason: rposStr_(o.reason, 120), notes: rposStr_(o.notes, 300), requestedBy: user.fullName,
    approvedBy: o.approver, refund: refund, refundMethod: methodLabel, restocked: !!o.restock, items: retItems
  };
  rposInsert_('Returns', ret);

  var saleRow = rposRecentRows_('Sales', function (r) { return r.id === sale.id; }, rposStopBefore_(rposDateOf_(sale.syncedAt || sale.createdAt)))[0];
  saleRow.refundTotal = rposNum_(saleRow.refundTotal) + refund;
  saleRow.status = o.type === 'VOID' ? 'VOIDED' : (full ? 'REFUNDED' : 'PARTIALLY_REFUNDED');
  rposUpdate_('Sales', saleRow);

  // Jurnal pembalik
  var jl = [{ a: '4020', d: refund - tax }];
  if (tax) jl.push({ a: '2010', d: tax });
  if (arPart) jl.push({ a: '1060', c: arPart, m: 'Kurangi piutang ' + (arDebt.docNo || '') });
  if (rest) jl.push({ a: RPOS_PAY_ACCOUNT[method], c: rest });
  rposJournal_(sale.outletId, o.type, ret.returnNo, jl, o.type + ' ' + sale.receiptNo);
  if (o.restock && cost) rposJournal_(sale.outletId, o.type, ret.returnNo, [{ a: '1050', d: cost }, { a: '5010', c: cost }], 'Barang kembali ke stok');

  if (arPart) {
    arDebt.adjusted = rposNum_(arDebt.adjusted) + arPart;
    rposDebtRefresh_(arDebt);
    rposUpdate_('Debts', arDebt);
    delete RPOS_MEMO.__arbal;
    rposInsert_('DebtPays', { id: ret.id, payId: ret.id, debtId: arDebt.id, docNo: arDebt.docNo, kind: 'AR', partyId: arDebt.partyId, partyName: arDebt.partyName, ts: rposNow_(), date: rposToday_(), amount: arPart, method: 'RETUR', ref: ret.returnNo, notes: o.reason, user: user.fullName, outletId: sale.outletId, shiftId: '', type: 'RETURN' });
  }
  var refund0 = refund; refund = rest;   // kas shift hanya untuk bagian yang benar-benar dikembalikan tunai
  // Kas shift yang masih terbuka
  if (method === 'CASH' && rest > 0) {
    var open = rposRows_('Shifts').filter(function (s) { return s.outletId === sale.outletId && s.status === 'OPEN' && (s.id === sale.shiftId || s.userId === user.id); })[0];
    if (open) {
      open.cashRefund = rposNum_(open.cashRefund) + refund;
      open.expectedCash = rposShiftExpected_(open);
      rposUpdate_('Shifts', open);
    }
  }
  refund = refund0;
  // Poin member
  if (sale.customerId) {
    var cust = rposFind_('Customers', 'id', sale.customerId);
    if (cust) {
      var ppr = rposNum_(S.pointsPerRp);
      var back = o.type === 'VOID' ? rposNum_(sale.pointsEarned) : (ppr > 0 ? Math.floor(refund / ppr) : 0);
      cust.points = Math.max(0, rposNum_(cust.points) - back + (o.type === 'VOID' ? rposNum_(sale.pointsUsed) : 0));
      cust.totalSpent = Math.max(0, rposNum_(cust.totalSpent) - refund);
      rposUpdate_('Customers', cust);
    }
  }
  rposAudit_('TRANSACTION', refund >= rposNum_(S.highValueThreshold) ? 'CRITICAL' : 'WARNING', o.type === 'VOID' ? 'VOID_STRUK' : 'RETUR_BARANG', user, sale.outletId, sale.receiptNo,
    o.reason + ' — refund Rp' + refund + ' (' + methodLabel + (arPart ? ', piutang berkurang Rp' + arPart : '') + '), disetujui ' + o.approver + (o.restock ? ', stok dikembalikan' : ', stok tidak dikembalikan'), refund);
  var c = rposClean_(ret);
  c.status = saleRow.status;
  c.arReduced = arPart;
  c.cashRefund = method === 'CASH' ? rest : 0;
  return c;
}

/* ---------- Struk digital publik (?struk=<id>) ---------- */
function rposPublicReceiptHtml_(id) {
  var esc = function (s) { return String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var rp = function (n) { return 'Rp' + Math.round(rposNum_(n)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.'); };
  var s;
  try { s = rposSaleGet_(null, { id: String(id), days: 400 }); } catch (e) { s = null; }
  var S = rposSettings_();
  var body;
  if (!s || !/^[a-f0-9-]{20,}$/i.test(String(id))) {
    body = '<p style="text-align:center">Struk tidak ditemukan atau belum tersinkron. Silakan coba lagi nanti.</p>';
  } else {
    var lines = s.items.map(function (i) {
      return '<tr><td>' + esc(i.name) + '<br><small>' + i.qty + ' × ' + rp(i.unitPrice) + (rposNum_(i.discAuto) + rposNum_(i.discManual) ? ' (disc ' + rp(rposNum_(i.discAuto) + rposNum_(i.discManual)) + ')' : '') + '</small></td><td style="text-align:right">' + rp(i.subtotal) + '</td></tr>';
    }).join('');
    var pays = s.payments.map(function (p) { return '<tr><td>' + esc(RPOS_PAY_LABEL[p.method] || p.method) + '</td><td style="text-align:right">' + rp(p.amount) + '</td></tr>'; }).join('');
    body = '<h2>' + esc(S.storeName) + '</h2><p class="c">' + esc(s.outlet.name || '') + '<br>' + esc(s.outlet.address || '') + (s.outlet.npwp ? '<br>NPWP ' + esc(s.outlet.npwp) : '') + '</p>' +
      '<p>No: <b>' + esc(s.receiptNo) + '</b><br>' + esc(Utilities.formatDate(new Date(s.createdAt), rposTz_(), 'dd/MM/yyyy HH:mm')) + ' · Kasir ' + esc(s.cashierName) + '</p>' +
      (s.status !== 'COMPLETED' ? '<p class="warn">STATUS: ' + esc(s.status) + '</p>' : '') +
      '<table>' + lines + '</table><hr><table>' +
      '<tr><td>Subtotal</td><td style="text-align:right">' + rp(s.grossSubtotal) + '</td></tr>' +
      (rposNum_(s.discountTotal) ? '<tr><td>Diskon</td><td style="text-align:right">-' + rp(s.discountTotal) + '</td></tr>' : '') +
      (rposNum_(s.taxTotal) ? '<tr><td>PPN</td><td style="text-align:right">' + rp(s.taxTotal) + '</td></tr>' : '') +
      (rposNum_(s.rounding) ? '<tr><td>Pembulatan</td><td style="text-align:right">' + rp(s.rounding) + '</td></tr>' : '') +
      '<tr><td><b>TOTAL</b></td><td style="text-align:right"><b>' + rp(s.grandTotal) + '</b></td></tr>' + pays +
      '<tr><td>Kembali</td><td style="text-align:right">' + rp(s.change) + '</td></tr></table>' +
      '<p class="c">' + esc(s.outlet.receiptFooter || S.receiptFooter || 'Terima kasih') + '</p>';
  }
  var html = '<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Struk Digital</title>' +
    '<style>body{font-family:ui-monospace,Menlo,Consolas,monospace;background:#f1f5f9;margin:0;padding:16px;color:#0f172a}main{max-width:380px;margin:auto;background:#fff;padding:20px;border-radius:12px;box-shadow:0 2px 12px #0001}' +
    'h2{text-align:center;margin:0 0 4px}.c{text-align:center;font-size:13px}table{width:100%;border-collapse:collapse;font-size:13px}td{padding:3px 0;vertical-align:top}hr{border:0;border-top:1px dashed #94a3b8}.warn{color:#b91c1c;font-weight:bold;text-align:center}</style></head><body><main>' + body + '</main></body></html>';
  return HtmlService.createHtmlOutput(html).setTitle('Struk Digital').addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/* ===== Inventory.gs ===== */
/**
 * Inventory.gs — saldo stok, kartu stok (ledger immutable), penerimaan, penyesuaian, stok opname,
 * transfer antarcabang, purchase order, saran restock otomatis
 */

var RPOS_STOCK_DIRTY = {};
var RPOS_LEDGER_BUF = [];

var RPOS_MOVE_LABEL = {
  SALE: 'Penjualan', SALE_VOID: 'Void Penjualan', SALE_RETURN: 'Retur Penjualan', PURCHASE_RECEIPT: 'Penerimaan Supplier',
  TRANSFER_OUT: 'Transfer Keluar', TRANSFER_IN: 'Transfer Masuk', COUNT_ADJUSTMENT_PLUS: 'Opname (+)', COUNT_ADJUSTMENT_MINUS: 'Opname (−)',
  CORRECTION_PLUS: 'Koreksi (+)', CORRECTION_MINUS: 'Koreksi (−)', DAMAGE_WRITE_OFF: 'Rusak', EXPIRED_WRITE_OFF: 'Kedaluwarsa',
  SAMPLE_PROMO: 'Sampel/Promo', OPENING_BALANCE: 'Stok Awal'
};

function rposStockIndex_() {
  if (RPOS_MEMO.__sidx) return RPOS_MEMO.__sidx;
  var idx = {};
  rposRows_('Stock').forEach(function (s) { idx[s.outletId + '|' + s.productId] = s; });
  RPOS_MEMO.__sidx = idx;
  return idx;
}

function rposStockQty_(outletId, productId) {
  var s = rposStockIndex_()[outletId + '|' + productId];
  return s ? rposNum_(s.qty) : 0;
}

/** Mutasi stok: perbarui saldo + catat ledger (ditampung, ditulis sekaligus oleh rposFlushStock_). */
function rposMoveStock_(outletId, prod, delta, type, refType, refId, user, notes, unitCost) {
  delta = Math.round(rposNum_(delta) * 1000) / 1000;
  if (!delta) return rposStockQty_(outletId, prod.id);
  var idx = rposStockIndex_();
  var key = outletId + '|' + prod.id;
  var s = idx[key];
  if (!s) {
    s = { key: key, outletId: outletId, productId: prod.id, qty: 0, updatedAt: rposNow_(), _new: true };
    idx[key] = s;
  }
  s.qty = Math.round((rposNum_(s.qty) + delta) * 1000) / 1000;
  s.updatedAt = rposNow_();
  RPOS_STOCK_DIRTY[key] = s;
  RPOS_LEDGER_BUF.push({
    id: rposId_('MOV'), ts: rposNow_(), outletId: outletId, productId: prod.id, productName: prod.name, type: type,
    delta: delta, balanceAfter: s.qty, unitCost: Math.round(rposNum_(unitCost !== undefined ? unitCost : prod.cost)),
    refType: refType, refId: refId, user: user ? (user.fullName || user.username) : 'SISTEM', notes: rposStr_(notes, 300)
  });
  return s.qty;
}

function rposFlushStock_() {
  var dirty = Object.keys(RPOS_STOCK_DIRTY).map(function (k) { return RPOS_STOCK_DIRTY[k]; });
  RPOS_STOCK_DIRTY = {};
  var fresh = dirty.filter(function (s) { return s._new; });
  var old = dirty.filter(function (s) { return !s._new; });
  fresh.forEach(function (s) { delete s._new; });
  if (fresh.length) {
    var memo = RPOS_MEMO.__rows_Stock;
    delete RPOS_MEMO.__rows_Stock;      // hindari duplikasi di memo
    rposInsert_('Stock', fresh);
    if (memo) { RPOS_MEMO.__rows_Stock = memo.concat(fresh); }
  }
  if (old.length) rposUpdateMany_('Stock', old);
  if (RPOS_LEDGER_BUF.length) {
    var buf = RPOS_LEDGER_BUF;
    RPOS_LEDGER_BUF = [];
    rposInsert_('StockLedger', buf);
  }
}

/* ---------- Jurnal (dipakai penjualan & inventaris) ---------- */
var RPOS_ACCOUNTS = {
  '1010': 'Kas Kasir', '1020': 'Bank', '1030': 'Piutang QRIS', '1040': 'Piutang EDC/Kartu', '1050': 'Persediaan Barang',
  '2010': 'Utang PPN Keluaran', '2020': 'Utang Dagang', '4010': 'Pendapatan Penjualan', '4020': 'Retur & Pengurang Penjualan',
  '5010': 'Beban Pokok Penjualan (HPP)', '6010': 'Beban MDR Bank', '6020': 'Beban Selisih Kas', '6030': 'Beban Selisih/Kerusakan Persediaan',
  '7010': 'Pendapatan Selisih Kas/Persediaan/Potongan', '3010': 'Modal / Saldo Awal',
  '1060': 'Piutang Usaha (Pelanggan)', '2030': 'Utang Lain-lain', '6040': 'Beban Operasional Lain', '6050': 'Beban Piutang Tak Tertagih',
  '1035': 'Piutang Payment Gateway', '1070': 'Piutang Saldo Marketplace', '1080': 'Piutang COD (Kurir)', '2060': 'Utang Komisi Afiliasi',
  '4030': 'Pendapatan Ongkos Kirim & Biaya COD', '6070': 'Beban Komisi Marketplace & Payment Gateway', '6080': 'Beban Komisi Afiliasi'
};
var RPOS_JOURNAL_BUF = [];

function rposJournal_(outletId, refType, refId, lines, memo, iso) {
  var ts = iso || rposNow_();
  var date = rposDateOf_(ts);
  var dr = 0, cr = 0;
  lines = lines.filter(function (l) { return Math.round(rposNum_(l.d)) !== 0 || Math.round(rposNum_(l.c)) !== 0; });
  lines.forEach(function (l) { dr += Math.round(rposNum_(l.d)); cr += Math.round(rposNum_(l.c)); });
  if (dr !== cr) throw new Error('Jurnal tidak seimbang (' + refType + ' ' + refId + '): D ' + dr + ' ≠ K ' + cr);
  lines.forEach(function (l) {
    RPOS_JOURNAL_BUF.push({
      id: rposId_('JRN'), ts: ts, date: date, outletId: outletId, refType: refType, refId: refId,
      account: l.a, accountName: RPOS_ACCOUNTS[l.a] || l.a, debit: Math.round(rposNum_(l.d)), credit: Math.round(rposNum_(l.c)),
      memo: rposStr_(l.m || memo, 200)
    });
  });
}

function rposFlushJournal_() {
  if (!RPOS_JOURNAL_BUF.length) return;
  var buf = RPOS_JOURNAL_BUF;
  RPOS_JOURNAL_BUF = [];
  rposInsert_('Journals', buf);
}

/* ---------- Laporan stok ---------- */
function rposStockList_(user, p) {
  rposRequire_(user, 'stock.view');
  rposRequireOutlet_(user, p.outletId);
  var showCost = rposCan_(user, 'report.margin') || rposCan_(user, 'stock.ledger');
  var cats = {};
  rposRows_('Categories').forEach(function (c) { cats[c.id] = c.name; });
  var rows = rposRows_('Products').filter(function (x) { return rposBool_(x.active); }).map(function (x) {
    var q = rposStockQty_(p.outletId, x.id);
    return {
      productId: x.id, sku: x.sku, barcode: x.barcode, name: x.name, category: cats[x.categoryId] || '-', unit: x.unit,
      qty: q, minStock: rposNum_(x.minStock), cost: showCost ? rposNum_(x.cost) : null, price: rposNum_(x.price),
      value: showCost ? q * rposNum_(x.cost) : null, retailValue: q * rposNum_(x.price),
      status: q <= 0 ? 'HABIS' : (q <= rposNum_(x.minStock) ? 'MENIPIS' : 'AMAN')
    };
  });
  return rows;
}

function rposLedger_(user, p) {
  rposRequire_(user, 'stock.ledger');
  rposRequireOutlet_(user, p.outletId);
  var from = p.from || rposDateOf_(new Date(Date.now() - 30 * 86400000).toISOString());
  var rows = rposRecentRows_('StockLedger', function (r) {
    if (String(r.outletId) !== String(p.outletId)) return false;
    if (p.productId && p.productId !== 'ALL' && String(r.productId) !== String(p.productId)) return false;
    if (p.type && p.type !== 'ALL' && r.type !== p.type) return false;
    return true;
  }, function (r) { return rposDateOf_(r.ts) < from; });
  return rows.reverse().slice(0, 1000).map(function (r) { var c = rposClean_(r); c.typeLabel = RPOS_MOVE_LABEL[r.type] || r.type; return c; });
}

/* ---------- Penerimaan barang langsung (tanpa PO) ---------- */
function rposUpdateAvgCost_(prod, outletId, qtyIn, costIn) {
  // HPP rata-rata bergerak (moving average) memakai total stok semua outlet
  var total = 0;
  rposRows_('Outlets').forEach(function (o) { total += Math.max(0, rposStockQty_(o.id, prod.id)); });
  var oldCost = rposNum_(prod.cost);
  var newCost = (total + qtyIn) > 0 ? Math.round((total * oldCost + qtyIn * costIn) / (total + qtyIn)) : costIn;
  if (newCost !== oldCost && newCost > 0) {
    prod.cost = newCost;
    prod.updatedAt = rposNow_();
    rposUpdate_('Products', prod);
  }
}

/** Penerimaan barang → dokumen hutang supplier (bila fitur aktif); opsional langsung dibayar dari kas laci / bank. */
function rposApFromReceipt_(user, outletId, sup, refType, ref, total, payNow, dueDate, notes) {
  if (!rposLicenseHas_('debt') || total <= 0) return null;
  sup = sup || {};
  var d = rposDebtCreate_({
    id: 'AP-' + ref, kind: 'AP', partyType: sup.id ? 'SUPPLIER' : 'OTHER', partyId: sup.id || '', partyName: sup.name || 'Supplier', partyPhone: sup.phone || '',
    outletId: outletId, refType: refType, refId: ref, date: rposToday_(), dueDate: /^\d{4}-\d{2}-\d{2}$/.test(String(dueDate || '')) ? dueDate : rposDueFromTerms_(sup.terms),
    amount: total, account: '2020', notes: notes || ('Penerimaan ' + ref), createdBy: user.fullName
  });
  var pay = null;
  if (payNow === 'KAS' || payNow === 'BANK') {
    pay = rposDebtPay_(user, { id: 'PAYNOW-' + ref, kind: 'AP', debtId: d.id, amount: total, method: payNow === 'KAS' ? 'CASH' : 'BANK', outletId: outletId, notes: 'Dibayar saat barang diterima' }, true);
  }
  return { docNo: d.docNo, dueDate: d.dueDate, paid: !!pay, payDocNo: pay ? pay.docNo : '' };
}

function rposReceiveDirect_(user, p) {
  rposRequire_(user, 'stock.receive');
  rposRequireOutlet_(user, p.outletId);
  var pm = rposProductMap_();
  var items = (p.items || []).filter(function (i) { return pm[i.productId] && rposNum_(i.qty) > 0; });
  if (!items.length) throw new Error('Tidak ada item penerimaan yang valid.');
  var ref = rposStr_(p.refNo, 40) || ('GRN-' + rposStamp_() + '-' + rposNextSeq_('GRN-' + rposStamp_()));
  var total = 0;
  items.forEach(function (i) {
    var prod = pm[i.productId];
    var cost = Math.round(rposNum_(i.cost) || rposNum_(prod.cost));
    if (p.updateCost !== false) rposUpdateAvgCost_(prod, p.outletId, rposNum_(i.qty), cost);
    rposMoveStock_(p.outletId, prod, rposNum_(i.qty), 'PURCHASE_RECEIPT', 'GRN', ref, user, (p.supplierName || '') + ' ' + (p.notes || ''), cost);
    total += cost * rposNum_(i.qty);
  });
  rposJournal_(p.outletId, 'GRN', ref, [{ a: '1050', d: total }, { a: '2020', c: total }], 'Penerimaan barang ' + (p.supplierName || ''));
  rposAudit_('INVENTORY', total >= rposNum_(rposSettings_().highValueThreshold) ? 'HIGH_VALUE' : 'INFO', 'TERIMA_BARANG', user, p.outletId, ref, items.length + ' item dari ' + (p.supplierName || '-'), total);
  var sup = p.supplierId ? rposFind_('Suppliers', 'id', p.supplierId) : rposRows_('Suppliers').filter(function (s) { return String(s.name).toLowerCase() === rposStr_(p.supplierName).toLowerCase(); })[0];
  if (!sup) sup = { name: rposStr_(p.supplierName, 100) || 'Supplier tanpa nama' };
  var ap = rposApFromReceipt_(user, p.outletId, sup, 'GRN', ref, total, p.payNow, p.dueDate, 'Faktur ' + ref + ' — ' + items.length + ' item');
  return { refNo: ref, total: total, ap: ap };
}

/* ---------- Penyesuaian stok ---------- */
var RPOS_ADJ_TYPES = { CORRECTION_PLUS: 1, CORRECTION_MINUS: -1, DAMAGE_WRITE_OFF: -1, EXPIRED_WRITE_OFF: -1, SAMPLE_PROMO: -1 };

function rposAdjust_(user, p) {
  rposRequire_(user, 'stock.adjust');
  rposRequireOutlet_(user, p.outletId);
  var sign = RPOS_ADJ_TYPES[p.type];
  if (!sign) throw new Error('Jenis penyesuaian tidak valid.');
  var prod = rposProductMap_()[p.productId];
  if (!prod) throw new Error('Produk tidak ditemukan.');
  var qty = Math.abs(rposNum_(p.qty));
  if (!qty) throw new Error('Jumlah harus lebih dari 0.');
  if (!rposStr_(p.reason)) throw new Error('Alasan penyesuaian wajib diisi.');
  var ref = 'ADJ-' + rposStamp_() + '-' + rposNextSeq_('ADJ-' + rposStamp_());
  var bal = rposMoveStock_(p.outletId, prod, sign * qty, p.type, 'ADJ', ref, user, p.reason + (p.notes ? ' — ' + p.notes : ''), prod.cost);
  var val = Math.round(qty * rposNum_(prod.cost));
  if (sign < 0) rposJournal_(p.outletId, 'ADJ', ref, [{ a: '6030', d: val }, { a: '1050', c: val }], RPOS_MOVE_LABEL[p.type] + ' ' + prod.name);
  else rposJournal_(p.outletId, 'ADJ', ref, [{ a: '1050', d: val }, { a: '7010', c: val }], 'Koreksi (+) ' + prod.name);
  rposAudit_('INVENTORY', val >= rposNum_(rposSettings_().highValueThreshold) ? 'HIGH_VALUE' : 'WARNING', 'PENYESUAIAN_STOK', user, p.outletId, ref,
    RPOS_MOVE_LABEL[p.type] + ' ' + qty + ' ' + prod.unit + ' ' + prod.name + ' — ' + p.reason, val);
  return { refNo: ref, balanceAfter: bal };
}

/* ---------- Stok opname ---------- */
function rposOpnameCreate_(user, p) {
  rposRequire_(user, 'stock.count');
  rposLicenseCheckFeature_('opname');
  rposRequireOutlet_(user, p.outletId);
  var open = rposRows_('Opnames').filter(function (o) { return o.outletId === p.outletId && (o.status === 'IN_PROGRESS' || o.status === 'SUBMITTED'); })[0];
  if (open) throw new Error('Masih ada opname ' + open.opNo + ' yang belum selesai di outlet ini.');
  var stamp = rposStamp_();
  var op = {
    id: rposId_('OPN'), opNo: 'OPN-' + stamp + '-' + rposNextSeq_('OPN-' + stamp), outletId: p.outletId, status: 'IN_PROGRESS',
    blind: !!p.blind, createdAt: rposNow_(), createdBy: user.fullName, notes: rposStr_(p.notes, 200), varianceValue: 0
  };
  var prods = rposRows_('Products').filter(function (x) {
    return rposBool_(x.active) && (!p.categoryId || p.categoryId === 'ALL' || x.categoryId === p.categoryId);
  });
  var items = prods.map(function (x) {
    return { opId: op.id, productId: x.id, name: x.name, systemQty: rposStockQty_(p.outletId, x.id), countedQty: '', variance: '', unitCost: rposNum_(x.cost), notes: '' };
  });
  rposInsert_('Opnames', op);
  rposInsert_('OpnameItems', items);
  rposAudit_('INVENTORY', 'INFO', 'OPNAME_DIBUAT', user, p.outletId, op.opNo, items.length + ' SKU' + (op.blind ? ' (blind count)' : ''), 0);
  return rposOpnameGet_(user, { id: op.id });
}

function rposOpnameList_(user, p) {
  rposRequire_(user, 'stock.view');
  rposRequireOutlet_(user, p.outletId);
  return rposRows_('Opnames').filter(function (o) { return o.outletId === p.outletId; }).reverse().slice(0, 50).map(rposClean_);
}

function rposOpnameGet_(user, p) {
  var op = rposFind_('Opnames', 'id', p.id);
  if (!op) throw new Error('Opname tidak ditemukan.');
  rposRequireOutlet_(user, op.outletId);
  var hideSystem = rposBool_(op.blind) && op.status === 'IN_PROGRESS' && !rposCan_(user, 'stock.approve');
  var items = rposFilter_('OpnameItems', 'opId', op.id).map(function (i) {
    var c = rposClean_(i);
    if (hideSystem) { c.systemQty = null; c.variance = null; }
    return c;
  });
  var o = rposClean_(op);
  o.items = items;
  o.hideSystem = hideSystem;
  return o;
}

function rposOpnameSave_(user, p) {
  rposRequire_(user, 'stock.count');
  var op = rposFind_('Opnames', 'id', p.id);
  if (!op || op.status !== 'IN_PROGRESS') throw new Error('Opname tidak dapat diubah (status: ' + (op ? op.status : '-') + ').');
  rposRequireOutlet_(user, op.outletId);
  var counts = p.counts || {};
  var items = rposFilter_('OpnameItems', 'opId', op.id);
  var changed = [];
  items.forEach(function (i) {
    var c = counts[i.productId];
    if (c === undefined) return;
    if (c === '' || c === null) { i.countedQty = ''; i.variance = ''; }
    else { i.countedQty = rposNum_(c.qty !== undefined ? c.qty : c); i.variance = i.countedQty - rposNum_(i.systemQty); }
    if (c && c.notes !== undefined) i.notes = rposStr_(c.notes, 200);
    changed.push(i);
  });
  rposUpdateMany_('OpnameItems', changed);
  if (p.submit) {
    op.status = 'SUBMITTED';
    op.submittedAt = rposNow_();
    rposUpdate_('Opnames', op);
    rposAudit_('INVENTORY', 'INFO', 'OPNAME_DIKIRIM', user, op.outletId, op.opNo, 'Hasil hitung dikirim untuk persetujuan', 0);
  }
  return rposOpnameGet_(user, { id: op.id });
}

function rposOpnameApprove_(user, p) {
  rposRequire_(user, 'stock.approve');
  var op = rposFind_('Opnames', 'id', p.id);
  if (!op || (op.status !== 'SUBMITTED' && op.status !== 'IN_PROGRESS')) throw new Error('Opname tidak dalam status menunggu persetujuan.');
  rposRequireOutlet_(user, op.outletId);
  if (p.reject) {
    op.status = 'IN_PROGRESS';
    rposUpdate_('Opnames', op);
    rposAudit_('INVENTORY', 'WARNING', 'OPNAME_DIKEMBALIKAN', user, op.outletId, op.opNo, rposStr_(p.notes) || 'Dikembalikan untuk hitung ulang', 0);
    return rposOpnameGet_(user, { id: op.id });
  }
  var pm = rposProductMap_();
  var items = rposFilter_('OpnameItems', 'opId', op.id);
  var plus = 0, minus = 0;
  items.forEach(function (i) {
    if (i.countedQty === '' || i.countedQty === null) return;
    var prod = pm[i.productId];
    if (!prod) return;
    // Selisih dihitung terhadap saldo SAAT persetujuan (transaksi selama opname ikut diperhitungkan)
    var current = rposStockQty_(op.outletId, i.productId);
    var movedSince = current - rposNum_(i.systemQty);
    var target = rposNum_(i.countedQty) + movedSince;
    var delta = target - current;
    i.variance = rposNum_(i.countedQty) - rposNum_(i.systemQty);
    if (delta !== 0) {
      rposMoveStock_(op.outletId, prod, delta, delta > 0 ? 'COUNT_ADJUSTMENT_PLUS' : 'COUNT_ADJUSTMENT_MINUS', 'OPNAME', op.opNo, user, 'Selisih opname ' + op.opNo, prod.cost);
      var v = Math.round(Math.abs(delta) * rposNum_(prod.cost));
      if (delta > 0) plus += v; else minus += v;
    }
  });
  rposUpdateMany_('OpnameItems', items);
  var lines = [];
  if (plus) { lines.push({ a: '1050', d: plus }); lines.push({ a: '7010', c: plus }); }
  if (minus) { lines.push({ a: '6030', d: minus }); lines.push({ a: '1050', c: minus }); }
  if (lines.length) rposJournal_(op.outletId, 'OPNAME', op.opNo, lines, 'Penyesuaian opname ' + op.opNo);
  op.status = 'APPROVED';
  op.approvedBy = user.fullName;
  op.approvedAt = rposNow_();
  op.varianceValue = plus - minus;
  rposUpdate_('Opnames', op);
  rposAudit_('INVENTORY', Math.abs(plus - minus) >= rposNum_(rposSettings_().highValueThreshold) ? 'HIGH_VALUE' : 'WARNING', 'OPNAME_DISETUJUI', user, op.outletId, op.opNo,
    'Selisih nilai: +' + plus + ' / -' + minus, plus - minus);
  return rposOpnameGet_(user, { id: op.id });
}

/* ---------- Transfer antarcabang ---------- */
function rposTransferList_(user, p) {
  rposRequire_(user, 'stock.view');
  var allowed = rposOutletIds_(user);
  var trs = rposRows_('Transfers').filter(function (t) { return allowed.indexOf(t.fromOutlet) >= 0 || allowed.indexOf(t.toOutlet) >= 0; });
  if (p.status && p.status !== 'ALL') trs = trs.filter(function (t) { return t.status === p.status; });
  var itemsBy = {};
  rposRows_('TransferItems').forEach(function (i) { (itemsBy[i.trfId] = itemsBy[i.trfId] || []).push(rposClean_(i)); });
  return trs.reverse().slice(0, 100).map(function (t) { var c = rposClean_(t); c.items = itemsBy[t.id] || []; return c; });
}

function rposTransferCreate_(user, p) {
  rposRequire_(user, 'transfer.request');
  rposLicenseCheckFeature_('transfer');
  rposRequireOutlet_(user, p.fromOutlet);
  if (!p.toOutlet || p.toOutlet === p.fromOutlet) throw new Error('Outlet tujuan harus berbeda dari outlet asal.');
  if (!rposFind_('Outlets', 'id', p.toOutlet)) throw new Error('Outlet tujuan tidak ditemukan.');
  var pm = rposProductMap_();
  var items = (p.items || []).filter(function (i) { return pm[i.productId] && rposNum_(i.qty) > 0; });
  if (!items.length) throw new Error('Tambahkan minimal 1 item.');
  var stamp = rposStamp_();
  var t = {
    id: rposId_('TRF'), trfNo: 'TRF-' + stamp + '-' + rposNextSeq_('TRF-' + stamp), fromOutlet: p.fromOutlet, toOutlet: p.toOutlet,
    status: 'PENDING_APPROVAL', createdAt: rposNow_(), createdBy: user.fullName, driver: rposStr_(p.driver, 60), plate: rposStr_(p.plate, 20), notes: rposStr_(p.notes, 300)
  };
  rposInsert_('Transfers', t);
  rposInsert_('TransferItems', items.map(function (i) {
    return { trfId: t.id, productId: i.productId, name: pm[i.productId].name, qtyReq: rposNum_(i.qty), qtySent: '', qtyRecv: '', unitCost: rposNum_(pm[i.productId].cost) };
  }));
  rposAudit_('INVENTORY', 'INFO', 'TRANSFER_DIAJUKAN', user, p.fromOutlet, t.trfNo, items.length + ' item ke ' + p.toOutlet, 0);
  return rposClean_(t);
}

function rposTransferAction_(user, p) {
  var t = rposFind_('Transfers', 'id', p.id);
  if (!t) throw new Error('Transfer tidak ditemukan.');
  var items = rposFilter_('TransferItems', 'trfId', t.id);
  var pm = rposProductMap_();
  var act = p.act;
  if (act === 'approve' || act === 'reject') {
    rposRequire_(user, 'transfer.approve');
    if (t.status !== 'PENDING_APPROVAL') throw new Error('Transfer tidak menunggu persetujuan.');
    t.status = act === 'approve' ? 'APPROVED' : 'REJECTED';
    t.approvedBy = user.fullName; t.approvedAt = rposNow_();
  } else if (act === 'cancel') {
    rposRequire_(user, 'transfer.request');
    if (['PENDING_APPROVAL', 'APPROVED'].indexOf(t.status) < 0) throw new Error('Transfer yang sudah dikirim tidak dapat dibatalkan.');
    t.status = 'CANCELLED';
  } else if (act === 'dispatch') {
    rposRequire_(user, 'transfer.request');
    rposRequireOutlet_(user, t.fromOutlet);
    if (t.status !== 'APPROVED') throw new Error('Transfer harus disetujui sebelum dikirim.');
    var sent = p.sent || {};
    items.forEach(function (i) {
      var q = sent[i.productId] !== undefined ? rposNum_(sent[i.productId]) : rposNum_(i.qtyReq);
      i.qtySent = q;
      if (q > 0 && pm[i.productId]) rposMoveStock_(t.fromOutlet, pm[i.productId], -q, 'TRANSFER_OUT', 'TRANSFER', t.trfNo, user, 'Kirim ke ' + t.toOutlet, i.unitCost);
    });
    rposUpdateMany_('TransferItems', items);
    t.status = 'IN_TRANSIT'; t.dispatchedAt = rposNow_();
    if (p.driver) t.driver = rposStr_(p.driver, 60);
    if (p.plate) t.plate = rposStr_(p.plate, 20);
  } else if (act === 'receive') {
    rposRequire_(user, 'stock.receive');
    rposRequireOutlet_(user, t.toOutlet);
    if (t.status !== 'IN_TRANSIT') throw new Error('Transfer belum dalam perjalanan.');
    var recv = p.received || {};
    var shortVal = 0;
    items.forEach(function (i) {
      var q = recv[i.productId] !== undefined ? rposNum_(recv[i.productId]) : rposNum_(i.qtySent);
      i.qtyRecv = q;
      if (q > 0 && pm[i.productId]) rposMoveStock_(t.toOutlet, pm[i.productId], q, 'TRANSFER_IN', 'TRANSFER', t.trfNo, user, 'Terima dari ' + t.fromOutlet, i.unitCost);
      shortVal += (rposNum_(i.qtySent) - q) * rposNum_(i.unitCost);
    });
    rposUpdateMany_('TransferItems', items);
    t.status = 'RECEIVED'; t.receivedAt = rposNow_(); t.receivedBy = user.fullName;
    if (shortVal > 0) {
      rposJournal_(t.toOutlet, 'TRANSFER', t.trfNo, [{ a: '6030', d: shortVal }, { a: '1050', c: shortVal }], 'Selisih kurang kirim transfer');
      rposAudit_('INVENTORY', 'WARNING', 'TRANSFER_SELISIH', user, t.toOutlet, t.trfNo, 'Barang diterima kurang dari dikirim, nilai ' + shortVal, shortVal);
    }
  } else throw new Error('Aksi transfer tidak dikenal.');
  rposUpdate_('Transfers', t);
  rposAudit_('INVENTORY', 'INFO', 'TRANSFER_' + act.toUpperCase(), user, t.fromOutlet, t.trfNo, 'Status → ' + t.status, 0);
  var c = rposClean_(t);
  c.items = items.map(rposClean_);
  return c;
}

/* ---------- Purchase Order ---------- */
function rposPOList_(user, p) {
  rposRequire_(user, 'stock.view');
  var allowed = rposOutletIds_(user);
  var itemsBy = {};
  rposRows_('POItems').forEach(function (i) { (itemsBy[i.poId] = itemsBy[i.poId] || []).push(rposClean_(i)); });
  return rposRows_('POs').filter(function (po) {
    return allowed.indexOf(po.outletId) >= 0 && (!p.status || p.status === 'ALL' || po.status === p.status);
  }).reverse().slice(0, 100).map(function (po) { var c = rposClean_(po); c.items = itemsBy[po.id] || []; return c; });
}

function rposPOCreate_(user, p) {
  rposRequire_(user, 'po.manage');
  rposLicenseCheckFeature_('po');
  rposRequireOutlet_(user, p.outletId);
  var sup = rposFind_('Suppliers', 'id', p.supplierId);
  if (!sup) throw new Error('Pilih supplier.');
  var pm = rposProductMap_();
  var items = (p.items || []).filter(function (i) { return pm[i.productId] && rposNum_(i.qty) > 0; });
  if (!items.length) throw new Error('Tambahkan minimal 1 item.');
  var stamp = rposStamp_();
  var total = 0;
  var rows = items.map(function (i) {
    var cost = Math.round(rposNum_(i.cost) || rposNum_(pm[i.productId].cost));
    total += cost * rposNum_(i.qty);
    return { productId: i.productId, name: pm[i.productId].name, qty: rposNum_(i.qty), receivedQty: 0, cost: cost };
  });
  var po = {
    id: rposId_('PO'), poNo: 'PO-' + stamp + '-' + rposNextSeq_('PO-' + stamp), outletId: p.outletId, supplierId: sup.id, supplierName: sup.name,
    status: 'PENDING_APPROVAL', createdAt: rposNow_(), createdBy: user.fullName, total: total, notes: rposStr_(p.notes, 300)
  };
  rows.forEach(function (r) { r.poId = po.id; });
  rposInsert_('POs', po);
  rposInsert_('POItems', rows);
  rposAudit_('INVENTORY', total >= rposNum_(rposSettings_().highValueThreshold) ? 'HIGH_VALUE' : 'INFO', 'PO_DIBUAT', user, p.outletId, po.poNo, sup.name + ', ' + rows.length + ' item', total);
  var c = rposClean_(po); c.items = rows;
  return c;
}

function rposPOAction_(user, p) {
  var po = rposFind_('POs', 'id', p.id);
  if (!po) throw new Error('PO tidak ditemukan.');
  rposRequireOutlet_(user, po.outletId);
  var items = rposFilter_('POItems', 'poId', po.id);
  if (p.act === 'approve' || p.act === 'reject') {
    rposRequire_(user, 'po.approve');
    if (po.status !== 'PENDING_APPROVAL') throw new Error('PO tidak menunggu persetujuan.');
    po.status = p.act === 'approve' ? 'APPROVED' : 'REJECTED';
    po.approvedBy = user.fullName; po.approvedAt = rposNow_();
  } else if (p.act === 'cancel') {
    rposRequire_(user, 'po.manage');
    if (['PENDING_APPROVAL', 'APPROVED'].indexOf(po.status) < 0) throw new Error('PO ini tidak dapat dibatalkan.');
    po.status = 'CANCELLED';
  } else if (p.act === 'receive') {
    rposRequire_(user, 'stock.receive');
    if (['APPROVED', 'PARTIAL_RECEIVED'].indexOf(po.status) < 0) throw new Error('PO harus disetujui sebelum barang diterima.');
    var pm = rposProductMap_();
    var recv = p.received || {};
    var total = 0;
    var ref = po.poNo + '-GRN' + rposNextSeq_('GRN-' + po.poNo);
    items.forEach(function (i) {
      var remaining = rposNum_(i.qty) - rposNum_(i.receivedQty);
      var q = recv[i.productId] !== undefined ? rposNum_(recv[i.productId]) : remaining;
      q = Math.max(0, Math.min(q, remaining));
      if (!q || !pm[i.productId]) return;
      rposUpdateAvgCost_(pm[i.productId], po.outletId, q, rposNum_(i.cost));
      rposMoveStock_(po.outletId, pm[i.productId], q, 'PURCHASE_RECEIPT', 'PO', ref, user, 'Terima PO ' + po.poNo + ' dari ' + po.supplierName, i.cost);
      i.receivedQty = rposNum_(i.receivedQty) + q;
      total += q * rposNum_(i.cost);
    });
    if (!total) throw new Error('Tidak ada jumlah yang diterima.');
    rposUpdateMany_('POItems', items);
    var done = items.every(function (i) { return rposNum_(i.receivedQty) >= rposNum_(i.qty); });
    po.status = done ? 'RECEIVED' : 'PARTIAL_RECEIVED';
    po.receivedAt = rposNow_();
    rposJournal_(po.outletId, 'PO', ref, [{ a: '1050', d: total }, { a: '2020', c: total }], 'Penerimaan ' + po.poNo);
    var apInfo = rposApFromReceipt_(user, po.outletId, rposFind_('Suppliers', 'id', po.supplierId) || { name: po.supplierName }, 'PO', ref, total, p.payNow, p.dueDate, 'Terima ' + po.poNo);
  } else throw new Error('Aksi PO tidak dikenal.');
  rposUpdate_('POs', po);
  rposAudit_('INVENTORY', 'INFO', 'PO_' + p.act.toUpperCase(), user, po.outletId, po.poNo, 'Status → ' + po.status, rposNum_(po.total));
  var c = rposClean_(po); c.items = items.map(rposClean_);
  if (typeof apInfo !== 'undefined') c.ap = apInfo;
  return c;
}

/* ---------- Saran restock otomatis ---------- */
function rposReorder_(user, p) {
  rposRequire_(user, 'stock.view');
  rposRequireOutlet_(user, p.outletId);
  var days = Math.max(7, Math.min(60, rposNum_(p.days) || 14));
  var cover = Math.max(3, rposNum_(p.coverDays) || 14);
  var since = rposDateOf_(new Date(Date.now() - days * 86400000).toISOString());
  var sold = {};
  rposRecentRows_('SaleItems', function (r) { return r.outletId === p.outletId && String(r.date) >= since; }, rposStopBefore_(since))
    .forEach(function (r) { sold[r.productId] = (sold[r.productId] || 0) + rposNum_(r.qty) - rposNum_(r.returnedQty); });
  return rposRows_('Products').filter(function (x) { return rposBool_(x.active); }).map(function (x) {
    var q = rposStockQty_(p.outletId, x.id);
    var avg = (sold[x.id] || 0) / days;
    var need = Math.ceil(avg * cover + rposNum_(x.minStock) - q);
    return { productId: x.id, sku: x.sku, name: x.name, unit: x.unit, qty: q, minStock: rposNum_(x.minStock), avgDaily: Math.round(avg * 100) / 100, daysLeft: avg > 0 ? Math.floor(q / avg) : null, suggest: Math.max(0, need), cost: rposNum_(x.cost) };
  }).filter(function (r) { return r.suggest > 0 && (r.qty <= r.minStock || (r.daysLeft !== null && r.daysLeft < cover)); })
    .sort(function (a, b) { return (a.daysLeft === null ? 999 : a.daysLeft) - (b.daysLeft === null ? 999 : b.daysLeft); });
}

/* ===== Debt.gs ===== */
/**
 * Debt.gs — Hutang (AP) & Piutang (AR)
 *
 * Integrasi:
 *  - Kasir: metode bayar "Tempo/Kasbon" (PIUTANG) → dokumen piutang pelanggan + batas kredit (PIN bila lewat).
 *  - Void/retur penjualan tempo → mengurangi sisa piutang lebih dulu, sisanya dikembalikan tunai/metode lain.
 *  - Terima barang (langsung / PO) → dokumen hutang supplier, jatuh tempo dari termin supplier (COD / NET n),
 *    atau langsung dibayar dari kas laci / bank.
 *  - Pembayaran tunai dari/ke laci masuk ke kas shift (CashMoves AR_PAY / AP_PAY) sehingga setoran tetap cocok.
 *  - Semua mutasi berjurnal: 1060 Piutang Usaha, 2020 Utang Dagang, 2030 Utang Lain-lain.
 *  - Pembayaran piutang di kasir dapat dicatat offline (antrean sinkron, idempoten per payId).
 */

var RPOS_DEBT_STATUS_OPEN = { OPEN: 1, PARTIAL: 1 };

function rposDebtBalance_(d) {
  return Math.max(0, Math.round(rposNum_(d.amount) - rposNum_(d.paid) - rposNum_(d.adjusted)));
}
function rposDebtRefresh_(d) {
  d.balance = rposDebtBalance_(d);
  if (d.status === 'VOID') return d;
  d.status = d.balance <= 0 ? 'PAID' : (rposNum_(d.paid) + rposNum_(d.adjusted) > 0 ? 'PARTIAL' : 'OPEN');
  d.updatedAt = rposNow_();
  return d;
}
function rposDueFromTerms_(terms, fromIso) {
  var m = /(\d+)/.exec(String(terms || ''));
  var days = /COD|TUNAI|CASH/i.test(String(terms || '')) ? 0 : (m ? Number(m[1]) : 30);
  return rposDateOf_(new Date(new Date(fromIso || rposNow_()).getTime() + days * 86400000).toISOString());
}

/** Saldo piutang per pelanggan (dipakai bootstrap, cek limit, daftar member). */
function rposArBalances_() {
  if (RPOS_MEMO.__arbal) return RPOS_MEMO.__arbal;
  var m = {};
  rposRows_('Debts').forEach(function (d) {
    if (d.kind !== 'AR' || !RPOS_DEBT_STATUS_OPEN[d.status] || !d.partyId) return;
    m[d.partyId] = (m[d.partyId] || 0) + rposDebtBalance_(d);
  });
  RPOS_MEMO.__arbal = m;
  return m;
}

/** Membuat dokumen hutang/piutang (internal). Idempoten bila o.id sudah ada. */
function rposDebtCreate_(o) {
  if (o.id) { var ex = rposFind_('Debts', 'id', o.id); if (ex) return ex; }
  var stamp = rposStamp_();
  var d = {
    id: o.id || rposId_(o.kind), docNo: o.docNo || ((o.kind === 'AR' ? 'PTG-' : 'HTG-') + stamp + '-' + rposNextSeq_((o.kind === 'AR' ? 'PTG-' : 'HTG-') + stamp)),
    kind: o.kind, partyType: o.partyType, partyId: o.partyId || '', partyName: rposStr_(o.partyName, 100) || '-', partyPhone: rposStr_(o.partyPhone, 30),
    outletId: o.outletId || '', refType: o.refType || 'MANUAL', refId: o.refId || '', date: o.date || rposToday_(), dueDate: o.dueDate || '',
    amount: Math.round(rposNum_(o.amount)), paid: 0, adjusted: 0, balance: Math.round(rposNum_(o.amount)), status: 'OPEN',
    account: o.account || (o.kind === 'AR' ? '1060' : '2020'), notes: rposStr_(o.notes, 300), createdBy: o.createdBy || '', createdAt: rposNow_(), updatedAt: rposNow_()
  };
  if (d.amount <= 0) throw new Error('Nilai hutang/piutang harus lebih dari 0.');
  rposInsert_('Debts', d);
  delete RPOS_MEMO.__arbal;
  return d;
}

/* ---------- Pembayaran (dipanggil langsung atau dari antrean sinkron) ---------- */
var RPOS_DEBT_PAY_ACC = { CASH: '1010', TRANSFER: '1020', BANK: '1020', QRIS: '1030', DEBIT: '1040', CREDIT: '1040' };

/**
 * d = {id(payId), kind:'AR'|'AP', debtId? | partyId?, partyName?, amount, method, ref, notes, outletId, shiftId, ts, docNo?}
 * Tanpa debtId → dialokasikan ke dokumen tertua (FIFO) milik pihak tersebut.
 */
function rposDebtPay_(user, d, internal) {
  if (!internal) {
    rposLicenseCheckFeature_('debt');
    rposRequire_(user, d.kind === 'AR' ? 'ar.collect' : 'debt.manage');
  }
  if (!d || !d.id) throw new Error('ID pembayaran wajib.');
  if (rposFind_('DebtPays', 'payId', d.id)) return { duplicate: true, payId: d.id };
  var amount = Math.round(rposNum_(d.amount));
  if (amount <= 0) throw new Error('Nominal pembayaran harus lebih dari 0.');
  var method = String(d.method || 'CASH').toUpperCase();
  if (!RPOS_DEBT_PAY_ACC[method]) throw new Error('Metode pembayaran tidak valid.');
  if (d.kind === 'AP' && ['CASH', 'BANK', 'TRANSFER'].indexOf(method) < 0) throw new Error('Hutang dibayar dari kas laci (CASH) atau bank.');

  var targets;
  if (d.debtId) {
    var one = rposFind_('Debts', 'id', d.debtId);
    if (!one || one.kind !== d.kind) throw new Error('Dokumen tidak ditemukan.');
    targets = [one];
  } else {
    targets = rposRows_('Debts').filter(function (x) {
      return x.kind === d.kind && RPOS_DEBT_STATUS_OPEN[x.status] && (d.partyId ? x.partyId === d.partyId : x.partyName === d.partyName);
    }).sort(function (a, b) { return String(a.dueDate || a.date).localeCompare(String(b.dueDate || b.date)); });
  }
  targets = targets.filter(function (x) { return RPOS_DEBT_STATUS_OPEN[x.status]; });
  if (!targets.length) throw new Error('Tidak ada ' + (d.kind === 'AR' ? 'piutang' : 'hutang') + ' terbuka untuk dibayar.');
  if (!internal) targets.forEach(function (x) { if (x.outletId) rposRequireOutlet_(user, x.outletId); });
  var outstanding = targets.reduce(function (a, x) { return a + rposDebtBalance_(x); }, 0);
  if (amount > outstanding) throw new Error('Pembayaran Rp' + amount + ' melebihi sisa ' + (d.kind === 'AR' ? 'piutang' : 'hutang') + ' Rp' + outstanding + '.');

  var ts = d.ts || rposNow_();
  // tanggal bayar dapat diisi/diubah (mis. transfer kemarin baru dicatat hari ini)
  var recDate = rposDateOf_(ts);
  var payDate = rposDebtCheckDate_(user, d.date, recDate, internal);
  var backdated = payDate !== recDate;
  var jts = backdated ? payDate + 'T05:00:00.000Z' : ts;
  rposDebtCheckDocDates_(targets, amount, payDate);
  var outletId = d.outletId || targets[0].outletId;
  var docNo = rposStr_(d.docNo, 40) || ((d.kind === 'AR' ? 'KWT-' : 'BYR-') + rposStamp_() + '-' + rposNextSeq_((d.kind === 'AR' ? 'KWT-' : 'BYR-') + rposStamp_()));
  var left = amount, rows = [], n = 0, byAcc = {};
  targets.forEach(function (x) {
    if (left <= 0) return;
    var part = Math.min(left, rposDebtBalance_(x));
    if (part <= 0) return;
    left -= part;
    x.paid = rposNum_(x.paid) + part;
    rposDebtRefresh_(x);
    byAcc[x.account] = (byAcc[x.account] || 0) + part;
    rows.push({
      id: d.id + '-' + (++n), payId: d.id, debtId: x.id, docNo: docNo, kind: d.kind, partyId: x.partyId, partyName: x.partyName, ts: ts, date: payDate,
      amount: part, method: method, ref: rposStr_(d.ref, 60), notes: rposStr_(d.notes, 200), user: d.userName || user.fullName, outletId: outletId, shiftId: d.shiftId || '', type: 'PAY'
    });
  });
  // jurnal: AR → Dr kas/bank, Cr 1060 ; AP → Dr 2020/2030, Cr kas/bank
  var cashAcc = RPOS_DEBT_PAY_ACC[method];
  var jl = [];
  Object.keys(byAcc).forEach(function (acc) {
    if (d.kind === 'AR') jl.push({ a: acc, c: byAcc[acc] }); else jl.push({ a: acc, d: byAcc[acc] });
  });
  if (d.kind === 'AR') jl.unshift({ a: cashAcc, d: amount, m: 'Terima pelunasan piutang ' + docNo });
  else jl.push({ a: cashAcc, c: amount, m: 'Bayar hutang ' + docNo });
  rposJournal_(outletId, d.kind === 'AR' ? 'AR_PAY' : 'AP_PAY', docNo, jl, (d.kind === 'AR' ? 'Pelunasan piutang ' : 'Pembayaran hutang ') + targets[0].partyName, jts);

  rposInsert_('DebtPays', rows);
  rposUpdateMany_('Debts', targets);
  delete RPOS_MEMO.__arbal;

  // kas laci shift
  var shiftMove = null;
  if (method === 'CASH' && !backdated) {   // tanggal mundur: uang tidak masuk laci shift yang sedang berjalan
    var sh = (d.shiftId && rposFind_('Shifts', 'id', d.shiftId)) || rposRows_('Shifts').filter(function (s) { return s.status === 'OPEN' && s.outletId === outletId && s.userId === user.id; })[0];
    if (sh && sh.status === 'OPEN') {
      if (d.kind === 'AR') sh.cashIn = rposNum_(sh.cashIn) + amount; else sh.cashOut = rposNum_(sh.cashOut) + amount;
      sh.expectedCash = rposShiftExpected_(sh);
      rposUpdate_('Shifts', sh);
      shiftMove = { id: d.id, shiftId: sh.id, outletId: sh.outletId, ts: ts, type: d.kind === 'AR' ? 'AR_PAY' : 'AP_PAY', amount: amount, notes: docNo + ' ' + targets[0].partyName, user: d.userName || user.fullName };
      rposInsert_('CashMoves', shiftMove);
    }
  }
  rposAudit_('TRANSACTION', amount >= rposNum_(rposSettings_().highValueThreshold) ? 'HIGH_VALUE' : 'INFO', d.kind === 'AR' ? 'TERIMA_PIUTANG' : 'BAYAR_HUTANG', user, outletId, docNo,
    targets[0].partyName + ' Rp' + amount + ' via ' + method + (rows.length > 1 ? ' (' + rows.length + ' dokumen)' : '') + (shiftMove ? ', kas shift' : '') + (backdated ? ', tanggal bayar ' + payDate + ' (dicatat ' + recDate + ')' : ''), amount);
  return { payId: d.id, docNo: docNo, amount: amount, date: payDate, backdated: backdated, allocated: rows.map(function (r) { return { debtId: r.debtId, amount: r.amount }; }), remaining: outstanding - amount, shift: !!shiftMove };
}

/* ---------- Tanggal pembayaran ---------- */
var RPOS_PAYDATE_BACK_STAFF = 7;     // kasir (tanpa izin debt.manage): maks 7 hari ke belakang
var RPOS_PAYDATE_BACK_MANAGER = 400; // Kepala Toko/Keuangan
function rposYmdAdd_(ymd, days) { var t = new Date(ymd + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + days); return t.toISOString().slice(0, 10); }
function rposDebtCheckDate_(user, date, recDate, internal) {
  if (!date) return recDate;
  date = String(date).slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || rposYmdAdd_(date, 0) !== date) throw new Error('Tanggal bayar tidak valid.');
  if (date > rposToday_()) throw new Error('Tanggal bayar tidak boleh melewati hari ini.');
  var back = internal || rposCan_(user, 'debt.manage') ? RPOS_PAYDATE_BACK_MANAGER : RPOS_PAYDATE_BACK_STAFF;
  if (date < rposYmdAdd_(recDate, -back)) throw new Error('Tanggal bayar maksimal ' + back + ' hari sebelum tanggal pencatatan' + (back === RPOS_PAYDATE_BACK_STAFF ? ' (lebih lama: minta Kepala Toko/Keuangan)' : '') + '.');
  return date;
}
/** Dokumen yang akan dilunasi (urutan FIFO yang sama) tidak boleh bertanggal setelah tanggal bayar. */
function rposDebtCheckDocDates_(targets, amount, payDate) {
  var left = amount;
  targets.forEach(function (x) {
    if (left <= 0) return;
    var part = Math.min(left, rposDebtBalance_(x));
    if (part <= 0) return;
    left -= part;
    if (x.date && String(x.date).slice(0, 10) > payDate) throw new Error('Tanggal bayar ' + payDate + ' lebih awal dari tanggal dokumen ' + x.docNo + ' (' + String(x.date).slice(0, 10) + ').');
  });
}
/** Ubah tanggal pembayaran yang sudah tercatat (Kepala Toko/Keuangan): DebtPays + jurnal ikut berpindah tanggal, tercatat di audit. */
function rposDebtSetPayDate_(user, p) {
  rposLicenseCheckFeature_('debt');
  rposRequire_(user, 'debt.manage');
  var rows = rposRows_('DebtPays').filter(function (r) { return String(r.payId) === String(p.payId) && r.type === 'PAY'; });
  if (!rows.length) throw new Error('Pembayaran tidak ditemukan.');
  if (rows[0].outletId) rposRequireOutlet_(user, rows[0].outletId);
  var reason = rposStr_(p.reason, 200);
  if (!reason) throw new Error('Alasan perubahan tanggal wajib diisi.');
  if (rows[0].shiftId || rposFind_('CashMoves', 'id', p.payId)) throw new Error('Pembayaran tunai yang sudah masuk kas laci shift tidak dapat dipindah tanggalnya. Batalkan lewat penyesuaian bila salah.');
  var date = rposDebtCheckDate_(user, p.date, rposToday_(), false);
  var old = String(rows[0].date).slice(0, 10);
  if (date === old) return { payId: p.payId, date: date, unchanged: true };
  rows.forEach(function (r) {
    var doc = rposFind_('Debts', 'id', r.debtId);
    if (doc && doc.date && String(doc.date).slice(0, 10) > date) throw new Error('Tanggal baru lebih awal dari tanggal dokumen ' + doc.docNo + ' (' + String(doc.date).slice(0, 10) + ').');
    r.date = date;
  });
  rposUpdateMany_('DebtPays', rows);
  var kind = rows[0].kind, docNo = rows[0].docNo, refType = kind === 'AR' ? 'AR_PAY' : 'AP_PAY';
  var js = rposRows_('Journals').filter(function (j) { return j.refType === refType && String(j.refId) === String(docNo); });
  js.forEach(function (j) { j.date = date; j.ts = date + 'T05:00:00.000Z'; });
  if (js.length) rposUpdateMany_('Journals', js);
  rposAudit_('TRANSACTION', 'WARNING', 'UBAH_TANGGAL_BAYAR', user, rows[0].outletId, docNo, rows[0].partyName + ': ' + old + ' → ' + date + ' — ' + reason, 0);
  return { payId: p.payId, date: date, old: old, journals: js.length };
}

/* ---------- Catat manual: saldo awal, kasbon uang, tagihan biaya ---------- */
var RPOS_DEBT_MANUAL = {
  AR: { OPENING: { label: 'Saldo awal piutang', counter: '3010' }, CASH_LOAN: { label: 'Kasbon uang tunai dari laci/kas', counter: '1010' }, OTHER: { label: 'Piutang lain-lain', counter: '7010' } },
  AP: { OPENING: { label: 'Saldo awal hutang', counter: '3010' }, EXPENSE: { label: 'Tagihan biaya operasional', counter: '6040' }, PURCHASE: { label: 'Pembelian barang di luar sistem', counter: '1050' } }
};

function rposDebtManual_(user, p) {
  rposLicenseCheckFeature_('debt');
  rposRequire_(user, 'debt.manage');
  rposRequireOutlet_(user, p.outletId);
  var kind = p.kind === 'AP' ? 'AP' : 'AR';
  var t = RPOS_DEBT_MANUAL[kind][p.type];
  if (!t) throw new Error('Jenis catatan tidak valid.');
  var amount = Math.round(rposNum_(p.amount));
  if (amount <= 0) throw new Error('Nominal harus lebih dari 0.');
  var party = { type: kind === 'AR' ? 'CUSTOMER' : 'SUPPLIER', id: '', name: rposStr_(p.partyName, 100), phone: '' };
  if (kind === 'AR' && p.partyId) { var c = rposFind_('Customers', 'id', p.partyId); if (c) party = { type: 'CUSTOMER', id: c.id, name: c.name, phone: c.phone }; }
  if (kind === 'AP' && p.partyId) { var s = rposFind_('Suppliers', 'id', p.partyId); if (s) party = { type: 'SUPPLIER', id: s.id, name: s.name, phone: s.phone }; }
  if (!party.id) party.type = 'OTHER';
  if (!party.name) throw new Error('Isi nama pihak.');
  var acc = kind === 'AR' ? '1060' : (party.type === 'SUPPLIER' ? '2020' : '2030');
  var d = rposDebtCreate_({
    kind: kind, partyType: party.type, partyId: party.id, partyName: party.name, partyPhone: party.phone, outletId: p.outletId,
    refType: 'MANUAL:' + p.type, refId: rposStr_(p.refNo, 40), date: rposStr_(p.date, 10) || rposToday_(), dueDate: rposStr_(p.dueDate, 10),
    amount: amount, account: acc, notes: t.label + (p.notes ? ' — ' + p.notes : ''), createdBy: user.fullName
  });
  var jl = kind === 'AR' ? [{ a: acc, d: amount }, { a: t.counter, c: amount }] : [{ a: t.counter, d: amount }, { a: acc, c: amount }];
  rposJournal_(p.outletId, kind === 'AR' ? 'AR_MANUAL' : 'AP_MANUAL', d.docNo, jl, t.label + ' ' + party.name);
  if (kind === 'AR' && p.type === 'CASH_LOAN') {
    var sh = rposRows_('Shifts').filter(function (x) { return x.status === 'OPEN' && x.outletId === p.outletId && x.userId === user.id; })[0];
    if (sh) {
      sh.cashOut = rposNum_(sh.cashOut) + amount; sh.expectedCash = rposShiftExpected_(sh); rposUpdate_('Shifts', sh);
      rposInsert_('CashMoves', { id: rposId_('CSH'), shiftId: sh.id, outletId: sh.outletId, ts: rposNow_(), type: 'AR_LOAN', amount: amount, notes: d.docNo + ' ' + party.name, user: user.fullName });
    }
  }
  rposAudit_('TRANSACTION', 'WARNING', kind === 'AR' ? 'PIUTANG_MANUAL' : 'HUTANG_MANUAL', user, p.outletId, d.docNo, t.label + ' ' + party.name + ' Rp' + amount, amount);
  return rposClean_(d);
}

/** Penyesuaian: hapus buku piutang tak tertagih / potongan hutang dari supplier / batal dokumen manual. */
function rposDebtAdjust_(user, p) {
  rposLicenseCheckFeature_('debt');
  rposRequire_(user, 'debt.manage');
  var d = rposFind_('Debts', 'id', p.id);
  if (!d) throw new Error('Dokumen tidak ditemukan.');
  if (d.outletId) rposRequireOutlet_(user, d.outletId);
  if (!rposStr_(p.reason)) throw new Error('Alasan wajib diisi.');
  var bal = rposDebtBalance_(d);
  if (p.act === 'cancel') {
    if (String(d.refType).indexOf('MANUAL') !== 0) throw new Error('Hanya catatan manual yang dapat dibatalkan. Gunakan void/retur untuk transaksi.');
    if (rposNum_(d.paid) > 0) throw new Error('Dokumen sudah ada pembayaran; gunakan penyesuaian.');
    var t = RPOS_DEBT_MANUAL[d.kind][String(d.refType).split(':')[1]] || { counter: '3010' };
    var jl = d.kind === 'AR' ? [{ a: t.counter, d: d.amount }, { a: d.account, c: d.amount }] : [{ a: d.account, d: d.amount }, { a: t.counter, c: d.amount }];
    rposJournal_(d.outletId, 'DEBT_CANCEL', d.docNo, jl, 'Batal ' + d.docNo + ': ' + p.reason);
    d.status = 'VOID'; d.adjusted = rposNum_(d.adjusted) + bal; d.balance = 0; d.updatedAt = rposNow_();
  } else {
    var amt = Math.round(rposNum_(p.amount) || bal);
    if (amt <= 0 || amt > bal) throw new Error('Nominal penyesuaian 1 – ' + bal + '.');
    var jl2 = d.kind === 'AR' ? [{ a: '6050', d: amt }, { a: d.account, c: amt }] : [{ a: d.account, d: amt }, { a: '7010', c: amt }];
    rposJournal_(d.outletId, 'DEBT_ADJ', d.docNo, jl2, (d.kind === 'AR' ? 'Penghapusan piutang ' : 'Potongan hutang ') + d.docNo + ': ' + p.reason);
    d.adjusted = rposNum_(d.adjusted) + amt;
    rposDebtRefresh_(d);
    rposInsert_('DebtPays', { id: rposId_('ADJ'), payId: rposId_('ADJ'), debtId: d.id, docNo: d.docNo, kind: d.kind, partyId: d.partyId, partyName: d.partyName, ts: rposNow_(), date: rposToday_(), amount: amt, method: '-', ref: '', notes: rposStr_(p.reason, 200), user: user.fullName, outletId: d.outletId, shiftId: '', type: 'ADJUST' });
  }
  rposUpdate_('Debts', d);
  delete RPOS_MEMO.__arbal;
  rposAudit_('TRANSACTION', 'WARNING', p.act === 'cancel' ? 'DEBT_BATAL' : 'DEBT_PENYESUAIAN', user, d.outletId, d.docNo, p.reason, rposNum_(p.amount) || bal);
  return rposClean_(d);
}

/* ---------- Laporan & daftar ---------- */
function rposAgingBucket_(due, today) {
  if (!due) return 'b0';
  var days = Math.floor((new Date(today) - new Date(String(due).substring(0, 10))) / 86400000);
  if (days <= 0) return 'b0';
  if (days <= 30) return 'b30';
  if (days <= 60) return 'b60';
  if (days <= 90) return 'b90';
  return 'b90p';
}

/** Ringkasan per pihak + umur (aging). p = {kind:'AR'|'AP', outletId|'ALL', includePaid} */
function rposDebtList_(user, p) {
  rposLicenseCheckFeature_('debt');
  if (!rposCan_(user, 'debt.view') && !rposCan_(user, 'ar.collect')) rposRequire_(user, 'debt.view');
  var kind = p.kind === 'AP' ? 'AP' : 'AR';
  var allowed = rposOutletIds_(user);
  var today = rposToday_();
  var soon = rposDateOf_(new Date(Date.now() + 7 * 86400000).toISOString());
  var parties = {}, docs = [];
  var sum = { outstanding: 0, overdue: 0, dueSoon: 0, docs: 0, b0: 0, b30: 0, b60: 0, b90: 0, b90p: 0 };
  rposRows_('Debts').forEach(function (d) {
    if (d.kind !== kind) return;
    if (d.outletId && allowed.indexOf(String(d.outletId)) < 0) return;
    if (p.outletId && p.outletId !== 'ALL' && d.outletId !== p.outletId) return;
    var open = RPOS_DEBT_STATUS_OPEN[d.status];
    if (!open && !p.includePaid) return;
    var bal = rposDebtBalance_(d);
    var c = rposClean_(d); c.balance = bal;
    c.overdue = open && d.dueDate && String(d.dueDate) < today;
    c.bucket = open ? rposAgingBucket_(d.dueDate, today) : '';
    docs.push(c);
    var key = d.partyId || ('NAMA:' + d.partyName);
    var pt = parties[key] = parties[key] || { key: key, partyId: d.partyId, partyType: d.partyType, partyName: d.partyName, partyPhone: d.partyPhone, outstanding: 0, overdue: 0, docs: 0, oldestDue: '' };
    if (open) {
      pt.outstanding += bal; pt.docs++;
      if (c.overdue) { pt.overdue += bal; sum.overdue += bal; }
      else if (d.dueDate && String(d.dueDate) <= soon) sum.dueSoon += bal;
      if (d.dueDate && (!pt.oldestDue || d.dueDate < pt.oldestDue)) pt.oldestDue = d.dueDate;
      sum.outstanding += bal; sum.docs++; sum[c.bucket] += bal;
    }
  });
  if (kind === 'AR') {
    rposRows_('Customers').forEach(function (cu) { var pt = parties[cu.id]; if (pt) { pt.creditLimit = rposNum_(cu.creditLimit); pt.partyPhone = cu.phone || pt.partyPhone; } });
  }
  var list = Object.keys(parties).map(function (k) { return parties[k]; }).filter(function (x) { return x.outstanding > 0 || p.includePaid; })
    .sort(function (a, b) { return b.overdue - a.overdue || b.outstanding - a.outstanding; });
  docs.sort(function (a, b) { return String(a.dueDate || a.date).localeCompare(String(b.dueDate || b.date)); });
  return { kind: kind, today: today, summary: sum, parties: list, docs: docs.slice(0, 1000) };
}

/** Kartu hutang/piutang satu pihak: semua dokumen + riwayat pembayaran. */
function rposDebtParty_(user, p) {
  rposLicenseCheckFeature_('debt');
  if (!rposCan_(user, 'debt.view') && !rposCan_(user, 'ar.collect')) rposRequire_(user, 'debt.view');
  var kind = p.kind === 'AP' ? 'AP' : 'AR';
  var match = function (x) { return x.kind === kind && (p.partyId ? x.partyId === p.partyId : x.partyName === p.partyName); };
  var docs = rposRows_('Debts').filter(match).map(function (d) { var c = rposClean_(d); c.balance = rposDebtBalance_(d); return c; }).reverse();
  var pays = rposRows_('DebtPays').filter(match).map(rposClean_).reverse().slice(0, 300);
  var atts = rposAttachIndex_(pays.map(function (x) { return x.payId; }), true);
  pays.forEach(function (x) { x.atts = atts[x.payId] || []; });
  var info = null;
  if (p.partyId) info = rposClean_(rposFind_(kind === 'AR' ? 'Customers' : 'Suppliers', 'id', p.partyId) || {});
  return { kind: kind, party: info, partyName: docs[0] ? docs[0].partyName : (info && info.name) || p.partyName, docs: docs, pays: pays,
    outstanding: docs.filter(function (d) { return RPOS_DEBT_STATUS_OPEN[d.status]; }).reduce(function (a, d) { return a + d.balance; }, 0) };
}

function rposDebtPayments_(user, p) {
  rposLicenseCheckFeature_('debt');
  rposRequire_(user, 'debt.view');
  var from = p.from || rposDateOf_(new Date(Date.now() - 30 * 86400000).toISOString()), to = p.to || rposToday_();
  var allowed = rposOutletIds_(user);
  var rows = rposRows_('DebtPays').filter(function (r) {
    return String(r.date) >= from && String(r.date) <= to && (!p.kind || p.kind === 'ALL' || r.kind === p.kind) && (!r.outletId || allowed.indexOf(String(r.outletId)) >= 0);
  }).reverse().slice(0, 1000).map(rposClean_);
  var cnt = rposAttachIndex_(rows.map(function (x) { return x.payId; }), false);
  rows.forEach(function (x) { x.attCount = (cnt[x.payId] || []).length; });
  return rows;
}

/** Ringkas untuk laporan WA harian & beranda. */
function rposDebtDigest_() {
  var today = rposToday_(), soon = rposDateOf_(new Date(Date.now() + 7 * 86400000).toISOString());
  var r = { arOutstanding: 0, arOverdue: 0, apOutstanding: 0, apDueSoon: 0, apOverdue: 0 };
  rposRows_('Debts').forEach(function (d) {
    if (!RPOS_DEBT_STATUS_OPEN[d.status]) return;
    var b = rposDebtBalance_(d), over = d.dueDate && String(d.dueDate) < today;
    if (d.kind === 'AR') { r.arOutstanding += b; if (over) r.arOverdue += b; }
    else { r.apOutstanding += b; if (over) r.apOverdue += b; else if (d.dueDate && String(d.dueDate) <= soon) r.apDueSoon += b; }
  });
  return r;
}


/* ---------- Bukti pembayaran: foto langsung & dokumen ----------
 * File asli disimpan di Google Drive (folder "Retail POS - Bukti Pembayaran"), bukan di sel.
 * Sheet Attachments hanya menyimpan metadata + thumbnail JPEG ≤ 45.000 karakter (aman untuk batas 50.000/sel).
 * Idempoten per id lampiran → aman dikirim ulang dari antrean offline.
 */
var RPOS_ATTACH_MIME = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf' };
var RPOS_ATTACH_MAX = 4500000;      // panjang data URL (± 3,3 MB file asli)
var RPOS_ATTACH_PER_REF = 6;

function rposAttachFolder_() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('RPOS_ATTACH_FOLDER');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) { } }
  var f = DriveApp.createFolder('Retail POS - Bukti Pembayaran');
  props.setProperty('RPOS_ATTACH_FOLDER', f.getId());
  return f;
}

/** Dokumen induk lampiran + izin.
 *  DEBTPAY (payId)  : AR perlu ar.collect, AP perlu debt.manage — fitur Hutang & Piutang
 *  SHOPPAY (orderNo): bukti bayar pesanan online — fitur Toko Online
 *  TICKET  (ticketNo): foto komplain/retur — fitur Toko Online */
function rposAttachRef_(user, refType, refId, write) {
  if (refType === 'SHOPPAY' || refType === 'TICKET') {
    rposLicenseCheckFeature_('shop');
    var o = refType === 'SHOPPAY' ? rposFind_('ShopOrders', 'orderNo', String(refId)) : null;
    if (refType === 'TICKET') { var t = rposFind_('ShopTickets', 'ticketNo', String(refId)); if (t) o = rposFind_('ShopOrders', 'orderNo', t.orderNo); }
    if (!o) throw new Error('Dokumen ' + refId + ' tidak ditemukan.');
    if (user) {
      rposRequire_(user, write ? 'shop.manage' : 'shop.view');
      if (o.outletId) rposRequireOutlet_(user, o.outletId);
    }
    return { docNo: String(refId), kind: 'SHOP', partyName: o.customerName, outletId: o.outletId, order: o };
  }
  if (refType !== 'DEBTPAY') throw new Error('Jenis lampiran tidak dikenal.');
  rposLicenseCheckFeature_('debt');
  var pays = rposRows_('DebtPays').filter(function (x) { return String(x.payId) === String(refId); });
  if (!pays.length) throw new Error('Pembayaran ' + refId + ' belum tercatat di server.');
  var pay = pays[0];
  if (write) rposRequire_(user, pay.kind === 'AR' ? 'ar.collect' : 'debt.manage');
  else if (!rposCan_(user, 'debt.view') && !rposCan_(user, 'ar.collect')) rposRequire_(user, 'debt.view');
  if (pay.outletId) rposRequireOutlet_(user, pay.outletId);
  return pay;
}

function rposAttachSave_(user, d) {
  if (!d || !d.id) throw new Error('ID lampiran wajib.');
  var ex = rposFind_('Attachments', 'id', d.id);
  if (ex) return { duplicate: true, id: ex.id, fileId: ex.fileId };
  var refType = d.refType || 'DEBTPAY';
  var pay = rposAttachRef_(user, refType, d.refId, true);
  return rposAttachStore_(refType, pay, d, d.userName || user.fullName, user);
}

/** Inti penyimpanan lampiran (dipakai staf & pelanggan toko online). */
function rposAttachStore_(refType, pay, d, byName, user) {
  var live = rposRows_('Attachments').filter(function (a) { return a.refId === String(d.refId) && !rposBool_(a.deleted); }).length;
  if (live >= RPOS_ATTACH_PER_REF) throw new Error('Maksimal ' + RPOS_ATTACH_PER_REF + ' lampiran per dokumen.');
  var data = String(d.data || '');
  var m = /^data:([a-z]+\/[a-z0-9.+-]+);base64,([A-Za-z0-9+\/=]+)$/.exec(data);
  if (!m || !RPOS_ATTACH_MIME[m[1]]) throw new Error('Format lampiran tidak didukung (JPG, PNG, WebP, PDF).');
  if (data.length > RPOS_ATTACH_MAX) throw new Error('Lampiran terlalu besar (maksimal ± 3 MB).');
  var bytes = Utilities.base64Decode(m[2]);
  if (m[1] === 'application/pdf') {
    var head = String.fromCharCode.apply(null, bytes.slice(0, 5).map(function (b) { return b < 0 ? b + 256 : b; }));
    if (head !== '%PDF-') throw new Error('Isi file bukan PDF yang valid.');
  }
  var thumb = String(d.thumb || '');
  if (thumb && (!/^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(thumb) || thumb.length > RPOS_THUMB_MAX)) thumb = '';
  var ext = RPOS_ATTACH_MIME[m[1]];
  var base = rposStr_(d.name, 80).replace(/[\\\/:*?"<>|]+/g, '_').replace(/\.[a-z0-9]{2,4}$/i, '') || 'bukti';
  var fname = pay.docNo + ' - ' + base + '.' + ext;
  var file = rposAttachFolder_().createFile(Utilities.newBlob(bytes, m[1], fname));
  var row = {
    id: rposStr_(d.id, 40), refType: refType, refId: String(d.refId), docNo: pay.docNo, kind: pay.kind, partyName: pay.partyName,
    source: d.source === 'camera' ? 'camera' : 'file', name: base + '.' + ext, mime: m[1], size: bytes.length, fileId: file.getId(),
    thumb: thumb, user: byName, ts: d.ts || rposNow_(), deleted: false
  };
  rposInsert_('Attachments', row);
  rposAudit_('TRANSACTION', 'INFO', refType === 'DEBTPAY' ? 'BUKTI_BAYAR_DIUNGGAH' : (refType === 'SHOPPAY' ? 'BUKTI_BAYAR_ONLINE' : 'FOTO_KOMPLAIN'), user || null, pay.outletId, pay.docNo,
    (row.source === 'camera' ? 'Foto langsung ' : 'Dokumen ') + row.name + ' (' + Math.round(row.size / 1024) + ' KB)' + (user ? '' : ' oleh pelanggan ' + byName), 0);
  return { id: row.id, fileId: row.fileId, docNo: pay.docNo };
}

/** payId → daftar lampiran aktif (withThumb=false: tanpa thumbnail, untuk hitungan). */
function rposAttachIndex_(payIds, withThumb) {
  var want = {}; payIds.forEach(function (id) { want[String(id)] = 1; });
  var out = {};
  rposRows_('Attachments').forEach(function (a) {
    if (!want[a.refId] || rposBool_(a.deleted)) return;
    (out[a.refId] = out[a.refId] || []).push({ id: a.id, name: a.name, mime: a.mime, size: rposNum_(a.size), source: a.source, user: a.user, ts: a.ts, thumb: withThumb ? a.thumb : '' });
  });
  return out;
}

function rposAttachList_(user, p) {
  var pay = rposAttachRef_(user, p.refType || 'DEBTPAY', p.refId, false);
  return { refId: String(p.refId), docNo: pay.docNo, kind: pay.kind, partyName: pay.partyName, items: rposAttachIndex_([p.refId], true)[String(p.refId)] || [] };
}

/** File asli dari Drive sebagai data URL (tidak perlu membagikan file secara publik). */
function rposAttachGet_(user, p) {
  var a = rposFind_('Attachments', 'id', p.id);
  if (!a || rposBool_(a.deleted)) throw new Error('Lampiran tidak ditemukan.');
  rposAttachRef_(user, a.refType, a.refId, false);
  var blob = DriveApp.getFileById(a.fileId).getBlob();
  return { id: a.id, name: a.name, mime: a.mime, data: 'data:' + a.mime + ';base64,' + Utilities.base64Encode(blob.getBytes()) };
}

/** Hapus lunak: baris tetap ada untuk jejak audit, file Drive dipindah ke sampah. */
function rposAttachDelete_(user, p) {
  var a = rposFind_('Attachments', 'id', p.id);
  if (!a || rposBool_(a.deleted)) throw new Error('Lampiran tidak ditemukan.');
  rposRequire_(user, a.refType === 'DEBTPAY' ? 'debt.manage' : 'shop.manage');
  var pay = rposAttachRef_(user, a.refType, a.refId, true);
  try { DriveApp.getFileById(a.fileId).setTrashed(true); } catch (e) { }
  a.deleted = true; a.thumb = '';
  rposUpdate_('Attachments', a);
  rposAudit_('TRANSACTION', 'WARNING', 'BUKTI_BAYAR_DIHAPUS', user, pay.outletId, a.docNo, a.name + (p.reason ? ' — ' + rposStr_(p.reason, 120) : ''), 0);
  return { id: a.id, deleted: true };
}

/* ===== Finance.gs ===== */
/**
 * Finance.gs — laporan harian, rentang tanggal, konsolidasi multi-outlet, jurnal & neraca saldo
 */

function rposSalesInRange_(user, outletId, from, to) {
  var allowed = rposOutletIds_(user);
  var ids = outletId === 'ALL' ? allowed : [outletId];
  if (outletId !== 'ALL') rposRequireOutlet_(user, outletId);
  var sales = rposRecentRows_('Sales', function (r) {
    return ids.indexOf(String(r.outletId)) >= 0 && String(r.date) >= from && String(r.date) <= to;
  }, rposStopBefore_(from));
  var items = rposRecentRows_('SaleItems', function (r) {
    return ids.indexOf(String(r.outletId)) >= 0 && String(r.date) >= from && String(r.date) <= to;
  }, rposStopBefore_(from));
  return { sales: sales, items: items, ids: ids };
}

function rposAggregate_(sales, items, canMargin) {
  var tz = rposTz_();
  var r = {
    trx: 0, omzet: 0, gross: 0, discount: 0, tax: 0, netSales: 0, refunds: 0, cogs: 0, grossProfit: 0, margin: 0,
    avgBasket: 0, itemsSold: 0, voidCount: 0, voidValue: 0, flagged: 0, offlineCount: 0, rounding: 0,
    payments: {}, hourly: {}, cashiers: {}, products: {}
  };
  var valid = {};
  sales.forEach(function (s) {
    if (s.status === 'VOIDED') { r.voidCount++; r.voidValue += rposNum_(s.grandTotal); return; }
    valid[s.id] = s;
    var refund = rposNum_(s.refundTotal);
    var g = rposNum_(s.grandTotal);
    var taxPart = g > 0 ? rposNum_(s.taxTotal) * (g - refund) / g : 0;
    r.trx++;
    r.omzet += g - refund;
    r.refunds += refund;
    r.gross += rposNum_(s.grossSubtotal);
    r.discount += rposNum_(s.discountTotal);
    r.tax += taxPart;
    r.rounding += rposNum_(s.rounding);
    if (s.flags) r.flagged++;
    if (rposBool_(s.offline)) r.offlineCount++;
    rposJson_(s.payments, []).forEach(function (p) {
      var amt = rposNum_(p.amount) - (p.method === 'CASH' ? rposNum_(s.change) : 0);
      var k = p.method;
      r.payments[k] = r.payments[k] || { method: k, label: RPOS_PAY_LABEL[k] || k, count: 0, amount: 0 };
      r.payments[k].count++;
      r.payments[k].amount += amt;
    });
    var h = Utilities.formatDate(new Date(s.createdAt), tz, 'HH');
    r.hourly[h] = r.hourly[h] || { hour: h, count: 0, amount: 0 };
    r.hourly[h].count++;
    r.hourly[h].amount += g - refund;
    var c = s.cashierName || '-';
    r.cashiers[c] = r.cashiers[c] || { name: c, count: 0, amount: 0 };
    r.cashiers[c].count++;
    r.cashiers[c].amount += g - refund;
  });
  items.forEach(function (i) {
    var s = valid[i.saleId];
    if (!s) return;
    var q = rposNum_(i.qty) - rposNum_(i.returnedQty);
    if (q <= 0) return;
    var lineQty = rposNum_(i.qty) || 1;
    var rev = rposNum_(i.subtotal) * q / lineQty;
    var g = rposNum_(s.grandTotal);
    var taxShare = g > 0 ? rev * rposNum_(s.taxTotal) / g : 0;
    var cost = q * rposNum_(i.unitCost);
    r.cogs += cost;
    r.itemsSold += q;
    var p = r.products[i.productId] = r.products[i.productId] || { productId: i.productId, sku: i.sku, name: i.name, qty: 0, revenue: 0, cogs: 0, profit: 0 };
    p.qty += q;
    p.revenue += rev - taxShare;
    p.cogs += cost;
  });
  r.netSales = Math.round(r.omzet - r.tax);
  r.tax = Math.round(r.tax);
  r.grossProfit = Math.round(r.netSales - r.cogs);
  r.margin = r.netSales > 0 ? Math.round(r.grossProfit / r.netSales * 1000) / 10 : 0;
  r.avgBasket = r.trx ? Math.round(r.omzet / r.trx) : 0;
  var omz = r.omzet || 1;
  r.payments = Object.keys(r.payments).map(function (k) { var x = r.payments[k]; x.pct = Math.round(x.amount / omz * 1000) / 10; return x; }).sort(function (a, b) { return b.amount - a.amount; });
  r.hourly = Object.keys(r.hourly).sort().map(function (k) { return r.hourly[k]; });
  r.cashiers = Object.keys(r.cashiers).map(function (k) { return r.cashiers[k]; }).sort(function (a, b) { return b.amount - a.amount; });
  r.products = Object.keys(r.products).map(function (k) {
    var p = r.products[k];
    p.revenue = Math.round(p.revenue); p.cogs = Math.round(p.cogs); p.profit = p.revenue - p.cogs;
    p.margin = p.revenue > 0 ? Math.round(p.profit / p.revenue * 1000) / 10 : 0;
    if (!canMargin) { delete p.cogs; delete p.profit; delete p.margin; }
    return p;
  }).sort(function (a, b) { return b.revenue - a.revenue; }).slice(0, 25);
  if (!canMargin) { delete r.cogs; delete r.grossProfit; delete r.margin; }
  return r;
}

function rposDailySummary_(user, p) {
  rposRequire_(user, 'report.sales');
  var outletId = p.outletId || 'ALL';
  if (outletId === 'ALL') rposRequire_(user, 'report.cross');
  var date = p.date || rposToday_();
  var d = rposSalesInRange_(user, outletId, date, date);
  var agg = rposAggregate_(d.sales, d.items, rposCan_(user, 'report.margin'));
  agg.date = date;
  agg.outletId = outletId;
  agg.recent = d.sales.slice(-30).reverse().map(function (s) {
    return { id: s.id, receiptNo: s.receiptNo, createdAt: s.createdAt, cashierName: s.cashierName, grandTotal: rposNum_(s.grandTotal), payMethods: s.payMethods, status: s.status, flags: s.flags };
  });
  return agg;
}

function rposRangeSummary_(user, p) {
  rposRequire_(user, 'report.sales');
  var outletId = p.outletId || 'ALL';
  if (outletId === 'ALL') rposRequire_(user, 'report.cross');
  var to = p.to || rposToday_();
  var from = p.from || rposDateOf_(new Date(new Date(to + 'T12:00:00Z').getTime() - 29 * 86400000).toISOString());
  if ((new Date(to) - new Date(from)) / 86400000 > 370) throw new Error('Rentang maksimal 1 tahun.');
  var d = rposSalesInRange_(user, outletId, from, to);
  var canMargin = rposCan_(user, 'report.margin');
  var agg = rposAggregate_(d.sales, d.items, canMargin);
  var byDay = {};
  for (var t = new Date(from + 'T12:00:00Z'); rposDateOf_(t.toISOString()) <= to; t = new Date(t.getTime() + 86400000)) {
    var k = Utilities.formatDate(t, 'UTC', 'yyyy-MM-dd');
    byDay[k] = { date: k, trx: 0, omzet: 0, profit: 0 };
  }
  var itemsBySale = {};
  d.items.forEach(function (i) { (itemsBySale[i.saleId] = itemsBySale[i.saleId] || []).push(i); });
  d.sales.forEach(function (s) {
    if (s.status === 'VOIDED' || !byDay[s.date]) return;
    var g = rposNum_(s.grandTotal) - rposNum_(s.refundTotal);
    byDay[s.date].trx++;
    byDay[s.date].omzet += g;
    if (canMargin) {
      var cost = (itemsBySale[s.id] || []).reduce(function (a, i) { return a + (rposNum_(i.qty) - rposNum_(i.returnedQty)) * rposNum_(i.unitCost); }, 0);
      var gt = rposNum_(s.grandTotal);
      var tax = gt > 0 ? rposNum_(s.taxTotal) * g / gt : 0;
      byDay[s.date].profit += Math.round(g - tax - cost);
    }
  });
  agg.series = Object.keys(byDay).sort().map(function (k) { return byDay[k]; });
  agg.from = from; agg.to = to; agg.outletId = outletId;
  if (outletId === 'ALL') {
    var outlets = {};
    rposRows_('Outlets').forEach(function (o) { outlets[o.id] = { outletId: o.id, code: o.code, name: o.name, trx: 0, omzet: 0, stockValue: 0 }; });
    d.sales.forEach(function (s) { if (s.status !== 'VOIDED' && outlets[s.outletId]) { outlets[s.outletId].trx++; outlets[s.outletId].omzet += rposNum_(s.grandTotal) - rposNum_(s.refundTotal); } });
    if (canMargin) {
      var pm = rposProductMap_();
      rposRows_('Stock').forEach(function (st) { if (outlets[st.outletId] && pm[st.productId]) outlets[st.outletId].stockValue += Math.max(0, rposNum_(st.qty)) * rposNum_(pm[st.productId].cost); });
    }
    agg.outlets = Object.keys(outlets).filter(function (k) { return d.ids.indexOf(k) >= 0; }).map(function (k) { return outlets[k]; });
  }
  return agg;
}

function rposJournalList_(user, p) {
  rposRequire_(user, 'finance.view');
  rposLicenseCheckFeature_('journal');
  var from = p.from || rposToday_(), to = p.to || from;
  var allowed = rposOutletIds_(user);
  var rows = rposRecentRows_('Journals', function (r) {
    return String(r.date) >= from && String(r.date) <= to && (p.outletId === 'ALL' || !p.outletId ? allowed.indexOf(String(r.outletId)) >= 0 : String(r.outletId) === String(p.outletId));
  }, function (r) { return rposDateOf_(r.ts) < rposDateOf_(new Date(new Date(from + 'T00:00:00Z').getTime() - 40 * 86400000).toISOString()); });
  var tb = {};
  rows.forEach(function (r) {
    var a = String(r.account);
    tb[a] = tb[a] || { account: a, name: RPOS_ACCOUNTS[a] || r.accountName, debit: 0, credit: 0 };
    tb[a].debit += rposNum_(r.debit);
    tb[a].credit += rposNum_(r.credit);
  });
  var trial = Object.keys(tb).sort().map(function (k) { var x = tb[k]; x.balance = x.debit - x.credit; return x; });
  var td = trial.reduce(function (a, x) { return a + x.debit; }, 0), tc = trial.reduce(function (a, x) { return a + x.credit; }, 0);
  return { rows: rows.reverse().slice(0, 1500).map(rposClean_), trial: trial, totalDebit: td, totalCredit: tc, balanced: td === tc, truncated: rows.length > 1500 };
}

/* ===== Audit.gs ===== */
/**
 * Audit.gs — jejak audit berantai SHA-256 (tidak dapat dimanipulasi tanpa terdeteksi)
 */

var RPOS_AUDIT_BUF = [];

/** Catat audit (ditampung di buffer, ditulis sekaligus di akhir permintaan). */
function rposAudit_(category, severity, action, user, outletId, target, description, amount, meta) {
  RPOS_AUDIT_BUF.push({
    id: rposId_('AUD'),
    ts: rposNow_(),
    category: category,
    severity: severity,
    action: action,
    actor: user ? (user.fullName || user.username || user.id) : 'SISTEM',
    role: user ? (user.role || '') : '',
    outletId: outletId || '',
    target: rposStr_(target, 120),
    description: rposStr_(description, 1000),
    amount: rposNum_(amount),
    meta: meta ? JSON.stringify(meta).substring(0, 4000) : ''
  });
}

function rposAuditHashOf_(prev, e) {
  return rposSha256_([prev, e.id, e.ts, e.category, e.severity, e.action, e.actor, e.role, e.outletId, e.target, e.description, rposNum_(e.amount), e.meta].join('|'));
}

function rposFlushAudit_() {
  if (!RPOS_AUDIT_BUF.length) return;
  var buf = RPOS_AUDIT_BUF;
  RPOS_AUDIT_BUF = [];
  try {
    var sh = rposSheet_('AuditLog');
    var hdr = rposHeader_('AuditLog');
    var last = sh.getLastRow();
    var prev = 'GENESIS';
    if (last > 1) prev = String(sh.getRange(last, hdr.indexOf('hash') + 1).getValue() || 'GENESIS');
    buf.forEach(function (e) {
      e.prevHash = prev;
      e.hash = rposAuditHashOf_(prev, e);
      prev = e.hash;
    });
    rposInsert_('AuditLog', buf);
  } catch (err) {
    console.error('Gagal menulis audit: ' + err);
  }
}

function rposAuditList_(user, p) {
  rposRequire_(user, 'audit.view');
  var from = p.from || rposDateOf_(new Date(Date.now() - 7 * 86400000).toISOString());
  var to = p.to || rposToday_();
  var allowed = rposOutletIds_(user);
  var cross = rposCan_(user, 'report.cross');
  var q = rposStr_(p.q).toLowerCase();
  var rows = rposRecentRows_('AuditLog', function (r) {
    var d = rposDateOf_(r.ts);
    if (d > to) return false;
    if (p.category && p.category !== 'ALL' && r.category !== p.category) return false;
    if (p.severity && p.severity !== 'ALL' && r.severity !== p.severity) return false;
    if (!cross && r.outletId && allowed.indexOf(String(r.outletId)) < 0) return false;
    if (rposNum_(p.minAmount) && rposNum_(r.amount) < rposNum_(p.minAmount)) return false;
    if (q && (r.actor + ' ' + r.action + ' ' + r.target + ' ' + r.description).toLowerCase().indexOf(q) < 0) return false;
    return true;
  }, function (r) { return rposDateOf_(r.ts) < from; });
  rows.reverse();
  var stats = { total: rows.length, CRITICAL: 0, HIGH_VALUE: 0, WARNING: 0, INFO: 0 };
  rows.forEach(function (r) { stats[r.severity] = (stats[r.severity] || 0) + 1; });
  return { rows: rows.slice(0, 500).map(rposClean_), stats: stats, truncated: rows.length > 500 };
}

/** Verifikasi seluruh rantai hash audit dari GENESIS hingga baris terakhir. */
function rposAuditVerify_(user) {
  if (user) rposRequire_(user, 'audit.view');
  var rows = rposRows_('AuditLog');
  var anchor = PropertiesService.getScriptProperties().getProperty('RPOS_AUDIT_ANCHOR');
  var prev = anchor || 'GENESIS';
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    if (String(r.prevHash) !== prev) {
      return { ok: false, checked: i, brokenAt: r._r, id: r.id, reason: 'prevHash tidak cocok — kemungkinan ada baris yang dihapus/disisipkan' };
    }
    var h = rposAuditHashOf_(prev, r);
    if (h !== String(r.hash)) {
      return { ok: false, checked: i, brokenAt: r._r, id: r.id, reason: 'Isi baris telah diubah setelah dicatat' };
    }
    prev = h;
  }
  return { ok: true, checked: rows.length, head: prev, anchor: anchor || 'GENESIS' };
}

function rposAuditManual_(user, p) {
  rposRequire_(user, 'audit.view');
  rposAudit_(p.category || 'SYSTEM', p.severity || 'INFO', 'CATATAN_MANUAL', user, p.outletId, p.target, p.description, p.amount);
  return { ok: true };
}

/* ===== License.gs ===== */
/**
 * License.gs — paket lisensi (Lite / Pro / Enterprise), masa uji coba, verifikasi kunci lisensi
 *
 * Format kunci: RPOS1.<payload base64url>.<tanda tangan HMAC-SHA256>
 * payload = {id, t: 'PRO'|'ENTERPRISE', o: maksOutlet, e: 'yyyy-MM-dd', n: 'Nama Pemegang Lisensi'}
 *
 * CATATAN JUJUR: kode Apps Script dapat dibaca pembeli, sehingga pemeriksaan lisensi di sisi klien
 * hanyalah penghalang + bukti hukum (EULA). Perlindungan terkuat: model hosting terkelola oleh penyedia
 * atau verifikasi daring ke LicenseServer milik penyedia (lihat folder /penyedia).
 */

var RPOS_VERSION = '1.5.1';
var RPOS_BUILD = '2026-10-14';
var RPOS_LICENSE_SALT = 'RPOS-GAS-2026::ganti-dengan-rahasia-penyedia::7f3a91c2';   // penyedia WAJIB mengganti sebelum menjual

var RPOS_TIERS = {
  LITE:       { label: 'Lite (Gratis)', outlets: 1, users: 3, products: 300, features: [] },
  PRO:        { label: 'Pro', outlets: 3, users: 15, products: 5000, features: ['promo', 'member', 'opname', 'po', 'transfer', 'export', 'wa', 'debt', 'shop'] },
  ENTERPRISE: { label: 'Enterprise', outlets: 999, users: 999, products: 100000, features: ['promo', 'member', 'opname', 'po', 'transfer', 'export', 'wa', 'debt', 'journal', 'audit_chain', 'consolidated', 'backup', 'white_label', 'shop', 'marketplace'] }
};
var RPOS_FEATURE_LABEL = {
  shop: 'Toko Online', marketplace: 'Integrasi Marketplace',
  promo: 'Mesin Promo', member: 'Member & Poin', opname: 'Stok Opname', po: 'Purchase Order', transfer: 'Transfer Antarcabang',
  export: 'Ekspor CSV', debt: 'Hutang & Piutang', wa: 'Laporan WhatsApp', journal: 'Jurnal & Neraca Saldo', audit_chain: 'Verifikasi Rantai Audit',
  consolidated: 'Laporan Konsolidasi', backup: 'Backup Otomatis', white_label: 'Tanpa label "Powered by"'
};
var RPOS_TRIAL_DAYS = 14;

function rposLicenseSig_(payloadB64) {
  return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(payloadB64, RPOS_LICENSE_SALT)).replace(/=+$/, '').substring(0, 32);
}

function rposParseLicense_(key) {
  key = String(key || '').trim();
  var m = /^RPOS1\.([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]{32})$/.exec(key);
  if (!m) return null;
  if (rposLicenseSig_(m[1]) !== m[2]) return null;
  try { return JSON.parse(rposB64uDecode_(m[1])); } catch (e) { return null; }
}

/** Status lisensi efektif (dicache per eksekusi). */
function rposLicense_() {
  if (RPOS_MEMO.__lic) return RPOS_MEMO.__lic;
  var S = rposSettings_();
  var today = rposToday_();
  var lic = { tier: 'LITE', source: 'free', expires: '', holder: '', trialDaysLeft: 0 };
  var parsed = rposParseLicense_(S.licenseKey);
  if (parsed && RPOS_TIERS[parsed.t] && (!parsed.e || parsed.e >= today)) {
    var revoked = PropertiesService.getScriptProperties().getProperty('RPOS_LIC_REVOKED') === parsed.id;
    if (!revoked) lic = { tier: parsed.t, source: 'key', expires: parsed.e || '', holder: parsed.n || '', id: parsed.id, maxOutlets: rposNum_(parsed.o) };
  } else if (parsed && parsed.e && parsed.e < today) {
    lic.expiredKey = parsed.e;
  }
  if (lic.tier === 'LITE') {
    var inst = String(S.installDate || today);
    var days = Math.floor((new Date(today) - new Date(inst)) / 86400000);
    if (days < RPOS_TRIAL_DAYS) { lic.tier = 'ENTERPRISE'; lic.source = 'trial'; lic.trialDaysLeft = RPOS_TRIAL_DAYS - days; }
  }
  var t = RPOS_TIERS[lic.tier];
  lic.label = t.label + (lic.source === 'trial' ? ' — Uji Coba' : '');
  lic.limits = { outlets: lic.maxOutlets || t.outlets, users: t.users, products: t.products };
  lic.features = t.features;
  lic.version = RPOS_VERSION;
  RPOS_MEMO.__lic = lic;
  return lic;
}

function rposLicenseHas_(feature) { return rposLicense_().features.indexOf(feature) >= 0; }

function rposLicenseCheckFeature_(feature) {
  if (!rposLicenseHas_(feature)) {
    throw new Error('Fitur "' + (RPOS_FEATURE_LABEL[feature] || feature) + '" tidak tersedia pada paket ' + rposLicense_().label + '. Silakan upgrade lisensi di Pengaturan › Lisensi.');
  }
}

function rposLicenseCheckLimit_(what, wanted) {
  var lim = rposLicense_().limits[what];
  if (wanted > lim) {
    var label = { outlets: 'outlet', users: 'pengguna aktif', products: 'produk' }[what];
    throw new Error('Batas paket ' + rposLicense_().label + ': maksimal ' + lim + ' ' + label + '. Upgrade lisensi untuk menambah.');
  }
}

function rposLicenseActivate_(user, p) {
  rposRequire_(user, 'license.manage');
  var key = String(p.key || '').trim();
  var parsed = rposParseLicense_(key);
  if (!parsed) throw new Error('Kunci lisensi tidak valid. Periksa kembali (salin-tempel utuh).');
  if (parsed.e && parsed.e < rposToday_()) throw new Error('Kunci lisensi sudah kedaluwarsa pada ' + parsed.e + '.');
  var S = rposSettings_();
  if (S.licenseServerUrl) {
    try {
      var res = UrlFetchApp.fetch(S.licenseServerUrl + '?action=verify&key=' + encodeURIComponent(key) + '&site=' + encodeURIComponent(rposSS_().getId().substring(0, 8)), { muteHttpExceptions: true });
      var j = JSON.parse(res.getContentText());
      if (j && j.valid === false) throw new Error('Lisensi ditolak server penyedia: ' + (j.reason || 'dicabut'));
    } catch (e) {
      if (/ditolak/.test(e.message)) throw e;   // gagal jaringan tidak memblokir aktivasi
    }
  }
  rposSetSetting_('licenseKey', key);
  delete RPOS_MEMO.__lic;
  rposAudit_('SYSTEM', 'INFO', 'LISENSI_AKTIF', user, '', parsed.id, 'Paket ' + parsed.t + ' a.n. ' + parsed.n + ' s/d ' + (parsed.e || 'selamanya'), 0);
  return rposLicense_();
}

/** Pemeriksaan pencabutan lisensi mingguan (dipanggil pemicu harian). */
function rposLicenseOnlineCheck_() {
  var S = rposSettings_();
  var parsed = rposParseLicense_(S.licenseKey);
  if (!parsed || !S.licenseServerUrl) return;
  try {
    var res = UrlFetchApp.fetch(S.licenseServerUrl + '?action=verify&key=' + encodeURIComponent(S.licenseKey), { muteHttpExceptions: true });
    var j = JSON.parse(res.getContentText());
    var props = PropertiesService.getScriptProperties();
    if (j && j.valid === false) props.setProperty('RPOS_LIC_REVOKED', parsed.id); else props.deleteProperty('RPOS_LIC_REVOKED');
  } catch (e) { /* abaikan gangguan jaringan */ }
}

/* ===== Shop.gs ===== */
/**
 * Shop.gs — Toko Online (opsional, aktif/nonaktif di Pengaturan › Toko Online).
 * Etalase publik + pesanan web & marketplace, ongkir (ambil di toko / kurir toko / ekspedisi),
 * pembayaran (transfer + kode unik, QRIS, COD, payment gateway Midtrans), voucher, afiliasi,
 * chat penjual-pembeli, komplain & retur, ulasan, pajak.
 *
 * Prinsip keamanan: semua harga, stok, ongkir, diskon & total DIHITUNG ULANG DI SERVER.
 * Pelanggan hanya dapat melihat pesanannya sendiri dengan nomor pesanan + kunci akses acak.
 * Penjualan masuk pembukuan saat pesanan dikemas (stok keluar, jurnal, HPP) memakai alur penjualan kasir.
 */
var RPOS_SHOP_STATUS = { NEW: 'Menunggu pembayaran', PAID: 'Dibayar', PROCESSING: 'Dikemas', SHIPPED: 'Dikirim', DONE: 'Selesai', CANCELLED: 'Dibatalkan', RETURNED: 'Diretur' };
var RPOS_SHOP_PAYLABEL = { TRANSFER: 'Transfer bank', QRIS: 'QRIS', COD: 'Bayar di tempat (COD)', PG: 'Pembayaran online', PICKUP_CASH: 'Bayar di toko saat ambil', MARKETPLACE: 'Saldo marketplace' };
var RPOS_SHOP_CHANNELS = { WEB: 'Toko Online', SHOPEE: 'Shopee', TOKOPEDIA: 'Tokopedia', TIKTOK: 'TikTok Shop', LAZADA: 'Lazada', BLIBLI: 'Blibli', OTHER: 'Lainnya' };
var RPOS_SHOP_MAX_ITEMS = 60;

/* ===================== Utilitas ===================== */
function rposShopOn_() {
  rposLicenseCheckFeature_('shop');
  if (!rposBool_(rposSettings_().shopEnabled)) throw new Error('Toko online sedang nonaktif.');
}
function rposShopOutlet_(S) {
  S = S || rposSettings_();
  var o = S.shopOutletId ? rposFind_('Outlets', 'id', S.shopOutletId) : null;
  if (!o) o = rposRows_('Outlets').filter(function (x) { return rposBool_(x.active); })[0];
  if (!o) throw new Error('Belum ada outlet aktif untuk melayani toko online.');
  return o;
}
function rposShopPrice_(p) { var op = Math.round(rposNum_(p.onlinePrice)); return op > 0 ? op : Math.round(rposNum_(p.price)); }
function rposShopPhone_(v) {
  var s = String(v || '').replace(/[^0-9+]/g, '');
  if (s.indexOf('+62') === 0) s = '0' + s.slice(3); else if (s.indexOf('62') === 0) s = '0' + s.slice(2);
  if (!/^08\d{7,12}$/.test(s)) throw new Error('Nomor WhatsApp tidak valid (contoh 081234567890).');
  return s;
}
function rposShopKey_() { return Utilities.getUuid().replace(/-/g, '').slice(0, 20); }
function rposShopRate_(key, max, seconds) {
  var c = CacheService.getScriptCache(), k = 'rl:' + key, n = Number(c.get(k) || 0);
  if (n >= max) throw new Error('Terlalu banyak permintaan. Coba lagi beberapa menit lagi.');
  c.put(k, String(n + 1), seconds);
}
function rposShopHist_(o, status, by, note) {
  var h = rposJson_(o.history, []);
  h.push({ ts: rposNow_(), status: status, by: by || 'Sistem', note: rposStr_(note, 200) });
  o.history = h.slice(-40);
}
function rposShopItems_(o) { return rposJson_(o.items, []); }
function rposHaversine_(a, b, c, d) {
  var R = 6371, toR = Math.PI / 180, dLat = (c - a) * toR, dLng = (d - b) * toR;
  var x = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(a * toR) * Math.cos(c * toR) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * R * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
}
/** Stok tersedia untuk toko online = stok outlet − pesanan yang belum dikemas. */
function rposShopReserved_(outletId, exceptOrderId) {
  var r = {};
  rposRows_('ShopOrders').forEach(function (o) {
    if (o.outletId !== outletId || o.saleId || o.id === exceptOrderId || ['NEW', 'PAID'].indexOf(o.status) < 0) return;
    rposShopItems_(o).forEach(function (i) { if (i.productId) r[i.productId] = (r[i.productId] || 0) + rposNum_(i.qty); });
  });
  return r;
}
function rposShopAvail_(outletId, productId, reserved) {
  return Math.max(0, rposStockQty_(outletId, productId) - (reserved[productId] || 0));
}

/* ===================== Harga, ongkir, voucher, pajak (sumber kebenaran) ===================== */
function rposShopVoucher_(code, phone, subtotal, S) {
  if (!code) return null;
  code = String(code).trim().toUpperCase();
  var v = rposRows_('ShopVouchers').filter(function (x) { return String(x.code).toUpperCase() === code; })[0];
  var today = rposToday_();
  if (!v || !rposBool_(v.active)) throw new Error('Kode voucher "' + code + '" tidak berlaku.');
  if (v.start && String(v.start) > today) throw new Error('Voucher ' + code + ' belum dimulai.');
  if (v.end && String(v.end) < today) throw new Error('Voucher ' + code + ' sudah berakhir.');
  if (rposNum_(v.quota) > 0 && rposNum_(v.used) >= rposNum_(v.quota)) throw new Error('Kuota voucher ' + code + ' sudah habis.');
  if (subtotal < rposNum_(v.minOrder)) throw new Error('Voucher ' + code + ' berlaku untuk belanja minimal Rp' + rposNum_(v.minOrder).toLocaleString('id-ID') + '.');
  if (phone && rposNum_(v.perPhone) > 0) {
    var usedBy = rposRows_('ShopOrders').filter(function (o) { return String(o.voucherCode).toUpperCase() === code && o.phone === phone && o.status !== 'CANCELLED'; }).length;
    if (usedBy >= rposNum_(v.perPhone)) throw new Error('Voucher ' + code + ' sudah Anda gunakan.');
  }
  return v;
}

/**
 * Hitung pesanan. p = { items:[{productId,qty}], ship:{method,optionId,lat,lng,city,postal}, payMethod, voucher, phone }
 * Mengembalikan rincian + pilihan ongkir + pilihan pembayaran yang valid.
 */
function rposShopQuote_(p, exceptOrderId) {
  var S = rposSettings_(), outlet = rposShopOutlet_(S), pm = rposProductMap_();
  var reserved = rposShopReserved_(outlet.id, exceptOrderId);
  var lines = [], problems = [], weight = 0, subtotal = 0, taxableAmt = 0;
  (p.items || []).slice(0, RPOS_SHOP_MAX_ITEMS).forEach(function (it) {
    var pr = pm[it.productId], qty = Math.floor(rposNum_(it.qty));
    if (!pr || !rposBool_(pr.active) || !rposBool_(pr.online) || qty <= 0) { problems.push({ productId: it.productId, msg: 'Produk tidak tersedia' }); return; }
    var avail = rposShopAvail_(outlet.id, pr.id, reserved);
    if (!rposBool_(S.allowNegativeStock) && qty > avail) {
      problems.push({ productId: pr.id, msg: avail > 0 ? 'Stok tinggal ' + avail : 'Stok habis' });
      qty = Math.min(qty, avail);
      if (qty <= 0) return;
    }
    var price = rposShopPrice_(pr), sub = price * qty;
    lines.push({ productId: pr.id, sku: pr.sku, name: pr.name, unit: pr.unit, qty: qty, price: price, comparePrice: rposNum_(pr.comparePrice), subtotal: sub, taxable: rposBool_(pr.taxable), weight: rposNum_(pr.weight) || 250 });
    subtotal += sub; weight += (rposNum_(pr.weight) || 250) * qty;
    if (rposBool_(pr.taxable)) taxableAmt += sub;
  });
  var out = { outletId: outlet.id, outletName: outlet.name, items: lines, problems: problems, subtotal: subtotal, weight: weight, discount: 0, voucher: null, voucherError: '' };
  // voucher
  var v = null;
  if (p.voucher) { try { v = rposShopVoucher_(p.voucher, p.phone ? rposShopPhone_(p.phone) : '', subtotal, S); } catch (e) { out.voucherError = e.message; } }
  if (v && v.type !== 'SHIP') {
    var disc = v.type === 'PCT' ? Math.round(subtotal * rposNum_(v.value) / 100) : Math.round(rposNum_(v.value));
    if (rposNum_(v.maxDisc) > 0) disc = Math.min(disc, rposNum_(v.maxDisc));
    out.discount = Math.min(disc, subtotal);
  }
  if (v) out.voucher = { code: String(v.code).toUpperCase(), name: v.name, type: v.type, value: rposNum_(v.value) };
  // pengiriman
  out.shipOptions = rposShopShipOptions_(S, outlet, p.ship || {}, weight, subtotal - out.discount);
  var sel = (p.ship && p.ship.optionId) ? out.shipOptions.filter(function (x) { return x.id === p.ship.optionId && x.available; })[0] : null;
  out.ship = sel || null;
  out.shipCost = sel ? sel.cost : 0;
  out.shipDiscount = 0;
  if (sel && rposNum_(S.shopFreeShipMin) > 0 && subtotal - out.discount >= rposNum_(S.shopFreeShipMin) && sel.method !== 'PICKUP') out.shipDiscount = out.shipCost;
  if (sel && v && v.type === 'SHIP') out.shipDiscount = Math.max(out.shipDiscount, Math.min(out.shipCost, Math.round(rposNum_(v.value))));
  // pajak (mengikuti pengaturan PPN kasir & status PKP outlet)
  var taxOn = rposBool_(S.taxEnabled) && rposBool_(outlet.isPkp) && rposNum_(S.taxRate) > 0;
  var rate = rposNum_(S.taxRate);
  var goodsNet = subtotal - out.discount;
  var taxBaseAmt = subtotal > 0 ? Math.round(taxableAmt * goodsNet / subtotal) : 0;
  out.taxMode = S.taxMode;
  out.taxTotal = !taxOn ? 0 : (S.taxMode === 'EXCLUSIVE' ? Math.round(taxBaseAmt * rate / 100) : Math.round(taxBaseAmt * rate / (100 + rate)));
  var goodsTotal = goodsNet + (taxOn && S.taxMode === 'EXCLUSIVE' ? out.taxTotal : 0);
  out.goodsTotal = goodsTotal;
  // pembayaran
  var shipMethod = sel ? sel.method : '';
  out.payOptions = rposShopPayOptions_(S, shipMethod, goodsTotal + out.shipCost - out.shipDiscount, sel);
  var pay = out.payOptions.filter(function (x) { return x.id === p.payMethod && x.available; })[0] || null;
  out.payMethod = pay ? pay.id : '';
  out.codFee = pay && pay.id === 'COD' ? Math.round((goodsTotal + out.shipCost - out.shipDiscount) * rposNum_(S.shopCodFeePct) / 100) : 0;
  out.grandTotal = goodsTotal + out.shipCost - out.shipDiscount + out.codFee;
  out.minOrder = rposNum_(S.shopMinOrder);
  out.belowMin = out.minOrder > 0 && subtotal < out.minOrder;
  return out;
}

function rposShopShipOptions_(S, outlet, dest, weightG, goodsNet) {
  var opts = [];
  var kg = Math.max(1, Math.ceil(weightG / 1000));
  if (rposBool_(S.shopPickup)) {
    rposRows_('Outlets').filter(function (o) { return rposBool_(o.active) && o.id === outlet.id; }).forEach(function (o) {
      opts.push({ id: 'PICKUP:' + o.id, method: 'PICKUP', label: 'Ambil sendiri di ' + o.name, detail: o.address || '', cost: 0, etd: o.hours ? 'Jam buka ' + o.hours : 'Siap diambil setelah dikemas', available: true, cod: false });
    });
  }
  if (rposBool_(S.shopLocal)) {
    var lat = Number(dest.lat), lng = Number(dest.lng), ok = isFinite(lat) && isFinite(lng) && dest.lat !== '' && dest.lat !== undefined && outlet.lat !== '' && outlet.lat !== undefined && outlet.lat !== null;
    var km = ok ? rposHaversine_(Number(outlet.lat), Number(outlet.lng), lat, lng) * 1.3 : null;   // faktor jalan ±1,3
    var max = rposNum_(S.shopLocalMaxKm);
    opts.push({
      id: 'LOCAL', method: 'LOCAL', label: 'Kurir toko (antar langsung)', km: km === null ? null : Math.round(km * 10) / 10,
      cost: km === null ? 0 : rposNum_(S.shopLocalBase) + Math.ceil(km) * rposNum_(S.shopLocalPerKm),
      etd: 'Hari ini / besok', available: km !== null && (max <= 0 || km <= max), cod: true,
      detail: km === null ? 'Tandai lokasi Anda di peta untuk menghitung ongkir' : (max > 0 && km > max ? 'Di luar jangkauan ' + max + ' km' : '± ' + (Math.round(km * 10) / 10) + ' km dari toko')
    });
  }
  if (rposBool_(S.shopCourier)) {
    var live = [];
    if (S.biteshipKey && (dest.postal || (dest.lat && dest.lng))) {
      try { live = rposBiteshipRates_(S, outlet, dest, weightG, goodsNet); } catch (e) { live = []; }
    }
    if (live.length) opts = opts.concat(live);
    else {
      var text = (String(dest.city || '') + ' ' + String(dest.address || '')).toLowerCase(), rate = rposNum_(S.shopShipDefaultKg), zone = 'Reguler';
      String(S.shopShipTable || '').split(/\n/).some(function (line) {
        var parts = line.split(';'); if (parts.length < 2) return false;
        var key = parts[0].trim().toLowerCase();
        if (key && text.indexOf(key) >= 0) { rate = rposNum_(parts[1]); zone = parts[0].trim(); return true; }
        return false;
      });
      opts.push({ id: 'COURIER', method: 'COURIER', label: 'Ekspedisi reguler', detail: zone + ' · ' + kg + ' kg × Rp' + rate.toLocaleString('id-ID'), cost: rate * kg, etd: '2–5 hari', available: !!(dest.city || dest.address), cod: false });
    }
  }
  return opts;
}

/** Tarif ekspedisi langsung dari Biteship (opsional, butuh API key). Disimpan 10 menit di cache. */
function rposBiteshipRates_(S, outlet, dest, weightG, goodsNet) {
  var key = 'bs:' + (dest.postal || '') + ':' + (dest.lat || '') + ':' + weightG;
  var c = CacheService.getScriptCache(), hit = c.get(key);
  if (hit) return JSON.parse(hit);
  var body = { couriers: S.biteshipCouriers || 'jne,jnt,sicepat', items: [{ name: 'Paket', value: Math.max(1, goodsNet), quantity: 1, weight: Math.max(1, weightG) }] };
  if (S.shopOriginPostal || outlet.postal) body.origin_postal_code = Number(S.shopOriginPostal || outlet.postal);
  if (dest.postal) body.destination_postal_code = Number(dest.postal);
  if (outlet.lat && dest.lat) { body.origin_latitude = Number(outlet.lat); body.origin_longitude = Number(outlet.lng); body.destination_latitude = Number(dest.lat); body.destination_longitude = Number(dest.lng); }
  var res = UrlFetchApp.fetch('https://api.biteship.com/v1/rates/couriers', { method: 'post', contentType: 'application/json', headers: { Authorization: S.biteshipKey }, payload: JSON.stringify(body), muteHttpExceptions: true });
  var j = JSON.parse(res.getContentText() || '{}');
  if (!j.success || !j.pricing) return [];
  var out = j.pricing.slice(0, 12).map(function (x) {
    return { id: 'BS:' + x.courier_code + ':' + x.courier_service_code, method: 'COURIER', courier: x.courier_name, service: x.courier_service_name, label: x.courier_name + ' ' + x.courier_service_name,
      detail: x.description || '', cost: Math.round(rposNum_(x.price)), etd: (x.shipment_duration_range || x.duration || '') + ' ' + (x.shipment_duration_unit || ''), available: true, cod: !!x.available_for_cash_on_delivery };
  });
  c.put(key, JSON.stringify(out), 600);
  return out;
}

function rposShopPayOptions_(S, shipMethod, total, ship) {
  var o = [];
  if (rposBool_(S.shopTransfer)) o.push({ id: 'TRANSFER', label: RPOS_SHOP_PAYLABEL.TRANSFER, detail: rposBool_(S.shopUniqueCode) ? 'Transfer sesuai nominal + kode unik' : 'Transfer ke rekening toko', available: !!String(S.shopBanks || '').trim() });
  if (rposBool_(S.shopQris)) o.push({ id: 'QRIS', label: RPOS_SHOP_PAYLABEL.QRIS, detail: 'Scan QRIS toko dari e-wallet/m-banking', available: !!S.qrisImage });
  if (rposBool_(S.shopPg)) o.push({ id: 'PG', label: RPOS_SHOP_PAYLABEL.PG, detail: 'Virtual account, e-wallet, kartu (Midtrans)', available: !!S.midtransServerKey });
  if (rposBool_(S.shopCod)) {
    var codOk = (shipMethod === 'LOCAL') || (ship && ship.cod);
    var max = rposNum_(S.shopCodMax);
    o.push({ id: 'COD', label: RPOS_SHOP_PAYLABEL.COD, detail: (rposNum_(S.shopCodFeePct) ? 'Biaya COD ' + rposNum_(S.shopCodFeePct) + '%' : 'Tanpa biaya tambahan') + (max ? ' · maks Rp' + max.toLocaleString('id-ID') : ''),
      available: !!codOk && (!max || total <= max), why: !codOk ? 'COD hanya untuk kurir toko / ekspedisi yang mendukung COD' : (max && total > max ? 'Melebihi batas COD' : '') });
  }
  if (shipMethod === 'PICKUP') o.push({ id: 'PICKUP_CASH', label: RPOS_SHOP_PAYLABEL.PICKUP_CASH, detail: 'Bayar tunai/QRIS di kasir saat mengambil', available: true });
  return o;
}

/* ===================== Etalase publik ===================== */
function rposShopPublicInfo_(S) {
  var lic = rposLicense_();
  return {
    name: S.shopName || S.storeName, tagline: S.shopTagline, notice: S.shopNotice, logo: S.logo, brandColor: S.brandColor, wa: S.shopWa || S.ownerWa || '',
    policy: S.shopPolicy, minOrder: rposNum_(S.shopMinOrder), freeShipMin: rposNum_(S.shopFreeShipMin), returnDays: rposNum_(S.shopReturnDays),
    chat: rposBool_(S.shopChat), reviews: rposBool_(S.shopReviews), affiliate: rposBool_(S.shopAffEnabled), affDays: rposNum_(S.shopAffDays),
    taxMode: S.taxMode, poweredBy: lic.features.indexOf('white_label') < 0, demo: !!lic.demo
  };
}

function rposShopHome_() {
  var S = rposSettings_();
  if (!rposLicenseHas_('shop')) return { enabled: false, message: 'Toko online tidak tersedia pada paket ini.' };
  if (!rposBool_(S.shopEnabled)) return { enabled: false, message: 'Toko online sedang tutup. Silakan hubungi kami lewat WhatsApp.', info: { name: S.shopName || S.storeName, wa: S.shopWa || S.ownerWa || '' } };
  var outlet = rposShopOutlet_(S), reserved = rposShopReserved_(outlet.id);
  var rat = {};
  rposRows_('ShopReviews').forEach(function (r) { if (!rposBool_(r.visible)) return; var x = rat[r.productId] = rat[r.productId] || { n: 0, s: 0 }; x.n++; x.s += rposNum_(r.rating); });
  var catsUsed = {};
  var products = rposRows_('Products').filter(function (p) { return rposBool_(p.active) && rposBool_(p.online); }).map(function (p) {
    catsUsed[p.categoryId] = 1;
    var r = rat[p.id];
    return {
      id: p.id, sku: p.sku, name: p.name, categoryId: p.categoryId, unit: p.unit, price: rposShopPrice_(p), comparePrice: rposNum_(p.comparePrice), weight: rposNum_(p.weight) || 250,
      description: p.description || '', stock: rposShopAvail_(outlet.id, p.id, reserved), photoVer: p.photoId ? rposNum_(p.photoVer) || 1 : 0,
      rating: r ? Math.round(r.s / r.n * 10) / 10 : 0, reviews: r ? r.n : 0
    };
  });
  var outlets = rposRows_('Outlets').filter(function (o) { return rposBool_(o.active); }).map(function (o) {
    return { id: o.id, code: o.code, name: o.name, address: o.address, phone: o.phone, wa: o.wa, hours: o.hours, mapInfo: o.mapInfo, lat: o.lat, lng: o.lng, openNow: rposOpenNow_(o.hours), photos: rposOutletPhotosOf_(o.id, false), main: o.id === outlet.id };
  });
  var vouchers = rposRows_('ShopVouchers').filter(function (v) {
    var t = rposToday_();
    return rposBool_(v.active) && rposBool_(v.public) && (!v.start || String(v.start) <= t) && (!v.end || String(v.end) >= t) && (!rposNum_(v.quota) || rposNum_(v.used) < rposNum_(v.quota));
  }).map(function (v) { return { code: String(v.code).toUpperCase(), name: v.name, type: v.type, value: rposNum_(v.value), minOrder: rposNum_(v.minOrder), maxDisc: rposNum_(v.maxDisc), end: v.end }; });
  return {
    enabled: true, info: rposShopPublicInfo_(S),
    categories: rposRows_('Categories').filter(function (c) { return catsUsed[c.id]; }).map(function (c) { return { id: c.id, name: c.name }; }),
    products: products, outlets: outlets, vouchers: vouchers,
    ship: { pickup: rposBool_(S.shopPickup), local: rposBool_(S.shopLocal), courier: rposBool_(S.shopCourier), localMaxKm: rposNum_(S.shopLocalMaxKm) },
    pay: { transfer: rposBool_(S.shopTransfer), qris: rposBool_(S.shopQris) && !!S.qrisImage, cod: rposBool_(S.shopCod), pg: rposBool_(S.shopPg) && !!S.midtransServerKey }
  };
}

function rposShopThumbs_(p) {
  var want = {}; (p.ids || []).slice(0, 60).forEach(function (id) { want[String(id)] = 1; });
  var ok = {}; rposRows_('Products').forEach(function (x) { if (rposBool_(x.online) && rposBool_(x.active)) ok[x.id] = 1; });
  var out = {};
  rposRows_('Photos').forEach(function (r) { if (want[r.productId] && ok[r.productId]) out[r.productId] = r.thumb; });
  return out;
}
function rposShopPhotoFull_(p) {
  var prod = rposFind_('Products', 'id', p.productId);
  if (!prod || !rposBool_(prod.online) || !rposBool_(prod.active) || !prod.photoId) throw new Error('Foto tidak tersedia.');
  var blob = DriveApp.getFileById(prod.photoId).getBlob();
  return { productId: prod.id, data: 'data:' + blob.getContentType() + ';base64,' + Utilities.base64Encode(blob.getBytes()) };
}
function rposShopOutletThumbs_(p) {
  var act = {}; rposRows_('Outlets').forEach(function (o) { if (rposBool_(o.active)) act[o.id] = 1; });
  var want = {}; (p.ids || []).slice(0, 40).forEach(function (id) { want[String(id)] = 1; });
  var out = {};
  rposRows_('OutletPhotos').forEach(function (r) { if (want[r.id] && act[r.outletId]) out[r.id] = r.thumb; });
  return out;
}
function rposShopProductReviews_(p) {
  return rposRows_('ShopReviews').filter(function (r) { return r.productId === p.productId && rposBool_(r.visible); })
    .reverse().slice(0, 20).map(function (r) { return { rating: rposNum_(r.rating), text: r.text, name: String(r.name || 'Pembeli').replace(/^(.).*?(\S)$/, '$1***$2'), ts: r.ts, reply: r.reply }; });
}

/** Checkout publik. Semua nilai dihitung ulang; data klien hanya pilihan pembeli. */
function rposShopCheckout_(p) {
  rposShopOn_();
  if (p.website) throw new Error('Permintaan ditolak.');              // honeypot anti-bot
  var S = rposSettings_();
  var phone = rposShopPhone_(p.phone);
  var name = rposStr_(p.name, 80);
  if (name.length < 2) throw new Error('Nama penerima wajib diisi.');
  rposShopRate_('co:' + phone, 6, 3600);
  rposShopRate_('co:all', 300, 3600);
  var q = rposShopQuote_({ items: p.items, ship: p.ship, payMethod: p.payMethod, voucher: p.voucher, phone: phone });
  if (!q.items.length) throw new Error('Keranjang kosong atau produk tidak tersedia.');
  if (q.problems.length) throw new Error('Ada perubahan stok/produk: ' + q.problems.map(function (x) { return x.msg; }).join(', ') + '. Periksa keranjang Anda.');
  if (q.belowMin) throw new Error('Minimal belanja Rp' + q.minOrder.toLocaleString('id-ID') + '.');
  if (!q.ship) throw new Error('Pilih metode pengiriman yang tersedia.');
  if (!q.payMethod) throw new Error('Pilih metode pembayaran yang tersedia.');
  if (p.voucher && !q.voucher) throw new Error(q.voucherError || 'Voucher tidak berlaku.');
  if (q.ship.method !== 'PICKUP' && rposStr_(p.ship && p.ship.address, 300).length < 8) throw new Error('Alamat pengiriman wajib diisi lengkap.');
  return rposWithLock_(function () {
    // hitung ulang di dalam kunci (stok bisa berubah oleh pembeli lain)
    var q2 = rposShopQuote_({ items: p.items, ship: p.ship, payMethod: p.payMethod, voucher: p.voucher, phone: phone });
    if (q2.problems.length || q2.grandTotal !== q.grandTotal) throw new Error('Stok atau harga baru saja berubah. Silakan periksa ulang keranjang Anda.');
    var now = rposNow_(), seq = rposNextSeq_('WEB-' + rposStamp_());
    var prepaid = ['TRANSFER', 'QRIS', 'PG'].indexOf(q.payMethod) >= 0;
    var unique = q.payMethod === 'TRANSFER' && rposBool_(S.shopUniqueCode) ? 1 + Math.floor(Math.random() * 299) : 0;
    var aff = '';
    if (p.ref && rposBool_(S.shopAffEnabled)) {
      var a = rposFind_('ShopAffiliates', 'code', String(p.ref).toUpperCase());
      if (a && rposBool_(a.active) && String(a.phone || '').replace(/[^0-9]/g, '').slice(-9) !== phone.slice(-9)) aff = a.code;   // tidak boleh memakai kode sendiri
    }
    var cust = null;
    if (rposLicenseHas_('member')) {
      cust = rposRows_('Customers').filter(function (c) { return String(c.phone).replace(/[^0-9]/g, '') === phone; })[0];
      if (!cust) { cust = { id: rposId_('CUS'), name: name, phone: phone, email: rposStr_(p.email, 80), points: 0, totalSpent: 0, visits: 0, createdAt: now, lastVisit: '', creditLimit: 0, termDays: 0 }; rposInsert_('Customers', cust); }
    }
    var ship = p.ship || {};
    var o = {
      id: rposId_('ORD'), orderNo: 'WEB-' + rposStamp_() + '-' + ('000' + seq).slice(-4), channel: 'WEB', extId: '', outletId: q2.outletId,
      status: 'NEW', payStatus: prepaid ? 'UNPAID' : 'ON_DELIVERY', payMethod: q2.payMethod, customerId: cust ? cust.id : '', customerName: name, phone: phone, email: rposStr_(p.email, 80),
      address: rposStr_(ship.address, 300), city: rposStr_(ship.city, 80), postal: rposStr_(ship.postal, 10), lat: ship.lat || '', lng: ship.lng || '', notes: rposStr_(p.notes, 300),
      items: q2.items, subtotal: q2.subtotal, discount: q2.discount, voucherCode: q2.voucher ? q2.voucher.code : '',
      shipMethod: q2.ship.method, courier: q2.ship.courier || (q2.ship.method === 'LOCAL' ? 'Kurir toko' : (q2.ship.method === 'PICKUP' ? 'Ambil di toko' : 'Ekspedisi')), service: q2.ship.service || q2.ship.label,
      shipCost: q2.shipCost, shipDiscount: q2.shipDiscount, codFee: q2.codFee, taxTotal: q2.taxTotal, grandTotal: q2.grandTotal, uniqueCode: unique, payTotal: q2.grandTotal + unique,
      affiliateCode: aff, affiliateFee: 0, platformFee: 0, netTotal: q2.grandTotal, weight: q2.weight, awb: '', saleId: '', receiptNo: '', accessKey: rposShopKey_(),
      createdAt: now, paidAt: '', processedAt: '', shippedAt: '', doneAt: '', cancelledAt: '', cancelReason: '',
      expiresAt: prepaid ? new Date(Date.now() + Math.max(1, rposNum_(S.shopPayHours)) * 3600000).toISOString() : '',
      pgRef: '', pgUrl: '', pgCheckedAt: '', codSettled: false, history: [], updatedAt: now
    };
    rposShopHist_(o, 'NEW', name, 'Pesanan dibuat · ' + RPOS_SHOP_PAYLABEL[o.payMethod]);
    if (o.payMethod === 'PG') {
      var pg = rposMidtransCreate_(S, o);
      o.pgRef = o.orderNo; o.pgUrl = pg.redirect_url || '';
    }
    rposInsert_('ShopOrders', o);
    if (q2.voucher) {
      var v = rposFind_('ShopVouchers', 'code', q2.voucher.code) || rposRows_('ShopVouchers').filter(function (x) { return String(x.code).toUpperCase() === q2.voucher.code; })[0];
      if (v) { v.used = rposNum_(v.used) + 1; rposUpdate_('ShopVouchers', v); }
    }
    if (aff) { var af = rposFind_('ShopAffiliates', 'code', aff); if (af) { af.orders = rposNum_(af.orders) + 1; rposUpdate_('ShopAffiliates', af); } }
    rposAudit_('TRANSACTION', 'INFO', 'PESANAN_ONLINE_BARU', null, o.outletId, o.orderNo, name + ' · ' + o.items.length + ' item · Rp' + o.grandTotal + ' · ' + o.payMethod, o.grandTotal);
    rposShopNotifyOwner_('🛒 Pesanan online baru ' + o.orderNo + '\n' + name + ' (' + phone + ')\nTotal Rp' + o.payTotal.toLocaleString('id-ID') + ' · ' + RPOS_SHOP_PAYLABEL[o.payMethod] + '\n' + o.courier);
    return rposShopOrderView_(o, true);
  });
}

function rposShopNotifyOwner_(text) {
  try {
    var S = rposSettings_();
    if (!S.fonnteToken || !(S.shopWa || S.ownerWa) || !rposLicenseHas_('wa')) return;
    UrlFetchApp.fetch('https://api.fonnte.com/send', { method: 'post', headers: { Authorization: S.fonnteToken }, payload: { target: S.shopWa || S.ownerWa, message: text }, muteHttpExceptions: true });
  } catch (e) { }
}

/** Tampilan pesanan untuk pelanggan (tanpa data internal). */
function rposShopOrderView_(o, withPay) {
  var S = rposSettings_();
  var view = {
    orderNo: o.orderNo, accessKey: o.accessKey, status: o.status, statusLabel: RPOS_SHOP_STATUS[o.status] || o.status, payStatus: o.payStatus, payMethod: o.payMethod, payLabel: RPOS_SHOP_PAYLABEL[o.payMethod] || o.payMethod,
    customerName: o.customerName, phone: o.phone, address: o.address, city: o.city, postal: o.postal, notes: o.notes, channel: o.channel,
    items: rposShopItems_(o), subtotal: rposNum_(o.subtotal), discount: rposNum_(o.discount), voucherCode: o.voucherCode, shipMethod: o.shipMethod, courier: o.courier, service: o.service,
    shipCost: rposNum_(o.shipCost), shipDiscount: rposNum_(o.shipDiscount), codFee: rposNum_(o.codFee), taxTotal: rposNum_(o.taxTotal), taxMode: S.taxMode, grandTotal: rposNum_(o.grandTotal),
    uniqueCode: rposNum_(o.uniqueCode), payTotal: rposNum_(o.payTotal), awb: o.awb, createdAt: o.createdAt, paidAt: o.paidAt, shippedAt: o.shippedAt, doneAt: o.doneAt, expiresAt: o.expiresAt,
    cancelReason: o.cancelReason, history: rposJson_(o.history, []).map(function (h) { return { ts: h.ts, status: h.status, note: h.note }; }), pgUrl: o.status === 'NEW' ? o.pgUrl : ''
  };
  if (withPay) {
    view.banks = String(S.shopBanks || '').split(/\n/).map(function (x) { return x.trim(); }).filter(String);
    view.qris = o.payMethod === 'QRIS' ? S.qrisImage : '';
    if (o.shipMethod === 'PICKUP') { var ou = rposFind_('Outlets', 'id', o.outletId); if (ou) view.pickup = { name: ou.name, address: ou.address, hours: ou.hours, lat: ou.lat, lng: ou.lng }; }
  }
  return view;
}

function rposShopOrderAuth_(p) {
  var o = rposFind_('ShopOrders', 'orderNo', String(p.orderNo || '').trim().toUpperCase());
  if (!o || !p.key || String(p.key) !== String(o.accessKey)) {
    rposShopRate_('bad:' + String(p.orderNo || ''), 20, 3600);
    throw new Error('Pesanan tidak ditemukan. Periksa nomor pesanan & tautan Anda.');
  }
  return o;
}

/** Cek pesanan publik: detail, status pembayaran gateway, chat, tiket, hak ulasan. */
function rposShopOrderPublic_(p) {
  rposLicenseCheckFeature_('shop');
  var o = rposShopOrderAuth_(p);
  rposShopExpireOne_(o);
  if (o.status === 'NEW' && o.payMethod === 'PG') rposShopPgCheck_(o, false);
  var S = rposSettings_();
  var v = rposShopOrderView_(o, true);
  v.chat = rposShopThread_('O:' + o.orderNo, 'CUST');
  v.tickets = rposRows_('ShopTickets').filter(function (t) { return t.orderNo === o.orderNo; }).map(function (t) { return { ticketNo: t.ticketNo, type: t.type, reason: t.reason, status: t.status, resolution: t.resolution, refund: rposNum_(t.refund), createdAt: t.createdAt }; });
  var reviewed = {};
  rposRows_('ShopReviews').forEach(function (r) { if (r.orderNo === o.orderNo) reviewed[r.productId] = rposNum_(r.rating); });
  v.reviewed = reviewed;
  v.canReview = rposBool_(S.shopReviews) && o.status === 'DONE';
  var base = o.doneAt || o.shippedAt;
  v.canComplain = ['SHIPPED', 'DONE'].indexOf(o.status) >= 0 && (!base || (Date.now() - new Date(base).getTime()) <= rposNum_(S.shopReturnDays) * 86400000);
  v.canCancel = o.status === 'NEW' && !o.paidAt;
  v.proofs = rposAttachIndex_([o.orderNo], true)[o.orderNo] || [];
  return v;
}

/** Pelanggan membatalkan pesanan yang belum dibayar/diproses. */
function rposShopCancelPublic_(p) {
  var o = rposShopOrderAuth_(p);
  if (o.status !== 'NEW' || o.paidAt) throw new Error('Pesanan sudah diproses dan tidak dapat dibatalkan sendiri. Silakan hubungi penjual lewat chat.');
  return rposWithLock_(function () { rposShopCancel_(o, o.customerName + ' (pembeli)', rposStr_(p.reason, 120) || 'Dibatalkan pembeli'); return rposShopOrderView_(o, true); });
}

function rposShopPayProof_(p) {
  rposShopOn_();
  var o = rposShopOrderAuth_(p);
  if (['NEW', 'PAID'].indexOf(o.status) < 0) throw new Error('Pesanan ini tidak memerlukan bukti bayar.');
  rposShopRate_('proof:' + o.orderNo, 8, 3600);
  var d = { id: rposId_('ATT'), refId: o.orderNo, name: p.name || 'bukti-transfer', data: p.data, thumb: p.thumb, source: p.source };
  var r = rposAttachStore_('SHOPPAY', { docNo: o.orderNo, kind: 'SHOP', partyName: o.customerName, outletId: o.outletId }, d, o.customerName, null);
  rposShopHist_(o, o.status, o.customerName, 'Bukti pembayaran diunggah');
  o.updatedAt = rposNow_(); rposUpdate_('ShopOrders', o);
  rposShopNotifyOwner_('💳 Bukti bayar masuk untuk ' + o.orderNo + ' (Rp' + rposNum_(o.payTotal).toLocaleString('id-ID') + '). Mohon diverifikasi.');
  return r;
}

/* ===================== Chat penjual ⇄ pembeli ===================== */
function rposShopThread_(threadId, viewer) {
  var msgs = rposRows_('ShopChats').filter(function (m) { return m.threadId === threadId; });
  var changed = [];
  msgs.forEach(function (m) {
    if (viewer === 'CUST' && m.sender === 'STORE' && !rposBool_(m.readCust)) { m.readCust = true; changed.push(m); }
    if (viewer === 'STORE' && m.sender === 'CUST' && !rposBool_(m.readStore)) { m.readStore = true; changed.push(m); }
  });
  if (changed.length) rposUpdateMany_('ShopChats', changed);
  return msgs.slice(-100).map(function (m) { return { id: m.id, sender: m.sender, name: m.name, text: m.text, image: m.image, ts: m.ts }; });
}
function rposShopChatAdd_(threadId, orderNo, sender, name, phone, text, image) {
  text = rposStr_(text, 1000);
  image = String(image || '');
  if (image && (!/^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(image) || image.length > RPOS_THUMB_MAX)) image = '';
  if (!text && !image) throw new Error('Pesan kosong.');
  var m = { id: rposId_('MSG'), threadId: threadId, orderNo: orderNo || '', sender: sender, name: rposStr_(name, 60), phone: phone || '', text: text, image: image, ts: rposNow_(), readStore: sender === 'STORE', readCust: sender === 'CUST' };
  rposInsert_('ShopChats', m);
  return m;
}
/** Chat publik: per pesanan (orderNo+key) atau tanya penjual sebelum membeli (visitorId acak + nama + WA). */
function rposShopChatPublic_(p) {
  rposShopOn_();
  if (!rposBool_(rposSettings_().shopChat)) throw new Error('Fitur chat sedang nonaktif.');
  var threadId, orderNo = '', name, phone = '';
  if (p.orderNo) { var o = rposShopOrderAuth_(p); threadId = 'O:' + o.orderNo; orderNo = o.orderNo; name = o.customerName; phone = o.phone; }
  else {
    var vid = String(p.visitorId || '');
    if (!/^[a-f0-9]{16,32}$/.test(vid)) throw new Error('Sesi chat tidak valid.');
    threadId = 'Q:' + vid; name = rposStr_(p.name, 60) || 'Pengunjung'; phone = p.phone ? rposShopPhone_(p.phone) : '';
  }
  if (p.text || p.image) {
    rposShopRate_('chat:' + threadId, 30, 600);
    if (threadId.indexOf('Q:') === 0 && !rposRows_('ShopChats').some(function (m) { return m.threadId === threadId; }) && !phone) throw new Error('Isi nama dan nomor WhatsApp untuk memulai chat.');
    rposShopChatAdd_(threadId, orderNo, 'CUST', name, phone, p.text, p.image);
  }
  return rposShopThread_(threadId, 'CUST');
}
function rposShopInbox_(user) {
  rposShopAdmin_(user, 'shop.chat');
  var t = {};
  rposRows_('ShopChats').forEach(function (m) {
    var x = t[m.threadId] = t[m.threadId] || { threadId: m.threadId, orderNo: m.orderNo, name: '', phone: '', last: '', lastTs: '', unread: 0, count: 0 };
    if (m.sender === 'CUST') { x.name = m.name || x.name; x.phone = m.phone || x.phone; if (!rposBool_(m.readStore)) x.unread++; }
    x.last = m.text || '📷 Foto'; x.lastTs = m.ts; x.count++; x.lastSender = m.sender;
  });
  return Object.keys(t).map(function (k) { return t[k]; }).sort(function (a, b) { return a.lastTs < b.lastTs ? 1 : -1; }).slice(0, 200);
}
function rposShopChatAdmin_(user, p) {
  rposShopAdmin_(user, 'shop.chat');
  var tid = String(p.threadId || '');
  if (!/^(O|Q|T):/.test(tid)) throw new Error('Percakapan tidak dikenal.');
  if (p.text || p.image) rposShopChatAdd_(tid, tid.indexOf('O:') === 0 ? tid.slice(2) : '', 'STORE', user.fullName, '', p.text, p.image);
  return rposShopThread_(tid, 'STORE');
}

/* ===================== Komplain, retur & ulasan (publik) ===================== */
var RPOS_TICKET_REASON = { RUSAK: 'Barang rusak/cacat', TIDAK_SESUAI: 'Tidak sesuai pesanan/deskripsi', KURANG: 'Jumlah kurang', TIDAK_SAMPAI: 'Paket belum sampai', TERLAMBAT: 'Pengiriman terlambat', LAINNYA: 'Lainnya' };
function rposShopTicketPublic_(p) {
  rposShopOn_();
  var o = rposShopOrderAuth_(p);
  var view = rposShopOrderPublic_({ orderNo: o.orderNo, key: o.accessKey });
  if (!view.canComplain) throw new Error('Komplain/retur hanya untuk pesanan yang sudah dikirim, maksimal ' + rposNum_(rposSettings_().shopReturnDays) + ' hari.');
  if (!RPOS_TICKET_REASON[p.reason]) throw new Error('Pilih alasan komplain.');
  var type = ['KOMPLAIN', 'RETUR', 'REFUND'].indexOf(p.type) >= 0 ? p.type : 'KOMPLAIN';
  var have = {}; rposShopItems_(o).forEach(function (i) { have[i.productId] = rposNum_(i.qty); });
  var items = (p.items || []).filter(function (i) { return have[i.productId] && rposNum_(i.qty) > 0; }).map(function (i) { return { productId: i.productId, qty: Math.min(have[i.productId], Math.floor(rposNum_(i.qty))) }; });
  if (type !== 'KOMPLAIN' && !items.length) throw new Error('Pilih barang yang ingin diretur/refund.');
  if (rposRows_('ShopTickets').some(function (t) { return t.orderNo === o.orderNo && ['OPEN', 'PROCESS'].indexOf(t.status) >= 0; })) throw new Error('Masih ada komplain yang sedang diproses untuk pesanan ini.');
  rposShopRate_('tkt:' + o.orderNo, 4, 86400);
  var t = { id: rposId_('TKT'), ticketNo: 'TKT-' + rposStamp_() + '-' + ('00' + rposNextSeq_('TKT-' + rposStamp_())).slice(-3), orderNo: o.orderNo, type: type, reason: p.reason, detail: rposStr_(p.detail, 1000),
    items: items, status: 'OPEN', resolution: '', refund: 0, returnNo: '', createdAt: rposNow_(), updatedAt: rposNow_(), handledBy: '' };
  rposInsert_('ShopTickets', t);
  (p.photos || []).slice(0, 3).forEach(function (ph, i) {
    rposAttachStore_('TICKET', { docNo: t.ticketNo, kind: 'SHOP', partyName: o.customerName, outletId: o.outletId }, { id: rposId_('ATT'), refId: t.ticketNo, name: 'foto-' + (i + 1), data: ph.data, thumb: ph.thumb, source: ph.source }, o.customerName, null);
  });
  rposShopChatAdd_('O:' + o.orderNo, o.orderNo, 'CUST', o.customerName, o.phone, '[' + t.ticketNo + '] ' + type + ' — ' + RPOS_TICKET_REASON[p.reason] + (t.detail ? ': ' + t.detail : ''), '');
  rposAudit_('TRANSACTION', 'WARNING', 'KOMPLAIN_ONLINE', null, o.outletId, t.ticketNo, o.orderNo + ' · ' + type + ' · ' + RPOS_TICKET_REASON[p.reason], 0);
  rposShopNotifyOwner_('⚠️ Komplain ' + t.ticketNo + ' untuk ' + o.orderNo + ': ' + RPOS_TICKET_REASON[p.reason]);
  return { ticketNo: t.ticketNo, status: t.status };
}
function rposShopReviewPublic_(p) {
  rposShopOn_();
  var o = rposShopOrderAuth_(p);
  if (o.status !== 'DONE') throw new Error('Ulasan dapat diberikan setelah pesanan selesai.');
  var ok = rposShopItems_(o).some(function (i) { return i.productId === p.productId; });
  if (!ok) throw new Error('Produk tidak ada pada pesanan ini.');
  var rating = Math.max(1, Math.min(5, Math.round(rposNum_(p.rating))));
  var ex = rposRows_('ShopReviews').filter(function (r) { return r.orderNo === o.orderNo && r.productId === p.productId; })[0];
  if (ex) throw new Error('Produk ini sudah Anda ulas.');
  rposInsert_('ShopReviews', { id: rposId_('REV'), orderNo: o.orderNo, productId: p.productId, rating: rating, text: rposStr_(p.text, 500), name: o.customerName, ts: rposNow_(), visible: true, reply: '' });
  return { ok: true, rating: rating };
}
function rposShopAffClick_(p) {
  var a = rposFind_('ShopAffiliates', 'code', String(p.code || '').toUpperCase());
  if (!a || !rposBool_(a.active)) return { valid: false };
  rposShopRate_('aff:' + a.code + ':' + String(p.visitorId || '').slice(0, 16), 1, 21600);   // 1 klik per pengunjung per 6 jam
  a.clicks = rposNum_(a.clicks) + 1; rposUpdate_('ShopAffiliates', a);
  return { valid: true, name: a.name };
}

/* ===================== Payment gateway (Midtrans Snap, opsional) ===================== */
function rposMidtransBase_(S, api) {
  if (api) return rposBool_(S.midtransProd) ? 'https://api.midtrans.com' : 'https://api.sandbox.midtrans.com';
  return rposBool_(S.midtransProd) ? 'https://app.midtrans.com' : 'https://app.sandbox.midtrans.com';
}
function rposMidtransCreate_(S, o) {
  var body = {
    transaction_details: { order_id: o.orderNo, gross_amount: o.grandTotal },
    customer_details: { first_name: o.customerName, phone: o.phone, email: o.email || undefined },
    expiry: { unit: 'hour', duration: Math.max(1, rposNum_(S.shopPayHours)) }
  };
  var res = UrlFetchApp.fetch(rposMidtransBase_(S) + '/snap/v1/transactions', {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true, payload: JSON.stringify(body),
    headers: { Authorization: 'Basic ' + Utilities.base64Encode(S.midtransServerKey + ':'), Accept: 'application/json' }
  });
  var j = JSON.parse(res.getContentText() || '{}');
  if (!j.redirect_url) throw new Error('Payment gateway menolak transaksi: ' + ((j.error_messages || []).join(', ') || res.getResponseCode()));
  return j;
}
/** Status dari Midtrans (tarik/poll; tidak butuh webhook). */
function rposShopPgCheck_(o, force) {
  var S = rposSettings_();
  if (!S.midtransServerKey || o.payMethod !== 'PG' || o.status !== 'NEW') return o;
  if (!force && o.pgCheckedAt && Date.now() - new Date(o.pgCheckedAt).getTime() < 60000) return o;
  o.pgCheckedAt = rposNow_();
  try {
    var res = UrlFetchApp.fetch(rposMidtransBase_(S, true) + '/v2/' + encodeURIComponent(o.orderNo) + '/status', { headers: { Authorization: 'Basic ' + Utilities.base64Encode(S.midtransServerKey + ':'), Accept: 'application/json' }, muteHttpExceptions: true });
    var j = JSON.parse(res.getContentText() || '{}');
    var ts = j.transaction_status;
    if ((ts === 'settlement' || (ts === 'capture' && j.fraud_status !== 'challenge')) && Math.round(rposNum_(j.gross_amount)) === rposNum_(o.grandTotal)) {
      o.status = 'PAID'; o.payStatus = 'PAID'; o.paidAt = rposNow_(); o.platformFee = Math.round(rposNum_(o.grandTotal) * rposNum_(S.shopPgFeePct) / 100);
      rposShopHist_(o, 'PAID', 'Midtrans', 'Pembayaran diterima (' + (j.payment_type || 'online') + ')');
    } else if (['expire', 'cancel', 'deny'].indexOf(ts) >= 0) {
      rposShopCancel_(o, 'Midtrans', 'Pembayaran ' + ts);
      return o;
    }
  } catch (e) { }
  rposUpdate_('ShopOrders', o);
  return o;
}

/* ===================== Admin: daftar & aksi pesanan ===================== */
function rposShopAdmin_(user, perm) {
  rposLicenseCheckFeature_('shop');
  rposRequire_(user, perm || 'shop.view');
}
function rposShopExpireOne_(o) {
  if (o.status === 'NEW' && o.expiresAt && !o.paidAt && new Date(o.expiresAt).getTime() < Date.now()) {
    if (rposAttachIndex_([o.orderNo], false)[o.orderNo]) return false;     // sudah unggah bukti: tunggu verifikasi
    rposShopCancel_(o, 'Sistem', 'Batas waktu pembayaran habis');
    return true;
  }
  return false;
}
function rposShopCancel_(o, by, reason) {
  o.status = 'CANCELLED'; o.cancelledAt = rposNow_(); o.cancelReason = rposStr_(reason, 200); o.updatedAt = rposNow_();
  rposShopHist_(o, 'CANCELLED', by, reason);
  if (o.voucherCode) {
    var v = rposRows_('ShopVouchers').filter(function (x) { return String(x.code).toUpperCase() === String(o.voucherCode).toUpperCase(); })[0];
    if (v && rposNum_(v.used) > 0) { v.used = rposNum_(v.used) - 1; rposUpdate_('ShopVouchers', v); }
  }
  rposUpdate_('ShopOrders', o);
}
function rposShopOrders_(user, p) {
  rposShopAdmin_(user);
  var ids = rposOutletIds_(user);
  var rows = rposRows_('ShopOrders').filter(function (o) { return !o.outletId || ids.indexOf(o.outletId) >= 0; });
  rows.forEach(function (o) { if (o.status === 'NEW') rposShopExpireOne_(o); });
  var counts = {}; rows.forEach(function (o) { counts[o.status] = (counts[o.status] || 0) + 1; });
  var q = String(p.q || '').toLowerCase();
  var list = rows.filter(function (o) {
    if (p.status && p.status !== 'ALL' && o.status !== p.status) return false;
    if (p.channel && p.channel !== 'ALL' && o.channel !== p.channel) return false;
    if (p.from && rposDateOf_(o.createdAt) < p.from) return false;
    if (p.to && rposDateOf_(o.createdAt) > p.to) return false;
    if (q && (o.orderNo + ' ' + o.customerName + ' ' + o.phone + ' ' + o.extId + ' ' + o.awb).toLowerCase().indexOf(q) < 0) return false;
    return true;
  }).reverse().slice(0, 300).map(function (o) {
    var c = rposClean_(o); delete c.accessKey; c.items = rposShopItems_(o); c.history = rposJson_(o.history, []); return c;
  });
  var proofs = rposAttachIndex_(list.map(function (o) { return o.orderNo; }), false);
  list.forEach(function (o) { o.proofs = (proofs[o.orderNo] || []).length; });
  var unread = 0; rposRows_('ShopChats').forEach(function (m) { if (m.sender === 'CUST' && !rposBool_(m.readStore)) unread++; });
  var tickets = rposRows_('ShopTickets').filter(function (t) { return ['OPEN', 'PROCESS'].indexOf(t.status) >= 0; }).length;
  return { orders: list, counts: counts, unreadChats: unread, openTickets: tickets, enabled: rposBool_(rposSettings_().shopEnabled) };
}
function rposShopOrderGet_(user, p) {
  rposShopAdmin_(user);
  var o = rposFind_('ShopOrders', 'id', p.id) || rposFind_('ShopOrders', 'orderNo', p.orderNo);
  if (!o) throw new Error('Pesanan tidak ditemukan.');
  if (o.outletId) rposRequireOutlet_(user, o.outletId);
  var c = rposClean_(o); c.items = rposShopItems_(o); c.history = rposJson_(o.history, []);
  c.trackUrl = rposShopTrackUrl_(o);
  c.proofs = rposAttachIndex_([o.orderNo], true)[o.orderNo] || [];
  c.tickets = rposRows_('ShopTickets').filter(function (t) { return t.orderNo === o.orderNo; }).map(rposClean_);
  c.chat = rposShopThread_('O:' + o.orderNo, 'STORE');
  if (!rposCan_(user, 'shop.manage')) delete c.accessKey;
  return c;
}
function rposShopTrackUrl_(o) {
  var base = String(rposSettings_().shopPublicUrl || '').replace(/[?#].*$/, '');
  if (!base) { try { base = ScriptApp.getService().getUrl(); } catch (e) { } }
  return base ? base + '?toko=1#pesanan/' + o.orderNo + '/' + o.accessKey : '';
}

/**
 * Aksi admin. act: verify | process | ship | done | cancel | codSettle | note | reject
 *  verify  : bukti bayar cocok → PAID
 *  process : PAID/COD/ambil-di-toko → PROCESSING (stok keluar + jurnal penjualan)
 *  ship    : PROCESSING → SHIPPED (no. resi)
 *  done    : SHIPPED / PROCESSING (ambil di toko) → DONE (komisi afiliasi diakui)
 *  cancel  : sebelum dikemas → CANCELLED; sesudah dikemas → VOID (stok kembali, jurnal pembalik)
 */
function rposShopAction_(user, p) {
  rposShopAdmin_(user, ['ship', 'process', 'done', 'note'].indexOf(p.act) >= 0 ? 'shop.fulfil' : 'shop.manage');
  return rposWithLock_(function () {
    var o = rposFind_('ShopOrders', 'id', p.id);
    if (!o) throw new Error('Pesanan tidak ditemukan.');
    if (o.outletId) rposRequireOutlet_(user, o.outletId);
    var S = rposSettings_(), act = p.act, note = rposStr_(p.note, 200);
    var need = function (list) { if (list.indexOf(o.status) < 0) throw new Error('Aksi ini tidak berlaku untuk pesanan berstatus "' + (RPOS_SHOP_STATUS[o.status] || o.status) + '".'); };
    if (act === 'verify') {
      need(['NEW']);
      if (['TRANSFER', 'QRIS', 'PG'].indexOf(o.payMethod) < 0) throw new Error('Metode bayar ini tidak perlu verifikasi.');
      o.status = 'PAID'; o.payStatus = 'PAID'; o.paidAt = rposNow_();
      if (o.payMethod === 'PG' && !rposNum_(o.platformFee)) o.platformFee = Math.round(rposNum_(o.grandTotal) * rposNum_(S.shopPgFeePct) / 100);
      rposShopHist_(o, 'PAID', user.fullName, note || 'Pembayaran terverifikasi' + (rposNum_(o.uniqueCode) ? ' (Rp' + rposNum_(o.payTotal).toLocaleString('id-ID') + ')' : ''));
    } else if (act === 'process') {
      if (o.status === 'NEW' && ['COD', 'PICKUP_CASH'].indexOf(o.payMethod) < 0 && o.channel === 'WEB') throw new Error('Pesanan belum dibayar. Verifikasi pembayaran dulu.');
      need(['NEW', 'PAID']);
      rposShopPostSale_(user, o);
      o.status = 'PROCESSING'; o.processedAt = rposNow_();
      rposShopHist_(o, 'PROCESSING', user.fullName, note || 'Pesanan dikemas · stok keluar ' + o.receiptNo);
    } else if (act === 'ship') {
      need(['PROCESSING']);
      if (o.shipMethod === 'PICKUP') throw new Error('Pesanan ambil di toko: gunakan "Selesai" saat diambil pembeli.');
      var awb = rposStr_(p.awb, 40);
      if (o.shipMethod === 'COURIER' && !awb) throw new Error('Isi nomor resi pengiriman.');
      o.awb = awb; if (p.courier) o.courier = rposStr_(p.courier, 40);
      o.status = 'SHIPPED'; o.shippedAt = rposNow_();
      rposShopHist_(o, 'SHIPPED', user.fullName, (o.courier || '') + (awb ? ' · resi ' + awb : '') + (note ? ' · ' + note : ''));
    } else if (act === 'done') {
      need(o.shipMethod === 'PICKUP' ? ['PROCESSING', 'SHIPPED'] : ['SHIPPED']);
      o.status = 'DONE'; o.doneAt = rposNow_();
      if (o.payMethod === 'PICKUP_CASH' || o.payMethod === 'COD') o.payStatus = 'PAID';
      rposShopAffAccrue_(o, S);
      rposShopHist_(o, 'DONE', user.fullName, note || (o.shipMethod === 'PICKUP' ? 'Diambil pembeli' : 'Pesanan diterima'));
    } else if (act === 'codSettle') {
      if (o.payMethod !== 'COD' || !o.saleId || rposBool_(o.codSettled)) throw new Error('Tidak ada dana COD yang menunggu.');
      var into = p.account === '1010' ? '1010' : '1020';
      var amt = rposNum_(o.grandTotal) - Math.round(rposNum_(p.fee));
      var lines = [{ a: into, d: amt }, { a: '1080', c: rposNum_(o.grandTotal) }];
      if (rposNum_(p.fee) > 0) lines.push({ a: '6070', d: Math.round(rposNum_(p.fee)), m: 'Potongan COD kurir' });
      rposJournal_(o.outletId, 'COD_SETTLE', o.orderNo, lines, 'Setoran COD ' + o.orderNo);
      o.codSettled = true;
      rposShopHist_(o, o.status, user.fullName, 'Dana COD diterima Rp' + amt.toLocaleString('id-ID'));
    } else if (act === 'cancel') {
      need(['NEW', 'PAID', 'PROCESSING']);
      var reason = note || 'Dibatalkan penjual';
      if (o.saleId) {
        var sale = rposShopSaleOf_(o);
        rposReverse_(user, sale, sale.items.map(function (i) { return { productId: i.productId, qty: rposNum_(i.qty) }; }), { type: 'VOID', reason: reason, restock: true, approver: user.fullName + ' (toko online)' });
      }
      rposShopCancel_(o, user.fullName, reason + (o.paidAt ? ' — dana Rp' + rposNum_(o.payTotal).toLocaleString('id-ID') + ' perlu dikembalikan ke pembeli' : ''));
      return rposShopOrderGet_(user, { id: o.id });
    } else if (act === 'note') {
      rposShopHist_(o, o.status, user.fullName, note);
    } else throw new Error('Aksi tidak dikenal.');
    o.updatedAt = rposNow_();
    rposUpdate_('ShopOrders', o);
    rposAudit_('TRANSACTION', act === 'cancel' ? 'WARNING' : 'INFO', 'PESANAN_' + act.toUpperCase(), user, o.outletId, o.orderNo, (RPOS_SHOP_STATUS[o.status] || o.status) + (note ? ' — ' + note : ''), rposNum_(o.grandTotal));
    return rposShopOrderGet_(user, { id: o.id });
  });
}

/** Pesanan → penjualan (stok keluar, HPP, jurnal). Dipakai web & marketplace. Idempoten per pesanan. */
function rposShopPostSale_(user, o) {
  if (o.saleId) return;
  var S = rposSettings_(), pm = rposProductMap_(), outlet = rposFind_('Outlets', 'id', o.outletId);
  if (!outlet) throw new Error('Outlet pesanan tidak ditemukan.');
  var items = rposShopItems_(o);
  var unknown = items.filter(function (i) { return !pm[i.productId]; });
  if (unknown.length) throw new Error('SKU belum dipetakan ke produk: ' + unknown.map(function (i) { return i.sku || i.name; }).join(', ') + '. Petakan di Toko Online › Kanal.');
  if (!rposBool_(S.allowNegativeStock)) {
    items.forEach(function (i) {
      var have = rposStockQty_(o.outletId, i.productId);
      if (have < rposNum_(i.qty)) throw new Error('Stok ' + i.name + ' tinggal ' + have + ' di ' + outlet.name + '. Tambah stok atau aktifkan stok minus.');
    });
  }
  var createdAt = rposNow_(), date = rposDateOf_(createdAt);
  var subtotal = rposNum_(o.subtotal), disc = rposNum_(o.discount);
  var taxTotal = rposNum_(o.taxTotal);
  var exclusive = S.taxMode === 'EXCLUSIVE';
  var goods = subtotal - disc + (exclusive ? taxTotal : 0);
  var shipNet = rposNum_(o.shipCost) - rposNum_(o.shipDiscount), codFee = rposNum_(o.codFee);
  var payMethod = o.channel !== 'WEB' ? 'MARKETPLACE' : ({ TRANSFER: 'TRANSFER', QRIS: 'QRIS', PG: 'PG', COD: 'COD', PICKUP_CASH: 'CASH' }[o.payMethod] || 'TRANSFER');
  var receiptNo = o.orderNo, cogs = 0;
  var itemRows = items.map(function (i) {
    var prod = pm[i.productId], qty = rposNum_(i.qty), gross = rposNum_(i.price) * qty;
    var share = subtotal > 0 ? Math.round(disc * gross / subtotal) : 0;
    rposMoveStock_(o.outletId, prod, -qty, 'SALE', 'ONLINE', receiptNo, user, 'Pesanan ' + (RPOS_SHOP_CHANNELS[o.channel] || o.channel) + ' ' + receiptNo, prod.cost);
    cogs += Math.round(qty * rposNum_(prod.cost));
    return { saleId: 'SO-' + o.id, receiptNo: receiptNo, date: date, outletId: o.outletId, productId: prod.id, sku: prod.sku, name: prod.name, unit: prod.unit, qty: qty,
      unitPrice: rposNum_(i.price), originalPrice: rposNum_(i.price), isCustom: false, customReason: '', discAuto: share, discManual: 0, subtotal: gross - share,
      unitCost: Math.round(rposNum_(prod.cost)), approvedBy: '', returnedQty: 0, syncedAt: rposNow_() };
  });
  var sale = {
    id: 'SO-' + o.id, receiptNo: receiptNo, outletId: o.outletId, shiftId: '', register: o.channel, cashierId: user.id, cashierName: user.fullName,
    customerId: o.customerId || '', customerName: o.customerName, createdAt: createdAt, date: date,
    grossSubtotal: subtotal, discountTotal: disc, taxBase: goods - taxTotal, taxTotal: taxTotal, rounding: 0, grandTotal: goods, paidTotal: goods, change: 0, cogsTotal: cogs,
    payMethods: payMethod, payments: [{ method: payMethod, amount: goods, ref: o.extId || o.orderNo }], promos: o.voucherCode ? [{ name: 'Voucher ' + o.voucherCode, amount: disc }] : [],
    status: 'COMPLETED', offline: false, syncedAt: rposNow_(), syncedBy: user.fullName, notes: (RPOS_SHOP_CHANNELS[o.channel] || o.channel) + ' ' + (o.extId || o.orderNo),
    flags: '', pointsEarned: 0, pointsUsed: 0, refundTotal: 0, channel: o.channel, orderNo: o.orderNo
  };
  var acct = RPOS_PAY_ACCOUNT[payMethod];
  var lines = [{ a: acct, d: goods + shipNet + codFee, m: (RPOS_SHOP_CHANNELS[o.channel] || o.channel) + ' · ' + (RPOS_PAY_LABEL[payMethod] || payMethod) }];
  lines.push({ a: '4010', c: goods - taxTotal });
  if (taxTotal) lines.push({ a: '2010', c: taxTotal });
  if (shipNet + codFee) lines.push({ a: '4030', c: shipNet + codFee, m: 'Ongkir/biaya COD ' + receiptNo });
  rposJournal_(o.outletId, 'SALE', receiptNo, lines, 'Penjualan online ' + receiptNo, createdAt);
  if (cogs) rposJournal_(o.outletId, 'SALE', receiptNo, [{ a: '5010', d: cogs }, { a: '1050', c: cogs }], 'HPP ' + receiptNo, createdAt);
  var fee = Math.round(rposNum_(o.platformFee));
  if (fee) rposJournal_(o.outletId, 'SALE', receiptNo, [{ a: '6070', d: fee }, { a: acct, c: fee }], 'Biaya ' + (o.channel === 'WEB' ? 'payment gateway' : 'admin ' + (RPOS_SHOP_CHANNELS[o.channel] || o.channel)) + ' ' + receiptNo, createdAt);
  rposInsert_('Sales', sale);
  rposInsert_('SaleItems', itemRows);
  CacheService.getScriptCache().put('sale:' + sale.id, '1', 21600);
  if (o.customerId) {
    var cust = rposFind_('Customers', 'id', o.customerId);
    if (cust) { cust.totalSpent = rposNum_(cust.totalSpent) + goods; cust.visits = rposNum_(cust.visits) + 1; cust.lastVisit = createdAt; rposUpdate_('Customers', cust); }
  }
  o.saleId = sale.id; o.receiptNo = receiptNo; o.netTotal = goods + shipNet + codFee - fee;
}
function rposShopSaleOf_(o) {
  var sale = rposRecentRows_('Sales', function (r) { return r.id === o.saleId; }, rposStopBefore_(rposDateOf_(o.processedAt || o.createdAt)))[0];
  if (!sale) throw new Error('Data penjualan pesanan ini tidak ditemukan (mungkin sudah diarsip).');
  sale.payments = rposJson_(sale.payments, []);
  sale.items = rposRecentRows_('SaleItems', function (r) { return r.saleId === sale.id; }, rposStopBefore_(rposDateOf_(sale.syncedAt || sale.createdAt)));
  return sale;
}
function rposShopAffAccrue_(o, S) {
  if (!o.affiliateCode || rposNum_(o.affiliateFee)) return;
  var a = rposFind_('ShopAffiliates', 'code', o.affiliateCode);
  if (!a || !rposBool_(a.active)) return;
  var base = rposNum_(o.subtotal) - rposNum_(o.discount);
  var fee = Math.round(base * (rposNum_(a.rate) || rposNum_(S.shopAffRate)) / 100);
  if (fee <= 0) return;
  o.affiliateFee = fee;
  a.sales = rposNum_(a.sales) + base; a.commission = rposNum_(a.commission) + fee;
  rposUpdate_('ShopAffiliates', a);
  rposJournal_(o.outletId, 'AFFILIATE', o.orderNo, [{ a: '6080', d: fee }, { a: '2060', c: fee }], 'Komisi afiliasi ' + a.code + ' ' + o.orderNo);
}

/* ===================== Admin: tiket komplain/retur ===================== */
function rposShopTickets_(user, p) {
  rposShopAdmin_(user);
  var st = p.status || 'OPEN';
  return rposRows_('ShopTickets').filter(function (t) { return st === 'ALL' || (st === 'OPEN' ? ['OPEN', 'PROCESS'].indexOf(t.status) >= 0 : t.status === st); })
    .reverse().slice(0, 200).map(function (t) {
      var c = rposClean_(t); c.items = rposJson_(t.items, []);
      var o = rposFind_('ShopOrders', 'orderNo', t.orderNo); c.customerName = o ? o.customerName : ''; c.phone = o ? o.phone : ''; c.orderId = o ? o.id : '';
      c.photos = rposAttachIndex_([t.ticketNo], true)[t.ticketNo] || [];
      c.reasonLabel = RPOS_TICKET_REASON[t.reason] || t.reason;
      return c;
    });
}
/** act: process | approve (retur/refund → jurnal pembalik & stok) | reject | close */
function rposShopTicketAction_(user, p) {
  rposShopAdmin_(user, 'shop.manage');
  return rposWithLock_(function () {
    var t = rposFind_('ShopTickets', 'id', p.id);
    if (!t) throw new Error('Tiket tidak ditemukan.');
    var o = rposFind_('ShopOrders', 'orderNo', t.orderNo);
    var msg = rposStr_(p.note, 500);
    if (p.act === 'process') t.status = 'PROCESS';
    else if (p.act === 'reject') { if (!msg) throw new Error('Tuliskan alasan penolakan.'); t.status = 'REJECTED'; t.resolution = msg; }
    else if (p.act === 'close') { t.status = 'CLOSED'; t.resolution = msg || t.resolution || 'Selesai'; }
    else if (p.act === 'approve') {
      if (['OPEN', 'PROCESS'].indexOf(t.status) < 0) throw new Error('Tiket sudah ditutup.');
      if (t.type === 'KOMPLAIN') { t.status = 'CLOSED'; t.resolution = msg || 'Komplain diselesaikan'; }
      else {
        if (!o || !o.saleId) throw new Error('Pesanan belum tercatat sebagai penjualan.');
        var sale = rposShopSaleOf_(o);
        var lines = (p.items && p.items.length ? p.items : rposJson_(t.items, [])).map(function (i) { return { productId: i.productId, qty: rposNum_(i.qty) }; });
        var refundMethod = { TRANSFER: 'TRANSFER', QRIS: 'TRANSFER', PG: 'PG', COD: 'TRANSFER', PICKUP_CASH: 'CASH' }[o.payMethod] || (o.channel !== 'WEB' ? 'MARKETPLACE' : 'TRANSFER');
        var r = rposReverse_(user, sale, lines, { type: 'RETURN', reason: RPOS_TICKET_REASON[t.reason] + ' (' + t.ticketNo + ')', restock: t.type === 'RETUR' && p.restock !== false, approver: user.fullName + ' (toko online)', refundMethod: refundMethod });
        t.refund = r.refund; t.returnNo = r.returnNo; t.status = 'APPROVED';
        t.resolution = msg || (t.type === 'RETUR' ? 'Retur disetujui' : 'Refund disetujui') + ' — Rp' + rposNum_(r.refund).toLocaleString('id-ID');
        if (r.status === 'REFUNDED') { o.status = 'RETURNED'; rposShopHist_(o, 'RETURNED', user.fullName, t.resolution); }
        else rposShopHist_(o, o.status, user.fullName, t.resolution);
        o.updatedAt = rposNow_(); rposUpdate_('ShopOrders', o);
      }
    } else throw new Error('Aksi tidak dikenal.');
    t.handledBy = user.fullName; t.updatedAt = rposNow_();
    rposUpdate_('ShopTickets', t);
    if (o && (msg || p.act !== 'process')) rposShopChatAdd_('O:' + o.orderNo, o.orderNo, 'STORE', user.fullName, '', '[' + t.ticketNo + '] ' + ({ process: 'Sedang kami proses', approve: 'Disetujui', reject: 'Ditolak', close: 'Ditutup' }[p.act]) + (t.resolution ? ': ' + t.resolution : ''), '');
    rposAudit_('TRANSACTION', p.act === 'approve' ? 'WARNING' : 'INFO', 'TIKET_' + p.act.toUpperCase(), user, o ? o.outletId : '', t.ticketNo, t.resolution || p.act, rposNum_(t.refund));
    return rposClean_(t);
  });
}

/* ===================== Admin: voucher, afiliasi, ulasan ===================== */
function rposShopVouchers_(user) { rposShopAdmin_(user); return rposRows_('ShopVouchers').map(rposClean_); }
function rposShopVoucherSave_(user, p) {
  rposShopAdmin_(user, 'shop.manage');
  var code = String(p.code || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (code.length < 3 || code.length > 20) throw new Error('Kode voucher 3–20 huruf/angka.');
  if (['PCT', 'AMT', 'SHIP'].indexOf(p.type) < 0) throw new Error('Jenis voucher tidak dikenal.');
  var val = rposNum_(p.value);
  if (val <= 0 || (p.type === 'PCT' && val > 90)) throw new Error('Nilai voucher tidak wajar.');
  var dup = rposRows_('ShopVouchers').filter(function (v) { return String(v.code).toUpperCase() === code && v.id !== p.id; })[0];
  if (dup) throw new Error('Kode voucher sudah ada.');
  var v = p.id ? rposFind_('ShopVouchers', 'id', p.id) : null, isNew = !v;
  if (!v) v = { id: rposId_('VCR'), used: 0, createdAt: rposNow_() };
  v.code = code; v.name = rposStr_(p.name, 80) || code; v.type = p.type; v.value = val; v.maxDisc = Math.max(0, rposNum_(p.maxDisc)); v.minOrder = Math.max(0, rposNum_(p.minOrder));
  v.quota = Math.max(0, Math.floor(rposNum_(p.quota))); v.perPhone = Math.max(0, Math.floor(rposNum_(p.perPhone)));
  v.start = /^\d{4}-\d{2}-\d{2}$/.test(String(p.start || '')) ? p.start : ''; v.end = /^\d{4}-\d{2}-\d{2}$/.test(String(p.end || '')) ? p.end : '';
  v.active = p.active !== false; v.public = !!p.public;
  if (isNew) rposInsert_('ShopVouchers', v); else rposUpdate_('ShopVouchers', v);
  rposAudit_('SYSTEM', 'INFO', isNew ? 'VOUCHER_DIBUAT' : 'VOUCHER_DIUBAH', user, '', code, v.name + ' ' + v.type + ' ' + val, 0);
  return rposShopVouchers_(user);
}
function rposShopAffiliates_(user) { rposShopAdmin_(user); return rposRows_('ShopAffiliates').map(function (a) { var c = rposClean_(a); c.owed = rposNum_(a.commission) - rposNum_(a.paid); return c; }); }
function rposShopAffSave_(user, p) {
  rposShopAdmin_(user, 'shop.manage');
  var code = String(p.code || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (code.length < 3 || code.length > 16) throw new Error('Kode afiliasi 3–16 huruf/angka.');
  var dup = rposRows_('ShopAffiliates').filter(function (a) { return a.code === code && a.id !== p.id; })[0];
  if (dup) throw new Error('Kode afiliasi sudah dipakai.');
  var rate = rposNum_(p.rate);
  if (rate < 0 || rate > 50) throw new Error('Komisi 0–50%.');
  var a = p.id ? rposFind_('ShopAffiliates', 'id', p.id) : null, isNew = !a;
  if (!a) a = { id: rposId_('AFF'), clicks: 0, orders: 0, sales: 0, commission: 0, paid: 0, createdAt: rposNow_() };
  a.code = code; a.name = rposStr_(p.name, 80); a.phone = rposStr_(p.phone, 20); a.rate = rate; a.bank = rposStr_(p.bank, 120); a.active = p.active !== false;
  if (!a.name) throw new Error('Nama afiliasi wajib.');
  if (isNew) rposInsert_('ShopAffiliates', a); else rposUpdate_('ShopAffiliates', a);
  rposAudit_('SYSTEM', 'INFO', isNew ? 'AFILIASI_DIBUAT' : 'AFILIASI_DIUBAH', user, '', code, a.name + ' ' + rate + '%', 0);
  return rposShopAffiliates_(user);
}
function rposShopAffPay_(user, p) {
  rposShopAdmin_(user, 'shop.manage');
  var a = rposFind_('ShopAffiliates', 'id', p.id);
  if (!a) throw new Error('Afiliasi tidak ditemukan.');
  var owed = rposNum_(a.commission) - rposNum_(a.paid), amt = Math.round(rposNum_(p.amount) || owed);
  if (amt <= 0 || amt > owed) throw new Error('Nominal pembayaran komisi tidak valid (terutang Rp' + owed.toLocaleString('id-ID') + ').');
  var acct = p.account === '1010' ? '1010' : '1020';
  rposJournal_(rposShopOutlet_().id, 'AFFILIATE_PAY', a.code, [{ a: '2060', d: amt }, { a: acct, c: amt }], 'Bayar komisi afiliasi ' + a.name);
  a.paid = rposNum_(a.paid) + amt; rposUpdate_('ShopAffiliates', a);
  rposAudit_('TRANSACTION', 'INFO', 'KOMISI_AFILIASI_DIBAYAR', user, '', a.code, a.name + ' Rp' + amt, amt);
  return rposShopAffiliates_(user);
}
function rposShopReviewsAdmin_(user, p) {
  rposShopAdmin_(user);
  if (p.id) {
    rposRequire_(user, 'shop.manage');
    var r = rposFind_('ShopReviews', 'id', p.id);
    if (!r) throw new Error('Ulasan tidak ditemukan.');
    if (p.visible !== undefined) r.visible = !!p.visible;
    if (p.reply !== undefined) r.reply = rposStr_(p.reply, 300);
    rposUpdate_('ShopReviews', r);
  }
  var pm = rposProductMap_();
  return rposRows_('ShopReviews').reverse().slice(0, 300).map(function (r) { var c = rposClean_(r); c.productName = pm[r.productId] ? pm[r.productId].name : r.productId; return c; });
}

/* ===================== Laporan kanal & pajak ===================== */
function rposShopReport_(user, p) {
  rposShopAdmin_(user, 'report.sales');
  var from = p.from || rposToday_().slice(0, 8) + '01', to = p.to || rposToday_();
  var S = rposSettings_(), ids = rposOutletIds_(user);
  var ch = {}, tot = { gross: 0, net: 0, tax: 0, refund: 0, trx: 0 };
  rposSalesInRange_(user, 'ALL', from, to).sales.forEach(function (s) {
    if (s.status === 'VOIDED') return;
    var k = s.channel || 'POS';
    var x = ch[k] = ch[k] || { channel: k, label: k === 'POS' ? 'Kasir toko' : (RPOS_SHOP_CHANNELS[k] || k), trx: 0, gross: 0, refund: 0, tax: 0, fee: 0, ship: 0, net: 0 };
    var g = rposNum_(s.grandTotal), r = rposNum_(s.refundTotal), taxR = g > 0 ? rposNum_(s.taxTotal) * (g - r) / g : 0;
    x.trx++; x.gross += g; x.refund += r; x.tax += Math.round(taxR);
    tot.trx++; tot.gross += g; tot.refund += r; tot.tax += Math.round(taxR);
  });
  rposRows_('ShopOrders').forEach(function (o) {
    if (!o.saleId || ids.indexOf(o.outletId) < 0) return;
    var d = rposDateOf_(o.processedAt || o.createdAt);
    if (d < from || d > to) return;
    var x = ch[o.channel]; if (!x) return;
    x.fee += rposNum_(o.platformFee) + rposNum_(o.affiliateFee); x.ship += rposNum_(o.shipCost) - rposNum_(o.shipDiscount) + rposNum_(o.codFee);
  });
  var rows = Object.keys(ch).map(function (k) { var x = ch[k]; x.net = x.gross - x.refund - x.fee; return x; }).sort(function (a, b) { return b.gross - a.gross; });
  var omzet = tot.gross - tot.refund;
  var affOwed = rposRows_('ShopAffiliates').reduce(function (a, x) { return a + rposNum_(x.commission) - rposNum_(x.paid); }, 0);
  return {
    from: from, to: to, channels: rows,
    tax: { omzetBruto: omzet, ppnKeluaran: tot.tax, pphFinalRate: rposNum_(S.pphFinalRate), pphFinal: Math.round(omzet * rposNum_(S.pphFinalRate) / 100),
      biayaPlatform: rows.reduce(function (a, x) { return a + x.fee; }, 0), pendapatanOngkir: rows.reduce(function (a, x) { return a + x.ship; }, 0), komisiAfiliasiTerutang: affOwed },
    note: 'Estimasi untuk perencanaan. PPh Final memakai tarif di Pengaturan (umumnya 0,5% untuk UMKM yang memenuhi syarat) — sesuaikan dengan ketentuan & konsultan pajak Anda.'
  };
}

/* ===================== Pengaturan toko & pemicu ===================== */
var RPOS_SHOP_SETTING_KEYS = ['shopEnabled', 'shopName', 'shopTagline', 'shopNotice', 'shopOutletId', 'shopWa', 'shopMinOrder', 'shopPolicy', 'shopPickup', 'shopLocal', 'shopLocalBase', 'shopLocalPerKm', 'shopLocalMaxKm',
  'shopCourier', 'shopShipTable', 'shopShipDefaultKg', 'shopFreeShipMin', 'shopOriginPostal', 'biteshipKey', 'biteshipCouriers', 'shopTransfer', 'shopBanks', 'shopUniqueCode', 'shopQris', 'shopCod', 'shopCodFeePct',
  'shopCodMax', 'shopPg', 'midtransServerKey', 'midtransProd', 'shopPgFeePct', 'shopPayHours', 'shopAffEnabled', 'shopAffRate', 'shopAffDays', 'shopReturnDays', 'shopReviews', 'shopChat', 'pphFinalRate', 'mapTiles', 'shopPublicUrl'];
function rposShopSettingsSave_(user, p) {
  rposLicenseCheckFeature_('shop');
  rposRequire_(user, 'settings.manage');
  var d = {};
  RPOS_SHOP_SETTING_KEYS.forEach(function (k) { if (k in p) d[k] = p[k]; });
  if (d.shopOutletId && !rposFind_('Outlets', 'id', d.shopOutletId)) throw new Error('Outlet pelayan toko online tidak ditemukan.');
  if ('shopCodFeePct' in d && (rposNum_(d.shopCodFeePct) < 0 || rposNum_(d.shopCodFeePct) > 10)) throw new Error('Biaya COD 0–10%.');
  if ('pphFinalRate' in d && (rposNum_(d.pphFinalRate) < 0 || rposNum_(d.pphFinalRate) > 5)) throw new Error('Tarif PPh Final 0–5%.');
  if ('shopShipTable' in d) String(d.shopShipTable).split(/\n/).forEach(function (l) { if (l.trim() && !/^[^;]+;\s*\d+\s*$/.test(l.trim())) throw new Error('Baris tarif "' + l + '" harus berformat: Nama kota/provinsi;tarif per kg'); });
  return rposSaveSettings_(user, d);
}
/** Pemicu tiap jam: kedaluwarsa pesanan, cek payment gateway, sinkron marketplace API. */
function rposShopHourly() {
  rposWithLock_(function () {
    if (!rposLicenseHas_('shop')) return;
    rposRows_('ShopOrders').forEach(function (o) {
      if (o.status !== 'NEW') return;
      if (o.payMethod === 'PG') rposShopPgCheck_(o, true); else rposShopExpireOne_(o);
    });
    if (typeof rposMpAutoSync_ === 'function') rposMpAutoSync_();
    rposFlushStock_(); rposFlushJournal_(); rposFlushAudit_();
  });
}
function rposShopInstallTrigger_() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'rposShopHourly') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('rposShopHourly').timeBased().everyHours(1).create();
}

/** Router publik (tanpa login). Semua aksi melewati pemeriksaan fitur & batas laju. */
function rposShopPublicRoute_(action, p) {
  var map = {
    'pub.home': function () { return rposShopHome_(); },
    'pub.thumbs': function () { return rposShopThumbs_(p); },
    'pub.photo': function () { return rposShopPhotoFull_(p); },
    'pub.outletThumbs': function () { return rposShopOutletThumbs_(p); },
    'pub.outletPhoto': function () { return rposOutletPhotoFull_(null, p); },
    'pub.reviews': function () { return rposShopProductReviews_(p); },
    'pub.quote': function () { rposShopOn_(); return rposShopQuote_(p); },
    'pub.checkout': function () { return rposShopCheckout_(p); },
    'pub.order': function () { return rposShopOrderPublic_(p); },
    'pub.cancel': function () { return rposShopCancelPublic_(p); },
    'pub.payProof': function () { return rposWithLock_(function () { return rposShopPayProof_(p); }); },
    'pub.chat': function () { return rposWithLock_(function () { return rposShopChatPublic_(p); }); },
    'pub.ticket': function () { return rposWithLock_(function () { return rposShopTicketPublic_(p); }); },
    'pub.review': function () { return rposWithLock_(function () { return rposShopReviewPublic_(p); }); },
    'pub.aff': function () { return rposShopAffClick_(p); }
  };
  if (!map[action]) throw new Error('Aksi tidak dikenal: ' + action);
  if (JSON.stringify(p || {}).length > 4200000) throw new Error('Data terlalu besar.');
  return map[action]();
}

/* ===== Market.gs ===== */
/**
 * Market.gs — Kanal marketplace: Shopee, Tokopedia, TikTok Shop, Lazada, Blibli, lainnya.
 *
 * Mode CSV (siap pakai untuk semua marketplace, tanpa izin API):
 *   • Impor file pesanan hasil ekspor Seller Center → pesanan + stok keluar + jurnal (biaya admin otomatis).
 *   • Ekspor stok per SKU untuk diunggah ke fitur "Ubah Massal / Mass Update" di Seller Center.
 * Mode API (beta, butuh akun partner resmi):
 *   • Shopee Open Platform v2 — tarik pesanan & dorong stok (item/model id dipetakan di Peta SKU).
 *   • TikTok Shop Partner API (juga untuk toko Tokopedia, karena Seller API Tokopedia telah digabung ke
 *     TikTok Shop Partner Center) — tarik pesanan. Stok lewat CSV.
 * Kredensial API disimpan di Script Properties (tidak tampil di Sheet, tidak dikirim ke browser).
 */
var RPOS_MP_LIST = ['SHOPEE', 'TOKOPEDIA', 'TIKTOK', 'LAZADA', 'BLIBLI', 'OTHER'];
var RPOS_MP_API = { SHOPEE: 'shopee', TOKOPEDIA: 'tts', TIKTOK: 'tts' };
var RPOS_MP_PREFIX = { SHOPEE: 'SHP', TOKOPEDIA: 'TKP', TIKTOK: 'TTS', LAZADA: 'LZD', BLIBLI: 'BLI', OTHER: 'MP' };
var RPOS_MP_DEFAULT_FEE = { SHOPEE: 8, TOKOPEDIA: 6.5, TIKTOK: 6.5, LAZADA: 7, BLIBLI: 6, OTHER: 0 };

function rposMpCfg_() {
  var all = rposJson_(rposSettings_().mpChannels, {}) || {};
  RPOS_MP_LIST.forEach(function (c) {
    all[c] = all[c] || {};
    var x = all[c];
    if (x.enabled === undefined) x.enabled = false;
    if (!x.mode) x.mode = 'CSV';
    if (x.feePct === undefined) x.feePct = RPOS_MP_DEFAULT_FEE[c];
    if (x.feeFixed === undefined) x.feeFixed = 0;
  });
  return all;
}
function rposMpSaveCfg_(all) { rposSetSetting_('mpChannels', JSON.stringify(all)); }
function rposMpCred_(ch) { return rposJson_(PropertiesService.getScriptProperties().getProperty('RPOS_MP_' + ch), {}) || {}; }
function rposMpSetCred_(ch, c) { PropertiesService.getScriptProperties().setProperty('RPOS_MP_' + ch, JSON.stringify(c)); }

function rposMpChannels_(user) {
  rposLicenseCheckFeature_('marketplace');
  rposRequire_(user, 'shop.view');
  var cfg = rposMpCfg_(), maps = {}, orders = {};
  rposRows_('ShopSkuMap').forEach(function (m) { maps[m.channel] = (maps[m.channel] || 0) + 1; });
  rposRows_('ShopOrders').forEach(function (o) { if (o.channel !== 'WEB') orders[o.channel] = (orders[o.channel] || 0) + 1; });
  return RPOS_MP_LIST.map(function (c) {
    var x = cfg[c], cr = rposMpCred_(c);
    return {
      channel: c, label: RPOS_SHOP_CHANNELS[c], enabled: !!x.enabled, mode: x.mode, feePct: rposNum_(x.feePct), feeFixed: rposNum_(x.feeFixed), outletId: x.outletId || '',
      api: RPOS_MP_API[c] || '', lastSync: x.lastSync || '', lastResult: x.lastResult || '', skuMaps: maps[c] || 0, orders: orders[c] || 0,
      cred: { partnerId: cr.partnerId || cr.appKey || '', shopId: cr.shopId || '', hasSecret: !!(cr.partnerKey || cr.appSecret), connected: !!cr.accessToken, expireAt: cr.expireAt || '', shopName: cr.shopName || '' }
    };
  });
}

function rposMpSave_(user, p) {
  rposLicenseCheckFeature_('marketplace');
  rposRequire_(user, 'market.manage');
  var c = String(p.channel || '');
  if (RPOS_MP_LIST.indexOf(c) < 0) throw new Error('Kanal tidak dikenal.');
  var all = rposMpCfg_(), x = all[c];
  if ('enabled' in p) x.enabled = !!p.enabled;
  if (p.mode) { if (p.mode === 'API' && !RPOS_MP_API[c]) throw new Error(RPOS_SHOP_CHANNELS[c] + ' belum mendukung API di aplikasi ini — gunakan mode CSV.'); x.mode = p.mode === 'API' ? 'API' : 'CSV'; }
  if ('feePct' in p) { var f = rposNum_(p.feePct); if (f < 0 || f > 30) throw new Error('Biaya admin 0–30%.'); x.feePct = f; }
  if ('feeFixed' in p) x.feeFixed = Math.max(0, Math.round(rposNum_(p.feeFixed)));
  if ('outletId' in p) { if (p.outletId && !rposFind_('Outlets', 'id', p.outletId)) throw new Error('Outlet tidak ditemukan.'); x.outletId = p.outletId || ''; }
  if (p.cred) {
    var cr = rposMpCred_(c);
    ['partnerId', 'partnerKey', 'shopId', 'appKey', 'appSecret'].forEach(function (k) {
      var v = p.cred[k];
      if (v !== undefined && v !== '' && v !== '••••') cr[k] = rposStr_(v, 200);
    });
    if (p.cred.disconnect) { delete cr.accessToken; delete cr.refreshToken; delete cr.expireAt; delete cr.shopCipher; }
    rposMpSetCred_(c, cr);
  }
  rposMpSaveCfg_(all);
  rposAudit_('SYSTEM', 'WARNING', 'KANAL_MARKETPLACE_DIUBAH', user, '', c, (x.enabled ? 'aktif' : 'nonaktif') + ' · ' + x.mode + ' · biaya ' + x.feePct + '%' + (p.cred ? ' · kredensial diperbarui' : ''), 0);
  return rposMpChannels_(user);
}

/* ---------- Pemetaan SKU marketplace ↔ produk ---------- */
function rposMpSkuMapList_(user, p) {
  rposLicenseCheckFeature_('marketplace');
  rposRequire_(user, 'shop.view');
  var pm = rposProductMap_();
  return rposRows_('ShopSkuMap').filter(function (m) { return !p.channel || m.channel === p.channel; }).map(function (m) {
    var c = rposClean_(m); c.productName = pm[m.productId] ? pm[m.productId].name : '(produk dihapus)'; c.sku = pm[m.productId] ? pm[m.productId].sku : ''; return c;
  });
}
function rposMpSkuSave_(user, p) {
  rposLicenseCheckFeature_('marketplace');
  rposRequire_(user, 'market.manage');
  var rows = p.rows || [p];
  rows.forEach(function (r) {
    if (RPOS_MP_LIST.indexOf(r.channel) < 0) throw new Error('Kanal tidak dikenal.');
    var ext = rposStr_(r.extSku, 80);
    if (!ext) throw new Error('SKU marketplace wajib diisi.');
    var ex = rposRows_('ShopSkuMap').filter(function (m) { return m.channel === r.channel && String(m.extSku) === ext; })[0];
    if (!r.productId) { if (ex) rposDeleteRow_('ShopSkuMap', ex); return; }
    if (!rposFind_('Products', 'id', r.productId)) throw new Error('Produk tidak ditemukan.');
    var row = ex || { id: rposId_('MAP'), channel: r.channel, extSku: ext };
    row.productId = r.productId; row.extItemId = rposStr_(r.extItemId, 40); row.extModelId = rposStr_(r.extModelId, 40); row.updatedAt = rposNow_();
    if (ex) rposUpdate_('ShopSkuMap', row); else rposInsert_('ShopSkuMap', row);
  });
  return rposMpSkuMapList_(user, { channel: rows[0].channel });
}
/** SKU marketplace → produk: peta SKU, lalu SKU produk, lalu barcode. */
function rposMpResolver_(channel) {
  var map = {}, bySku = {}, byBc = {};
  rposRows_('ShopSkuMap').forEach(function (m) { if (m.channel === channel) map[String(m.extSku).toUpperCase()] = m.productId; });
  rposRows_('Products').forEach(function (p) {
    bySku[String(p.sku).toUpperCase()] = p.id;
    [p.barcode].concat(String(p.barcodes || '').split(',')).forEach(function (b) { if (b) byBc[String(b).toUpperCase()] = p.id; });
  });
  return function (sku) { var k = String(sku || '').trim().toUpperCase(); return k ? (map[k] || bySku[k] || byBc[k] || '') : ''; };
}

/* ---------- Status marketplace → status pesanan ---------- */
function rposMpStatus_(raw) {
  var s = String(raw || '').toLowerCase().replace(/_/g, ' ');
  if (/batal|cancel/.test(s)) return 'CANCELLED';
  if (/retur|return|refund|pengembalian/.test(s)) return 'RETURNED';
  if (/selesai|complete|delivered|diterima|terkirim/.test(s)) return 'DONE';
  if (/(perlu|siap|akan|belum|menunggu)\s*(di)?kirim|to ship|ready to ship|awaiting shipment|awaiting fulfil|dikemas|diproses|processing/.test(s)) return 'PROCESSING';
  if (/dikirim|shipped|in transit|shipping|pengiriman|awaiting collection|sedang dikirim/.test(s)) return 'SHIPPED';
  if (/belum bayar|unpaid|menunggu pembayaran|pending payment|on hold/.test(s)) return 'NEW';
  return 'PROCESSING';     // perlu dikirim / siap dikirim / ready to ship / awaiting shipment / diproses / dikemas
}
var RPOS_SHOP_RANK = { NEW: 0, PAID: 1, PROCESSING: 2, SHIPPED: 3, DONE: 4, RETURNED: 5, CANCELLED: 5 };

/**
 * Impor pesanan (hasil parser CSV/Excel di browser, atau hasil tarik API).
 * orders: [{extId, status, createdAt, customerName, phone, address, city, postal, items:[{sku,name,qty,price}], platformFee, total, awb, courier, notes}]
 */
function rposMpImport_(user, p) {
  rposLicenseCheckFeature_('marketplace');
  rposRequire_(user, 'shop.manage');
  return rposMpUpsert_(user, String(p.channel || ''), p.orders || [], 'CSV');
}
function rposMpUpsert_(user, ch, orders, via) {
  if (RPOS_MP_LIST.indexOf(ch) < 0) throw new Error('Kanal tidak dikenal.');
  if (orders.length > 500) throw new Error('Maksimal 500 pesanan per impor. Pecah file Anda.');
  var cfg = rposMpCfg_()[ch], S = rposSettings_();
  var outletId = cfg.outletId || rposShopOutlet_(S).id;
  rposRequireOutlet_(user, outletId);
  var resolve = rposMpResolver_(ch), pm = rposProductMap_();
  var res = { channel: ch, created: 0, updated: 0, posted: 0, cancelled: 0, returned: 0, skipped: 0, unmapped: [], errors: [] };
  var existing = {};
  rposRows_('ShopOrders').forEach(function (o) { if (o.channel === ch && o.extId) existing[String(o.extId)] = o; });
  orders.forEach(function (n) {
    var extId = rposStr_(n.extId, 60);
    if (!extId) { res.skipped++; return; }
    try {
      var target = rposMpStatus_(n.status);
      var items = (n.items || []).map(function (i) {
        var pid = resolve(i.sku), prod = pid ? pm[pid] : null;
        if (!prod && res.unmapped.indexOf(String(i.sku || i.name)) < 0) res.unmapped.push(String(i.sku || i.name));
        return { productId: pid, sku: prod ? prod.sku : rposStr_(i.sku, 60), extSku: rposStr_(i.sku, 60), name: prod ? prod.name : rposStr_(i.name, 120), unit: prod ? prod.unit : 'PCS',
          qty: Math.max(0, rposNum_(i.qty)), price: Math.round(rposNum_(i.price)), subtotal: Math.round(rposNum_(i.price) * rposNum_(i.qty)), taxable: prod ? rposBool_(prod.taxable) : true };
      }).filter(function (i) { return i.qty > 0; });
      // satu baris per item di file ekspor: gabungkan SKU yang sama
      var merged = {}, list = [];
      items.forEach(function (i) { var k = i.extSku + '|' + i.price; if (merged[k]) { merged[k].qty += i.qty; merged[k].subtotal += i.subtotal; } else { merged[k] = i; list.push(i); } });
      var o = existing[extId], isNew = !o;
      if (isNew) {
        if (!list.length) { res.skipped++; return; }
        var subtotal = list.reduce(function (a, i) { return a + i.subtotal; }, 0);
        var total = Math.round(rposNum_(n.total)) || subtotal;
        var fee = n.platformFee !== undefined && n.platformFee !== '' && n.platformFee !== null ? Math.round(Math.abs(rposNum_(n.platformFee))) : Math.round(subtotal * rposNum_(cfg.feePct) / 100) + rposNum_(cfg.feeFixed);
        var rate = rposNum_(S.taxRate), taxOn = rposBool_(S.taxEnabled) && rposNum_(rate) > 0 && rposBool_((rposFind_('Outlets', 'id', outletId) || {}).isPkp);
        var taxable = list.filter(function (i) { return i.taxable; }).reduce(function (a, i) { return a + i.subtotal; }, 0);
        o = {
          id: rposId_('ORD'), orderNo: RPOS_MP_PREFIX[ch] + '-' + extId, channel: ch, extId: extId, outletId: outletId, status: 'PAID', payStatus: target === 'NEW' ? 'UNPAID' : 'PAID', payMethod: 'MARKETPLACE',
          customerId: '', customerName: rposStr_(n.customerName, 80) || 'Pembeli ' + RPOS_SHOP_CHANNELS[ch], phone: rposStr_(n.phone, 20), email: '', address: rposStr_(n.address, 300), city: rposStr_(n.city, 80), postal: rposStr_(n.postal, 10),
          lat: '', lng: '', notes: rposStr_(n.notes, 300), items: list, subtotal: subtotal, discount: 0, voucherCode: '', shipMethod: 'MARKETPLACE', courier: rposStr_(n.courier, 40), service: '',
          shipCost: 0, shipDiscount: 0, codFee: 0, taxTotal: taxOn ? Math.round(taxable * rate / (100 + rate)) : 0, grandTotal: subtotal, uniqueCode: 0, payTotal: total, affiliateCode: '', affiliateFee: 0,
          platformFee: fee, netTotal: subtotal - fee, weight: 0, awb: rposStr_(n.awb, 40), saleId: '', receiptNo: '', accessKey: rposShopKey_(), createdAt: rposMpDate_(n.createdAt) || rposNow_(),
          paidAt: target === 'NEW' ? '' : rposNow_(), processedAt: '', shippedAt: '', doneAt: '', cancelledAt: '', cancelReason: '', expiresAt: '', pgRef: '', pgUrl: '', pgCheckedAt: '', codSettled: false, history: [], updatedAt: rposNow_()
        };
        if (target === 'NEW') o.status = 'NEW';
        rposShopHist_(o, o.status, user.fullName, 'Diimpor dari ' + RPOS_SHOP_CHANNELS[ch] + ' (' + via + ') · status "' + rposStr_(n.status, 40) + '"');
        rposInsert_('ShopOrders', o);
        existing[extId] = o;
        res.created++;
      } else res.updated++;
      if (n.awb) o.awb = rposStr_(n.awb, 40);
      if (n.courier) o.courier = rposStr_(n.courier, 40);
      rposMpApply_(user, o, target, res, n.status);
      o.updatedAt = rposNow_();
      rposUpdate_('ShopOrders', o);
    } catch (e) { res.errors.push({ extId: extId, msg: e.message }); }
  });
  rposAudit_('TRANSACTION', res.errors.length ? 'WARNING' : 'INFO', 'IMPOR_MARKETPLACE', user, outletId, ch, via + ': ' + res.created + ' baru, ' + res.updated + ' diperbarui, ' + res.posted + ' stok keluar, ' + res.cancelled + ' batal' + (res.unmapped.length ? ', SKU belum terpetakan: ' + res.unmapped.slice(0, 10).join(', ') : ''), 0);
  var all = rposMpCfg_(); all[ch].lastSync = rposNow_(); all[ch].lastResult = via + ' · ' + res.created + ' baru, ' + res.updated + ' update' + (res.errors.length ? ', ' + res.errors.length + ' gagal' : ''); rposMpSaveCfg_(all);
  return res;
}
function rposMpDate_(v) {
  if (!v) return '';
  if (typeof v === 'number') return new Date(v < 1e12 ? v * 1000 : v).toISOString();
  var s = String(v).trim(), m = /^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})(?:\s+(\d{1,2}):(\d{2}))?/.exec(s);
  if (m) return new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]), Number(m[4] || 12), Number(m[5] || 0)).toISOString();
  var d = new Date(s.replace(' ', 'T'));
  return isNaN(d.getTime()) ? '' : d.toISOString();
}
/** Terapkan status target ke pesanan marketplace (maju saja; batal/retur memakai jurnal pembalik). */
function rposMpApply_(user, o, target, res, raw) {
  var cur = o.status;
  if (cur === target || cur === 'CANCELLED' || cur === 'RETURNED') return;
  if (target === 'CANCELLED') {
    if (o.saleId) {
      var sale = rposShopSaleOf_(o);
      rposReverse_(user, sale, sale.items.map(function (i) { return { productId: i.productId, qty: rposNum_(i.qty) - rposNum_(i.returnedQty) }; }).filter(function (l) { return l.qty > 0; }), { type: 'VOID', reason: 'Dibatalkan di ' + RPOS_SHOP_CHANNELS[o.channel], restock: true, approver: user.fullName + ' (impor)' });
    }
    rposShopCancel_(o, user.fullName, 'Dibatalkan di ' + RPOS_SHOP_CHANNELS[o.channel] + ' (' + rposStr_(raw, 40) + ')');
    res.cancelled++;
    return;
  }
  if (target === 'RETURNED') {
    if (o.saleId) {
      var s2 = rposShopSaleOf_(o);
      var lines = s2.items.map(function (i) { return { productId: i.productId, qty: rposNum_(i.qty) - rposNum_(i.returnedQty) }; }).filter(function (l) { return l.qty > 0; });
      if (lines.length) rposReverse_(user, s2, lines, { type: 'RETURN', reason: 'Retur ' + RPOS_SHOP_CHANNELS[o.channel], restock: true, approver: user.fullName + ' (impor)', refundMethod: 'MARKETPLACE' });
    }
    o.status = 'RETURNED'; rposShopHist_(o, 'RETURNED', user.fullName, 'Retur dari ' + RPOS_SHOP_CHANNELS[o.channel]); res.returned++;
    return;
  }
  if (RPOS_SHOP_RANK[target] <= RPOS_SHOP_RANK[cur]) return;
  if (RPOS_SHOP_RANK[target] >= RPOS_SHOP_RANK.PROCESSING && !o.saleId) {
    if (rposShopItems_(o).some(function (i) { return !i.productId; })) { o.status = 'PAID'; rposShopHist_(o, 'PAID', 'Sistem', 'Menunggu pemetaan SKU sebelum stok dikurangi'); return; }
    rposShopPostSale_(user, o); o.processedAt = rposNow_(); res.posted++;
  }
  o.status = target;
  if (target === 'SHIPPED') o.shippedAt = o.shippedAt || rposNow_();
  if (target === 'DONE') { o.doneAt = rposNow_(); o.payStatus = 'PAID'; }
  if (target !== 'NEW') o.paidAt = o.paidAt || rposNow_();
  rposShopHist_(o, target, user.fullName, RPOS_SHOP_CHANNELS[o.channel] + ': ' + rposStr_(raw, 40));
}

/** Daftar stok untuk diunggah ke marketplace (stok outlet − pesanan web yang belum dikemas). */
function rposMpStockExport_(user, p) {
  rposLicenseCheckFeature_('marketplace');
  rposRequire_(user, 'shop.view');
  var ch = String(p.channel || 'SHOPEE'), cfg = rposMpCfg_()[ch] || {};
  var outletId = cfg.outletId || rposShopOutlet_().id;
  var reserved = rposShopReserved_(outletId), ext = {};
  rposRows_('ShopSkuMap').forEach(function (m) { if (m.channel === ch) (ext[m.productId] = ext[m.productId] || []).push(m); });
  var rows = [];
  rposRows_('Products').forEach(function (pr) {
    if (!rposBool_(pr.active)) return;
    var stock = Math.max(0, Math.floor(rposShopAvail_(outletId, pr.id, reserved)));
    var maps = ext[pr.id] || [{ extSku: pr.sku, extItemId: '', extModelId: '' }];
    maps.forEach(function (m) { rows.push({ sku: m.extSku, productSku: pr.sku, name: pr.name, stock: stock, price: rposShopPrice_(pr), itemId: m.extItemId || '', modelId: m.extModelId || '' }); });
  });
  return { channel: ch, outletId: outletId, rows: rows };
}

/* ===================== API (beta) ===================== */
function rposHex_(bytes) { return bytes.map(function (b) { return ('0' + ((b < 0 ? b + 256 : b).toString(16))).slice(-2); }).join(''); }
function rposHmacHex_(text, key) { return rposHex_(Utilities.computeHmacSha256Signature(text, key)); }

/* ---- Shopee Open Platform v2 ---- */
var RPOS_SHOPEE_HOST = 'https://partner.shopeemobile.com';
function rposShopeeSign_(cr, path, ts, withShop) {
  var base = String(cr.partnerId) + path + ts + (withShop ? String(cr.accessToken || '') + String(cr.shopId || '') : '');
  return rposHmacHex_(base, String(cr.partnerKey));
}
function rposShopeeCall_(cr, path, params, body) {
  var ts = Math.floor(Date.now() / 1000);
  var q = { partner_id: cr.partnerId, timestamp: ts, access_token: cr.accessToken, shop_id: cr.shopId, sign: rposShopeeSign_(cr, path, ts, true) };
  Object.keys(params || {}).forEach(function (k) { q[k] = params[k]; });
  var url = RPOS_SHOPEE_HOST + path + '?' + Object.keys(q).map(function (k) { return k + '=' + encodeURIComponent(q[k]); }).join('&');
  var opt = { muteHttpExceptions: true, method: body ? 'post' : 'get' };
  if (body) { opt.contentType = 'application/json'; opt.payload = JSON.stringify(body); }
  var j = JSON.parse(UrlFetchApp.fetch(url, opt).getContentText() || '{}');
  if (j.error) throw new Error('Shopee: ' + j.error + ' ' + (j.message || ''));
  return j.response || j;
}
function rposShopeeToken_(cr, code) {
  var path = code ? '/api/v2/auth/token/get' : '/api/v2/auth/access_token/get';
  var ts = Math.floor(Date.now() / 1000);
  var url = RPOS_SHOPEE_HOST + path + '?partner_id=' + cr.partnerId + '&timestamp=' + ts + '&sign=' + rposShopeeSign_(cr, path, ts, false);
  var body = code ? { code: code, shop_id: Number(cr.shopId), partner_id: Number(cr.partnerId) } : { refresh_token: cr.refreshToken, shop_id: Number(cr.shopId), partner_id: Number(cr.partnerId) };
  var j = JSON.parse(UrlFetchApp.fetch(url, { method: 'post', contentType: 'application/json', payload: JSON.stringify(body), muteHttpExceptions: true }).getContentText() || '{}');
  if (!j.access_token) throw new Error('Shopee menolak otorisasi: ' + (j.error || '') + ' ' + (j.message || ''));
  cr.accessToken = j.access_token; cr.refreshToken = j.refresh_token; cr.expireAt = new Date(Date.now() + (rposNum_(j.expire_in) - 300) * 1000).toISOString();
  return cr;
}
function rposShopeePull_(cr, days) {
  var to = Math.floor(Date.now() / 1000), from = to - Math.min(15, Math.max(1, days || 2)) * 86400, sns = [], cursor = '';
  for (var guard = 0; guard < 10; guard++) {
    var r = rposShopeeCall_(cr, '/api/v2/order/get_order_list', { time_range_field: 'update_time', time_from: from, time_to: to, page_size: 100, cursor: cursor });
    (r.order_list || []).forEach(function (x) { sns.push(x.order_sn); });
    if (!r.more) break; cursor = r.next_cursor || '';
  }
  var out = [];
  for (var i = 0; i < sns.length; i += 50) {
    var d = rposShopeeCall_(cr, '/api/v2/order/get_order_detail', { order_sn_list: sns.slice(i, i + 50).join(','), response_optional_fields: 'recipient_address,item_list,total_amount,shipping_carrier,order_status' });
    (d.order_list || []).forEach(function (o) {
      var ad = o.recipient_address || {};
      out.push({ extId: o.order_sn, status: o.order_status, createdAt: o.create_time, customerName: ad.name, phone: ad.phone, address: ad.full_address, city: ad.city, postal: ad.zipcode, courier: o.shipping_carrier,
        total: o.total_amount, items: (o.item_list || []).map(function (it) { return { sku: it.model_sku || it.item_sku, name: it.item_name, qty: it.model_quantity_purchased, price: it.model_discounted_price || it.model_original_price }; }) });
    });
  }
  return out;
}
function rposShopeePushStock_(user, cr) {
  var rows = rposMpStockExport_(user, { channel: 'SHOPEE' }).rows.filter(function (r) { return r.itemId; });
  var byItem = {};
  rows.forEach(function (r) { (byItem[r.itemId] = byItem[r.itemId] || []).push(r); });
  var n = 0;
  Object.keys(byItem).slice(0, 50).forEach(function (itemId) {
    rposShopeeCall_(cr, '/api/v2/product/update_stock', {}, { item_id: Number(itemId), stock_list: byItem[itemId].map(function (r) { return { model_id: Number(r.modelId || 0), seller_stock: [{ stock: r.stock }] }; }) });
    n += byItem[itemId].length;
  });
  return n;
}

/* ---- TikTok Shop Partner API (Tokopedia & TikTok Shop) ---- */
var RPOS_TTS_HOST = 'https://open-api.tiktokglobalshop.com', RPOS_TTS_AUTH = 'https://auth.tiktok-shops.com';
function rposTtsSign_(secret, path, params, body) {
  var keys = Object.keys(params).filter(function (k) { return k !== 'sign' && k !== 'access_token'; }).sort();
  var s = path + keys.map(function (k) { return k + params[k]; }).join('') + (body || '');
  return rposHmacHex_(secret + s + secret, secret);
}
function rposTtsCall_(cr, path, params, body) {
  var q = { app_key: cr.appKey, timestamp: Math.floor(Date.now() / 1000) };
  if (cr.shopCipher && path.indexOf('/authorization/') < 0) q.shop_cipher = cr.shopCipher;
  Object.keys(params || {}).forEach(function (k) { q[k] = params[k]; });
  var b = body ? JSON.stringify(body) : '';
  q.sign = rposTtsSign_(cr.appSecret, path, q, b);
  var url = RPOS_TTS_HOST + path + '?' + Object.keys(q).map(function (k) { return k + '=' + encodeURIComponent(q[k]); }).join('&');
  var opt = { muteHttpExceptions: true, method: body ? 'post' : 'get', headers: { 'x-tts-access-token': cr.accessToken || '' } };
  if (body) { opt.contentType = 'application/json'; opt.payload = b; }
  var j = JSON.parse(UrlFetchApp.fetch(url, opt).getContentText() || '{}');
  if (j.code !== 0) throw new Error('TikTok Shop: ' + j.code + ' ' + (j.message || ''));
  return j.data || {};
}
function rposTtsToken_(cr, code) {
  var u = RPOS_TTS_AUTH + (code ? '/api/v2/token/get?app_key=' + cr.appKey + '&app_secret=' + cr.appSecret + '&auth_code=' + encodeURIComponent(code) + '&grant_type=authorized_code'
    : '/api/v2/token/refresh?app_key=' + cr.appKey + '&app_secret=' + cr.appSecret + '&refresh_token=' + encodeURIComponent(cr.refreshToken) + '&grant_type=refresh_token');
  var j = JSON.parse(UrlFetchApp.fetch(u, { muteHttpExceptions: true }).getContentText() || '{}');
  var d = j.data || {};
  if (!d.access_token) throw new Error('TikTok Shop menolak otorisasi: ' + (j.message || j.code || ''));
  cr.accessToken = d.access_token; cr.refreshToken = d.refresh_token;
  cr.expireAt = new Date((rposNum_(d.access_token_expire_in) || (Date.now() / 1000 + 86400)) * 1000 - 3600000).toISOString();
  cr.shopName = d.seller_name || cr.shopName || '';
  if (!cr.shopCipher) {
    var shops = rposTtsCall_(cr, '/authorization/202309/shops', {}).shops || [];
    if (shops[0]) { cr.shopCipher = shops[0].cipher; cr.shopId = shops[0].id; cr.shopName = shops[0].name || cr.shopName; }
  }
  return cr;
}
function rposTtsPull_(cr, days) {
  var to = Math.floor(Date.now() / 1000), from = to - Math.min(30, Math.max(1, days || 2)) * 86400, out = [], token = '';
  for (var guard = 0; guard < 10; guard++) {
    var params = { page_size: 50 }; if (token) params.page_token = token;
    var d = rposTtsCall_(cr, '/order/202309/orders/search', params, { update_time_ge: from, update_time_lt: to });
    (d.orders || []).forEach(function (o) {
      var ad = o.recipient_address || {};
      out.push({ extId: o.id, status: o.status, createdAt: o.create_time, customerName: ad.name, phone: ad.phone_number, address: ad.full_address, postal: ad.postal_code, courier: o.shipping_provider,
        awb: o.tracking_number, total: o.payment && o.payment.total_amount,
        items: (o.line_items || []).map(function (li) { return { sku: li.seller_sku || li.sku_id, name: li.product_name, qty: li.quantity || 1, price: li.sale_price }; }) });
    });
    token = d.next_page_token; if (!token) break;
  }
  return out;
}

/** Hubungkan akun (kode otorisasi dari halaman otorisasi partner). */
function rposMpAuth_(user, p) {
  rposLicenseCheckFeature_('marketplace');
  rposRequire_(user, 'market.manage');
  var ch = p.channel, api = RPOS_MP_API[ch];
  if (!api) throw new Error('Kanal ini belum mendukung API.');
  var cr = rposMpCred_(ch);
  if (p.shopId) cr.shopId = rposStr_(p.shopId, 30);
  if (api === 'shopee') { if (!cr.partnerId || !cr.partnerKey || !cr.shopId) throw new Error('Isi Partner ID, Partner Key & Shop ID dulu.'); rposShopeeToken_(cr, rposStr_(p.code, 200)); }
  else { if (!cr.appKey || !cr.appSecret) throw new Error('Isi App Key & App Secret dulu.'); rposTtsToken_(cr, rposStr_(p.code, 300)); }
  rposMpSetCred_(ch, cr);
  rposAudit_('SYSTEM', 'WARNING', 'MARKETPLACE_TERHUBUNG', user, '', ch, 'API ' + ch + ' terhubung' + (cr.shopName ? ' (' + cr.shopName + ')' : ''), 0);
  return rposMpChannels_(user);
}
function rposMpEnsureToken_(ch, cr) {
  if (!cr.accessToken) throw new Error(RPOS_SHOP_CHANNELS[ch] + ' belum terhubung.');
  if (cr.expireAt && new Date(cr.expireAt).getTime() < Date.now() + 60000) {
    if (RPOS_MP_API[ch] === 'shopee') rposShopeeToken_(cr); else rposTtsToken_(cr);
    rposMpSetCred_(ch, cr);
  }
  return cr;
}
/** Sinkron API: tarik pesanan beberapa hari terakhir + (Shopee) dorong stok item yang dipetakan. */
function rposMpSync_(user, p) {
  rposLicenseCheckFeature_('marketplace');
  rposRequire_(user, 'shop.manage');
  var ch = p.channel, api = RPOS_MP_API[ch];
  if (!api || rposMpCfg_()[ch].mode !== 'API') throw new Error('Kanal ini tidak dalam mode API. Gunakan impor CSV.');
  var cr = rposMpEnsureToken_(ch, rposMpCred_(ch));
  var orders = api === 'shopee' ? rposShopeePull_(cr, p.days) : rposTtsPull_(cr, p.days);
  var res = rposMpUpsert_(user, ch, orders, 'API');
  if (api === 'shopee' && p.pushStock !== false) { try { res.stockPushed = rposShopeePushStock_(user, cr); } catch (e) { res.errors.push({ extId: 'stok', msg: e.message }); } }
  return res;
}
/** Dipanggil pemicu tiap jam (lihat rposShopHourly). Memakai akun pemilik sebagai pelaku sistem. */
function rposMpAutoSync_() {
  if (!rposLicenseHas_('marketplace')) return;
  var cfg = rposMpCfg_();
  var sys = rposRows_('Users').filter(function (u) { return u.role === 'SUPER_ADMIN' && rposBool_(u.active); })[0];
  if (!sys) return;
  Object.keys(cfg).forEach(function (ch) {
    if (!cfg[ch].enabled || cfg[ch].mode !== 'API') return;
    try { rposMpSync_(sys, { channel: ch, days: 2 }); }
    catch (e) { var all = rposMpCfg_(); all[ch].lastResult = 'Gagal: ' + e.message; all[ch].lastSync = rposNow_(); rposMpSaveCfg_(all); }
  });
}

/* ===== Code.gs ===== */
/**
 * ============================================================================
 *  RETAIL POS ENTERPRISE — Google Apps Script + Google Sheets Edition
 *  Code.gs — titik masuk web app (doGet/doPost), router API, pengaturan, setup, menu, pemicu
 * ============================================================================
 *  Cara pasang singkat (lengkapnya di Panduan PDF):
 *   1. Buat Google Sheet baru › Ekstensi › Apps Script.
 *   2. Salin semua file .gs + Index.html + appsscript.json dari folder /klien.
 *   3. Jalankan fungsi rposSetup() sekali, izinkan akses.
 *   4. Terapkan › Deployment baru › Aplikasi web (Jalankan sebagai: Saya, Akses: Siapa saja).
 *   5. Buka URL /exec › buat akun Pemilik › selesai. (Opsional) pasang PWA GitHub Pages.
 */

var RPOS_DEFAULT_SETTINGS = {
  storeName: 'Retail POS Enterprise',
  tagline: 'Kasir cepat, stok akurat',
  brandColor: '#059669',
  logo: '',
  timezone: 'Asia/Jakarta',
  taxEnabled: true,
  taxRate: 11,
  taxMode: 'INCLUSIVE',
  roundTo: 0,
  allowNegativeStock: false,
  maxCashierDiscPct: 5,
  highValueThreshold: 1000000,
  pointsPerRp: 10000,
  pointValue: 100,
  mdrQris: 0.3,
  qrisMicroFree: true,
  mdrDebit: 0.15,
  mdrCredit: 1.5,
  qrisImage: '',
  receiptFooter: 'Terima kasih atas kunjungan Anda. Barang yang sudah dibeli tidak dapat ditukar kecuali ada perjanjian.',
  sessionHours: 14,
  fonnteToken: '',
  ownerWa: '',
  reportEmail: '',
  dailyReportHour: 22,
  licenseKey: '',
  licenseServerUrl: '',
  installDate: '',
  arEnabled: true,
  arDueDays: 30,
  units: 'PCS,BTL,PCH,SAK,KG,GR,LTR,ML,PAK,DUS,KLG,BOX,LUSIN,RIM,METER,ROLL',
  // ---- Peta & Toko Online (opsional) ----
  mapTiles: 'osm',
  shopEnabled: false, shopName: '', shopTagline: 'Belanja online, ambil di toko atau diantar', shopNotice: '', shopOutletId: '', shopWa: '',
  shopMinOrder: 0, shopPolicy: 'Retur/komplain maksimal 2×24 jam setelah barang diterima, sertakan video unboxing. Barang promo tidak dapat ditukar kecuali rusak.',
  shopPickup: true, shopLocal: true, shopLocalBase: 5000, shopLocalPerKm: 2500, shopLocalMaxKm: 15,
  shopCourier: true, shopShipTable: 'Tasikmalaya;9000\nJawa Barat;12000\nJakarta;15000\nJawa;18000', shopShipDefaultKg: 25000, shopFreeShipMin: 0,
  shopOriginPostal: '', biteshipKey: '', biteshipCouriers: 'jne,jnt,sicepat,anteraja,pos',
  shopTransfer: true, shopBanks: 'BCA 1234567890 a.n. Nama Toko', shopUniqueCode: true, shopQris: true, shopCod: true, shopCodFeePct: 2, shopCodMax: 1000000,
  shopPg: false, midtransServerKey: '', midtransProd: false, shopPgFeePct: 1.5,
  shopPayHours: 24, shopAffEnabled: true, shopAffRate: 5, shopAffDays: 30, shopReturnDays: 7, shopReviews: true, shopChat: true,
  pphFinalRate: 0.5, mpChannels: '', shopPublicUrl: ''
};
var RPOS_SECRET_SETTINGS = { fonnteToken: 1, licenseKey: 1, biteshipKey: 1, midtransServerKey: 1 };

/* ---------- Pengaturan ---------- */
function rposSettings_() {
  if (RPOS_MEMO.__settings) return RPOS_MEMO.__settings;
  var s = JSON.parse(JSON.stringify(RPOS_DEFAULT_SETTINGS));
  rposRows_('Settings').forEach(function (r) {
    var k = String(r.key);
    if (!(k in RPOS_DEFAULT_SETTINGS)) return;
    var v = r.value;
    var def = RPOS_DEFAULT_SETTINGS[k];
    if (typeof def === 'number') v = rposNum_(v);
    else if (typeof def === 'boolean') v = rposBool_(v);
    else v = v === null || v === undefined ? '' : String(v);
    s[k] = v;
  });
  RPOS_MEMO.__settings = s;
  return s;
}

function rposSetSetting_(key, value) {
  var row = rposFind_('Settings', 'key', key);
  if (row) { row.value = value; row.updatedAt = rposNow_(); rposUpdate_('Settings', row); }
  else rposInsert_('Settings', { key: key, value: value, updatedAt: rposNow_() });
  delete RPOS_MEMO.__settings;
  delete RPOS_MEMO.__lic;
}

function rposPublicSettings_(user) {
  var s = JSON.parse(JSON.stringify(rposSettings_()));
  var canSee = user && rposCan_(user, 'settings.manage');
  Object.keys(RPOS_SECRET_SETTINGS).forEach(function (k) { if (!canSee) s[k] = s[k] ? '••••' : ''; });
  if (!canSee) s.licenseServerUrl = '';
  return s;
}

function rposSaveSettings_(user, p) {
  rposRequire_(user, 'settings.manage');
  var changed = [];
  Object.keys(p || {}).forEach(function (k) {
    if (!(k in RPOS_DEFAULT_SETTINGS) || k === 'installDate' || k === 'licenseKey') return;
    var v = p[k];
    if (RPOS_SECRET_SETTINGS[k] && v === '••••') return;
    var def = RPOS_DEFAULT_SETTINGS[k];
    if (typeof def === 'number') v = rposNum_(v);
    else if (typeof def === 'boolean') v = !!v;
    else v = String(v === null || v === undefined ? '' : v);
    if ((k === 'logo' || k === 'qrisImage') && v && !/^data:image\/(png|jpe?g|webp|svg\+xml);base64,/.test(v) && !/^https:\/\//.test(v)) throw new Error('Format gambar tidak didukung.');
    if ((k === 'logo' || k === 'qrisImage') && v.length > 400000) throw new Error('Ukuran gambar terlalu besar (maks ±300 KB).');
    if (k === 'taxRate' && (v < 0 || v > 30)) throw new Error('Tarif PPN tidak wajar.');
    if (k === 'roundTo' && [0, 50, 100, 500, 1000].indexOf(v) < 0) throw new Error('Pembulatan hanya 0/50/100/500/1000.');
    if (k === 'brandColor' && !/^#[0-9a-f]{6}$/i.test(v)) throw new Error('Warna harus format #RRGGBB.');
    if (k === 'units') {
      var list = [];
      v.split(',').forEach(function (u) {
        u = u.trim().toUpperCase();
        if (!u) return;
        if (!/^[A-Z0-9.\/-]{1,10}$/.test(u)) throw new Error('Satuan "' + u + '" tidak valid (maks. 10 huruf/angka, tanpa spasi).');
        if (list.indexOf(u) < 0) list.push(u);
      });
      if (!list.length) throw new Error('Minimal harus ada satu satuan.');
      if (list.length > 60) throw new Error('Maksimal 60 satuan.');
      v = list.join(',');
    }
    if (k === 'timezone' && ['Asia/Jakarta', 'Asia/Makassar', 'Asia/Jayapura'].indexOf(v) < 0) throw new Error('Zona waktu tidak didukung.');
    rposSetSetting_(k, v);
    changed.push(k);
  });
  if (changed.indexOf('timezone') >= 0) {
    PropertiesService.getScriptProperties().setProperty('RPOS_TZ', rposSettings_().timezone);
    delete RPOS_MEMO.__tz;
    try { rposSS_().setSpreadsheetTimeZone(rposSettings_().timezone); } catch (e) { }
  }
  rposAudit_('SYSTEM', 'INFO', 'PENGATURAN_DIUBAH', user, '', changed.join(','), 'Mengubah ' + changed.length + ' pengaturan', 0);
  return rposPublicSettings_(user);
}

/* ---------- Bootstrap data untuk perangkat (disimpan untuk mode offline) ---------- */
function rposBootstrap_(user, p) {
  var lic = rposLicense_();
  var outletIds = rposOutletIds_(user);
  var outlets = rposRows_('Outlets').filter(function (o) { return outletIds.indexOf(o.id) >= 0 && rposBool_(o.active); }).map(rposClean_);
  var outletId = p.outletId && outletIds.indexOf(p.outletId) >= 0 ? p.outletId : (outlets[0] ? outlets[0].id : '');
  var showCost = rposCan_(user, 'report.margin') || rposCan_(user, 'catalog.manage') || rposCan_(user, 'stock.ledger');
  var products = rposRows_('Products').filter(function (x) { return rposBool_(x.active) || rposCan_(user, 'catalog.manage'); }).map(function (x) {
    var c = rposClean_(x);
    c.stock = outletId ? rposStockQty_(outletId, x.id) : 0;
    c.active = rposBool_(x.active);
    c.taxable = rposBool_(x.taxable);
    if (!showCost) { c.cost = rposNum_(x.cost); }   // HPP tetap dikirim agar validasi harga minimum offline berfungsi
    return c;
  });
  var openShift = rposRows_('Shifts').filter(function (s) { return s.status === 'OPEN' && s.outletId === outletId && s.userId === user.id; }).pop();
  var data = {
    serverTime: rposNow_(),
    version: RPOS_VERSION,
    appUrl: (function () { try { return ScriptApp.getService().getUrl(); } catch (e) { return ''; } })(),
    user: rposPublicUser_(user),
    settings: rposPublicSettings_(user),
    license: lic,
    outlets: outlets,
    allOutlets: rposRows_('Outlets').map(function (o) { return { id: o.id, code: o.code, name: o.name }; }),
    outletId: outletId,
    categories: rposRows_('Categories').map(rposClean_),
    products: products,
    promos: lic.features.indexOf('promo') >= 0 ? rposRows_('Promos').filter(function (x) { return rposBool_(x.active); }).map(rposClean_) : [],
    customers: lic.features.indexOf('member') >= 0 && rposCan_(user, 'customer.manage') ? (function () {
      var bal = lic.features.indexOf('debt') >= 0 ? rposArBalances_() : {};
      return rposRows_('Customers').slice(-3000).map(function (c) { var o = rposClean_(c); o.arBalance = bal[c.id] || 0; return o; });
    })() : [],
    suppliers: rposCan_(user, 'po.manage') ? rposRows_('Suppliers').map(rposClean_) : [],
    openShift: openShift ? rposClean_(openShift) : null,
    roles: RPOS_ROLES,
    promoTypes: RPOS_PROMO_TYPES,
    accounts: RPOS_ACCOUNTS
  };
  return data;
}

/* ---------- Router API ---------- */
/** Peta rute dibuat saat dipanggil (aman terhadap urutan file .gs di proyek Apps Script). */
function rposRoutes_() {
  return {
  'bootstrap':        rposBootstrap_,
  'sync':             rposSync_,
  'pin.verify':       rposVerifyPin_,
  'me.password':      rposChangeOwnPassword_,
  'users.list':       rposUserList_,
  'users.save':       rposSaveUser_,
  'outlets.save':     rposSaveOutlet_,
  'outlets.list':     function (u) { rposRequire_(u, 'org.manage'); return rposRows_('Outlets').map(rposClean_); },
  'settings.save':    rposSaveSettings_,
  'categories.save':  rposSaveCategory_,
  'products.save':    rposSaveProduct_,
  'products.import':  rposImportProducts_,
  'photos.save':      rposSavePhoto_,
  'debt.list':        rposDebtList_,
  'debt.party':       rposDebtParty_,
  'debt.pay':         function (u, p) { return rposWithLock_(function () { return rposDebtPay_(u, p); }); },
  'debt.manual':      rposDebtManual_,
  'debt.adjust':      rposDebtAdjust_,
  'debt.payments':    rposDebtPayments_,
  'debt.payDate':     function (u, p) { return rposWithLock_(function () { return rposDebtSetPayDate_(u, p); }); },
  'attach.save':      function (u, p) { return rposWithLock_(function () { return rposAttachSave_(u, p); }); },
  'attach.list':      rposAttachList_,
  'attach.get':       rposAttachGet_,
  'attach.delete':    function (u, p) { return rposWithLock_(function () { return rposAttachDelete_(u, p); }); },
  'photos.thumbs':    rposPhotoThumbs_,
  'photos.full':      rposPhotoFull_,
  'promos.save':      rposSavePromo_,
  'promos.list':      function (u) { rposRequire_(u, 'catalog.view'); return rposRows_('Promos').map(rposClean_); },
  'customers.save':   rposSaveCustomer_,
  'customers.list':   function (u) { rposRequire_(u, 'customer.manage'); var bal = rposLicenseHas_('debt') ? rposArBalances_() : {}; return rposRows_('Customers').map(function (c) { var o = rposClean_(c); o.arBalance = bal[c.id] || 0; return o; }); },
  'suppliers.save':   rposSaveSupplier_,
  'stock.list':       rposStockList_,
  'stock.ledger':     rposLedger_,
  'stock.receive':    rposReceiveDirect_,
  'stock.adjust':     rposAdjust_,
  'stock.reorder':    rposReorder_,
  'opname.list':      rposOpnameList_,
  'opname.create':    rposOpnameCreate_,
  'opname.get':       rposOpnameGet_,
  'opname.save':      rposOpnameSave_,
  'opname.approve':   rposOpnameApprove_,
  'transfer.list':    rposTransferList_,
  'transfer.create':  rposTransferCreate_,
  'transfer.action':  rposTransferAction_,
  'po.list':          rposPOList_,
  'po.create':        rposPOCreate_,
  'po.action':        rposPOAction_,
  'shift.list':       rposShiftList_,
  'shift.report':     rposShiftReport_,
  'sales.list':       rposSalesList_,
  'sales.get':        function (u, p) { rposRequire_(u, 'sales.view'); return rposSaleGet_(u, p); },
  'sales.void':       rposVoidSale_,
  'sales.return':     rposReturnSale_,
  'report.daily':     rposDailySummary_,
  'report.range':     rposRangeSummary_,
  'finance.journals': rposJournalList_,
  'audit.list':       rposAuditList_,
  'audit.verify':     function (u) { rposLicenseCheckFeature_('audit_chain'); return rposAuditVerify_(u); },
  'audit.note':       rposAuditManual_,
  'license.status':   function () { return rposLicense_(); },
  'license.activate': rposLicenseActivate_,
  'backup.now':       function (u) { rposRequire_(u, 'settings.manage'); rposLicenseCheckFeature_('backup'); return rposBackup_(); },
  'archive.run':      function (u, p) { rposRequire_(u, 'license.manage'); return rposArchive_(p.before, u); },
  'report.sendWa':    function (u, p) { rposRequire_(u, 'report.sales'); rposLicenseCheckFeature_('wa'); return rposSendDailyReport_(p.date); },
  // ---- peta outlet ----
  'map.outlets':      rposOutletMap_,
  'outlets.photoSave':   function (u, p) { return rposWithLock_(function () { return rposOutletPhotoSave_(u, p); }); },
  'outlets.photoDelete': function (u, p) { return rposWithLock_(function () { return rposOutletPhotoDelete_(u, p); }); },
  'outlets.photoOrder':  function (u, p) { return rposWithLock_(function () { return rposOutletPhotoOrder_(u, p); }); },
  'outlets.photoFull':   function (u, p) { rposRequire_(u, 'map.view'); return rposOutletPhotoFull_(u, p); },
  // ---- toko online ----
  'shop.orders':      rposShopOrders_,
  'shop.order':       rposShopOrderGet_,
  'shop.action':      rposShopAction_,
  'shop.inbox':       rposShopInbox_,
  'shop.chat':        function (u, p) { return rposWithLock_(function () { return rposShopChatAdmin_(u, p); }); },
  'shop.tickets':     rposShopTickets_,
  'shop.ticketAction': rposShopTicketAction_,
  'shop.vouchers':    rposShopVouchers_,
  'shop.voucherSave': function (u, p) { return rposWithLock_(function () { return rposShopVoucherSave_(u, p); }); },
  'shop.affiliates':  rposShopAffiliates_,
  'shop.affSave':     function (u, p) { return rposWithLock_(function () { return rposShopAffSave_(u, p); }); },
  'shop.affPay':      function (u, p) { return rposWithLock_(function () { return rposShopAffPay_(u, p); }); },
  'shop.reviews':     function (u, p) { return rposWithLock_(function () { return rposShopReviewsAdmin_(u, p); }); },
  'shop.report':      rposShopReport_,
  'shop.settings':    function (u, p) { return rposWithLock_(function () { return rposShopSettingsSave_(u, p); }); },
  'shop.quoteAdmin':  function (u, p) { rposShopAdmin_(u); return rposShopQuote_(p); },
  // ---- marketplace ----
  'mp.channels':      rposMpChannels_,
  'mp.save':          function (u, p) { return rposWithLock_(function () { return rposMpSave_(u, p); }); },
  'mp.import':        function (u, p) { return rposWithLock_(function () { return rposMpImport_(u, p); }); },
  'mp.stock':         rposMpStockExport_,
  'mp.skuMap':        rposMpSkuMapList_,
  'mp.skuSave':       function (u, p) { return rposWithLock_(function () { return rposMpSkuSave_(u, p); }); },
  'mp.auth':          function (u, p) { return rposWithLock_(function () { return rposMpAuth_(u, p); }); },
  'mp.sync':          function (u, p) { return rposWithLock_(function () { return rposMpSync_(u, p); }); }
  };
}

/**
 * Pemeriksa kelengkapan berkas .gs. Semua berkas berbagi satu ruang global di Apps Script,
 * jadi berkas yang lupa disalin (atau terpotong saat disalin) baru ketahuan saat dipakai.
 * Pemeriksa ini menyebut nama berkasnya secara langsung.
 */
function rposCheckFiles_(withHtml) {
  var need = {
    'Db.gs': typeof RPOS_SCHEMA, 'Auth.gs': typeof rposCan_, 'Calc.gs': typeof RPOS_calcCart, 'Catalog.gs': typeof rposSaveOutlet_,
    'Sales.gs': typeof rposSync_, 'Inventory.gs': typeof rposStockIndex_, 'Debt.gs': typeof rposDebtBalance_,
    'Finance.gs': typeof rposAggregate_, 'Audit.gs': typeof rposAudit_, 'License.gs': typeof rposLicense_,
    'Shop.gs': typeof rposShopQuote_, 'Market.gs': typeof rposMpImport_
  };
  var miss = Object.keys(need).filter(function (k) { return need[k] === 'undefined'; });
  if (miss.length) throw new Error('Berkas Apps Script belum lengkap: ' + miss.join(', ') + ' tidak ditemukan atau tidak tersalin utuh. ' +
    'Tambahkan berkas skrip dengan nama itu (tombol + › Skrip), tempel SELURUH isinya dari folder klien/, simpan (Ctrl+S), lalu jalankan lagi.');
  if (withHtml) {
    try { HtmlService.createHtmlOutputFromFile('Index'); } catch (e) { throw new Error('Berkas HTML "Index" belum ada. Tambahkan berkas HTML bernama Index (tombol + › HTML), tempel isi Index.html, lalu simpan.'); }
  }
}

/** Endpoint utama. req = {action, token, payload}. Selalu mengembalikan {ok, data|error}. */
function rposHandle_(req) {
  var started = Date.now();
  try {
    rposCheckFiles_();
    req = typeof req === 'string' ? JSON.parse(req) : (req || {});
    var action = String(req.action || '');
    var p = req.payload || {};
    var data;
    if (action === 'ping') data = { ok: true, version: RPOS_VERSION, time: rposNow_(), needsSetup: rposRows_('Users').length === 0 };
    else if (action === 'setup.status') data = rposSetupStatus_();
    else if (action === 'setup.init') data = rposSetupInit_(p);
    else if (action === 'login') {
      data = rposLogin_(p);
      // gabungkan login + bootstrap dalam satu permintaan (hemat satu perjalanan ke server)
      if (p.withBoot) data.boot = rposBootstrap_(rposFind_('Users', 'id', data.user.id), { outletId: p.outletId });
    }
    else if (action.indexOf('pub.') === 0) data = rposShopPublicRoute_(action, p);
    else {
      var fn = rposRoutes_()[action];
      if (!fn) throw new Error('Aksi tidak dikenal: ' + action);
      // sinkron antrean offline boleh memakai token yang baru kedaluwarsa (maks 72 jam) agar transaksi tidak hilang
      var user = rposAuthUser_(req.token, action === 'sync' ? 72 : 0);
      data = fn(user, p);
    }
    rposFlushStock_();
    rposFlushJournal_();
    rposFlushAudit_();
    return { ok: true, data: data, ms: Date.now() - started };
  } catch (e) {
    try { RPOS_STOCK_DIRTY = {}; RPOS_LEDGER_BUF = []; RPOS_JOURNAL_BUF = []; rposFlushAudit_(); } catch (e2) { }
    var msg = String(e && e.message ? e.message : e);
    return { ok: false, error: msg, code: /^SESI_/.test(msg) ? 'AUTH' : 'ERR' };
  }
}

/** Dipanggil dari google.script.run (saat aplikasi dibuka langsung dari URL Apps Script). */
function api(reqJson) {
  return JSON.stringify(rposHandle_(reqJson));
}

function doPost(e) {
  var body = e && e.postData ? e.postData.contents : '{}';
  return ContentService.createTextOutput(JSON.stringify(rposHandle_(body))).setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  var q = (e && e.parameter) || {};
  try { rposCheckFiles_(); } catch (err) {
    return HtmlService.createHtmlOutput('<div style="font:16px system-ui;max-width:640px;margin:40px auto;padding:20px;border:2px solid #dc2626;border-radius:12px"><b>Instalasi belum lengkap</b><p>' + String(err.message).replace(/</g, '&lt;') + '</p></div>');
  }
  if (q.struk) return rposPublicReceiptHtml_(q.struk);
  if (q.action === 'ping') {
    return ContentService.createTextOutput(JSON.stringify(rposHandle_({ action: 'ping' }))).setMimeType(ContentService.MimeType.JSON);
  }
  var S = rposSettings_();
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle(S.storeName || 'Retail POS Enterprise')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/* ---------- Setup ---------- */
function rposSetup() {
  rposCheckFiles_(true);
  Object.keys(RPOS_SCHEMA).forEach(function (n) { rposSheet_(n); });
  var ss = rposSS_();
  var def = ss.getSheetByName('Sheet1') || ss.getSheetByName('Lembar1');
  if (def && ss.getSheets().length > 1 && def.getLastRow() === 0) ss.deleteSheet(def);
  try { ss.setSpreadsheetTimeZone('Asia/Jakarta'); } catch (e) { }
  PropertiesService.getScriptProperties().setProperty('RPOS_SHEET_ID', ss.getId());
  rposSecret_();
  if (!rposFind_('Settings', 'key', 'installDate')) rposSetSetting_('installDate', rposToday_());
  rposInstallTriggers();
  rposFlushAudit_();
  return 'Setup selesai. Lanjutkan: Terapkan › Deployment baru › Aplikasi web.';
}

function rposSetupStatus_() {
  return { needsSetup: rposRows_('Users').length === 0, version: RPOS_VERSION, storeName: rposSettings_().storeName };
}

/** Membuat akun Pemilik pertama (hanya bila belum ada pengguna sama sekali). */
function rposSetupInit_(p) {
  return rposWithLock_(function () {
    Object.keys(RPOS_SCHEMA).forEach(function (n) { rposSheet_(n); });
    if (rposRows_('Users').length > 0) throw new Error('Setup sudah pernah dilakukan.');
    if (!p.password || String(p.password).length < 8) throw new Error('Kata sandi Pemilik minimal 8 karakter.');
    if (!/^\d{6}$/.test(String(p.pin || ''))) throw new Error('PIN supervisor harus 6 digit.');
    if (!rposFind_('Settings', 'key', 'installDate')) rposSetSetting_('installDate', rposToday_());
    rposSecret_();
    if (p.storeName) rposSetSetting_('storeName', rposStr_(p.storeName, 60));
    var outlet = { id: rposId_('OUT'), code: rposStr_(p.outletCode || 'TK01', 12).toUpperCase().replace(/[^A-Z0-9]/g, '') || 'TK01', name: rposStr_(p.outletName, 80) || 'Toko Utama', address: rposStr_(p.address, 200), phone: rposStr_(p.phone, 30), npwp: '', isPkp: !!p.isPkp, receiptFooter: '', active: true, createdAt: rposNow_() };
    rposInsert_('Outlets', outlet);
    var salt = Utilities.getUuid();
    var u = {
      id: rposId_('USR'), username: rposStr_(p.username || 'owner', 40).toLowerCase(), fullName: rposStr_(p.fullName, 80) || 'Pemilik', role: 'SUPER_ADMIN', outletIds: '*',
      salt: salt, passHash: rposHashPass_(String(p.password), salt), pinHash: rposHashPass_(String(p.pin), salt + ':pin'), active: true, failCount: 0, createdAt: rposNow_()
    };
    if (!/^[a-z0-9._-]{3,40}$/.test(u.username)) throw new Error('Username tidak valid.');
    rposInsert_('Users', u);
    if (!p.isPkp) rposSetSetting_('taxEnabled', false);
    if (p.demo) rposSeedDemo_(outlet, u);
    rposAudit_('SYSTEM', 'INFO', 'SETUP_AWAL', u, outlet.id, outlet.code, 'Instalasi baru, akun Pemilik dibuat' + (p.demo ? ' + data contoh' : ''), 0);
    rposFlushStock_();
    rposFlushJournal_();
    rposFlushAudit_();
    return rposLogin_({ username: u.username, password: p.password });
  });
}

/** Data contoh generik (tanpa merek dagang pihak ketiga). */
function rposSeedDemo_(outlet, owner) {
  var cats = ['Makanan Instan', 'Minuman', 'Sembako', 'Makanan Ringan', 'Kebutuhan Rumah'].map(function (n) {
    return { id: rposId_('CAT'), name: n, createdAt: rposNow_() };
  });
  rposInsert_('Categories', cats);
  var P = [
    ['MIE-001', '8990000000017', 'Mi Goreng Instan Rasa Original 85g', 0, 'PCS', 2700, 3500, 3000, 40],
    ['MIE-002', '8990000000024', 'Mi Kuah Instan Rasa Ayam Bawang 70g', 0, 'PCS', 2600, 3300, 2900, 40],
    ['MIN-001', '8990000000031', 'Teh Melati Botol 450ml', 1, 'BTL', 3900, 5500, 4800, 24],
    ['MIN-002', '8990000000048', 'Air Mineral 600ml', 1, 'BTL', 2100, 3500, 3000, 48],
    ['MIN-003', '8990000000055', 'Kopi Susu Kaleng 240ml', 1, 'KLG', 5200, 7500, 6500, 24],
    ['SBK-001', '8990000000062', 'Beras Premium 5kg', 2, 'SAK', 62000, 72000, 68000, 10],
    ['SBK-002', '8990000000079', 'Minyak Goreng 2 Liter Pouch', 2, 'PCH', 32000, 38000, 35500, 12],
    ['SBK-003', '8990000000086', 'Gula Pasir 1kg', 2, 'PCS', 15500, 18500, 17000, 15],
    ['SBK-004', '8990000000093', 'Telur Ayam 1kg', 2, 'KG', 26000, 30000, 28500, 10],
    ['SNK-001', '8990000000109', 'Keripik Kentang Panggang 68g', 3, 'PCS', 8200, 11500, 10000, 20],
    ['SNK-002', '8990000000116', 'Biskuit Cokelat 120g', 3, 'PCS', 6800, 9500, 8500, 20],
    ['RMH-001', '8990000000123', 'Sabun Cuci Piring 780ml', 4, 'PCS', 11500, 15000, 13500, 12],
    ['RMH-002', '8990000000130', 'Deterjen Bubuk 800g', 4, 'PCS', 17000, 22000, 20000, 10],
    ['RMH-003', '8990000000147', 'Tisu Wajah 250 lembar', 4, 'PCS', 9800, 13500, 12000, 12]
  ];
  var prods = P.map(function (r) {
    return { id: rposId_('PRD'), sku: r[0], barcode: r[1], barcodes: '', name: r[2], categoryId: cats[r[3]].id, unit: r[4], cost: r[5], price: r[6], minPrice: r[7], taxable: true, minStock: Math.ceil(r[8] / 4), active: true, updatedAt: rposNow_() };
  });
  rposInsert_('Products', prods);
  delete RPOS_MEMO.__pmap;
  prods.forEach(function (pr, i) { rposMoveStock_(outlet.id, pr, P[i][8], 'OPENING_BALANCE', 'SETUP', 'DEMO', owner, 'Stok awal data contoh', pr.cost); });
  var openVal = prods.reduce(function (a, pr, i) { return a + pr.cost * P[i][8]; }, 0);
  rposJournal_(outlet.id, 'SETUP', 'DEMO', [{ a: '1050', d: openVal }, { a: '3010', c: openVal }], 'Saldo awal persediaan');
  rposInsert_('Promos', [
    { id: rposId_('PRM'), name: 'Hemat Mi: beli 3+ potong Rp500/pcs', type: 'ITEM_AMOUNT', productId: prods[0].id, categoryId: '', minQty: 3, value: 500, minSpend: 0, startDate: '', endDate: '', outletId: '', active: true },
    { id: rposId_('PRM'), name: 'Paket Teh: setiap 2 botol hemat Rp1.000', type: 'BUNDLE', productId: prods[2].id, categoryId: '', minQty: 2, value: 1000, minSpend: 0, startDate: '', endDate: '', outletId: '', active: true },
    { id: rposId_('PRM'), name: 'Belanja Rp150rb diskon 2%', type: 'TRX_PERCENT', productId: '', categoryId: '', minQty: 1, value: 2, minSpend: 150000, startDate: '', endDate: '', outletId: '', active: true }
  ]);
  rposInsert_('Suppliers', [
    { id: rposId_('SUP'), name: 'CV Sumber Grosir Nusantara', contact: 'Bapak Andi', phone: '081200000001', address: 'Jl. Contoh No. 1', terms: 'NET 14', active: true, createdAt: rposNow_() },
    { id: rposId_('SUP'), name: 'PT Distribusi Minuman Segar', contact: 'Ibu Rina', phone: '081200000002', address: 'Jl. Contoh No. 2', terms: 'COD', active: true, createdAt: rposNow_() }
  ]);
  rposInsert_('Customers', { id: rposId_('CUS'), name: 'Pelanggan Contoh', phone: '081300000000', email: '', points: 25, totalSpent: 0, visits: 0, createdAt: rposNow_(), lastVisit: '' });
  var mkUser = function (username, name, role, pin) {
    var salt = Utilities.getUuid();
    return { id: rposId_('USR'), username: username, fullName: name, role: role, outletIds: outlet.id, salt: salt, passHash: rposHashPass_('demo1234', salt), pinHash: pin ? rposHashPass_(pin, salt + ':pin') : '', active: true, failCount: 0, createdAt: rposNow_() };
  };
  rposInsert_('Users', [
    mkUser('kasir1', 'Kasir Satu', 'CASHIER'),
    mkUser('spv1', 'Kepala Toko', 'STORE_MANAGER', '246810'),
    mkUser('gudang1', 'Staf Gudang', 'INVENTORY_STAFF')
  ]);
}

/* ---------- Menu Spreadsheet ---------- */
function onOpen() {
  try {
    SpreadsheetApp.getUi().createMenu('🛒 Retail POS')
      .addItem('1. Setup / perbaiki struktur sheet', 'rposMenuSetup')
      .addItem('2. Pasang ulang pemicu otomatis', 'rposInstallTriggers')
      .addSeparator()
      .addItem('Verifikasi rantai audit', 'rposMenuVerify')
      .addItem('Backup sekarang ke Drive', 'rposMenuBackup')
      .addItem('Arsipkan data lama…', 'rposMenuArchive')
      .addItem('Info versi & lisensi', 'rposMenuInfo')
      .addToUi();
  } catch (e) { }
}
function rposMenuSetup() { SpreadsheetApp.getUi().alert(rposSetup()); }
function rposMenuVerify() {
  var r = rposAuditVerify_(null);
  SpreadsheetApp.getUi().alert(r.ok ? '✅ Rantai audit utuh (' + r.checked + ' baris).' : '⚠️ Rantai audit RUSAK di baris ' + r.brokenAt + ': ' + r.reason);
}
function rposMenuBackup() { var r = rposBackup_(); SpreadsheetApp.getUi().alert('Backup dibuat: ' + r.name); }
function rposMenuInfo() {
  var l = rposLicense_();
  SpreadsheetApp.getUi().alert('Retail POS Enterprise v' + RPOS_VERSION + ' (' + RPOS_BUILD + ')\nLisensi: ' + l.label + (l.expires ? ' s/d ' + l.expires : '') + (l.trialDaysLeft ? '\nSisa uji coba: ' + l.trialDaysLeft + ' hari' : ''));
}

/* ---------- Pemicu otomatis: laporan harian, backup, cek lisensi ---------- */
function rposInstallTriggers() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (['rposDailyJob'].indexOf(t.getHandlerFunction()) >= 0) ScriptApp.deleteTrigger(t);
  });
  var hour = Math.max(0, Math.min(23, rposNum_(rposSettings_().dailyReportHour) || 22));
  ScriptApp.newTrigger('rposDailyJob').timeBased().everyDays(1).atHour(hour).create();
  try { rposShopInstallTrigger_(); } catch (e) { }
  return 'Pemicu harian dipasang pukul ' + hour + ':00.';
}

function rposDailyJob() {
  try { if (rposLicenseHas_('wa') || rposSettings_().reportEmail) rposSendDailyReport_(); } catch (e) { console.error(e); }
  try { if (rposLicenseHas_('backup') && new Date().getDay() === 0) rposBackup_(); } catch (e) { console.error(e); }
  try { rposLicenseOnlineCheck_(); } catch (e) { console.error(e); }
  rposFlushAudit_();
}

function rposBackup_() {
  var ss = rposSS_();
  var name = 'Backup ' + ss.getName() + ' ' + Utilities.formatDate(new Date(), rposTz_(), 'yyyy-MM-dd HHmm');
  var file = DriveApp.getFileById(ss.getId()).makeCopy(name);
  rposAudit_('SYSTEM', 'INFO', 'BACKUP', null, '', name, 'Salinan spreadsheet dibuat di Drive', 0);
  return { name: name, url: file.getUrl() };
}

/** Kirim ringkasan penjualan harian semua outlet ke WhatsApp (Fonnte) dan/atau email pemilik. */
function rposSendDailyReport_(date) {
  var S = rposSettings_();
  date = date || rposToday_();
  var owner = rposRows_('Users').filter(function (u) { return u.role === 'SUPER_ADMIN' && rposBool_(u.active); })[0];
  if (!owner) return { sent: false, reason: 'Tidak ada akun Pemilik' };
  var rp = function (n) { return 'Rp' + Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.'); };
  var lines = ['*Laporan Harian ' + S.storeName + '*', 'Tanggal: ' + date, ''];
  var total = 0;
  rposRows_('Outlets').filter(function (o) { return rposBool_(o.active); }).forEach(function (o) {
    var d = rposDailySummary_(owner, { outletId: o.id, date: date });
    total += d.omzet;
    lines.push('🏪 *' + o.name + '*');
    lines.push('Omzet ' + rp(d.omzet) + ' · ' + d.trx + ' trx · rata2 ' + rp(d.avgBasket));
    if (d.grossProfit !== undefined) lines.push('Laba kotor ' + rp(d.grossProfit) + ' (' + d.margin + '%)');
    if (d.voidCount) lines.push('⚠️ Void ' + d.voidCount + ' (' + rp(d.voidValue) + ')');
    if (d.flagged) lines.push('⚠️ ' + d.flagged + ' transaksi ditandai — cek Audit');
    lines.push('');
  });
  lines.push('*Total semua outlet: ' + rp(total) + '*');
  if (rposLicenseHas_('debt')) {
    var dg = rposDebtDigest_();
    if (dg.arOutstanding || dg.apOutstanding) {
      lines.push('');
      lines.push('💳 Piutang pelanggan ' + rp(dg.arOutstanding) + (dg.arOverdue ? ' (⚠️ lewat tempo ' + rp(dg.arOverdue) + ')' : ''));
      lines.push('🧾 Hutang supplier ' + rp(dg.apOutstanding) + (dg.apOverdue ? ' (⚠️ lewat tempo ' + rp(dg.apOverdue) + ')' : '') + (dg.apDueSoon ? ', jatuh tempo ≤7 hari ' + rp(dg.apDueSoon) : ''));
    }
  }
  var text = lines.join('\n');
  var sent = [];
  if (S.fonnteToken && S.ownerWa && rposLicenseHas_('wa')) {
    var res = UrlFetchApp.fetch('https://api.fonnte.com/send', {
      method: 'post', headers: { Authorization: S.fonnteToken }, payload: { target: S.ownerWa, message: text, countryCode: '62' }, muteHttpExceptions: true
    });
    sent.push('wa:' + res.getResponseCode());
  }
  if (S.reportEmail && !RPOS_NO_MAIL) {
    MailApp.sendEmail(S.reportEmail, 'Laporan Harian ' + S.storeName + ' ' + date, text.replace(/\*/g, ''));
    sent.push('email');
  }
  return { sent: sent.length > 0, channels: sent, preview: text };
}


/* ---------- Arsip data lama (menjaga spreadsheet di bawah batas 10 juta sel) ---------- */
var RPOS_ARCHIVE_TABLES = { Sales: 'date', SaleItems: 'date', StockLedger: 'ts', Journals: 'date', AuditLog: 'ts', CashMoves: 'ts', Returns: 'ts' };

/**
 * Memindahkan baris transaksi sebelum tanggal `before` (yyyy-MM-dd) ke spreadsheet arsip baru di Drive.
 * Saldo stok, master data, shift terbuka tidak tersentuh. Rantai audit tetap terverifikasi lewat jangkar hash.
 */
function rposArchive_(before, user) {
  before = String(before || '').substring(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(before)) throw new Error('Tanggal batas arsip tidak valid (yyyy-MM-dd).');
  var minKeep = rposDateOf_(new Date(Date.now() - 31 * 86400000).toISOString());
  if (before > minKeep) throw new Error('Data 31 hari terakhir tidak boleh diarsipkan (retur/void masih mungkin). Batas paling baru: ' + minKeep + '.');
  return rposWithLock_(function () {
    var src = rposSS_();
    var arch = SpreadsheetApp.create('Arsip ' + src.getName() + ' s.d. ' + before);
    var moved = {};
    Object.keys(RPOS_ARCHIVE_TABLES).forEach(function (name) {
      var sh = rposSheet_(name);
      var last = sh.getLastRow();
      if (last < 2) { moved[name] = 0; return; }
      var hdr = rposHeader_(name);
      var col = hdr.indexOf(RPOS_ARCHIVE_TABLES[name]);
      var vals = sh.getRange(2, 1, last - 1, hdr.length).getValues();
      var oldRows = [], keep = [];
      vals.forEach(function (r) {
        var v = rposFromCell_(r[col]);
        var d = RPOS_ARCHIVE_TABLES[name] === 'ts' ? rposDateOf_(v) : String(v).substring(0, 10);
        (d && d < before ? oldRows : keep).push(r);
      });
      moved[name] = oldRows.length;
      if (!oldRows.length) return;
      if (name === 'AuditLog') {
        var hashCol = hdr.indexOf('hash');
        PropertiesService.getScriptProperties().setProperty('RPOS_AUDIT_ANCHOR', String(oldRows[oldRows.length - 1][hashCol]));
      }
      var ash = arch.insertSheet(name);
      var keepText = function (rows) { return rows.map(function (r) { return r.map(function (c) { return typeof c === 'string' && /^[=+\-@]|^\d|^(true|false)$/i.test(c) ? "'" + c : c; }); }); };
      ash.getRange(1, 1, 1, hdr.length).setValues([hdr]);
      ash.getRange(2, 1, oldRows.length, hdr.length).setValues(keepText(oldRows));
      sh.getRange(2, 1, last - 1, hdr.length).clearContent();
      if (keep.length) sh.getRange(2, 1, keep.length, hdr.length).setValues(keepText(keep));
      delete RPOS_MEMO['__rows_' + name];
    });
    try { var def = arch.getSheetByName('Sheet1') || arch.getSheetByName('Lembar1'); if (def && arch.getSheets().length > 1) arch.deleteSheet(def); } catch (e) { }
    rposAudit_('SYSTEM', 'WARNING', 'ARSIP_DATA', user || null, '', before, 'Arsip ke "' + arch.getName() + '": ' + JSON.stringify(moved), 0);
    return { url: arch.getUrl(), name: arch.getName(), moved: moved };
  });
}

function rposMenuArchive() {
  var ui = SpreadsheetApp.getUi();
  var r = ui.prompt('Arsipkan data lama', 'Pindahkan transaksi SEBELUM tanggal (yyyy-MM-dd) ke spreadsheet arsip baru:', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  var res = rposArchive_(r.getResponseText().trim(), null);
  rposFlushAudit_();
  ui.alert('Arsip selesai: ' + res.name + '\n' + JSON.stringify(res.moved) + '\n' + res.url);
}


/* =====================================================================
 * PENGGANTI LAPISAN DATA (Db.gs) — versi Supabase, Tahap 3 (data + berkas + layanan luar)
 * Deklarasi fungsi di bawah menimpa fungsi bernama sama dari berkas .gs di atas.
 * Data tiap "lembar" diisi oleh supa-api.js dari tabel Supabase (sudah dijaga RLS).
 * ===================================================================== */
var RPOS_STORE = {};          // nama lembar -> baris (bentuk sama dengan Google Sheets)
var RPOS_NEED = null;         // lembar yang diminta tetapi belum dimuat
var RPOS_USED = {};           // lembar yang dibaca selama satu aksi (agar dimuat lebih dulu lain kali)
var RPOS_ME_ROW = null;       // baris "Users" milik pengguna yang sedang login
var RPOS_LIC_OVERRIDE = null; // lisensi dari Supabase (rpos_license)
var RPOS_READ_ONLY_MSG = 'Aksi ini hanya membaca data.';
var RPOS_WRITE = false;       // aksi tulis sedang berjalan (perubahan direkam, bukan ditulis ke Sheets)
var RPOS_OPS = [];            // perubahan satu aksi, dikirim sekaligus ke rpos_apply()
var RPOS_INS = {}, RPOS_UPD = {}, RPOS_DELR = {}, RPOS_SEQ = 0;
var RPOS_NO_MAIL = true;       // tidak ada layanan email di versi Supabase (laporan lewat WhatsApp)
var RPOS_PIN_CACHE = {};      // PIN → supervisor (dicocokkan di server oleh rpos_pin_check sebelum aksi dijalankan)

function rposNeedSheet_(name) { RPOS_NEED = name; var e = new Error('NEED:' + name); e.rposNeed = name; return e; }
function rposReadOnly_() { var e = new Error(RPOS_READ_ONLY_MSG); e.rposReadOnly = true; return e; }

function rposSS_() { return { getId: function () { return 'supabase'; }, getUrl: function () { return ''; }, getName: function () { return 'Supabase'; } }; }
function rposSheet_(name) { throw rposReadOnly_(); }
function rposHeader_(name) { return RPOS_SCHEMA[name] || []; }
function rposCheckFiles_() { }

function rposRows_(name) {
  if (name === 'Chunks') return [];
  RPOS_USED[name] = 1;
  var key = '__rows_' + name;
  if (RPOS_MEMO[key]) return RPOS_MEMO[key];
  var src = RPOS_STORE[name];
  if (!src) throw rposNeedSheet_(name);
  // salinan per eksekusi: perubahan sementara di memori tidak mengotori data yang dimuat.
  // Bila memo dibuang di tengah aksi tulis, perubahan yang sudah direkam ikut disusun ulang (seperti membaca ulang Sheets).
  var up = RPOS_UPD[name] || {}, del = RPOS_DELR[name] || {}, ins = RPOS_INS[name] || {};
  var out = [];
  for (var i = 0; i < src.length; i++) {
    var r = i + 2;
    if (del[r]) continue;
    if (up[r]) { out.push(up[r].obj); continue; }
    var o = {}, s = src[i]; for (var k in s) o[k] = s[k]; o._r = r; out.push(o);
  }
  Object.keys(ins).forEach(function (r) { if (ins[r].t === 'ins') out.push(ins[r].obj); });
  RPOS_MEMO[key] = out;
  return out;
}
function rposRecentRows_(name, keepFn, stopFn) {
  var rows = rposRows_(name), out = [];
  for (var i = rows.length - 1; i >= 0; i--) {
    var o = rows[i];
    if (stopFn && stopFn(o)) break;
    if (!keepFn || keepFn(o)) out.push(o);
  }
  return out.reverse();
}
function rposInsert_(name, objs) {
  if (!objs) return;
  if (!Array.isArray(objs)) objs = [objs];
  if (!objs.length) return;
  if (!RPOS_WRITE) { if (name === 'AuditLog') return objs; throw rposReadOnly_(); }
  if (!RPOS_SCHEMA[name] || name === 'Users' || name === 'Settings') throw new Error('Data ' + name + ' tidak bisa diubah dengan cara ini.');
  var memo = RPOS_MEMO['__rows_' + name];
  objs.forEach(function (o) {
    o._r = 1000000000 + (RPOS_SEQ++);
    var op = { t: 'ins', e: name, obj: o };
    RPOS_OPS.push(op); (RPOS_INS[name] = RPOS_INS[name] || {})[o._r] = op;
    if (memo) memo.push(o);
  });
  return objs;
}
function rposSrcRow_(name, r) { var src = RPOS_STORE[name]; return src && r >= 2 && r - 2 < src.length ? src[r - 2] : null; }
function rposRecUpd_(name, obj) {
  if (!obj || !obj._r) throw new Error('Baris tidak valid untuk diperbarui (' + name + ')');
  if (!RPOS_WRITE) throw rposReadOnly_();
  if (name === 'Users' || name === 'Settings') throw new Error('Data ' + name + ' tidak bisa diubah dengan cara ini.');
  var ins = RPOS_INS[name] && RPOS_INS[name][obj._r];
  if (ins) { ins.obj = obj; return obj; }
  var up = RPOS_UPD[name] && RPOS_UPD[name][obj._r];
  if (up) { up.obj = obj; return obj; }
  var src = rposSrcRow_(name, obj._r);
  if (!src || !src.__k) throw new Error('Baris ' + name + ' tidak dikenal. Muat ulang halaman lalu coba lagi.');
  up = { t: 'upd', e: name, obj: obj, k: src.__k, rv: src.__rv, at: obj._r };
  RPOS_OPS.push(up); (RPOS_UPD[name] = RPOS_UPD[name] || {})[obj._r] = up;
  return obj;
}
function rposUpdate_(name, obj) { return rposRecUpd_(name, obj); }
function rposUpdateMany_(name, objs) { (objs || []).forEach(function (o) { rposRecUpd_(name, o); }); }
function rposDeleteRow_(name, obj) {
  if (!RPOS_WRITE) throw rposReadOnly_();
  var ins = RPOS_INS[name] && RPOS_INS[name][obj._r];
  if (ins) { ins.t = 'skip'; delete RPOS_INS[name][obj._r]; }
  else {
    var src = rposSrcRow_(name, obj._r);
    if (!src || !src.__k) throw new Error('Baris ' + name + ' tidak dikenal. Muat ulang halaman lalu coba lagi.');
    var up = RPOS_UPD[name] && RPOS_UPD[name][obj._r];
    if (up) { up.t = 'skip'; delete RPOS_UPD[name][obj._r]; }
    RPOS_OPS.push({ t: 'del', e: name, k: src.__k, rv: src.__rv, at: obj._r });
    (RPOS_DELR[name] = RPOS_DELR[name] || {})[obj._r] = 1;
  }
  delete RPOS_MEMO['__rows_' + name];
}
function rposPutChunks_() { throw rposReadOnly_(); }
function rposDeleteChunks_() { }
function rposGetChunks_() { return ''; }
function rposWithLock_(fn) { return fn(); }
/** catatan audit ikut paket aksi tulis; rantai hash (prevHash/hash) disusun di server */
function rposFlushAudit_() {
  var buf = RPOS_AUDIT_BUF; RPOS_AUDIT_BUF = [];
  if (!RPOS_WRITE) return;
  buf.forEach(function (e) { RPOS_OPS.push({ t: 'audit', e: 'AuditLog', obj: e }); });
}
/** PIN supervisor: hasil pencocokan server (rpos_pin_check) yang disiapkan sebelum aksi berjalan */
function rposMatchPin_(pin, outletId) {
  pin = String(pin || '').trim();
  if (!/^\d{4,8}$/.test(pin)) return null;
  var hit = RPOS_PIN_CACHE[pin + '|' + (outletId || '')];
  if (hit === undefined) {
    var any = RPOS_PIN_CACHE[pin + '|'];   // PIN tanpa outlet di data aksi: cek cakupan outlet supervisor di sini
    if (any && (!outletId || String(any.outletIds) === '*' || String(any.outletIds).split(',').indexOf(String(outletId)) >= 0)) hit = any;
  }
  return hit || null;
}
/** pengaturan toko: direkam sebagai {t:'set'}; kunci rahasia disimpan server ke brankas */
function rposSetSetting_(key, value) {
  if (!RPOS_WRITE) throw rposReadOnly_();
  var rows = rposRows_('Settings'), now = rposNow_();
  var row = rows.filter(function (r) { return r.key === key; })[0];
  if (row) { row.value = value; row.updatedAt = now; } else rows.push({ key: key, value: value, updatedAt: now });
  RPOS_OPS.push({ t: 'set', e: 'Settings', key: key, value: value });
  delete RPOS_MEMO.__settings;
  delete RPOS_MEMO.__lic;
}
/** ubah rekaman perubahan menjadi paket untuk rpos_apply (hanya kolom lembar, nilai apa adanya) */
function rposTakeOps_() {
  var out = [];
  RPOS_OPS.forEach(function (op) {
    if (op.t === 'skip') return;
    if (op.t === 'set') { out.push({ t: 'set', e: 'Settings', key: op.key, value: op.value }); return; }
    var o = { t: op.t, e: op.e };
    if (op.k) { o.k = op.k; o.rv = op.rv; o.at = op.at; }
    if (op.obj) {
      var row = {};
      (RPOS_SCHEMA[op.e] || []).forEach(function (c) { if (op.obj[c] !== undefined) row[c] = op.obj[c]; });
      o.row = row;
    }
    out.push(o);
  });
  return out;
}

/* ---------- Sesi: pengguna diambil dari Supabase Auth, bukan token GAS ---------- */
function rposAuthUser_() {
  if (!RPOS_ME_ROW) throw new Error('SESI_TIDAK_VALID: Silakan login kembali.');
  return RPOS_ME_ROW;
}
function rposLogin_() { throw new Error('Login versi Supabase memakai email & kata sandi Platform Inti.'); }
function rposChangeOwnPassword_() { throw new Error('Ganti kata sandi lewat Platform Inti (menu Profil › Ganti kata sandi).'); }
function rposSetupStatus_() { return { needsSetup: false, version: RPOS_VERSION, storeName: (RPOS_STORE.Settings ? rposSettings_().storeName : '') }; }
function rposSetupInit_() { throw new Error('Instalasi pertama dilakukan lewat Platform Inti, bukan dari aplikasi ini.'); }

/* ---------- Lisensi: dari tabel licenses Platform Inti ---------- */
function rposLicense_() {
  if (RPOS_MEMO.__lic) return RPOS_MEMO.__lic;
  var L = RPOS_LIC_OVERRIDE || {};
  var tier = RPOS_TIERS[L.tier] ? L.tier : 'LITE';
  var t = RPOS_TIERS[tier];
  var lic = {
    tier: tier, source: L.plan ? (L.plan === 'trial' ? 'trial' : 'supabase') : 'none', plan: L.plan || '',
    expires: L.valid_until || '', holder: L.holder || '', active: !!L.active,
    trialDaysLeft: L.plan === 'trial' && L.days_left !== null && L.days_left !== undefined ? Math.max(0, Number(L.days_left)) : 0,
    label: L.plan ? (L.label || t.label) + (L.active ? '' : ' — TIDAK AKTIF (hanya baca)') : 'Belum ada lisensi Retail POS',
    limits: L.limits || { outlets: t.outlets, users: t.users, products: t.products },
    features: L.plan ? (L.features || t.features) : [],
    version: RPOS_VERSION
  };
  if (L.plan && !L.active && L.valid_until) lic.expiredKey = L.valid_until;
  RPOS_MEMO.__lic = lic;
  return lic;
}
function rposLicenseOnlineCheck_() { }
function rposLicenseActivate_() { throw new Error('Lisensi versi Supabase diatur oleh pemilik platform (Platform Inti), bukan dengan kunci RPOS1.'); }

/* ---------- Antarmuka untuk supa-api.js ---------- */
function rposEngineReset_() {
  RPOS_MEMO = {}; RPOS_HDR = {}; RPOS_NEED = null; RPOS_USED = {};
  RPOS_OPS = []; RPOS_INS = {}; RPOS_UPD = {}; RPOS_DELR = {}; RPOS_SEQ = 0;
  __RPOS_IO.reset();
  RPOS_AUDIT_BUF = []; RPOS_STOCK_DIRTY = {}; RPOS_LEDGER_BUF = []; RPOS_JOURNAL_BUF = [];
}
function rposIoNeed_() {
  var IO = __RPOS_IO;
  if (RPOS_NEED) return { ok: false, need: RPOS_NEED };
  if (IO.fileNeed) return { ok: false, needFile: IO.fileNeed };
  if (IO.fetchNeed) return { ok: false, needFetch: IO.fetchNeed };
  return null;
}
function rposIoOut_() { var IO = __RPOS_IO; return { uploads: IO.uploads.slice(), trash: IO.trash.slice(), mail: IO.mail.slice(), deferred: IO.deferred.slice(), html: IO.html ? IO.html.getContent() : null }; }
/** link lacak pesanan: halaman Retail POS versi Supabase + ?toko=<id organisasi> */
function rposShopTrackUrl_(o) {
  var base = String(rposSettings_().shopPublicUrl || '').replace(/[?#].*$/, '') || __RPOS_IO.appUrl;
  return base ? base + '?toko=' + encodeURIComponent(__RPOS_IO.org || '1') + '#pesanan/' + o.orderNo + '/' + o.accessKey : '';
}
function rposEngineRun_(fn) {
  rposEngineReset_();
  try { var d = fn(); var n = rposIoNeed_(); return n || { ok: true, data: d, used: Object.keys(RPOS_USED), io: rposIoOut_() }; }
  catch (e) {
    var n2 = rposIoNeed_(); if (n2) return n2;
    if (e && e.rposNeed) return { ok: false, need: e.rposNeed };
    return { ok: false, used: Object.keys(RPOS_USED), error: String(e && e.message ? e.message : e), readOnly: !!(e && e.rposReadOnly), code: /^SESI_/.test(String(e && e.message)) ? 'AUTH' : 'ERR' };
  } finally { RPOS_AUDIT_BUF = []; }
}

window.RposEngine = {
  VERSION: RPOS_VERSION, SCHEMA: RPOS_SCHEMA, SECRET_SETTINGS: RPOS_SECRET_SETTINGS, DEFAULT_SETTINGS: RPOS_DEFAULT_SETTINGS, TIERS: RPOS_TIERS,
  routes: function () { return rposRoutes_(); },
  /** jalankan satu aksi seperti rposHandle_; hasil {ok,data} | {ok:false,error,code} | {ok:false,need:'Lembar'} */
  handle: function (action, payload, write) {
    RPOS_WRITE = !!write;
    if (write) __RPOS_SHIM.begin(); else __RPOS_SHIM.rollback();   // setiap percobaan mulai bersih
    try {
      var r = rposEngineRun_(function () {
        var fn = rposRoutes_()[action];
        if (!fn) throw new Error('Aksi tidak dikenal: ' + action);
        var d = fn(rposAuthUser_(), payload || {});
        // sama dengan rposHandle_: stok, kartu stok, jurnal & audit ditulis di akhir aksi
        rposFlushStock_(); rposFlushJournal_(); rposFlushAudit_();
        return d;
      });
      r.ops = r.ok ? rposTakeOps_() : [];
      return r;
    } finally { RPOS_WRITE = false; RPOS_OPS = []; RPOS_INS = {}; RPOS_UPD = {}; RPOS_DELR = {}; }
  },
  /** aksi toko online publik (tanpa login), dijalankan di server */
  handlePub: function (action, payload) { return this.runWrite(function () { return rposShopPublicRoute_(action, payload || {}); }); },
  /** fungsi server terjadwal / halaman struk publik */
  handleFn: function (name, args) {
    var F = { daily: function () { return rposDailyJob(); }, shopHourly: function () { return rposShopHourly(); }, receipt: function (id) { return rposPublicReceiptHtml_(id); },
              dailyReport: function (d) { return rposSendDailyReport_(d); } };
    if (!F[name]) throw new Error('Fungsi tidak dikenal: ' + name);
    return this.runWrite(function () { return F[name].apply(null, args || []); });
  },
  runWrite: function (fn) {
    RPOS_WRITE = true; __RPOS_SHIM.begin();
    try {
      var r = rposEngineRun_(function () { var d = fn(); rposFlushStock_(); rposFlushJournal_(); rposFlushAudit_(); return d; });
      r.ops = r.ok ? rposTakeOps_() : [];
      return r;
    } finally { RPOS_WRITE = false; RPOS_OPS = []; RPOS_INS = {}; RPOS_UPD = {}; RPOS_DELR = {}; }
  },
  io: function () { return __RPOS_IO; },
  setIo: function (org, appUrl, defer) { __RPOS_IO.org = org || ''; __RPOS_IO.appUrl = appUrl || ''; __RPOS_IO.defer = defer || null; },
  props: function () { return __RPOS_SHIM.PROPS; },
  commit: function () { __RPOS_SHIM.commit(); },
  rollback: function () { __RPOS_SHIM.rollback(); },
  setPins: function (m) { RPOS_PIN_CACHE = m || {}; },
  setProp: function (k, v) { var P = PropertiesService.getScriptProperties(); if (v) P.setProperty(k, v); else P.deleteProperty(k); },
  run: function (fn) { return rposEngineRun_(fn); },
  publicUser: function () { return rposPublicUser_(rposAuthUser_()); },
  setStore: function (name, rows) { RPOS_STORE[name] = rows; },
  getStore: function (name) { return RPOS_STORE[name]; },
  dropStore: function (name) { if (name) delete RPOS_STORE[name]; else RPOS_STORE = {}; },
  setMe: function (row) { RPOS_ME_ROW = row; },
  getMe: function () { return RPOS_ME_ROW; },
  setLicense: function (l) { RPOS_LIC_OVERRIDE = l; },
  setTz: function (tz) { if (tz) PropertiesService.getScriptProperties().setProperty('RPOS_TZ', tz); },
  setAuditAnchor: function (h) { var P = PropertiesService.getScriptProperties(); if (h) P.setProperty('RPOS_AUDIT_ANCHOR', h); else P.deleteProperty('RPOS_AUDIT_ANCHOR'); },
  /** peran & izin dari Supabase (rpos_roles / rpos_role_perms) menggantikan salinan di Auth.gs */
  setRoles: function (list) {
    if (!list || !list.length) return;
    var roles = {}, perms = {}, all = [], appr = [];
    list.forEach(function (r) {
      roles[r.role] = r.label;
      if (r.all_outlets) all.push(r.role);
      if (r.approver) appr.push(r.role);
      (r.perms || []).forEach(function (p) { (perms[p] = perms[p] || []).push(r.role); });
    });
    var ordered = {};   // urutan izin sama dengan Auth.gs, izin baru dari database di belakang
    Object.keys(RPOS_PERMS).forEach(function (p) { ordered[p] = perms[p] || []; });
    Object.keys(perms).forEach(function (p) { if (!ordered[p]) ordered[p] = perms[p]; });
    var rolesOrdered = {};
    Object.keys(RPOS_ROLES).forEach(function (r) { if (roles[r]) rolesOrdered[r] = roles[r]; });
    Object.keys(roles).forEach(function (r) { if (!rolesOrdered[r]) rolesOrdered[r] = roles[r]; });
    RPOS_ROLES = rolesOrdered; RPOS_PERMS = ordered; RPOS_ALL_OUTLET_ROLES = all; RPOS_APPROVER_ROLES = appr;
  },
  roles: function () { return RPOS_ROLES; }
};

})();
  var RposEngine = W.RposEngine;
/* Retail POS ↔ Supabase (Platform Inti) — pengganti "dapur" Apps Script.
 * Tampilan Retail POS TIDAK diubah: setiap panggilan api(aksi, data) diteruskan ke RposSupa.call().
 *
 * Cara kerja (Tahap 2a membaca + 2b menyimpan + 2c pengguna & pengaturan + 3 berkas & layanan luar):
 *  - Login memakai EMAIL & kata sandi Platform Inti (Supabase Auth).
 *  - Data dibaca dari tabel rpos_* lewat REST Supabase. RLS di database memastikan tiap orang hanya
 *    menerima data yang boleh ia lihat (izin peran + outlet + organisasi).
 *  - Perhitungan (laporan, stok, hutang-piutang, jurnal, audit) memakai KODE SERVER RETAIL POS YANG SAMA
 *    (RposEngine di engine.js) — hasilnya identik dengan versi Google Sheets.
 *  - MENYIMPAN (2b): aturan bisnis Retail POS asli dijalankan di sini; semua perubahan satu aksi direkam lalu
 *    dikirim sekaligus ke rpos_apply() (satu transaksi). Database memeriksa izin aksi, tabel, outlet tiap baris,
 *    versi baris (rv) dan keseimbangan jurnal, serta menyusun rantai hash audit. Bila data sudah diubah perangkat
 *    lain, aksi diulang otomatis dengan data terbaru. Antrean kasir offline dikirim per operasi (anti-dobel op_id).
 *  - BERKAS (3): foto produk/outlet & lampiran disimpan di Supabase Storage (bucket privat "rpos").
 *  - LAYANAN LUAR (3): aksi yang butuh kunci rahasia (WhatsApp, ongkir, Midtrans, API marketplace) dijalankan
 *    Edge Function "rpos" — kode yang SAMA ini dijalankan di server, kunci rahasia tidak pernah ke browser.
 *    Toko online publik & struk digital juga dilayani Edge Function (pembeli tidak login).
 */
'use strict';
var RposSupa = (function () {
  var STAGE = '3', BUILD = '3-20261204';
  var TIMEOUT = 45000, PAGE = 1000, TTL = 45000;
  var META = {"POs":{"f":[["id","id","text"],["poNo","po_no","text"],["outletId","outlet_id","text"],["supplierId","supplier_id","text"],["supplierName","supplier_name","text"],["status","status","text"],["createdAt","created_at","ts"],["createdBy","created_by","text"],["approvedBy","approved_by","text"],["approvedAt","approved_at","ts"],["receivedAt","received_at","ts"],["total","total","num"],["notes","notes","text"],["_row","src_row","num"]],"k":["id"],"t":"rpos_purchase_orders"},"Debts":{"f":[["id","id","text"],["docNo","doc_no","text"],["kind","kind","text"],["partyType","party_type","text"],["partyId","party_id","text"],["partyName","party_name","text"],["partyPhone","party_phone","text"],["outletId","outlet_id","text"],["refType","ref_type","text"],["refId","ref_id","text"],["date","date","date"],["dueDate","due_date","date"],["amount","amount","num"],["paid","paid","num"],["adjusted","adjusted","num"],["balance","balance","num"],["status","status","text"],["account","account","text"],["notes","notes","text"],["createdBy","created_by","text"],["createdAt","created_at","ts"],["updatedAt","updated_at","ts"],["_row","src_row","num"]],"k":["id"],"t":"rpos_debts"},"Sales":{"f":[["id","id","text"],["receiptNo","receipt_no","text"],["outletId","outlet_id","text"],["shiftId","shift_id","text"],["register","register","text"],["cashierId","cashier_id","text"],["cashierName","cashier_name","text"],["customerId","customer_id","text"],["customerName","customer_name","text"],["createdAt","created_at","ts"],["date","date","date"],["grossSubtotal","gross_subtotal","num"],["discountTotal","discount_total","num"],["taxBase","tax_base","num"],["taxTotal","tax_total","num"],["rounding","rounding","num"],["grandTotal","grand_total","num"],["paidTotal","paid_total","num"],["change","change","num"],["cogsTotal","cogs_total","num"],["payMethods","pay_methods","text"],["payments","payments","json"],["promos","promos","json"],["status","status","text"],["offline","offline","bool"],["syncedAt","synced_at","ts"],["syncedBy","synced_by","text"],["notes","notes","text"],["flags","flags","text"],["pointsEarned","points_earned","num"],["pointsUsed","points_used","num"],["refundTotal","refund_total","num"],["channel","channel","text"],["orderNo","order_no","text"],["_row","src_row","num"]],"k":["id"],"t":"rpos_sales"},"Stock":{"f":[["outletId","outlet_id","text"],["productId","product_id","text"],["qty","qty","num"],["updatedAt","updated_at","ts"],["_row","src_row","num"]],"k":["outlet_id","product_id"],"t":"rpos_stock"},"Photos":{"f":[["productId","product_id","text"],["thumb","thumb","text"],["updatedAt","updated_at","ts"],["_row","src_row","num"]],"k":["product_id"],"t":"rpos_product_photos"},"Promos":{"f":[["id","id","text"],["name","name","text"],["type","type","text"],["productId","product_id","text"],["categoryId","category_id","text"],["minQty","min_qty","num"],["value","value","num"],["minSpend","min_spend","num"],["startDate","start_date","date"],["endDate","end_date","date"],["outletId","outlet_id","text"],["active","active","bool"],["_row","src_row","num"]],"k":["id"],"t":"rpos_promos"},"Shifts":{"f":[["id","id","text"],["outletId","outlet_id","text"],["register","register","text"],["userId","user_id","text"],["cashierName","cashier_name","text"],["status","status","text"],["openedAt","opened_at","ts"],["closedAt","closed_at","ts"],["openingCash","opening_cash","num"],["cashSales","cash_sales","num"],["nonCashSales","non_cash_sales","num"],["cashIn","cash_in","num"],["cashOut","cash_out","num"],["cashRefund","cash_refund","num"],["expectedCash","expected_cash","num"],["actualCash","actual_cash","num"],["discrepancy","discrepancy","num"],["trxCount","trx_count","num"],["notes","notes","text"],["closedBy","closed_by","text"],["_row","src_row","num"]],"k":["id"],"t":"rpos_shifts"},"Opnames":{"f":[["id","id","text"],["opNo","op_no","text"],["outletId","outlet_id","text"],["status","status","text"],["blind","blind","bool"],["createdAt","created_at","ts"],["createdBy","created_by","text"],["submittedAt","submitted_at","ts"],["approvedBy","approved_by","text"],["approvedAt","approved_at","ts"],["notes","notes","text"],["varianceValue","variance_value","num"],["_row","src_row","num"]],"k":["id"],"t":"rpos_opnames"},"Outlets":{"f":[["id","id","text"],["code","code","text"],["name","name","text"],["address","address","text"],["phone","phone","text"],["npwp","npwp","text"],["isPkp","is_pkp","bool"],["receiptFooter","receipt_footer","text"],["active","active","bool"],["createdAt","created_at","ts"],["lat","lat","num"],["lng","lng","num"],["hours","hours","text"],["mapInfo","map_info","text"],["wa","wa","text"],["postal","postal","text"],["_row","src_row","num"]],"k":["id"],"t":"rpos_outlets"},"POItems":{"f":[["poId","po_id","text"],["productId","product_id","text"],["name","name","text"],["qty","qty","num"],["receivedQty","received_qty","num"],["cost","cost","num"],["_line","line_no","num"],["_outlet","outlet_id","text"],["_row","src_row","num"]],"k":["po_id","line_no"],"t":"rpos_po_items"},"Returns":{"f":[["id","id","text"],["returnNo","return_no","text"],["saleId","sale_id","text"],["receiptNo","receipt_no","text"],["outletId","outlet_id","text"],["ts","ts","ts"],["type","type","text"],["reason","reason","text"],["notes","notes","text"],["requestedBy","requested_by","text"],["approvedBy","approved_by","text"],["refund","refund","num"],["refundMethod","refund_method","text"],["restocked","restocked","bool"],["items","items","json"],["_row","src_row","num"]],"k":["id"],"t":"rpos_returns"},"AuditLog":{"f":[["id","id","text"],["ts","ts","ts"],["category","category","text"],["severity","severity","text"],["action","action","text"],["actor","actor","text"],["role","role","text"],["outletId","outlet_id","text"],["target","target","text"],["description","description","text"],["amount","amount","num"],["meta","meta","text"],["prevHash","prev_hash","text"],["hash","hash","text"],["_row","src_row","num"]],"k":["id"],"t":"rpos_audit_log"},"Counters":{"f":[["key","key","text"],["value","value","num"],["_row","src_row","num"]],"k":["key"],"t":"rpos_counters"},"DebtPays":{"f":[["id","id","text"],["payId","pay_id","text"],["debtId","debt_id","text"],["docNo","doc_no","text"],["kind","kind","text"],["partyId","party_id","text"],["partyName","party_name","text"],["ts","ts","ts"],["date","date","date"],["amount","amount","num"],["method","method","text"],["ref","ref","text"],["notes","notes","text"],["user","user","text"],["outletId","outlet_id","text"],["shiftId","shift_id","text"],["type","type","text"],["_row","src_row","num"]],"k":["id"],"t":"rpos_debt_pays"},"Journals":{"f":[["id","id","text"],["ts","ts","ts"],["date","date","date"],["outletId","outlet_id","text"],["refType","ref_type","text"],["refId","ref_id","text"],["account","account","text"],["accountName","account_name","text"],["debit","debit","num"],["credit","credit","num"],["memo","memo","text"],["_row","src_row","num"]],"k":["id"],"t":"rpos_journals"},"Products":{"f":[["id","id","text"],["sku","sku","text"],["barcode","barcode","text"],["barcodes","barcodes","text"],["name","name","text"],["categoryId","category_id","text"],["unit","unit","text"],["cost","cost","num"],["price","price","num"],["minPrice","min_price","num"],["taxable","taxable","bool"],["minStock","min_stock","num"],["active","active","bool"],["updatedAt","updated_at","ts"],["photoId","photo_id","text"],["photoVer","photo_ver","num"],["online","online","bool"],["onlinePrice","online_price","num"],["comparePrice","compare_price","num"],["weight","weight","num"],["description","description","text"],["_full","photo_url","text"],["_row","src_row","num"]],"k":["id"],"t":"rpos_products"},"CashMoves":{"f":[["id","id","text"],["shiftId","shift_id","text"],["outletId","outlet_id","text"],["ts","ts","ts"],["type","type","text"],["amount","amount","num"],["notes","notes","text"],["user","user","text"],["_row","src_row","num"]],"k":["id"],"t":"rpos_cash_moves"},"Customers":{"f":[["id","id","text"],["name","name","text"],["phone","phone","text"],["email","email","text"],["points","points","num"],["totalSpent","total_spent","num"],["visits","visits","num"],["createdAt","created_at","ts"],["lastVisit","last_visit","ts"],["creditLimit","credit_limit","num"],["termDays","term_days","num"],["_row","src_row","num"]],"k":["id"],"t":"rpos_customers"},"SaleItems":{"f":[["saleId","sale_id","text"],["receiptNo","receipt_no","text"],["date","date","date"],["outletId","outlet_id","text"],["productId","product_id","text"],["sku","sku","text"],["name","name","text"],["unit","unit","text"],["qty","qty","num"],["unitPrice","unit_price","num"],["originalPrice","original_price","num"],["isCustom","is_custom","bool"],["customReason","custom_reason","text"],["discAuto","disc_auto","num"],["discManual","disc_manual","num"],["subtotal","subtotal","num"],["unitCost","unit_cost","num"],["approvedBy","approved_by","text"],["returnedQty","returned_qty","num"],["syncedAt","synced_at","ts"],["_line","line_no","num"],["_row","src_row","num"]],"k":["sale_id","line_no"],"t":"rpos_sale_items"},"ShopChats":{"f":[["id","id","text"],["threadId","thread_id","text"],["orderNo","order_no","text"],["sender","sender","text"],["name","name","text"],["phone","phone","text"],["text","text","text"],["image","image","text"],["ts","ts","ts"],["readStore","read_store","bool"],["readCust","read_cust","bool"],["_row","src_row","num"]],"k":["id"],"t":"rpos_shop_chats"},"Suppliers":{"f":[["id","id","text"],["name","name","text"],["contact","contact","text"],["phone","phone","text"],["address","address","text"],["terms","terms","text"],["active","active","bool"],["createdAt","created_at","ts"],["_row","src_row","num"]],"k":["id"],"t":"rpos_suppliers"},"Transfers":{"f":[["id","id","text"],["trfNo","trf_no","text"],["fromOutlet","from_outlet","text"],["toOutlet","to_outlet","text"],["status","status","text"],["createdAt","created_at","ts"],["createdBy","created_by","text"],["approvedBy","approved_by","text"],["approvedAt","approved_at","ts"],["dispatchedAt","dispatched_at","ts"],["receivedAt","received_at","ts"],["receivedBy","received_by","text"],["driver","driver","text"],["plate","plate","text"],["notes","notes","text"],["_row","src_row","num"]],"k":["id"],"t":"rpos_transfers"},"Categories":{"f":[["id","id","text"],["name","name","text"],["createdAt","created_at","ts"],["_row","src_row","num"]],"k":["id"],"t":"rpos_categories"},"ShopOrders":{"f":[["id","id","text"],["orderNo","order_no","text"],["channel","channel","text"],["extId","ext_id","text"],["outletId","outlet_id","text"],["status","status","text"],["payStatus","pay_status","text"],["payMethod","pay_method","text"],["customerId","customer_id","text"],["customerName","customer_name","text"],["phone","phone","text"],["email","email","text"],["address","address","text"],["city","city","text"],["postal","postal","text"],["lat","lat","num"],["lng","lng","num"],["notes","notes","text"],["items","items","json"],["subtotal","subtotal","num"],["discount","discount","num"],["voucherCode","voucher_code","text"],["shipMethod","ship_method","text"],["courier","courier","text"],["service","service","text"],["shipCost","ship_cost","num"],["shipDiscount","ship_discount","num"],["codFee","cod_fee","num"],["taxTotal","tax_total","num"],["grandTotal","grand_total","num"],["uniqueCode","unique_code","num"],["payTotal","pay_total","num"],["affiliateCode","affiliate_code","text"],["affiliateFee","affiliate_fee","num"],["platformFee","platform_fee","num"],["netTotal","net_total","num"],["weight","weight","num"],["awb","awb","text"],["saleId","sale_id","text"],["receiptNo","receipt_no","text"],["accessKey","access_key","text"],["createdAt","created_at","ts"],["paidAt","paid_at","ts"],["processedAt","processed_at","ts"],["shippedAt","shipped_at","ts"],["doneAt","done_at","ts"],["cancelledAt","cancelled_at","ts"],["cancelReason","cancel_reason","text"],["expiresAt","expires_at","ts"],["pgRef","pg_ref","text"],["pgUrl","pg_url","text"],["pgCheckedAt","pg_checked_at","ts"],["codSettled","cod_settled","bool"],["history","history","json"],["updatedAt","updated_at","ts"],["_row","src_row","num"]],"k":["id"],"t":"rpos_shop_orders"},"ShopSkuMap":{"f":[["id","id","text"],["channel","channel","text"],["extSku","ext_sku","text"],["productId","product_id","text"],["extItemId","ext_item_id","text"],["extModelId","ext_model_id","text"],["updatedAt","updated_at","ts"],["_row","src_row","num"]],"k":["id"],"t":"rpos_shop_sku_map"},"Attachments":{"f":[["id","id","text"],["refType","ref_type","text"],["refId","ref_id","text"],["docNo","doc_no","text"],["kind","kind","text"],["partyName","party_name","text"],["source","source","text"],["name","name","text"],["mime","mime","text"],["size","size","num"],["fileId","file_id","text"],["thumb","thumb","text"],["user","user","text"],["ts","ts","ts"],["deleted","deleted","bool"],["_row","src_row","num"]],"k":["id"],"t":"rpos_attachments"},"OpnameItems":{"f":[["opId","op_id","text"],["productId","product_id","text"],["name","name","text"],["systemQty","system_qty","num"],["countedQty","counted_qty","num"],["variance","variance","num"],["unitCost","unit_cost","num"],["notes","notes","text"],["_line","line_no","num"],["_outlet","outlet_id","text"],["_row","src_row","num"]],"k":["op_id","line_no"],"t":"rpos_opname_items"},"ShopReviews":{"f":[["id","id","text"],["orderNo","order_no","text"],["productId","product_id","text"],["rating","rating","num"],["text","text","text"],["name","name","text"],["ts","ts","ts"],["visible","visible","bool"],["reply","reply","text"],["_row","src_row","num"]],"k":["id"],"t":"rpos_shop_reviews"},"ShopTickets":{"f":[["id","id","text"],["ticketNo","ticket_no","text"],["orderNo","order_no","text"],["type","type","text"],["reason","reason","text"],["detail","detail","text"],["items","items","json"],["status","status","text"],["resolution","resolution","text"],["refund","refund","num"],["returnNo","return_no","text"],["createdAt","created_at","ts"],["updatedAt","updated_at","ts"],["handledBy","handled_by","text"],["_row","src_row","num"]],"k":["id"],"t":"rpos_shop_tickets"},"StockLedger":{"f":[["id","id","text"],["ts","ts","ts"],["outletId","outlet_id","text"],["productId","product_id","text"],["productName","product_name","text"],["type","type","text"],["delta","delta","num"],["balanceAfter","balance_after","num"],["unitCost","unit_cost","num"],["refType","ref_type","text"],["refId","ref_id","text"],["user","user","text"],["notes","notes","text"],["_row","src_row","num"]],"k":["id"],"t":"rpos_stock_ledger"},"OutletPhotos":{"f":[["id","id","text"],["outletId","outlet_id","text"],["thumb","thumb","text"],["fileId","file_id","text"],["caption","caption","text"],["sort","sort","num"],["updatedAt","updated_at","ts"],["_row","src_row","num"]],"k":["id"],"t":"rpos_outlet_photos"},"ShopVouchers":{"f":[["id","id","text"],["code","code","text"],["name","name","text"],["type","type","text"],["value","value","num"],["maxDisc","max_disc","num"],["minOrder","min_order","num"],["quota","quota","num"],["used","used","num"],["perPhone","per_phone","num"],["start","start","date"],["end","end","date"],["active","active","bool"],["public","public","bool"],["createdAt","created_at","ts"],["_row","src_row","num"]],"k":["id"],"t":"rpos_shop_vouchers"},"TransferItems":{"f":[["trfId","trf_id","text"],["productId","product_id","text"],["name","name","text"],["qtyReq","qty_req","num"],["qtySent","qty_sent","num"],["qtyRecv","qty_recv","num"],["unitCost","unit_cost","num"],["_from","from_outlet","text"],["_line","line_no","num"],["_row","src_row","num"],["_to","to_outlet","text"]],"k":["trf_id","line_no"],"t":"rpos_transfer_items"},"ShopAffiliates":{"f":[["id","id","text"],["code","code","text"],["name","name","text"],["phone","phone","text"],["rate","rate","num"],["active","active","bool"],["clicks","clicks","num"],["orders","orders","num"],["sales","sales","num"],["commission","commission","num"],["paid","paid","num"],["bank","bank","text"],["createdAt","created_at","ts"],["_row","src_row","num"]],"k":["id"],"t":"rpos_shop_affiliates"}};   // {Lembar: {t: tabel, k: [kunci], f: [[kolomSheets, kolom_supabase, tipe], ...]}}
  // aksi yang hanya membaca (boleh dijalankan di Tahap 2a)
  var READ = /^(bootstrap|users\.list|outlets\.list|promos\.list|customers\.list|debt\.(list|party|payments)|attach\.(list|get)|photos\.(thumbs|full)|stock\.(list|ledger|reorder)|opname\.(list|get)|transfer\.list|po\.list|shift\.(list|report)|sales\.(list|get)|report\.(daily|range)|finance\.journals|audit\.(list|verify)|license\.status|map\.outlets|outlets\.photoFull|shop\.(orders|inbox|quoteAdmin|tickets|vouchers|affiliates|report)|mp\.(channels|stock|skuMap))$/;
  // aksi yang menyimpan (Tahap 2b) — daftar sama dengan tabel rpos_actions di database
  var WRITE = /^(sync|pin\.verify|audit\.note|customers\.save|suppliers\.save|categories\.save|products\.(save|import)|promos\.save|outlets\.save|stock\.(receive|adjust)|opname\.(create|save|approve)|transfer\.(create|action)|po\.(create|action)|sales\.(void|return)|debt\.(pay|manual|adjust|payDate)|shop\.(order|action|ticketAction|chat|voucherSave|affSave|affPay|reviews)|mp\.(skuSave|save|auth|import|sync)|settings\.save|shop\.settings|photos\.save|outlets\.photo(Save|Delete|Order)|attach\.(save|delete)|report\.sendWa)$/;
  // aksi yang butuh kunci rahasia → selalu dijalankan Edge Function "rpos" (kode sama, di server)
  var SERVER = /^(report\.sendWa|shop\.quoteAdmin|mp\.(channels|save|auth|sync))$/;
  var LATER = {
    'license.activate': 'Lisensi Retail POS versi Supabase diatur pemilik platform di Platform Inti (tabel lisensi), bukan dengan kunci RPOS1.',
    'backup.now': 'Backup Supabase diatur di dasbor Supabase (Database › Backups).', 'archive.run': 'Arsip tidak diperlukan di Supabase (tidak ada batas 10 juta sel).'
  };
  var BUCKET = 'rpos', MASK = '••••', SECRET_KEYS = ['fonnteToken', 'biteshipKey', 'midtransServerKey'];
  var PUB_WRITE = /^pub\.(checkout|order|cancel|payProof|chat|ticket|review|aff)$/;
  // Dijalankan di Edge Function: {mode:'user'|'srv', sb, admin, boot, appUrl, fetch(url, opts)} — lihat supabase/functions/rpos
  var SRV = null;
  var READ_ONLY_MSG = 'Aksi ini belum tersedia di versi Supabase.';
  var sb = null, WHO = null, WHO_AT = 0, LOADED = {}, NEEDS = {}, Q = Promise.resolve();
  try { NEEDS = JSON.parse(localStorage.getItem('rposS_needs') || '{}') || {}; } catch (e) { NEEDS = {}; }

  // ---------------------------------------------------------------- konfigurasi
  function cfg() {
    var c = window.RPOS_SUPABASE || {};
    var url = String(c.url || '').trim().replace(/\s+/g, '').replace(/\/(rest|auth|storage|realtime|functions)\/v1.*$/i, '').replace(/\/+$/, '');
    return { url: url, key: String(c.key || '').replace(/\s+/g, '') };
  }
  function isSecretKey(k) {
    if (/^sb_secret_/.test(k)) return true;
    if (/^eyJ/.test(k)) { try { return JSON.parse(atob(k.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).role === 'service_role'; } catch (e) { return false; } }
    return false;
  }
  function cfgProblem() {
    var c = cfg();
    if (!c.url || c.url.indexOf('GANTI') >= 0) return 'Alamat Supabase belum diisi di rpos/config.js.';
    if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(c.url) && !window.RPOS_SUPABASE_DEV) return 'Alamat Supabase di rpos/config.js harus berbentuk https://xxxx.supabase.co';
    if (!c.key || c.key.indexOf('GANTI') >= 0) return 'Kunci publik (publishable key) belum diisi di rpos/config.js.';
    if (isSecretKey(c.key)) return 'rpos/config.js berisi SECRET key — DILARANG. Ganti dengan publishable key (sb_publishable_…).';
    return '';
  }
  function client() {
    if (SRV) return SRV.sb;
    if (sb) return sb;
    var p = cfgProblem(); if (p) throw appErr('SETUP', p);
    if (!window.supabase || !window.supabase.createClient) throw netErr('Pustaka Supabase belum termuat (cek koneksi lalu muat ulang).');
    var c = cfg();
    sb = window.supabase.createClient(c.url, c.key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'rpos-auth' } });
    return sb;
  }
  function eng() { if (!window.RposEngine) throw appErr('SETUP', 'Mesin Retail POS (engine.js) belum termuat. Muat ulang halaman.'); return window.RposEngine; }

  // ---------------------------------------------------------------- galat
  function appErr(code, message) { var e = new Error(message); e.appCode = code; return e; }
  function netErr(message) { var e = new Error(message || 'Tidak dapat terhubung ke server.'); e.network = true; return e; }
  function isNet(e) {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return true;
    var m = String((e && e.message) || e || '').toLowerCase();
    return /failed to fetch|networkerror|load failed|network request failed|fetch failed|timeout|aborted|err_internet/.test(m);
  }
  /** Galat Supabase → {code, message} bahasa Indonesia; masalah jaringan dilempar ulang (mode offline aplikasi tetap jalan). */
  function toFail(e) {
    if (e && e.appCode) return { code: e.appCode, message: e.message };
    if (e && e.network) throw e;
    if (isNet(e)) throw netErr(navigator.onLine === false ? 'Perangkat sedang offline.' : 'Tidak dapat terhubung ke Supabase.');
    var msg = String((e && e.message) || e || 'Permintaan gagal.'), hint = (e && e.hint) || '';
    if (/^[A-Z_]{3,30}$/.test(hint)) return { code: hint, message: msg };
    if (/Invalid login credentials/i.test(msg)) return { code: 'BAD_CREDENTIALS', message: 'Email atau kata sandi salah.' };
    if (/Email not confirmed/i.test(msg)) return { code: 'BAD_CREDENTIALS', message: 'Email belum dikonfirmasi. Buka email konfirmasi dari Supabase dulu.' };
    if (/JWT|not authenticated|refresh token/i.test(msg) || (e && (e.code === 'PGRST301' || e.status === 401))) return { code: 'UNAUTHENTICATED', message: 'Sesi berakhir. Silakan login kembali.' };
    if ((e && e.code === 'PGRST202') || /Could not find the function/i.test(msg)) {
      return { code: 'SETUP', message: 'Fungsi database Tahap 2a belum dipasang. Jalankan file SQL 20261204000003_rpos_tahap2a_baca.sql di Supabase → SQL Editor.' };
    }
    if ((e && e.code === '42P01') || /relation .*rpos_.* does not exist/i.test(msg) || (e && e.code === 'PGRST205')) return { code: 'SETUP', message: 'Tabel Retail POS belum ada di proyek Supabase ini. Jalankan SQL Tahap 1 (1_rpos_modul.sql & 2_rpos_impor.sql).' };
    if (/row-level security|permission denied/i.test(msg)) return { code: 'FORBIDDEN', message: 'Anda tidak punya izin untuk tindakan ini (cek peran Retail POS / lisensi).' };
    if (/Too Many Requests|rate limit/i.test(msg)) return { code: 'RATE_LIMIT', message: 'Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.' };
    return { code: 'INTERNAL', message: msg.substr(0, 300) };
  }
  /** bentuk jawaban yang dimengerti api() di index.html */
  function fail(e) {
    var f = toFail(e);   // jaringan → dilempar (ditangkap call())
    return { ok: false, error: f.message, code: (f.code === 'UNAUTHENTICATED' || f.code === 'NO_ORG') ? 'AUTH' : 'ERR' };
  }
  function withTimeout(p) {
    return Promise.race([p, new Promise(function (_, rej) { setTimeout(function () { rej(netErr('Server tidak menjawab (timeout).')); }, TIMEOUT); })]);
  }
  async function rpc(name, args) {
    var r = await withTimeout(client().rpc(name, args || {}));
    if (r.error) throw r.error;
    return r.data;
  }
  async function needSession() {
    if (SRV) return {};
    var r = await withTimeout(client().auth.getSession());
    var s = r && r.data && r.data.session;
    if (!s) throw appErr('UNAUTHENTICATED', 'Sesi berakhir. Silakan login kembali.');
    return s;
  }

  // ---------------------------------------------------------------- organisasi & identitas
  function piOrg() { try { return localStorage.getItem('rposS_org') || null; } catch (e) { return null; } }
  function setPiOrg(id) { try { if (id) localStorage.setItem('rposS_org', id); else localStorage.removeItem('rposS_org'); } catch (e) { /* abaikan */ } }
  function resetData() { LOADED = {}; WHO = null; WHO_AT = 0; if (window.RposEngine) RposEngine.dropStore(); }
  function orgId() { return WHO && WHO.org && WHO.org.id; }
  function can(perm) { return !!(WHO && (WHO.perms || []).indexOf(perm) >= 0); }

  async function whoami(force) {
    if (WHO && !force && Date.now() - WHO_AT < 5 * 60000) return WHO;
    if (SRV && SRV.mode === 'srv') return srvWho();
    await needSession();
    var w = await rpc('rpos_whoami', { p_org: piOrg() });
    var changed = !WHO || !WHO.org || WHO.org.id !== w.org.id;
    if (changed) { LOADED = {}; eng().dropStore(); }
    WHO = w; WHO_AT = Date.now(); setPiOrg(w.org.id);
    var E = eng();
    E.setRoles(w.roles || []);
    E.setLicense(Object.assign({ holder: w.org.name }, w.license || {}));
    if (!w.role) throw appErr('NO_ORG', 'Akun ini belum diberi akses Retail POS di organisasi ' + w.org.name + '.');
    E.setMe(meRow(w));
    return w;
  }
  /** Edge Function untuk toko online / tugas terjadwal: bertindak sebagai "Sistem" organisasi itu */
  function srvWho() {
    var b = SRV.boot, perms = {};
    (b.roles || []).forEach(function (r) { (r.perms || []).forEach(function (x) { perms[x] = 1; }); });
    if (!WHO || WHO.org.id !== b.org.id) { LOADED = {}; eng().dropStore(); }
    WHO = { org: b.org, orgs: [b.org], user: { uid: null, id: 'SYSTEM', email: '', name: 'Sistem', has_pin: false, last_login: '' }, role: 'SUPER_ADMIN',
      all_outlets: true, outlets: [], perms: Object.keys(perms), license: b.license, roles: b.roles };
    WHO_AT = Date.now();
    var E = eng();
    E.setRoles(b.roles || []);
    E.setLicense(Object.assign({ holder: b.org.name }, b.license || {}));
    E.setMe(meRow(WHO));
    return WHO;
  }
  function meRow(w) {
    return {
      id: w.user.id, username: w.user.email, fullName: w.user.name, role: w.role,
      outletIds: w.all_outlets ? '*' : (w.outlets || []).join(','), passHash: 'supabase', salt: '', pinHash: w.user.has_pin ? 'supabase' : '',
      active: true, failCount: 0, lockedUntil: '', lastLogin: w.user.last_login || '', createdAt: '', _uid: w.user.uid
    };
  }

  // ---------------------------------------------------------------- muat data (Supabase → bentuk lembar Sheets)
  /** properti bantu tak terlihat (tidak ikut terkirim ke tampilan) */
  function hide(o, k, v) { Object.defineProperty(o, k, { value: v, enumerable: false, writable: true, configurable: true }); }
  function isoTs(v) { var d = new Date(v); return isNaN(d.getTime()) ? String(v) : d.toISOString(); }
  function toGas(name, r) {
    var S = META[name], o = {};
    S.f.forEach(function (f) {
      var src = f[0], v = r[f[1]];
      if (src.charAt(0) === '_') { if (src === '_line' || src === '_row') hide(o, src, v === null || v === undefined ? null : Number(v)); return; }
      if (v === null || v === undefined) { o[src] = ''; return; }
      switch (f[2]) {
        case 'ts': o[src] = isoTs(v); break;
        case 'json': o[src] = typeof v === 'string' ? v : JSON.stringify(v); break;
        case 'num': o[src] = Number(v); break;
        default: o[src] = v;
      }
    });
    if (name === 'Stock') o.key = o.outletId + '|' + o.productId;
    var k = {}; S.k.forEach(function (c) { k[c] = r[c]; });
    hide(o, '__k', k); hide(o, '__rv', r.rv === undefined ? null : Number(r.rv));
    return o;
  }
  function rowKey(name, o) { var S = META[name]; return S.k.map(function (c) { var f = S.f.filter(function (x) { return x[1] === c; })[0]; return f ? (f[0] === '_line' ? o._line : o[f[0]]) : ''; }).join('\u0001'); }
  function timeOf(o) { return String(o.syncedAt || o.ts || o.createdAt || o.openedAt || o.updatedAt || o.date || ''); }
  /** urutan baris seperti di Sheets (tambah-di-bawah): menurut waktu, rincian menurut nomor baris */
  function sortRows(name, rows) {
    if (name === 'AuditLog') return chainSort(rows);
    // baris bernomor (src_row = nomor baris asli Sheets) mengikuti nomornya; baris tanpa nomor
    // (arsip lama / data baru) disisipkan menurut waktu tanpa mengubah urutan baris bernomor.
    function byTime(a, b) {
      var ta = timeOf(a), tb = timeOf(b);
      return (ta < tb ? -1 : ta > tb ? 1 : 0) || ((a._line || 0) - (b._line || 0)) || (String(a.id || a.key || '') < String(b.id || b.key || '') ? -1 : 1);
    }
    var num = rows.filter(function (r) { return r._row != null; }), free = rows.filter(function (r) { return r._row == null; });
    num.sort(function (a, b) { return a._row - b._row; });
    free.sort(byTime);
    if (!num.length || !free.length) return num.concat(free);
    var out = [], i = 0, j = 0;
    while (i < num.length || j < free.length) {
      if (j < free.length && (i >= num.length || timeOf(free[j]) < timeOf(num[i]))) out.push(free[j++]); else out.push(num[i++]);
    }
    return out;
  }
  /** log audit diurutkan mengikuti rantai hash (prevHash → hash), bukan jam */
  function chainSort(rows) {
    var byPrev = {}, hashes = {};
    rows.forEach(function (r) { (byPrev[r.prevHash] = byPrev[r.prevHash] || []).push(r); hashes[r.hash] = 1; });
    var starts = rows.filter(function (r) { return !hashes[r.prevHash]; });
    starts.sort(function (a, b) { return a.prevHash === 'GENESIS' ? -1 : b.prevHash === 'GENESIS' ? 1 : timeOf(a) < timeOf(b) ? -1 : 1; });
    var out = [], seen = {};
    starts.forEach(function (s) {
      var cur = s;
      while (cur && !seen[cur.id]) { seen[cur.id] = 1; out.push(cur); var nx = (byPrev[cur.hash] || []).filter(function (x) { return !seen[x.id]; }); cur = nx[0]; }
    });
    var rest = rows.filter(function (r) { return !seen[r.id]; });
    rest.sort(function (a, b) { return timeOf(a) < timeOf(b) ? -1 : 1; });
    return out.concat(rest);
  }
  async function fetchAll(name, since) {
    var S = META[name], rows = [], from = 0;
    for (;;) {
      var q = client().from(S.t).select('*').eq('org_id', orgId());
      if (since) q = q.gt('imported_at', since);
      S.k.forEach(function (k) { q = q.order(k, { ascending: true }); });
      var r = await withTimeout(q.range(from, from + PAGE - 1));
      if (r.error) throw r.error;
      rows = rows.concat(r.data || []);
      if (!r.data || r.data.length < PAGE) break;
      from += PAGE;
    }
    return rows;
  }
  var SPECIAL = {
    Settings: async function () {
      var r = await withTimeout(client().from('rpos_settings').select('key,value,updated_at').eq('org_id', orgId()));
      if (r.error) throw r.error;
      var rows = (r.data || []).map(function (s) { return { key: s.key, value: s.value === null ? '' : s.value, updatedAt: isoTs(s.updated_at) }; });
      if (can('settings.manage') && !(SRV && SRV.mode === 'srv')) {
        var flags = await rpc('rpos_secret_flags', { p_org: orgId() }).catch(function () { return {}; });
        Object.keys(flags || {}).forEach(function (k) { rows.push({ key: k, value: MASK, updatedAt: '' }); });
      }
      if (SRV) {   // di server: kunci rahasia asli dipakai mesin (keluaran disensor Edge Function)
        var sec = SRV.boot.secrets || {};
        SECRET_KEYS.forEach(function (k) {
          if (!sec[k]) return;
          var row = rows.filter(function (x) { return x.key === k; })[0];
          if (row) row.value = sec[k]; else rows.push({ key: k, value: sec[k], updatedAt: '' });
        });
      }
      return rows;
    },
    Users: async function () {
      var me = eng().getMe(), rows = [];
      if (SRV) rows = (SRV.boot.users || []).map(function (u) { return Object.assign({}, u); });
      else if (can('user.manage')) {
        rows = (await rpc('rpos_users_list', { p_org: orgId() })).map(function (u) {
          return { id: u.id, username: u.username, fullName: u.fullName, role: u.role, outletIds: u.outletIds, passHash: '', salt: '',
            pinHash: u.hasPin ? 'supabase' : '', active: !!u.active, failCount: 0, lockedUntil: '', lastLogin: u.lastLogin || '', createdAt: u.createdAt || '' };
        });
      }
      if (me && !rows.some(function (u) { return u.id === me.id; })) rows.unshift(me);
      return rows;
    },
    Chunks: async function () { return []; }
  };
  async function load(name, force) {
    var L = LOADED[name], E = eng();
    if (L && !force && Date.now() - L.at < TTL) return;
    if (SPECIAL[name]) { E.setStore(name, await SPECIAL[name]()); LOADED[name] = { at: Date.now() }; return; }
    if (!META[name]) throw appErr('SETUP', 'Data "' + name + '" tidak dikenal di versi Supabase.');
    // muat bertahap: baris yang berubah sejak muatan terakhir (mundur 2 menit agar transaksi yang
    // selesai belakangan di perangkat lain tidak terlewat; baris yang sama hanya ditimpa)
    var since = L && L.max && E.getStore(name) ? new Date(Date.parse(L.max) - 120000).toISOString() : null;
    var raw = await fetchAll(name, since), max = (L && L.max) || '';
    raw.forEach(function (x) { if (x.imported_at > max) max = x.imported_at; });
    var rows = raw.map(function (x) { return toGas(name, x); });
    if (since) {
      if (!rows.length) { LOADED[name] = { at: Date.now(), max: max }; return; }
      var cur = E.getStore(name).slice(), at = {};
      cur.forEach(function (r, i) { at[rowKey(name, r)] = i; });
      rows.forEach(function (r) { var k = rowKey(name, r); if (at[k] !== undefined) cur[at[k]] = r; else { at[k] = cur.length; cur.push(r); } });
      rows = cur;
    }
    rows = sortRows(name, rows);
    if (name === 'AuditLog') E.setAuditAnchor(rows.length && rows[0].prevHash !== 'GENESIS' ? rows[0].prevHash : '');   // awal rantai setelah arsip
    E.setStore(name, rows);
    LOADED[name] = { at: Date.now(), max: max };
  }

  // ---------------------------------------------------------------- berkas (Supabase Storage) & layanan luar
  function delegateErr() { var e = new Error('DELEGATE'); e.delegate = true; return e; }
  function b64(u8) { var s = '', i; for (i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); }
  function unb64(t) { var s = atob(t), u = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; }
  function storage() { return (SRV ? SRV.admin : client()).storage.from(BUCKET); }
  async function loadFile(id) {
    var path = String(id).slice(3), io = eng().io();
    if (path.split('/')[0] !== orgId()) throw appErr('FORBIDDEN', 'Berkas bukan milik organisasi ini.');
    var r = await withTimeout(storage().download(path));
    if (r.error || !r.data) throw appErr('NOT_FOUND', 'Berkas tidak ditemukan di penyimpanan Supabase' + (r.error && r.error.message ? ' (' + r.error.message + ')' : '') + '.');
    if (Object.keys(io.files).length > 40) io.files = {};
    io.files[id] = { b64: b64(new Uint8Array(await r.data.arrayBuffer())), mime: r.data.type || 'application/octet-stream' };
  }
  async function doFetch(n) {
    var res;
    try { res = await SRV.fetch(n.url, n.opts); } catch (e) { res = { status: 0, text: '', error: 'Gagal menghubungi ' + String(n.url).split('/')[2] + ': ' + ((e && e.message) || e) }; }
    res.url = n.url;
    eng().io().fetchCache[n.i] = res;
  }
  async function putFiles(list) {
    for (var i = 0; i < (list || []).length; i++) {
      var f = list[i];
      if (f.path.split('/')[0] !== orgId()) throw appErr('FORBIDDEN', 'Jalur berkas tidak sah.');
      var r = await withTimeout(storage().upload(f.path, unb64(f.b64), { contentType: f.mime || 'application/octet-stream', upsert: false }));
      if (r.error) throw appErr(/row-level|policy|unauthor/i.test(r.error.message || '') ? 'FORBIDDEN' : 'INTERNAL', 'Gagal mengunggah berkas ke Supabase Storage: ' + r.error.message);
    }
  }
  async function dropFiles(paths) {
    paths = (paths || []).filter(function (x) { return String(x).split('/')[0] === orgId(); });
    if (!paths.length) return;
    try { await withTimeout(storage().remove(paths)); } catch (e) { /* berkas sisa tidak mengganggu */ }
  }
  /** setelah data tersimpan: buang berkas lama, kirim WA yang ditunda, simpan token marketplace yang diperbarui */
  async function afterOk(io) {
    if (!io) return;
    await dropFiles(io.trash);
    if (SRV) {
      for (var i = 0; i < (io.deferred || []).length; i++) { try { await SRV.fetch(io.deferred[i].url, io.deferred[i].opts); } catch (e) { /* abaikan */ } }
      var P = eng().props(), sec = SRV.boot.secrets || (SRV.boot.secrets = {});
      for (var k in P) {
        if (!/^RPOS_MP_/.test(k)) continue;
        var key = 'mp:' + k.slice(8);
        if (P[k] !== (sec[key] || '')) { await SRV.admin.rpc('rpos_secret_put_srv', { p_org: orgId(), p_key: key, p_value: P[k] }); sec[key] = P[k]; }
      }
    }
  }
  function prepIo(key) {
    var E = eng();
    E.setIo(orgId(), SRV ? SRV.appUrl : (typeof location !== 'undefined' ? location.origin + location.pathname : ''),
      SRV && key !== 'report.sendWa' ? function (u) { return /^https:\/\/api\.fonnte\.com\/send/.test(u); } : null);
    if (SRV) {   // kredensial marketplace (brankas) → Script Properties tiruan
      var P = E.props(), sec = SRV.boot.secrets || {};
      Object.keys(P).forEach(function (k) { if (/^RPOS_MP_/.test(k)) delete P[k]; });
      Object.keys(sec).forEach(function (k) { if (/^mp:/.test(k)) P['RPOS_MP_' + k.slice(3)] = sec[k]; });
    }
  }

  /** jalankan fungsi mesin; lembar yang belum ada dimuat lalu diulang (maks 40 lembar).
   *  Berkas yang dibaca diunduh dari Storage; panggilan layanan luar dijalankan di server (di browser → Edge Function). */
  async function runEngine(key, fn) {
    var learned = (NEEDS[key] || []).filter(function (n) { return META[n] || SPECIAL[n]; });
    await Promise.all(learned.map(function (n) { return load(n); }));
    var used = {}; learned.forEach(function (n) { used[n] = 1; });
    eng().io().clear();
    for (var i = 0, io = 0; i < 40; i++) {
      var r = fn();
      if (r.needFile || r.needFetch) {
        if (++io > 250) throw appErr('INTERNAL', 'Terlalu banyak berkas/permintaan layanan luar dalam satu aksi.');
        i--;
        if (r.needFile) await loadFile(r.needFile);
        else if (!SRV) throw delegateErr();
        else await doFetch(r.needFetch);
        continue;
      }
      if (r.ok || !r.need) {
        (r.used || []).forEach(function (n) { if (META[n] || SPECIAL[n]) used[n] = 1; });
        var names = Object.keys(used).sort();
        learned = learned.slice().sort();
        if (names.join() !== learned.join()) { NEEDS[key] = names; try { localStorage.setItem('rposS_needs', JSON.stringify(NEEDS)); } catch (e) { /* penuh */ } }
        return r;
      }
      if (used[r.need] && LOADED[r.need]) throw appErr('INTERNAL', 'Data "' + r.need + '" gagal dimuat.');
      used[r.need] = 1;
      await load(r.need);
    }
    throw appErr('INTERNAL', 'Terlalu banyak data yang dibutuhkan untuk aksi ini.');
  }
  function queued(fn) { var p = Q.then(fn); Q = p.catch(function () { }); return p; }

  // ---------------------------------------------------------------- aksi
  var H = {};
  H.login = async function (p) {
    var email = String(p.username || '').trim().toLowerCase(), pass = String(p.password || '');
    if (email.indexOf('@') < 0) throw appErr('BAD_CREDENTIALS', 'Masuk memakai EMAIL akun Platform Inti (bukan username lama). Username lama sudah ditautkan ke email oleh admin.');
    var r = await withTimeout(client().auth.signInWithPassword({ email: email, password: pass }));
    if (r.error) throw r.error;
    resetData();
    try { await whoami(true); }
    catch (e) { await client().auth.signOut({ scope: 'local' }).catch(function () { }); throw e; }
    var u = await runEngine('login', function () { return eng().run(function () { return RposEngine.publicUser(); }); });
    if (!u.ok) throw appErr('INTERNAL', u.error);
    var out = { token: 'supabase', user: u.data };
    if (p.withBoot) {
      var b = await runEngine('bootstrap', function () { return eng().handle('bootstrap', { outletId: p.outletId }); });
      if (!b.ok) throw appErr(b.code === 'AUTH' ? 'UNAUTHENTICATED' : 'INTERNAL', b.error);
      out.boot = decorateBoot(b.data);
    }
    return out;
  };
  function decorateBoot(b) {
    b.supabase = { stage: STAGE, readOnly: false, org: WHO.org, orgs: WHO.orgs, email: WHO.user.email };
    b.appUrl = '';
    return b;
  }

  // ---------------------------------------------------------------- menyimpan (Tahap 2b)
  function secret() {
    var s = null; try { s = localStorage.getItem('rposS_secret'); } catch (e) { /* abaikan */ }
    if (!s) { s = (crypto.randomUUID ? crypto.randomUUID() + crypto.randomUUID() : String(Math.random()) + Date.now()); try { localStorage.setItem('rposS_secret', s); } catch (e) { /* abaikan */ } }
    return s;
  }
  /** PIN supervisor di dalam data aksi dicocokkan dulu di server (hash PIN tidak pernah ke browser) */
  async function resolvePins(p) {
    var want = {};
    (function walk(x, outlet) {
      if (!x || typeof x !== 'object') return;
      if (x.outletId) outlet = x.outletId;
      if (typeof x.pin === 'string' || typeof x.pin === 'number') want[String(x.pin).trim() + '|' + (outlet || '')] = [String(x.pin).trim(), outlet || ''];
      Object.keys(x).forEach(function (k) { if (x[k] && typeof x[k] === 'object') walk(x[k], outlet); });
    })(p, '');
    var map = {};
    for (var k in want) {
      if (!/^\d{4,8}$/.test(want[k][0])) continue;
      map[k] = await rpc('rpos_pin_check', { p_org: orgId(), p_pin: want[k][0], p_outlet: want[k][1] || null });
    }
    eng().setPins(map);
  }
  function small(d) { try { var j = JSON.stringify(d); return j && j.length < 6000 ? d : null; } catch (e) { return null; } }
  /** perubahan yang sudah tersimpan langsung dipakai di cache perangkat (tanpa unduh ulang) */
  function applyLocal(ops, res) {
    var E = eng(), byI = {}, dels = {};
    (res.rows || []).forEach(function (x) { byI[x.i] = x; });
    var aud = {}; (res.audit || []).forEach(function (x) { aud[x.i] = x; });
    var SECRET = { fonnteToken: 1, biteshipKey: 1, midtransServerKey: 1 };
    ops.forEach(function (op, i) {
      var cur = E.getStore(op.e);
      if (!cur) return;                                   // belum pernah dimuat: akan diambil dari server saat diperlukan
      if (op.t === 'set') {
        var v = SECRET[op.key] ? (op.value ? '••••' : '') : (op.value === null || op.value === undefined ? '' : String(op.value));
        var srow = cur.filter(function (x) { return x.key === op.key; })[0];
        if (srow) { srow.value = v; srow.updatedAt = new Date().toISOString(); } else cur.push({ key: op.key, value: v, updatedAt: new Date().toISOString() });
        return;
      }
      if (op.t === 'audit') {
        if (!aud[i]) return;
        var a = Object.assign({}, op.row, { prevHash: aud[i].prevHash, hash: aud[i].hash });
        hide(a, '__k', { id: a.id }); hide(a, '__rv', 1); cur.push(a); return;
      }
      var x = byI[i];
      if (!x) return;
      if (op.t === 'del') { (dels[op.e] = dels[op.e] || {})[op.at] = 1; return; }
      var row = {};
      META[op.e].f.forEach(function (f) { if (f[0].charAt(0) !== '_') { var v = op.row[f[0]]; row[f[0]] = v === undefined || v === null ? '' : (f[2] === 'json' && typeof v === 'object' ? JSON.stringify(v) : v); } });
      if (op.e === 'Stock') row.key = row.outletId + '|' + row.productId;
      hide(row, '__k', x.k); hide(row, '__rv', x.rv); hide(row, '_line', x.k.line_no === undefined ? null : Number(x.k.line_no)); hide(row, '_row', null);
      if (op.t === 'upd' && op.at >= 2 && op.at - 2 < cur.length) cur[op.at - 2] = row; else cur.push(row);
    });
    Object.keys(dels).forEach(function (e) {
      var cur = E.getStore(e); Object.keys(dels[e]).map(Number).sort(function (a, b) { return b - a; }).forEach(function (r) { cur.splice(r - 2, 1); });
    });
  }
  /** satu aksi tulis: jalankan aturan asli → kirim paket → ulang otomatis bila bentrok dengan perangkat lain */
  async function runWrite(key, action, payload, opId, accept, runFn) {
    var srv = SRV && SRV.mode === 'srv';
    for (var attempt = 1; ; attempt++) {
      if (!srv) await resolvePins(payload);
      var r;
      try { r = await runEngine(key, runFn || function () { return eng().handle(action, payload, true); }); }
      catch (e0) { eng().rollback(); throw e0; }
      if (!r.ok) { eng().rollback(); return { ok: false, code: r.code || 'ERR', error: r.error }; }
      if (accept && !accept(r.data)) { eng().rollback(); return { ok: true, data: r.data }; }   // gagal di aturan bisnis: tidak ada yang disimpan
      if (!r.ops.length) { eng().commit(); await afterOk(r.io); return { ok: true, data: r.data }; }
      var res, up = (r.io && r.io.uploads) || [];
      try {
        await putFiles(up);
        res = srv ? await rpc('rpos_apply_srv', { p_org: orgId(), p_action: key, p_ops: r.ops, p_op_id: null })
                  : await rpc('rpos_apply', { p_org: orgId(), p_action: key, p_ops: r.ops, p_op_id: opId || null, p_result: opId ? small(r.data) : null });
      } catch (e) {
        eng().rollback();
        await dropFiles(up.map(function (x) { return x.path; }));
        var f = toFail(e);
        if (f.code === 'CONFLICT' && attempt < 6) {
          var names = {}; r.ops.forEach(function (o) { names[o.e] = 1; });
          await Promise.all(Object.keys(names).map(function (n) { return load(n, true); }));
          await new Promise(function (ok) { setTimeout(ok, 80 * attempt + Math.random() * 200); });
          continue;
        }
        if (f.code === 'READ_ONLY') WHO_AT = 0;
        return { ok: false, code: f.code === 'UNAUTHENTICATED' ? 'AUTH' : 'ERR', error: f.message };
      }
      if (res && res.dup) {   // sudah tersimpan sebelumnya (kiriman ulang): ambil data terbaru dari server
        eng().commit();
        Object.keys(LOADED).forEach(function (n) { if (LOADED[n]) LOADED[n].at = 0; });
        return { ok: true, data: res.result || r.data };
      }
      eng().commit();
      applyLocal(r.ops, res || {});
      await afterOk(r.io);
      return { ok: true, data: r.data };
    }
  }
  /** antrean offline kasir: setiap operasi = satu transaksi, anti-dobel memakai opId */
  async function runSync(p) {
    var ops = (p.ops || []).slice(0, 60), results = [];
    for (var i = 0; i < ops.length; i++) {
      var o = ops[i];
      var w = await runWrite('sync:' + o.op, 'sync', { ops: [o] }, o.opId, function (d) { return d && d.results && d.results[0] && d.results[0].ok; });
      if (!w.ok) { if (w.code === 'AUTH') throw appErr('UNAUTHENTICATED', w.error); results.push({ opId: o.opId, ok: false, error: w.error }); continue; }
      var one = (w.data && w.data.results && w.data.results[0]) || { opId: o.opId, ok: true, data: w.data };
      results.push(one);
    }
    return { results: results, serverTime: new Date().toISOString() };
  }

  // ---------------------------------------------------------------- pengguna & kata sandi (Tahap 2c)
  function usersOut(list) {
    var R = eng().roles();
    return (list || []).map(function (u) { return Object.assign({}, u, { roleLabel: R[u.role] || u.role }); });
  }
  async function usersList() { await whoami(); return usersOut(await rpc('rpos_users_list', { p_org: orgId() })); }
  async function usersSave(p) {
    await whoami();
    if (p.password) throw appErr('VALIDATION', 'Kata sandi diatur sendiri oleh pemilik akun di Platform Inti. Kosongkan kolom kata sandi.');
    var list = await rpc('rpos_user_save', { p_org: orgId(), p: p });
    if (LOADED.Users) LOADED.Users.at = 0;
    WHO_AT = 0;
    return usersOut(list);
  }
  async function changePassword(p) {
    var s = await needSession(), email = s.user && s.user.email;
    if (!p.newPassword || String(p.newPassword).length < 6) throw appErr('VALIDATION', 'Kata sandi baru minimal 6 karakter.');
    var chk = await withTimeout(client().auth.signInWithPassword({ email: email, password: String(p.oldPassword || '') }));
    if (chk.error) throw appErr('VALIDATION', 'Kata sandi lama salah.');
    var r = await withTimeout(client().auth.updateUser({ password: String(p.newPassword) }));
    if (r.error) throw r.error;
    return { ok: true, pinReset: false };
  }

  async function call(req, opt) {
    var action = String(req.action || ''), p = req.payload || {};
    try {
      if (action === 'ping' || action === 'setup.status') {
        var brand = {}; try { brand = JSON.parse(localStorage.getItem('rposS.brand') || '{}') || {}; } catch (e) { /* abaikan */ }
        return { ok: true, data: { ok: true, needsSetup: false, version: window.RposEngine ? RposEngine.VERSION : '', storeName: brand.storeName || 'Retail POS', supabase: true } };
      }
      if (action === 'setup.init') return { ok: false, code: 'ERR', error: 'Instalasi pertama tidak dipakai di versi Supabase. Organisasi dibuat di Platform Inti.' };
      if (action.indexOf('pub.') === 0) return SRV ? await srvPub(action, p) : await pubCall('pub', { action: action, payload: p });
      if (action === 'login') return { ok: true, data: await queued(function () { return H.login(p); }) };
      if (LATER[action]) return { ok: false, code: 'ERR', error: LATER[action] };
      if (action === 'users.list') return { ok: true, data: await queued(usersList) };
      if (action === 'users.save') return { ok: true, data: await queued(function () { return usersSave(p); }) };
      if (action === 'me.password') return { ok: true, data: await queued(function () { return changePassword(p); }) };
      if (action === 'sync') return await queued(async function () { await whoami(); eng().setProp('RPOS_SECRET', secret()); prepIo('sync'); return { ok: true, data: await runSync(p) }; });
      if (SERVER.test(action) && !SRV) return await queued(async function () { await whoami(); return delegate(action, p); });
      if (WRITE.test(action)) return await queued(async function () {
        await whoami(); eng().setProp('RPOS_SECRET', secret()); prepIo(action);
        var w;
        try { w = await runWrite(action, action, p, null); }
        catch (e) { if (e && e.delegate) return delegate(action, p); throw e; }
        if (w.ok && w.data && (action === 'settings.save' || action === 'shop.settings')) {   // kunci rahasia tidak pernah ditampilkan balik
          ['fonnteToken', 'biteshipKey', 'midtransServerKey'].forEach(function (k) { if (w.data[k]) w.data[k] = '••••'; });
        }
        return w;
      });
      if (!READ.test(action)) return { ok: false, code: 'ERR', error: READ_ONLY_MSG, readOnly: true };
      return await queued(async function () {
        await whoami(); eng().setProp('RPOS_SECRET', secret()); prepIo(action);
        var r;
        try { r = await runEngine(action, function () { return eng().handle(action, p); }); }
        catch (e) { if (e && e.delegate) return delegate(action, p); throw e; }
        if (r.readOnly) { LOADED = {}; eng().dropStore(); return { ok: false, code: 'ERR', error: READ_ONLY_MSG }; }
        if (!r.ok) return { ok: false, code: r.code || 'ERR', error: r.error };
        return { ok: true, data: action === 'bootstrap' ? decorateBoot(r.data) : r.data };
      });
    } catch (e) {
      return fail(e);   // galat jaringan dilempar → api() menandai offline
    }
  }

  // ---------------------------------------------------------------- Edge Function "rpos" (Tahap 3)
  function edgeUrl() { return cfg().url + '/functions/v1/rpos'; }
  async function edge(body, auth) {
    var p = cfgProblem(); if (p) throw appErr('SETUP', p);
    var h = { 'Content-Type': 'application/json', apikey: cfg().key };
    if (auth) h.Authorization = 'Bearer ' + auth;
    body.app = location.origin + location.pathname;   // alamat aplikasi ini (untuk link lacak pesanan)
    var r = await Promise.race([fetch(edgeUrl(), { method: 'POST', headers: h, body: JSON.stringify(body) }),
      new Promise(function (_, rej) { setTimeout(function () { rej(netErr('Layanan server tidak menjawab (timeout).')); }, 150000); })]);
    var j = null; try { j = await r.json(); } catch (e) { j = null; }
    if (!j || typeof j !== 'object') {
      if (r.status === 404) throw appErr('SETUP', 'Layanan server "rpos" (Edge Function) belum dipasang di Supabase. Lihat Panduan Tahap 3, langkah Edge Function.');
      throw appErr('INTERNAL', 'Layanan server menjawab kode ' + r.status + '.');
    }
    return j;
  }
  /** aksi pengguna yang dijalankan di server (butuh kunci rahasia / layanan luar) */
  async function delegate(action, p) {
    eng().rollback();
    var s = await withTimeout(client().auth.getSession()), tok = s && s.data && s.data.session && s.data.session.access_token;
    if (!tok) throw appErr('UNAUTHENTICATED', 'Sesi berakhir. Silakan login kembali.');
    var j = await edge({ route: 'api', org: orgId(), action: action, payload: p }, tok);
    if (j.ok && action !== 'mp.channels' && action !== 'shop.quoteAdmin') Object.keys(LOADED).forEach(function (n) { if (LOADED[n]) LOADED[n].at = 0; });   // data diubah di server
    if (j.ok === false && j.code === 'AUTH') WHO_AT = 0;
    return j;
  }
  /** toko online publik & struk digital: tanpa login, kode toko = ID organisasi di link (?toko=… / &org=…) */
  function shopOrg() {
    var t = '';
    try { var q = new URLSearchParams(location.search); t = q.get('toko') || q.get('org') || ''; } catch (e) { /* abaikan */ }
    if (/^[0-9a-f-]{36}$/i.test(t)) { try { localStorage.setItem('rposS_shop', t); } catch (e) { /* abaikan */ } return t; }
    try { return localStorage.getItem('rposS_shop') || ''; } catch (e) { return ''; }
  }
  async function pubCall(route, body) {
    var org = shopOrg();
    if (!org) return { ok: false, code: 'ERR', error: 'Link toko tidak lengkap (kode toko tidak ada). Minta link terbaru dari penjual.' };
    return edge(Object.assign({ route: route, org: org }, body));
  }
  /** di Edge Function: aksi toko online publik */
  async function srvPub(action, p) {
    return queued(async function () {
      await whoami(); prepIo(action);
      var w = await runWrite(PUB_WRITE.test(action) ? action : 'pub.other', action, p, null, null, function () { return eng().handlePub(action, p); });
      return w.ok ? { ok: true, data: w.data } : w;
    });
  }
  /** di Edge Function: tugas terjadwal (daily | shopHourly) */
  async function job(name) {
    return queued(async function () {
      await whoami(); prepIo('job.' + name);
      return runWrite(name === 'daily' ? 'job.daily' : 'job.shop', null, {}, null, null, function () { return eng().handleFn(name); });
    });
  }
  /** di Edge Function: HTML struk digital */
  async function receiptHtml(id) {
    return queued(async function () {
      await whoami(); prepIo('receipt');
      var r = await runEngine('fn.receipt', function () { return eng().handleFn('receipt', [String(id || '')]); });
      eng().rollback();
      if (!r.ok) return { ok: false, code: 'ERR', error: r.error };
      return { ok: true, data: { html: r.io && r.io.html } };
    });
  }
  /** halaman ?struk=ID&org=ORG (dibuka pelanggan dari WhatsApp) */
  async function showReceipt() {
    var id = new URLSearchParams(location.search).get('struk') || '', html;
    try { var j = await pubCall('struk', { id: id }); html = j.ok ? j.data.html : null; if (!html) throw new Error(j.error || 'Struk tidak ditemukan.'); }
    catch (e) { html = '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><p style="font:16px system-ui;text-align:center;margin:60px 16px">' + String((e && e.message) || e).replace(/</g, '&lt;') + '</p>'; }
    document.open(); document.write(html); document.close();
  }
  function receiptLink(id) { return location.origin + location.pathname + '?struk=' + encodeURIComponent(id) + '&org=' + encodeURIComponent(orgId() || ''); }

  async function signOut() {
    resetData(); setPiOrg(null);
    try { await client().auth.signOut({ scope: 'local' }); } catch (e) { /* abaikan */ }
  }
  async function switchOrg(id) { setPiOrg(id); resetData(); }

  return {
    STAGE: STAGE, BUILD: BUILD, readOnly: false, READ_ONLY_MSG: READ_ONLY_MSG,
    call: call, signOut: signOut, switchOrg: switchOrg, whoami: whoami, cfgProblem: cfgProblem,
    orgId: function () { return orgId() || ''; }, receiptLink: receiptLink, showReceipt: showReceipt,
    /** dipakai Edge Function "rpos" saja */
    server: function (cfgSrv) { SRV = cfgSrv; if (SRV && SRV.mode === 'srv') WHO_AT = 0; return this; },
    job: job, receiptHtml: receiptHtml,
    capacity: function () { return rpc('rpos_capacity', { p_org: orgId() }); },
    _debug: { META: META, LOADED: function () { return LOADED; }, NEEDS: function () { return NEEDS; }, load: load, toGas: toGas, sortRows: sortRows }
  };
})();

  return RposSupa;
}

/* ===================================================================================
 * Penerima permintaan Edge Function "rpos"
 *   route "pub"   : toko online publik (tanpa login)                     → aksi pub.*
 *   route "struk" : struk digital publik  ?struk=ID&org=ORG               → HTML
 *   route "api"   : aksi pengguna yang butuh kunci rahasia (JWT pengguna) → WA, ongkir admin, marketplace API
 *   route "cron"  : tugas terjadwal tiap jam (header x-rpos-cron = rahasia RPOS_CRON_KEY)
 *   route "file"  : pemindahan foto & lampiran lama Google Drive → Storage (token berkas dari SQL Editor)
 * Kunci server (secret / service_role) hanya ada di sini (variabel lingkungan Supabase), tidak pernah ke browser.
 * Keluaran disensor: nilai kunci rahasia apa pun diganti •••• sebelum dikirim.
 * =================================================================================== */
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-rpos-cron',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// layanan luar yang boleh dihubungi kode Retail POS (mencegah server dipakai menembak alamat lain)
const ALLOW = /^https:\/\/(api\.fonnte\.com|api\.biteship\.com|(app|api)(\.sandbox)?\.midtrans\.com|partner\.shopeemobile\.com|open-api\.tiktokglobalshop\.com|auth\.tiktok-shops\.com)\//;
const NO_API = /^(login|users\.|me\.|sync$|setup\.|pub\.|ping$|license\.activate|backup\.|archive\.)/;
// catatan console.error dari kode .gs (mis. "NEED:Sales" saat data sedang dimuat) tidak perlu memenuhi log
const QUIET = { log() {}, info() {}, warn() {}, error() {} };
const FILE_MIME = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'application/pdf': 'pdf' };

export function makeHandler(deps) {
  const env = (k) => deps.env(k) || '';
  const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
  function firstKey(jsonName, legacyName) {
    try { const o = JSON.parse(env(jsonName) || '{}'); if (o.default) return o.default; const v = Object.values(o)[0]; if (v) return v; } catch (_e) { /* abaikan */ }
    return env(legacyName);
  }
  async function outFetch(url, o) {
    if (!ALLOW.test(String(url))) throw new Error('Alamat layanan luar tidak diizinkan: ' + String(url).split('/')[2]);
    const ctl = new AbortController(); const timer = setTimeout(() => ctl.abort(), 25000);
    try {
      const r = await deps.fetch(url, { method: o.method || 'GET', headers: o.headers || {}, body: o.body, signal: ctl.signal });
      const text = await r.text(), h = {};
      r.headers.forEach((v, k) => { h[k] = v; });
      return { status: r.status, text, headers: h };
    } finally { clearTimeout(timer); }
  }
  function newInstance() {
    const store = {};
    return createRpos({
      localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } },
      navigator: { onLine: true, userAgent: 'rpos-edge' }, console: QUIET, location: { origin: '', pathname: '', search: '' },
      crypto: globalThis.crypto, RPOS_SUPABASE: {}
    });
  }
  // satu mesin per toko untuk pembeli (data dimuat ulang bertahap); dibuang setelah 10 menit diam
  const PUB = new Map();
  function pubInstance(org) {
    const now = Date.now();
    for (const [k, v] of PUB) if (now - v.at > 600000) PUB.delete(k);
    let x = PUB.get(org);
    if (!x) {
      if (PUB.size >= 20) PUB.delete(PUB.keys().next().value);
      x = { rs: newInstance(), at: now }; PUB.set(org, x);
    }
    x.at = now;
    return x.rs;
  }
  function secretValues(sec) {
    const out = [];
    for (const k in sec || {}) {
      const v = sec[k];
      if (!v) continue;
      if (/^mp:/.test(k)) {
        try { const o = JSON.parse(v); ['partnerKey', 'appSecret', 'accessToken', 'refreshToken'].forEach((f) => { if (o[f]) out.push(String(o[f])); }); } catch (_e) { /* abaikan */ }
      } else out.push(String(v));
    }
    return out.filter((v) => v.length >= 6 && v !== '••••');
  }
  function mask(o, vals) {
    if (!vals.length) return o;
    const walk = (x) => {
      if (typeof x === 'string') { let s = x; vals.forEach((v) => { if (s.indexOf(v) >= 0) s = s.split(v).join('••••'); }); return s; }
      if (Array.isArray(x)) return x.map(walk);
      if (x && typeof x === 'object') { const y = {}; for (const k in x) y[k] = walk(x[k]); return y; }
      return x;
    };
    return walk(o);
  }
  function appUrl(b) {
    const fixed = env('RPOS_APP_URL');
    if (fixed) return fixed;
    const a = String((b && b.app) || '');
    return /^https?:\/\/[^\s?#"'<>]+$/.test(a) && a.length < 300 ? a : '';
  }
  async function boot(admin, org) {
    const r = await admin.rpc('rpos_srv_boot', { p_org: org });
    if (r.error) {
      if (/rpos_srv_boot/.test(r.error.message || '') && /find|exist/i.test(r.error.message || '')) throw Object.assign(new Error('SQL Tahap 3 (10_rpos_tahap3_layanan.sql) belum dijalankan di Supabase.'), { code: 'SETUP' });
      throw Object.assign(new Error(r.error.hint === 'NOT_FOUND' ? 'Toko tidak ditemukan. Periksa link toko.' : r.error.message), { code: 'ERR' });
    }
    return r.data;
  }
  function localNow(tz) {
    const f = new Intl.DateTimeFormat('en-CA', { timeZone: tz || 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' });
    const p = {}; f.formatToParts(new Date()).forEach((x) => { p[x.type] = x.value; });
    return { date: p.year + '-' + p.month + '-' + p.day, hour: Number(p.hour) % 24 };
  }
  const randId = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => ('0' + b.toString(16)).slice(-2)).join('');
  const safeName = (n) => String(n || 'berkas').replace(/[^A-Za-z0-9._-]+/g, '-').slice(-60) || 'berkas';
  function b64ToBytes(t) { const s = atob(String(t || '')), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; }

  return async function handler(req) {
    if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
    if (req.method !== 'POST') return json({ ok: false, error: 'Gunakan POST.' }, 405);
    const url = env('SUPABASE_URL'), pub = firstKey('SUPABASE_PUBLISHABLE_KEYS', 'SUPABASE_ANON_KEY'),
      secret = env('RPOS_SECRET_KEY') || firstKey('SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY');
    if (!url || !pub || !secret) return json({ ok: false, code: 'SETUP', error: 'Konfigurasi Edge Function belum lengkap (kunci proyek tidak terbaca).' }, 500);
    let b;
    try { b = await req.json(); } catch (_e) { return json({ ok: false, error: 'Permintaan tidak valid.' }, 400); }
    if (!b || typeof b !== 'object') return json({ ok: false, error: 'Permintaan tidak valid.' }, 400);
    const opts = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };
    const admin = deps.createClient(url, secret, opts);
    try {
      const route = String(b.route || '');
      // ---------------------------------------------------------------- toko online & struk (publik)
      if (route === 'pub' || route === 'struk') {
        const org = String(b.org || '');
        if (!UUID.test(org)) return json({ ok: false, code: 'ERR', error: 'Link toko tidak valid.' });
        const bt = await boot(admin, org);
        const rs = pubInstance(org).server({ mode: 'srv', sb: admin, admin, boot: bt, appUrl: appUrl(b), fetch: outFetch });
        let r;
        if (route === 'struk') r = await rs.receiptHtml(String(b.id || '').slice(0, 64));
        else {
          const action = String(b.action || '');
          if (!/^pub\.[A-Za-z]+$/.test(action)) return json({ ok: false, code: 'ERR', error: 'Aksi tidak dikenal.' });
          r = await rs.call({ action, payload: b.payload || {} }, {});
        }
        return json(mask(r, secretValues(bt.secrets)));
      }
      // ---------------------------------------------------------------- aksi pengguna yang butuh kunci rahasia
      if (route === 'api') {
        const auth = req.headers.get('Authorization') || '';
        if (!/^Bearer\s+eyJ/.test(auth)) return json({ ok: false, code: 'AUTH', error: 'Sesi berakhir. Silakan login kembali.' }, 401);
        const org = String(b.org || ''), action = String(b.action || '');
        if (!UUID.test(org)) return json({ ok: false, code: 'ERR', error: 'Organisasi tidak valid.' });
        if (!action || NO_API.test(action)) return json({ ok: false, code: 'ERR', error: 'Aksi ini tidak dijalankan lewat server layanan.' });
        const user = deps.createClient(url, pub, { ...opts, global: { headers: { Authorization: auth } } });
        const rs = newInstance();
        rs.server({ mode: 'user', sb: user, admin, boot: { secrets: {} }, appUrl: appUrl(b), fetch: outFetch });
        await rs.switchOrg(org);
        const w = await rs.whoami(true).then(() => null, (e) => e);   // pastikan pengguna sah & anggota org ini DULU
        if (w) return json({ ok: false, code: 'AUTH', error: w.message || 'Sesi berakhir. Silakan login kembali.' });
        if (rs.orgId() !== org) return json({ ok: false, code: 'ERR', error: 'Anda bukan anggota organisasi ini.' });
        const bt = await boot(admin, org);
        rs.server({ mode: 'user', sb: user, admin, boot: bt, appUrl: appUrl(b), fetch: outFetch });
        const r = await rs.call({ action, payload: b.payload || {} }, {});
        return json(mask(r, secretValues(bt.secrets)));
      }
      // ---------------------------------------------------------------- tugas terjadwal
      if (route === 'cron') {
        const key = env('RPOS_CRON_KEY');
        if (!key || req.headers.get('x-rpos-cron') !== key) return json({ ok: false, error: 'Kunci jadwal salah atau RPOS_CRON_KEY belum diisi.' }, 401);
        const due = await admin.rpc('rpos_jobs_due_srv');
        if (due.error) throw new Error(due.error.message);
        const t0 = Date.now(), ran = [];
        for (const d of due.data || []) {
          if (b.org && b.org !== d.org) continue;
          if (Date.now() - t0 > 100000) { ran.push({ org: d.org, skip: 'waktu habis, lanjut jam berikutnya' }); continue; }
          const now = localNow(d.tz), last = d.last || {};
          const doDaily = b.force === 'daily' || (now.hour >= d.hour && last.daily !== now.date);
          const doShop = b.force === 'shop' || (d.shop && last.shop !== now.date + 'T' + now.hour);
          if (!doDaily && !doShop) continue;
          const rs = newInstance();
          const bt = await boot(admin, d.org);
          rs.server({ mode: 'srv', sb: admin, admin, boot: bt, appUrl: appUrl(b), fetch: outFetch });
          for (const [job, on, k] of [['shopHourly', doShop, 'shop'], ['daily', doDaily, 'daily']]) {
            if (!on) continue;
            let res;
            try { const r = await rs.job(job); res = r.ok ? 'ok' : 'gagal: ' + r.error; } catch (e) { res = 'gagal: ' + ((e && e.message) || e); }
            await admin.rpc('rpos_job_done_srv', { p_org: d.org, p_job: k, p_key: k === 'daily' ? now.date : now.date + 'T' + now.hour, p_result: res });
            ran.push({ org: d.org, job: k, result: res });
          }
        }
        return json({ ok: true, ran });
      }
      // ---------------------------------------------------------------- pindah berkas Drive → Storage (dari 10_PindahFoto.gs)
      if (route === 'file') {
        const t = await admin.rpc('rpos_file_token_org_srv', { p_token: String(b.token || '') });
        if (t.error) return json({ ok: false, error: t.error.message }, 403);
        const org = t.data;
        if (b.action === 'todo') {
          const r = await admin.rpc('rpos_file_todo_srv', { p_org: org, p_limit: Number(b.limit) || 200 });
          if (r.error) throw new Error(r.error.message);
          return json({ ok: true, org, ...r.data });
        }
        if (b.action === 'put') {
          const ent = String(b.ent || ''), kind = ent === 'Attachments' ? 'lampiran' : 'foto';
          let path = '';
          if (!b.missing) {
            const mime = String(b.mime || '').toLowerCase();
            if (!FILE_MIME[mime]) return json({ ok: false, error: 'Jenis berkas tidak didukung: ' + mime });
            const bytes = b64ToBytes(b.b64);
            if (!bytes.length || bytes.length > 8 * 1024 * 1024) return json({ ok: false, error: 'Ukuran berkas tidak valid (maks 8 MB).' });
            let name = safeName(b.name);
            if (!/\.[a-z0-9]{2,4}$/i.test(name)) name += '.' + FILE_MIME[mime];
            path = org + '/' + kind + '/' + randId() + '-' + name;
            const up = await admin.storage.from('rpos').upload(path, bytes, { contentType: mime, upsert: false });
            if (up.error) throw new Error('Unggah gagal: ' + up.error.message);
          }
          const r = await admin.rpc('rpos_file_relink_srv', { p_org: org, p_ent: ent, p_id: String(b.id || ''), p_old: String(b.old || ''), p_new: path ? 'sb:' + path : '' });
          if (r.error || !r.data) { if (path) await admin.storage.from('rpos').remove([path]); }
          if (r.error) throw new Error(r.error.message);
          return json({ ok: true, moved: !!r.data, file: path ? 'sb:' + path : '' });
        }
        return json({ ok: false, error: 'Aksi berkas tidak dikenal.' });
      }
      return json({ ok: false, error: 'Rute tidak dikenal.' }, 404);
    } catch (e) {
      return json({ ok: false, code: (e && e.code) || 'ERR', error: String((e && e.message) || e).slice(0, 400) });
    }
  };
}

Deno.serve(makeHandler({ createClient, env: (k) => Deno.env.get(k), fetch: (u, o) => fetch(u, o) }));
