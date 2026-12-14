/* Sadaya ↔ Supabase (Platform Inti) — pengganti "dapur" Apps Script.
 * Tampilan Sadaya TIDAK berubah: setiap panggilan call(aksi, data) diteruskan ke SdySupa.call().
 *  - Login memakai akun Platform Inti (Supabase Auth: email & kata sandi, verifikasi dua langkah TOTP bawaan Supabase).
 *  - Data dibaca/disimpan lewat fungsi database sdy_* (aturan hak akses & batas paket diperiksa di server).
 *  - Berkas dokumen di Supabase Storage (bucket privat "sadaya").
 *  - AI, OCR & Otomasi dijalankan Edge Function "sadaya" (kunci rahasia tidak pernah ke browser).
 */
'use strict';
var SdySupa = (function () {
  var BUILD = '2.0.0-20261213', TIMEOUT = 45000;
  var sb = null, pendingFactor = null, mfaCache = null;

  // ---------------------------------------------------------------- konfigurasi
  function cfg() {
    var c = window.SADAYA_SUPABASE || {};
    var url = String(c.url || '').trim().replace(/\s+/g, '').replace(/\/(rest|auth|storage|realtime|functions)\/v1.*$/i, '').replace(/\/+$/, '');
    return { url: url, key: String(c.key || '').replace(/\s+/g, '') };
  }
  function isSecretKey(k) {
    if (/^sb_secret_/.test(k)) return true;
    if (/^eyJ/.test(k)) { try { return JSON.parse(atob(k.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).role === 'service_role'; } catch (e) { return false; } }
    return false;
  }
  function problem() {
    var c = cfg();
    if (!c.url || /GANTI|xxxx/.test(c.url)) return 'Alamat Supabase belum diisi di sadaya/config.js.';
    if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(c.url) && !window.SADAYA_SUPABASE_DEV) return 'Alamat Supabase di sadaya/config.js harus berbentuk https://xxxx.supabase.co';
    if (!c.key || /GANTI/.test(c.key)) return 'Kunci publik (publishable key) belum diisi di sadaya/config.js.';
    if (isSecretKey(c.key)) return 'sadaya/config.js berisi SECRET key — DILARANG. Ganti dengan publishable key (sb_publishable_…).';
    return '';
  }
  // Sesi disimpan di localStorage ("Ingat saya") atau sessionStorage (perangkat bersama)
  var Store = {
    getItem: function (k) { try { return localStorage.getItem(k) || sessionStorage.getItem(k); } catch (e) { return null; } },
    setItem: function (k, v) { try { if (remember()) { localStorage.setItem(k, v); sessionStorage.removeItem(k); } else { sessionStorage.setItem(k, v); localStorage.removeItem(k); } } catch (e) {} },
    removeItem: function (k) { try { localStorage.removeItem(k); sessionStorage.removeItem(k); } catch (e) {} }
  };
  function remember() { try { return localStorage.getItem('sdy_rememberSb') !== '0'; } catch (e) { return true; } }
  function setRemember(on) { try { localStorage.setItem('sdy_rememberSb', on ? '1' : '0'); } catch (e) {} }
  function client() {
    if (sb) return sb;
    var p = problem(); if (p) throw fail('SETUP', p);
    if (!window.supabase || !window.supabase.createClient) throw fail('NET', 'Pustaka Supabase belum termuat (cek koneksi lalu muat ulang).');
    var c = cfg();
    sb = window.supabase.createClient(c.url, c.key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storage: Store, storageKey: 'sadaya-auth' } });
    sb.auth.onAuthStateChange(function (ev) { if (ev === 'PASSWORD_RECOVERY') setTimeout(function () { window.dispatchEvent(new Event('sdy-recovery')); }, 0); });
    return sb;
  }
  // klien sementara (tanpa menyimpan sesi) untuk memeriksa kata sandi lama
  function tempClient() { var c = cfg(); return window.supabase.createClient(c.url, c.key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'sadaya-tmp' } }); }

  // ---------------------------------------------------------------- galat → {code, msg} bahasa Indonesia
  function fail(code, msg) { return { code: code, msg: msg }; }
  function isNet(e) {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return true;
    var m = String((e && e.message) || e || '').toLowerCase();
    return /failed to fetch|networkerror|load failed|network request failed|fetch failed|timeout|aborted|err_internet/.test(m);
  }
  function toFail(e) {
    if (e && e.code && e.msg) return e;
    if (isNet(e)) return fail('NET', navigator.onLine === false ? 'Perangkat sedang offline.' : 'Tidak dapat terhubung ke Supabase.');
    var msg = String((e && e.message) || e || 'Permintaan gagal.'), hint = (e && e.hint) || '';
    if (/^[A-Z_]{3,30}$/.test(hint)) return fail(hint === 'NO_ORG' || hint === 'NO_LICENSE' ? hint : hint, msg);
    if (/Invalid login credentials/i.test(msg)) return fail('AUTH', 'Email atau kata sandi salah.');
    if (/Email not confirmed/i.test(msg)) return fail('AUTH', 'Email belum dikonfirmasi. Buka email konfirmasi dari Platform Inti dulu.');
    if (/already registered|already been registered|User already/i.test(msg)) return fail('CONFLICT', 'Email sudah terdaftar. Silakan masuk dengan akun Platform Inti Anda.');
    if (/Password should be|weak password|at least/i.test(msg)) return fail('INVALID', 'Kata sandi terlalu lemah: ' + msg);
    if (/invalid.*(totp|code)|Invalid TOTP/i.test(msg)) return fail('AUTH', 'Kode verifikasi tidak cocok. Periksa jam perangkat Anda.');
    if (/AAL2|aal2/i.test(msg)) return fail('AUTH', 'Perlu verifikasi dua langkah. Silakan keluar lalu masuk kembali dengan kode autentikator.');
    if (/JWT|not authenticated|refresh token|session/i.test(msg) || (e && (e.code === 'PGRST301' || e.status === 401))) return fail('AUTH', 'Sesi berakhir. Silakan masuk kembali.');
    if ((e && e.code === 'PGRST202') || /Could not find the function/i.test(msg)) return fail('SETUP', 'Fungsi database Sadaya belum dipasang di proyek Supabase ini. Jalankan 2 berkas SQL Sadaya di Supabase → SQL Editor.');
    if (/rate limit|Too Many Requests/i.test(msg)) return fail('RATE', 'Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.');
    if (/row-level security|permission denied|violates row-level/i.test(msg)) return fail('FORBIDDEN', 'Anda tidak punya izin untuk tindakan ini.');
    if (/mime type|exceeded the maximum allowed size|Payload too large/i.test(msg)) return fail('INVALID', 'Berkas ditolak (jenis tidak didukung atau lebih dari 5 MB).');
    return fail('SERVER', msg.substr(0, 300));
  }
  function withTimeout(p) {
    return Promise.race([p, new Promise(function (_, rej) { setTimeout(function () { rej(new Error('timeout')); }, TIMEOUT); })]);
  }
  function rpc(name, args) {
    return withTimeout(client().rpc(name, args || {})).then(function (r) { if (r.error) throw r.error; return r.data; });
  }
  function authCall(p) { return withTimeout(p).then(function (r) { if (r && r.error) throw r.error; return r ? r.data : null; }); }

  // ---------------------------------------------------------------- organisasi aktif
  function org() { try { return localStorage.getItem('sdy_org') || null; } catch (e) { return null; } }
  function setOrg(id) { try { if (id) localStorage.setItem('sdy_org', id); else localStorage.removeItem('sdy_org'); } catch (e) {} }
  function needOrg() { var o = org(); if (!o) throw fail('NO_ORG', 'Organisasi belum dipilih. Muat ulang aplikasi.'); return o; }
  function uid() { return client().auth.getSession().then(function (r) { var s = r.data && r.data.session; if (!s) throw fail('AUTH', 'Sesi berakhir. Silakan masuk kembali.'); return s.user.id; }); }

  // ---------------------------------------------------------------- MFA (TOTP Supabase)
  function mfaOn() {
    if (mfaCache !== null) return Promise.resolve(mfaCache);
    return client().auth.mfa.listFactors().then(function (r) {
      mfaCache = !!(r.data && (r.data.totp || []).some(function (f) { return f.status === 'verified'; })); return mfaCache;
    }, function () { return false; });
  }
  function withMfa(u) { return mfaOn().then(function (on) { if (u) u.mfa = on; return u; }); }

  function boot(since, force, orgId) {
    return rpc('sdy_boot', { p_org: orgId || org(), p_since: since || 0, p_force: !!force }).then(function (d) {
      if (d.noOrg) { setOrg(null); throw { code: 'NO_ORG', msg: 'Belum ada organisasi yang memakai Sadaya.', orgs: d.orgs || [], user: d.user }; }
      setOrg(d.org);
      return withMfa(d.user).then(function () { return d; });
    });
  }
  function afterLogin(remember) {
    return boot(0, false).then(function (d) {
      rpc('sdy_note', { p_org: d.org, p_action: 'auth.login', p_detail: { dev: deviceName() } }).catch(function () {});
      d.token = 'sb'; return d;
    }, function (e) { if (e && e.code === 'NO_ORG') { e.token = 'sb'; } throw e; });
  }
  function checkPassword(email, password) {
    return authCall(tempClient().auth.signInWithPassword({ email: email, password: password }))
      .then(function () { return true; }, function (e) { var f = toFail(e); if (f.code === 'AUTH' && !/sandi salah/.test(f.msg)) throw f; throw fail('AUTH', 'Kata sandi salah.'); });
  }
  function myEmail() { return client().auth.getSession().then(function (r) { return r.data.session.user.email; }); }
  function b64ToBlob(b64, mime) { var bin = atob(b64), a = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return new Blob([a], { type: mime }); }
  function blobToB64(blob) { return new Promise(function (res, rej) { var fr = new FileReader(); fr.onload = function () { res(String(fr.result).split(',')[1] || ''); }; fr.onerror = rej; fr.readAsDataURL(blob); }); }
  function safeName(n) { return String(n || 'berkas').replace(/[^A-Za-z0-9._-]+/g, '-').slice(-60) || 'berkas'; }
  function rand() { var a = new Uint8Array(6); crypto.getRandomValues(a); return Array.prototype.map.call(a, function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''); }
  function removeFiles(paths) {
    paths = (paths || []).filter(Boolean); if (!paths.length) return Promise.resolve();
    return client().storage.from('sadaya').remove(paths).then(function () {}, function () {});   // sisa dibersihkan jadwal harian
  }
  function edge(a, p) {
    return withTimeout(client().functions.invoke('sadaya', { body: { a: a, org: needOrg(), p: p || {} } })).then(function (r) {
      if (r.error) {
        var ctx = r.error.context;
        if (ctx && typeof ctx.json === 'function') return ctx.json().then(function (j) { throw fail(j.code || 'SERVER', j.msg || 'Layanan server gagal.'); }, function () { throw fail('SETUP', 'Edge Function "sadaya" belum dipasang atau galat. Lihat panduan bagian Edge Function.'); });
        if (/Failed to send|FunctionsFetchError/i.test(String(r.error.name || r.error.message))) throw fail('SETUP', 'Edge Function "sadaya" belum dipasang. Lihat panduan bagian Edge Function.');
        throw r.error;
      }
      var j = r.data; if (typeof j === 'string') { try { j = JSON.parse(j); } catch (e) { j = null; } }
      if (!j || !j.ok) throw fail((j && j.code) || 'SERVER', (j && j.msg) || 'Layanan server gagal.');
      return j.data;
    });
  }

  // ---------------------------------------------------------------- aksi (nama sama dengan Code.gs)
  var A = {
    hello: function () {
      var c = (typeof LS !== 'undefined' && LS.get('cfg')) || {};
      return Promise.resolve({ app: 'Sadaya', version: c.version || '2.0.0', build: c.build || '', policy: c.policy || '2026-12', backend: 'supabase',
        brand: c.brand || { title: 'Sadaya', tagline: 'Seluruh hidup Anda, satu platform cerdas', logo: '' }, allowRegister: true, firstRun: false,
        plan: c.plan || { code: '', label: '', limits: {} }, ai: c.ai || {}, setup: problem() });
    },
    register: function (p) {
      setRemember(true);
      return authCall(client().auth.signUp({ email: String(p.email).trim(), password: p.pwKey,
        options: { data: { full_name: String(p.name || '').trim() }, emailRedirectTo: location.href.split('#')[0].split('?')[0] } }))
        .then(function (d) { if (!d || !d.session) return { confirm: true }; return afterLogin(true); });
    },
    login: function (p) {
      setRemember(p.remember !== false);
      var c = client(), email = String(p.email).trim();
      return authCall(c.auth.signInWithPassword({ email: email, password: p.pwKey })).then(function () {
        return authCall(c.auth.mfa.getAuthenticatorAssuranceLevel());
      }).then(function (lvl) {
        if (lvl && lvl.nextLevel === 'aal2' && lvl.currentLevel !== 'aal2') {
          if (!p.code) return { mfa: true };
          return authCall(c.auth.mfa.listFactors()).then(function (f) {
            var tf = (f.totp || []).filter(function (x) { return x.status === 'verified'; })[0];
            if (!tf) throw fail('AUTH', 'Faktor verifikasi tidak ditemukan.');
            return authCall(c.auth.mfa.challengeAndVerify({ factorId: tf.id, code: String(p.code).replace(/\D/g, '') }));
          }).then(function () { return afterLogin(p.remember); });
        }
        return afterLogin(p.remember);
      });
    },
    recover: function (p) {
      return authCall(client().auth.resetPasswordForEmail(String(p.email).trim(), { redirectTo: location.href.split('#')[0].split('?')[0] }))
        .then(function () { return { sent: true }; });
    },
    setNewPassword: function (p) {
      // Bila verifikasi dua langkah aktif, Supabase meminta kode autentikator sebelum kata sandi boleh diganti
      var c = client();
      return authCall(c.auth.mfa.getAuthenticatorAssuranceLevel()).then(function (lvl) {
        if (!(lvl && lvl.nextLevel === 'aal2' && lvl.currentLevel !== 'aal2')) return null;
        if (!p.code) return { mfa: true };
        return authCall(c.auth.mfa.listFactors()).then(function (f) {
          var tf = (f.totp || []).filter(function (x) { return x.status === 'verified'; })[0];
          if (!tf) throw fail('AUTH', 'Faktor verifikasi tidak ditemukan.');
          return authCall(c.auth.mfa.challengeAndVerify({ factorId: tf.id, code: String(p.code).replace(/\D/g, '') })).then(function () { return null; });
        });
      }).then(function (r) {
        if (r) return r;
        return authCall(c.auth.updateUser({ password: p.pwKey })).then(function () { return { ok: true }; });
      });
    },
    bootstrap: function (p) { return boot(p.since, p.force, p.org); },
    switchOrg: function (p) { mfaCache = null; return boot(0, true, p.org); },
    startTrial: function (p) { return rpc('sdy_start_trial', { p_org: p.org }).then(function () { return boot(0, true, p.org); }); },
    createOrg: function (p) {
      var name = String(p.name || '').trim();
      if (name.length < 2) return Promise.reject(fail('INVALID', 'Nama minimal 2 karakter.'));
      var slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30) || 'rumah';
      if (slug.length < 3) slug += '-rumah';
      slug = (slug + '-' + rand().slice(0, 4)).slice(0, 40);
      return rpc('create_organization', { p_name: name, p_slug: slug }).then(function (id) { return boot(0, true, id); });
    },
    sync: function (p) {
      return rpc('sdy_sync', { p_org: needOrg(), p_ops: p.ops || [], p_since: p.since || 0 }).then(function (r) { removeFiles(r.purge); return r; });
    },
    logout: function () {
      var o = org();
      return rpc('sdy_note', { p_org: o, p_action: 'auth.logout', p_detail: { dev: deviceName() } }).catch(function () {})
        .then(function () { mfaCache = null; return client().auth.signOut({ scope: 'local' }); }).then(function () { return true; }, function () { return true; });
    },
    profile: function (p) { return rpc('sdy_profile', { p_org: needOrg(), p_patch: p }).then(withMfa); },
    consent: function (p) { return rpc('sdy_consent', { p_org: needOrg(), p_purpose: p.purpose, p_granted: !!p.granted }).then(withMfa); },
    changePassword: function (p) {
      return myEmail().then(function (email) { return checkPassword(email, p.oldKey); })
        .then(function () { return authCall(client().auth.updateUser({ password: p.newKey })); })
        .then(function () { return client().auth.signOut({ scope: 'others' }); })
        .then(function () { rpc('sdy_note', { p_org: org(), p_action: 'auth.password', p_detail: {} }).catch(function () {}); return true; });
    },
    mfaSetup: function () {
      var c = client();
      return authCall(c.auth.mfa.listFactors()).then(function (f) {
        var old = (f.all || []).filter(function (x) { return x.factor_type === 'totp' && x.status !== 'verified'; });
        return Promise.all(old.map(function (x) { return c.auth.mfa.unenroll({ factorId: x.id }); }));
      }).then(function () {
        return authCall(c.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Sadaya ' + new Date().toISOString().slice(0, 16) }));
      }).then(function (d) { pendingFactor = d.id; return { secret: d.totp.secret, uri: d.totp.uri, qr: d.totp.qr_code }; });
    },
    mfaEnable: function (p) {
      if (!pendingFactor) return Promise.reject(fail('INVALID', 'Mulai penyiapan verifikasi dua langkah terlebih dahulu.'));
      return authCall(client().auth.mfa.challengeAndVerify({ factorId: pendingFactor, code: String(p.code || '').replace(/\D/g, '') })).then(function () {
        pendingFactor = null; mfaCache = true;
        rpc('sdy_note', { p_org: org(), p_action: 'mfa.enable', p_detail: {} }).catch(function () {});
        return boot(0, false).then(function (d) { return d.user; });
      });
    },
    mfaDisable: function (p) {
      var c = client();
      return myEmail().then(function (email) { return checkPassword(email, p.pwKey); })
        .then(function () { return authCall(c.auth.mfa.listFactors()); })
        .then(function (f) { return Promise.all((f.totp || []).map(function (x) { return authCall(c.auth.mfa.unenroll({ factorId: x.id })); })); })
        .then(function () { mfaCache = false; rpc('sdy_note', { p_org: org(), p_action: 'mfa.disable', p_detail: {} }).catch(function () {}); return boot(0, false); })
        .then(function (d) { return d.user; });
    },
    sessions: function () {
      return client().auth.getSession().then(function (r) {
        var s = r.data && r.data.session; if (!s) throw fail('AUTH', 'Sesi berakhir. Silakan masuk kembali.');
        var at = 0; try { at = JSON.parse(atob(s.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).iat * 1000; } catch (e) {}
        return [{ id: 'ini', dev: deviceName(), created: at || Date.now(), exp: (s.expires_at || 0) * 1000, current: true }];
      });
    },
    revokeSession: function () {
      return client().auth.signOut({ scope: 'others' }).then(function () {
        rpc('sdy_note', { p_org: org(), p_action: 'auth.revoke', p_detail: {} }).catch(function () {}); return { revoked: 'semua' };
      });
    },
    securityLog: function (p) { return rpc('sdy_log', { p_org: needOrg(), p_all: !!(p && p.all) }); },
    exportData: function () { return rpc('sdy_export', { p_org: needOrg() }); },
    deleteAccount: function (p) {
      var o = needOrg();
      return myEmail().then(function (email) { return checkPassword(email, p.pwKey); })
        .then(function () { return rpc('sdy_delete_my_data', { p_org: o }); })
        .then(function (r) { return removeFiles(r.paths).then(function () { return client().auth.signOut({ scope: 'local' }); }).then(function () { return true; }); });
    },
    familyInvite: function (p) { return rpc('sdy_member_add', { p_org: needOrg(), p_email: p.email, p_role: p.role }); },
    familySetRole: function (p) { return rpc('sdy_member_role', { p_org: needOrg(), p_uid: p.uid, p_role: p.role }); },
    familyRemove: function (p) { return rpc('sdy_member_remove', { p_org: needOrg(), p_uid: p.uid }); },
    familyLeave: function () { return rpc('sdy_leave', { p_org: needOrg() }).then(function () { setOrg(null); return []; }); },
    familyCreate: function () { return Promise.reject(fail('INVALID', 'Di Platform Inti, keluarga = organisasi Anda. Tambahkan anggota lewat email.')); },
    familyJoin: function () { return Promise.reject(fail('INVALID', 'Minta pemilik keluarga menambahkan email Anda.')); },
    docUpload: function (p) {
      var o = needOrg();
      return uid().then(function (me) {
        var path = o + '/' + me + '/' + rand() + '-' + safeName(p.name);
        return withTimeout(client().storage.from('sadaya').upload(path, b64ToBlob(p.b64, p.mime), { contentType: p.mime, upsert: false })).then(function (r) {
          if (r.error) throw r.error;
          return rpc('sdy_file_register', { p_org: o, p_doc: p.doc, p_path: path, p_name: String(p.name || 'berkas').slice(0, 120), p_mime: p.mime, p_size: Math.round(p.b64.length * 3 / 4) })
            .catch(function (e) { removeFiles([path]); throw e; });
        });
      });
    },
    docDownload: function (p) {
      return rpc('sdy_file_open', { p_org: needOrg(), p_fid: p.fid }).then(function (f) {
        return withTimeout(client().storage.from('sadaya').download(f.path)).then(function (r) {
          if (r.error) throw r.error;
          return blobToB64(r.data).then(function (b64) { return { name: f.name, mime: f.mime, b64: b64 }; });
        });
      });
    },
    docFileDelete: function (p) { return rpc('sdy_file_delete', { p_org: needOrg(), p_fid: p.fid }).then(function (r) { return removeFiles([r.path]).then(function () { return r; }); }); },
    aiChat: function (p) { return edge('aiChat', p); },
    aiOcr: function (p) { return edge('aiOcr', p); },
    autoRun: function () {
      var since = (typeof S !== 'undefined' && S.since) || 0;
      return edge('autoRun', {}).then(function (r) {
        if (!r.changed) return { changed: 0, delta: [], now: since };
        return boot(Math.max(1, since - 60000), false).then(function (d) { return { changed: r.changed, delta: d.data, now: d.now }; });
      });
    },
    adminUsers: function () { return rpc('sdy_members', { p_org: needOrg() }); },
    adminConfig: function (p) { return rpc('sdy_admin_config', { p_org: needOrg(), p_cfg: p }); },
    adminSecret: function (p) { return rpc('sdy_secret_set', { p_org: needOrg(), p_name: p.name, p_value: p.value || '' }); },
    adminUsage: function () { return rpc('sdy_usage', { p_org: needOrg() }); },
    importData: function (p) { return rpc('sdy_import', { p_org: needOrg(), p_data: p.data }); },
    importFile: function (p) {
      var o = needOrg();
      return rpc('sdy_import_owner', { p_org: o, p_old: p.old.o }).then(function (owner) {
        var path = o + '/' + owner + '/' + rand() + '-' + safeName(p.old.v.name);
        var typed = new Blob([p.blob], { type: p.old.v.mime || 'application/octet-stream' });   // hasil buka ZIP tidak membawa jenis berkas
        return withTimeout(client().storage.from('sadaya').upload(path, typed, { contentType: typed.type, upsert: false })).then(function (r) {
          if (r.error) throw r.error;
          return rpc('sdy_import_file', { p_org: o, p_old: p.old, p_path: path });
        });
      });
    }
  };

  function call(a, p) {
    var fn = A[a];
    if (!fn) return Promise.reject(fail('NOT_FOUND', 'Aksi ini tidak tersedia di versi Supabase: ' + a));
    try { return fn(p || {}).then(function (d) { return d; }, function (e) { throw (e && e.code === 'NO_ORG' && e.orgs) ? e : toFail(e); }); }
    catch (e) { return Promise.reject(toFail(e)); }
  }
  function hasSession() {
    if (problem()) return Promise.resolve(false);
    try { return client().auth.getSession().then(function (r) { return !!(r.data && r.data.session); }, function () { return false; }); }
    catch (e) { return Promise.resolve(false); }
  }
  return { call: call, hasSession: hasSession, problem: problem, org: org, setOrg: setOrg, build: BUILD, _client: function () { return client(); } };
})();
