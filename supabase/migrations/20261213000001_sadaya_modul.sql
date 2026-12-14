-- =====================================================================
-- SADAYA (LIFE OS) di PLATFORM INTI — 1/2: TABEL, KEAMANAN (RLS), BERKAS
--
-- Sadaya = aplikasi pengelolaan hidup pribadi & keluarga (agenda, keuangan,
-- kesehatan, belajar, keluarga, dokumen, belanja, otomasi, asisten AI).
--
-- Cara kerja di Platform Inti:
--   * 1 ORGANISASI Platform Inti = 1 rumah tangga / keluarga.
--   * Anggota organisasi = anggota keluarga. Peran:
--       owner  → Pemilik     (admin Sadaya)
--       admin  → Orang tua   (admin Sadaya)
--       editor → Anggota
--       viewer → Anak        (tanpa Keuangan, Otomasi, AI eksternal)
--   * Data tiap orang PRIBADI. Hanya yang ditandai "Bagikan ke keluarga"
--     terlihat anggota lain. Data kesehatan tidak pernah bisa dibagikan.
--   * Lisensi memakai tabel licenses Platform Inti (kode aplikasi 'sadaya').
--     Lisensi berakhir → data hanya bisa dilihat, TIDAK ada yang dihapus.
--
-- Jalankan di Supabase → SQL Editor SETELAH migrasi inti Platform Inti
-- (20261120000001_core.sql s.d. 20261120000005). Aman dijalankan berulang.
-- Lanjutkan dengan berkas 20261213000002_sadaya_fungsi.sql.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 0. Daftarkan aplikasi di Beranda Platform Inti
-- ---------------------------------------------------------------------
insert into public.apps (code, name, description, category, status, url, icon, default_trial_days, sort)
values ('sadaya', 'Sadaya', 'Agenda, keuangan, kesehatan, belajar, keluarga, dokumen, belanja & otomasi dalam satu aplikasi',
        'Pribadi & Keluarga', 'aktif', 'sadaya/', '🧭', 30, 60)
on conflict (code) do update
  set name = excluded.name, description = excluded.description, category = excluded.category,
      url = excluded.url, icon = excluded.icon;

-- ---------------------------------------------------------------------
-- 1. Jenis data yang boleh disimpan aplikasi (pengganti daftar ENT di Code.gs)
--    shareable : boleh dibagikan ke keluarga · must_share: wajib milik keluarga
--    readonly  : hanya ditulis server       · kid       : akun Anak boleh mengubah data bersama
-- ---------------------------------------------------------------------
create table if not exists public.sdy_types (
  domain     text not null,
  type       text not null,
  shareable  boolean not null default false,
  must_share boolean not null default false,
  readonly   boolean not null default false,
  kid        boolean not null default false,
  primary key (domain, type)
);
insert into public.sdy_types (domain, type, shareable, must_share, readonly, kid) values
  ('AI','conv',false,false,false,false), ('AI','memory',false,false,false,false),
  ('Finance','account',true,false,false,false), ('Finance','txn',true,false,false,false), ('Finance','budget',true,false,false,false),
  ('Finance','saving',true,false,false,false), ('Finance','debt',false,false,false,false), ('Finance','asset',false,false,false,false),
  ('Finance','bill',true,false,false,false),
  ('Health','hprofile',false,false,false,false), ('Health','activity',false,false,false,false), ('Health','sleep',false,false,false,false),
  ('Health','water',false,false,false,false), ('Health','weight',false,false,false,false), ('Health','nutrition',false,false,false,false),
  ('Health','med',false,false,false,false), ('Health','appointment',false,false,false,false),
  ('Learning','path',false,false,false,false), ('Learning','lesson',false,false,false,false), ('Learning','course',false,false,false,false),
  ('Learning','card',false,false,false,false), ('Learning','cert',false,false,false,false),
  ('Family','fevent',true,true,false,false), ('Family','ftask',true,true,false,true), ('Family','fdate',true,true,false,false),
  ('Family','contact',true,true,false,false), ('Family','fmember',true,true,false,false),
  ('Planner','task',true,false,false,false), ('Planner','event',true,false,false,false), ('Planner','goal',false,false,false,false),
  ('Planner','habit',false,false,false,false), ('Planner','habitlog',false,false,false,false), ('Planner','project',false,false,false,false),
  ('Documents','doc',true,false,false,false), ('Documents','file',true,false,true,false),
  ('Shopping','list',true,false,false,false), ('Shopping','item',true,false,false,true), ('Shopping','wish',false,false,false,false),
  ('Shopping','price',false,false,false,false),
  ('Automation','workflow',false,false,false,false), ('Automation','exec',false,false,true,false),
  ('Platform','notif',false,false,false,false)
