-- =====================================================================
-- PLATFORM INTI — SETIAP AKUN OTOMATIS PUNYA ORGANISASI PRIBADI (TRIAL)
--
-- Masalah: pengguna baru mendaftar, lalu SEBELUM ia membuat organisasinya
-- sendiri, akun A sudah menambahkannya sebagai editor UMG. Saat login,
-- layar "Buat organisasi" tidak muncul lagi (ia sudah punya organisasi A),
-- sehingga ia tidak pernah mendapat masa coba. Aplikasi selain UMG pun
-- tampil "Belum berlangganan".
--
-- Perbaikan:
--   1. Setiap akun yang baru mendaftar otomatis dibuatkan organisasi pribadi
--      (ia Owner) + lisensi trial semua aplikasi aktif — sama seperti tombol
--      "Buat organisasi". Nama bisa diganti kemudian di menu Organisasi.
--   2. Akun yang SUDAH ada tetapi belum menjadi Owner di organisasi mana pun
--      dibuatkan juga sekarang (sekali jalan).
-- Pendaftaran tidak akan pernah gagal karena langkah ini.
-- Aman dijalankan berulang.
-- =====================================================================

create or replace function public.pi_buat_org_pribadi(p_uid uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_org uuid; v_nama text; v_slug text;
begin
  -- sudah Owner di suatu organisasi → tidak perlu
  if exists (select 1 from memberships where user_id = p_uid and role = 'owner') then return null; end if;
  select coalesce(nullif(btrim(full_name), ''), split_part(email, '@', 1)) into v_nama from profiles where id = p_uid;
  if v_nama is null then return null; end if;
  v_nama := left('Organisasi ' || v_nama, 120);
  v_slug := 'org-' || substr(replace(p_uid::text, '-', ''), 1, 12);
  while exists (select 1 from organizations where slug = v_slug) loop
    v_slug := 'org-' || substr(md5(random()::text), 1, 12);
  end loop;

  insert into organizations (name, slug, settings)
  values (v_nama, v_slug, jsonb_build_object('app_title', v_nama, 'pribadi', true))
  returning id into v_org;
  insert into memberships (org_id, user_id, role) values (v_org, p_uid, 'owner');
  insert into licenses (org_id, app_code, plan, valid_until)
  select v_org, code, 'trial', current_date + coalesce(default_trial_days, 30)
    from apps where status = 'aktif'
  on conflict (org_id, app_code) do nothing;
  return v_org;
end $$;
revoke execute on function public.pi_buat_org_pribadi(uuid) from public, anon, authenticated;

-- 1. Otomatis saat profil akun baru dibuat (setelah pendaftaran)
create or replace function public.pi_profil_baru()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  begin
    perform public.pi_buat_org_pribadi(new.id);
  exception when others then
    raise warning 'Organisasi pribadi gagal dibuat untuk %: %', new.email, sqlerrm;  -- pendaftaran tetap jalan
  end;
  return new;
end $$;
drop trigger if exists pi_profil_baru on public.profiles;
create trigger pi_profil_baru after insert on public.profiles
  for each row execute function public.pi_profil_baru();

-- 2. Sekali jalan untuk akun lama yang belum punya organisasi sendiri
do $$
declare r record; n int := 0;
begin
  for r in select p.id from profiles p
            where not exists (select 1 from memberships m where m.user_id = p.id and m.role = 'owner')
  loop
    if public.pi_buat_org_pribadi(r.id) is not null then n := n + 1; end if;
  end loop;
  raise notice 'Organisasi pribadi dibuat untuk % akun', n;
end $$;

-- Hasil: akun yang baru saja dibuatkan
select p.email, o.name as organisasi_pribadi,
       (select count(*) from licenses l where l.org_id = o.id) as jumlah_trial
  from organizations o
  join memberships m on m.org_id = o.id and m.role = 'owner'
  join profiles p on p.id = m.user_id
 where (o.settings ->> 'pribadi')::boolean is true
   and o.created_at > now() - interval '5 minutes'
 order by p.email;
