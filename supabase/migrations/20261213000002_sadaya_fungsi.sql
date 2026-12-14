-- =====================================================================
-- SADAYA (LIFE OS) di PLATFORM INTI — 2/2: FUNGSI (pengganti kode Apps Script)
-- Jalankan SETELAH 20261213000001_sadaya_modul.sql. Aman dijalankan berulang.
--
-- Pesan galat memakai "hint" berisi kode (AUTH, FORBIDDEN, LIMIT, INVALID,
-- READONLY, NOT_FOUND, CONFLICT) agar aplikasi bisa menampilkan pesan yang tepat.
-- =====================================================================

create or replace function public.sdy_fail(p_code text, p_msg text)
returns void language plpgsql immutable as $$
begin raise exception '%', p_msg using hint = p_code; end $$;

-- ---------------------------------------------------------------------
-- A. Konteks pemanggil: memastikan login, anggota, dan (bila menulis) lisensi aktif
-- ---------------------------------------------------------------------
create or replace function public.sdy_need(p_org uuid, p_write boolean default false)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_role text; v_lic jsonb;
begin
  if auth.uid() is null then perform sdy_fail('AUTH', 'Sesi berakhir. Silakan masuk kembali.'); end if;
  if p_org is null then perform sdy_fail('NO_ORG', 'Organisasi (rumah tangga) belum dipilih.'); end if;
  v_role := sdy_role(p_org, auth.uid());
  if v_role is null then perform sdy_fail('NO_ORG', 'Anda bukan anggota organisasi ini.'); end if;
  v_lic := sdy_license(p_org);
  if v_lic->>'code' = 'NONE' then perform sdy_fail('NO_LICENSE', 'Organisasi ini belum memakai Sadaya.'); end if;
  if p_write and (v_lic->>'readonly')::boolean then
    perform sdy_fail('READONLY', coalesce(nullif(v_lic->>'note', ''), 'Lisensi Sadaya tidak aktif. Data hanya bisa dilihat.'));
  end if;
  return jsonb_build_object('uid', auth.uid(), 'role', v_role, 'fam', sdy_fam_role(p_org, auth.uid()), 'lic', v_lic);
end $$;

