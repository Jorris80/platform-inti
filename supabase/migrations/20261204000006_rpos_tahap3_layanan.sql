-- RETAIL POS — TAHAP 3: Storage, toko online, struk, layanan luar & tugas terjadwal (Edge Function rpos)

-- ===================== BAGIAN C · TAHAP 3 =====================
-- Foto & lampiran di Supabase Storage, toko online publik, struk digital, layanan luar
-- (WhatsApp Fonnte, ongkir Biteship, Midtrans, API marketplace) & tugas terjadwal lewat
-- Edge Function "rpos". Fungsi *_srv HANYA bisa dipanggil Edge Function (kunci server), tidak dari browser.

drop function if exists public.rpos_secret_put_srv(uuid, text, text);
drop function if exists public.rpos_job_done_srv(uuid, text, text, text);

-- ---------------------------------------------------------------------
-- 3-1. Bekal Edge Function untuk satu organisasi: lisensi, peran, pengguna (TANPA email), kunci rahasia
-- ---------------------------------------------------------------------
create or replace function public.rpos_srv_boot(p_org uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not exists (select 1 from organizations where id = p_org) then
    raise exception 'Toko tidak ditemukan.' using hint = 'NOT_FOUND';
  end if;
  return jsonb_build_object(
    'org', (select jsonb_build_object('id', o.id, 'name', o.name) from organizations o where o.id = p_org),
    'license', public.rpos_license(p_org),
    'roles', (select coalesce(jsonb_agg(jsonb_build_object('role', r.role, 'label', r.label, 'all_outlets', r.all_outlets, 'approver', r.approver,
                     'perms', (select coalesce(jsonb_agg(rp.perm order by rp.perm), '[]'::jsonb) from rpos_role_perms rp where rp.role = r.role))
                     order by r.sort), '[]'::jsonb) from rpos_roles r),
    'users', (select coalesce(jsonb_agg(jsonb_build_object(
                'id', coalesce(s.legacy_user_id, m.user_id::text),
                'username', coalesce(nullif(s.full_name, ''), nullif(pr.full_name, ''), 'Pengguna'),
                'fullName', coalesce(nullif(s.full_name, ''), nullif(pr.full_name, ''), 'Pengguna'),
                'role', coalesce(s.role, public.rpos_default_role(m.role)),
                'outletIds', '*', 'passHash', '', 'salt', '', 'pinHash', '',
                'active', coalesce(s.active, true), 'failCount', 0, 'lockedUntil', '', 'lastLogin', '', 'createdAt', '')
                order by m.created_at), '[]'::jsonb)
              from memberships m join profiles pr on pr.id = m.user_id
              left join rpos_members s on s.org_id = m.org_id and s.user_id = m.user_id
              where m.org_id = p_org),
    'secrets', (select coalesce(jsonb_object_agg(key, value), '{}'::jsonb) from rpos_secrets where org_id = p_org and value is not null),
    'tz', (select value from rpos_settings where org_id = p_org and key = 'timezone'),
    'reportHour', (select value from rpos_settings where org_id = p_org and key = 'dailyReportHour'));
end $$;
revoke execute on function public.rpos_srv_boot(uuid) from public, anon, authenticated;
grant execute on function public.rpos_srv_boot(uuid) to service_role;

-- simpan kunci rahasia dari Edge Function (mis. token marketplace yang diperbarui)
create or replace function public.rpos_secret_put_srv(p_org uuid, p_key text, p_value text)
returns boolean language sql security definer set search_path = public as $$
  insert into rpos_secrets (org_id, key, value, updated_at) values (p_org, p_key, nullif(p_value, ''), now())
  on conflict (org_id, key) do update set value = excluded.value, updated_at = now()
  returning true;
$$;
revoke execute on function public.rpos_secret_put_srv(uuid, text, text) from public, anon, authenticated;
grant execute on function public.rpos_secret_put_srv(uuid, text, text) to service_role;

-- organisasi yang perlu tugas terjadwal (lisensi aktif), plus jam laporan harian & zona waktunya
create table if not exists public.rpos_jobs (
  org_id   uuid not null references public.organizations(id) on delete cascade,
  job      text not null,
  last_run timestamptz,
  last_key text,
  result   text,
  primary key (org_id, job)
);
alter table public.rpos_jobs enable row level security;
revoke all on public.rpos_jobs from anon, authenticated;

create or replace function public.rpos_jobs_due_srv()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'org', l.org_id,
    'tz', coalesce(nullif(st.value, ''), 'Asia/Jakarta'),
    'hour', coalesce(nullif(regexp_replace(coalesce(sh.value, ''), '[^0-9]', '', 'g'), '')::int, 22),
    'shop', coalesce((public.rpos_license(l.org_id) -> 'features') ? 'shop', false) or coalesce((public.rpos_license(l.org_id) -> 'features') ? 'marketplace', false),
    'last', (select jsonb_object_agg(j.job, j.last_key) from rpos_jobs j where j.org_id = l.org_id))), '[]'::jsonb)
  from licenses l
  left join rpos_settings st on st.org_id = l.org_id and st.key = 'timezone'
  left join rpos_settings sh on sh.org_id = l.org_id and sh.key = 'dailyReportHour'
  where l.app_code = 'rpos' and l.active and (l.valid_until is null or l.valid_until >= current_date);
