-- =====================================================================
-- UMG — Dokumen proyek & data peta, Tahap 1 (Des 2026)
-- SK HGU, izin lokasi, laporan, kontrak, dll. Menempel ke proyek dan
-- (opsional) ke satu data peta. Isi: file di Storage ATAU tautan https.
-- File: bucket 'files' → <org>/umg/docs/<id>/<nama-file>  (maks. 20 MB)
-- Unggah/ubah/hapus: admin & supervisor. Lihat: semua anggota, kecuali
-- dokumen "terbatas" yang hanya untuk admin & supervisor.
-- Aman dijalankan berulang.
-- =====================================================================

create table if not exists public.umg2_docs (
  id          text primary key check (id ~ '^[A-Za-z0-9_-]{1,64}$'),
  org_id      uuid not null references public.organizations(id) on delete cascade,
  project_id  text not null references public.umg2_projects(id) on delete cascade,
  feature_id  text references public.umg2_features(id) on delete set null,   -- null = dokumen proyek
  title       text not null check (length(title) between 1 and 160),
  category    text not null default 'Lainnya' check (length(category) between 1 and 40),
  doc_no      text not null default '',
  issued      date,
  expires     date,                                    -- null = tanpa masa berlaku
  notes       text not null default '',
  access      text not null default 'all' check (access in ('all', 'staff')),
  file_path   text,
  file_name   text,
  size        bigint not null default 0,
  link_url    text,
  created_by  uuid,
  created_at  timestamptz not null default now(),
  updated_by  uuid,
  updated_at  timestamptz not null default now(),
  deleted     boolean not null default false,
  check ((file_path is null) <> (link_url is null))
);
create index if not exists umg2_docs_org  on public.umg2_docs(org_id) where not deleted;
create index if not exists umg2_docs_feat on public.umg2_docs(feature_id) where not deleted;
create index if not exists umg2_docs_path on public.umg2_docs(file_path);
alter table public.umg2_docs enable row level security;   -- tanpa policy: hanya lewat fungsi di bawah

create or replace function public.umg2_pub_doc(d public.umg2_docs)
returns jsonb language sql stable as $$
  select jsonb_build_object('id', d.id, 'project_id', d.project_id, 'feature_id', d.feature_id, 'title', d.title, 'category', d.category,
    'doc_no', d.doc_no, 'issued', d.issued, 'expires', d.expires, 'notes', d.notes, 'access', d.access, 'file_path', d.file_path,
    'file_name', d.file_name, 'size', d.size, 'link_url', d.link_url, 'created_by', d.created_by, 'created_at', d.created_at,
    'updated_by', d.updated_by, 'updated_at', d.updated_at);
$$;

-- Admin/supervisor? (tetap berlaku saat lisensi habis, agar dokumen masih bisa dibaca)
create or replace function public.umg2_doc_staff(p_org uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.umg2_role(p_org) in ('admin', 'supervisor'), false);
$$;

-- Bolehkah pemakai ini membaca FILE dokumen? (dipakai policy Storage)
create or replace function public.umg2_doc_readable(p_name text)
returns boolean language plpgsql stable security definer set search_path = public as $$
declare v_org uuid := public.storage_org(p_name);
begin
  if v_org is null or public.umg2_role(v_org) is null then return false; end if;
  if public.umg2_doc_staff(v_org) then return true; end if;
  return exists (select 1 from umg2_docs d where d.file_path = p_name and d.org_id = v_org and not d.deleted and d.access = 'all');
end $$;

