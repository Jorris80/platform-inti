-- RETAIL POS — TAHAP 2b (versi Tahap 3): menyimpan data lewat rpos_apply / rpos_apply_srv

-- ===================== BAGIAN A · TAHAP 2b (diperbarui) =====================

do $$ begin
  if to_regprocedure('public.rpos_whoami(uuid)') is null then
    raise exception 'Tahap 2a Retail POS belum terpasang. Jalankan dulu 3_rpos_tahap2a_baca.sql (20261204000003_rpos_tahap2a_baca.sql).';
  end if;
end $$;

-- ---------------------------------------------------------------------
-- 1. Versi baris (rv) + waktu ubah terakhir (imported_at) di setiap tabel data
-- ---------------------------------------------------------------------
alter table public.rpos_entities add column if not exists outlet_col text;
update public.rpos_entities set outlet_col = case
  when ent in ('Transfers', 'TransferItems') then 'TRF'
  when ent in ('Promos', 'Stock', 'StockLedger', 'Shifts', 'CashMoves', 'Sales', 'SaleItems', 'Returns', 'POs', 'POItems',
               'Opnames', 'OpnameItems', 'Journals', 'Debts', 'DebtPays', 'ShopOrders', 'AuditLog') then 'outlet_id'
  else null end;

create or replace function public.rpos_rv_trg() returns trigger language plpgsql as $$
begin
  if tg_op = 'UPDATE' then new.rv := coalesce(old.rv, 0) + 1; else new.rv := 1; end if;
  new.imported_at := clock_timestamp();
  return new;
end $$;

do $$ declare e record; begin
  for e in select tbl from public.rpos_entities loop
    execute format('alter table public.%I add column if not exists rv bigint not null default 1', e.tbl);
    execute format('drop trigger if exists rpos_rv on public.%I', e.tbl);
    execute format('create trigger rpos_rv before insert or update on public.%I for each row execute function public.rpos_rv_trg()', e.tbl);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- 1b. Izin BACA tambahan yang dibutuhkan aturan bisnis saat menyimpan
--     (aplikasi harus melihat data yang akan ia ubah, mis. penomoran dokumen saat kasir menjual)
-- ---------------------------------------------------------------------
drop policy if exists rpos_counters_sel on public.rpos_counters;
create policy rpos_counters_sel on public.rpos_counters for select to authenticated using (public.is_member(org_id));
drop policy if exists rpos_journals_sel on public.rpos_journals;
create policy rpos_journals_sel on public.rpos_journals for select to authenticated
  using (public.rpos_chk((select public.rpos_ctx()), org_id, outlet_id, array['finance.view', 'debt.manage']));
drop policy if exists rpos_shop_affiliates_sel on public.rpos_shop_affiliates;
create policy rpos_shop_affiliates_sel on public.rpos_shop_affiliates for select to authenticated
  using (public.rpos_chk((select public.rpos_ctx()), org_id, null, array['shop.manage', 'shop.fulfil']));
drop policy if exists rpos_shop_chats_sel on public.rpos_shop_chats;
create policy rpos_shop_chats_sel on public.rpos_shop_chats for select to authenticated
  using (public.rpos_chk((select public.rpos_ctx()), org_id, null, array['shop.chat', 'shop.manage', 'shop.fulfil']));

-- ---------------------------------------------------------------------
-- 2. Daftar aksi tulis: izin utama (salah satu), fitur paket, tabel yang boleh ditulis
-- ---------------------------------------------------------------------
create table if not exists public.rpos_actions (
  action   text primary key,
  perms    text[] not null,
  feature  text,
  tables   text[] not null,
  del      text[] not null default '{}'
);
alter table public.rpos_actions add column if not exists srv boolean not null default false;
alter table public.rpos_actions enable row level security;
revoke all on public.rpos_actions from anon, authenticated;

