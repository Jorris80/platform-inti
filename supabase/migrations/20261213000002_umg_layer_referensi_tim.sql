-- =====================================================================
-- UMG — Layer referensi TIM (Des 2026)
-- GeoTIFF / GeoPDF / Shapefile / KML / GeoJSON / XYZ / PMTiles yang
-- dibagikan admin/supervisor → terlihat oleh semua anggota organisasi.
-- File disimpan di Storage bucket 'files': <org>/umg/refs/<id>/<nama-file>
-- Aman dijalankan berulang.
-- =====================================================================

create table if not exists public.umg2_refs (
  id          text primary key check (id ~ '^[A-Za-z0-9_-]{1,64}$'),
  org_id      uuid not null references public.organizations(id) on delete cascade,
  project_id  text references public.umg2_projects(id) on delete cascade,   -- null = semua proyek
  name        text not null check (length(name) between 1 and 120),
  kind        text not null check (kind in ('vector', 'raster', 'tiles', 'pmtiles')),
  meta        jsonb not null default '{}'::jsonb,      -- sudut gambar, bbox, warna, url tiles/PMTiles, dll.
  file_path   text,                                    -- null untuk XYZ / URL PMTiles
  size        bigint not null default 0,
  created_by  uuid,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  deleted     boolean not null default false
);
create index if not exists umg2_refs_org on public.umg2_refs(org_id);
alter table public.umg2_refs enable row level security;   -- tanpa policy: hanya lewat fungsi di bawah

create or replace function public.umg2_pub_ref(r public.umg2_refs)
returns jsonb language sql stable as $$
  select jsonb_build_object('id', r.id, 'project_id', r.project_id, 'name', r.name, 'kind', r.kind, 'meta', r.meta,
    'file_path', r.file_path, 'size', r.size, 'created_by', r.created_by, 'created_at', r.created_at, 'updated_at', r.updated_at);
$$;

