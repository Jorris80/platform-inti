/* Retail POS ↔ Supabase (Platform Inti) — pengganti "dapur" Apps Script.
 * Tampilan Retail POS TIDAK diubah: setiap panggilan api(aksi, data) diteruskan ke RposSupa.call().
 *
 * Cara kerja (Tahap 2a membaca + 2b menyimpan + 2c pengguna & pengaturan + 3 berkas & layanan luar):
 *  - Login memakai EMAIL & kata sandi Platform Inti (Supabase Auth).
 *  - Data dibaca dari tabel rpos_* lewat REST Supabase. RLS di database memastikan tiap orang hanya
 *    menerima data yang boleh ia lihat (izin peran + outlet + organisasi).
 *  - Perhitungan (laporan, stok, hutang-piutang, jurnal, audit) memakai KODE SERVER RETAIL POS YANG SAMA
 *    (RposEngine di engine.js) — hasilnya identik dengan versi Google Sheets.
 *  - MENYIMPAN (2b): aturan bisnis Retail POS asli dijalankan di sini; semua perubahan satu aksi direkam lalu
 *    dikirim sekaligus ke rpos_apply() (satu transaksi). Database memeriksa izin aksi, tabel, outlet tiap baris,
 *    versi baris (rv) dan keseimbangan jurnal, serta menyusun rantai hash audit. Bila data sudah diubah perangkat
 *    lain, aksi diulang otomatis dengan data terbaru. Antrean kasir offline dikirim per operasi (anti-dobel op_id).
 *  - BERKAS (3): foto produk/outlet & lampiran disimpan di Supabase Storage (bucket privat "rpos").
 *  - LAYANAN LUAR (3): aksi yang butuh kunci rahasia (WhatsApp, ongkir, Midtrans, API marketplace) dijalankan
 *    Edge Function "rpos" — kode yang SAMA ini dijalankan di server, kunci rahasia tidak pernah ke browser.
 *    Toko online publik & struk digital juga dilayani Edge Function (pembeli tidak login).
 */
