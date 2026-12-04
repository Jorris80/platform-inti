-- =====================================================================
-- RETAIL POS — TAHAP 2a: tampilan Retail POS membaca data dari Supabase
-- Jalankan SETELAH 1_rpos_modul.sql & 2_rpos_impor.sql (Tahap 1).
-- Isi:
--   rpos_whoami(org)        siapa saya: organisasi, peran POS, outlet, izin, lisensi, daftar peran
--   rpos_users_list(org)    daftar pengguna (anggota Platform Inti + pengguna lama yang belum ditautkan)
--   rpos_secret_flags(org)  kunci rahasia mana yang sudah terisi (isinya TIDAK pernah dikirim)
--   rpos_capacity(org)      jumlah baris per data + ukuran database
--   Kolom meta log audit disimpan sebagai teks persis seperti di Sheets,
--   supaya "Verifikasi Rantai Audit" menghitung hash yang sama.
--   Kolom src_row (nomor baris asli di Sheets) agar urutan data sama persis
--   dengan versi GAS — terisi saat pemindahan dijalankan dengan 09_PindahSupabase.gs versi 2a.
-- Data tabel dibaca langsung lewat REST Supabase dan tetap dijaga RLS Tahap 1.
-- Aman dijalankan ulang (jalankan lagi bila berkas 1/2 dijalankan ulang).
-- =====================================================================

do $$ begin
  if to_regclass('public.rpos_sales') is null or to_regprocedure('public.rpos_ctx()') is null
     or to_regclass('public.rpos_legacy_users') is null then
    raise exception 'Tahap 1 Retail POS belum terpasang. Jalankan dulu 1_rpos_modul.sql dan 2_rpos_impor.sql.';
  end if;
end $$;

-- alamat aplikasi di Beranda Platform Inti (tombol Buka muncul setelah status 'aktif')
update public.apps set url = 'rpos/' where code = 'rpos' and coalesce(url, '') = '';

-- ---------------------------------------------------------------------
-- LOG AUDIT: meta disimpan sebagai teks asli (jsonb mengubah urutan kunci
-- sehingga hash rantai audit tidak bisa dicocokkan ulang).
-- ---------------------------------------------------------------------
do $$ begin
  if (select data_type from information_schema.columns
       where table_schema = 'public' and table_name = 'rpos_audit_log' and column_name = 'meta') = 'jsonb' then
    alter table public.rpos_audit_log alter column meta type text
      using case when meta is null then null when jsonb_typeof(meta) = 'string' then meta #>> '{}' else meta::text end;
  end if;
end $$;
update public.rpos_fields set typ = 'text' where ent = 'AuditLog' and src = 'meta' and typ <> 'text';

-- ---------------------------------------------------------------------
-- URUTAN BARIS: nomor baris asli di Google Sheets (src_row). Banyak laporan & daftar
-- versi GAS mengikuti urutan baris lembar; tanpa kolom ini urutan ditebak dari waktu.
-- Arsip memakai nomor negatif (selalu sebelum data utama).
-- ---------------------------------------------------------------------
do $$ declare e record; begin
  for e in select ent, tbl from public.rpos_entities loop
    execute format('alter table public.%I add column if not exists src_row bigint', e.tbl);
    insert into public.rpos_fields (ent, src, col, typ) values (e.ent, '_row', 'src_row', 'num') on conflict (ent, src) do nothing;
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- SIAPA SAYA
-- ---------------------------------------------------------------------
create or replace function public.rpos_whoami(p_org uuid default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid(); v_org uuid; c jsonb; p record; v_legacy text; v_lname text; v_pin boolean;
begin
  if v_uid is null then
    raise exception 'Sesi berakhir. Silakan login kembali.' using hint = 'UNAUTHENTICATED';
  end if;
  -- organisasi: yang diminta (bila anggota) → yang punya lisensi Retail POS → yang pertama
  select m.org_id into v_org from memberships m
   where m.user_id = v_uid
   order by (m.org_id = p_org) desc nulls last, public.has_license(m.org_id, 'rpos') desc, m.created_at
   limit 1;
  if v_org is null then
    raise exception 'Akun ini belum menjadi anggota organisasi mana pun. Minta pemilik toko menambahkan email Anda di menu Anggota Platform Inti.' using hint = 'NO_ORG';
  end if;
  c := public.rpos_ctx() -> (v_org::text);
  select pr.email, pr.full_name, au.last_sign_in_at into p
    from profiles pr left join auth.users au on au.id = pr.id where pr.id = v_uid;
  select s.legacy_user_id into v_legacy from rpos_members s where s.org_id = v_org and s.user_id = v_uid;
  if v_legacy is not null then
    select l.full_name into v_lname from rpos_legacy_users l where l.org_id = v_org and l.id = v_legacy;
  end if;
  v_pin := exists (select 1 from rpos_pins x where x.org_id = v_org and (x.user_id = v_uid or (v_legacy is not null and x.legacy_id = v_legacy)));
  return jsonb_build_object(
    'org', (select jsonb_build_object('id', o.id, 'name', o.name) from organizations o where o.id = v_org),
    'orgs', (select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'name', o.name) order by o.name), '[]'::jsonb)
               from organizations o join memberships m on m.org_id = o.id where m.user_id = v_uid),
    'user', jsonb_build_object('uid', v_uid, 'id', coalesce(v_legacy, v_uid::text), 'email', p.email,
                               'name', coalesce(nullif(v_lname, ''), nullif(p.full_name, ''), split_part(p.email, '@', 1)),
                               'legacy_id', v_legacy, 'has_pin', v_pin, 'last_login', p.last_sign_in_at),
    'role', c ->> 'r', 'all_outlets', coalesce((c ->> 'a')::boolean, false), 'outlets', coalesce(c -> 'o', '[]'::jsonb),
    'perms', coalesce(c -> 'p', '[]'::jsonb), 'licensed', coalesce((c ->> 'l')::boolean, false),
    'license', public.rpos_license(v_org),
    'roles', (select coalesce(jsonb_agg(jsonb_build_object('role', r.role, 'label', r.label, 'all_outlets', r.all_outlets, 'approver', r.approver,
                     'perms', (select coalesce(jsonb_agg(rp.perm order by rp.perm), '[]'::jsonb) from rpos_role_perms rp where rp.role = r.role))
                     order by r.sort), '[]'::jsonb) from rpos_roles r),
    'server_time', now());