-- Daftar layer referensi tim (semua anggota)
create or replace function public.umg2_refs_list(p_org uuid default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_org uuid := public.umg2_pick_org(p_org);
begin
  if v_org is null or public.umg2_role(v_org) is null then perform public.umg2_fail('NO_ORG', 'Akun belum terdaftar di organisasi UMG.'); end if;
  return (select coalesce(jsonb_agg(public.umg2_pub_ref(r) order by r.created_at, r.id), '[]'::jsonb)
            from umg2_refs r where r.org_id = v_org and not r.deleted);
end $$;

-- Simpan (admin & supervisor = izin layer.write)
create or replace function public.umg2_ref_save(p_org uuid, p jsonb)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare v_org uuid := public.umg2_write_org(p_org); v_id text := p->>'id'; v_name text := trim(coalesce(p->>'name', ''));
  v_kind text := p->>'kind'; v_proj text := nullif(p->>'project_id', ''); v_path text := nullif(p->>'file_path', ''); r umg2_refs;
begin
  perform public.umg2_require_write(v_org, array['layer.write']);
  if v_id is null or v_id !~ '^[A-Za-z0-9_-]{1,64}$' then perform public.umg2_fail('VALIDATION', 'ID layer referensi tidak valid.'); end if;
  if v_name = '' then perform public.umg2_fail('VALIDATION', 'Nama layer wajib diisi.'); end if;
  if v_kind is null or v_kind not in ('vector', 'raster', 'tiles', 'pmtiles') then perform public.umg2_fail('VALIDATION', 'Jenis layer referensi tidak dikenal.'); end if;
  if v_proj is not null and not exists (select 1 from umg2_projects where id = v_proj and org_id = v_org and not deleted) then
    perform public.umg2_fail('NOT_FOUND', 'Proyek tidak ditemukan.'); end if;
  if v_path is not null and v_path not like v_org::text || '/umg/refs/' || v_id || '/%' then
    perform public.umg2_fail('VALIDATION', 'Lokasi file tidak valid.'); end if;
  if v_path is not null and not exists (select 1 from storage.objects o where o.bucket_id = 'files' and o.name = v_path) then
    perform public.umg2_fail('VALIDATION', 'File belum terunggah ke penyimpanan.'); end if;
  if length(coalesce(p->'meta', '{}'::jsonb)::text) > 200000 then perform public.umg2_fail('PAYLOAD_TOO_LARGE', 'Data pengaturan layer terlalu besar.'); end if;
  insert into umg2_refs (id, org_id, project_id, name, kind, meta, file_path, size, created_by)
  values (v_id, v_org, v_proj, left(v_name, 120), v_kind, coalesce(p->'meta', '{}'::jsonb), v_path, greatest(coalesce((p->>'size')::bigint, 0), 0), auth.uid())
  on conflict (id) do update set name = excluded.name, project_id = excluded.project_id, meta = excluded.meta,
    file_path = excluded.file_path, size = excluded.size, updated_at = clock_timestamp(), deleted = false
    where umg2_refs.org_id = v_org
  returning * into r;
  if r.id is null then perform public.umg2_fail('FORBIDDEN', 'ID layer referensi milik organisasi lain.'); end if;
  perform public.umg2_event(v_org, 'ref.save', 'ref', r.id, jsonb_build_object('name', r.name, 'kind', r.kind, 'size', r.size));
  return public.umg2_pub_ref(r);
end $$;

-- Hapus (file di Storage ikut dihapus oleh aplikasi)
create or replace function public.umg2_ref_delete(p_org uuid, p_id text)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare v_org uuid := public.umg2_write_org(p_org); r umg2_refs;
begin
  perform public.umg2_require_write(v_org, array['layer.write']);
  update umg2_refs set deleted = true, updated_at = clock_timestamp() where id = p_id and org_id = v_org and not deleted returning * into r;
  if r.id is null then perform public.umg2_fail('NOT_FOUND', 'Layer referensi tidak ditemukan.'); end if;
  perform public.umg2_event(v_org, 'ref.delete', 'ref', r.id, jsonb_build_object('name', r.name));
  return jsonb_build_object('id', r.id, 'file_path', r.file_path);
end $$;

revoke all on function public.umg2_refs_list(uuid) from public, anon;
revoke all on function public.umg2_ref_save(uuid, jsonb) from public, anon;
revoke all on function public.umg2_ref_delete(uuid, text) from public, anon;
grant execute on function public.umg2_refs_list(uuid) to authenticated;
grant execute on function public.umg2_ref_save(uuid, jsonb) to authenticated;
grant execute on function public.umg2_ref_delete(uuid, text) to authenticated;

-- Storage: file referensi — dibaca semua anggota (policy files_select), ditulis admin/supervisor
drop policy if exists umg2_refs_insert on storage.objects;
create policy umg2_refs_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'files' and split_part(name, '/', 2) = 'umg' and split_part(name, '/', 3) = 'refs'
              and public.umg2_can(public.storage_org(name), 'layer.write'));
drop policy if exists umg2_refs_update on storage.objects;
create policy umg2_refs_update on storage.objects for update to authenticated
  using (bucket_id = 'files' and split_part(name, '/', 2) = 'umg' and split_part(name, '/', 3) = 'refs'
         and public.umg2_can(public.storage_org(name), 'layer.write'));
drop policy if exists umg2_refs_delete on storage.objects;
create policy umg2_refs_delete on storage.objects for delete to authenticated
  using (bucket_id = 'files' and split_part(name, '/', 2) = 'umg' and split_part(name, '/', 3) = 'refs'
         and public.umg2_can(public.storage_org(name), 'layer.write'));

-- Folder umg/refs hanya boleh ditulis lewat policy umg2_refs_* (admin/supervisor UMG),
-- bukan lewat izin unggah umum Platform Inti.
drop policy if exists files_insert on storage.objects;
create policy files_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'files' and public.can_edit(public.storage_org(name))
              and not (split_part(name, '/', 2) = 'umg' and split_part(name, '/', 3) = 'refs'));
drop policy if exists files_update on storage.objects;
create policy files_update on storage.objects for update to authenticated
  using (bucket_id = 'files' and public.can_edit(public.storage_org(name))
         and not (split_part(name, '/', 2) = 'umg' and split_part(name, '/', 3) = 'refs'));
