-- =====================================================================
-- UMG — "Edit bersama" per layer (Des 2026)
-- Mode berbagi data antar-surveyor, diatur admin/supervisor per layer:
--   own  : hanya milik sendiri (bawaan)
--   help : saling bantu tambah — boleh menambah data terkait ke induk rekan
--   edit : edit bersama — boleh MENGUBAH data rekan di layer ini (+ help);
--          HAPUS tetap hanya pemilik / supervisor / admin.
-- Data yang sudah disetujui (approved) tetap terkunci seperti biasa.
-- Aman dijalankan berulang. Jalankan SETELAH 20261220000001_umg_relasi_pemilik.sql
-- =====================================================================

alter table public.umg2_layers add column if not exists share_edit boolean not null default false;

create or replace function public.umg2_pub_layer(l public.umg2_layers)
returns jsonb language sql stable as $$
  select jsonb_build_object('id', l.id, 'project_id', l.project_id, 'name', l.name, 'geom_type', l.geom_type,
    'srid', l.srid, 'schema', l.schema, 'style', l.style, 'version', l.version, 'updated_at', l.updated_at,
    'locked', l.locked, 'locked_by', l.locked_by, 'locked_at', l.locked_at, 'rel_help', l.rel_help, 'share_edit', l.share_edit);
$$;

-- Atur mode berbagi (izin layer.write = admin & supervisor)
create or replace function public.umg2_layer_share(p_org uuid, p_id text, p_mode text)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare v_org uuid := public.umg2_write_org(p_org); l umg2_layers; v_help boolean; v_edit boolean;
begin
  perform public.umg2_require_write(v_org, array['layer.write']);
  if p_mode is null or p_mode not in ('own', 'help', 'edit') then perform public.umg2_fail('VALIDATION', 'Mode harus own, help, atau edit.'); end if;
  v_help := p_mode in ('help', 'edit'); v_edit := p_mode = 'edit';
  update umg2_layers set rel_help = v_help, share_edit = v_edit, version = version + 1, updated_at = clock_timestamp()
   where id = p_id and org_id = v_org and not deleted and (rel_help is distinct from v_help or share_edit is distinct from v_edit) returning * into l;
  if l.id is null then select * into l from umg2_layers where id = p_id and org_id = v_org and not deleted;
  else perform public.umg2_event(v_org, 'layer.share.' || p_mode, 'layer', l.id, jsonb_build_object('name', l.name)); end if;
  if l.id is null then perform public.umg2_fail('NOT_FOUND', 'Layer tidak ditemukan.'); end if;
  return public.umg2_pub_layer(l);
end $$;
revoke all on function public.umg2_layer_share(uuid, text, text) from public, anon;
grant execute on function public.umg2_layer_share(uuid, text, text) to authenticated;

-- Penjaga relasi: edit bersama juga membuka tambah data terkait
create or replace function public.umg2_features_rel_owner_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_role text; v_schema jsonb; v_help boolean; v_share boolean; fd jsonb; v text; v_old text; ok boolean;
begin
  if auth.uid() is null or new.deleted then return new; end if;
  v_role := public.umg2_role(new.org_id);
  if v_role is null or public.umg2_role_allows(v_role, 'feature.write.any') then return new; end if;
  select schema, rel_help, share_edit into v_schema, v_help, v_share from umg2_layers where id = new.layer_id;
  if coalesce(v_help, false) or coalesce(v_share, false) then return new; end if;   -- saling bantu / edit bersama                     -- layer ini mengizinkan saling bantu
  for fd in select * from jsonb_array_elements(coalesce(v_schema, '[]'::jsonb)) loop
    continue when fd->>'type' <> 'relation';
    v := nullif(trim(coalesce(public.umg2_jstr(new.attrs->(fd->>'key')), '')), '');
    continue when v is null;
    if tg_op = 'UPDATE' then
      v_old := nullif(trim(coalesce(public.umg2_jstr(old.attrs->(fd->>'key')), '')), '');
      continue when v_old is not distinct from v and not old.deleted;
    end if;
    select exists (select 1 from umg2_features x
                    where x.org_id = new.org_id and x.layer_id = fd->>'target' and not x.deleted and x.created_by = auth.uid()
                      and case when coalesce(fd->>'target_key', '') <> '' then public.umg2_jstr(x.attrs->(fd->>'target_key')) = v else x.id = v end)
      into ok;
    if not ok then
      perform public.umg2_fail('FORBIDDEN', 'Data induk "' || v || '" (' || coalesce(fd->>'label', '') || ') milik surveyor lain. '
        || 'Surveyor hanya dapat menambah data terkait pada data induk miliknya sendiri, kecuali admin/supervisor mengaktifkan "Surveyor saling bantu" pada layer ini.');
    end if;
  end loop;
  return new;