end $$;
revoke execute on function public.rpos_whoami(uuid) from public, anon;
grant execute on function public.rpos_whoami(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- DAFTAR PENGGUNA (bentuk sama dengan lembar Users versi GAS, tanpa sandi/PIN)
-- ---------------------------------------------------------------------
create or replace function public.rpos_users_list(p_org uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.rpos_chk(public.rpos_ctx(), p_org, null, array['user.manage']) then
    raise exception 'Anda tidak punya izin melihat daftar pengguna.' using hint = 'FORBIDDEN';
  end if;
  return (
    select coalesce(jsonb_agg(u order by u ->> 'fullName'), '[]'::jsonb) from (
      select jsonb_build_object(
        'id', coalesce(s.legacy_user_id, m.user_id::text), 'uid', m.user_id, 'username', pr.email, 'email', pr.email,
        'fullName', coalesce(nullif(l.full_name, ''), nullif(pr.full_name, ''), split_part(pr.email, '@', 1)),
        'role', coalesce(s.role, public.rpos_default_role(m.role)),
        'outletIds', case when r.all_outlets or s.outlet_ids is null then '*' else array_to_string(s.outlet_ids, ',') end,
        'active', true, 'lastLogin', coalesce(to_char(au.last_sign_in_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'), ''),
        'createdAt', to_char(m.created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
        'hasPin', exists (select 1 from rpos_pins x where x.org_id = p_org and (x.user_id = m.user_id or x.legacy_id = s.legacy_user_id)),
        'platformRole', m.role::text, 'linked', true) u
      from memberships m
      join profiles pr on pr.id = m.user_id
      left join auth.users au on au.id = m.user_id
      left join rpos_members s on s.org_id = m.org_id and s.user_id = m.user_id
      left join rpos_legacy_users l on l.org_id = m.org_id and l.id = s.legacy_user_id
      join rpos_roles r on r.role = coalesce(s.role, public.rpos_default_role(m.role))
      where m.org_id = p_org
      union all
      select jsonb_build_object(
        'id', l.id, 'uid', null, 'username', coalesce(l.username, ''), 'email', '',
        'fullName', coalesce(nullif(l.full_name, ''), l.username, '') || ' (akun lama, belum ditautkan)',
        'role', coalesce(l.role, 'VIEWER'), 'outletIds', coalesce(nullif(l.outlet_ids, ''), '*'),
        'active', false, 'lastLogin', coalesce(l.last_login, ''), 'createdAt', coalesce(l.created_at, ''),
        'hasPin', exists (select 1 from rpos_pins x where x.org_id = p_org and x.legacy_id = l.id),
        'platformRole', '', 'linked', false) u
      from rpos_legacy_users l
      where l.org_id = p_org and l.linked_user is null
    ) x);
end $$;
revoke execute on function public.rpos_users_list(uuid) from public, anon;
grant execute on function public.rpos_users_list(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- KUNCI RAHASIA: hanya tanda "sudah diisi", isinya tidak pernah keluar
-- ---------------------------------------------------------------------
create or replace function public.rpos_secret_flags(p_org uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.rpos_chk(public.rpos_ctx(), p_org, null, array['settings.manage']) then
    return '{}'::jsonb;
  end if;
  return (select coalesce(jsonb_object_agg(key, true), '{}'::jsonb) from rpos_secrets
           where org_id = p_org and coalesce(value, '') <> '');
end $$;
revoke execute on function public.rpos_secret_flags(uuid) from public, anon;
grant execute on function public.rpos_secret_flags(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- KAPASITAS: baris per data + ukuran database (pemilik/admin)
-- ---------------------------------------------------------------------
create or replace function public.rpos_capacity(p_org uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare e record; n bigint; t jsonb := '[]'::jsonb; total bigint := 0;
begin
  if not public.rpos_chk(public.rpos_ctx(), p_org, null, array['settings.manage']) then
    raise exception 'Khusus pemilik/admin.' using hint = 'FORBIDDEN';
  end if;
  for e in select * from rpos_entities order by ord loop
    execute format('select count(*) from public.%I where org_id = $1', e.tbl) into n using p_org;
    total := total + n;
    if n > 0 then t := t || jsonb_build_array(jsonb_build_object('name', e.label, 'rows', n)); end if;
  end loop;
  return jsonb_build_object('rows', total, 'tables', t, 'db_bytes', pg_database_size(current_database()));
end $$;
revoke execute on function public.rpos_capacity(uuid) from public, anon;
grant execute on function public.rpos_capacity(uuid) to authenticated;

-- indeks bantu untuk pemuatan bertahap (baris baru/diperbarui sejak muatan terakhir)
do $$ declare e record; begin
  for e in select tbl from public.rpos_entities loop
    execute format('create index if not exists %I on public.%I (org_id, imported_at)', e.tbl || '_imp_idx', e.tbl);
  end loop;
end $$;

notify pgrst, 'reload schema';