$$;
revoke execute on function public.rpos_jobs_due_srv() from public, anon, authenticated;
grant execute on function public.rpos_jobs_due_srv() to service_role;

create or replace function public.rpos_job_done_srv(p_org uuid, p_job text, p_key text, p_result text)
returns boolean language sql security definer set search_path = public as $$
  insert into rpos_jobs (org_id, job, last_run, last_key, result) values (p_org, p_job, now(), p_key, left(p_result, 500))
  on conflict (org_id, job) do update set last_run = now(), last_key = excluded.last_key, result = excluded.result
  returning true;
$$;
revoke execute on function public.rpos_job_done_srv(uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.rpos_job_done_srv(uuid, text, text, text) to service_role;

-- ---------------------------------------------------------------------
-- 3-2. Supabase Storage: bucket privat "rpos", jalur  <org_id>/foto/…  dan  <org_id>/lampiran/…
--   Baca  : anggota Retail POS organisasi itu.
--   Tulis : anggota dengan izin kelola katalog / outlet / hutang-piutang / toko online.
--   Pembeli toko online TIDAK membaca bucket langsung — foto dikirim lewat Edge Function.
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('rpos', 'rpos', false, 8388608, array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create or replace function public.rpos_storage_ok(p_name text, p_write boolean)
returns boolean language plpgsql stable security definer set search_path = public as $$
declare v_org text := split_part(coalesce(p_name, ''), '/', 1); v_kind text := split_part(coalesce(p_name, ''), '/', 2);
begin
  if v_org !~ '^[0-9a-f-]{36}$' or v_kind not in ('foto', 'lampiran') then return false; end if;
  if not p_write then
    return public.rpos_ctx() ? v_org;
  end if;
  return public.rpos_chk(public.rpos_ctx(), v_org::uuid, null,
    case v_kind when 'foto' then array['catalog.manage', 'org.manage'] else array['ar.collect', 'debt.manage', 'shop.manage'] end);
end $$;
revoke execute on function public.rpos_storage_ok(text, boolean) from public, anon;
grant execute on function public.rpos_storage_ok(text, boolean) to authenticated;

-- aturan Tahap 1 (semua anggota boleh menulis) diganti aturan per izin di bawah
drop policy if exists rpos_files_sel on storage.objects;
drop policy if exists rpos_files_ins on storage.objects;
drop policy if exists rpos_files_del on storage.objects;
drop policy if exists rpos_files_read on storage.objects;
create policy rpos_files_read on storage.objects for select to authenticated
  using (bucket_id = 'rpos' and public.rpos_storage_ok(name, false));
drop policy if exists rpos_files_insert on storage.objects;
create policy rpos_files_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'rpos' and public.rpos_storage_ok(name, true));
drop policy if exists rpos_files_delete on storage.objects;
create policy rpos_files_delete on storage.objects for delete to authenticated
  using (bucket_id = 'rpos' and public.rpos_storage_ok(name, true));

-- ---------------------------------------------------------------------
-- 3-3. Pemindahan foto & lampiran lama (Google Drive → Supabase Storage) dengan 10_PindahFoto.gs
--   Token KHUSUS berkas (tetap bisa dibuat walau toko sudah berjualan di Supabase, karena hanya
--   memindah berkas & mengganti alamatnya; data transaksi tidak disentuh):
--     select public.rpos_file_token('<ORG_ID>');
-- ---------------------------------------------------------------------
alter table public.rpos_import_tokens add column if not exists kind text not null default 'import';

-- token impor data tidak boleh dipakai sebagai token berkas, dan sebaliknya
create or replace function public.rpos_token_org(p_token text)
returns uuid language plpgsql security definer set search_path = public, extensions as $$
declare v_org uuid;
begin
  select org_id into v_org from rpos_import_tokens
   where token_hash = encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex') and expires_at > now() and kind = 'import';
  if v_org is null then
    raise exception 'Token impor salah atau kedaluwarsa. Buat token baru di SQL Editor: select public.rpos_import_token(''<ORG_ID>'');';
  end if;
  update rpos_import_tokens set calls = calls + 1 where token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex');
  return v_org;
end $$;
revoke execute on function public.rpos_token_org(text) from public, anon, authenticated;

create or replace function public.rpos_file_token(p_org uuid, p_hours int default 72)
returns text language plpgsql security definer set search_path = public, extensions as $$
declare v_tok text;
begin
  if not exists (select 1 from organizations where id = p_org) then
    raise exception 'ORG_ID % tidak ditemukan. Lihat daftar: select id, name from organizations;', p_org;
  end if;
  v_tok := 'rposfile_' || encode(extensions.gen_random_bytes(24), 'hex');
  insert into rpos_import_tokens (token_hash, org_id, expires_at, kind)
  values (encode(extensions.digest(v_tok, 'sha256'), 'hex'), p_org, now() + make_interval(hours => greatest(1, least(p_hours, 168))), 'file');
  return v_tok;
end $$;
revoke execute on function public.rpos_file_token(uuid, int) from public, anon, authenticated;

create or replace function public.rpos_file_token_org_srv(p_token text)
returns uuid language plpgsql security definer set search_path = public, extensions as $$
declare v_org uuid;
begin
  select org_id into v_org from rpos_import_tokens
   where token_hash = encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex') and expires_at > now() and kind = 'file';
  if v_org is null then
    raise exception 'Token berkas salah atau kedaluwarsa. Buat baru di SQL Editor: select public.rpos_file_token(''<ORG_ID>'');' using hint = 'FORBIDDEN';
  end if;
  update rpos_import_tokens set calls = calls + 1 where token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex');
  return v_org;
end $$;
revoke execute on function public.rpos_file_token_org_srv(text) from public, anon, authenticated;
grant execute on function public.rpos_file_token_org_srv(text) to service_role;

-- daftar berkas yang masih di Google Drive
create or replace function public.rpos_file_todo_srv(p_org uuid, p_limit int default 200)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'left', (select count(*) from rpos_products where org_id = p_org and coalesce(photo_id, '') <> '' and photo_id not like 'sb:%')
          + (select count(*) from rpos_outlet_photos where org_id = p_org and coalesce(file_id, '') <> '' and file_id not like 'sb:%')
          + (select count(*) from rpos_attachments where org_id = p_org and coalesce(file_id, '') <> '' and file_id not like 'sb:%'),
    'items', coalesce((select jsonb_agg(x) from (
      select * from (
        select jsonb_build_object('ent', 'Products', 'id', id, 'file', photo_id, 'name', coalesce(nullif(sku, ''), id)) x from rpos_products
         where org_id = p_org and coalesce(photo_id, '') <> '' and photo_id not like 'sb:%'
        union all
        select jsonb_build_object('ent', 'OutletPhotos', 'id', id, 'file', file_id, 'name', id) from rpos_outlet_photos
         where org_id = p_org and coalesce(file_id, '') <> '' and file_id not like 'sb:%'
        union all
        select jsonb_build_object('ent', 'Attachments', 'id', id, 'file', file_id, 'name', coalesce(nullif(name, ''), id)) from rpos_attachments
         where org_id = p_org and coalesce(file_id, '') <> '' and file_id not like 'sb:%') a
      limit greatest(1, least(p_limit, 500))) y), '[]'::jsonb));
