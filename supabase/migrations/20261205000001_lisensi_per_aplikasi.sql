-- =====================================================================
-- PLATFORM INTI — LISENSI DIHITUNG PER APLIKASI (bukan per organisasi aktif)
--
-- Masalah: akun B (owner organisasinya sendiri, semua aplikasi trial)
-- ditambahkan ke organisasi A (lisensi pro) hanya untuk aplikasi UMG.
-- Beranda lalu menampilkan lisensi organisasi A untuk SEMUA aplikasi,
-- sehingga aplikasi selain UMG tampak "Belum berlangganan".
--
-- Perbaikan: untuk SETIAP aplikasi, sistem mencari organisasi terbaik
-- tempat pengguna BOLEH memakai aplikasi itu dan lisensinya masih aktif:
--   enterprise > pro > basic > trial.
-- Contoh B: UMG → organisasi A (pro, sebagai editor);
--           aplikasi lain → organisasi B sendiri (trial), seperti semula.
--
-- Aman dijalankan berulang. Jalankan SETELAH migrasi akses per aplikasi
-- (app_members / can_use_app_for); bila itu belum ada, semua anggota
-- dianggap boleh memakai aplikasi (perilaku lama).
-- =====================================================================

-- Peringkat paket lisensi
create or replace function public.pi_plan_rank(p_plan text)
returns int language sql immutable as $$
  select case p_plan when 'enterprise' then 4 when 'pro' then 3 when 'basic' then 2 when 'trial' then 1 else 0 end;
$$;

-- Boleh memakai aplikasi di organisasi ini? (memakai fitur akses per aplikasi bila terpasang)
create or replace function public.pi_can_use(p_org uuid, p_uid uuid, p_app text)
returns boolean language plpgsql stable security definer set search_path = public as $$
begin
  if to_regprocedure('public.can_use_app_for(uuid,uuid,text)') is not null then
    return public.can_use_app_for(p_org, p_uid, p_app);
  end if;
  return exists (select 1 from memberships where org_id = p_org and user_id = p_uid);
end $$;

-- Semua "sumber" lisensi sebuah aplikasi bagi seorang pengguna:
-- satu baris per organisasi tempat ia anggota DAN organisasi itu punya lisensi aplikasinya.
create or replace function public.pi_app_sources(p_app text, p_uid uuid default auth.uid())
returns table (org_id uuid, org_name text, access boolean, valid boolean, plan text,
               valid_until date, active boolean, max_users int, score int)
language sql stable security definer set search_path = public as $$
  select o.id, o.name, x.acc,
         (l.active and (l.valid_until is null or l.valid_until >= current_date)) as valid,
         l.plan, l.valid_until, l.active, l.max_users,
         case when x.acc and l.active and (l.valid_until is null or l.valid_until >= current_date)
              then public.pi_plan_rank(l.plan) else 0 end as score
    from memberships m
    join organizations o on o.id = m.org_id
    join licenses l on l.org_id = m.org_id and l.app_code = p_app
    cross join lateral (select public.pi_can_use(m.org_id, m.user_id, p_app) as acc) x
   where m.user_id = p_uid;
$$;

-- Nilai organisasi untuk aplikasi ini (0 = tidak bisa dipakai). Dipakai untuk mengurutkan.
create or replace function public.pi_app_rank(p_org uuid, p_uid uuid, p_app text)
returns int language sql stable security definer set search_path = public as $$
  select coalesce((select s.score from public.pi_app_sources(p_app, p_uid) s where s.org_id = p_org), 0);
$$;

-- Organisasi terbaik untuk membuka sebuah aplikasi.
-- p_prefer (organisasi yang terakhir dipakai) hanya menang bila nilainya sama.
create or replace function public.pi_best_org(p_app text, p_prefer uuid default null)
returns uuid language sql stable security definer set search_path = public as $$
  select s.org_id from public.pi_app_sources(p_app, auth.uid()) s
   where s.score > 0
   order by s.score desc, (s.org_id = p_prefer) desc nulls last, s.valid_until desc nulls first, s.org_name
   limit 1;
