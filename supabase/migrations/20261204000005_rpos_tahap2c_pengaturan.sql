-- RETAIL POS — TAHAP 2c: pengguna, peran, outlet, PIN supervisor & pengaturan

-- ===================== BAGIAN B · TAHAP 2c =====================

-- ---------------------------------------------------------------------
-- 2c-1. Anggota Retail POS bisa dinonaktifkan; akses mengikuti "Akses per aplikasi" Platform Inti
-- ---------------------------------------------------------------------
alter table public.rpos_members add column if not exists active boolean not null default true;
alter table public.rpos_members add column if not exists full_name text;   -- nama tampilan di Retail POS (struk, laporan)

-- Boleh memakai aplikasi Retail POS? Mengikuti fitur "akses per aplikasi" Platform Inti bila sudah
-- dipasang (app_members / can_use_app_for); bila belum ada, semua anggota boleh (perilaku lama).
create or replace function public.rpos_app_ok(p_org uuid, p_uid uuid)
returns boolean language plpgsql stable security definer set search_path = public as $$
begin
  if to_regprocedure('public.can_use_app_for(uuid,uuid,text)') is null then return true; end if;
  return public.can_use_app_for(p_org, p_uid, 'rpos');
end $$;
revoke execute on function public.rpos_app_ok(uuid, uuid) from public, anon;
grant execute on function public.rpos_app_ok(uuid, uuid) to authenticated;

create or replace function public.rpos_ctx()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_object_agg(x.org_id::text, jsonb_build_object(
           'r', x.role,
           'a', r.all_outlets or x.outlets is null,
           'o', coalesce(to_jsonb(x.outlets), '[]'::jsonb),
           'l', coalesce(public.has_license(x.org_id, 'rpos'), false),
           'p', (select coalesce(jsonb_agg(rp.perm), '[]'::jsonb) from rpos_role_perms rp where rp.role = x.role))), '{}'::jsonb)
  from (select m.org_id, coalesce(s.role, public.rpos_default_role(m.role)) as role, s.outlet_ids as outlets
          from memberships m left join rpos_members s on s.org_id = m.org_id and s.user_id = m.user_id
         where m.user_id = auth.uid() and coalesce(s.active, true) and public.rpos_app_ok(m.org_id, m.user_id)) x
  join rpos_roles r on r.role = x.role;
$$;

-- Orang yang diberi peran Retail POS otomatis boleh memakai aplikasi Retail POS
-- (bila fitur akses per aplikasi terpasang); dinonaktifkan → aksesnya dicabut.
create or replace function public.rpos_members_app_trg() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if to_regclass('public.app_members') is not null then
    if new.active then
      execute 'insert into public.app_members (org_id, user_id, app_code) values ($1, $2, ''rpos'') on conflict do nothing' using new.org_id, new.user_id;
    else
      execute 'delete from public.app_members where org_id = $1 and user_id = $2 and app_code = ''rpos''' using new.org_id, new.user_id;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists rpos_members_app on public.rpos_members;
create trigger rpos_members_app after insert or update of active on public.rpos_members
  for each row execute function public.rpos_members_app_trg();

-- anggota Retail POS yang sudah ada (ditautkan di Tahap 1) → beri akses aplikasi sekali
do $$ begin
  if to_regclass('public.app_members') is not null then
    execute 'insert into public.app_members (org_id, user_id, app_code)
             select org_id, user_id, ''rpos'' from public.rpos_members where active on conflict do nothing';
  end if;
end $$;