delete from public.rpos_actions;
insert into public.rpos_actions (action, perms, feature, tables, del, srv)
select action, perms::text[], feature, tables::text[], del::text[], false from (values
  -- antrean kasir (sinkron offline), satu operasi = satu transaksi
  ('sync:sale',        '{pos.sell}', null, '{Sales,SaleItems,Stock,StockLedger,Shifts,Counters,Customers,Debts,Journals}', '{}'),
  ('sync:shift.open',  '{pos.sell}', null, '{Shifts}', '{}'),
  ('sync:cash.move',   '{pos.sell}', null, '{CashMoves,Shifts,Journals}', '{}'),
  ('sync:shift.close', '{pos.sell,shift.force}', null, '{Shifts,Journals}', '{}'),
  ('sync:customer',    '{customer.manage,pos.sell}', 'member', '{Customers}', '{}'),
  ('sync:debt.pay',    '{ar.collect,debt.manage}', 'debt', '{Debts,DebtPays,CashMoves,Counters,Shifts,Journals,Customers}', '{}'),
  -- data induk
  ('customers.save',   '{customer.manage}', 'member', '{Customers}', '{}'),
  ('suppliers.save',   '{po.manage}', null, '{Suppliers}', '{}'),
  ('categories.save',  '{catalog.manage}', null, '{Categories}', '{}'),
  ('products.save',    '{catalog.manage}', null, '{Products,Stock,StockLedger,Journals,Counters}', '{}'),
  ('products.import',  '{catalog.manage}', null, '{Products,Categories,Stock,StockLedger,Journals,Counters}', '{}'),
  ('promos.save',      '{promo.manage}', 'promo', '{Promos}', '{}'),
  ('outlets.save',     '{org.manage}', null, '{Outlets,Counters}', '{}'),
  -- stok & pembelian
  ('stock.receive',    '{stock.receive}', null, '{Stock,StockLedger,Products,Counters,Debts,DebtPays,Journals}', '{}'),
  ('stock.adjust',     '{stock.adjust}', null, '{Stock,StockLedger,Journals,Counters}', '{}'),
  ('opname.create',    '{stock.count}', 'opname', '{Opnames,OpnameItems,Counters}', '{}'),
  ('opname.save',      '{stock.count}', 'opname', '{Opnames,OpnameItems}', '{}'),
  ('opname.approve',   '{stock.approve}', 'opname', '{Opnames,OpnameItems,Stock,StockLedger,Journals,Counters}', '{}'),
  ('transfer.create',  '{transfer.request}', 'transfer', '{Transfers,TransferItems,Counters}', '{}'),
  ('transfer.action',  '{transfer.request,transfer.approve,stock.receive}', 'transfer', '{Transfers,TransferItems,Stock,StockLedger,Journals,Counters}', '{}'),
  ('po.create',        '{po.manage}', 'po', '{POs,POItems,Counters}', '{}'),
  ('po.action',        '{po.manage,po.approve,stock.receive}', 'po', '{POs,POItems,Products,Stock,StockLedger,Counters,Debts,DebtPays,Journals}', '{}'),
  -- penjualan
  ('sales.void',       '{sales.void}', null, '{Sales,SaleItems,Returns,Stock,StockLedger,Shifts,Counters,Journals,Customers,Debts,DebtPays}', '{}'),
  ('sales.return',     '{sales.void}', null, '{Sales,SaleItems,Returns,Stock,StockLedger,Shifts,Counters,Journals,Customers,Debts,DebtPays,CashMoves}', '{}'),
  -- hutang & piutang
  ('debt.pay',         '{ar.collect,debt.manage}', 'debt', '{Debts,DebtPays,CashMoves,Counters,Shifts,Journals,Customers}', '{}'),
  ('debt.manual',      '{debt.manage}', 'debt', '{Debts,Counters,Journals}', '{}'),
  ('debt.adjust',      '{debt.manage}', 'debt', '{Debts,DebtPays,Journals,Counters}', '{}'),
  ('debt.payDate',     '{debt.manage}', 'debt', '{Debts,DebtPays,Journals}', '{}'),
  -- toko online (bagian admin; tanpa layanan luar)
  ('shop.action',      '{shop.fulfil,shop.manage}', 'shop', '{ShopOrders,Sales,SaleItems,Returns,Stock,StockLedger,Counters,Customers,Journals,ShopAffiliates,ShopVouchers,Debts,DebtPays}', '{}'),
  ('shop.ticketAction','{shop.manage}', 'shop', '{ShopTickets,ShopChats,ShopOrders,Sales,SaleItems,Returns,Stock,StockLedger,Counters,Customers,Journals}', '{}'),
  ('shop.chat',        '{shop.chat}', 'shop', '{ShopChats}', '{}'),
  ('shop.voucherSave', '{shop.manage}', 'shop', '{ShopVouchers}', '{}'),
  ('shop.affSave',     '{shop.manage}', 'shop', '{ShopAffiliates}', '{}'),
  ('shop.affPay',      '{shop.manage}', 'shop', '{ShopAffiliates,Journals}', '{}'),
  ('shop.reviews',     '{shop.manage,shop.view}', 'shop', '{ShopReviews}', '{}'),
  ('mp.skuSave',       '{market.manage}', 'marketplace', '{ShopSkuMap}', '{ShopSkuMap}'),
  -- pengaturan toko (Tahap 2c)
  ('settings.save',    '{settings.manage}', null, '{Settings}', '{}'),
  ('shop.settings',    '{settings.manage}', 'shop', '{Settings}', '{}'),
  -- catatan audit saja (otorisasi PIN, catatan manual, akses ditolak)
  ('pin.verify',       '{pos.sell,pos.approve,sales.void,stock.adjust,customer.manage,ar.collect,shop.fulfil}', null, '{}', '{}'),
  ('audit.note',       '{audit.view}', null, '{}', '{}'),
  -- Tahap 3: foto & lampiran (Supabase Storage)
  ('photos.save',      '{catalog.manage}', null, '{Photos,Products}', '{Photos}'),
  ('outlets.photoSave','{org.manage}', null, '{OutletPhotos}', '{}'),
  ('outlets.photoDelete','{org.manage}', null, '{OutletPhotos}', '{OutletPhotos}'),
  ('outlets.photoOrder','{org.manage}', null, '{OutletPhotos}', '{}'),
  ('attach.save',      '{ar.collect,debt.manage,shop.manage}', null, '{Attachments}', '{}'),
  ('shop.order',       '{shop.view,shop.fulfil,shop.manage}', 'shop', '{ShopChats}', '{}'),   -- membuka pesanan menandai chat pembeli terbaca
  ('sync:attach',      '{ar.collect,debt.manage,shop.manage}', null, '{Attachments}', '{}'),
  ('attach.delete',    '{ar.collect,debt.manage,shop.manage}', null, '{Attachments}', '{Attachments}'),
  -- Tahap 3: layanan luar (dijalankan Edge Function atas nama pengguna yang login)
  ('report.sendWa',    '{report.sales}', 'wa', '{}', '{}'),
  ('mp.save',          '{market.manage}', 'marketplace', '{Settings}', '{}'),
  ('mp.auth',          '{market.manage}', 'marketplace', '{Settings}', '{}'),
  ('mp.import',        '{shop.manage}', 'marketplace', '{ShopOrders,Sales,SaleItems,Returns,Stock,StockLedger,Counters,Journals,Customers,Settings}', '{}'),
  ('mp.sync',          '{shop.manage}', 'marketplace', '{ShopOrders,Sales,SaleItems,Returns,Stock,StockLedger,Counters,Journals,Customers,Settings}', '{}')
) v(action, perms, feature, tables, del);