'use strict';
var RposSupa = (function () {
  var STAGE = '4', BUILD = '4-20261209';
  var TIMEOUT = 45000, PAGE = 1000, TTL = 45000;
  var META = {"POs":{"f":[["id","id","text"],["poNo","po_no","text"],["outletId","outlet_id","text"],["supplierId","supplier_id","text"],["supplierName","supplier_name","text"],["status","status","text"],["createdAt","created_at","ts"],["createdBy","created_by","text"],["approvedBy","approved_by","text"],["approvedAt","approved_at","ts"],["receivedAt","received_at","ts"],["total","total","num"],["notes","notes","text"],["_row","src_row","num"]],"k":["id"],"t":"rpos_purchase_orders"},"Debts":{"f":[["id","id","text"],["docNo","doc_no","text"],["kind","kind","text"],["partyType","party_type","text"],["partyId","party_id","text"],["partyName","party_name","text"],["partyPhone","party_phone","text"],["outletId","outlet_id","text"],["refType","ref_type","text"],["refId","ref_id","text"],["date","date","date"],["dueDate","due_date","date"],["amount","amount","num"],["paid","paid","num"],["adjusted","adjusted","num"],["balance","balance","num"],["status","status","text"],["account","account","text"],["notes","notes","text"],["createdBy","created_by","text"],["createdAt","created_at","ts"],["updatedAt","updated_at","ts"],["_row","src_row","num"]],"k":["id"],"t":"rpos_debts"},"Sales":{"f":[["id","id","text"],["receiptNo","receipt_no","text"],["outletId","outlet_id","text"],["shiftId","shift_id","text"],["register","register","text"],["cashierId","cashier_id","text"],["cashierName","cashier_name","text"],["customerId","customer_id","text"],["customerName","customer_name","text"],["createdAt","created_at","ts"],["date","date","date"],["grossSubtotal","gross_subtotal","num"],["discountTotal","discount_total","num"],["taxBase","tax_base","num"],["taxTotal","tax_total","num"],["rounding","rounding","num"],["grandTotal","grand_total","num"],["paidTotal","paid_total","num"],["change","change","num"],["cogsTotal","cogs_total","num"],["payMethods","pay_methods","text"],["payments","payments","json"],["promos","promos","json"],["status","status","text"],["offline","offline","bool"],["syncedAt","synced_at","ts"],["syncedBy","synced_by","text"],["notes","notes","text"],["flags","flags","text"],["pointsEarned","points_earned","num"],["pointsUsed","points_used","num"],["refundTotal","refund_total","num"],["channel","channel","text"],["orderNo","order_no","text"],["_row","src_row","num"]],"k":["id"],"t":"rpos_sales"},"Stock":{"f":[["outletId","outlet_id","text"],["productId","product_id","text"],["qty","qty","num"],["updatedAt","updated_at","ts"],["_row","src_row","num"]],"k":["outlet_id","product_id"],"t":"rpos_stock"},"Photos":{"f":[["productId","product_id","text"],["thumb","thumb","text"],["updatedAt","updated_at","ts"],["_row","src_row","num"]],"k":["product_id"],"t":"rpos_product_photos"},"Promos":{"f":[["id","id","text"],["name","name","text"],["type","type","text"],["productId","product_id","text"],["categoryId","category_id","text"],["minQty","min_qty","num"],["value","value","num"],["minSpend","min_spend","num"],["startDate","start_date","date"],["endDate","end_date","date"],["outletId","outlet_id","text"],["active","active","bool"],["_row","src_row","num"]],"k":["id"],"t":"rpos_promos"},"Shifts":{"f":[["id","id","text"],["outletId","outlet_id","text"],["register","register","text"],["userId","user_id","text"],["cashierName","cashier_name","text"],["status","status","text"],["openedAt","opened_at","ts"],["closedAt","closed_at","ts"],["openingCash","opening_cash","num"],["cashSales","cash_sales","num"],["nonCashSales","non_cash_sales","num"],["cashIn","cash_in","num"],["cashOut","cash_out","num"],["cashRefund","cash_refund","num"],["expectedCash","expected_cash","num"],["actualCash","actual_cash","num"],["discrepancy","discrepancy","num"],["trxCount","trx_count","num"],["notes","notes","text"],["closedBy","closed_by","text"],["_row","src_row","num"]],"k":["id"],"t":"rpos_shifts"},"Opnames":{"f":[["id","id","text"],["opNo","op_no","text"],["outletId","outlet_id","text"],["status","status","text"],["blind","blind","bool"],["createdAt","created_at","ts"],["createdBy","created_by","text"],["submittedAt","submitted_at","ts"],["approvedBy","approved_by","text"],["approvedAt","approved_at","ts"],["notes","notes","text"],["varianceValue","variance_value","num"],["_row","src_row","num"]],"k":["id"],"t":"rpos_opnames"},"Outlets":{"f":[["id","id","text"],["code","code","text"],["name","name","text"],["address","address","text"],["phone","phone","text"],["npwp","npwp","text"],["isPkp","is_pkp","bool"],["receiptFooter","receipt_footer","text"],["active","active","bool"],["createdAt","created_at","ts"],["lat","lat","num"],["lng","lng","num"],["hours","hours","text"],["mapInfo","map_info","text"],["wa","wa","text"],["postal","postal","text"],["_row","src_row","num"]],"k":["id"],"t":"rpos_outlets"},"POItems":{"f":[["poId","po_id","text"],["productId","product_id","text"],["name","name","text"],["qty","qty","num"],["receivedQty","received_qty","num"],["cost","cost","num"],["_line","line_no","num"],["_outlet","outlet_id","text"],["_row","src_row","num"]],"k":["po_id","line_no"],"t":"rpos_po_items"},"Returns":{"f":[["id","id","text"],["returnNo","return_no","text"],["saleId","sale_id","text"],["receiptNo","receipt_no","text"],["outletId","outlet_id","text"],["ts","ts","ts"],["type","type","text"],["reason","reason","text"],["notes","notes","text"],["requestedBy","requested_by","text"],["approvedBy","approved_by","text"],["refund","refund","num"],["refundMethod","refund_method","text"],["restocked","restocked","bool"],["items","items","json"],["_row","src_row","num"]],"k":["id"],"t":"rpos_returns"},"AuditLog":{"f":[["id","id","text"],["ts","ts","ts"],["category","category","text"],["severity","severity","text"],["action","action","text"],["actor","actor","text"],["role","role","text"],["outletId","outlet_id","text"],["target","target","text"],["description","description","text"],["amount","amount","num"],["meta","meta","text"],["prevHash","prev_hash","text"],["hash","hash","text"],["_row","src_row","num"]],"k":["id"],"t":"rpos_audit_log"},"Counters":{"f":[["key","key","text"],["value","value","num"],["_row","src_row","num"]],"k":["key"],"t":"rpos_counters"},"DebtPays":{"f":[["id","id","text"],["payId","pay_id","text"],["debtId","debt_id","text"],["docNo","doc_no","text"],["kind","kind","text"],["partyId","party_id","text"],["partyName","party_name","text"],["ts","ts","ts"],["date","date","date"],["amount","amount","num"],["method","method","text"],["ref","ref","text"],["notes","notes","text"],["user","user","text"],["outletId","outlet_id","text"],["shiftId","shift_id","text"],["type","type","text"],["_row","src_row","num"]],"k":["id"],"t":"rpos_debt_pays"},"Journals":{"f":[["id","id","text"],["ts","ts","ts"],["date","date","date"],["outletId","outlet_id","text"],["refType","ref_type","text"],["refId","ref_id","text"],["account","account","text"],["accountName","account_name","text"],["debit","debit","num"],["credit","credit","num"],["memo","memo","text"],["_row","src_row","num"]],"k":["id"],"t":"rpos_journals"},"Products":{"f":[["id","id","text"],["sku","sku","text"],["barcode","barcode","text"],["barcodes","barcodes","text"],["name","name","text"],["categoryId","category_id","text"],["unit","unit","text"],["cost","cost","num"],["price","price","num"],["minPrice","min_price","num"],["taxable","taxable","bool"],["minStock","min_stock","num"],["active","active","bool"],["updatedAt","updated_at","ts"],["photoId","photo_id","text"],["photoVer","photo_ver","num"],["online","online","bool"],["onlinePrice","online_price","num"],["comparePrice","compare_price","num"],["weight","weight","num"],["description","description","text"],["_full","photo_url","text"],["_row","src_row","num"]],"k":["id"],"t":"rpos_products"},"CashMoves":{"f":[["id","id","text"],["shiftId","shift_id","text"],["outletId","outlet_id","text"],["ts","ts","ts"],["type","type","text"],["amount","amount","num"],["notes","notes","text"],["user","user","text"],["_row","src_row","num"]],"k":["id"],"t":"rpos_cash_moves"},"Customers":{"f":[["id","id","text"],["name","name","text"],["phone","phone","text"],["email","email","text"],["points","points","num"],["totalSpent","total_spent","num"],["visits","visits","num"],["createdAt","created_at","ts"],["lastVisit","last_visit","ts"],["creditLimit","credit_limit","num"],["termDays","term_days","num"],["_row","src_row","num"]],"k":["id"],"t":"rpos_customers"},"SaleItems":{"f":[["saleId","sale_id","text"],["receiptNo","receipt_no","text"],["date","date","date"],["outletId","outlet_id","text"],["productId","product_id","text"],["sku","sku","text"],["name","name","text"],["unit","unit","text"],["qty","qty","num"],["unitPrice","unit_price","num"],["originalPrice","original_price","num"],["isCustom","is_custom","bool"],["customReason","custom_reason","text"],["discAuto","disc_auto","num"],["discManual","disc_manual","num"],["subtotal","subtotal","num"],["unitCost","unit_cost","num"],["approvedBy","approved_by","text"],["returnedQty","returned_qty","num"],["syncedAt","synced_at","ts"],["_line","line_no","num"],["_row","src_row","num"]],"k":["sale_id","line_no"],"t":"rpos_sale_items"},"ShopChats":{"f":[["id","id","text"],["threadId","thread_id","text"],["orderNo","order_no","text"],["sender","sender","text"],["name","name","text"],["phone","phone","text"],["text","text","text"],["image","image","text"],["ts","ts","ts"],["readStore","read_store","bool"],["readCust","read_cust","bool"],["_row","src_row","num"]],"k":["id"],"t":"rpos_shop_chats"},"Suppliers":{"f":[["id","id","text"],["name","name","text"],["contact","contact","text"],["phone","phone","text"],["address","address","text"],["terms","terms","text"],["active","active","bool"],["createdAt","created_at","ts"],["_row","src_row","num"]],"k":["id"],"t":"rpos_suppliers"},"Transfers":{"f":[["id","id","text"],["trfNo","trf_no","text"],["fromOutlet","from_outlet","text"],["toOutlet","to_outlet","text"],["status","status","text"],["createdAt","created_at","ts"],["createdBy","created_by","text"],["approvedBy","approved_by","text"],["approvedAt","approved_at","ts"],["dispatchedAt","dispatched_at","ts"],["receivedAt","received_at","ts"],["receivedBy","received_by","text"],["driver","driver","text"],["plate","plate","text"],["notes","notes","text"],["_row","src_row","num"]],"k":["id"],"t":"rpos_transfers"},"Categories":{"f":[["id","id","text"],["name","name","text"],["createdAt","created_at","ts"],["_row","src_row","num"]],"k":["id"],"t":"rpos_categories"},"ShopOrders":{"f":[["id","id","text"],["orderNo","order_no","text"],["channel","channel","text"],["extId","ext_id","text"],["outletId","outlet_id","text"],["status","status","text"],["payStatus","pay_status","text"],["payMethod","pay_method","text"],["customerId","customer_id","text"],["customerName","customer_name","text"],["phone","phone","text"],["email","email","text"],["address","address","text"],["city","city","text"],["postal","postal","text"],["lat","lat","num"],["lng","lng","num"],["notes","notes","text"],["items","items","json"],["subtotal","subtotal","num"],["discount","discount","num"],["voucherCode","voucher_code","text"],["shipMethod","ship_method","text"],["courier","courier","text"],["service","service","text"],["shipCost","ship_cost","num"],["shipDiscount","ship_discount","num"],["codFee","cod_fee","num"],["taxTotal","tax_total","num"],["grandTotal","grand_total","num"],["uniqueCode","unique_code","num"],["payTotal","pay_total","num"],["affiliateCode","affiliate_code","text"],["affiliateFee","affiliate_fee","num"],["platformFee","platform_fee","num"],["netTotal","net_total","num"],["weight","weight","num"],["awb","awb","text"],["saleId","sale_id","text"],["receiptNo","receipt_no","text"],["accessKey","access_key","text"],["createdAt","created_at","ts"],["paidAt","paid_at","ts"],["processedAt","processed_at","ts"],["shippedAt","shipped_at","ts"],["doneAt","done_at","ts"],["cancelledAt","cancelled_at","ts"],["cancelReason","cancel_reason","text"],["expiresAt","expires_at","ts"],["pgRef","pg_ref","text"],["pgUrl","pg_url","text"],["pgCheckedAt","pg_checked_at","ts"],["codSettled","cod_settled","bool"],["history","history","json"],["updatedAt","updated_at","ts"],["_row","src_row","num"]],"k":["id"],"t":"rpos_shop_orders"},"ShopSkuMap":{"f":[["id","id","text"],["channel","channel","text"],["extSku","ext_sku","text"],["productId","product_id","text"],["extItemId","ext_item_id","text"],["extModelId","ext_model_id","text"],["updatedAt","updated_at","ts"],["_row","src_row","num"]],"k":["id"],"t":"rpos_shop_sku_map"},"Attachments":{"f":[["id","id","text"],["refType","ref_type","text"],["refId","ref_id","text"],["docNo","doc_no","text"],["kind","kind","text"],["partyName","party_name","text"],["source","source","text"],["name","name","text"],["mime","mime","text"],["size","size","num"],["fileId","file_id","text"],["thumb","thumb","text"],["user","user","text"],["ts","ts","ts"],["deleted","deleted","bool"],["_row","src_row","num"]],"k":["id"],"t":"rpos_attachments"},"OpnameItems":{"f":[["opId","op_id","text"],["productId","product_id","text"],["name","name","text"],["systemQty","system_qty","num"],["countedQty","counted_qty","num"],["variance","variance","num"],["unitCost","unit_cost","num"],["notes","notes","text"],["_line","line_no","num"],["_outlet","outlet_id","text"],["_row","src_row","num"]],"k":["op_id","line_no"],"t":"rpos_opname_items"},"ShopReviews":{"f":[["id","id","text"],["orderNo","order_no","text"],["productId","product_id","text"],["rating","rating","num"],["text","text","text"],["name","name","text"],["ts","ts","ts"],["visible","visible","bool"],["reply","reply","text"],["_row","src_row","num"]],"k":["id"],"t":"rpos_shop_reviews"},"ShopTickets":{"f":[["id","id","text"],["ticketNo","ticket_no","text"],["orderNo","order_no","text"],["type","type","text"],["reason","reason","text"],["detail","detail","text"],["items","items","json"],["status","status","text"],["resolution","resolution","text"],["refund","refund","num"],["returnNo","return_no","text"],["createdAt","created_at","ts"],["updatedAt","updated_at","ts"],["handledBy","handled_by","text"],["_row","src_row","num"]],"k":["id"],"t":"rpos_shop_tickets"},"StockLedger":{"f":[["id","id","text"],["ts","ts","ts"],["outletId","outlet_id","text"],["productId","product_id","text"],["productName","product_name","text"],["type","type","text"],["delta","delta","num"],["balanceAfter","balance_after","num"],["unitCost","unit_cost","num"],["refType","ref_type","text"],["refId","ref_id","text"],["user","user","text"],["notes","notes","text"],["_row","src_row","num"]],"k":["id"],"t":"rpos_stock_ledger"},"OutletPhotos":{"f":[["id","id","text"],["outletId","outlet_id","text"],["thumb","thumb","text"],["fileId","file_id","text"],["caption","caption","text"],["sort","sort","num"],["updatedAt","updated_at","ts"],["_row","src_row","num"]],"k":["id"],"t":"rpos_outlet_photos"},"ShopVouchers":{"f":[["id","id","text"],["code","code","text"],["name","name","text"],["type","type","text"],["value","value","num"],["maxDisc","max_disc","num"],["minOrder","min_order","num"],["quota","quota","num"],["used","used","num"],["perPhone","per_phone","num"],["start","start","date"],["end","end","date"],["active","active","bool"],["public","public","bool"],["createdAt","created_at","ts"],["_row","src_row","num"]],"k":["id"],"t":"rpos_shop_vouchers"},"TransferItems":{"f":[["trfId","trf_id","text"],["productId","product_id","text"],["name","name","text"],["qtyReq","qty_req","num"],["qtySent","qty_sent","num"],["qtyRecv","qty_recv","num"],["unitCost","unit_cost","num"],["_from","from_outlet","text"],["_line","line_no","num"],["_row","src_row","num"],["_to","to_outlet","text"]],"k":["trf_id","line_no"],"t":"rpos_transfer_items"},"ShopAffiliates":{"f":[["id","id","text"],["code","code","text"],["name","name","text"],["phone","phone","text"],["rate","rate","num"],["active","active","bool"],["clicks","clicks","num"],["orders","orders","num"],["sales","sales","num"],["commission","commission","num"],["paid","paid","num"],["bank","bank","text"],["createdAt","created_at","ts"],["_row","src_row","num"]],"k":["id"],"t":"rpos_shop_affiliates"}};   // {Lembar: {t: tabel, k: [kunci], f: [[kolomSheets, kolom_supabase, tipe], ...]}}
  // aksi yang hanya membaca (boleh dijalankan di Tahap 2a)
  var READ = /^(bootstrap|users\.list|outlets\.list|promos\.list|customers\.list|debt\.(list|party|payments)|attach\.(list|get)|photos\.(thumbs|full)|stock\.(list|ledger|reorder)|opname\.(list|get)|transfer\.list|po\.list|shift\.(list|report)|sales\.(list|get)|report\.(daily|range)|finance\.journals|audit\.(list|verify)|license\.status|map\.outlets|outlets\.photoFull|shop\.(orders|inbox|quoteAdmin|tickets|vouchers|affiliates|report)|mp\.(channels|stock|skuMap))$/;
  // aksi yang menyimpan (Tahap 2b) — daftar sama dengan tabel rpos_actions di database
  var WRITE = /^(sync|pin\.verify|audit\.note|customers\.save|suppliers\.save|categories\.save|products\.(save|import)|promos\.save|outlets\.save|stock\.(receive|adjust)|opname\.(create|save|approve)|transfer\.(create|action)|po\.(create|action)|sales\.(void|return)|debt\.(pay|manual|adjust|payDate)|shop\.(order|action|ticketAction|chat|voucherSave|affSave|affPay|reviews)|mp\.(skuSave|save|auth|import|sync)|settings\.save|shop\.settings|photos\.save|outlets\.photo(Save|Delete|Order)|attach\.(save|delete)|report\.sendWa)$/;
  // aksi yang butuh kunci rahasia → selalu dijalankan Edge Function "rpos" (kode sama, di server)
  var SERVER = /^(report\.sendWa|shop\.quoteAdmin|mp\.(channels|save|auth|sync))$/;
  var LATER = {
    'license.activate': 'Lisensi Retail POS versi Supabase diatur pemilik platform di Platform Inti (tabel lisensi), bukan dengan kunci RPOS1.',
    'backup.now': 'Backup Supabase diatur di dasbor Supabase (Database › Backups).', 'archive.run': 'Arsip tidak diperlukan di Supabase (tidak ada batas 10 juta sel).'
  };
  var BUCKET = 'rpos', MASK = '••••', SECRET_KEYS = ['fonnteToken', 'biteshipKey', 'midtransServerKey'];
  var PUB_WRITE = /^pub\.(checkout|order|cancel|payProof|chat|ticket|review|aff)$/;
  // Dijalankan di Edge Function: {mode:'user'|'srv', sb, admin, boot, appUrl, fetch(url, opts)} — lihat supabase/functions/rpos
  var SRV = null;
  var READ_ONLY_MSG = 'Aksi ini belum tersedia di versi Supabase.';
  var sb = null, WHO = null, WHO_AT = 0, LOADED = {}, NEEDS = {}, Q = Promise.resolve();
  try { NEEDS = JSON.parse(localStorage.getItem('rposS_needs') || '{}') || {}; } catch (e) { NEEDS = {}; }

  // ---------------------------------------------------------------- konfigurasi
  function cfg() {
    var c = window.RPOS_SUPABASE || {};
    var url = String(c.url || '').trim().replace(/\s+/g, '').replace(/\/(rest|auth|storage|realtime|functions)\/v1.*$/i, '').replace(/\/+$/, '');
    return { url: url, key: String(c.key || '').replace(/\s+/g, '') };
  }
  function isSecretKey(k) {
    if (/^sb_secret_/.test(k)) return true;
    if (/^eyJ/.test(k)) { try { return JSON.parse(atob(k.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).role === 'service_role'; } catch (e) { return false; } }
    return false;
  }
  function cfgProblem() {
    var c = cfg();
    if (!c.url || c.url.indexOf('GANTI') >= 0) return 'Alamat Supabase belum diisi di rpos/config.js.';
    if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(c.url) && !window.RPOS_SUPABASE_DEV) return 'Alamat Supabase di rpos/config.js harus berbentuk https://xxxx.supabase.co';
    if (!c.key || c.key.indexOf('GANTI') >= 0) return 'Kunci publik (publishable key) belum diisi di rpos/config.js.';
    if (isSecretKey(c.key)) return 'rpos/config.js berisi SECRET key — DILARANG. Ganti dengan publishable key (sb_publishable_…).';
    return '';
  }
  function client() {
    if (SRV) return SRV.sb;
    if (sb) return sb;
    var p = cfgProblem(); if (p) throw appErr('SETUP', p);
    if (!window.supabase || !window.supabase.createClient) throw netErr('Pustaka Supabase belum termuat (cek koneksi lalu muat ulang).');
    var c = cfg();
    sb = window.supabase.createClient(c.url, c.key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'rpos-auth' } });
    return sb;
  }
  function eng() { if (!window.RposEngine) throw appErr('SETUP', 'Mesin Retail POS (engine.js) belum termuat. Muat ulang halaman.'); return window.RposEngine; }

  // ---------------------------------------------------------------- galat
  function appErr(code, message) { var e = new Error(message); e.appCode = code; return e; }
  function netErr(message) { var e = new Error(message || 'Tidak dapat terhubung ke server.'); e.network = true; return e; }
  function isNet(e) {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return true;
    var m = String((e && e.message) || e || '').toLowerCase();
    return /failed to fetch|networkerror|load failed|network request failed|fetch failed|timeout|aborted|err_internet/.test(m);
  }
  /** Galat Supabase → {code, message} bahasa Indonesia; masalah jaringan dilempar ulang (mode offline aplikasi tetap jalan). */
  function toFail(e) {
    if (e && e.appCode) return { code: e.appCode, message: e.message };
    if (e && e.network) throw e;
    if (isNet(e)) throw netErr(navigator.onLine === false ? 'Perangkat sedang offline.' : 'Tidak dapat terhubung ke Supabase.');
    var msg = String((e && e.message) || e || 'Permintaan gagal.'), hint = (e && e.hint) || '';
    if (/^[A-Z_]{3,30}$/.test(hint)) return { code: hint, message: msg };
    if (/Invalid login credentials/i.test(msg)) return { code: 'BAD_CREDENTIALS', message: 'Email atau kata sandi salah.' };
    if (/Email not confirmed/i.test(msg)) return { code: 'BAD_CREDENTIALS', message: 'Email belum dikonfirmasi. Buka email konfirmasi dari Supabase dulu.' };
    if (/JWT|not authenticated|refresh token/i.test(msg) || (e && (e.code === 'PGRST301' || e.status === 401))) return { code: 'UNAUTHENTICATED', message: 'Sesi berakhir. Silakan login kembali.' };
    if ((e && e.code === 'PGRST202') || /Could not find the function/i.test(msg)) {
      return { code: 'SETUP', message: 'Fungsi database Tahap 2a belum dipasang. Jalankan file SQL 20261204000003_rpos_tahap2a_baca.sql di Supabase → SQL Editor.' };
    }
    if ((e && e.code === '42P01') || /relation .*rpos_.* does not exist/i.test(msg) || (e && e.code === 'PGRST205')) return { code: 'SETUP', message: 'Tabel Retail POS belum ada di proyek Supabase ini. Jalankan SQL Tahap 1 (1_rpos_modul.sql & 2_rpos_impor.sql).' };
    if (/row-level security|permission denied/i.test(msg)) return { code: 'FORBIDDEN', message: 'Anda tidak punya izin untuk tindakan ini (cek peran Retail POS / lisensi).' };
    if (/Too Many Requests|rate limit/i.test(msg)) return { code: 'RATE_LIMIT', message: 'Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.' };
    return { code: 'INTERNAL', message: msg.substr(0, 300) };
  }
  /** bentuk jawaban yang dimengerti api() di index.html */
  function fail(e) {
    var f = toFail(e);   // jaringan → dilempar (ditangkap call())
    return { ok: false, error: f.message, code: (f.code === 'UNAUTHENTICATED' || f.code === 'NO_ORG') ? 'AUTH' : 'ERR' };
  }
  function withTimeout(p) {
    return Promise.race([p, new Promise(function (_, rej) { setTimeout(function () { rej(netErr('Server tidak menjawab (timeout).')); }, TIMEOUT); })]);
  }
  async function rpc(name, args) {
    var r = await withTimeout(client().rpc(name, args || {}));
    if (r.error) throw r.error;
    return r.data;
  }
  async function needSession() {
    if (SRV) return {};
    var r = await withTimeout(client().auth.getSession());
    var s = r && r.data && r.data.session;
    if (!s) throw appErr('UNAUTHENTICATED', 'Sesi berakhir. Silakan login kembali.');
    return s;
  }

  // ---------------------------------------------------------------- organisasi & identitas
  function piOrg() { try { return localStorage.getItem('rposS_org') || null; } catch (e) { return null; } }
  function setPiOrg(id) { try { if (id) localStorage.setItem('rposS_org', id); else localStorage.removeItem('rposS_org'); } catch (e) { /* abaikan */ } }
  function resetData() { LOADED = {}; WHO = null; WHO_AT = 0; if (window.RposEngine) RposEngine.dropStore(); }
  function orgId() { return WHO && WHO.org && WHO.org.id; }
  function can(perm) { return !!(WHO && (WHO.perms || []).indexOf(perm) >= 0); }

  async function whoami(force) {
    if (WHO && !force && Date.now() - WHO_AT < 5 * 60000) return WHO;
    if (SRV && SRV.mode === 'srv') return srvWho();
    await needSession();
    var w = await rpc('rpos_whoami', { p_org: piOrg() });
    var changed = !WHO || !WHO.org || WHO.org.id !== w.org.id;
    if (changed) { LOADED = {}; eng().dropStore(); }
    WHO = w; WHO_AT = Date.now(); setPiOrg(w.org.id);
    var E = eng();
    E.setRoles(w.roles || []);
    E.setLicense(Object.assign({ holder: w.org.name }, w.license || {}));
    if (!w.role) throw appErr('NO_ORG', 'Akun ini belum diberi akses Retail POS di organisasi ' + w.org.name + '.');
    E.setMe(meRow(w));
    return w;
  }
  /** Edge Function untuk toko online / tugas terjadwal: bertindak sebagai "Sistem" organisasi itu */
  function srvWho() {
    var b = SRV.boot, perms = {};
    (b.roles || []).forEach(function (r) { (r.perms || []).forEach(function (x) { perms[x] = 1; }); });
    if (!WHO || WHO.org.id !== b.org.id) { LOADED = {}; eng().dropStore(); }
    WHO = { org: b.org, orgs: [b.org], user: { uid: null, id: 'SYSTEM', email: '', name: 'Sistem', has_pin: false, last_login: '' }, role: 'SUPER_ADMIN',
      all_outlets: true, outlets: [], perms: Object.keys(perms), license: b.license, roles: b.roles };
    WHO_AT = Date.now();
    var E = eng();
    E.setRoles(b.roles || []);
    E.setLicense(Object.assign({ holder: b.org.name }, b.license || {}));
    E.setMe(meRow(WHO));
    return WHO;
  }
  function meRow(w) {
    return {
      id: w.user.id, username: w.user.email, fullName: w.user.name, role: w.role,
      outletIds: w.all_outlets ? '*' : (w.outlets || []).join(','), passHash: 'supabase', salt: '', pinHash: w.user.has_pin ? 'supabase' : '',
      active: true, failCount: 0, lockedUntil: '', lastLogin: w.user.last_login || '', createdAt: '', _uid: w.user.uid
    };
  }

  // ---------------------------------------------------------------- muat data (Supabase → bentuk lembar Sheets)
  /** properti bantu tak terlihat (tidak ikut terkirim ke tampilan) */
  function hide(o, k, v) { Object.defineProperty(o, k, { value: v, enumerable: false, writable: true, configurable: true }); }
  function isoTs(v) { var d = new Date(v); return isNaN(d.getTime()) ? String(v) : d.toISOString(); }
  function toGas(name, r) {
    var S = META[name], o = {};
    S.f.forEach(function (f) {
      var src = f[0], v = r[f[1]];
      if (src.charAt(0) === '_') { if (src === '_line' || src === '_row') hide(o, src, v === null || v === undefined ? null : Number(v)); return; }
      if (v === null || v === undefined) { o[src] = ''; return; }
      switch (f[2]) {
        case 'ts': o[src] = isoTs(v); break;
        case 'json': o[src] = typeof v === 'string' ? v : JSON.stringify(v); break;
        case 'num': o[src] = Number(v); break;
        default: o[src] = v;
      }
    });
    if (name === 'Stock') o.key = o.outletId + '|' + o.productId;
    var k = {}; S.k.forEach(function (c) { k[c] = r[c]; });
    hide(o, '__k', k); hide(o, '__rv', r.rv === undefined ? null : Number(r.rv));
    return o;
  }
  function rowKey(name, o) { var S = META[name]; return S.k.map(function (c) { var f = S.f.filter(function (x) { return x[1] === c; })[0]; return f ? (f[0] === '_line' ? o._line : o[f[0]]) : ''; }).join('\u0001'); }
  function timeOf(o) { return String(o.syncedAt || o.ts || o.createdAt || o.openedAt || o.updatedAt || o.date || ''); }
  /** urutan baris seperti di Sheets (tambah-di-bawah): menurut waktu, rincian menurut nomor baris */
  function sortRows(name, rows) {
    if (name === 'AuditLog') return chainSort(rows);
    // baris bernomor (src_row = nomor baris asli Sheets) mengikuti nomornya; baris tanpa nomor
    // (arsip lama / data baru) disisipkan menurut waktu tanpa mengubah urutan baris bernomor.
    function byTime(a, b) {
      var ta = timeOf(a), tb = timeOf(b);
      return (ta < tb ? -1 : ta > tb ? 1 : 0) || ((a._line || 0) - (b._line || 0)) || (String(a.id || a.key || '') < String(b.id || b.key || '') ? -1 : 1);
    }
    var num = rows.filter(function (r) { return r._row != null; }), free = rows.filter(function (r) { return r._row == null; });
    num.sort(function (a, b) { return a._row - b._row; });
    free.sort(byTime);
    if (!num.length || !free.length) return num.concat(free);
    var out = [], i = 0, j = 0;
    while (i < num.length || j < free.length) {
      if (j < free.length && (i >= num.length || timeOf(free[j]) < timeOf(num[i]))) out.push(free[j++]); else out.push(num[i++]);
    }
    return out;
  }
  /** log audit diurutkan mengikuti rantai hash (prevHash → hash), bukan jam */
  function chainSort(rows) {
    var byPrev = {}, hashes = {};
    rows.forEach(function (r) { (byPrev[r.prevHash] = byPrev[r.prevHash] || []).push(r); hashes[r.hash] = 1; });
    var starts = rows.filter(function (r) { return !hashes[r.prevHash]; });
    starts.sort(function (a, b) { return a.prevHash === 'GENESIS' ? -1 : b.prevHash === 'GENESIS' ? 1 : timeOf(a) < timeOf(b) ? -1 : 1; });
    var out = [], seen = {};
    starts.forEach(function (s) {
      var cur = s;
      while (cur && !seen[cur.id]) { seen[cur.id] = 1; out.push(cur); var nx = (byPrev[cur.hash] || []).filter(function (x) { return !seen[x.id]; }); cur = nx[0]; }
    });
    var rest = rows.filter(function (r) { return !seen[r.id]; });
    rest.sort(function (a, b) { return timeOf(a) < timeOf(b) ? -1 : 1; });
    return out.concat(rest);
  }
  async function fetchAll(name, since) {
    var S = META[name], rows = [], from = 0;
    for (;;) {
      var q = client().from(S.t).select('*').eq('org_id', orgId());
      if (since) q = q.gt('imported_at', since);
      S.k.forEach(function (k) { q = q.order(k, { ascending: true }); });
      var r = await withTimeout(q.range(from, from + PAGE - 1));
      if (r.error) throw r.error;
      rows = rows.concat(r.data || []);
      if (!r.data || r.data.length < PAGE) break;
      from += PAGE;
    }
    return rows;
  }
  var SPECIAL = {
    Settings: async function () {
      var r = await withTimeout(client().from('rpos_settings').select('key,value,updated_at').eq('org_id', orgId()));
      if (r.error) throw r.error;
      var rows = (r.data || []).map(function (s) { return { key: s.key, value: s.value === null ? '' : s.value, updatedAt: isoTs(s.updated_at) }; });
      if (can('settings.manage') && !(SRV && SRV.mode === 'srv')) {
        var flags = await rpc('rpos_secret_flags', { p_org: orgId() }).catch(function () { return {}; });
        Object.keys(flags || {}).forEach(function (k) { rows.push({ key: k, value: MASK, updatedAt: '' }); });
      }
      if (SRV) {   // di server: kunci rahasia asli dipakai mesin (keluaran disensor Edge Function)
        var sec = SRV.boot.secrets || {};
        SECRET_KEYS.forEach(function (k) {
          if (!sec[k]) return;
          var row = rows.filter(function (x) { return x.key === k; })[0];
          if (row) row.value = sec[k]; else rows.push({ key: k, value: sec[k], updatedAt: '' });
        });
      }
      return rows;
    },
    Users: async function () {
      var me = eng().getMe(), rows = [];
      if (SRV) rows = (SRV.boot.users || []).map(function (u) { return Object.assign({}, u); });
      else if (can('user.manage')) {
        rows = (await rpc('rpos_users_list', { p_org: orgId() })).map(function (u) {
          return { id: u.id, username: u.username, fullName: u.fullName, role: u.role, outletIds: u.outletIds, passHash: '', salt: '',
            pinHash: u.hasPin ? 'supabase' : '', active: !!u.active, failCount: 0, lockedUntil: '', lastLogin: u.lastLogin || '', createdAt: u.createdAt || '' };
        });
      }
      if (me && !rows.some(function (u) { return u.id === me.id; })) rows.unshift(me);
      return rows;
    },
    Chunks: async function () { return []; }
  };
  async function load(name, force) {
    var L = LOADED[name], E = eng();
    if (L && !force && Date.now() - L.at < TTL) return;
    if (SPECIAL[name]) { E.setStore(name, await SPECIAL[name]()); LOADED[name] = { at: Date.now() }; return; }
    if (!META[name]) throw appErr('SETUP', 'Data "' + name + '" tidak dikenal di versi Supabase.');
    // muat bertahap: baris yang berubah sejak muatan terakhir (mundur 2 menit agar transaksi yang
    // selesai belakangan di perangkat lain tidak terlewat; baris yang sama hanya ditimpa)
    var since = L && L.max && E.getStore(name) ? new Date(Date.parse(L.max) - 120000).toISOString() : null;
    var raw = await fetchAll(name, since), max = (L && L.max) || '';
    raw.forEach(function (x) { if (x.imported_at > max) max = x.imported_at; });
    var rows = raw.map(function (x) { return toGas(name, x); });
    if (since) {
      if (!rows.length) { LOADED[name] = { at: Date.now(), max: max }; return; }
      var cur = E.getStore(name).slice(), at = {};
      cur.forEach(function (r, i) { at[rowKey(name, r)] = i; });
      rows.forEach(function (r) { var k = rowKey(name, r); if (at[k] !== undefined) cur[at[k]] = r; else { at[k] = cur.length; cur.push(r); } });
      rows = cur;
    }
    rows = sortRows(name, rows);
    if (name === 'AuditLog') E.setAuditAnchor(rows.length && rows[0].prevHash !== 'GENESIS' ? rows[0].prevHash : '');   // awal rantai setelah arsip
    E.setStore(name, rows);
    LOADED[name] = { at: Date.now(), max: max };
  }

  // ---------------------------------------------------------------- berkas (Supabase Storage) & layanan luar
  function delegateErr() { var e = new Error('DELEGATE'); e.delegate = true; return e; }
  function b64(u8) { var s = '', i; for (i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); }
  function unb64(t) { var s = atob(t), u = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; }
  function storage() { return (SRV ? SRV.admin : client()).storage.from(BUCKET); }
  async function loadFile(id) {
    var path = String(id).slice(3), io = eng().io();
    if (path.split('/')[0] !== orgId()) throw appErr('FORBIDDEN', 'Berkas bukan milik organisasi ini.');
    var r = await withTimeout(storage().download(path));
    if (r.error || !r.data) throw appErr('NOT_FOUND', 'Berkas tidak ditemukan di penyimpanan Supabase' + (r.error && r.error.message ? ' (' + r.error.message + ')' : '') + '.');
    if (Object.keys(io.files).length > 40) io.files = {};
    io.files[id] = { b64: b64(new Uint8Array(await r.data.arrayBuffer())), mime: r.data.type || 'application/octet-stream' };
  }
  async function doFetch(n) {
    var res;
    try { res = await SRV.fetch(n.url, n.opts); } catch (e) { res = { status: 0, text: '', error: 'Gagal menghubungi ' + String(n.url).split('/')[2] + ': ' + ((e && e.message) || e) }; }
    res.url = n.url;
    eng().io().fetchCache[n.i] = res;
  }
  async function putFiles(list) {
    for (var i = 0; i < (list || []).length; i++) {
      var f = list[i];
      if (f.path.split('/')[0] !== orgId()) throw appErr('FORBIDDEN', 'Jalur berkas tidak sah.');
      var r = await withTimeout(storage().upload(f.path, unb64(f.b64), { contentType: f.mime || 'application/octet-stream', upsert: false }));
      if (r.error) throw appErr(/row-level|policy|unauthor/i.test(r.error.message || '') ? 'FORBIDDEN' : 'INTERNAL', 'Gagal mengunggah berkas ke Supabase Storage: ' + r.error.message);
    }
  }
  async function dropFiles(paths) {
    paths = (paths || []).filter(function (x) { return String(x).split('/')[0] === orgId(); });
    if (!paths.length) return;
    try { await withTimeout(storage().remove(paths)); } catch (e) { /* berkas sisa tidak mengganggu */ }
  }
  /** setelah data tersimpan: buang berkas lama, kirim WA yang ditunda, simpan token marketplace yang diperbarui */
  async function afterOk(io) {
    if (!io) return;
    await dropFiles(io.trash);
    if (SRV) {
      for (var i = 0; i < (io.deferred || []).length; i++) { try { await SRV.fetch(io.deferred[i].url, io.deferred[i].opts); } catch (e) { /* abaikan */ } }
      var P = eng().props(), sec = SRV.boot.secrets || (SRV.boot.secrets = {});
      for (var k in P) {
        if (!/^RPOS_MP_/.test(k)) continue;
        var key = 'mp:' + k.slice(8);
        if (P[k] !== (sec[key] || '')) { await SRV.admin.rpc('rpos_secret_put_srv', { p_org: orgId(), p_key: key, p_value: P[k] }); sec[key] = P[k]; }
      }
    }
  }
  function prepIo(key) {
    var E = eng();
    E.setIo(orgId(), SRV ? SRV.appUrl : (typeof location !== 'undefined' ? location.origin + location.pathname : ''),
      SRV && key !== 'report.sendWa' ? function (u) { return /^https:\/\/api\.fonnte\.com\/send/.test(u); } : null);
    if (SRV) {   // kredensial marketplace (brankas) → Script Properties tiruan
      var P = E.props(), sec = SRV.boot.secrets || {};
      Object.keys(P).forEach(function (k) { if (/^RPOS_MP_/.test(k)) delete P[k]; });
      Object.keys(sec).forEach(function (k) { if (/^mp:/.test(k)) P['RPOS_MP_' + k.slice(3)] = sec[k]; });
    }
  }

  /** jalankan fungsi mesin; lembar yang belum ada dimuat lalu diulang (maks 40 lembar).
   *  Berkas yang dibaca diunduh dari Storage; panggilan layanan luar dijalankan di server (di browser → Edge Function). */
  async function runEngine(key, fn) {
    var learned = (NEEDS[key] || []).filter(function (n) { return META[n] || SPECIAL[n]; });
    await Promise.all(learned.map(function (n) { return load(n); }));
    var used = {}; learned.forEach(function (n) { used[n] = 1; });
    eng().io().clear();
    for (var i = 0, io = 0; i < 40; i++) {
      var r = fn();
      if (r.needFile || r.needFetch) {
        if (++io > 250) throw appErr('INTERNAL', 'Terlalu banyak berkas/permintaan layanan luar dalam satu aksi.');
        i--;
        if (r.needFile) await loadFile(r.needFile);
        else if (!SRV) throw delegateErr();
        else await doFetch(r.needFetch);
        continue;
      }
      if (r.ok || !r.need) {
        (r.used || []).forEach(function (n) { if (META[n] || SPECIAL[n]) used[n] = 1; });
        var names = Object.keys(used).sort();
        learned = learned.slice().sort();
        if (names.join() !== learned.join()) { NEEDS[key] = names; try { localStorage.setItem('rposS_needs', JSON.stringify(NEEDS)); } catch (e) { /* penuh */ } }
        return r;
      }
      if (used[r.need] && LOADED[r.need]) throw appErr('INTERNAL', 'Data "' + r.need + '" gagal dimuat.');
      used[r.need] = 1;
      await load(r.need);
    }
    throw appErr('INTERNAL', 'Terlalu banyak data yang dibutuhkan untuk aksi ini.');
  }
  function queued(fn) { var p = Q.then(fn); Q = p.catch(function () { }); return p; }

  // ---------------------------------------------------------------- aksi
  var H = {};
  H.login = async function (p) {
    var email = String(p.username || '').trim().toLowerCase(), pass = String(p.password || '');
    if (email.indexOf('@') < 0) throw appErr('BAD_CREDENTIALS', 'Masuk memakai EMAIL akun Platform Inti (bukan username lama). Username lama sudah ditautkan ke email oleh admin.');
    var r = await withTimeout(client().auth.signInWithPassword({ email: email, password: pass }));
    if (r.error) throw r.error;
    resetData();
    try { await whoami(true); }
    catch (e) { await client().auth.signOut({ scope: 'local' }).catch(function () { }); throw e; }
    var u = await runEngine('login', function () { return eng().run(function () { return RposEngine.publicUser(); }); });
    if (!u.ok) throw appErr('INTERNAL', u.error);
    var out = { token: 'supabase', user: u.data };
    if (p.withBoot) {
      var b = await runEngine('bootstrap', function () { return eng().handle('bootstrap', { outletId: p.outletId }); });
      if (!b.ok) throw appErr(b.code === 'AUTH' ? 'UNAUTHENTICATED' : 'INTERNAL', b.error);
      out.boot = decorateBoot(b.data);
    }
    return out;
  };
  function decorateBoot(b) {
    b.supabase = { stage: STAGE, readOnly: false, org: WHO.org, orgs: WHO.orgs, email: WHO.user.email };
    b.appUrl = '';
    return b;
  }

  // ---------------------------------------------------------------- menyimpan (Tahap 2b)
  function secret() {
    var s = null; try { s = localStorage.getItem('rposS_secret'); } catch (e) { /* abaikan */ }
    if (!s) { s = (crypto.randomUUID ? crypto.randomUUID() + crypto.randomUUID() : String(Math.random()) + Date.now()); try { localStorage.setItem('rposS_secret', s); } catch (e) { /* abaikan */ } }
    return s;
  }
  /** PIN supervisor di dalam data aksi dicocokkan dulu di server (hash PIN tidak pernah ke browser) */
  async function resolvePins(p) {
    var want = {};
    (function walk(x, outlet) {
      if (!x || typeof x !== 'object') return;
      if (x.outletId) outlet = x.outletId;
      if (typeof x.pin === 'string' || typeof x.pin === 'number') want[String(x.pin).trim() + '|' + (outlet || '')] = [String(x.pin).trim(), outlet || ''];
      Object.keys(x).forEach(function (k) { if (x[k] && typeof x[k] === 'object') walk(x[k], outlet); });
    })(p, '');
    var map = {};
    for (var k in want) {
      if (!/^\d{4,8}$/.test(want[k][0])) continue;
      map[k] = await rpc('rpos_pin_check', { p_org: orgId(), p_pin: want[k][0], p_outlet: want[k][1] || null });
    }
    eng().setPins(map);
  }
  function small(d) { try { var j = JSON.stringify(d); return j && j.length < 6000 ? d : null; } catch (e) { return null; } }
  /** perubahan yang sudah tersimpan langsung dipakai di cache perangkat (tanpa unduh ulang) */
  function applyLocal(ops, res) {
    var E = eng(), byI = {}, dels = {};
    (res.rows || []).forEach(function (x) { byI[x.i] = x; });
    var aud = {}; (res.audit || []).forEach(function (x) { aud[x.i] = x; });
    var SECRET = { fonnteToken: 1, biteshipKey: 1, midtransServerKey: 1 };
    ops.forEach(function (op, i) {
      var cur = E.getStore(op.e);
      if (!cur) return;                                   // belum pernah dimuat: akan diambil dari server saat diperlukan
      if (op.t === 'set') {
        var v = SECRET[op.key] ? (op.value ? '••••' : '') : (op.value === null || op.value === undefined ? '' : String(op.value));
        var srow = cur.filter(function (x) { return x.key === op.key; })[0];
        if (srow) { srow.value = v; srow.updatedAt = new Date().toISOString(); } else cur.push({ key: op.key, value: v, updatedAt: new Date().toISOString() });
        return;
      }
      if (op.t === 'audit') {
        if (!aud[i]) return;
        var a = Object.assign({}, op.row, { prevHash: aud[i].prevHash, hash: aud[i].hash });
        hide(a, '__k', { id: a.id }); hide(a, '__rv', 1); cur.push(a); return;
      }
      var x = byI[i];
      if (!x) return;
      if (op.t === 'del') { (dels[op.e] = dels[op.e] || {})[op.at] = 1; return; }
      var row = {};
      META[op.e].f.forEach(function (f) { if (f[0].charAt(0) !== '_') { var v = op.row[f[0]]; row[f[0]] = v === undefined || v === null ? '' : (f[2] === 'json' && typeof v === 'object' ? JSON.stringify(v) : v); } });
      if (op.e === 'Stock') row.key = row.outletId + '|' + row.productId;
      hide(row, '__k', x.k); hide(row, '__rv', x.rv); hide(row, '_line', x.k.line_no === undefined ? null : Number(x.k.line_no)); hide(row, '_row', null);
      if (op.t === 'upd' && op.at >= 2 && op.at - 2 < cur.length) cur[op.at - 2] = row; else cur.push(row);
    });
    Object.keys(dels).forEach(function (e) {
      var cur = E.getStore(e); Object.keys(dels[e]).map(Number).sort(function (a, b) { return b - a; }).forEach(function (r) { cur.splice(r - 2, 1); });
    });
  }
  /** satu aksi tulis: jalankan aturan asli → kirim paket → ulang otomatis bila bentrok dengan perangkat lain */
  async function runWrite(key, action, payload, opId, accept, runFn) {
    var srv = SRV && SRV.mode === 'srv';
    for (var attempt = 1; ; attempt++) {
      if (!srv) await resolvePins(payload);
      var r;
      try { r = await runEngine(key, runFn || function () { return eng().handle(action, payload, true); }); }
      catch (e0) { eng().rollback(); throw e0; }
      if (!r.ok) { eng().rollback(); return { ok: false, code: r.code || 'ERR', error: r.error }; }
      if (accept && !accept(r.data)) { eng().rollback(); return { ok: true, data: r.data }; }   // gagal di aturan bisnis: tidak ada yang disimpan
      if (!r.ops.length) { eng().commit(); await afterOk(r.io); return { ok: true, data: r.data }; }
      var res, up = (r.io && r.io.uploads) || [];
      try {
        await putFiles(up);
        res = srv ? await rpc('rpos_apply_srv', { p_org: orgId(), p_action: key, p_ops: r.ops, p_op_id: null })
                  : await rpc('rpos_apply', { p_org: orgId(), p_action: key, p_ops: r.ops, p_op_id: opId || null, p_result: opId ? small(r.data) : null });
      } catch (e) {
        eng().rollback();
        await dropFiles(up.map(function (x) { return x.path; }));
        var f = toFail(e);
        if (f.code === 'CONFLICT' && attempt < 6) {
          var names = {}; r.ops.forEach(function (o) { names[o.e] = 1; });
          await Promise.all(Object.keys(names).map(function (n) { return load(n, true); }));
          await new Promise(function (ok) { setTimeout(ok, 80 * attempt + Math.random() * 200); });
          continue;
        }
        if (f.code === 'READ_ONLY') WHO_AT = 0;
        return { ok: false, code: f.code === 'UNAUTHENTICATED' ? 'AUTH' : 'ERR', error: f.message };
      }
      if (res && res.dup) {   // sudah tersimpan sebelumnya (kiriman ulang): ambil data terbaru dari server
        eng().commit();
        Object.keys(LOADED).forEach(function (n) { if (LOADED[n]) LOADED[n].at = 0; });
        return { ok: true, data: res.result || r.data };
      }
      eng().commit();
      applyLocal(r.ops, res || {});
      await afterOk(r.io);
      return { ok: true, data: r.data };
    }
  }
  /** antrean offline kasir: setiap operasi = satu transaksi, anti-dobel memakai opId */
  async function runSync(p) {
    var ops = (p.ops || []).slice(0, 60), results = [];
    for (var i = 0; i < ops.length; i++) {
      var o = ops[i];
      var w = await runWrite('sync:' + o.op, 'sync', { ops: [o] }, o.opId, function (d) { return d && d.results && d.results[0] && d.results[0].ok; });
      if (!w.ok) { if (w.code === 'AUTH') throw appErr('UNAUTHENTICATED', w.error); results.push({ opId: o.opId, ok: false, error: w.error }); continue; }
      var one = (w.data && w.data.results && w.data.results[0]) || { opId: o.opId, ok: true, data: w.data };
      results.push(one);
    }
    return { results: results, serverTime: new Date().toISOString() };
  }

  // ---------------------------------------------------------------- pengguna & kata sandi (Tahap 2c)
  function usersOut(list) {
    var R = eng().roles();
    return (list || []).map(function (u) { return Object.assign({}, u, { roleLabel: R[u.role] || u.role }); });
  }
  async function usersList() { await whoami(); return usersOut(await rpc('rpos_users_list', { p_org: orgId() })); }
  async function usersSave(p) {
    await whoami();
    if (p.password) throw appErr('VALIDATION', 'Kata sandi diatur sendiri oleh pemilik akun di Platform Inti. Kosongkan kolom kata sandi.');
    var list = await rpc('rpos_user_save', { p_org: orgId(), p: p });
    if (LOADED.Users) LOADED.Users.at = 0;
    WHO_AT = 0;
    return usersOut(list);
  }
  async function changePassword(p) {
    var s = await needSession(), email = s.user && s.user.email;
    if (!p.newPassword || String(p.newPassword).length < 6) throw appErr('VALIDATION', 'Kata sandi baru minimal 6 karakter.');
    var chk = await withTimeout(client().auth.signInWithPassword({ email: email, password: String(p.oldPassword || '') }));
    if (chk.error) throw appErr('VALIDATION', 'Kata sandi lama salah.');
    var r = await withTimeout(client().auth.updateUser({ password: String(p.newPassword) }));
    if (r.error) throw r.error;
    return { ok: true, pinReset: false };
  }

  async function call(req, opt) {
    var action = String(req.action || ''), p = req.payload || {};
    try {
      if (action === 'ping' || action === 'setup.status') {
        var brand = {}; try { brand = JSON.parse(localStorage.getItem('rposS.brand') || '{}') || {}; } catch (e) { /* abaikan */ }
        return { ok: true, data: { ok: true, needsSetup: false, version: window.RposEngine ? RposEngine.VERSION : '', storeName: brand.storeName || 'Retail POS', supabase: true } };
      }
      if (action === 'setup.init') return { ok: false, code: 'ERR', error: 'Instalasi pertama tidak dipakai di versi Supabase. Organisasi dibuat di Platform Inti.' };
      if (action.indexOf('pub.') === 0) return SRV ? await srvPub(action, p) : await pubCall('pub', { action: action, payload: p });
      if (action === 'login') return { ok: true, data: await queued(function () { return H.login(p); }) };
      if (LATER[action]) return { ok: false, code: 'ERR', error: LATER[action] };
      if (action === 'users.list') return { ok: true, data: await queued(usersList) };
      if (action === 'users.save') return { ok: true, data: await queued(function () { return usersSave(p); }) };
      if (action === 'me.password') return { ok: true, data: await queued(function () { return changePassword(p); }) };
      if (action === 'sync') return await queued(async function () { await whoami(); eng().setProp('RPOS_SECRET', secret()); prepIo('sync'); return { ok: true, data: await runSync(p) }; });
      if (SERVER.test(action) && !SRV) return await queued(async function () { await whoami(); return delegate(action, p); });
      if (WRITE.test(action)) return await queued(async function () {
        await whoami(); eng().setProp('RPOS_SECRET', secret()); prepIo(action);
        var w;
        try { w = await runWrite(action, action, p, null); }
        catch (e) { if (e && e.delegate) return delegate(action, p); throw e; }
        if (w.ok && w.data && (action === 'settings.save' || action === 'shop.settings')) {   // kunci rahasia tidak pernah ditampilkan balik
          ['fonnteToken', 'biteshipKey', 'midtransServerKey'].forEach(function (k) { if (w.data[k]) w.data[k] = '••••'; });
        }
        return w;
      });
      if (!READ.test(action)) return { ok: false, code: 'ERR', error: READ_ONLY_MSG, readOnly: true };
      return await queued(async function () {
        await whoami(); eng().setProp('RPOS_SECRET', secret()); prepIo(action);
        var r;
        try { r = await runEngine(action, function () { return eng().handle(action, p); }); }
        catch (e) { if (e && e.delegate) return delegate(action, p); throw e; }
        if (r.readOnly) { LOADED = {}; eng().dropStore(); return { ok: false, code: 'ERR', error: READ_ONLY_MSG }; }
        if (!r.ok) return { ok: false, code: r.code || 'ERR', error: r.error };
        return { ok: true, data: action === 'bootstrap' ? decorateBoot(r.data) : r.data };
      });
    } catch (e) {
      return fail(e);   // galat jaringan dilempar → api() menandai offline
    }
  }

  // ---------------------------------------------------------------- Edge Function "rpos" (Tahap 3)
  function edgeUrl() { return cfg().url + '/functions/v1/rpos'; }
  async function edge(body, auth) {
    var p = cfgProblem(); if (p) throw appErr('SETUP', p);
    var h = { 'Content-Type': 'application/json', apikey: cfg().key };
    if (auth) h.Authorization = 'Bearer ' + auth;
    body.app = location.origin + location.pathname;   // alamat aplikasi ini (untuk link lacak pesanan)
    var r = await Promise.race([fetch(edgeUrl(), { method: 'POST', headers: h, body: JSON.stringify(body) }),
      new Promise(function (_, rej) { setTimeout(function () { rej(netErr('Layanan server tidak menjawab (timeout).')); }, 150000); })]);
    var j = null; try { j = await r.json(); } catch (e) { j = null; }
    if (!j || typeof j !== 'object') {
      if (r.status === 404) throw appErr('SETUP', 'Layanan server "rpos" (Edge Function) belum dipasang di Supabase. Lihat Panduan Tahap 3, langkah Edge Function.');
      throw appErr('INTERNAL', 'Layanan server menjawab kode ' + r.status + '.');
    }
    return j;
  }
  /** aksi pengguna yang dijalankan di server (butuh kunci rahasia / layanan luar) */
  async function delegate(action, p) {
    eng().rollback();
    var s = await withTimeout(client().auth.getSession()), tok = s && s.data && s.data.session && s.data.session.access_token;
    if (!tok) throw appErr('UNAUTHENTICATED', 'Sesi berakhir. Silakan login kembali.');
    var j = await edge({ route: 'api', org: orgId(), action: action, payload: p }, tok);
    if (j.ok && action !== 'mp.channels' && action !== 'shop.quoteAdmin') Object.keys(LOADED).forEach(function (n) { if (LOADED[n]) LOADED[n].at = 0; });   // data diubah di server
    if (j.ok === false && j.code === 'AUTH') WHO_AT = 0;
    return j;
  }
  /** toko online publik & struk digital: tanpa login, kode toko = ID organisasi di link (?toko=… / &org=…) */
  function shopOrg() {
    var t = '';
    try { var q = new URLSearchParams(location.search); t = q.get('toko') || q.get('org') || ''; } catch (e) { /* abaikan */ }
    if (/^[0-9a-f-]{36}$/i.test(t)) { try { localStorage.setItem('rposS_shop', t); } catch (e) { /* abaikan */ } return t; }
    try { return localStorage.getItem('rposS_shop') || ''; } catch (e) { return ''; }
  }
  async function pubCall(route, body) {
    var org = shopOrg();
    if (!org) return { ok: false, code: 'ERR', error: 'Link toko tidak lengkap (kode toko tidak ada). Minta link terbaru dari penjual.' };
    return edge(Object.assign({ route: route, org: org }, body));
  }
  /** di Edge Function: aksi toko online publik */
  async function srvPub(action, p) {
    return queued(async function () {
      await whoami(); prepIo(action);
      var w = await runWrite(PUB_WRITE.test(action) ? action : 'pub.other', action, p, null, null, function () { return eng().handlePub(action, p); });
      return w.ok ? { ok: true, data: w.data } : w;
    });
  }
  /** di Edge Function: tugas terjadwal (daily | shopHourly) */
  async function job(name) {
    return queued(async function () {
      await whoami(); prepIo('job.' + name);
      return runWrite(name === 'daily' ? 'job.daily' : 'job.shop', null, {}, null, null, function () { return eng().handleFn(name); });
    });
  }
  /** di Edge Function: HTML struk digital */
  async function receiptHtml(id) {
    return queued(async function () {
      await whoami(); prepIo('receipt');
      var r = await runEngine('fn.receipt', function () { return eng().handleFn('receipt', [String(id || '')]); });
      eng().rollback();
      if (!r.ok) return { ok: false, code: 'ERR', error: r.error };
      return { ok: true, data: { html: r.io && r.io.html } };
    });
  }
  /** halaman ?struk=ID&org=ORG (dibuka pelanggan dari WhatsApp) */
  async function showReceipt() {
    var id = new URLSearchParams(location.search).get('struk') || '', html;
    try { var j = await pubCall('struk', { id: id }); html = j.ok ? j.data.html : null; if (!html) throw new Error(j.error || 'Struk tidak ditemukan.'); }
    catch (e) { html = '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><p style="font:16px system-ui;text-align:center;margin:60px 16px">' + String((e && e.message) || e).replace(/</g, '&lt;') + '</p>'; }
    document.open(); document.write(html); document.close();
  }
  function receiptLink(id) { return location.origin + location.pathname + '?struk=' + encodeURIComponent(id) + '&org=' + encodeURIComponent(orgId() || ''); }

  async function signOut() {
    resetData(); setPiOrg(null);
    try { await client().auth.signOut({ scope: 'local' }); } catch (e) { /* abaikan */ }
  }
  async function switchOrg(id) { setPiOrg(id); resetData(); }

  return {
    STAGE: STAGE, BUILD: BUILD, readOnly: false, READ_ONLY_MSG: READ_ONLY_MSG,
    call: call, signOut: signOut, switchOrg: switchOrg, whoami: whoami, cfgProblem: cfgProblem,
    orgId: function () { return orgId() || ''; }, receiptLink: receiptLink, showReceipt: showReceipt,
    /** dipakai Edge Function "rpos" saja */
    server: function (cfgSrv) { SRV = cfgSrv; if (SRV && SRV.mode === 'srv') WHO_AT = 0; return this; },
    job: job, receiptHtml: receiptHtml,
    capacity: function () { return rpc('rpos_capacity', { p_org: orgId() }); },
    _debug: { META: META, LOADED: function () { return LOADED; }, NEEDS: function () { return NEEDS; }, load: load, toGas: toGas, sortRows: sortRows }
  };
})();