end $$;

-- Tulis fitur: surveyor boleh mengubah (bukan menghapus) data rekan bila layer "edit bersama"
create or replace function public.umg2_apply_op(v_org uuid, v_role text, op jsonb)
returns jsonb language plpgsql volatile security definer set search_path = public, extensions as $$
declare
  v_op text := coalesce(op->>'op_id', ''); d jsonb := coalesce(op->'data', '{}'); v_id text := coalesce(d->>'id', '');
  ex umg2_features; l umg2_layers; pr umg2_projects; gv jsonb; av jsonb; v_geom jsonb; v_status text; refs jsonb;
  old_photos jsonb; v_photos jsonb := '[]'; ph jsonb; phs text; removed jsonb; v_gps jsonb; cid text; r umg2_features;
  v_lim int; v_count int; v_any boolean := public.umg2_role_allows(v_role, 'feature.write.any'); v_now timestamptz := clock_timestamp();
  v_prefix text; i int := 0; v_base numeric;
begin
  if v_id !~ '^[A-Za-z0-9-]{8,64}$' then perform public.umg2_fail('VALIDATION', 'ID fitur tidak valid.'); end if;
  select * into ex from umg2_features where id = v_id;
  if found and ex.org_id <> v_org then perform public.umg2_fail('NOT_FOUND', 'Fitur tidak ditemukan.'); end if;
  if ex.id is not null and not (v_any or (ex.status in ('draft', 'revision', 'submitted') and (ex.created_by = auth.uid()
      or (op->>'type' <> 'delete' and coalesce((select x.share_edit from umg2_layers x where x.id = ex.layer_id), false)
          and coalesce(d->>'layer_id', ex.layer_id) = ex.layer_id)))) then
    if ex.status = 'approved' then perform public.umg2_fail('LOCKED', 'Fitur sudah disetujui dan terkunci.'); end if;
    perform public.umg2_fail('FORBIDDEN', 'Anda tidak berhak mengubah fitur ini.');
  end if;
  -- Number(base_version) ala JS: null → 0, tidak ada / bukan angka → selalu konflik
  v_base := case jsonb_typeof(op->'base_version') when 'number' then (op->>'base_version')::numeric
              when 'null' then 0
              when 'string' then case when trim(op->>'base_version') = '' then 0
                                      when trim(op->>'base_version') ~ '^[+-]?\d+(\.\d+)?$' then trim(op->>'base_version')::numeric end end;
  if ex.id is not null and not public.umg2_truthy(op->'force') and (v_base is null or v_base <> ex.version) then
    cid := gen_random_uuid()::text;
    insert into umg2_conflicts(id, org_id, feature_id, user_id, base_version, server_version, status, created_at)
    values (cid, v_org, v_id, auth.uid(), coalesce(v_base, 0)::int, ex.version, 'open', v_now);
    perform public.umg2_event(v_org, 'sync.conflict', 'feature', v_id, jsonb_build_object('base', op->'base_version', 'server', ex.version));
    return jsonb_build_object('op_id', v_op, 'status', 'conflict', 'conflict_id', cid, 'server', public.umg2_pub_feature(ex));
  end if;

  if op->>'type' = 'delete' then
    if ex.id is null then perform public.umg2_fail('NOT_FOUND', 'Fitur tidak ditemukan.'); end if;
    refs := public.umg2_referencing(v_org, ex.layer_id, ex.id, ex.attrs);
    if jsonb_array_length(refs) > 0 then
      perform public.umg2_fail('REFERENCED', 'Data ini masih direlasikan oleh ' || jsonb_array_length(refs) || ' data lain (' || (refs->0->>'layer') || '). Hapus atau ubah data terkait terlebih dahulu.');
    end if;
    update umg2_features set deleted = true, version = version + 1, updated_by = auth.uid(), updated_at = v_now where id = v_id returning * into r;
    removed := '[]';

  elsif op->>'type' = 'upsert' then
    select * into l from umg2_layers where id = coalesce(ex.layer_id, d->>'layer_id') and org_id = v_org and not deleted;
    if not found then perform public.umg2_fail('VALIDATION', 'Layer tidak ditemukan atau sudah dihapus.'); end if;
    select * into pr from umg2_projects where id = l.project_id and org_id = v_org and not deleted;
    if not found then perform public.umg2_fail('VALIDATION', 'Proyek tidak ditemukan.'); end if;
    if pr.status = 'archived' then perform public.umg2_fail('LOCKED', 'Proyek sudah diarsipkan.'); end if;
    if l.geom_type = 'None' then
      if public.umg2_truthy(d->'geometry') then perform public.umg2_fail('INVALID_GEOMETRY', 'Layer tabel tidak boleh memiliki geometri.'); end if;
      gv := jsonb_build_object('ok', true, 'bbox', null, 'metrics', '{}'::jsonb);
    else
      if length(coalesce(d->'geometry', 'null')::text) > 1500000 then perform public.umg2_fail('PAYLOAD_TOO_LARGE', 'Geometri terlalu besar.'); end if;
      gv := public.umg2_geo_validate(case when jsonb_typeof(d->'geometry') = 'object' then d->'geometry' end, l.geom_type, pr.work_area, 20000);
      if not (gv->>'ok')::boolean then
        perform public.umg2_fail('INVALID_GEOMETRY', (select string_agg(e, ' ') from jsonb_array_elements_text(gv->'errors') e));
      end if;
    end if;
    av := public.umg2_validate_attrs(v_org, l.schema, d->'attrs', ex.attrs, ex.id is null, l.id, v_id);
    if not (av->>'ok')::boolean then
      perform public.umg2_fail('INVALID_ATTRIBUTES', (select string_agg(e, ' ') from jsonb_array_elements_text(av->'errors') e));
    end if;
    if ex.id is not null and exists (select 1 from jsonb_array_elements(l.schema) fd
         where fd->'unique' = 'true'::jsonb and coalesce(public.umg2_jstr(ex.attrs->(fd->>'key')), 'undefined') is distinct from coalesce(public.umg2_jstr(av->'attrs'->(fd->>'key')), 'undefined')) then
      i := jsonb_array_length(public.umg2_referencing(v_org, l.id, v_id, ex.attrs)) - jsonb_array_length(public.umg2_referencing(v_org, l.id, v_id, av->'attrs'));
      if i > 0 then perform public.umg2_fail('REFERENCED', 'ID unik data ini dipakai oleh ' || i || ' data anak. Ubah dulu data anaknya atau biarkan ID tetap.'); end if;
    end if;
    if length((av->'attrs')::text) > 100000 then perform public.umg2_fail('PAYLOAD_TOO_LARGE', 'Atribut terlalu besar.'); end if;
    v_status := coalesce(public.umg2_jstr(d->'status'), 'draft');
    if not (v_status = any(case when public.umg2_role_allows(v_role, 'feature.review')
                                then array['draft','submitted','approved','revision','rejected'] else array['draft','submitted'] end)) then
      perform public.umg2_fail('FORBIDDEN', 'Status "' || v_status || '" tidak diizinkan untuk role Anda.');
    end if;
    if ex.id is null then
      v_lim := coalesce((public.umg2_license_status(v_org)->>'max_features')::int, 0);
      select count(*) into v_count from umg2_features where org_id = v_org and not deleted;
      if v_count >= v_lim then perform public.umg2_fail('LICENSE_LIMIT', 'Batas jumlah fitur lisensi tercapai (' || v_lim || ').'); end if;
    end if;
    -- foto
    old_photos := coalesce(ex.photos, '[]');
    v_prefix := 'storage:' || v_org::text || '/umg/photos/' || v_id || '/';
    for ph in select * from jsonb_array_elements(case when jsonb_typeof(d->'photos') = 'array' then d->'photos' else '[]' end) limit 7 loop
      continue when jsonb_typeof(ph) <> 'string';
      phs := ph #>> '{}';
      if phs like 'data:%' then perform public.umg2_fail('BAD_FILE', 'Foto belum terunggah ke penyimpanan. Coba sinkron lagi.'); end if;
      if old_photos @> jsonb_build_array(phs) then v_photos := v_photos || jsonb_build_array(phs);
      elsif left(phs, length(v_prefix)) = v_prefix and phs !~ '\.\.'
            and exists (select 1 from storage.objects o where o.bucket_id = 'files' and o.name = substr(phs, 9)) then
        v_photos := v_photos || jsonb_build_array(phs);
      end if;
    end loop;
    if jsonb_array_length(v_photos) > 6 then perform public.umg2_fail('VALIDATION', 'Maksimal 6 foto per fitur.'); end if;
    select coalesce(jsonb_agg(o), '[]') into removed from jsonb_array_elements(old_photos) o where not v_photos @> jsonb_build_array(o);
    v_gps := case when jsonb_typeof(d->'gps') = 'object' then jsonb_build_object(
      'accuracy', case when jsonb_typeof(d->'gps'->'accuracy') = 'number' then d->'gps'->'accuracy' end,
      'altitude', case when jsonb_typeof(d->'gps'->'altitude') = 'number' then d->'gps'->'altitude' end,
      'source', left(trim(coalesce(public.umg2_jstr(d->'gps'->'source'), '')), 20),
      'timestamp', left(trim(coalesce(public.umg2_jstr(d->'gps'->'timestamp'), '')), 40),
      'samples', case when jsonb_typeof(d->'gps'->'samples') = 'number' then d->'gps'->'samples' else '0'::jsonb end) end;
    v_geom := case when l.geom_type = 'None' then null else public.umg2_round_geom(d->'geometry') end;
    if exists (select 1 from jsonb_array_elements(l.schema) fd where fd->>'calc' is not null) then
      av := jsonb_set(av, '{attrs}', public.umg2_apply_calc(l.schema, av->'attrs', v_geom, v_org, v_id));
    end if;
    if ex.id is not null then
      update umg2_features set geom_type = l.geom_type,
        geom = case when v_geom is null then null else ST_SetSRID(ST_GeomFromGeoJSON(v_geom::text), 4326) end,
        bbox = gv->'bbox', attrs = av->'attrs', photos = v_photos, gps = v_gps, metrics = coalesce(gv->'metrics', '{}'),
        status = v_status, updated_by = auth.uid(), updated_at = v_now, deleted = false, version = version + 1
      where id = v_id returning * into r;
    else
      insert into umg2_features(id, org_id, project_id, layer_id, geom_type, geom, bbox, attrs, photos, gps, metrics, status, version,
                                created_by, updated_by, created_at, updated_at, review_note)
      values (v_id, v_org, l.project_id, l.id, l.geom_type,
              case when v_geom is null then null else ST_SetSRID(ST_GeomFromGeoJSON(v_geom::text), 4326) end,
              gv->'bbox', av->'attrs', v_photos, v_gps, coalesce(gv->'metrics', '{}'), v_status, 1,
              auth.uid(), auth.uid(), v_now, v_now, '')
      returning * into r;
    end if;
  else
    perform public.umg2_fail('VALIDATION', 'Tipe operasi tidak dikenal.');
  end if;

  insert into umg2_sync_ops(op_id, org_id, user_id, entity_id, result, created_at)
  values (v_op, v_org, auth.uid(), v_id, jsonb_build_object('id', v_id, 'version', r.version), v_now);
  return jsonb_build_object('op_id', v_op, 'status', 'applied', 'feature', public.umg2_pub_feature(r), 'removed_photos', removed);
end $$;