on conflict (domain, type) do update
  set shareable = excluded.shareable, must_share = excluded.must_share, readonly = excluded.readonly, kid = excluded.kid;

-- ---------------------------------------------------------------------
-- 2. Data Sadaya: satu tabel serbaguna (struktur sama dengan versi Google Sheets,
--    jadi sinkronisasi offline di aplikasi tidak berubah). Tidak ada batas
--    50.000 karakter per sel / 10 juta sel lagi.
-- ---------------------------------------------------------------------
create table if not exists public.sdy_records (
  org_id      uuid    not null references public.organizations(id) on delete cascade,
  id          text    not null check (id ~ '^[A-Za-z0-9_:.-]{6,80}$'),
  owner       uuid    not null references public.profiles(id) on delete cascade,
  domain      text    not null,
  type        text    not null,
  shared      boolean not null default false,
  deleted     boolean not null default false,
  data        jsonb   not null default '{}'::jsonb,
  updated_ms  bigint  not null,
  primary key (org_id, id),
  foreign key (domain, type) references public.sdy_types(domain, type)
);
create index if not exists sdy_records_sync_idx  on public.sdy_records (org_id, updated_ms);
create index if not exists sdy_records_owner_idx on public.sdy_records (org_id, owner, domain, type);
create index if not exists sdy_records_file_idx  on public.sdy_records (org_id, ((data->>'path'))) where type = 'file';

