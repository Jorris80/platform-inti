-- =====================================================================
-- PLATFORM INTI — PILIH ORGANISASI BERDASARKAN LISENSI TERBAIK, DI SEMUA APLIKASI
--
-- Masalah: akun B (punya organisasi sendiri, trial) ditambahkan ke organisasi A
-- (lisensi pro) dan diberi akses LangitUkur sebagai Pilot. Saat B membuka
-- LangitUkur, data A tidak muncul.
--
-- Penyebab: fungsi "siapa saya" tiap aplikasi (lu_whoami, spms_whoami,
-- rpos_whoami, …) memilih organisasi dengan urutan:
--   1) organisasi yang terakhir dipakai, 2) punya lisensi atau tidak,
--   3) organisasi yang PALING LAMA diikuti.
-- Organisasi B dan A sama-sama berlisensi (trial vs pro), jadi yang terpilih
-- organisasi B sendiri (paling lama). Akses aplikasi B di A juga tidak dicek.
--
-- Perbaikan: berkas ini memeriksa SEMUA fungsi aplikasi yang memakai pola itu
-- dan menambahkan peringkat lisensi per aplikasi di urutan pertama:
--   boleh dipakai & lisensi aktif tertinggi (enterprise > pro > basic > trial)
--   → baru kemudian organisasi terakhir dipakai, dst.
-- SawitGIS Replanting (rpl_whoami) dibungkus agar memilih organisasi dengan cara yang sama.
--
-- PERLU migrasi 20261205000001_lisensi_per_aplikasi.sql sudah dijalankan.
-- Aman dijalankan berulang. Jalankan lagi setiap kali Anda memasang /
-- memperbarui SQL sebuah aplikasi (karena itu menimpa fungsinya):
--     select public.pi_pasang_urutan_org();
-- =====================================================================

do $$ begin
  if to_regprocedure('public.pi_app_rank(uuid,uuid,text)') is null then
    raise exception 'Jalankan dulu migrasi 20261205000001_lisensi_per_aplikasi.sql, lalu jalankan berkas ini lagi.';
  end if;
end $$;

create or replace function public.pi_pasang_urutan_org()
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  f record; v_def text; v_alias text; v_app text; v_hasil jsonb := '[]'::jsonb;
  -- "order by (<alias>.org_id = p_org) desc nulls last" — alias bebas (m, mm, …)
  v_re constant text := 'order by \((\w+)\.org_id = p_org\) desc nulls last';
begin
  -- A. Fungsi yang mengurutkan organisasi dengan pola di atas
  --    (lu_whoami, spms_whoami, rpos_whoami, palm_whoami, pbr_pick_org, umg2_pick_org, …)
  for f in
    select p.oid, p.oid::regprocedure::text as nama
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.prokind = 'f'
       and p.prosrc ~ ('(' || v_re || ')|pi_app_rank\(|pi_best_org\(')
       and p.proname not in ('pi_pasang_urutan_org', 'pi_app_rank', 'pi_best_org', 'pi_app_sources')
     order by 2
  loop
    v_def := pg_get_functiondef(f.oid);
    if position('pi_app_rank' in v_def) > 0 or position('pi_best_org' in v_def) > 0 then
      v_hasil := v_hasil || jsonb_build_object('fungsi', f.nama, 'status', 'sudah');
      continue;
    end if;
    v_alias := (regexp_match(v_def, v_re))[1];
    -- kode aplikasi: has_license(x.org_id, '<kode>') atau app_code = '<kode>'
    v_app := coalesce((regexp_match(v_def, 'has_license\(\w+\.org_id,\s*''([a-z0-9_]+)''\)'))[1],
                      (regexp_match(v_def, 'app_code\s*=\s*''([a-z0-9_]+)'''))[1]);
    if v_app is null then
      v_hasil := v_hasil || jsonb_build_object('fungsi', f.nama, 'status', 'dilewati (kode aplikasi tidak ditemukan)');
      continue;
    end if;
    execute regexp_replace(v_def, v_re,
      format('order by public.pi_app_rank(%1$s.org_id, %1$s.user_id, %2$L) desc, (%1$s.org_id = p_org) desc nulls last', v_alias, v_app));
    v_hasil := v_hasil || jsonb_build_object('fungsi', f.nama, 'aplikasi', v_app, 'status', 'disesuaikan');
  end loop;

  -- B. SawitGIS Replanting: rpl_whoami memakai organisasi kiriman aplikasi apa adanya.
  --    Fungsi aslinya diganti nama menjadi rpl_whoami_dasar, lalu dibungkus:
  --    pilih dulu organisasi dengan peran Replanting + lisensi aktif tertinggi.
  if to_regprocedure('public.rpl_whoami(uuid)') is not null and to_regprocedure('public.rpl_peran_of(uuid,uuid)') is not null then
    v_def := pg_get_functiondef('public.rpl_whoami(uuid)'::regprocedure);
    if position('rpl_whoami_dasar' in v_def) > 0 then
      v_hasil := v_hasil || jsonb_build_object('fungsi', 'rpl_whoami(uuid)', 'status', 'sudah');
    else
      drop function if exists public.rpl_whoami_dasar(uuid);
      alter function public.rpl_whoami(uuid) rename to rpl_whoami_dasar;
      revoke execute on function public.rpl_whoami_dasar(uuid) from public, anon, authenticated;
      execute $f$
        create function public.rpl_whoami(p_org uuid default null) returns jsonb
        language plpgsql security definer set search_path = public as $b$
        declare v_best uuid;
        begin
          select m.org_id into v_best
            from memberships m join organizations o on o.id = m.org_id
            join licenses l on l.org_id = m.org_id and l.app_code = 'replanting'
           where m.user_id = auth.uid()
             and public.rpl_peran_of(m.org_id, m.user_id) is not null
             and l.active and (l.valid_until is null or l.valid_until >= current_date)
           order by public.pi_plan_rank(l.plan) desc, (m.org_id = p_org) desc nulls last, o.name
           limit 1;
          return public.rpl_whoami_dasar(coalesce(v_best, p_org));
        end $b$ $f$;
      revoke execute on function public.rpl_whoami(uuid) from public, anon;
      grant execute on function public.rpl_whoami(uuid) to authenticated;
      v_hasil := v_hasil || jsonb_build_object('fungsi', 'rpl_whoami(uuid)', 'aplikasi', 'replanting', 'status', 'disesuaikan');
    end if;
  end if;
  return v_hasil;
end $$;
revoke execute on function public.pi_pasang_urutan_org() from public, anon, authenticated;

-- Pasang sekarang dan tampilkan hasilnya
select jsonb_pretty(public.pi_pasang_urutan_org()) as hasil;