-- ---------------------------------------------------------------------
-- B. Pengaturan organisasi untuk Sadaya (judul, logo, AI, WhatsApp)
-- ---------------------------------------------------------------------
create or replace function public.sdy_cfg(p_org uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare o record; s jsonb; v_lic jsonb; v_prov text;
begin
  select * into o from organizations where id = p_org;
  s := coalesce(o.settings->'sadaya', '{}'::jsonb);
  v_lic := sdy_license(p_org);
  v_prov := coalesce(s#>>'{ai,provider}', 'none');
  return jsonb_build_object(
    'app', 'Sadaya', 'version', '2.0.0', 'build', '2026-12-13', 'policy', '2026-12', 'backend', 'supabase',
    'brand', jsonb_build_object('title', coalesce(nullif(s->>'title', ''), 'Sadaya'),
                                'tagline', coalesce(s->>'tagline', 'Seluruh hidup Anda, satu platform cerdas'),
                                'logo', coalesce(s->>'logo', '')),
    'allowRegister', true, 'firstRun', false,
    'ai', jsonb_build_object('provider', v_prov, 'model', coalesce(s#>>'{ai,model}', ''), 'baseUrl', coalesce(s#>>'{ai,baseUrl}', ''),
                             'ready', v_prov = 'platform' or (v_prov <> 'none' and exists (select 1 from sdy_secrets where org_id = p_org and name = 'AI_KEY')),
                             'ownKey', exists (select 1 from sdy_secrets where org_id = p_org and name = 'AI_KEY')),
    'wa', coalesce((s->>'wa')::boolean, false),
    'waKey', exists (select 1 from sdy_secrets where org_id = p_org and name = 'FONNTE_TOKEN'),
    'plan', jsonb_build_object('code', v_lic->>'code', 'label', v_lic->>'label', 'limits', v_lic->'limits',
                               'holder', o.name, 'exp', coalesce(v_lic->>'exp', ''), 'note', coalesce(v_lic->>'note', ''),
                               'readonly', (v_lic->>'readonly')::boolean),
    'sid', p_org, 'orgName', o.name);
end $$;

-- ---------------------------------------------------------------------
-- C. Profil pengguna untuk aplikasi
-- ---------------------------------------------------------------------
create or replace function public.sdy_user_json(p_org uuid, p_uid uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare p record; u record; v_cons jsonb := '{}'::jsonb; k text;
begin
  select * into p from profiles where id = p_uid;
  select * into u from sdy_users where user_id = p_uid;
  if u.consents is not null then
    for k in select jsonb_object_keys(u.consents) loop
      v_cons := v_cons || jsonb_build_object(k, coalesce((u.consents->k->>'g')::boolean, false));
    end loop;
  end if;
  return jsonb_build_object('id', p_uid, 'email', p.email, 'name', coalesce(nullif(p.full_name, ''), split_part(p.email, '@', 1)),
    'role', sdy_role(p_org, p_uid), 'photo', coalesce(u.photo, ''), 'tz', coalesce(u.tz, 'Asia/Jakarta'),
    'phone', coalesce(nullif(u.phone, ''), p.phone, ''), 'prefs', coalesce(u.prefs, '{}'::jsonb), 'mfa', false,
    'consents', v_cons, 'created', floor(extract(epoch from p.created_at) * 1000));
end $$;

-- Daftar keluarga (= anggota organisasi)
create or replace function public.sdy_fam_json(p_org uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_lic jsonb := sdy_license(p_org);
begin
  if not coalesce((v_lic#>>'{limits,family}')::boolean, false) then return '[]'::jsonb; end if;
  return jsonb_build_array(jsonb_build_object(
    'id', p_org, 'name', (select name from organizations where id = p_org), 'role', sdy_fam_role(p_org, auth.uid()),
    'members', (select coalesce(jsonb_agg(jsonb_build_object('uid', m.user_id, 'role', sdy_fam_role(p_org, m.user_id),
                        'name', coalesce(nullif(pr.full_name, ''), split_part(pr.email, '@', 1))) order by m.created_at), '[]'::jsonb)
                  from memberships m join profiles pr on pr.id = m.user_id where m.org_id = p_org)));
end $$;

-- Record → bentuk JSON yang dipakai aplikasi
create or replace function public.sdy_rec_json(r public.sdy_records)
returns jsonb language sql immutable as $$
  select jsonb_build_object('d', r.domain, 'id', r.id, 'o', r.owner, 't', r.type,
    's', case when r.shared then r.org_id::text else '' end, 'u', r.updated_ms,
    'x', case when r.deleted then 1 else 0 end, 'v', case when r.deleted then '{}'::jsonb else r.data end);
$$;

-- ---------------------------------------------------------------------
-- D. "Siapa saya": memilih organisasi dengan lisensi Sadaya terbaik
-- ---------------------------------------------------------------------
create or replace function public.sdy_pick_org(p_org uuid default null, p_force boolean default false)
returns uuid language plpgsql stable security definer set search_path = public as $$
declare v uuid;
begin
  if p_force and p_org is not null and exists (select 1 from memberships where org_id = p_org and user_id = auth.uid())
     and exists (select 1 from licenses where org_id = p_org and app_code = 'sadaya') then
    return p_org;
  end if;
  select m.org_id into v
    from memberships m join organizations o on o.id = m.org_id
    join licenses l on l.org_id = m.org_id and l.app_code = 'sadaya'
   where m.user_id = auth.uid()
   order by (l.active and (l.valid_until is null or l.valid_until >= current_date)) desc,
            case l.plan when 'enterprise' then 4 when 'pro' then 3 when 'basic' then 2 when 'trial' then 1 else 0 end desc,
            (m.org_id = coalesce(p_org, '00000000-0000-0000-0000-000000000000'::uuid)) desc, o.name
   limit 1;
  return v;
end $$;

create or replace function public.sdy_orgs_json()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'name', o.name, 'role', m.role,
           'plan', l.plan, 'valid', (l.active and (l.valid_until is null or l.valid_until >= current_date)),
           'hasSadaya', l.org_id is not null,
           'canTrial', l.org_id is null and m.role in ('owner', 'admin')) order by o.name), '[]'::jsonb)
    from memberships m join organizations o on o.id = m.org_id
    left join licenses l on l.org_id = m.org_id and l.app_code = 'sadaya'
   where m.user_id = auth.uid();
$$;

-- ---------------------------------------------------------------------
-- E. MUAT DATA (bootstrap & sinkron tarik). p_since > 0 → hanya yang berubah.
-- ---------------------------------------------------------------------
create or replace function public.sdy_boot(p_org uuid default null, p_since bigint default 0, p_force boolean default false)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_org uuid; v_role text; v_now bigint := sdy_now_ms(); v_since bigint := coalesce(p_since, 0);
begin
  if auth.uid() is null then perform sdy_fail('AUTH', 'Sesi berakhir. Silakan masuk kembali.'); end if;
  v_org := sdy_pick_org(p_org, p_force);
  if v_org is null then
    return jsonb_build_object('noOrg', true, 'orgs', sdy_orgs_json(),
      'user', jsonb_build_object('id', auth.uid(), 'email', (select email from profiles where id = auth.uid()),
                                 'name', (select coalesce(nullif(full_name, ''), email) from profiles where id = auth.uid())));
  end if;
  v_role := sdy_role(v_org, auth.uid());
  if v_org is distinct from p_org then v_since := 0; end if;      -- organisasi berganti → muat penuh
  return jsonb_build_object(
    'org', v_org, 'orgs', sdy_orgs_json(),
    'user', sdy_user_json(v_org, auth.uid()), 'cfg', sdy_cfg(v_org), 'fam', sdy_fam_json(v_org),
    'full', v_since = 0, 'now', v_now,
    'data', (select coalesce(jsonb_agg(sdy_rec_json(r)), '[]'::jsonb) from sdy_records r
              where r.org_id = v_org
                and (case when v_since > 0 then r.updated_ms > v_since else not r.deleted end)
                and not sdy_denied(v_role, r.domain)
                and (r.owner = auth.uid() or (r.shared and exists (select 1 from sdy_types t
                       where t.domain = r.domain and t.type = r.type and t.shareable)))));
end $$;

-- ---------------------------------------------------------------------
-- F. SIMPAN (sinkron dorong). Idempoten: ID dibuat perangkat, mengulang aman.
--    Tiap operasi diperiksa hak aksesnya di server (peran, kepemilikan, keluarga,
--    batas paket, validasi isi). Operasi yang ditolak tidak membatalkan yang lain.
-- ---------------------------------------------------------------------
create or replace function public.sdy_clean(p jsonb)
returns jsonb language sql immutable as $$
  select coalesce(jsonb_object_agg(k, v), '{}'::jsonb) from jsonb_each(p) e(k, v)
   where left(k, 1) <> '_' and k not in ('constructor', 'prototype');
$$;

create or replace function public.sdy_guard(p_org uuid, p_uid uuid, p_d text, p_t text, p_v jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v jsonb := p_v; v_amt numeric; v_sens boolean;
begin
  if jsonb_typeof(v) is distinct from 'object' then perform sdy_fail('INVALID', 'Isi data tidak valid.'); end if;
  v := sdy_clean(v);
  if length(v::text) > 2000000 then perform sdy_fail('TOO_LARGE', 'Data terlalu besar.'); end if;
  if p_d = 'Automation' and p_t = 'workflow' then
    if coalesce(v->>'trigger', '') not in ('schedule_daily', 'schedule_weekly', 'schedule_monthly', 'monthly_report', 'bill_due',
        'budget_exceeded', 'doc_expiring', 'task_overdue', 'habit_missed', 'goal_deadline', 'med_due', 'cards_due') then
      perform sdy_fail('INVALID', 'Pemicu otomasi tidak dikenal.');
    end if;
    if coalesce(v->>'action', '') not in ('notify', 'task', 'email', 'wa') then perform sdy_fail('INVALID', 'Tindakan otomasi tidak dikenal.'); end if;
    v_sens := v->>'action' in ('email', 'wa');
    v := v || jsonb_build_object('active', coalesce(v->'active' = 'true'::jsonb, false),
                                 'approved', case when v_sens then coalesce(v->'approved' = 'true'::jsonb, false) else true end);
    if v_sens and (v->>'approved')::boolean then
      perform sdy_audit_add(p_org, p_uid, 'auto.approve', jsonb_build_object('action', v->>'action', 'name', left(coalesce(v->>'name', ''), 60)));
    end if;
  end if;
  if p_d = 'Finance' and p_t in ('txn', 'bill', 'budget') then
    begin v_amt := (v->>'amount')::numeric; exception when others then v_amt := null; end;
    if v_amt is null or v_amt < 0 or v_amt > 1e15 then perform sdy_fail('INVALID', 'Nominal tidak valid.'); end if;
    v := v || jsonb_build_object('amount', v_amt);
  end if;
  return v;
end $$;

create or replace function public.sdy_sync(p_org uuid, p_ops jsonb, p_since bigint default 0)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  ctx jsonb; v_uid uuid := auth.uid(); v_role text; v_lim jsonb; v_now bigint := sdy_now_ms();
  v_op jsonb; v_def record; r public.sdy_records; v_d text; v_t text; v_id text; v_x boolean; v_share boolean; v_mine boolean;
  v_fam text; v_live int := -1; v_wf int; v_applied jsonb := '[]'::jsonb; v_rej jsonb := '[]'::jsonb;
  v_msg text; v_hint text; v_v jsonb; v_purge jsonb := '[]'::jsonb; v_paths jsonb;
begin
  if jsonb_typeof(p_ops) is distinct from 'array' then perform sdy_fail('INVALID', 'Format kiriman tidak valid.'); end if;
  if jsonb_array_length(p_ops) > 500 then perform sdy_fail('INVALID', 'Terlalu banyak operasi dalam satu kiriman.'); end if;
  if jsonb_array_length(p_ops) = 0 then
    perform sdy_need(p_org, false);
    return jsonb_build_object('applied', '[]'::jsonb, 'rejected', '[]'::jsonb, 'now', v_now,
      'delta', coalesce(sdy_boot(p_org, greatest(coalesce(p_since, 0), 1))->'data', '[]'::jsonb));
  end if;
  ctx := sdy_need(p_org, true);
  v_role := ctx->>'role'; v_fam := ctx->>'fam'; v_lim := ctx#>'{lic,limits}';

  for v_op in select value from jsonb_array_elements(p_ops) loop
    v_id := coalesce(v_op->>'id', '');
    begin
      v_d := coalesce(v_op->>'d', ''); v_t := coalesce(v_op->>'t', '');
      v_x := coalesce(v_op->>'x', '') in ('1', 'true');
      select * into v_def from sdy_types where domain = v_d and type = v_t;
      if not found or v_def.readonly then perform sdy_fail('FORBIDDEN', 'Jenis data tidak diizinkan.'); end if;
      if sdy_denied(v_role, v_d) then perform sdy_fail('FORBIDDEN', 'Peran Anda tidak boleh mengubah modul ini.'); end if;
      if v_id !~ '^[A-Za-z0-9_:.-]{6,80}$' then perform sdy_fail('INVALID', 'ID tidak valid.'); end if;
      v_share := coalesce(v_op->>'s', '') <> '';
      if v_share and (not v_def.shareable or v_op->>'s' <> p_org::text) then
        perform sdy_fail('FORBIDDEN', 'Tidak dapat membagikan ke grup tersebut.');
      end if;

      select * into r from sdy_records where org_id = p_org and id = v_id for update;
      if found then
        if r.type <> v_t or r.domain <> v_d then perform sdy_fail('CONFLICT', 'ID sudah dipakai jenis data lain.'); end if;
        v_mine := r.owner = v_uid;
        if not v_mine then
          if not (r.shared and v_def.shareable) then perform sdy_fail('FORBIDDEN', 'Bukan data Anda.'); end if;
          if v_fam = 'child' and not v_def.kid then perform sdy_fail('FORBIDDEN', 'Akun anak tidak boleh mengubah data ini.'); end if;
          if v_x and v_fam not in ('owner', 'parent') then perform sdy_fail('FORBIDDEN', 'Hanya pemilik data atau orang tua yang boleh menghapus.'); end if;
          v_share := r.shared;                 -- hanya pemilik yang boleh mengubah status berbagi
        end if;
        if v_def.must_share and not v_share then
          if r.shared then v_share := true;     -- data keluarga tetap milik keluarga
          else perform sdy_fail('INVALID', 'Data keluarga harus dibagikan ke keluarga.'); end if;
        end if;
        if v_share and not coalesce((v_lim->>'family')::boolean, false) and not r.shared then
          perform sdy_fail('LIMIT', 'Berbagi dengan keluarga tidak tersedia di paket ini.');
        end if;
        if v_x then
          if v_d = 'Documents' and v_t = 'doc' then        -- berkas dokumen ikut dihapus
            select coalesce(jsonb_agg(f.data->>'path'), '[]'::jsonb) into v_paths from sdy_records f
             where f.org_id = p_org and f.type = 'file' and not f.deleted and f.data->>'doc' = v_id;
            v_purge := v_purge || v_paths;
            update sdy_records set deleted = true, data = jsonb_build_object('path', data->>'path'), updated_ms = v_now
             where org_id = p_org and type = 'file' and not deleted and data->>'doc' = v_id;
          end if;
          update sdy_records set deleted = true, data = '{}'::jsonb, updated_ms = v_now where org_id = p_org and id = v_id;
        else
          v_v := sdy_guard(p_org, v_uid, v_d, v_t, v_op->'v');
          update sdy_records set data = v_v, shared = v_share, deleted = false, updated_ms = v_now where org_id = p_org and id = v_id;
          if v_d = 'Documents' and v_t = 'doc' and v_share is distinct from r.shared then
            update sdy_records set shared = v_share, updated_ms = v_now
             where org_id = p_org and type = 'file' and not deleted and data->>'doc' = v_id;
          end if;
        end if;
      else
        if v_x then v_applied := v_applied || to_jsonb(v_id); continue; end if;
        if v_def.must_share and not v_share then perform sdy_fail('INVALID', 'Data keluarga harus dibagikan ke keluarga.'); end if;
        if v_live < 0 then
          select count(*) into v_live from sdy_records x join sdy_types t on t.domain = x.domain and t.type = x.type
           where x.org_id = p_org and x.owner = v_uid and not x.deleted and not t.readonly;
        end if;
        if v_live >= (v_lim->>'records')::int then
          perform sdy_fail('LIMIT', 'Batas jumlah data paket Anda tercapai. Tingkatkan paket untuk menambah data.');
        end if;
        if v_d = 'Automation' then
          select count(*) into v_wf from sdy_records where org_id = p_org and owner = v_uid and type = 'workflow' and not deleted;
          if v_wf >= (v_lim->>'workflows')::int then perform sdy_fail('LIMIT', 'Batas jumlah otomasi paket Anda tercapai.'); end if;
        end if;
        if v_share and not coalesce((v_lim->>'family')::boolean, false) then
          perform sdy_fail('LIMIT', 'Berbagi dengan keluarga tidak tersedia di paket ini.');
        end if;
        v_v := sdy_guard(p_org, v_uid, v_d, v_t, v_op->'v');
        insert into sdy_records (org_id, id, owner, domain, type, shared, data, updated_ms)
        values (p_org, v_id, v_uid, v_d, v_t, v_share, v_v, v_now);
        v_live := v_live + 1;
      end if;
      v_applied := v_applied || to_jsonb(v_id);
    exception when others then
      get stacked diagnostics v_msg = message_text, v_hint = pg_exception_hint;
      if coalesce(v_hint, '') !~ '^[A-Z_]{3,30}$' then
        raise warning 'sdy_sync op % gagal: %', v_id, v_msg;
        v_hint := 'INVALID'; v_msg := 'Data tidak valid.';
      end if;
      v_rej := v_rej || jsonb_build_object('id', v_id, 'code', v_hint, 'msg', v_msg);
    end;
  end loop;
  return jsonb_build_object('applied', v_applied, 'rejected', v_rej, 'now', v_now, 'purge', v_purge,
    'delta', case when coalesce(p_since, 0) > 0 then coalesce(sdy_boot(p_org, p_since)->'data', '[]'::jsonb) else '[]'::jsonb end);
end $$;

-- ---------------------------------------------------------------------
-- G. Profil, persetujuan, log, ekspor, hapus data
-- ---------------------------------------------------------------------
create or replace function public.sdy_profile(p_org uuid, p_patch jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); v_name text; v_photo text;
begin
  perform sdy_need(p_org, false);
  insert into sdy_users (user_id) values (v_uid) on conflict (user_id) do nothing;
  if p_patch ? 'name' then
    v_name := btrim(p_patch->>'name');
    if length(v_name) < 2 then perform sdy_fail('INVALID', 'Nama minimal 2 karakter.'); end if;
    update profiles set full_name = left(v_name, 80) where id = v_uid;
  end if;
  if p_patch ? 'photo' then
    v_photo := coalesce(p_patch->>'photo', '');
    if v_photo <> '' and v_photo !~ '^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$' then perform sdy_fail('INVALID', 'Format foto tidak valid.'); end if;
    if length(v_photo) > 400000 then perform sdy_fail('INVALID', 'Foto terlalu besar.'); end if;
    update sdy_users set photo = v_photo where user_id = v_uid;
  end if;
  if p_patch ? 'tz' then update sdy_users set tz = left(p_patch->>'tz', 60) where user_id = v_uid; end if;
  if p_patch ? 'phone' then update sdy_users set phone = left(regexp_replace(coalesce(p_patch->>'phone', ''), '[^0-9+]', '', 'g'), 20) where user_id = v_uid; end if;
  if p_patch ? 'prefs' and jsonb_typeof(p_patch->'prefs') = 'object' then
    if length((p_patch->'prefs')::text) > 20000 then perform sdy_fail('INVALID', 'Preferensi terlalu besar.'); end if;
    update sdy_users set prefs = p_patch->'prefs' where user_id = v_uid;
  end if;
  update sdy_users set updated_at = now() where user_id = v_uid;
  return sdy_user_json(p_org, v_uid);
end $$;

create or replace function public.sdy_consent(p_org uuid, p_purpose text, p_granted boolean)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid();
begin
  perform sdy_need(p_org, false);
  if p_purpose not in ('ai_external', 'ai_memory', 'ai_health', 'offline_cache', 'family_share', 'notify_email', 'notify_wa') then
    perform sdy_fail('INVALID', 'Tujuan persetujuan tidak dikenal.');
  end if;
  insert into sdy_users (user_id) values (v_uid) on conflict (user_id) do nothing;
  update sdy_users set consents = consents || jsonb_build_object(p_purpose,
           jsonb_build_object('g', coalesce(p_granted, false), 'at', sdy_now_ms(), 'ver', '2026-12')), updated_at = now()
   where user_id = v_uid;
  perform sdy_audit_add(p_org, v_uid, 'consent', jsonb_build_object('purpose', p_purpose, 'granted', coalesce(p_granted, false), 'ver', '2026-12'));
  return sdy_user_json(p_org, v_uid);
end $$;

-- Catatan dari aplikasi (masuk, keluar, ganti sandi, MFA) — hanya tindakan yang diizinkan
create or replace function public.sdy_note(p_org uuid, p_action text, p_detail jsonb default '{}'::jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return; end if;
  if p_action not in ('auth.login', 'auth.logout', 'auth.password', 'auth.revoke', 'mfa.enable', 'mfa.disable') then
    perform sdy_fail('INVALID', 'Tindakan tidak dikenal.');
  end if;
  if p_org is not null and sdy_role(p_org, auth.uid()) is null then p_org := null; end if;
  perform sdy_audit_add(p_org, auth.uid(), p_action,
    jsonb_build_object('dev', left(coalesce(p_detail->>'dev', ''), 80)));
end $$;

create or replace function public.sdy_log(p_org uuid, p_all boolean default false)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare ctx jsonb := sdy_need(p_org, false); v_all boolean := coalesce(p_all, false) and ctx->>'role' = 'admin';
begin
  return (select coalesce(jsonb_agg(x order by (x->>'at')::bigint desc), '[]'::jsonb) from (
    select jsonb_build_object('at', floor(extract(epoch from a.at) * 1000), 'a', a.action,
             'd', case when v_all and a.user_id is distinct from auth.uid() then '{}'::jsonb else a.detail end,
             'who', case when v_all then coalesce(nullif(p.full_name, ''), p.email, '—') end) x
      from sdy_audit a left join profiles p on p.id = a.user_id
     where (a.org_id = p_org or (a.org_id is null and a.user_id = auth.uid()))
       and (v_all or a.user_id = auth.uid())
     order by a.at desc limit 150) s);
end $$;

create or replace function public.sdy_export(p_org uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid();
begin
  perform sdy_need(p_org, false);
  perform sdy_audit_add(p_org, v_uid, 'data.export', '{}'::jsonb);
  return jsonb_build_object('exportedAt', now(), 'app', 'Sadaya', 'version', '2.0.0',
    'user', sdy_user_json(p_org, v_uid),
    'records', (select coalesce(jsonb_agg(sdy_rec_json(r) order by r.domain, r.type, r.updated_ms), '[]'::jsonb)
                  from sdy_records r where r.org_id = p_org and r.owner = v_uid and not r.deleted));
end $$;

-- Hapus SEMUA data Sadaya milik saya di organisasi ini (akun Platform Inti tidak dihapus).
-- Mengembalikan daftar berkas yang harus dihapus aplikasi dari Storage.
create or replace function public.sdy_delete_my_data(p_org uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); v_paths jsonb; v_n int;
begin
  perform sdy_need(p_org, false);
  select coalesce(jsonb_agg(data->>'path'), '[]'::jsonb) into v_paths
    from sdy_records where org_id = p_org and owner = v_uid and type = 'file' and not deleted;
  update sdy_records set deleted = true, updated_ms = sdy_now_ms(),
         data = case when type = 'file' then jsonb_build_object('path', data->>'path') else '{}'::jsonb end
   where org_id = p_org and owner = v_uid and not deleted;
  get diagnostics v_n = row_count;
  update sdy_users set photo = '', prefs = '{}'::jsonb, phone = '' where user_id = v_uid;
  perform sdy_audit_add(p_org, v_uid, 'account.delete', jsonb_build_object('records', v_n));
  return jsonb_build_object('removed', v_n, 'paths', v_paths);
end $$;

-- ---------------------------------------------------------------------
-- H. Anggota keluarga (= anggota organisasi Platform Inti)
-- ---------------------------------------------------------------------
create or replace function public.sdy_role_to_org(p_role text)
returns public.org_role language sql immutable as $$
  select (case p_role when 'parent' then 'admin' when 'member' then 'editor' when 'child' then 'viewer' end)::public.org_role;
$$;

create or replace function public.sdy_members(p_org uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform sdy_need(p_org, false);
  return (select coalesce(jsonb_agg(jsonb_build_object('id', m.user_id, 'email', p.email,
            'name', coalesce(nullif(p.full_name, ''), split_part(p.email, '@', 1)),
            'role', sdy_role(p_org, m.user_id), 'famRole', sdy_fam_role(p_org, m.user_id), 'orgRole', m.role,
            'status', 'active', 'lastLogin', floor(extract(epoch from u.last_sign_in_at) * 1000), 'mfa', false)
            order by m.created_at), '[]'::jsonb)
    from memberships m join profiles p on p.id = m.user_id left join auth.users u on u.id = m.user_id
   where m.org_id = p_org);
end $$;

create or replace function public.sdy_member_add(p_org uuid, p_email text, p_role text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare ctx jsonb := sdy_need(p_org, true); v_user uuid; v_count int;
begin
  if ctx->>'fam' not in ('owner', 'parent') then perform sdy_fail('FORBIDDEN', 'Hanya pemilik atau orang tua yang boleh menambah anggota.'); end if;
  if p_role not in ('parent', 'member', 'child') then perform sdy_fail('INVALID', 'Peran tidak valid.'); end if;
  select id into v_user from profiles where lower(email) = lower(btrim(p_email));
  if v_user is null then
    perform sdy_fail('NOT_FOUND', 'Email ' || btrim(p_email) || ' belum terdaftar. Minta yang bersangkutan mendaftar di Platform Inti dulu, lalu tambahkan lagi.');
  end if;
  if exists (select 1 from memberships where org_id = p_org and user_id = v_user) then
    perform sdy_fail('CONFLICT', 'Orang ini sudah menjadi anggota.');
  end if;
  select count(*) into v_count from memberships where org_id = p_org;
  if v_count >= (ctx#>>'{lic,limits,users}')::int then
    perform sdy_fail('LIMIT', 'Jumlah anggota paket ini sudah penuh (' || (ctx#>>'{lic,limits,users}') || ' orang).');
  end if;
  insert into memberships (org_id, user_id, role) values (p_org, v_user, sdy_role_to_org(p_role));
  perform sdy_audit_add(p_org, auth.uid(), 'family.invite', jsonb_build_object('target', v_user, 'role', p_role));
  return sdy_fam_json(p_org);
end $$;

create or replace function public.sdy_member_role(p_org uuid, p_uid uuid, p_role text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare ctx jsonb := sdy_need(p_org, true);
begin
  if ctx->>'fam' <> 'owner' then perform sdy_fail('FORBIDDEN', 'Hanya pemilik yang boleh mengubah peran.'); end if;
  if p_role not in ('parent', 'member', 'child') then perform sdy_fail('INVALID', 'Peran tidak valid.'); end if;
  if sdy_fam_role(p_org, p_uid) is null then perform sdy_fail('NOT_FOUND', 'Anggota tidak ditemukan.'); end if;
  if sdy_fam_role(p_org, p_uid) = 'owner' then perform sdy_fail('INVALID', 'Peran pemilik tidak dapat diubah di sini.'); end if;
  update memberships set role = sdy_role_to_org(p_role) where org_id = p_org and user_id = p_uid;
  perform sdy_audit_add(p_org, auth.uid(), 'family.role', jsonb_build_object('target', p_uid, 'role', p_role));
  return sdy_fam_json(p_org);
end $$;

create or replace function public.sdy_member_remove(p_org uuid, p_uid uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare ctx jsonb := sdy_need(p_org, false);
begin
  if ctx->>'fam' not in ('owner', 'parent') then perform sdy_fail('FORBIDDEN', 'Tidak berwenang mengeluarkan anggota.'); end if;
  if sdy_fam_role(p_org, p_uid) is null then perform sdy_fail('NOT_FOUND', 'Anggota tidak ditemukan.'); end if;
  if sdy_fam_role(p_org, p_uid) = 'owner' then perform sdy_fail('INVALID', 'Pemilik tidak dapat dikeluarkan.'); end if;
  if p_uid = auth.uid() then perform sdy_fail('INVALID', 'Gunakan "Keluar dari keluarga" untuk diri sendiri.'); end if;
  delete from memberships where org_id = p_org and user_id = p_uid;
  perform sdy_audit_add(p_org, auth.uid(), 'family.remove', jsonb_build_object('target', p_uid));
  return sdy_fam_json(p_org);
end $$;

create or replace function public.sdy_leave(p_org uuid)
returns void language plpgsql security definer set search_path = public as $$
declare ctx jsonb := sdy_need(p_org, false);
begin
  if ctx->>'fam' = 'owner' then perform sdy_fail('INVALID', 'Pemilik tidak dapat keluar. Serahkan kepemilikan di Platform Inti terlebih dahulu.'); end if;
  perform sdy_audit_add(p_org, auth.uid(), 'family.leave', '{}'::jsonb);
  delete from memberships where org_id = p_org and user_id = auth.uid();
end $$;

-- ---------------------------------------------------------------------
-- I. Admin: identitas aplikasi, AI, WhatsApp, kunci rahasia, pemakaian, uji coba
-- ---------------------------------------------------------------------
create or replace function public.sdy_admin_config(p_org uuid, p_cfg jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare ctx jsonb := sdy_need(p_org, false); s jsonb; v_title text; v_logo text; v_prov text; v_base text;
begin
  if ctx->>'role' <> 'admin' then perform sdy_fail('FORBIDDEN', 'Hanya admin yang boleh melakukan ini.'); end if;
  select coalesce(settings->'sadaya', '{}'::jsonb) into s from organizations where id = p_org;
  if p_cfg ? 'brand' then
    v_title := left(btrim(coalesce(p_cfg#>>'{brand,title}', '')), 40);
    if v_title = '' then perform sdy_fail('INVALID', 'Judul aplikasi wajib diisi.'); end if;
    v_logo := coalesce(p_cfg#>>'{brand,logo}', '');
    if v_logo <> '' and v_logo !~ '^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$' then perform sdy_fail('INVALID', 'Format logo tidak valid.'); end if;
    if length(v_logo) > 400000 then perform sdy_fail('INVALID', 'Logo terlalu besar.'); end if;
    s := s || jsonb_build_object('title', v_title, 'tagline', left(coalesce(p_cfg#>>'{brand,tagline}', ''), 80), 'logo', v_logo);
  end if;
  if p_cfg ? 'ai' then
    v_prov := coalesce(p_cfg#>>'{ai,provider}', 'none');
    if v_prov not in ('none', 'platform', 'gemini', 'openai', 'anthropic', 'custom') then perform sdy_fail('INVALID', 'Penyedia AI tidak dikenal.'); end if;
    v_base := btrim(coalesce(p_cfg#>>'{ai,baseUrl}', ''));
    if v_base <> '' and v_base !~* '^https://' then perform sdy_fail('INVALID', 'Base URL harus diawali https://'); end if;
    s := s || jsonb_build_object('ai', jsonb_build_object('provider', v_prov, 'model', left(btrim(coalesce(p_cfg#>>'{ai,model}', '')), 80), 'baseUrl', left(v_base, 200)));
  end if;
  if p_cfg ? 'wa' then s := s || jsonb_build_object('wa', coalesce((p_cfg->>'wa')::boolean, false)); end if;
  update organizations set settings = coalesce(settings, '{}'::jsonb) || jsonb_build_object('sadaya', s) where id = p_org;
  perform sdy_audit_add(p_org, auth.uid(), 'admin.config', jsonb_build_object('keys', (select jsonb_agg(k) from jsonb_object_keys(p_cfg) k)));
  return sdy_cfg(p_org);
end $$;

create or replace function public.sdy_secret_set(p_org uuid, p_name text, p_value text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare ctx jsonb := sdy_need(p_org, false); v text := btrim(coalesce(p_value, ''));
begin
  if ctx->>'role' <> 'admin' then perform sdy_fail('FORBIDDEN', 'Hanya admin yang boleh melakukan ini.'); end if;
  if p_name not in ('AI_KEY', 'FONNTE_TOKEN') then perform sdy_fail('INVALID', 'Nama kunci tidak dikenal.'); end if;
  if v = '' then delete from sdy_secrets where org_id = p_org and name = p_name;
  else insert into sdy_secrets (org_id, name, value) values (p_org, p_name, left(v, 500))
       on conflict (org_id, name) do update set value = excluded.value, updated_at = now();
  end if;
  perform sdy_audit_add(p_org, auth.uid(), 'admin.secret', jsonb_build_object('name', p_name, 'set', v <> ''));
  return sdy_cfg(p_org);
end $$;

create or replace function public.sdy_usage(p_org uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare ctx jsonb := sdy_need(p_org, false);
begin
  if ctx->>'role' <> 'admin' then perform sdy_fail('FORBIDDEN', 'Hanya admin yang boleh melakukan ini.'); end if;
  return jsonb_build_object(
    'records', (select count(*) from sdy_records where org_id = p_org and not deleted),
    'bytes', (select coalesce(sum(pg_column_size(data)), 0) from sdy_records where org_id = p_org and not deleted),
    'files', (select count(*) from sdy_records where org_id = p_org and type = 'file' and not deleted),
    'fileBytes', (select coalesce(sum((data->>'size')::bigint), 0) from sdy_records where org_id = p_org and type = 'file' and not deleted),
    'domains', (select coalesce(jsonb_object_agg(domain, n), '{}'::jsonb) from
                 (select domain, count(*) n from sdy_records where org_id = p_org and not deleted group by domain) d),
    'members', (select count(*) from memberships where org_id = p_org));
end $$;

-- Mulai uji coba Sadaya untuk organisasi yang sudah ada (sekali saja, oleh owner/admin)
create or replace function public.sdy_start_trial(p_org uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then perform sdy_fail('AUTH', 'Sesi berakhir. Silakan masuk kembali.'); end if;
  if not public.is_admin(p_org) then perform sdy_fail('FORBIDDEN', 'Hanya owner/admin organisasi yang dapat memulai uji coba.'); end if;
  if exists (select 1 from licenses where org_id = p_org and app_code = 'sadaya') then
    perform sdy_fail('CONFLICT', 'Organisasi ini sudah pernah memakai Sadaya.');
  end if;
  insert into licenses (org_id, app_code, plan, valid_until)
  select p_org, 'sadaya', 'trial', current_date + default_trial_days from apps where code = 'sadaya';
  perform sdy_audit_add(p_org, auth.uid(), 'license.trial', '{}'::jsonb);
  return sdy_license(p_org);
end $$;

-- ---------------------------------------------------------------------
-- J. Berkas dokumen (Storage bucket "sadaya")
-- ---------------------------------------------------------------------
create or replace function public.sdy_doc_writable(p_org uuid, p_doc text, p_uid uuid)
returns public.sdy_records language plpgsql stable security definer set search_path = public as $$
declare d public.sdy_records; v_fam text;
begin
  select * into d from sdy_records where org_id = p_org and id = p_doc and type = 'doc' and not deleted;
  if not found then perform sdy_fail('NOT_FOUND', 'Dokumen tidak ditemukan. Simpan dokumen terlebih dahulu.'); end if;
  if d.owner <> p_uid then
    v_fam := sdy_fam_role(p_org, p_uid);
    if not d.shared or v_fam is null or v_fam = 'child' then perform sdy_fail('FORBIDDEN', 'Anda tidak berhak mengubah dokumen ini.'); end if;
  end if;
  return d;
end $$;

create or replace function public.sdy_file_register(p_org uuid, p_doc text, p_path text, p_name text, p_mime text, p_size bigint)
returns jsonb language plpgsql security definer set search_path = public as $$
declare ctx jsonb := sdy_need(p_org, true); d public.sdy_records; r public.sdy_records; v_n int;
begin
  if ctx->>'role' = 'child' then perform sdy_fail('FORBIDDEN', 'Akun anak tidak dapat mengunggah berkas.'); end if;
  d := sdy_doc_writable(p_org, p_doc, auth.uid());
  if split_part(p_path, '/', 1) <> p_org::text or split_part(p_path, '/', 2) <> auth.uid()::text then
    perform sdy_fail('INVALID', 'Lokasi berkas tidak valid.');
  end if;
  select count(*) into v_n from sdy_records where org_id = p_org and owner = auth.uid() and type = 'file' and not deleted;
  if v_n >= (ctx#>>'{lic,limits,docs}')::int then perform sdy_fail('LIMIT', 'Batas jumlah berkas paket Anda tercapai.'); end if;
  insert into sdy_records (org_id, id, owner, domain, type, shared, data, updated_ms)
  values (p_org, gen_random_uuid()::text, auth.uid(), 'Documents', 'file', d.shared,
          jsonb_build_object('doc', d.id, 'name', left(coalesce(p_name, 'berkas'), 120), 'mime', p_mime, 'size', p_size,
                             'path', p_path, 'at', sdy_now_ms()), sdy_now_ms())
  returning * into r;
  perform sdy_audit_add(p_org, auth.uid(), 'doc.upload', jsonb_build_object('doc', d.id, 'size', p_size));
  return sdy_rec_json(r);
end $$;

create or replace function public.sdy_file_open(p_org uuid, p_fid text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare f public.sdy_records;
begin
  perform sdy_need(p_org, false);
  select * into f from sdy_records where org_id = p_org and id = p_fid and type = 'file' and not deleted;
  if not found or not sdy_visible(p_org, f.owner, f.domain, f.type, f.shared) then perform sdy_fail('NOT_FOUND', 'Berkas tidak ditemukan.'); end if;
  perform sdy_audit_add(p_org, auth.uid(), 'doc.download', jsonb_build_object('doc', f.data->>'doc', 'file', left(p_fid, 10)));
  return jsonb_build_object('path', f.data->>'path', 'name', f.data->>'name', 'mime', f.data->>'mime');
end $$;

create or replace function public.sdy_file_delete(p_org uuid, p_fid text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare f public.sdy_records; v_docowner uuid;
begin
  perform sdy_need(p_org, false);
  select * into f from sdy_records where org_id = p_org and id = p_fid and type = 'file' and not deleted;
  if not found then perform sdy_fail('NOT_FOUND', 'Berkas tidak ditemukan.'); end if;
  select owner into v_docowner from sdy_records where org_id = p_org and id = f.data->>'doc';
  if f.owner <> auth.uid() and v_docowner is distinct from auth.uid() then
    perform sdy_fail('FORBIDDEN', 'Hanya pengunggah atau pemilik dokumen yang boleh menghapus.');
  end if;
  update sdy_records set deleted = true, data = jsonb_build_object('path', f.data->>'path'), updated_ms = sdy_now_ms()
   where org_id = p_org and id = p_fid;
  perform sdy_audit_add(p_org, auth.uid(), 'doc.filedelete', jsonb_build_object('file', left(p_fid, 10)));
  return jsonb_build_object('id', p_fid, 'path', f.data->>'path');
end $$;

-- ---------------------------------------------------------------------
-- K. Pindah data dari versi Google Sheets (dipakai halaman Impor, khusus admin)
-- ---------------------------------------------------------------------
create or replace function public.sdy_import(p_org uuid, p_data jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare ctx jsonb := sdy_need(p_org, true); u jsonb; x jsonb; v_uid uuid; v_matched int := 0; v_unmatched jsonb := '[]'::jsonb;
  v_n int := 0; v_skip int := 0; v_owner uuid; v_now bigint := sdy_now_ms();
begin
  if ctx->>'fam' <> 'owner' then perform sdy_fail('FORBIDDEN', 'Hanya pemilik organisasi yang boleh mengimpor data.'); end if;
  for u in select value from jsonb_array_elements(coalesce(p_data->'users', '[]'::jsonb)) loop
    select m.user_id into v_uid from memberships m join profiles p on p.id = m.user_id
     where m.org_id = p_org and lower(p.email) = lower(u->>'email');
    if v_uid is null then
      v_unmatched := v_unmatched || to_jsonb(u->>'email'); v_uid := auth.uid();
    else
      v_matched := v_matched + 1;
      insert into sdy_users (user_id, tz, phone, photo, prefs, consents)
      values (v_uid, coalesce(u->>'tz', 'Asia/Jakarta'), coalesce(u->>'phone', ''),
              case when length(coalesce(u->>'photo', '')) <= 400000 then coalesce(u->>'photo', '') else '' end,
              coalesce(u->'prefs', '{}'::jsonb), coalesce(u->'consents', '{}'::jsonb))
      on conflict (user_id) do nothing;
    end if;
    insert into sdy_import_map (org_id, old_id, user_id) values (p_org, u->>'id', v_uid)
    on conflict (org_id, old_id) do update set user_id = excluded.user_id;
  end loop;
  for x in select value from jsonb_array_elements(coalesce(p_data->'records', '[]'::jsonb)) loop
    if x->>'t' = 'file' or coalesce(x->>'x', '0') in ('1', 'true')
       or not exists (select 1 from sdy_types where domain = x->>'d' and type = x->>'t')
       or coalesce(x->>'id', '') !~ '^[A-Za-z0-9_:.-]{6,80}$' then
      v_skip := v_skip + 1; continue;
    end if;
    select user_id into v_owner from sdy_import_map where org_id = p_org and old_id = x->>'o';
    insert into sdy_records (org_id, id, owner, domain, type, shared, data, updated_ms)
    values (p_org, x->>'id', coalesce(v_owner, auth.uid()), x->>'d', x->>'t', coalesce(x->>'s', '') <> '',
            sdy_clean(coalesce(x->'v', '{}'::jsonb)), v_now)
    on conflict (org_id, id) do nothing;
    if found then v_n := v_n + 1; else v_skip := v_skip + 1; end if;
  end loop;
  perform sdy_audit_add(p_org, auth.uid(), 'data.import', jsonb_build_object('records', v_n, 'users', v_matched));
  return jsonb_build_object('records', v_n, 'skipped', v_skip, 'matched', v_matched, 'unmatched', v_unmatched);
end $$;

-- Daftarkan berkas hasil pindahan (diunggah admin ke folder pemilik aslinya)
create or replace function public.sdy_import_file(p_org uuid, p_old jsonb, p_path text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare ctx jsonb := sdy_need(p_org, true); v_owner uuid; d public.sdy_records;
begin
  if ctx->>'fam' <> 'owner' then perform sdy_fail('FORBIDDEN', 'Hanya pemilik organisasi yang boleh mengimpor data.'); end if;
  select user_id into v_owner from sdy_import_map where org_id = p_org and old_id = p_old->>'o';
  v_owner := coalesce(v_owner, auth.uid());
  if split_part(p_path, '/', 1) <> p_org::text or split_part(p_path, '/', 2) <> v_owner::text then
    perform sdy_fail('INVALID', 'Lokasi berkas tidak valid.');
  end if;
  select * into d from sdy_records where org_id = p_org and id = p_old#>>'{v,doc}' and type = 'doc';
  if not found then perform sdy_fail('NOT_FOUND', 'Dokumen induk belum diimpor.'); end if;
  insert into sdy_records (org_id, id, owner, domain, type, shared, data, updated_ms)
  values (p_org, coalesce(nullif(p_old->>'id', ''), gen_random_uuid()::text), v_owner, 'Documents', 'file', d.shared,
          sdy_clean(coalesce(p_old->'v', '{}'::jsonb)) || jsonb_build_object('path', p_path), sdy_now_ms())
  on conflict (org_id, id) do update set data = excluded.data, deleted = false, updated_ms = excluded.updated_ms;
  return jsonb_build_object('ok', true, 'owner', v_owner);
end $$;

create or replace function public.sdy_import_owner(p_org uuid, p_old text)
returns uuid language plpgsql stable security definer set search_path = public as $$
declare ctx jsonb := sdy_need(p_org, false);
begin
  if ctx->>'fam' <> 'owner' then perform sdy_fail('FORBIDDEN', 'Hanya pemilik organisasi.'); end if;
  return coalesce((select user_id from sdy_import_map where org_id = p_org and old_id = p_old), auth.uid());
end $$;

-- ---------------------------------------------------------------------
-- L. Khusus Edge Function "sadaya" (kunci service). TIDAK bisa dipanggil browser.
-- ---------------------------------------------------------------------
create or replace function public.sdy_srv_ctx(p_org uuid, p_uid uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare p record; u record; v_role text := sdy_role(p_org, p_uid);
begin
  if v_role is null then return null; end if;
  select * into p from profiles where id = p_uid;
  select * into u from sdy_users where user_id = p_uid;
  return jsonb_build_object('uid', p_uid, 'role', v_role, 'fam', sdy_fam_role(p_org, p_uid), 'lic', sdy_license(p_org),
    'name', coalesce(nullif(p.full_name, ''), split_part(p.email, '@', 1)), 'email', p.email,
    'tz', coalesce(u.tz, 'Asia/Jakarta'), 'phone', coalesce(nullif(u.phone, ''), p.phone, ''),
    'consents', coalesce(u.consents, '{}'::jsonb),
    'settings', coalesce((select settings->'sadaya' from organizations where id = p_org), '{}'::jsonb),
    'brand', coalesce((select coalesce(nullif(settings#>>'{sadaya,title}', ''), 'Sadaya') from organizations where id = p_org), 'Sadaya'),
    'aiUsed', (select count(*) from sdy_ai_runs where org_id = p_org and user_id = p_uid and at > now() - interval '24 hours'),
    'sent24', (select count(*) from sdy_records where org_id = p_org and owner = p_uid and type = 'exec'
                 and data->>'action' in ('email', 'wa') and data->>'status' = 'ok' and updated_ms > sdy_now_ms() - 86400000));
end $$;

create or replace function public.sdy_srv_secret(p_org uuid, p_name text)
returns text language sql stable security definer set search_path = public as $$
  select value from sdy_secrets where org_id = p_org and name = p_name;
$$;

-- Record yang terlihat oleh pengguna p_uid, dibatasi jenis "Domain.type"
create or replace function public.sdy_srv_records(p_org uuid, p_uid uuid, p_kinds text[])
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'o', r.owner, 'd', r.domain, 't', r.type,
           's', case when r.shared then r.org_id::text else '' end, 'u', r.updated_ms, 'v', r.data)), '[]'::jsonb)
    from sdy_records r
   where r.org_id = p_org and not r.deleted and (r.domain || '.' || r.type) = any (p_kinds)
     and public.sdy_visible(r.org_id, r.owner, r.domain, r.type, r.shared, p_uid);
$$;

create or replace function public.sdy_srv_ai_log(p_org uuid, p_uid uuid, p_info jsonb)
returns void language sql security definer set search_path = public as $$
  insert into sdy_ai_runs (org_id, user_id, info) values (p_org, p_uid, coalesce(p_info, '{}'::jsonb));
$$;

-- Simpan hasil otomasi: notifikasi/tugas hanya dibuat bila belum ada; status eksekusi diperbarui.
create or replace function public.sdy_srv_auto_commit(p_org uuid, p_uid uuid, p_items jsonb)
returns int language plpgsql security definer set search_path = public as $$
declare it jsonb; v_now bigint := sdy_now_ms(); v_n int := 0;
begin
  if not (sdy_license(p_org)->>'valid')::boolean then return 0; end if;
  for it in select value from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) loop
    if it ? 'notif' then
      insert into sdy_records (org_id, id, owner, domain, type, data, updated_ms)
      values (p_org, it#>>'{notif,id}', p_uid, 'Platform', 'notif', it#>'{notif,v}', v_now) on conflict (org_id, id) do nothing;
    end if;
    if it ? 'task' then
      insert into sdy_records (org_id, id, owner, domain, type, data, updated_ms)
      values (p_org, it#>>'{task,id}', p_uid, 'Planner', 'task', it#>'{task,v}', v_now) on conflict (org_id, id) do nothing;
    end if;
    if it ? 'exec' then
      insert into sdy_records (org_id, id, owner, domain, type, data, updated_ms)
      values (p_org, it#>>'{exec,id}', p_uid, 'Automation', 'exec', it#>'{exec,v}', v_now)
      on conflict (org_id, id) do update set data = excluded.data, updated_ms = excluded.updated_ms, deleted = false
       where sdy_records.data is distinct from excluded.data;
      if found then v_n := v_n + 1; end if;
    end if;
  end loop;
  return v_n;
end $$;

-- Pengguna yang punya otomasi aktif di organisasi berlisensi aktif (untuk jadwal per jam)
create or replace function public.sdy_srv_cron_targets()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(distinct jsonb_build_object('org', r.org_id, 'uid', r.owner)), '[]'::jsonb)
    from sdy_records r
    join licenses l on l.org_id = r.org_id and l.app_code = 'sadaya' and l.active and (l.valid_until is null or l.valid_until >= current_date)
    join memberships m on m.org_id = r.org_id and m.user_id = r.owner and m.role <> 'viewer'
   where r.type = 'workflow' and not r.deleted and (r.data->>'active')::boolean;
$$;

-- Pemeliharaan: hapus permanen data yang sudah dihapus > 30 hari, notifikasi > 90 hari, eksekusi > 60 hari
create or replace function public.sdy_srv_maintenance()
returns jsonb language plpgsql security definer set search_path = public as $$
declare a int; b int; c int; d int; v_cut bigint := sdy_now_ms();
begin
  delete from sdy_records where deleted and updated_ms < v_cut - 30::bigint * 86400000 and type <> 'file'; get diagnostics a = row_count;
  delete from sdy_records where type = 'notif' and updated_ms < v_cut - 90::bigint * 86400000; get diagnostics b = row_count;
  delete from sdy_records where type = 'exec' and updated_ms < v_cut - 60::bigint * 86400000; get diagnostics c = row_count;
  delete from sdy_ai_runs where at < now() - interval '90 days'; get diagnostics d = row_count;
  return jsonb_build_object('tombstones', a, 'notif', b, 'exec', c, 'ai_runs', d,
    -- berkas yang sudah dihapus: path dikembalikan agar Edge Function menghapusnya dari Storage
    'files', (select coalesce(jsonb_agg(jsonb_build_object('org', org_id, 'id', id, 'path', data->>'path')), '[]'::jsonb)
                from (select * from sdy_records where type = 'file' and deleted and updated_ms < v_cut - 86400000 limit 200) f));
end $$;
create or replace function public.sdy_srv_file_purged(p_org uuid, p_id text)
returns void language sql security definer set search_path = public as $$
  delete from sdy_records where org_id = p_org and id = p_id and type = 'file' and deleted;
$$;

-- ---------------------------------------------------------------------
-- M. LISENSI — untuk Anda (penyedia) di SQL Editor
--   select * from public.sdy_license_list();
--   select public.sdy_license_grant('<org uuid>', 'pro', '2027-12-31');      -- basic | pro | enterprise
--   select public.sdy_license_grant('<org uuid>', 'enterprise', null, 20);    -- selamanya, maks 20 orang
--   select public.sdy_license_trial('<org uuid>', 30);
--   select public.sdy_license_revoke('<org uuid>');                           -- data tetap, jadi hanya-baca
-- ---------------------------------------------------------------------
create or replace function public.sdy_license_grant(p_org uuid, p_plan text, p_until date default null, p_max_users int default null)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if p_plan not in ('basic', 'pro', 'enterprise') then raise exception 'Paket harus basic, pro, atau enterprise'; end if;
  if not exists (select 1 from organizations where id = p_org) then raise exception 'Organisasi % tidak ditemukan', p_org; end if;
  insert into licenses (org_id, app_code, plan, valid_until, max_users, active, notes)
  values (p_org, 'sadaya', p_plan, p_until, p_max_users, true, 'Diterbitkan ' || to_char(now(), 'YYYY-MM-DD'))
  on conflict (org_id, app_code) do update
    set plan = excluded.plan, valid_until = excluded.valid_until, max_users = excluded.max_users, active = true, notes = excluded.notes;
  perform sdy_audit_add(p_org, null, 'admin.license', jsonb_build_object('plan', p_plan, 'until', p_until));
  return sdy_license(p_org);
end $$;

create or replace function public.sdy_license_trial(p_org uuid, p_days int default 30)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  insert into licenses (org_id, app_code, plan, valid_until, active, notes)
  values (p_org, 'sadaya', 'trial', current_date + p_days, true, 'Uji coba')
  on conflict (org_id, app_code) do update set plan = 'trial', valid_until = current_date + p_days, max_users = null, active = true;
  return sdy_license(p_org);
end $$;

create or replace function public.sdy_license_revoke(p_org uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  update licenses set active = false, notes = 'Dicabut ' || to_char(now(), 'YYYY-MM-DD') where org_id = p_org and app_code = 'sadaya';
  perform sdy_audit_add(p_org, null, 'admin.license', jsonb_build_object('revoked', true));
  return sdy_license(p_org);
end $$;

create or replace function public.sdy_license_list()
returns table (org_id uuid, organisasi text, paket text, berlaku_sampai date, aktif boolean, maks_orang int, anggota bigint, data_tersimpan bigint)
language sql stable security definer set search_path = public as $$
  select o.id, o.name, l.plan, l.valid_until, l.active and (l.valid_until is null or l.valid_until >= current_date), l.max_users,
         (select count(*) from memberships m where m.org_id = o.id),
         (select count(*) from sdy_records r where r.org_id = o.id and not r.deleted)
    from licenses l join organizations o on o.id = l.org_id
   where l.app_code = 'sadaya' order by o.name;
$$;

-- ---------------------------------------------------------------------
-- N. HAK EKSEKUSI
-- ---------------------------------------------------------------------
do $$
declare f text;
begin
  -- dipanggil aplikasi (pengguna login)
  foreach f in array array[
    'sdy_boot(uuid,bigint,boolean)', 'sdy_sync(uuid,jsonb,bigint)', 'sdy_profile(uuid,jsonb)', 'sdy_consent(uuid,text,boolean)',
    'sdy_note(uuid,text,jsonb)', 'sdy_log(uuid,boolean)', 'sdy_export(uuid)', 'sdy_delete_my_data(uuid)',
    'sdy_members(uuid)', 'sdy_member_add(uuid,text,text)', 'sdy_member_role(uuid,uuid,text)', 'sdy_member_remove(uuid,uuid)',
    'sdy_leave(uuid)', 'sdy_admin_config(uuid,jsonb)', 'sdy_secret_set(uuid,text,text)', 'sdy_usage(uuid)', 'sdy_start_trial(uuid)',
    'sdy_file_register(uuid,text,text,text,text,bigint)', 'sdy_file_open(uuid,text)', 'sdy_file_delete(uuid,text)',
    'sdy_import(uuid,jsonb)', 'sdy_import_file(uuid,jsonb,text)', 'sdy_import_owner(uuid,text)']
  loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
  -- khusus server (Edge Function dengan kunci service) & SQL Editor
  foreach f in array array[
    'sdy_srv_ctx(uuid,uuid)', 'sdy_srv_secret(uuid,text)', 'sdy_srv_records(uuid,uuid,text[])', 'sdy_srv_ai_log(uuid,uuid,jsonb)',
    'sdy_srv_auto_commit(uuid,uuid,jsonb)', 'sdy_srv_cron_targets()', 'sdy_srv_maintenance()', 'sdy_srv_file_purged(uuid,text)',
    'sdy_license_grant(uuid,text,date,integer)', 'sdy_license_trial(uuid,integer)', 'sdy_license_revoke(uuid)', 'sdy_license_list()']
  loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
  -- fungsi bantu internal
  foreach f in array array[
    'sdy_need(uuid,boolean)', 'sdy_cfg(uuid)', 'sdy_user_json(uuid,uuid)', 'sdy_fam_json(uuid)', 'sdy_pick_org(uuid,boolean)',
    'sdy_orgs_json()', 'sdy_guard(uuid,uuid,text,text,jsonb)', 'sdy_doc_writable(uuid,text,uuid)']
  loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f);
  end loop;
end $$;

select 'Sadaya terpasang: ' || (select count(*) from public.sdy_types) || ' jenis data, '
       || (select count(*) from pg_proc where proname like 'sdy\_%') || ' fungsi.' as hasil;
