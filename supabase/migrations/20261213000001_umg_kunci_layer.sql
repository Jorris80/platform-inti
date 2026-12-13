-- =====================================================================
-- UMG — Kunci layer untuk SEMUA anggota (Des 2026)
-- Admin/supervisor mengunci layer → tidak ada yang bisa menambah, mengubah
-- geometri/atribut, atau menghapus data di layer itu (dari HP mana pun),
-- sampai kuncinya dibuka. Review (setujui/tolak) tetap boleh.
-- Aman dijalankan berulang.
-- =====================================================================

alter table public.umg2_layers add column if not exists locked    boolean not null default false;
alter table public.umg2_layers add column if not exists locked_by uuid;
alter table public.umg2_layers add column if not exists locked_at timestamptz;

-- Layer yang dikirim ke aplikasi ikut membawa status kunci
create or replace function public.umg2_pub_layer(l public.umg2_layers)
returns jsonb language sql stable as $$
  select jsonb_build_object('id', l.id, 'project_id', l.project_id, 'name', l.name, 'geom_type', l.geom_type,
    'srid', l.srid, 'schema', l.schema, 'style', l.style, 'version', l.version, 'updated_at', l.updated_at,
    'locked', l.locked, 'locked_by', l.locked_by, 'locked_at', l.locked_at);
$$;

-- Kunci / buka kunci (izin 'layer.write' = admin & supervisor)
create or replace function public.umg2_layer_lock(p_org uuid, p_id text, p_locked boolean)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare v_org uuid := public.umg2_write_org(p_org); l umg2_layers;
begin
  perform public.umg2_require_write(v_org, array['layer.write']);
  select * into l from umg2_layers where id = p_id and org_id = v_org and not deleted;
  if not found then perform public.umg2_fail('NOT_FOUND', 'Layer tidak ditemukan.'); end if;
  if l.locked is distinct from coalesce(p_locked, false) then
    update umg2_layers set locked = coalesce(p_locked, false),
           locked_by = case when coalesce(p_locked, false) then auth.uid() end,
           locked_at = case when coalesce(p_locked, false) then clock_timestamp() end,
           version = version + 1, updated_at = clock_timestamp()
     where id = l.id returning * into l;
    perform public.umg2_event(v_org, case when l.locked then 'layer.lock' else 'layer.unlock' end, 'layer', l.id, jsonb_build_object('name', l.name));
  end if;
  return public.umg2_pub_layer(l);
end $$;
revoke all on function public.umg2_layer_lock(uuid, text, boolean) from public, anon;
grant execute on function public.umg2_layer_lock(uuid, text, boolean) to authenticated;

-- Penjaga di database: berlaku untuk semua jalur tulis (sinkron, impor, editor)
create or replace function public.umg2_features_lock_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_lock boolean; v_name text;
begin
  select locked, name into v_lock, v_name from umg2_layers where id = new.layer_id;
  if coalesce(v_lock, false) and (tg_op = 'INSERT'
      or new.geom::text is distinct from old.geom::text or new.attrs is distinct from old.attrs
      or new.deleted is distinct from old.deleted or new.layer_id is distinct from old.layer_id) then
    perform public.umg2_fail('LAYER_LOCKED', 'Layer "' || v_name || '" dikunci admin untuk semua anggota. Minta admin membuka kuncinya, lalu tekan Coba lagi di menu Sinkronisasi.');
  end if;
  return new;
end $$;
drop trigger if exists umg2_features_lock_guard on public.umg2_features;
create trigger umg2_features_lock_guard before insert or update on public.umg2_features
  for each row execute function public.umg2_features_lock_guard();