$$;
revoke execute on function public.rpos_file_todo_srv(uuid, int) from public, anon, authenticated;
grant execute on function public.rpos_file_todo_srv(uuid, int) to service_role;

-- ganti alamat berkas lama → sb:<jalur>. p_new kosong = berkas di Drive hilang (alamat dikosongkan).
create or replace function public.rpos_file_relink_srv(p_org uuid, p_ent text, p_id text, p_old text, p_new text)
returns boolean language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if coalesce(p_new, '') <> '' and p_new not like 'sb:' || p_org::text || '/%' then
    raise exception 'Alamat berkas tidak sah.' using hint = 'VALIDATION';
  end if;
  if p_ent = 'Products' then
    update rpos_products set photo_id = nullif(p_new, ''), photo_ver = case when coalesce(p_new, '') = '' then null else photo_ver end
     where org_id = p_org and id = p_id and photo_id = p_old;
  elsif p_ent = 'OutletPhotos' then
    update rpos_outlet_photos set file_id = nullif(p_new, '') where org_id = p_org and id = p_id and file_id = p_old;
  elsif p_ent = 'Attachments' then
    update rpos_attachments set file_id = nullif(p_new, '') where org_id = p_org and id = p_id and file_id = p_old;
  else
    raise exception 'Jenis data tidak dikenal: %', p_ent using hint = 'VALIDATION';
  end if;
  get diagnostics n = row_count;
  return n > 0;
end $$;
revoke execute on function public.rpos_file_relink_srv(uuid, text, text, text, text) from public, anon, authenticated;
grant execute on function public.rpos_file_relink_srv(uuid, text, text, text, text) to service_role;

-- ---------------------------------------------------------------------
-- 3-4. Pemeriksaan & tugas terjadwal (pg_cron memanggil Edge Function tiap jam — lihat BLOK di 11_langkah_tahap3.sql)
-- ---------------------------------------------------------------------
create or replace function public.rpos_tahap3_status(p_org uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'bucket_rpos', exists (select 1 from storage.buckets where id = 'rpos'),
    'berkas_di_supabase', (select count(*) from storage.objects where bucket_id = 'rpos' and name like p_org::text || '/%'),
    'berkas_masih_di_drive', (select (public.rpos_file_todo_srv(p_org, 1) ->> 'left')::int),
    'kunci_rahasia', (select coalesce(jsonb_agg(key order by key), '[]'::jsonb) from rpos_secrets where org_id = p_org and value is not null),
    'tugas_terjadwal', (select coalesce(jsonb_object_agg(job, jsonb_build_object('terakhir', last_run, 'hasil', result)), '{}'::jsonb) from rpos_jobs where org_id = p_org));
$$;
revoke execute on function public.rpos_tahap3_status(uuid) from public, anon, authenticated;
