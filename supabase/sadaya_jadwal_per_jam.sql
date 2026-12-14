-- =====================================================================
-- SADAYA — JADWAL PER JAM (otomasi pengingat + pembersihan harian)
-- Jalankan SEKALI di Supabase → SQL Editor, SETELAH Edge Function "sadaya" terpasang
-- dan secret SADAYA_CRON_KEY sudah diisi (lihat panduan langkah 6).
--
-- PERLU ekstensi pg_cron dan pg_net aktif: Supabase → Database → Extensions → cari "pg_cron" & "pg_net" → Enable.
-- Salin SELURUH blok sampai baris terakhir "$$);" — bila terpotong muncul galat "unterminated dollar-quoted string".
-- =====================================================================
select cron.unschedule('sadaya-per-jam') where exists (select 1 from cron.job where jobname = 'sadaya-per-jam');

select cron.schedule('sadaya-per-jam', '7 * * * *', $$
  select net.http_post(
    url := 'https://ohsjwictsgajchffrcmu.supabase.co/functions/v1/sadaya',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-key', 'ffe724c9ddadf25b946c0ef903b3e84b'),
    body := jsonb_build_object('route', 'cron'),
    timeout_milliseconds := 120000);
$$);

-- Periksa: harus muncul 1 baris "sadaya-per-jam"
select jobid, jobname, schedule, active from cron.job where jobname = 'sadaya-per-jam';
-- Riwayat jalan (setelah lewat menit ke-7 jam berikutnya):
-- select status, return_message, start_time from cron.job_run_details where jobid = (select jobid from cron.job where jobname = 'sadaya-per-jam') order by start_time desc limit 5;