-- Tahap 3: toko online publik & tugas terjadwal — HANYA lewat rpos_apply_srv (Edge Function)
insert into public.rpos_actions (action, perms, feature, tables, del, srv) values
  ('pub.checkout', '{}', 'shop', '{ShopOrders,Customers,Counters,ShopVouchers,ShopAffiliates,ShopChats,Stock,StockLedger}', '{}', true),
  ('pub.order',    '{}', 'shop', '{ShopOrders,ShopChats,Customers,Counters,Stock,StockLedger,Journals,Sales,SaleItems,ShopVouchers,ShopAffiliates}', '{}', true),
  ('pub.cancel',   '{}', 'shop', '{ShopOrders,ShopChats,Stock,StockLedger,ShopVouchers,ShopAffiliates}', '{}', true),
  ('pub.payProof', '{}', 'shop', '{ShopOrders,Attachments,ShopChats}', '{}', true),
  ('pub.chat',     '{}', 'shop', '{ShopChats}', '{}', true),
  ('pub.ticket',   '{}', 'shop', '{ShopTickets,ShopChats,Attachments,Counters}', '{}', true),
  ('pub.review',   '{}', 'shop', '{ShopReviews}', '{}', true),
  ('pub.aff',      '{}', 'shop', '{ShopAffiliates}', '{}', true),
  ('pub.other',    '{}', 'shop', '{ShopOrders,ShopChats,Customers,Counters,ShopVouchers,ShopAffiliates}', '{}', true),
  ('job.daily',    '{}', null, '{Settings}', '{}', true),
  ('job.shop',     '{}', null, '{ShopOrders,ShopChats,Customers,Counters,Stock,StockLedger,Journals,Sales,SaleItems,Returns,ShopVouchers,ShopAffiliates,Settings}', '{}', true);

-- ---------------------------------------------------------------------
-- 3. Anti-dobel, kepala rantai audit, "sudah memakai Supabase", percobaan PIN
-- ---------------------------------------------------------------------
create table if not exists public.rpos_sync_ops (
  user_id     uuid not null,
  op_id       text not null check (length(op_id) between 4 and 80),
  org_id      uuid not null references public.organizations(id) on delete cascade,
  action      text,
  result      jsonb,
  created_at  timestamptz not null default now(),
  primary key (user_id, op_id)
);
create index if not exists rpos_sync_ops_org on public.rpos_sync_ops(org_id, created_at);
alter table public.rpos_sync_ops enable row level security;
revoke all on public.rpos_sync_ops from anon, authenticated;

