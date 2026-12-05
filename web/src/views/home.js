import { sb, must } from '../lib/supabase.js';
import { state, selectOrg } from '../lib/store.js';
import { kv } from '../lib/offline.js';
import { esc, fmtDate } from '../lib/ui.js';

// Beranda: daftar aplikasi + lisensi TERBAIK per aplikasi dari semua organisasi pengguna.
// Contoh: UMG ikut lisensi pro organisasi lain (tempat ia jadi anggota), aplikasi lain tetap trial miliknya.
export default async function homeView(el) {
  el.innerHTML = `<h2>Halo, ${esc(state.profile?.full_name || '')} 👋</h2>
    <p class="muted">${esc(state.org.name)}</p>
    <div id="apps" class="grid"><div class="card">Memuat aplikasi…</div></div>`;

  const cacheKey = `home-all:${state.session.user.id}`;
  // my_apps_all: per aplikasi dipilih organisasi dengan lisensi terbaik yang boleh SAYA pakai
  let apps;
  try {
    const r = await sb.rpc('my_apps_all');
    if (r.error && /my_apps_all/.test(r.error.message || '') && /(find|exist|schema cache)/i.test(r.error.message || '')) {
      // fungsi baru belum dipasang di Supabase → cara lama (per organisasi aktif)
      apps = must(await sb.rpc('my_apps', { p_org: state.org.id }));
    } else {
      apps = must(r);
    }
    await kv.set(cacheKey, { apps });
  } catch (err) {
    const cached = await kv.get(cacheKey);
    if (!cached || !cached.apps) throw err;
    ({ apps } = cached);
  }

  const today = new Date(new Date().toDateString());

  el.querySelector('#apps').innerHTML = apps.map((a) => {
    const l = a.license;
    let badge = '<span class="badge muted">Belum berlangganan</span>';
    let usable = false;
    if (!a.access && a.org_licensed) {
      badge = '<span class="badge muted">Tidak punya akses — minta Owner/Admin</span>';
    } else if (l) {
      const until = l.valid_until ? new Date(l.valid_until) : null;
      const days = until ? Math.round((until - today) / 86400000) : null;
      usable = l.active && (days === null || days >= 0);
      badge = !usable
        ? '<span class="badge danger">Lisensi berakhir</span>'
        : `<span class="badge ok">${esc(l.plan)}${days !== null ? ` · ${days} hari lagi` : ''}</span>`;
    }
    const link = a.code === 'gis' ? '#/peta' : a.url;
    const fromOther = a.org && a.org.id !== state.org.id;
    const open = usable && link && a.status === 'aktif'
      ? `<a class="btn primary small" href="${esc(link)}" ${a.code === 'gis' && fromOther ? `data-org="${esc(a.org.id)}"` : ''}>Buka</a>`
      : a.status === 'dev' ? '<span class="badge muted">Segera hadir</span>' : '';
    return `<div class="card app-card">
        <div class="app-ico">${esc(a.icon || '📦')}</div>
        <div class="grow">
          <strong>${esc(a.name)}</strong>
          <p class="muted small">${esc(a.description || '')}</p>
          ${badge} ${l?.valid_until ? `<span class="muted small">s.d. ${fmtDate(l.valid_until)}</span>` : ''}
          ${usable && fromOther ? `<div class="muted small">Lisensi dari: ${esc(a.org.name)}</div>` : ''}
        </div>
        <div>${open}</div>
      </div>`;
  }).join('') || '<div class="card">Belum ada aplikasi di katalog.</div>';

  // Peta (di dalam Platform Inti) memakai organisasi aktif → pindah ke organisasi pemilik lisensinya
  el.querySelectorAll('a[data-org]').forEach((a) => a.addEventListener('click', () => selectOrg(a.dataset.org)));
}
