-- =====================================================================
-- UMG — Bagikan lokasi langsung (live location) ke tim (Des 2026)
-- Seperti "Share live location" WhatsApp: anggota memilih durasi
-- (15 menit / 1 jam / 8 jam); posisinya terlihat oleh anggota lain di
-- organisasi yang sama sampai waktu habis atau dihentikan.
-- Hanya posisi TERAKHIR yang disimpan (bukan riwayat perjalanan).
-- Aman dijalankan berulang.
-- =====================================================================

create table if not exists public.umg2_live_loc (
  org_id      uuid not null references public.organizations(id) on delete cascade,
  user_id     uuid not null references auth.users(id) on delete cascade,
  lon         double precision not null check (lon between -180 and 180),
  lat         double precision not null check (lat between -90 and 90),
  acc         real,
  heading     real,
  speed       real,
  updated_at  timestamptz not null default now(),
  started_at  timestamptz not null default now(),
  expires_at  timestamptz not null,
  primary key (org_id, user_id)
);
alter table public.umg2_live_loc enable row level security;   -- tanpa policy: hanya lewat fungsi di bawah

-- Mulai / perbarui posisi. p = {lon, lat, acc, heading, speed, minutes?}
-- minutes diisi saat mulai berbagi (maks. 12 jam); kosong = hanya perbarui posisi.
create or replace function public.umg2_live_share(p_org uuid, p jsonb)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare v_org uuid := public.umg2_pick_org(p_org); v_min int := nullif(p->>'minutes', '')::int;
  v_lon double precision := (p->>'lon')::double precision; v_lat double precision := (p->>'lat')::double precision; r umg2_live_loc;
begin
  if v_org is null or public.umg2_role(v_org) is null then perform public.umg2_fail('NO_ORG', 'Akun belum terdaftar / dinonaktifkan di organisasi UMG.'); end if;
  if v_lon is null or v_lat is null or v_lon not between -180 and 180 or v_lat not between -90 and 90 then
    perform public.umg2_fail('VALIDATION', 'Koordinat tidak valid.'); end if;
  if v_min is not null and (v_min < 1 or v_min > 720) then perform public.umg2_fail('VALIDATION', 'Durasi 1–720 menit.'); end if;
  if v_min is null then
    update umg2_live_loc set lon = v_lon, lat = v_lat, acc = (p->>'acc')::real, heading = (p->>'heading')::real, speed = (p->>'speed')::real, updated_at = now()
     where org_id = v_org and user_id = auth.uid() and expires_at > now() returning * into r;
    if r.user_id is null then return jsonb_build_object('active', false); end if;   -- waktu berbagi sudah habis
  else
    insert into umg2_live_loc (org_id, user_id, lon, lat, acc, heading, speed, updated_at, started_at, expires_at)
    values (v_org, auth.uid(), v_lon, v_lat, (p->>'acc')::real, (p->>'heading')::real, (p->>'speed')::real, now(), now(), now() + make_interval(mins => v_min))
    on conflict (org_id, user_id) do update set lon = excluded.lon, lat = excluded.lat, acc = excluded.acc, heading = excluded.heading,
      speed = excluded.speed, updated_at = now(), started_at = now(), expires_at = excluded.expires_at
    returning * into r;
    perform public.umg2_event(v_org, 'live.start', 'user', auth.uid()::text, jsonb_build_object('minutes', v_min));
  end if;
  return jsonb_build_object('active', true, 'expires_at', r.expires_at, 'updated_at', r.updated_at);
end $$;

create or replace function public.umg2_live_stop(p_org uuid default null)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare v_org uuid := public.umg2_pick_org(p_org); n int;
begin
  delete from umg2_live_loc where org_id = v_org and user_id = auth.uid();
  get diagnostics n = row_count;
  if n > 0 then perform public.umg2_event(v_org, 'live.stop', 'user', auth.uid()::text, '{}'::jsonb); end if;
  return jsonb_build_object('stopped', n > 0);
end $$;

-- Daftar anggota yang sedang berbagi (hanya anggota aktif organisasi yang sama)
create or replace function public.umg2_live_list(p_org uuid default null)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare v_org uuid := public.umg2_pick_org(p_org);
begin
  if v_org is null or public.umg2_role(v_org) is null then perform public.umg2_fail('NO_ORG', 'Akun belum terdaftar / dinonaktifkan di organisasi UMG.'); end if;
  delete from umg2_live_loc where org_id = v_org and expires_at < now() - interval '1 day';   -- bersih-bersih
  return (select coalesce(jsonb_agg(jsonb_build_object(
      'user_id', l.user_id, 'name', coalesce(nullif(pr.full_name, ''), split_part(pr.email, '@', 1), '-'), 'photo', coalesce(pr.avatar_url, ''),
      'role', public.umg2_role_of(v_org, l.user_id),
      'lon', l.lon, 'lat', l.lat, 'acc', l.acc, 'heading', l.heading, 'speed', l.speed,
      'updated_at', l.updated_at, 'expires_at', l.expires_at, 'me', l.user_id = auth.uid()) order by l.updated_at desc), '[]'::jsonb)
    from umg2_live_loc l left join profiles pr on pr.id = l.user_id
   where l.org_id = v_org and l.expires_at > now() and public.umg2_role_of(v_org, l.user_id) is not null
     and coalesce((select status from umg2_members um where um.org_id = v_org and um.user_id = l.user_id), 'active') = 'active');
end $$;

revoke all on function public.umg2_live_share(uuid, jsonb) from public, anon;
revoke all on function public.umg2_live_stop(uuid) from public, anon;
revoke all on function public.umg2_live_list(uuid) from public, anon;
grant execute on function public.umg2_live_share(uuid, jsonb) to authenticated;
grant execute on function public.umg2_live_stop(uuid) to authenticated;
grant execute on function public.umg2_live_list(uuid) to authenticated;
