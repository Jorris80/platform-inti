/* UMG ↔ Supabase (Platform Inti) — pengganti "dapur" GAS 05_Api.gs.
 * Tampilan UMG tidak diubah: Api.call(aksi, data) diteruskan ke sini dan hasilnya dibentuk
 * persis seperti jawaban GAS ({ ok, data } / { ok:false, error:{ code, message } }).
 *
 * TAHAP 2a (baca data): health, branding.get, db.info, auth.login, auth.logout, boot,
 *   features.list, media.get, users.list, audit.list, license.status.
 * TAHAP 2b (tulis data): sync.push (+ unggah foto ke Storage), features.review,
 *   projects.save/delete, layers.save/delete.
 * TAHAP 2c (pengaturan & akun): settings.save (+ logo ke Storage), profile.save (+ foto),
 *   profile.password (Supabase Auth), users.save (akun baru via Supabase Auth), license.activate.
 * → Ke-22 aksi GAS sudah berjalan di Supabase.
 */
'use strict';
var SupaApi = (function () {
  var STAGE = '2c'; var BUILD = '2c-dok1';
  var NEXT = {};   // semua aksi sudah dipindah
  var TIMEOUT = 45000;
  var sb = null;

  // ---------------------------------------------------------------- konfigurasi
  function cfg() {
    var c = window.UMG_SUPABASE || {};
    var url = String(c.url || '').trim().replace(/\s+/g, '').replace(/\/(rest|auth|storage|realtime|functions)\/v1.*$/i, '').replace(/\/+$/, '');
    var key = String(c.key || '').replace(/\s+/g, '');
    return { url: url, key: key };
  }
  function cfgProblem() {
    var c = cfg();
    if (!c.url || c.url.indexOf('GANTI') >= 0) return 'Alamat Supabase belum diisi di umg/config.js.';
    if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(c.url)) return 'Alamat Supabase di umg/config.js harus berbentuk https://xxxx.supabase.co';
    if (!c.key || c.key.indexOf('GANTI') >= 0) return 'Kunci publik (publishable key) belum diisi di umg/config.js.';
    if (/^sb_secret_/.test(c.key)) return 'umg/config.js berisi SECRET key — DILARANG. Ganti dengan publishable key (sb_publishable_…).';
    return '';
  }
  function projectRef() { return (/^https:\/\/([a-z0-9-]+)\.supabase\.co/i.exec(cfg().url) || [])[1] || ''; }
  function client() {
    if (sb) return sb;
    var p = cfgProblem(); if (p) throw appErr('SETUP', p);
    if (!window.supabase || !window.supabase.createClient) throw netErr('Pustaka Supabase belum termuat (cek koneksi lalu muat ulang).');
    var c = cfg();
    sb = window.supabase.createClient(c.url, c.key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } });
    return sb;
  }

  // ---------------------------------------------------------------- galat
  function appErr(code, message) { var e = new Error(message); e.appCode = code; return e; }
  function netErr(message) { var e = new Error(message || 'Tidak dapat terhubung ke server.'); e.network = true; return e; }
  function isNet(e) {
    if (!navigator.onLine) return true;
    var m = String((e && e.message) || e || '').toLowerCase();
    return /failed to fetch|networkerror|load failed|network request failed|fetch failed|timeout|aborted|err_internet/.test(m);
  }
  /** Ubah galat Supabase menjadi { code, message } ala GAS, atau lempar ulang bila masalah jaringan. */
  function toFail(e) {
    if (e && e.appCode) return { code: e.appCode, message: e.message };
    if (e && e.network) throw e;
    if (isNet(e)) throw netErr(navigator.onLine ? 'Tidak dapat terhubung ke Supabase.' : 'Perangkat sedang offline.');
    var msg = String((e && e.message) || e || 'Permintaan gagal.'), code = (e && e.hint) || '';
    if (/^[A-Z_]{3,30}$/.test(code)) return { code: code, message: msg };
    if (/Invalid login credentials/i.test(msg)) return { code: 'BAD_CREDENTIALS', message: 'Email atau password salah.' };
    if (/Email not confirmed/i.test(msg)) return { code: 'BAD_CREDENTIALS', message: 'Email belum dikonfirmasi. Buka email konfirmasi dari Supabase dulu.' };
    if (/permission denied for function|JWT|not authenticated/i.test(msg) || (e && (e.code === 'PGRST301' || e.status === 401))) {
      return { code: 'UNAUTHENTICATED', message: 'Sesi berakhir. Silakan login kembali.' };
    }
    if ((e && e.code === 'PGRST202') || /Could not find the function/i.test(msg)) {
      return { code: 'SETUP', message: 'Fungsi database Tahap ' + STAGE + ' belum dipasang. Jalankan file SQL Tahap 2a, 2b & 2c (folder supabase/migrations) di Supabase → SQL Editor.' };
    }
    if (/row-level security|permission denied/i.test(msg)) return { code: 'FORBIDDEN', message: 'Anda tidak punya izin untuk tindakan ini (cek role / lisensi).' };
    if (/Too Many Requests|rate limit/i.test(msg)) return { code: 'RATE_LIMIT', message: 'Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.' };
    return { code: 'INTERNAL', message: msg.substr(0, 300) };
  }
  function withTimeout(p) {
    return Promise.race([p, new Promise(function (_, rej) { setTimeout(function () { rej(netErr('Server tidak menjawab (timeout).')); }, TIMEOUT); })]);
  }

  // ---------------------------------------------------------------- bantu
  function orgId() { try { return localStorage.getItem('umg_org') || null; } catch (e) { return null; } }
  function setOrg(id) { try { if (id) localStorage.setItem('umg_org', id); else localStorage.removeItem('umg_org'); } catch (e) { /* abaikan */ } }
  async function rpc(name, args) {
    var r = await withTimeout(client().rpc(name, args || {}));
    if (r.error) throw r.error;
    return r.data;
  }
  async function needSession() {
    var r = await withTimeout(client().auth.getSession());
    var s = r && r.data && r.data.session;
    if (!s) throw appErr('UNAUTHENTICATED', 'Sesi berakhir. Silakan login kembali.');
    return s;
  }
  function blobToDataUrl(blob) {
    return new Promise(function (res, rej) { var fr = new FileReader(); fr.onload = function () { res(fr.result); }; fr.onerror = function () { rej(fr.error); }; fr.readAsDataURL(blob); });
  }
  async function urlToDataUrl(url) {
    var r = await withTimeout(fetch(url, { mode: 'cors', credentials: 'omit' }));
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return blobToDataUrl(await r.blob());
  }
  /** Gambar pengganti untuk foto yang masih tersimpan di Google Drive (dipindah di Tahap 2b). */
  function drivePlaceholder() {
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="320" viewBox="0 0 480 320"><rect width="480" height="320" fill="#f1f5f9"/>' +
      '<rect x="190" y="90" width="100" height="76" rx="10" fill="none" stroke="#94a3b8" stroke-width="6"/><circle cx="240" cy="128" r="18" fill="none" stroke="#94a3b8" stroke-width="6"/>' +
      '<text x="240" y="215" font-family="sans-serif" font-size="20" text-anchor="middle" fill="#475569">Foto masih di Google Drive</text>' +
      '<text x="240" y="245" font-family="sans-serif" font-size="15" text-anchor="middle" fill="#64748b">dipindah ke Supabase pada Tahap 2b</text></svg>';
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }
  /** Selama tahap 2a: paksa baca-saja + beri keterangan, tanpa menyembunyikan status lisensi asli. */
  function stageLicense(lic) {
    lic = Object.assign({}, lic || {});
    if (STAGE === '2a') {
      lic.read_only = true;
      lic.message = 'Uji Tahap 2a: data hanya bisa DILIHAT. Simpan, edit & sinkron aktif setelah Tahap 2b.' + (lic.message ? ' · ' + lic.message : '');
    }
    return lic;
  }
  function fixBoot(b) {
    b.license = stageLicense(b.license);
    b.app = b.app || {}; b.app.db = Object.assign({ backend: 'supabase' }, b.app.db || {}, { project: projectRef() });
    if (b.org && b.org.id) setOrg(b.org.id);
    return b;
  }

  // ---------------------------------------------------------------- aksi
  var H = {};

  H['health'] = async function () { return rpc('umg2_health'); };

  H['db.info'] = async function () {
    var cur = (window.S && S.serverApp && S.serverApp.db) || {};
    return Object.assign({ backend: 'supabase' }, cur, { project: projectRef() });
  };

  H['branding.get'] = async function () {
    var b = await rpc('umg2_branding', { p_org: orgId() });
    var url = b.logo_url || ''; delete b.logo_url;
    b.logo = '';
    if (url) {   // data URL: aman untuk cetak PDF & tampil offline
      try { b.logo = await urlToDataUrl(url); }
      catch (e) { if (isNet(e) || e.network) throw netErr('Logo belum bisa diunduh (offline).'); b.logo = ''; }   // offline: logo tersimpan tetap dipakai
    }
    return b;
  };

  H['auth.login'] = async function (p) {
    var email = String(p.username || '').trim().toLowerCase(), pass = String(p.password || '');
    if (!email || !pass) throw appErr('VALIDATION', 'Email dan password wajib diisi.');
    if (email.indexOf('@') < 0) throw appErr('VALIDATION', 'Masuk memakai EMAIL akun Platform Inti (bukan username UMG lama).');
    var r = await withTimeout(client().auth.signInWithPassword({ email: email, password: pass }));
    if (r.error) throw r.error;
    var boot;
    try { boot = await rpc('umg2_boot', { p_org: orgId(), p_since: null }); }
    catch (e) { var f = toFail(e); if (f.code === 'NO_ORG' || f.code === 'FORBIDDEN' || f.code === 'DISABLED') await client().auth.signOut({ scope: 'local' }).catch(function () { }); throw e; }
    var s = r.data.session;
    return { token: 'sb:' + s.user.id, expires_at: new Date((s.expires_at || 0) * 1000).toISOString(), boot: fixBoot(boot) };
  };

  H['auth.logout'] = async function () {
    try { await withTimeout(rpc('umg2_live_stop', { p_org: orgId() }), 5000); } catch (e) { /* berhenti sendiri saat waktunya habis */ }
    await client().auth.signOut({ scope: 'local' }).catch(function () { /* tetap keluar di perangkat ini */ });
    return { logged_out: true };
  };

  H['boot'] = async function (p) {
    await needSession();
    return fixBoot(await rpc('umg2_boot', { p_org: orgId(), p_since: p.since || null }));
  };

  H['features.list'] = async function (p) {
    await needSession();
    return rpc('umg2_features_page', { p_org: orgId(), p_project: p.project_id || null, p_since: p.since || null, p_offset: Number(p.offset) || 0, p_limit: Number(p.limit) || 500 });
  };

  H['media.get'] = async function (p) {
    var ref = String(p.ref || '').trim();
    if (!ref || ref.length > 300) throw appErr('VALIDATION', 'Referensi foto kosong / tidak valid.');
    if (ref.indexOf('drive:') === 0) return { ref: ref, data: drivePlaceholder(), legacy: true };
    if (ref.indexOf('storage:') === 0) {
      await needSession();
      var r = await withTimeout(client().storage.from('files').download(ref.substr(8)));
      if (r.error) { if (isNet(r.error)) throw r.error; throw appErr('NOT_FOUND', 'Foto tidak ditemukan.'); }
      return { ref: ref, data: await blobToDataUrl(r.data) };
    }
    if (/^https:\/\//.test(ref)) return { ref: ref, data: await urlToDataUrl(ref) };
    throw appErr('NOT_FOUND', 'Foto tidak ditemukan.');
  };

  H['users.list'] = async function () { await needSession(); return rpc('umg2_users_list', { p_org: orgId() }); };

  H['audit.list'] = async function (p) { await needSession(); return rpc('umg2_audit_list', { p_org: orgId(), p_limit: Math.min(Number(p.limit) || 200, 1000) }); };

  H['license.status'] = async function () { await needSession(); return stageLicense(await rpc('umg2_license_status', { p_org: orgId() })); };

  // ---------------------------------------------------------------- TAHAP 2b: tulis
  var IMG_RE = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/;
  var IMG_MAGIC = { jpeg: '/9j/', png: 'iVBOR', webp: 'UklGR' };
  var MAX_PHOTO_CHARS = 900000;   // sama dengan APP.MAX_PHOTO_CHARS di GAS (~650 KB)

  /** Organisasi aktif. Bila belum tersimpan di perangkat (storage browser dibersihkan / diblokir), tanyakan ke server. */
  async function needOrg() {
    var o = orgId();
    if (o) return o;
    try { var b = await rpc('umg2_boot', { p_org: null, p_since: '9999-01-01T00:00:00Z' }); if (b && b.org && b.org.id) { setOrg(b.org.id); return b.org.id; } }
    catch (e) { var f = toFail(e); if (f.code === 'NO_ORG') throw e; }
    throw appErr('NO_ORG', 'Organisasi belum terpilih. Keluar, lalu login kembali (jangan pakai mode penyamaran / browser dari WhatsApp).');
  }

  /** Foto baru (data URL) → unggah ke Storage files/<org>/umg/photos/<id fitur>/<op>_<n>.jpg, ganti dengan ref "storage:…".
   *  Nama file tetap (op_id + urutan) → bila sinkron diulang, file yang sama ditimpa, bukan dobel. */
  async function preparePhotos(org, op) {
    if (!op || op.type !== 'upsert' || !op.data || !Array.isArray(op.data.photos)) return op;
    var fid = String(op.data.id || '');
    if (!/^[A-Za-z0-9-]{8,64}$/.test(fid) || !/^[A-Za-z0-9-]{8,64}$/.test(String(op.op_id || ''))) return op;   // server yang menolak
    var out = [];
    for (var i = 0; i < op.data.photos.length && i < 7; i++) {
      var ph = op.data.photos[i];
      if (typeof ph !== 'string' || ph.indexOf('data:') !== 0) { out.push(ph); continue; }
      if (ph.length > MAX_PHOTO_CHARS) throw appErr('FILE_TOO_LARGE', 'Foto terlalu besar (maks ' + Math.round(MAX_PHOTO_CHARS / 1370) + ' KB).');
      var m = IMG_RE.exec(ph);
      if (!m) throw appErr('BAD_FILE', 'Foto harus JPEG/PNG/WebP.');
      if (m[2].indexOf(IMG_MAGIC[m[1]]) !== 0) throw appErr('BAD_FILE', 'Isi file tidak sesuai format ' + m[1] + '.');
      var bin = atob(m[2]), arr = new Uint8Array(bin.length);
      for (var k = 0; k < bin.length; k++) arr[k] = bin.charCodeAt(k);
      var path = org + '/umg/photos/' + fid + '/' + op.op_id + '_' + i + '.' + (m[1] === 'jpeg' ? 'jpg' : m[1]);
      var r = await withTimeout(client().storage.from('files').upload(path, new Blob([arr], { type: 'image/' + m[1] }), { upsert: true, contentType: 'image/' + m[1], cacheControl: '31536000' }));
      if (r.error) {
        var st = Number(r.error.statusCode || r.error.status || 0);
        if (isNet(r.error) || st >= 500 || st === 429) throw netErr('Unggah foto tertunda (jaringan/server). Akan dicoba lagi.');
        if (st === 403 || /row-level security|Unauthorized|permission/i.test(r.error.message || '')) throw (await quotaErr()) || appErr('FORBIDDEN', 'Tidak diizinkan mengunggah foto (cek role UMG / lisensi).');
        if (st === 413 || /too large|exceeded/i.test(r.error.message || '')) throw appErr('FILE_TOO_LARGE', 'Foto terlalu besar untuk penyimpanan.');
        throw appErr('UPLOAD_FAILED', 'Unggah foto gagal: ' + String(r.error.message || r.error).substr(0, 120));
      }
      out.push('storage:' + path);
    }
    var copy = Object.assign({}, op); copy.data = Object.assign({}, op.data, { photos: out });
    return copy;
  }

  H['sync.push'] = async function (p) {
    await needSession();
    var org = (await needOrg()), ops = Array.isArray(p.ops) ? p.ops : [], early = {}, send = [];
    if (!ops.length) return { results: [] };
    for (var i = 0; i < ops.length; i++) {
      try { send.push(await preparePhotos(org, ops[i])); }
      catch (e) {
        if (e.network || isNet(e)) throw (e.network ? e : netErr('Unggah foto tertunda (jaringan).'));
        early[ops[i].op_id] = { op_id: ops[i].op_id, status: 'error', code: e.appCode || 'BAD_FILE', message: e.message, permanent: e.appCode !== 'QUOTA_FULL' };   // kuota penuh: tetap antre, dicoba lagi otomatis
      }
    }
    var res = send.length ? await rpc('umg2_sync_push', { p_org: org, p_ops: send }) : { results: [] };
    var by = {}, rm = [];
    (res.results || []).forEach(function (r) {
      by[r.op_id] = r;
      (r.removed_photos || []).forEach(function (ref) { if (typeof ref === 'string' && ref.indexOf('storage:') === 0) rm.push(ref.substr(8)); });
      delete r.removed_photos;
    });
    if (rm.length) client().storage.from('files').remove(rm).catch(function () { /* sisa file dibersihkan admin */ });
    return { results: ops.map(function (o) {
      return early[o.op_id] || by[o.op_id] || { op_id: o.op_id, status: 'error', code: 'INTERNAL', message: 'Server tidak menjawab operasi ini.', permanent: false };
    }) };
  };

  H['features.review'] = async function (p) {
    await needSession();
    return rpc('umg2_feature_review', { p_org: (await needOrg()), p_id: String(p.id || ''), p_decision: String(p.decision || ''), p_note: String(p.note || ''),
      p_base_version: p.base_version === undefined || p.base_version === null ? null : Number(p.base_version) });
  };
  H['projects.save'] = async function (p) { await needSession(); return rpc('umg2_project_save', { p_org: (await needOrg()), p: p }); };
  H['projects.delete'] = async function (p) { await needSession(); return rpc('umg2_project_delete', { p_org: (await needOrg()), p_id: String(p.id || '') }); };
  H['layers.save'] = async function (p) { await needSession(); return rpc('umg2_layer_save', { p_org: (await needOrg()), p: p }); };
  // ---------------------------------------------------------------- Lokasi langsung (live location)
  H['live.share'] = async function (p) { await needSession(); return rpc('umg2_live_share', { p_org: (await needOrg()), p: p || {} }); };
  H['live.stop'] = async function () { await needSession(); return rpc('umg2_live_stop', { p_org: orgId() }); };
  H['live.list'] = async function () { await needSession(); return rpc('umg2_live_list', { p_org: (await needOrg()) }); };
  H['features.bulk_delete'] = async function (p) { await needSession(); return rpc('umg2_features_bulk_delete', { p_org: (await needOrg()), p_layer: String(p.layer_id || ''), p_ids: Array.isArray(p.ids) ? p.ids.map(String) : null }); };
  H['layers.relhelp'] = async function (p) { await needSession(); return rpc('umg2_layer_relhelp', { p_org: (await needOrg()), p_id: String(p.id || ''), p_on: !!p.on }); };
  H['layers.share'] = async function (p) { await needSession(); return rpc('umg2_layer_share', { p_org: (await needOrg()), p_id: String(p.id || ''), p_mode: String(p.mode || 'own') }); };
  H['layers.lock'] = async function (p) { await needSession(); return rpc('umg2_layer_lock', { p_org: (await needOrg()), p_id: String(p.id || ''), p_locked: !!p.locked }); };
  H['layers.delete'] = async function (p) { await needSession(); return rpc('umg2_layer_delete', { p_org: (await needOrg()), p_id: String(p.id || '') }); };

  // ---------------------------------------------------------------- Kuota penyimpanan organisasi
  H['storage.usage'] = async function () { await needSession(); return rpc('umg2_storage_usage', { p_org: (await needOrg()) }); };
  function mbText(b) { b = Number(b) || 0; return b >= 1073741824 ? (b / 1073741824).toFixed(2).replace('.', ',') + ' GB' : Math.round(b / 1048576) + ' MB'; }
  /** Unggahan ditolak (403)? Cek apakah karena kuota organisasi penuh → pesan yang jelas. */
  async function quotaErr() {
    try { var u = await rpc('umg2_storage_usage', { p_org: orgId() }); if (u && u.full) return appErr('QUOTA_FULL', 'Kuota penyimpanan organisasi penuh (' + mbText(u.used) + ' dari ' + mbText(u.quota) + '). Data tetap tersimpan di HP dan akan dikirim lagi setelah ada ruang — hapus file yang tidak dipakai atau minta penyedia menambah kuota.'); } catch (e) { }
    return null;
  }

  // ---------------------------------------------------------------- Layer referensi TIM (GeoTIFF/GeoPDF/SHP/KML/PMTiles)
  function refPath(org, id, name) { var nm = String(name || 'file').replace(/[^A-Za-z0-9._-]+/g, '_').replace(/^_+/, '').slice(-80) || 'file'; return org + '/umg/refs/' + id + '/' + nm; }
  function longOp(p, ms) { return Promise.race([p, new Promise(function (_, rej) { setTimeout(function () { rej(netErr('Unggah/unduh terlalu lama — periksa sinyal lalu coba lagi.')); }, ms); })]); }
  H['refs.list'] = async function () { await needSession(); return rpc('umg2_refs_list', { p_org: (await needOrg()) }); };
  H['refs.save'] = async function (p) { await needSession(); return rpc('umg2_ref_save', { p_org: (await needOrg()), p: p }); };
  H['refs.delete'] = async function (p) {
    await needSession();
    var r = await rpc('umg2_ref_delete', { p_org: (await needOrg()), p_id: String(p.id || '') });
    if (r && r.file_path) client().storage.from('files').remove([r.file_path]).catch(function () { /* sisa file dibersihkan admin */ });
    return r;
  };
  /** Unggah file referensi (Blob) → { path }. Batas ukuran mengikuti paket Supabase (gratis: 50 MB/file). */
  H['refs.upload'] = async function (p) {
    await needSession();
    if (!p.blob || !p.id || !/^[A-Za-z0-9_-]{1,64}$/.test(p.id)) throw appErr('VALIDATION', 'File tidak valid.');
    var path = refPath(await needOrg(), p.id, p.name);
    var r = await longOp(client().storage.from('files').upload(path, p.blob, { upsert: true, contentType: p.type || p.blob.type || 'application/octet-stream', cacheControl: '31536000' }), 1800000);
    if (r.error) {
      var er = r.error, msg = String(er.message || '');
      if (isNet(er)) throw er;
      if (String(er.statusCode) === '413' || /exceed|too large|maximum allowed size|payload/i.test(msg)) throw appErr('PAYLOAD_TOO_LARGE', 'File terlalu besar untuk penyimpanan Supabase (paket gratis: maks. 50 MB per file).');
      if (/row-level|unauthori|403/i.test(msg) || String(er.statusCode) === '403') throw (await quotaErr()) || appErr('FORBIDDEN', 'Hanya admin/supervisor yang dapat membagikan layer ke tim.');
      throw appErr('STORAGE', 'Gagal mengunggah: ' + msg);
    }
    return { path: path };
  };
  /** URL bertanda tangan (default 1 hari) — untuk PMTiles online (mendukung HTTP Range). */
  H['refs.url'] = async function (p) {
    await needSession();
    var r = await withTimeout(client().storage.from('files').createSignedUrl(String(p.path || ''), Number(p.expires) || 86400));
    if (r.error) { if (isNet(r.error)) throw r.error; throw appErr('NOT_FOUND', 'File layer referensi tidak ditemukan.'); }
    return { url: r.data.signedUrl };
  };
  H['refs.download'] = async function (p) {
    await needSession();
    var r = await longOp(client().storage.from('files').download(String(p.path || '')), 1800000);
    if (r.error) { if (isNet(r.error)) throw r.error; throw appErr('NOT_FOUND', 'File layer referensi tidak ditemukan.'); }
    return { blob: r.data };
  };

  // ---------------------------------------------------------------- Dokumen proyek & data peta
  var DOC_MIME = { pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', txt: 'text/plain', csv: 'text/csv', zip: 'application/zip',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    doc: 'application/msword', xls: 'application/vnd.ms-excel', ppt: 'application/vnd.ms-powerpoint' };
  var docUp = {};   // file yang sudah terunggah tetapi keterangannya belum tersimpan (sinyal putus) → percobaan ulang tidak mengunggah dua kali
  H['docs.list'] = async function () {
    await needSession();
    try { return await rpc('umg2_docs_list', { p_org: (await needOrg()) }); }
    catch (e) {
      if (e && (e.code === 'PGRST202' || /Could not find the function/i.test(e.message || ''))) throw appErr('SETUP', 'Fitur Dokumen belum dipasang di database. Jalankan file SQL 20261224000001_umg_dokumen.sql di Supabase → SQL Editor.');
      throw e;
    }
  };
  H['docs.save'] = async function (p) {
    await needSession();
    var org = await needOrg(), q = Object.assign({}, p), blob = q.blob, path = null; delete q.blob;
    if (blob && docUp[p.id] && docUp[p.id].blob === blob) path = docUp[p.id].path;
    else if (blob) {
      if (!/^[A-Za-z0-9_-]{1,64}$/.test(String(p.id || ''))) throw appErr('VALIDATION', 'File tidak valid.');
      if (blob.size > 20971520) throw appErr('PAYLOAD_TOO_LARGE', 'File terlalu besar (maks. 20 MB). Simpan di Google Drive lalu pakai tautan.');
      var nm = String(p.file_name || 'dokumen').replace(/[^A-Za-z0-9._-]+/g, '_').replace(/^[_.]+/, '').slice(-80) || 'dokumen', ext = (/\.([a-z0-9]+)$/i.exec(nm) || [])[1];
      // nama folder acak per percobaan: unggahan ulang setelah gagal tidak bentrok dengan sisa file lama
      path = org + '/umg/docs/' + p.id + '/' + Date.now().toString(36) + '-' + nm;
      var r = await longOp(client().storage.from('files').upload(path, blob, { upsert: false, contentType: DOC_MIME[String(ext || '').toLowerCase()] || 'application/octet-stream', cacheControl: '3600' }), 600000);
      if (r.error) {
        var er = r.error, msg = String(er.message || '');
        if (isNet(er)) throw er;
        if (String(er.statusCode) === '413' || /exceed|too large|maximum allowed size|payload/i.test(msg)) throw appErr('PAYLOAD_TOO_LARGE', 'File terlalu besar untuk penyimpanan Supabase.');
        if (/row-level|unauthori|403/i.test(msg) || String(er.statusCode) === '403') {
          if (await quotaErr()) throw appErr('QUOTA_FULL', 'Penyimpanan organisasi penuh, dokumen belum terunggah. Hapus file yang tidak dipakai, atau pakai tautan Google Drive.');
          throw appErr('FORBIDDEN', 'Hanya admin/supervisor yang dapat mengunggah dokumen.');
        }
        throw appErr('STORAGE', 'Gagal mengunggah: ' + msg);
      }
      docUp[p.id] = { blob: blob, path: path };
    }
    if (blob) { q.file_path = path; q.size = blob.size; }
    try {
      var d = await rpc('umg2_doc_save', { p_org: org, p: q }); delete docUp[p.id]; return d;
    } catch (e) {
      if (isNet(e) || (e && e.network) || /JWT/i.test((e && e.message) || '')) throw e;   // boleh jadi tersimpan / dicoba lagi: file jangan dihapus
      delete docUp[p.id];
      if (path) client().storage.from('files').remove([path]).catch(function () { /* sisa file dibersihkan admin */ });
      throw e;
    }
  };
  H['docs.delete'] = async function (p) {
    await needSession();
    var r = await rpc('umg2_doc_delete', { p_org: (await needOrg()), p_id: String(p.id || '') });
    if (r && r.file_path) { try { await withTimeout(client().storage.from('files').remove([r.file_path])); } catch (e) { /* sisa file dibersihkan admin */ } }
    return r;
  };
  /** Tautan sementara (1 jam) untuk membuka file. */
  H['docs.url'] = async function (p) {
    await needSession();
    var r = await withTimeout(client().storage.from('files').createSignedUrl(String(p.path || ''), 3600));
    if (r.error) { if (isNet(r.error)) throw r.error; throw appErr('NOT_FOUND', 'File dokumen tidak ditemukan atau Anda tidak berhak membukanya.'); }
    return { url: r.data.signedUrl };
  };

  // ---------------------------------------------------------------- TAHAP 2c: pengaturan & akun
  var MAX_LOGO_CHARS = 400000, MAX_AVATAR_CHARS = 250000;   // sama dengan APP.* di GAS

  /** Alamat Platform Inti (induk folder /umg/) — tujuan link reset password & konfirmasi email. */
  function platformUrl() { return location.origin + location.pathname.replace(/umg\/.*$/, '').replace(/\/?$/, '/'); }

  function later(msg) { setTimeout(function () { if (typeof window.toast === 'function') window.toast(msg, 'ok', 8000); }, 700); }

  /** Klien Supabase sementara (tanpa menyimpan sesi) — untuk cek password lama & membuat akun baru tanpa mengganggu sesi admin. */
  function tempClient() {
    var c = cfg();
    return window.supabase.createClient(c.url, c.key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'umg-tmp-' + Date.now() } });
  }

  function checkPassword(pw) {
    pw = String(pw || '');
    if (pw.length < 8) throw appErr('WEAK_PASSWORD', 'Password minimal 8 karakter.');
    if (pw.length > 128) throw appErr('WEAK_PASSWORD', 'Password maksimal 128 karakter.');
    if (!/[A-Za-z]/.test(pw) || !/[0-9]/.test(pw)) throw appErr('WEAK_PASSWORD', 'Password harus mengandung huruf dan angka.');
    return pw;
  }

  /** Unggah gambar (data URL) ke bucket publik "branding" → alamat publik https. */
  async function uploadBranding(dataUrl, path, maxChars, label) {
    dataUrl = String(dataUrl || '');
    if (dataUrl.length > maxChars) throw appErr('FILE_TOO_LARGE', label + ' terlalu besar (maks ' + Math.round(maxChars / 1370) + ' KB).');
    var m = IMG_RE.exec(dataUrl);
    if (!m) throw appErr('BAD_FILE', label + ' harus JPEG/PNG/WebP.');
    if (m[2].indexOf(IMG_MAGIC[m[1]]) !== 0) throw appErr('BAD_FILE', 'Isi file tidak sesuai format ' + m[1] + '.');
    var bin = atob(m[2]), arr = new Uint8Array(bin.length);
    for (var k = 0; k < bin.length; k++) arr[k] = bin.charCodeAt(k);
    path = path + '.' + (m[1] === 'jpeg' ? 'jpg' : m[1]);
    var r = await withTimeout(client().storage.from('branding').upload(path, new Blob([arr], { type: 'image/' + m[1] }), { upsert: true, contentType: 'image/' + m[1], cacheControl: '31536000' }));
    if (r.error) {
      var st = Number(r.error.statusCode || r.error.status || 0);
      if (isNet(r.error) || st >= 500) throw netErr('Unggah ' + label.toLowerCase() + ' gagal (jaringan). Coba lagi.');
      if (st === 403 || /row-level security|Unauthorized|permission/i.test(r.error.message || '')) throw (await quotaErr()) || appErr('FORBIDDEN', 'Tidak diizinkan mengunggah ' + label.toLowerCase() + '.');
      throw appErr('UPLOAD_FAILED', 'Unggah ' + label.toLowerCase() + ' gagal: ' + String(r.error.message || r.error).substr(0, 120));
    }
    return client().storage.from('branding').getPublicUrl(path).data.publicUrl;
  }

  /** Hapus file lama di bucket branding bila memang di folder yang diizinkan (gagal = diabaikan). */
  function removeBranding(url, mustContain) {
    var mark = '/storage/v1/object/public/branding/', i = String(url || '').indexOf(mark);
    if (i < 0) return;
    var path = decodeURIComponent(url.substr(i + mark.length).split('?')[0]);
    if (path.indexOf(mustContain) !== 0) return;
    client().storage.from('branding').remove([path]).catch(function () { });
  }

  H['settings.save'] = async function (p) {
    await needSession();
    var org = (await needOrg()), body = Object.assign({}, p);
    if (typeof body.logo === 'string' && body.logo.indexOf('data:') === 0) body.logo = await uploadBranding(body.logo, org + '/umg/logo-' + Date.now(), MAX_LOGO_CHARS, 'Logo');
    var r = await rpc('umg2_settings_save', { p_org: org, p: body });
    if (r._old_logo) removeBranding(r._old_logo, org + '/umg/');
    delete r._old_logo;
    return r;
  };

  H['profile.save'] = async function (p) {
    var s = await needSession(), org = (await needOrg()), body = Object.assign({}, p);
    if (typeof body.photo === 'string' && body.photo.indexOf('data:') === 0) body.photo = await uploadBranding(body.photo, org + '/avatars/' + s.user.id + '-' + Date.now(), MAX_AVATAR_CHARS, 'Foto profil');
    var me = await rpc('umg2_profile_save', { p_org: org, p: body });
    if (me._old_photo) removeBranding(me._old_photo, org + '/avatars/' + s.user.id + '-');
    delete me._old_photo;
    return me;
  };

  H['profile.password'] = async function (p) {
    var s = await needSession(), np = checkPassword(p.new_password);
    var chk = await withTimeout(tempClient().auth.signInWithPassword({ email: s.user.email, password: String(p.old_password || '') }));
    if (chk.error) {
      if (isNet(chk.error)) throw netErr();
      if (/Invalid login credentials/i.test(chk.error.message || '')) throw appErr('BAD_CREDENTIALS', 'Password lama salah.');
      throw chk.error;
    }
    if (String(p.old_password) === np) throw appErr('VALIDATION', 'Password baru harus berbeda dari password lama.');
    var r = await withTimeout(client().auth.updateUser({ password: np }));
    if (r.error) {
      if (/different from the old/i.test(r.error.message || '')) throw appErr('VALIDATION', 'Password baru harus berbeda dari password lama.');
      if (/weak|characters|at least/i.test(r.error.message || '')) throw appErr('WEAK_PASSWORD', 'Password ditolak Supabase: ' + r.error.message);
      throw r.error;
    }
    await client().auth.signOut({ scope: 'global' }).catch(function () { });   // cabut semua sesi, seperti versi GAS
    return { changed: true, relogin: true };
  };

  H['users.save'] = async function (p) {
    await needSession();
    var org = (await needOrg()), body = Object.assign({}, p), notes = [], pw = body.password;
    delete body.password;
    if (!body.id) {
      var email = String(body.username || '').trim().toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw appErr('VALIDATION', 'Isi EMAIL pengguna (bukan username) yang valid.');
      body.username = email;
      if (pw) {
        checkPassword(pw);
        var su = await withTimeout(tempClient().auth.signUp({ email: email, password: pw, options: { data: { full_name: String(body.name || '').trim() }, emailRedirectTo: platformUrl() } }));
        if (su.error) {
          if (isNet(su.error)) throw netErr();
          if (/already (registered|exists)/i.test(su.error.message || '') || su.error.code === 'user_already_exists') notes.push('Email ini sudah punya akun — ybs login dengan password miliknya sendiri.');
          else if (/rate limit|too many/i.test(su.error.message || '')) throw appErr('RATE_LIMIT', 'Batas pengiriman email Supabase tercapai. Coba lagi nanti, atau minta ybs mendaftar sendiri di Platform Inti.');
          else if (/password/i.test(su.error.message || '')) throw appErr('WEAK_PASSWORD', 'Password ditolak Supabase: ' + su.error.message);
          else throw su.error;
        } else if (su.data && su.data.user && su.data.user.identities && su.data.user.identities.length === 0) {
          notes.push('Email ini sudah punya akun — ybs login dengan password miliknya sendiri.');
        } else if (su.data && !su.data.session) {
          notes.push('Akun dibuat. Pengguna harus membuka email konfirmasi dari Supabase dulu, lalu login dengan password awal.');
        } else notes.push('Akun dibuat — pengguna bisa langsung login dengan email & password awal.');
      }
    }
    var r = await rpc('umg2_user_save', { p_org: org, p: body });
    if (body.id && pw) {
      var rs = await withTimeout(client().auth.resetPasswordForEmail(r.username, { redirectTo: platformUrl() }));
      notes.push(rs.error ? 'Link reset password GAGAL dikirim: ' + rs.error.message : 'Link reset password dikirim ke ' + r.username + '.');
    }
    if (notes.length) later(notes.join(' '));
    return r;
  };

  H['license.activate'] = async function (p) {
    await needSession();
    return rpc('umg2_license_activate', { p_org: (await needOrg()), p_key: String(p.key || '') });
  };

  // ---------------------------------------------------------------- pintu masuk
  /** Dipanggil Api.call. Resolve → jawaban ala GAS; reject → masalah jaringan (data offline tetap aman). */
  async function call(action, payload) {
    var h = H[action];
    if (!h) {
      var st = NEXT[action];
      return { ok: false, error: { code: 'NOT_MIGRATED', message: st
        ? 'Fitur ini aktif setelah Tahap ' + st + ' selesai dipindah ke Supabase. Untuk sementara pakai UMG versi lama.'
        : 'Aksi tidak dikenal: ' + String(action).substr(0, 40) } };
    }
    try { return { ok: true, data: await h(payload || {}), server_time: new Date().toISOString() }; }
    catch (e) {
      var f = toFail(e);   // toFail melempar ulang bila jaringan → Api.call menandai e.network
      // Token akses (berlaku 1 jam) bisa kedaluwarsa saat HP tidur / aplikasi di latar belakang.
      // Perbarui sesi diam-diam lalu ulangi SEKALI — jangan langsung keluarkan pengguna.
      if (f.code === 'UNAUTHENTICATED' && action !== 'auth.login' && action !== 'auth.logout' && await refreshOnce()) {
        try { return { ok: true, data: await h(payload || {}), server_time: new Date().toISOString() }; }
        catch (e2) { return { ok: false, error: toFail(e2) }; }
      }
      return { ok: false, error: f };
    }
  }

  var refreshing = null;
  /** true = sesi berhasil diperbarui; false = sesi benar-benar habis (dicabut / ganti password); lempar netErr bila offline. */
  function refreshOnce() {
    if (refreshing) return refreshing;
    refreshing = (async function () {
      try {
        var r = await withTimeout(client().auth.refreshSession());
        if (r && r.error) {
          var er = r.error;
          if (er.name === 'AuthRetryableFetchError' || er.status === 0 || isNet(er)) throw netErr(navigator.onLine ? 'Tidak dapat terhubung ke Supabase.' : 'Perangkat sedang offline.');
          return false;
        }
        return !!(r && r.data && r.data.session);
      } finally { setTimeout(function () { refreshing = null; }, 0); }
    })();
    return refreshing;
  }

  /** Penyesuaian kecil tampilan login (tanpa mengubah desain): kolom Username → Email. */
  function init() {
    var u = document.getElementById('lg-user');
    if (u) {
      u.type = 'email'; u.autocomplete = 'email'; u.setAttribute('inputmode', 'email'); u.placeholder = 'nama@contoh.com';
      var lb = u.parentNode; if (lb && lb.firstChild && lb.firstChild.nodeType === 3) lb.firstChild.nodeValue = 'Email';
    }
    var p = cfgProblem(), err = document.getElementById('lg-err');
    if (p && err) err.textContent = p;
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();

  return { call: call, stage: STAGE, projectRef: projectRef, client: client };
})();
