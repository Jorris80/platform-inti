-- =====================================================================
-- UMG — Data terkait (relasi) hanya ke data induk MILIK SENDIRI untuk
-- surveyor (Des 2026)
-- Surveyor (izin feature.write.own) tidak boleh menambah / memindahkan
-- data terkait (mis. "Detil Bor") ke data induk milik surveyor lain.
-- Admin & supervisor (feature.write.any) tetap bebas.
-- Berlaku untuk semua jalur tulis (sinkron, impor, editor).
-- Aman dijalankan berulang.
-- =====================================================================

create or replace function public.umg2_features_rel_owner_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_role text; v_schema jsonb; fd jsonb; v text; v_old text; ok boolean;
begin
  if auth.uid() is null or new.deleted then return new; end if;          -- SQL Editor / sistem, atau penghapusan
  v_role := public.umg2_role(new.org_id);
  if v_role is null or public.umg2_role_allows(v_role, 'feature.write.any') then return new; end if;
  select schema into v_schema from umg2_layers where id = new.layer_id;
  for fd in select * from jsonb_array_elements(coalesce(v_schema, '[]'::jsonb)) loop
    continue when fd->>'type' <> 'relation';
    v := nullif(trim(coalesce(public.umg2_jstr(new.attrs->(fd->>'key')), '')), '');
    continue when v is null;
    if tg_op = 'UPDATE' then
      v_old := nullif(trim(coalesce(public.umg2_jstr(old.attrs->(fd->>'key')), '')), '');
      continue when v_old is not distinct from v and not old.deleted;      -- induk tidak berubah
    end if;
    select exists (select 1 from umg2_features x
                    where x.org_id = new.org_id and x.layer_id = fd->>'target' and not x.deleted and x.created_by = auth.uid()
                      and case when coalesce(fd->>'target_key', '') <> '' then public.umg2_jstr(x.attrs->(fd->>'target_key')) = v else x.id = v end)
      into ok;
    if not ok then
      perform public.umg2_fail('FORBIDDEN', 'Data induk "' || v || '" (' || coalesce(fd->>'label', '') || ') milik surveyor lain. '
        || 'Surveyor hanya dapat menambah data terkait pada data induk miliknya sendiri; minta supervisor/admin bila perlu.');
    end if;
  end loop;
  return new;
end $$;

drop trigger if exists umg2_features_rel_owner_guard on public.umg2_features;
create trigger umg2_features_rel_owner_guard before insert or update on public.umg2_features
  for each row execute function public.umg2_features_rel_owner_guard();

-- ---------------------------------------------------------------------
-- "Surveyor saling bantu" per layer data terkait (diatur admin/supervisor)
-- Bila aktif pada layer ANAK (mis. "Detil Bor"), surveyor boleh menambah
-- data di layer itu untuk data induk milik rekan surveyor.
-- ---------------------------------------------------------------------
alter table public.umg2_layers add column if not exists rel_help boolean not null default false;

create or replace function public.umg2_pub_layer(l public.umg2_layers)
returns jsonb language sql stable as $$
  select jsonb_build_object('id', l.id, 'project_id', l.project_id, 'name', l.name, 'geom_type', l.geom_type,
    'srid', l.srid, 'schema', l.schema, 'style', l.style, 'version', l.version, 'updated_at', l.updated_at,
    'locked', l.locked, 'locked_by', l.locked_by, 'locked_at', l.locked_at, 'rel_help', l.rel_help);
$$;

create or replace function public.umg2_layer_relhelp(p_org uuid, p_id text, p_on boolean)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare v_org uuid := public.umg2_write_org(p_org); l umg2_layers;
begin
  perform public.umg2_require_write(v_org, array['layer.write']);
  update umg2_layers set rel_help = coalesce(p_on, false), version = version + 1, updated_at = clock_timestamp()
   where id = p_id and org_id = v_org and not deleted and rel_help is distinct from coalesce(p_on, false) returning * into l;
  if l.id is null then select * into l from umg2_layers where id = p_id and org_id = v_org and not deleted; end if;
  if l.id is null then perform public.umg2_fail('NOT_FOUND', 'Layer tidak ditemukan.'); end if;
  perform public.umg2_event(v_org, case when l.rel_help then 'layer.relhelp.on' else 'layer.relhelp.off' end, 'layer', l.id, jsonb_build_object('name', l.name));
  return public.umg2_pub_layer(l);
end $$;
revoke all on function public.umg2_layer_relhelp(uuid, text, boolean) from public, anon;
grant execute on function public.umg2_layer_relhelp(uuid, text, boolean) to authenticated;

-- Penjaga relasi: hormati "saling bantu" pada layer anak
create or replace function public.umg2_features_rel_owner_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_role text; v_schema jsonb; v_help boolean; fd jsonb; v text; v_old text; ok boolean;
begin
  if auth.uid() is null or new.deleted then return new; end if;
  v_role := public.umg2_role(new.org_id);
  if v_role is null or public.umg2_role_allows(v_role, 'feature.write.any') then return new; end if;
  select schema, rel_help into v_schema, v_help from umg2_layers where id = new.layer_id;
  if coalesce(v_help, false) then return new; end if;                     -- layer ini mengizinkan saling bantu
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