create or replace function public.umg2_docs_list(p_org uuid default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_org uuid := public.umg2_pick_org(p_org); v_staff boolean;
begin
  if v_org is null or public.umg2_role(v_org) is null then perform public.umg2_fail('NO_ORG', 'Akun belum terdaftar di organisasi UMG.'); end if;
  v_staff := public.umg2_doc_staff(v_org);
  return (select coalesce(jsonb_agg(public.umg2_pub_doc(d) order by d.created_at desc, d.id), '[]'::jsonb)
            from umg2_docs d where d.org_id = v_org and not d.deleted and (v_staff or d.access = 'all'));
end $$;

-- Simpan (admin & supervisor). File/proyek/data peta ditetapkan saat dibuat; setelah itu hanya keterangannya yang bisa diubah.
create or replace function public.umg2_doc_save(p_org uuid, p jsonb)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare v_org uuid := public.umg2_write_org(p_org); v_id text := p->>'id'; v_title text := trim(coalesce(p->>'title', ''));
  v_cat text := left(trim(coalesce(nullif(trim(p->>'category'), ''), 'Lainnya')), 40); v_acc text := coalesce(p->>'access', 'all');
  v_proj text := nullif(p->>'project_id', ''); v_feat text := nullif(p->>'feature_id', '');
  v_path text := nullif(p->>'file_path', ''); v_link text := nullif(trim(coalesce(p->>'link_url', '')), '');
  v_iss date; v_exp date; v_size bigint := 0; d umg2_docs; o umg2_docs;
begin
  perform public.umg2_require_write(v_org, array['layer.write']);
  if v_id is null or v_id !~ '^[A-Za-z0-9_-]{1,64}$' then perform public.umg2_fail('VALIDATION', 'ID dokumen tidak valid.'); end if;
  if v_title = '' then perform public.umg2_fail('VALIDATION', 'Judul dokumen wajib diisi.'); end if;
  if v_acc not in ('all', 'staff') then perform public.umg2_fail('VALIDATION', 'Hak akses dokumen tidak dikenal.'); end if;
  begin
    v_iss := nullif(p->>'issued', '')::date; v_exp := nullif(p->>'expires', '')::date;
  exception when others then perform public.umg2_fail('VALIDATION', 'Tanggal dokumen tidak valid.'); end;
  if v_iss is not null and v_exp is not null and v_exp < v_iss then perform public.umg2_fail('VALIDATION', 'Tanggal berakhir lebih awal dari tanggal terbit.'); end if;
  if v_link is not null and (v_link !~* '^https://[^\s<>"]+$' or length(v_link) > 2000) then perform public.umg2_fail('VALIDATION', 'Tautan harus diawali https://'); end if;

  select * into o from umg2_docs where id = v_id;
  if o.id is not null then
    if o.org_id <> v_org then perform public.umg2_fail('FORBIDDEN', 'Dokumen milik organisasi lain.'); end if;
    if o.deleted then perform public.umg2_fail('NOT_FOUND', 'Dokumen sudah dihapus.'); end if;
    update umg2_docs set title = left(v_title, 160), category = v_cat, doc_no = left(trim(coalesce(p->>'doc_no', '')), 120), issued = v_iss, expires = v_exp,
        notes = left(trim(coalesce(p->>'notes', '')), 2000), access = v_acc,
        link_url = case when o.link_url is not null then coalesce(v_link, o.link_url) end,
        updated_by = auth.uid(), updated_at = clock_timestamp()
     where id = v_id returning * into d;
    perform public.umg2_event(v_org, 'doc.update', 'doc', d.id, jsonb_build_object('title', d.title, 'access', d.access));
    return public.umg2_pub_doc(d);
  end if;

  if v_proj is null or not exists (select 1 from umg2_projects where id = v_proj and org_id = v_org and not deleted) then
    perform public.umg2_fail('NOT_FOUND', 'Proyek tidak ditemukan.'); end if;
  if v_feat is not null and not exists (select 1 from umg2_features where id = v_feat and org_id = v_org and project_id = v_proj and not deleted) then
    perform public.umg2_fail('NOT_FOUND', 'Data peta belum ada di server. Sinkronkan dulu, lalu coba lagi.'); end if;
  if (v_path is null) = (v_link is null) then perform public.umg2_fail('VALIDATION', 'Pilih satu: unggah file atau isi tautan.'); end if;
  if v_path is not null then
    if v_path not like v_org::text || '/umg/docs/' || v_id || '/%' then perform public.umg2_fail('VALIDATION', 'Lokasi file tidak valid.'); end if;
    select coalesce((x.metadata->>'size')::bigint, (p->>'size')::bigint, 0) into v_size from storage.objects x where x.bucket_id = 'files' and x.name = v_path;
    if not found then perform public.umg2_fail('VALIDATION', 'File belum terunggah ke penyimpanan.'); end if;
    if v_size > 20971520 then perform public.umg2_fail('PAYLOAD_TOO_LARGE', 'File terlalu besar (maks. 20 MB). Simpan di Google Drive lalu pakai tautan.'); end if;
  end if;
  insert into umg2_docs (id, org_id, project_id, feature_id, title, category, doc_no, issued, expires, notes, access, file_path, file_name, size, link_url, created_by, updated_by)
  values (v_id, v_org, v_proj, v_feat, left(v_title, 160), v_cat, left(trim(coalesce(p->>'doc_no', '')), 120), v_iss, v_exp, left(trim(coalesce(p->>'notes', '')), 2000), v_acc,
          v_path, case when v_path is not null then left(coalesce(nullif(p->>'file_name', ''), 'dokumen'), 200) end, v_size, v_link, auth.uid(), auth.uid())
  returning * into d;
  perform public.umg2_event(v_org, 'doc.create', 'doc', d.id, jsonb_build_object('title', d.title, 'access', d.access, 'size', d.size));
  return public.umg2_pub_doc(d);
end $$;

-- Hapus (file di Storage ikut dihapus oleh aplikasi)
create or replace function public.umg2_doc_delete(p_org uuid, p_id text)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare v_org uuid := public.umg2_write_org(p_org); d umg2_docs;
begin
  perform public.umg2_require_write(v_org, array['layer.write']);
  update umg2_docs set deleted = true, updated_by = auth.uid(), updated_at = clock_timestamp() where id = p_id and org_id = v_org and not deleted returning * into d;
  if d.id is null then perform public.umg2_fail('NOT_FOUND', 'Dokumen tidak ditemukan.'); end if;
  perform public.umg2_event(v_org, 'doc.delete', 'doc', d.id, jsonb_build_object('title', d.title));
  return jsonb_build_object('id', d.id, 'file_path', d.file_path);
end $$;

-- Proyek yang masih punya dokumen tidak bisa dihapus (agar dokumen legal tidak ikut lenyap)
create or replace function public.umg2_projects_docs_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if auth.uid() is null or not new.deleted or old.deleted then return new; end if;
  select count(*) into n from umg2_docs where project_id = new.id and not deleted;
  if n > 0 then perform public.umg2_fail('CONFLICT', 'Proyek masih berisi ' || n || ' dokumen. Hapus dokumennya dulu di menu Dokumen.'); end if;
  return new;
end $$;
drop trigger if exists umg2_projects_docs_guard on public.umg2_projects;
create trigger umg2_projects_docs_guard before update of deleted on public.umg2_projects
  for each row execute function public.umg2_projects_docs_guard();

revoke all on function public.umg2_pub_doc(public.umg2_docs) from public, anon;
revoke all on function public.umg2_doc_staff(uuid) from public, anon;
revoke all on function public.umg2_doc_readable(text) from public, anon;
revoke all on function public.umg2_docs_list(uuid) from public, anon;
revoke all on function public.umg2_doc_save(uuid, jsonb) from public, anon;
revoke all on function public.umg2_doc_delete(uuid, text) from public, anon;
grant execute on function public.umg2_doc_staff(uuid) to authenticated;
grant execute on function public.umg2_doc_readable(text) to authenticated;
grant execute on function public.umg2_docs_list(uuid) to authenticated;
grant execute on function public.umg2_doc_save(uuid, jsonb) to authenticated;
grant execute on function public.umg2_doc_delete(uuid, text) to authenticated;

-- ---------------------------------------------------------------------
-- STORAGE folder umg/docs
-- RESTRICTIVE = wajib lolos DI SAMPING izin umum (files_select dll.),
-- sehingga dokumen terbatas tidak bisa dibuka lewat jalan lain.
-- ---------------------------------------------------------------------
create or replace function public.umg2_is_doc_path(p_name text)
returns boolean language sql immutable as $$
  select split_part(p_name, '/', 2) = 'umg' and split_part(p_name, '/', 3) = 'docs';
$$;

drop policy if exists umg2_docs_guard_select on storage.objects;
create policy umg2_docs_guard_select on storage.objects as restrictive for select to authenticated
  using (bucket_id <> 'files' or not public.umg2_is_doc_path(name) or public.umg2_doc_readable(name));
drop policy if exists umg2_docs_guard_insert on storage.objects;
create policy umg2_docs_guard_insert on storage.objects as restrictive for insert to authenticated
  with check (bucket_id <> 'files' or not public.umg2_is_doc_path(name) or public.umg2_can(public.storage_org(name), 'layer.write'));
drop policy if exists umg2_docs_guard_update on storage.objects;
create policy umg2_docs_guard_update on storage.objects as restrictive for update to authenticated
  using (bucket_id <> 'files' or not public.umg2_is_doc_path(name) or public.umg2_can(public.storage_org(name), 'layer.write'))
  with check (bucket_id <> 'files' or not public.umg2_is_doc_path(name) or public.umg2_can(public.storage_org(name), 'layer.write'));
drop policy if exists umg2_docs_guard_delete on storage.objects;
create policy umg2_docs_guard_delete on storage.objects as restrictive for delete to authenticated
  using (bucket_id <> 'files' or not public.umg2_is_doc_path(name) or public.umg2_can(public.storage_org(name), 'layer.write'));

-- Supervisor UMG belum tentu admin/editor di Platform Inti → beri izin khusus folder ini
drop policy if exists umg2_docs_insert on storage.objects;
create policy umg2_docs_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'files' and public.umg2_is_doc_path(name) and public.umg2_can(public.storage_org(name), 'layer.write'));
drop policy if exists umg2_docs_delete on storage.objects;
create policy umg2_docs_delete on storage.objects for delete to authenticated
  using (bucket_id = 'files' and public.umg2_is_doc_path(name) and public.umg2_can(public.storage_org(name), 'layer.write'));