create table if not exists public.rpos_audit_head (
  org_id  uuid primary key references public.organizations(id) on delete cascade,
  hash    text not null,
  n       bigint not null default 0
);
alter table public.rpos_audit_head enable row level security;
revoke all on public.rpos_audit_head from anon, authenticated;

create table if not exists public.rpos_live (
  org_id  uuid primary key references public.organizations(id) on delete cascade,
  since   timestamptz not null default now(),
  by_user uuid
);
alter table public.rpos_live enable row level security;
revoke all on public.rpos_live from anon, authenticated;

create table if not exists public.rpos_pin_attempts (
  user_id uuid not null,
  org_id  uuid not null,
  at      timestamptz not null default now(),
  ok      boolean not null
);
create index if not exists rpos_pin_attempts_u on public.rpos_pin_attempts(user_id, at);
alter table public.rpos_pin_attempts enable row level security;
revoke all on public.rpos_pin_attempts from anon, authenticated;

-- Setelah organisasi memakai Supabase untuk transaksi, memindah ulang dari Google Sheets
-- akan MENIMPA transaksi baru → token impor ditolak (bisa dibuka lagi oleh pemilik platform).
create or replace function public.rpos_import_token(p_org uuid, p_hours int default 48)
returns text language plpgsql security definer set search_path = public, extensions as $$
declare v_tok text; v_since timestamptz;
begin
  if not exists (select 1 from organizations where id = p_org) then
    raise exception 'ORG_ID % tidak ditemukan. Lihat daftar: select id, name from organizations;', p_org;
  end if;
  select since into v_since from rpos_live where org_id = p_org;
  if v_since is not null then
    raise exception 'Organisasi ini sudah berjualan di Retail POS versi Supabase sejak %. Memindah ulang dari Google Sheets akan menimpa transaksi baru. Bila memang yakin (mis. mengulang uji coba): select public.rpos_live_reset(''%'');', to_char(v_since, 'YYYY-MM-DD HH24:MI'), p_org;
  end if;
  v_tok := 'rposimp_' || encode(extensions.gen_random_bytes(24), 'hex');
  insert into rpos_import_tokens (token_hash, org_id, expires_at)
  values (encode(extensions.digest(v_tok, 'sha256'), 'hex'), p_org, now() + make_interval(hours => greatest(1, least(p_hours, 168))));
  return v_tok;
end $$;
revoke execute on function public.rpos_import_token(uuid, int) from public, anon, authenticated;

create or replace function public.rpos_live_reset(p_org uuid)
returns text language sql security definer set search_path = public as $$
  delete from rpos_live where org_id = p_org;
  select 'Penanda dihapus. Token impor bisa dibuat lagi untuk organisasi ini.'::text;