$$;

revoke execute on function public.pi_can_use(uuid, uuid, text) from public, anon;
revoke execute on function public.pi_app_sources(text, uuid) from public, anon, authenticated;
revoke execute on function public.pi_app_rank(uuid, uuid, text) from public, anon, authenticated;
revoke execute on function public.pi_best_org(text, uuid) from public, anon;
grant execute on function public.pi_best_org(text, uuid) to authenticated;

-- ---------------------------------------------------------------------
-- BERANDA: daftar aplikasi dengan lisensi terbaik dari SEMUA organisasi
-- ---------------------------------------------------------------------
create or replace function public.my_apps_all()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Harus login' using errcode = '42501'; end if;
  return (
    select coalesce(jsonb_agg(jsonb_build_object(
             'code', a.code, 'name', a.name, 'description', a.description, 'icon', a.icon,
             'status', a.status, 'url', a.url, 'category', a.category,
             'access', coalesce(b.access, false),
             'org_licensed', exists (select 1 from public.pi_app_sources(a.code, auth.uid()) s where s.valid),
             'org', case when b.access then jsonb_build_object('id', b.org_id, 'name', b.org_name) end,
             'license', case when b.access
                             then jsonb_build_object('plan', b.plan, 'valid_until', b.valid_until,
                                                     'active', b.active, 'max_users', b.max_users) end)
           order by a.sort, a.code), '[]'::jsonb)
      from apps a
      left join lateral (
        -- 1) bisa dipakai & paket tertinggi; 2) bila tak ada, yang punya akses (mis. lisensi berakhir)
        select s.* from public.pi_app_sources(a.code, auth.uid()) s
         order by s.score desc, s.access desc, s.valid_until desc nulls first, s.org_name
         limit 1) b on true
     where a.status <> 'arsip');
end $$;

revoke execute on function public.my_apps_all() from public, anon;
grant execute on function public.my_apps_all() to authenticated;

-- ---------------------------------------------------------------------
-- UMG: organisasi yang dipakai = lisensi terbaik untuk UMG
-- (sebelumnya: organisasi terakhir/abjad pertama, walau lisensinya trial)
-- ---------------------------------------------------------------------
create or replace function public.umg2_pick_org(p_org uuid)
returns uuid language sql stable security definer set search_path = public as $$
  select coalesce(
    public.pi_best_org('umg', p_org),
    -- tidak ada yang aktif → perilaku lama (agar pesan "lisensi berakhir" tetap muncul)
    (select m.org_id
       from memberships m join organizations o on o.id = m.org_id
      where m.user_id = auth.uid()
        and exists (select 1 from licenses l where l.org_id = m.org_id and l.app_code = 'umg')
      order by (m.org_id = p_org) desc nulls last, o.name
      limit 1));
$$;
revoke execute on function public.umg2_pick_org(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- SPMS & Retail POS: urutan pemilihan organisasi di *_whoami
-- disisipi peringkat lisensi per aplikasi (hanya bila fungsinya ada).
-- ---------------------------------------------------------------------
do $$
declare
  r record; v_def text; v_new text;
  v_old_order constant text := 'order by (m.org_id = p_org) desc nulls last';
begin
  for r in select * from (values ('spms_whoami(uuid)', 'spms'), ('rpos_whoami(uuid)', 'rpos')) t(sig, app) loop
    if to_regprocedure('public.' || r.sig) is null then continue; end if;
    v_def := pg_get_functiondef(to_regprocedure('public.' || r.sig));
    if position('pi_app_rank' in v_def) > 0 then continue; end if;          -- sudah dipasang
    if position(v_old_order in v_def) = 0 then
      raise notice 'Lewati %: pola urutan organisasi tidak ditemukan', r.sig; continue;
    end if;
    v_new := replace(v_def, v_old_order,
      format('order by public.pi_app_rank(m.org_id, m.user_id, %L) desc, (m.org_id = p_org) desc nulls last', r.app));
    execute v_new;
    raise notice '% disesuaikan', r.sig;
  end loop;
end $$;