-- Rincian pemakaian penyimpanan: tambah baris Dokumen
create or replace function public.umg2_storage_usage(p_org uuid default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_org uuid := public.umg2_pick_org(p_org); v_used bigint; v_quota bigint; v jsonb;
begin
  if v_org is null or not public.is_member(v_org) then perform public.umg2_fail('NO_ORG', 'Akun belum terdaftar di organisasi.'); end if;
  v_used := public.storage_used_bytes(v_org); v_quota := public.storage_quota_bytes(v_org);
  select jsonb_build_object(
      'photos', coalesce(sum(s) filter (where k = 'photos'), 0),
      'refs',   coalesce(sum(s) filter (where k = 'refs'), 0),
      'docs',   coalesce(sum(s) filter (where k = 'docs'), 0),
      'other',  coalesce(sum(s) filter (where k = 'other'), 0))
    into v
    from (select case when split_part(o.name, '/', 2) = 'umg' and split_part(o.name, '/', 3) in ('photos', 'refs', 'docs') then split_part(o.name, '/', 3) else 'other' end as k,
                 coalesce((o.metadata->>'size')::bigint, 0) as s
            from storage.objects o where o.bucket_id in ('files', 'branding') and o.name like v_org::text || '/%') x;
  return v || jsonb_build_object('used', v_used, 'quota', v_quota, 'full', v_used >= v_quota,
    'custom', exists (select 1 from org_storage_quota where org_id = v_org));
end $$;
revoke all on function public.umg2_storage_usage(uuid) from public, anon;
grant execute on function public.umg2_storage_usage(uuid) to authenticated;

notify pgrst, 'reload schema';