$$;
revoke execute on function public.rpos_live_reset(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 4. PIN supervisor (dicocokkan di server)
-- ---------------------------------------------------------------------
create or replace function public.rpos_pin_check(p_org uuid, p_pin text, p_outlet text default null)
returns jsonb language plpgsql volatile security definer set search_path = public, extensions as $$
declare v_uid uuid := auth.uid(); r record; v_fail int;
begin
  if v_uid is null then raise exception 'Sesi berakhir. Silakan login kembali.' using hint = 'UNAUTHENTICATED'; end if;
  if not public.is_member(p_org) then raise exception 'Bukan anggota organisasi ini.' using hint = 'FORBIDDEN'; end if;
  if coalesce(p_pin, '') !~ '^\d{4,8}$' then return null; end if;
  select count(*) into v_fail from rpos_pin_attempts where user_id = v_uid and not ok and at > now() - interval '5 minutes';
  if v_fail >= 5 then raise exception 'Terlalu banyak PIN salah. Tunggu 5 menit.' using hint = 'RATE_LIMIT'; end if;
  for r in
    select x.legacy_id,
           coalesce(nullif(lu.full_name, ''), nullif(pr.full_name, ''), lu.username, split_part(pr.email, '@', 1)) as name,
           coalesce(s.role, case when m.user_id is not null then public.rpos_default_role(m.role) end, lu.role) as role,
           case when s.user_id is not null then s.outlet_ids
                when lu.outlet_ids is null or lu.outlet_ids in ('', '*') then null
                else string_to_array(replace(lu.outlet_ids, ' ', ''), ',') end as outlets,
           x.salt, x.pin_hash, (lu.linked_user is null or m.user_id is not null) as still_member,
           coalesce(lu.active, true) or s.user_id is not null as active
      from rpos_pins x
      left join rpos_legacy_users lu on lu.org_id = x.org_id and lu.id = x.legacy_id
      left join rpos_members s on s.org_id = x.org_id and (s.legacy_user_id = x.legacy_id or s.user_id = x.user_id)
      left join memberships m on m.org_id = x.org_id and m.user_id = coalesce(s.user_id, lu.linked_user)
      left join profiles pr on pr.id = m.user_id
     where x.org_id = p_org
  loop
    continue when not r.still_member or not r.active;
    continue when not exists (select 1 from rpos_roles ro where ro.role = r.role and ro.approver);
    continue when p_outlet is not null and p_outlet <> '' and r.outlets is not null
                  and not exists (select 1 from rpos_roles ro where ro.role = r.role and ro.all_outlets)
                  and not (p_outlet = any (r.outlets));
    if public.rpos_hash_pass(p_pin, r.salt || ':pin') = r.pin_hash then
      insert into rpos_pin_attempts (user_id, org_id, ok) values (v_uid, p_org, true);
      return jsonb_build_object('id', r.legacy_id, 'fullName', r.name, 'role', r.role, 'outletIds', coalesce(array_to_string(r.outlets, ','), '*'));
    end if;
  end loop;
  insert into rpos_pin_attempts (user_id, org_id, ok) values (v_uid, p_org, false);
  return null;
end $$;
revoke execute on function public.rpos_pin_check(uuid, text, text) from public, anon;
grant execute on function public.rpos_pin_check(uuid, text, text) to authenticated;

-- ---------------------------------------------------------------------
-- 5. rpos_apply: tulis satu paket perubahan satu aksi
--   p_ops: [{t:'ins', e:'Sales', row:{…bentuk GAS…}}, {t:'upd', e:'Stock', k:{outlet_id,product_id}, rv:3, row:{…}},
--           {t:'del', e:'ShopSkuMap', k:{id}, rv:1}, {t:'audit', row:{…}}]
-- ---------------------------------------------------------------------
-- satu catatan log audit; rantai hash (prevHash → hash) disusun di sini, berurutan per organisasi
create or replace function public.rpos_audit_append(p_org uuid, r jsonb)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare v_head text; v_hash text; v_amt text; v_row jsonb; v_cols text;
begin
  insert into rpos_audit_head (org_id, hash, n)
  select p_org, coalesce((select l.hash from rpos_audit_log l where l.org_id = p_org
                            and not exists (select 1 from rpos_audit_log b where b.org_id = l.org_id and b.prev_hash = l.hash)
                          order by l.ts desc nulls last limit 1), 'GENESIS'), 0
  on conflict (org_id) do nothing;
  select hash into v_head from rpos_audit_head where org_id = p_org for update;
  if coalesce(r ->> 'id', '') = '' or coalesce(r ->> 'ts', '') = '' then raise exception 'Catatan audit tidak lengkap.' using hint = 'VALIDATION'; end if;
  v_amt := case when jsonb_typeof(r -> 'amount') = 'number' then r ->> 'amount' else '0' end;
  v_hash := encode(extensions.digest(convert_to(array_to_string(array[v_head, r ->> 'id', r ->> 'ts',
              coalesce(r ->> 'category', ''), coalesce(r ->> 'severity', ''), coalesce(r ->> 'action', ''), coalesce(r ->> 'actor', ''),
              coalesce(r ->> 'role', ''), coalesce(r ->> 'outletId', ''), coalesce(r ->> 'target', ''), coalesce(r ->> 'description', ''),
              v_amt, coalesce(r ->> 'meta', '')], '|'), 'UTF8'), 'sha256'), 'hex');
  r := r || jsonb_build_object('prevHash', v_head, 'hash', v_hash);
  select jsonb_object_agg(f.col, public.rpos_clean(f.typ, r -> f.src)) into v_row
    from rpos_fields f where f.ent = 'AuditLog' and r ? f.src and f.src not like '\_%';
  v_row := v_row || jsonb_build_object('org_id', p_org);
  select string_agg(format('%I', k), ', ') into v_cols from jsonb_object_keys(v_row) k;
  execute format('insert into public.rpos_audit_log (%s) select %s from jsonb_populate_record(null::public.rpos_audit_log, $1)', v_cols, v_cols) using v_row;
  update rpos_audit_head set hash = v_hash, n = n + 1 where org_id = p_org;
  return jsonb_build_object('id', r ->> 'id', 'prevHash', v_head, 'hash', v_hash);
end $$;
revoke execute on function public.rpos_audit_append(uuid, jsonb) from public, anon, authenticated;

create or replace function public.rpos_row_scope_ok(p_ctx jsonb, p_org uuid, p_oc text, p_row jsonb, p_perms text[])
returns boolean language sql immutable as $$
  select case
    when p_ctx is null or p_oc is null then true          -- dijalankan server (toko online / tugas terjadwal): cakupan outlet tidak berlaku
    when p_oc = 'TRF' then public.rpos_chk(p_ctx, p_org, p_row ->> 'from_outlet', p_perms, true)
                        or public.rpos_chk(p_ctx, p_org, p_row ->> 'to_outlet', p_perms, true)
    else public.rpos_chk(p_ctx, p_org, nullif(p_row ->> p_oc, ''), p_perms, true) end;
$$;

-- inti penulisan (tidak bisa dipanggil langsung): p_srv = dijalankan Edge Function "rpos" dengan kunci server
create or replace function public.rpos_apply_x(p_org uuid, p_action text, p_ops jsonb, p_op_id text, p_result jsonb, p_srv boolean)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare
  v_uid uuid := auth.uid(); v_ctx jsonb; c jsonb; a record; e record; o jsonb; v_t text; v_ent text; r jsonb; v_row jsonb;
  v_prev jsonb; v_k jsonb; v_rv bigint; v_cols text; v_set text; v_where text; v_wt text; v_line int; v_ret jsonb; v_bad text;
  v_out jsonb := '[]'::jsonb; v_aud jsonb := '[]'::jsonb; v_i int := -1; v_lic jsonb;
  v_jids text[] := '{}'; v_bal record; v_key text; v_val text;
begin
  if p_srv then
    v_uid := '00000000-0000-0000-0000-000000000000';
  else
    if v_uid is null then raise exception 'Sesi berakhir. Silakan login kembali.' using hint = 'UNAUTHENTICATED'; end if;
    v_ctx := public.rpos_ctx(); c := v_ctx -> (p_org::text);
    if c is null then raise exception 'Bukan anggota organisasi ini.' using hint = 'FORBIDDEN'; end if;
  end if;
  if jsonb_typeof(p_ops) <> 'array' or jsonb_array_length(p_ops) = 0 then raise exception 'Tidak ada perubahan.' using hint = 'VALIDATION'; end if;
  if jsonb_array_length(p_ops) > 5000 then raise exception 'Terlalu banyak perubahan dalam satu aksi (maks 5000).' using hint = 'VALIDATION'; end if;

  if p_op_id is not null then
    select result into v_prev from rpos_sync_ops where user_id = v_uid and op_id = p_op_id;
    if found then return jsonb_build_object('ok', true, 'dup', true, 'result', v_prev); end if;
  end if;

  if (p_srv and not coalesce((public.rpos_license(p_org) ->> 'active')::boolean, false))
     or (not p_srv and not coalesce((c ->> 'l')::boolean, false)) then
    raise exception 'Lisensi Retail POS organisasi ini tidak aktif / sudah berakhir. Data tetap bisa dilihat, tetapi tidak bisa diubah.' using hint = 'READ_ONLY';
  end if;
  select * into a from rpos_actions where action = p_action;
  if not found then raise exception 'Aksi tulis tidak dikenal: %', p_action using hint = 'VALIDATION'; end if;
  if p_srv <> coalesce(a.srv, false) then
    raise exception 'Aksi % tidak boleh dijalankan dengan cara ini.', p_action using hint = 'FORBIDDEN';
  end if;
  if not p_srv and not ((c -> 'p') ?| a.perms) then
    raise exception 'Akses ditolak: peran % tidak memiliki izin untuk %.', c ->> 'r', p_action using hint = 'FORBIDDEN';
  end if;
  if a.feature is not null then
    v_lic := public.rpos_license(p_org);
    if not coalesce((v_lic -> 'features') ? a.feature, false) then
      raise exception 'Fitur "%" tidak tersedia pada paket %.', a.feature, coalesce(v_lic ->> 'label', '-') using hint = 'FORBIDDEN';
    end if;
  end if;

  for o in select * from jsonb_array_elements(p_ops) loop
    v_i := v_i + 1;
    v_t := o ->> 't'; v_ent := o ->> 'e'; r := coalesce(o -> 'row', '{}'::jsonb);

    -- ---------------- catatan audit: rantai hash disusun di server
    if v_t = 'audit' then
      v_ret := public.rpos_audit_append(p_org, r);
      v_aud := v_aud || jsonb_build_array(v_ret || jsonb_build_object('i', v_i));
      continue;
    end if;

    -- ---------------- pengaturan toko (Tahap 2c): kunci rahasia ke brankas, lainnya ke rpos_settings
    if v_t = 'set' then
      if not ('Settings' = any (a.tables)) then
        raise exception 'Aksi % tidak boleh mengubah pengaturan.', p_action using hint = 'FORBIDDEN';
      end if;
      v_key := o ->> 'key';
      if coalesce(v_key, '') !~ '^[A-Za-z][A-Za-z0-9_]{1,60}$' or v_key in ('licenseKey', 'installDate') then
        raise exception 'Pengaturan "%" tidak boleh diubah dari aplikasi.', v_key using hint = 'VALIDATION';
      end if;
      v_val := case jsonb_typeof(o -> 'value') when 'string' then o ->> 'value' when 'null' then '' when null then '' else (o -> 'value')::text end;
      if length(v_val) > 500000 then raise exception 'Nilai pengaturan % terlalu besar.', v_key using hint = 'VALIDATION'; end if;
      if v_key in ('fonnteToken', 'biteshipKey', 'midtransServerKey') then
        insert into rpos_secrets (org_id, key, value, updated_at) values (p_org, v_key, v_val, now())
        on conflict (org_id, key) do update set value = excluded.value, updated_at = now();
      else
        insert into rpos_settings (org_id, key, value, updated_at) values (p_org, v_key, v_val, now())
        on conflict (org_id, key) do update set value = excluded.value, updated_at = now();
      end if;
      v_out := v_out || jsonb_build_array(jsonb_build_object('i', v_i, 'key', v_key));
      continue;
    end if;

    select * into e from rpos_entities where ent = v_ent;
    if not found then raise exception 'Data tidak dikenal: %', v_ent using hint = 'VALIDATION'; end if;
    if v_ent = 'AuditLog' then raise exception 'Log audit hanya bisa ditambah.' using hint = 'FORBIDDEN'; end if;
    if not (v_ent = any (a.tables)) or (v_t = 'del' and not (v_ent = any (a.del))) then
      raise exception 'Aksi % tidak boleh % data %.', p_action, case v_t when 'del' then 'menghapus' else 'mengubah' end, v_ent using hint = 'FORBIDDEN';
    end if;

    -- bentuk baris bersih (kolom Sheets → kolom Supabase), tanpa kolom bantu
    select jsonb_object_agg(f.col, public.rpos_clean(f.typ, r -> f.src)) into v_row
      from rpos_fields f where f.ent = v_ent and r ? f.src and f.src not like '\_%';
    v_row := coalesce(v_row, '{}'::jsonb);
    select string_agg(key, ', ') into v_bad from jsonb_each_text(v_row) where value = '#NILAI_GAGAL';
    if v_bad is not null then raise exception 'Nilai tidak valid pada data % (kolom %).', v_ent, v_bad using hint = 'VALIDATION'; end if;
    v_row := v_row - 'org_id' - 'rv' - 'imported_at' - 'src_row';

    if v_t = 'ins' then
      if 'line_no' = any (e.keys) then   -- rincian: nomor baris berikutnya untuk induknya
        execute format('select coalesce(max(line_no), 0) + 1 from public.%I where org_id = $1 and %I = $2', e.tbl, e.keys[1])
          into v_line using p_org, v_row ->> e.keys[1];
        v_row := v_row || jsonb_build_object('line_no', v_line);
      end if;
      if exists (select 1 from unnest(e.keys) k where coalesce(v_row ->> k, '') = '') then
        raise exception 'Kunci data % kosong.', v_ent using hint = 'VALIDATION';
      end if;
      v_row := v_row || jsonb_build_object('org_id', p_org);
      select string_agg(format('%I', k), ', ') into v_cols from jsonb_object_keys(v_row) k;
      begin
        execute format('insert into public.%I as t (%s) select %s from jsonb_populate_record(null::public.%I, $1) returning to_jsonb(t.*)',
                       e.tbl, v_cols, v_cols, e.tbl) into v_ret using v_row;
      exception when unique_violation then
        raise exception 'Data % % sudah ada (dibuat perangkat lain). Memuat ulang…', v_ent, (select string_agg(v_row ->> k, '/') from unnest(e.keys) k) using hint = 'CONFLICT';
      end;
    elsif v_t in ('upd', 'del') then
      v_k := o -> 'k'; v_rv := (o ->> 'rv')::bigint;
      if v_k is null or exists (select 1 from unnest(e.keys) k where coalesce(v_k ->> k, '') = '') then
        raise exception 'Kunci data % tidak lengkap.', v_ent using hint = 'VALIDATION';
      end if;
      select string_agg(format('%I = %L', k, v_k ->> k), ' and '), string_agg(format('t.%I = %L', k, v_k ->> k), ' and ')
        into v_where, v_wt from unnest(e.keys) k;
      execute format('select to_jsonb(t.*) from public.%I t where org_id = $1 and %s for update', e.tbl, v_where) into v_ret using p_org;
      if v_ret is null then
        raise exception 'Data % sudah dihapus perangkat lain. Memuat ulang…', v_ent using hint = 'CONFLICT';
      end if;
      if not public.rpos_row_scope_ok(v_ctx, p_org, e.outlet_col, v_ret, a.perms) then
        raise exception 'Akses ditolak: data % milik outlet lain.', v_ent using hint = 'FORBIDDEN';
      end if;
      if v_rv is null or (v_ret ->> 'rv')::bigint <> v_rv then
        raise exception 'Data % baru saja diubah perangkat lain. Memuat ulang…', v_ent using hint = 'CONFLICT';
      end if;
      if v_t = 'del' then
        execute format('delete from public.%I where org_id = $1 and %s', e.tbl, v_where) using p_org;
        v_out := v_out || jsonb_build_array(jsonb_build_object('i', v_i, 'k', v_k, 'del', true));
        continue;
      end if;
      select string_agg(format('%I = x.%I', k, k), ', ') into v_set from jsonb_object_keys(v_row) k where k <> all (e.keys);
      if v_set is null then continue; end if;
      execute format('update public.%I t set %s from jsonb_populate_record(null::public.%I, $2) x where t.org_id = $1 and %s returning to_jsonb(t.*)',
                     e.tbl, v_set, e.tbl, v_wt) into v_ret using p_org, v_row;
    else
      raise exception 'Jenis perubahan tidak dikenal: %', v_t using hint = 'VALIDATION';
    end if;

    if not public.rpos_row_scope_ok(v_ctx, p_org, e.outlet_col, v_ret, a.perms) then
      raise exception 'Akses ditolak: outlet % di luar cakupan Anda.', coalesce(v_ret ->> 'outlet_id', v_ret ->> 'from_outlet', '-') using hint = 'FORBIDDEN';
    end if;
    if v_ent = 'Journals' and v_t = 'ins' then
      v_jids := v_jids || (v_ret ->> 'id');
    end if;
    v_out := v_out || jsonb_build_array(jsonb_build_object('i', v_i, 'k', (select jsonb_object_agg(k, v_ret -> k) from unnest(e.keys) k), 'rv', (v_ret ->> 'rv')::bigint));
  end loop;

  -- setiap jurnal yang baru ditulis harus seimbang (per dokumen & waktu posting)
  for v_bal in select ref_type, ref_id, sum(coalesce(debit, 0)) - sum(coalesce(credit, 0)) as diff from rpos_journals
                where org_id = p_org and id = any (v_jids) group by ref_type, ref_id, ts
                having abs(sum(coalesce(debit, 0)) - sum(coalesce(credit, 0))) > 1 loop
    raise exception 'Jurnal tidak seimbang (selisih %) untuk % %.', v_bal.diff, v_bal.ref_type, v_bal.ref_id using hint = 'VALIDATION';
  end loop;

  insert into rpos_live (org_id, by_user) values (p_org, nullif(v_uid, '00000000-0000-0000-0000-000000000000'::uuid)) on conflict (org_id) do nothing;
  if p_op_id is not null then
    insert into rpos_sync_ops (user_id, op_id, org_id, action, result) values (v_uid, p_op_id, p_org, p_action, p_result)
    on conflict (user_id, op_id) do nothing;
  end if;
  return jsonb_build_object('ok', true, 'rows', v_out, 'audit', v_aud);
end $$;
revoke execute on function public.rpos_apply_x(uuid, text, jsonb, text, jsonb, boolean) from public, anon, authenticated;

-- dari aplikasi (pengguna login)
drop function if exists public.rpos_apply(uuid, text, jsonb, text, jsonb);
create or replace function public.rpos_apply(p_org uuid, p_action text, p_ops jsonb, p_op_id text default null, p_result jsonb default null)
returns jsonb language sql security definer set search_path = public as $$
  select public.rpos_apply_x(p_org, p_action, p_ops, p_op_id, p_result, false);
$$;
revoke execute on function public.rpos_apply(uuid, text, jsonb, text, jsonb) from public, anon;
grant execute on function public.rpos_apply(uuid, text, jsonb, text, jsonb) to authenticated;

-- dari Edge Function "rpos" (kunci server): toko online publik & tugas terjadwal. Tidak bisa dipanggil dari browser.
create or replace function public.rpos_apply_srv(p_org uuid, p_action text, p_ops jsonb, p_op_id text default null)
returns jsonb language sql security definer set search_path = public as $$
  select public.rpos_apply_x(p_org, p_action, p_ops, p_op_id, null, true);
$$;
revoke execute on function public.rpos_apply_srv(uuid, text, jsonb, text) from public, anon, authenticated;
grant execute on function public.rpos_apply_srv(uuid, text, jsonb, text) to service_role;


