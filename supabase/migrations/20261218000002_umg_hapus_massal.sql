-- =====================================================================
-- UMG — Hapus fitur MASSAL per layer (Des 2026)
-- Admin/supervisor (izin layer.write) dapat mengosongkan satu layer
-- sekaligus, atau menghapus daftar fitur tertentu, dalam satu perintah.
-- Hapus = "soft delete" seperti hapus biasa (tercatat di audit, HP lain
-- ikut terhapus saat sinkron). Layer yang dikunci tim tetap ditolak.
-- Aman dijalankan berulang.
-- =====================================================================

drop function if exists public.umg2_features_bulk_delete(uuid, text, text[]);
create or replace function public.umg2_features_bulk_delete(p_org uuid, p_layer text, p_ids jsonb default null)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare v_org uuid := public.umg2_write_org(p_org); l umg2_layers; v_now timestamptz := clock_timestamp();
  v_ids text[] := case when p_ids is null or jsonb_typeof(p_ids) <> 'array' then null else array(select jsonb_array_elements_text(p_ids)) end;
  n int := 0; v_ref text; f record; refs jsonb;
begin
  perform public.umg2_require_write(v_org, array['layer.write']);
  select * into l from umg2_layers where id = p_layer and org_id = v_org and not deleted;
  if not found then perform public.umg2_fail('NOT_FOUND', 'Layer tidak ditemukan.'); end if;
  if v_ids is not null and coalesce(array_length(v_ids, 1), 0) > 20000 then
    perform public.umg2_fail('PAYLOAD_TOO_LARGE', 'Maksimal 20.000 fitur per perintah.'); end if;

  -- Bila ada layer lain yang merelasikan layer ini, cek per fitur (data yang masih dirujuk tidak boleh dihapus)
  select x.name into v_ref from umg2_layers x where x.org_id = v_org and not x.deleted and x.id <> l.id
    and exists (select 1 from jsonb_array_elements(x.schema) s where s->>'type' = 'relation' and s->>'target' = l.id) limit 1;
  if v_ref is not null then
    for f in select id, layer_id, attrs from umg2_features
              where layer_id = l.id and not deleted and (v_ids is null or id = any(v_ids)) loop
      refs := public.umg2_referencing(v_org, f.layer_id, f.id, f.attrs);
      if jsonb_array_length(refs) > 0 then
        perform public.umg2_fail('REFERENCED', 'Sebagian data masih direlasikan oleh layer "' || (refs->0->>'layer') || '". Hapus atau ubah data terkait terlebih dahulu.');
      end if;
    end loop;
  end if;

  update umg2_features set deleted = true, version = version + 1, updated_by = auth.uid(), updated_at = v_now
   where layer_id = l.id and org_id = v_org and not deleted and (v_ids is null or id = any(v_ids));
  get diagnostics n = row_count;

  perform public.umg2_event(v_org, 'feature.bulk_delete', 'layer', l.id,
    jsonb_build_object('name', l.name, 'count', n, 'all', v_ids is null));
  return jsonb_build_object('deleted', n, 'layer_id', l.id, 'server_time', v_now);
end $$;
revoke all on function public.umg2_features_bulk_delete(uuid, text, jsonb) from public, anon;
grant execute on function public.umg2_features_bulk_delete(uuid, text, jsonb) to authenticated;