-- ---------------------------------------------------------------------
-- 2c-2. Siapa saya (pesan jelas bila belum diberi akses Retail POS)
-- ---------------------------------------------------------------------
create or replace function public.rpos_whoami(p_org uuid default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid(); v_org uuid; v_ctx jsonb; c jsonb; p record; v_legacy text; v_lname text; v_pin boolean; v_oname text;
begin
  if v_uid is null then
    raise exception 'Sesi berakhir. Silakan login kembali.' using hint = 'UNAUTHENTICATED';
  end if;
  v_ctx := public.rpos_ctx();
  select m.org_id into v_org from memberships m
   where m.user_id = v_uid
   order by (m.org_id = p_org) desc nulls last, (v_ctx ? m.org_id::text) desc, public.has_license(m.org_id, 'rpos') desc, m.created_at
   limit 1;
  if v_org is null then
    raise exception 'Akun ini belum menjadi anggota organisasi mana pun. Minta pemilik toko menambahkan email Anda.' using hint = 'NO_ORG';
  end if;
  c := v_ctx -> (v_org::text);
  if c is null then
    select name into v_oname from organizations where id = v_org;
    raise exception 'Akun ini belum diberi akses Retail POS di organisasi %, atau sudah dinonaktifkan. Minta admin menambahkan Anda di menu Pengguna Retail POS (atau mencentang Retail POS di menu Anggota Platform Inti).', v_oname using hint = 'NO_ORG';
  end if;
  select pr.email, pr.full_name, au.last_sign_in_at into p
    from profiles pr left join auth.users au on au.id = pr.id where pr.id = v_uid;
  select s.legacy_user_id, s.full_name into v_legacy, v_lname from rpos_members s where s.org_id = v_org and s.user_id = v_uid;
  if v_legacy is not null and coalesce(v_lname, '') = '' then
    select l.full_name into v_lname from rpos_legacy_users l where l.org_id = v_org and l.id = v_legacy;
  end if;
  v_pin := exists (select 1 from rpos_pins x where x.org_id = v_org and (x.user_id = v_uid or x.legacy_id = coalesce(v_legacy, v_uid::text)));
  return jsonb_build_object(
    'org', (select jsonb_build_object('id', o.id, 'name', o.name) from organizations o where o.id = v_org),
    'orgs', (select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'name', o.name) order by o.name), '[]'::jsonb)
               from organizations o join memberships m on m.org_id = o.id where m.user_id = v_uid and v_ctx ? o.id::text),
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
-- 2c-3. Daftar pengguna (anggota + akun lama belum ditautkan), termasuk yang nonaktif
-- ---------------------------------------------------------------------
create or replace function public.rpos_users_list(p_org uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.rpos_chk(public.rpos_ctx(), p_org, null, array['user.manage']) then
    raise exception 'Anda tidak punya izin melihat daftar pengguna.' using hint = 'FORBIDDEN';
  end if;
  return (
    select coalesce(jsonb_agg(u order by (u ->> 'active')::boolean desc, u ->> 'fullName'), '[]'::jsonb) from (
      select jsonb_build_object(
        'id', coalesce(s.legacy_user_id, m.user_id::text), 'uid', m.user_id, 'username', pr.email, 'email', pr.email,
        'fullName', coalesce(nullif(s.full_name, ''), nullif(l.full_name, ''), nullif(pr.full_name, ''), split_part(pr.email, '@', 1)),
        'role', coalesce(s.role, public.rpos_default_role(m.role)),
        'outletIds', case when r.all_outlets or s.outlet_ids is null then '*' else array_to_string(s.outlet_ids, ',') end,
        'active', coalesce(s.active, true) and public.rpos_app_ok(m.org_id, m.user_id),
        'lastLogin', coalesce(to_char(au.last_sign_in_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'), ''),
        'createdAt', to_char(m.created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
        'hasPin', exists (select 1 from rpos_pins x where x.org_id = p_org and (x.user_id = m.user_id or x.legacy_id = coalesce(s.legacy_user_id, m.user_id::text))),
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
-- 2c-4. Simpan pengguna (menu Pengaturan › Pengguna)
--   p: {id?, username (= email Platform Inti), fullName, role, outletIds ('*' | [..] | 'a,b'), active, pin?, clearPin?}
--   - orangnya harus SUDAH punya akun Platform Inti (mendaftar sendiri; kata sandinya miliknya sendiri)
--   - bila belum anggota organisasi: ditambahkan sebagai anggota "viewer" (hanya Retail POS, tidak membuka aplikasi lain)
--   - id = akun lama (USR-…) yang belum ditautkan → sekalian ditautkan (riwayat & PIN lama ikut)
-- ---------------------------------------------------------------------
create or replace function public.rpos_user_save(p_org uuid, p jsonb)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare
  v_uid uuid := auth.uid(); c jsonb; v_actor_role text; v_email text; v_target uuid; v_role text; v_cur record; v_is_member boolean;
  v_legacy text; v_lrow record; v_outlets text[]; v_all boolean; v_active boolean; v_lic jsonb; v_cnt int; v_counted boolean;
  v_pin text; v_salt text; v_pkey text; v_name text; v_actor text; v_new boolean; v_bad text; v_linking boolean := false;
begin
  if v_uid is null then raise exception 'Sesi berakhir. Silakan login kembali.' using hint = 'UNAUTHENTICATED'; end if;
  c := public.rpos_ctx() -> (p_org::text);
  if c is null or not ((c -> 'p') ? 'user.manage') then raise exception 'Akses ditolak: Anda tidak punya izin mengelola pengguna.' using hint = 'FORBIDDEN'; end if;
  if not coalesce((c ->> 'l')::boolean, false) then
    raise exception 'Lisensi Retail POS organisasi ini tidak aktif / sudah berakhir. Data tetap bisa dilihat, tetapi tidak bisa diubah.' using hint = 'READ_ONLY';
  end if;
  v_actor_role := c ->> 'r';

  v_email := lower(trim(coalesce(p ->> 'username', p ->> 'email', '')));
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Isi EMAIL akun Platform Inti orang tersebut (bukan username).' using hint = 'VALIDATION';
  end if;
  v_role := p ->> 'role';
  if not exists (select 1 from rpos_roles where role = v_role) then raise exception 'Peran tidak valid.' using hint = 'VALIDATION'; end if;
  if v_role = 'SUPER_ADMIN' and v_actor_role <> 'SUPER_ADMIN' then raise exception 'Hanya Pemilik yang dapat membuat akun Pemilik.' using hint = 'FORBIDDEN'; end if;

  select id, coalesce(nullif(trim(coalesce(p ->> 'fullName', '')), ''), nullif(full_name, ''), split_part(email, '@', 1)) into v_target, v_name from profiles where lower(email) = v_email;
  if v_target is null then
    raise exception 'Email % belum terdaftar di Platform Inti. Minta orang tersebut mendaftar sendiri dulu (halaman Daftar Platform Inti), lalu simpan lagi.', v_email using hint = 'VALIDATION';
  end if;

  -- akun lama (dari Google Sheets) yang ditautkan lewat formulir ini
  if coalesce(p ->> 'id', '') <> '' then
    select * into v_lrow from rpos_legacy_users where org_id = p_org and id = p ->> 'id';
    if found then
      if v_lrow.linked_user is not null and v_lrow.linked_user <> v_target then
        raise exception 'Akun lama ini sudah ditautkan ke email lain.' using hint = 'VALIDATION';
      end if;
      v_legacy := v_lrow.id; v_linking := v_lrow.linked_user is null;
    end if;
  end if;

  v_is_member := exists (select 1 from memberships where org_id = p_org and user_id = v_target);
  select s.*, m.role as prole into v_cur from memberships m left join rpos_members s on s.org_id = m.org_id and s.user_id = m.user_id
   where m.org_id = p_org and m.user_id = v_target;
  if v_is_member and coalesce(v_cur.role, public.rpos_default_role(v_cur.prole)) = 'SUPER_ADMIN' and v_actor_role <> 'SUPER_ADMIN' then
    raise exception 'Akun Pemilik hanya dapat diubah oleh Pemilik.' using hint = 'FORBIDDEN';
  end if;
  if v_legacy is null and v_is_member then v_legacy := v_cur.legacy_user_id; end if;
  if v_legacy is not null and exists (select 1 from rpos_members where org_id = p_org and legacy_user_id = v_legacy and user_id <> v_target) then
    raise exception 'Akun lama ini sudah dipakai anggota lain.' using hint = 'VALIDATION';
  end if;

  v_active := coalesce((p ->> 'active')::boolean, true);
  if v_target = v_uid and not v_active then raise exception 'Tidak bisa menonaktifkan akun sendiri.' using hint = 'VALIDATION'; end if;
  if v_target = v_uid and v_role <> v_actor_role then raise exception 'Tidak bisa mengubah peran akun sendiri.' using hint = 'VALIDATION'; end if;

  -- outlet
  select all_outlets into v_all from rpos_roles where role = v_role;
  if jsonb_typeof(p -> 'outletIds') = 'array' then
    select array_agg(distinct x) into v_outlets from jsonb_array_elements_text(p -> 'outletIds') x where x <> '';
  elsif coalesce(p ->> 'outletIds', '') not in ('', '*') then
    select array_agg(distinct trim(x)) into v_outlets from unnest(string_to_array(p ->> 'outletIds', ',')) x where trim(x) <> '';
  end if;
  if v_all or coalesce(p ->> 'outletIds', '') = '*' then v_outlets := null; end if;
  if v_outlets is not null then
    select string_agg(x, ', ') into v_bad from unnest(v_outlets) x where not exists (select 1 from rpos_outlets o where o.org_id = p_org and o.id = x);
    if v_bad is not null then raise exception 'Outlet tidak ditemukan: %', v_bad using hint = 'VALIDATION'; end if;
  elsif not v_all and coalesce(p ->> 'outletIds', '') <> '*' then
    raise exception 'Pilih minimal satu outlet untuk peran ini.' using hint = 'VALIDATION';
  end if;

  -- batas pengguna paket
  if v_active then
    v_lic := public.rpos_license(p_org);
    select count(*) into v_cnt from memberships m left join rpos_members s on s.org_id = m.org_id and s.user_id = m.user_id
     where m.org_id = p_org and coalesce(s.active, true) and public.rpos_app_ok(m.org_id, m.user_id) and m.user_id <> v_target;
    if v_cnt + 1 > coalesce((v_lic -> 'limits' ->> 'users')::int, 999999) then
      raise exception 'Batas % pengguna aktif pada paket % sudah tercapai.', v_lic -> 'limits' ->> 'users', v_lic ->> 'label' using hint = 'FORBIDDEN';
    end if;
  end if;

  v_new := not v_is_member or v_cur.user_id is null;
  if not v_is_member then
    insert into memberships (org_id, user_id, role) values (p_org, v_target, 'viewer');
  end if;
  insert into rpos_members (org_id, user_id, role, outlet_ids, legacy_user_id, active, full_name, updated_at)
  values (p_org, v_target, v_role, v_outlets, v_legacy, v_active, nullif(left(trim(coalesce(p ->> 'fullName', '')), 80), ''), now())
  on conflict (org_id, user_id) do update set role = excluded.role, outlet_ids = excluded.outlet_ids,
    full_name = coalesce(excluded.full_name, rpos_members.full_name),
    legacy_user_id = coalesce(excluded.legacy_user_id, rpos_members.legacy_user_id), active = excluded.active, updated_at = now();
  if v_legacy is not null then
    update rpos_legacy_users set linked_user = v_target where org_id = p_org and id = v_legacy;
  end if;

  -- PIN supervisor (6 digit, hanya peran penyetuju); disimpan sebagai sidik, tidak pernah dikirim balik
  v_pkey := coalesce(v_legacy, v_target::text);
  if coalesce(p ->> 'clearPin', 'false') = 'true' then
    delete from rpos_pins where org_id = p_org and (legacy_id = v_pkey or user_id = v_target);
  end if;
  v_pin := nullif(trim(coalesce(p ->> 'pin', '')), '');
  if v_pin is not null then
    if v_pin !~ '^\d{6}$' then raise exception 'PIN supervisor harus 6 digit angka.' using hint = 'VALIDATION'; end if;
    if not exists (select 1 from rpos_roles where role = v_role and approver) then
      raise exception 'PIN hanya untuk peran penyetuju (Kepala Toko ke atas).' using hint = 'VALIDATION';
    end if;
    v_salt := gen_random_uuid()::text;
    delete from rpos_pins where org_id = p_org and user_id = v_target and legacy_id <> v_pkey;
    insert into rpos_pins (org_id, legacy_id, salt, pin_hash, user_id) values (p_org, v_pkey, v_salt, public.rpos_hash_pass(v_pin, v_salt || ':pin'), v_target)
    on conflict (org_id, legacy_id) do update set salt = excluded.salt, pin_hash = excluded.pin_hash, user_id = excluded.user_id;
  end if;

  -- log audit (rantai hash yang sama dengan aksi lain)
  select coalesce(nullif(s.full_name, ''), nullif(lu.full_name, ''), nullif(pr.full_name, ''), split_part(pr.email, '@', 1)) into v_actor
    from profiles pr left join rpos_members s on s.org_id = p_org and s.user_id = pr.id
    left join rpos_legacy_users lu on lu.org_id = p_org and lu.id = s.legacy_user_id where pr.id = v_uid;
  perform public.rpos_audit_append(p_org, jsonb_build_object(
    'id', 'AUD-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)),
    'ts', to_char(clock_timestamp() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
    'category', 'AUTH', 'severity', case when v_role in ('SUPER_ADMIN', 'COMPANY_ADMIN') or not v_active then 'WARNING' else 'INFO' end,
    'action', case when v_new then 'USER_DIBUAT' else 'USER_DIUBAH' end, 'actor', v_actor, 'role', v_actor_role, 'outletId', '',
    'target', v_email,
    'description', (case when v_new then 'Membuat' else 'Mengubah' end) || ' akun ' || coalesce(v_name, v_email) || ' (' || v_role || ')'
                   || case when not v_active then ' · NONAKTIF' else '' end
                   || case when v_pin is not null then ' · PIN diatur' when coalesce(p ->> 'clearPin', 'false') = 'true' then ' · PIN dihapus' else '' end
                   || case when v_linking then ' · ditautkan ke akun lama ' || v_legacy else '' end,
    'amount', 0, 'meta', ''));
  insert into rpos_live (org_id, by_user) values (p_org, v_uid) on conflict (org_id) do nothing;
  return public.rpos_users_list(p_org);
end $$;
revoke execute on function public.rpos_user_save(uuid, jsonb) from public, anon;
grant execute on function public.rpos_user_save(uuid, jsonb) to authenticated;

-- ---------------------------------------------------------------------
-- 2c-5. PIN supervisor: juga untuk PIN yang dibuat di versi Supabase (tanpa akun lama)
-- ---------------------------------------------------------------------
create or replace function public.rpos_pin_check(p_org uuid, p_pin text, p_outlet text default null)
returns jsonb language plpgsql volatile security definer set search_path = public, extensions as $$
declare v_uid uuid := auth.uid(); r record; v_fail int;
begin
  if v_uid is null then raise exception 'Sesi berakhir. Silakan login kembali.' using hint = 'UNAUTHENTICATED'; end if;
  if not ((public.rpos_ctx()) ? p_org::text) then raise exception 'Bukan pengguna Retail POS di organisasi ini.' using hint = 'FORBIDDEN'; end if;
  if coalesce(p_pin, '') !~ '^\d{4,8}$' then return null; end if;
  select count(*) into v_fail from rpos_pin_attempts where user_id = v_uid and not ok and at > now() - interval '5 minutes';
  if v_fail >= 5 then raise exception 'Terlalu banyak PIN salah. Tunggu 5 menit.' using hint = 'RATE_LIMIT'; end if;
  for r in
    select coalesce(lu.id, s.legacy_user_id, s.user_id::text, x.legacy_id) as id,
           coalesce(nullif(s.full_name, ''), nullif(lu.full_name, ''), nullif(pr.full_name, ''), lu.username, split_part(pr.email, '@', 1)) as name,
           coalesce(s.role, case when m.user_id is not null then public.rpos_default_role(m.role) end, lu.role) as role,
           case when s.user_id is not null then s.outlet_ids
                when lu.outlet_ids is null or lu.outlet_ids in ('', '*') then null
                else string_to_array(replace(lu.outlet_ids, ' ', ''), ',') end as outlets,
           x.salt, x.pin_hash,
           case when m.user_id is not null then coalesce(s.active, true) and public.rpos_app_ok(m.org_id, m.user_id)
                else lu.linked_user is null and coalesce(lu.active, true) end as ok
      from rpos_pins x
      left join rpos_legacy_users lu on lu.org_id = x.org_id and lu.id = x.legacy_id
      left join rpos_members s on s.org_id = x.org_id and (s.user_id = x.user_id or (x.legacy_id is not null and s.legacy_user_id = x.legacy_id))
      left join memberships m on m.org_id = x.org_id and m.user_id = coalesce(s.user_id, x.user_id, lu.linked_user)
      left join profiles pr on pr.id = m.user_id
     where x.org_id = p_org
  loop
    continue when not r.ok;
    continue when not exists (select 1 from rpos_roles ro where ro.role = r.role and ro.approver);
    continue when p_outlet is not null and p_outlet <> '' and r.outlets is not null
                  and not exists (select 1 from rpos_roles ro where ro.role = r.role and ro.all_outlets)
                  and not (p_outlet = any (r.outlets));
    if public.rpos_hash_pass(p_pin, r.salt || ':pin') = r.pin_hash then
      insert into rpos_pin_attempts (user_id, org_id, ok) values (v_uid, p_org, true);
      return jsonb_build_object('id', r.id, 'fullName', r.name, 'role', r.role, 'outletIds', coalesce(array_to_string(r.outlets, ','), '*'));
    end if;
  end loop;
  insert into rpos_pin_attempts (user_id, org_id, ok) values (v_uid, p_org, false);
  return null;
end $$;
revoke execute on function public.rpos_pin_check(uuid, text, text) from public, anon;
grant execute on function public.rpos_pin_check(uuid, text, text) to authenticated;

notify pgrst, 'reload schema';


