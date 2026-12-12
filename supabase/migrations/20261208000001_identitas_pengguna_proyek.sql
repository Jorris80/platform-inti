-- =====================================================================
-- PLATFORM INTI — DATA ORGANISASI TEMPAT DIUNDANG MUNCUL UTUH
--
-- Kasus: Owner/Admin B menambahkan akun C ke organisasi B (editor LangitUkur),
-- lalu di LangitUkur menambahkan C sebagai Pengguna dan Anggota Proyek.
-- C login: lisensinya ikut B, tetapi proyek & datanya kosong.
--
-- Penyebab 1 (utama): LangitUkur mencocokkan "Anggota Proyek" dengan SATU
--   nomor pengguna (lu_uid). Untuk C bisa ada dua catatan pengguna:
--   yang dibuat otomatis saat C login, dan yang dibuat B di menu Pengguna.
--   B memasukkan catatan buatannya ke proyek, sedangkan login C memakai
--   catatan otomatis → proyek dianggap bukan milik C → data kosong.
--   Perbaikan: lu_uid memilih catatan pengguna C (berdasarkan email/akun)
--   yang benar-benar terdaftar di Anggota Proyek.
--
-- Penyebab 2: bila paket lisensi organisasi sendiri dan organisasi tempat
--   diundang SAMA (mis. sama-sama trial), dulu yang menang organisasi sendiri
--   (paling lama). Kini organisasi tempat ia DIUNDANG (bukan owner) menang.
--
-- PERLU: 20261205000001 dan 20261207000001 sudah dijalankan. Aman diulang.
-- =====================================================================

do $$ begin
  if to_regprocedure('public.pi_plan_rank(text)') is null then
    raise exception 'Jalankan dulu migrasi 20261205000001 dan 20261207000001, lalu berkas ini.';
  end if;
end $$;

-- ---------------------------------------------------------------------
-- 1. Nilai organisasi: paket ×10, +1 bila ia anggota undangan (bukan owner)
-- ---------------------------------------------------------------------
create or replace function public.pi_app_sources(p_app text, p_uid uuid default auth.uid())
returns table (org_id uuid, org_name text, access boolean, valid boolean, plan text,
               valid_until date, active boolean, max_users int, score int)
language sql stable security definer set search_path = public as $$
  select o.id, o.name, x.acc,
         (l.active and (l.valid_until is null or l.valid_until >= current_date)) as valid,
         l.plan, l.valid_until, l.active, l.max_users,
         case when x.acc and l.active and (l.valid_until is null or l.valid_until >= current_date)
              then public.pi_plan_rank(l.plan) * 10 + case when m.role::text <> 'owner' then 1 else 0 end
              else 0 end as score
    from memberships m
    join organizations o on o.id = m.org_id
    join licenses l on l.org_id = m.org_id and l.app_code = p_app
    cross join lateral (select public.pi_can_use(m.org_id, m.user_id, p_app) as acc) x
   where m.user_id = p_uid;
$$;
revoke execute on function public.pi_app_sources(text, uuid) from public, anon, authenticated;

-- Replanting memakai pembungkus sendiri: samakan aturannya
do $$ begin
  if to_regprocedure('public.rpl_whoami_dasar(uuid)') is not null then
    execute $f$
      create or replace function public.rpl_whoami(p_org uuid default null) returns jsonb
      language plpgsql security definer set search_path = public as $b$
      declare v_best uuid;
      begin
        select m.org_id into v_best
          from memberships m join organizations o on o.id = m.org_id
          join licenses l on l.org_id = m.org_id and l.app_code = 'replanting'
         where m.user_id = auth.uid()
           and public.rpl_peran_of(m.org_id, m.user_id) is not null
           and l.active and (l.valid_until is null or l.valid_until >= current_date)
         order by public.pi_plan_rank(l.plan) desc, (m.role::text <> 'owner') desc,
                  (m.org_id = p_org) desc nulls last, o.name
         limit 1;
        return public.rpl_whoami_dasar(coalesce(v_best, p_org));
      end $b$ $f$;
  end if;
end $$;

-- ---------------------------------------------------------------------
-- 2. LangitUkur: identitas pengguna = catatan yang dipakai di Anggota Proyek
-- ---------------------------------------------------------------------
do $$ begin
  if to_regclass('public.lu_members') is null or to_regclass('public.lu_users') is null
     or to_regclass('public.lu_project_members') is null then
    raise notice 'LangitUkur belum terpasang di proyek ini — bagian 2 dilewati.';
    return;
  end if;

  execute $f$
    create or replace function public.lu_uid(p_org uuid)
    returns text language sql stable security definer set search_path = public as $b$
      select case when public.lu_role(p_org) is null then null else coalesce(
        (select c.id from (
            -- calon identitas: id lama yang ditautkan, uuid akun, dan catatan Pengguna dengan akun/email yang sama
            select nullif(s.legacy_user_id, '') as id, 1 as asal
              from lu_members s where s.org_id = p_org and s.user_id = auth.uid()
            union all
            select u.id, case when u.auth_user_id = auth.uid() then 2 else 3 end
              from lu_users u
             where u.org_id = p_org and coalesce(u.deleted, false) = false
               and (u.auth_user_id = auth.uid()
                    or (u.auth_user_id is null
                        and lower(u.email) = (select lower(p.email) from profiles p where p.id = auth.uid())))
            union all
            select auth.uid()::text, 4
         ) c
         where c.id is not null
         order by exists (select 1 from lu_project_members pm
                           where pm.org_id = p_org and pm.user_id = c.id and coalesce(pm.deleted, false) = false) desc,
                  c.asal
         limit 1),
        auth.uid()::text) end;
    $b$ $f$;
  revoke execute on function public.lu_uid(uuid) from public, anon;
  grant execute on function public.lu_uid(uuid) to authenticated;

  -- Tautkan catatan Pengguna yang belum punya akun ke akun dengan email yang sama
  -- (hanya bila akun itu anggota organisasinya dan belum punya catatan lain yang tertaut)
  update lu_users u
     set auth_user_id = p.id
    from profiles p
    join memberships m on m.user_id = p.id
   where u.auth_user_id is null and coalesce(u.deleted, false) = false
     and lower(u.email) = lower(p.email) and m.org_id = u.org_id
     and not exists (select 1 from lu_users x where x.org_id = u.org_id and x.auth_user_id = p.id and coalesce(x.deleted, false) = false);
end $$;

notify pgrst, 'reload schema';
