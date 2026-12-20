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