-- Profil khusus Sadaya (berlaku di semua organisasi milik orang itu)
create table if not exists public.sdy_users (
  user_id    uuid primary key references public.profiles(id) on delete cascade,
  tz         text  not null default 'Asia/Jakarta',
  phone      text  not null default '',
  photo      text  not null default '' check (length(photo) <= 400000),
  prefs      jsonb not null default '{}'::jsonb,
  consents   jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- Log akses & keamanan (rantai hash: perubahan diam-diam terdeteksi)
create table if not exists public.sdy_audit (
  id       bigint generated always as identity primary key,
  org_id   uuid,
  user_id  uuid,
  action   text not null,
  detail   jsonb not null default '{}'::jsonb,
  hash     text not null,
  at       timestamptz not null default now()
);
create index if not exists sdy_audit_org_idx on public.sdy_audit (org_id, at desc);
create index if not exists sdy_audit_user_idx on public.sdy_audit (user_id, at desc);

-- Pemakaian AI (kuota harian per paket)
create table if not exists public.sdy_ai_runs (
  id       bigint generated always as identity primary key,
  org_id   uuid not null references public.organizations(id) on delete cascade,
  user_id  uuid not null,
  info     jsonb not null default '{}'::jsonb,
  at       timestamptz not null default now()
);
create index if not exists sdy_ai_runs_idx on public.sdy_ai_runs (org_id, user_id, at desc);

-- Kunci rahasia per organisasi (API key AI, token WhatsApp). TIDAK BISA dibaca browser.
create table if not exists public.sdy_secrets (
  org_id  uuid not null references public.organizations(id) on delete cascade,
  name    text not null check (name in ('AI_KEY', 'FONNTE_TOKEN')),
  value   text not null,
  updated_at timestamptz not null default now(),
  primary key (org_id, name)
);

-- Peta ID pengguna lama (versi Google Sheets) → akun Platform Inti, dipakai saat pindah data
create table if not exists public.sdy_import_map (
  org_id   uuid not null references public.organizations(id) on delete cascade,
  old_id   text not null,
  user_id  uuid not null references public.profiles(id) on delete cascade,
  primary key (org_id, old_id)
);

-- ---------------------------------------------------------------------
-- 3. Fungsi bantu
-- ---------------------------------------------------------------------
create or replace function public.sdy_now_ms()
returns bigint language sql volatile as $$ select floor(extract(epoch from clock_timestamp()) * 1000)::bigint $$;

-- Peran Sadaya pengguna di organisasi: admin | member | child | null
create or replace function public.sdy_role(p_org uuid, p_uid uuid default auth.uid())
returns text language sql stable security definer set search_path = public as $$
  select case m.role when 'owner' then 'admin' when 'admin' then 'admin' when 'editor' then 'member' else 'child' end
    from memberships m where m.org_id = p_org and m.user_id = p_uid;
$$;

-- Peran keluarga: owner | parent | member | child
create or replace function public.sdy_fam_role(p_org uuid, p_uid uuid default auth.uid())
returns text language sql stable security definer set search_path = public as $$
  select case m.role when 'owner' then 'owner' when 'admin' then 'parent' when 'editor' then 'member' else 'child' end
    from memberships m where m.org_id = p_org and m.user_id = p_uid;
$$;

-- Modul yang tertutup untuk akun Anak
create or replace function public.sdy_denied(p_role text, p_domain text)
returns boolean language sql immutable as $$
  select p_role = 'child' and p_domain in ('Finance', 'Automation');
$$;

-- Batas per paket Platform Inti
create or replace function public.sdy_limits(p_plan text)
returns jsonb language sql immutable as $$
  select case p_plan
    when 'basic'      then '{"label":"Personal","users":1,"records":20000,"workflows":10,"ai":30,"docs":200,"family":false,"whitelabel":false}'
    when 'pro'        then '{"label":"Family","users":6,"records":100000,"workflows":100,"ai":200,"docs":2000,"family":true,"whitelabel":false}'
    when 'enterprise' then '{"label":"Pro","users":15,"records":300000,"workflows":300,"ai":500,"docs":5000,"family":true,"whitelabel":true}'
    else                   '{"label":"Uji coba","users":6,"records":20000,"workflows":20,"ai":20,"docs":200,"family":true,"whitelabel":false}'
  end::jsonb;
$$;

-- Lisensi Sadaya organisasi: {plan, label, valid, readonly, valid_until, limits}
create or replace function public.sdy_license(p_org uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare l record; v_lim jsonb; v_valid boolean;
begin
  select * into l from licenses where org_id = p_org and app_code = 'sadaya';
  if not found then
    return jsonb_build_object('code', 'NONE', 'plan', null, 'label', 'Belum berlangganan', 'valid', false, 'readonly', true,
                              'limits', public.sdy_limits('trial'), 'exp', null);
  end if;
  v_valid := l.active and (l.valid_until is null or l.valid_until >= current_date);
  v_lim := public.sdy_limits(l.plan);
  if l.max_users is not null and l.max_users > 0 then v_lim := v_lim || jsonb_build_object('users', l.max_users); end if;
  return jsonb_build_object('code', upper(l.plan), 'plan', l.plan,
    'label', case when v_valid then v_lim->>'label' else (v_lim->>'label') || ' (berakhir)' end,
    'valid', v_valid, 'readonly', not v_valid, 'limits', v_lim, 'exp', l.valid_until,
    'note', case when not l.active then 'Lisensi dinonaktifkan penyedia. Data hanya bisa dilihat.'
                 when not v_valid then 'Lisensi berakhir pada ' || to_char(l.valid_until, 'DD-MM-YYYY') || '. Data hanya bisa dilihat; tidak ada yang dihapus.'
                 else '' end);
end $$;

-- Boleh melihat record ini? (pemilik, atau dibagikan ke keluarga dan jenisnya boleh dibagi)
create or replace function public.sdy_visible(p_org uuid, p_owner uuid, p_domain text, p_type text, p_shared boolean, p_uid uuid default auth.uid())
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from memberships m where m.org_id = p_org and m.user_id = p_uid)
     and not public.sdy_denied(public.sdy_role(p_org, p_uid), p_domain)
     and (p_owner = p_uid
          or (p_shared and exists (select 1 from sdy_types t where t.domain = p_domain and t.type = p_type and t.shareable)));
$$;

-- Catat ke log akses (rantai hash per organisasi)
create or replace function public.sdy_audit_add(p_org uuid, p_uid uuid, p_action text, p_detail jsonb default '{}'::jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare v_prev text;
begin
  select hash into v_prev from sdy_audit where org_id is not distinct from p_org order by id desc limit 1;
  insert into sdy_audit (org_id, user_id, action, detail, hash)
  values (p_org, p_uid, p_action, coalesce(p_detail, '{}'::jsonb),
          encode(extensions.digest(coalesce(v_prev, '') || coalesce(p_uid::text, '') || p_action || coalesce(p_detail::text, ''), 'sha256'), 'hex'));
end $$;

-- ---------------------------------------------------------------------
-- 4. RLS — browser hanya boleh MEMBACA data yang memang boleh ia lihat.
--    Semua penulisan wajib lewat fungsi sdy_* (aturan bisnis diperiksa di server).
-- ---------------------------------------------------------------------
alter table public.sdy_types      enable row level security;
alter table public.sdy_records    enable row level security;
alter table public.sdy_users      enable row level security;
alter table public.sdy_audit      enable row level security;
alter table public.sdy_ai_runs    enable row level security;
alter table public.sdy_secrets    enable row level security;
alter table public.sdy_import_map enable row level security;

drop policy if exists sdy_types_read on public.sdy_types;
create policy sdy_types_read on public.sdy_types for select to authenticated using (true);

drop policy if exists sdy_records_read on public.sdy_records;
create policy sdy_records_read on public.sdy_records for select to authenticated
  using (public.sdy_visible(org_id, owner, domain, type, shared));

drop policy if exists sdy_users_read on public.sdy_users;
create policy sdy_users_read on public.sdy_users for select to authenticated using (user_id = auth.uid());

drop policy if exists sdy_audit_read on public.sdy_audit;
create policy sdy_audit_read on public.sdy_audit for select to authenticated
  using (user_id = auth.uid() or public.is_admin(org_id));
-- sdy_ai_runs, sdy_secrets, sdy_import_map: tanpa policy = tidak bisa dibaca/ditulis langsung dari browser.

revoke insert, update, delete on public.sdy_types, public.sdy_records, public.sdy_users, public.sdy_audit,
  public.sdy_ai_runs, public.sdy_secrets, public.sdy_import_map from anon, authenticated;
revoke all on public.sdy_secrets, public.sdy_import_map, public.sdy_ai_runs from anon, authenticated;

-- ---------------------------------------------------------------------
-- 5. STORAGE — bucket privat "sadaya" untuk berkas dokumen (maks. 5 MB)
--    Path: <org_id>/<user_id pengunggah>/<acak>-<nama berkas>
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('sadaya', 'sadaya', false, 5242880, array[
  'application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'text/plain', 'text/csv',
  'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- boleh membaca berkas: ada catatan berkasnya dan record itu terlihat oleh pengguna
create or replace function public.sdy_file_can_read(p_name text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from sdy_records r
                  where r.org_id = public.storage_org(p_name) and r.type = 'file' and not r.deleted
                    and r.data->>'path' = p_name
                    and public.sdy_visible(r.org_id, r.owner, r.domain, r.type, r.shared));
$$;
-- boleh menghapus berkas: pengunggahnya sendiri, pemilik dokumen, atau orang tua/pemilik keluarga
create or replace function public.sdy_file_can_delete(p_name text)
returns boolean language sql stable security definer set search_path = public as $$
  select split_part(p_name, '/', 2) = auth.uid()::text
      or public.sdy_fam_role(public.storage_org(p_name)) in ('owner', 'parent')
      or exists (select 1 from sdy_records f join sdy_records d
                   on d.org_id = f.org_id and d.id = f.data->>'doc'
                  where f.org_id = public.storage_org(p_name) and f.type = 'file' and f.data->>'path' = p_name
                    and d.owner = auth.uid());
$$;
-- boleh mengunggah: ke folder sendiri, anggota bukan Anak, lisensi masih berlaku;
-- pemilik organisasi boleh mengunggah ke folder anggota lain (khusus pindah data dari versi Google Sheets)
create or replace function public.sdy_file_can_upload(p_name text)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.sdy_role(public.storage_org(p_name)) in ('admin', 'member'), false)
     and (public.sdy_license(public.storage_org(p_name))->>'valid')::boolean
     and (split_part(p_name, '/', 2) = auth.uid()::text
          or public.has_role(public.storage_org(p_name), array['owner']::public.org_role[]));
$$;

drop policy if exists sadaya_read on storage.objects;
create policy sadaya_read on storage.objects for select to authenticated
  using (bucket_id = 'sadaya' and (split_part(name, '/', 2) = auth.uid()::text or public.sdy_file_can_read(name)));
drop policy if exists sadaya_insert on storage.objects;
create policy sadaya_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'sadaya' and public.sdy_file_can_upload(name));
drop policy if exists sadaya_delete on storage.objects;
create policy sadaya_delete on storage.objects for delete to authenticated
  using (bucket_id = 'sadaya' and public.sdy_file_can_delete(name));

-- Fungsi bantu tidak boleh dipanggil langsung dari luar
revoke execute on function public.sdy_audit_add(uuid, uuid, text, jsonb) from public, anon, authenticated;
revoke execute on function public.sdy_visible(uuid, uuid, text, text, boolean, uuid) from public, anon;
revoke execute on function public.sdy_role(uuid, uuid) from public, anon;
revoke execute on function public.sdy_fam_role(uuid, uuid) from public, anon;
revoke execute on function public.sdy_license(uuid) from public, anon;
