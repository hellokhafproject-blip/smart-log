/**
 * js/defaults.js
 * Kamus I18N (ID/EN), Data Referensi UMK/Glosarium & Default State Smart Log V2.
 * Diekstrak secara modular (v2.8.18) dari smart-log-v2.html.
 */
(function (global) {
  'use strict';

const I18N = {
  id: {
    hello:'Halo', ownerMode:'Mode Owner', guestMode:'Mode Kru/Klien',
    navOverview:'Ringkasan Utama', navCalc:'Kalkulator Harga', navCatalog:'Katalog Paket',
    navCatat:'Catat Pekerjaan', navLog:'Riwayat Log', navSum:'Laporan & Analitik',
    navSched:'Jadwal & Booking', navTasks:'Task Manager', navInv:'Buat Invoice',
    navAi:'Smart Assistant', navNotif:'Audit & Peringatan', navHelp:'Pusat Bantuan', navSet:'Pengaturan',
    secOps:'Operasional', secMgmt:'Manajemen & Klien', secSys:'Sistem',
    searchPlaceholder:'Cari log (status:draft tipe:catat)',
    heroTitle:'Smart Log Studio Suite', heroSub:'Hitung harga jual aman dengan rumus V2, kelola paket layanan, jadwal, tugas, invoice JPEG/PDF, dan pantau target bisnis.',
    heroBtn:'Catat Job Baru', calcBtn:'Hitung Harga',
    kpiJobs:'Job Tercatat', kpiRev:'Total Pemasukan', kpiNj:'Rata-rata Laba/Jam', kpiLow:'Di Bawah Target',
    maskedNotice:'Mode Kru/Klien aktif: HPP, biaya tetap, margin laba, analitik, dan pengaturan dikunci dan tidak dirender ke layar.',
    periodMonth:'Bulan Ini', periodQuarter:'Kuartal Ini', periodYear:'Tahun Ini', periodAll:'Semua Periode'
  },
  en: {
    hello:'Hello', ownerMode:'Owner Mode', guestMode:'Crew/Client Mode',
    navOverview:'Dashboard', navCalc:'Price Calculator', navCatalog:'Service Catalog',
    navCatat:'Log Job', navLog:'Activity Log', navSum:'Reports & Analytics',
    navSched:'Schedule & Booking', navTasks:'Task Manager', navInv:'Invoice Builder',
    navAi:'Smart Assistant', navNotif:'Audit & Alerts', navHelp:'Help Center', navSet:'Settings',
    secOps:'Operations', secMgmt:'Management & Client', secSys:'System',
    searchPlaceholder:'Search log (status:draft type:catat)',
    heroTitle:'Smart Log Studio Suite', heroSub:'Price jobs safely with V2 formulas, manage service packages, schedules, tasks, JPEG/PDF invoices, and track business goals.',
    heroBtn:'New Job Entry', calcBtn:'Calculate Price',
    kpiJobs:'Logged Jobs', kpiRev:'Total Revenue', kpiNj:'Avg Net / Hour', kpiLow:'Below Target',
    maskedNotice:'Crew/Client Mode active: COGS, overhead, profit margins, analytics, and settings are locked and omitted from the screen.',
    periodMonth:'This Month', periodQuarter:'This Quarter', periodYear:'This Year', periodAll:'All Time'
  }
};

const UMK_REGIONS = [
  { name:'Kab. Kudus (2026)', umk:2818585 }, { name:'Kota Semarang', umk:3454827 }, { name:'Kab. Jepara', umk:2610224 },
  { name:'Kab. Demak', umk:2940716 }, { name:'Kab. Pati', umk:2332350 }, { name:'Kota Surakarta (Solo)', umk:2416560 },
  { name:'Kab. Banyumas', umk:2338410 }, { name:'DI Yogyakarta', umk:2655041 }, { name:'DKI Jakarta', umk:5396761 },
  { name:'Kota Bandung', umk:4482914 }, { name:'Kota Bekasi', umk:5690752 }, { name:'Kab. Karawang', umk:5599593 },
  { name:'Kota Bogor', umk:5126897 }, { name:'Kota Tangerang', umk:5069708 }, { name:'Kota Surabaya', umk:4961753 },
  { name:'Kota Malang', umk:3507693 }, { name:'Kab. Sidoarjo', umk:4870511 }, { name:'Kota Denpasar', umk:3298116 },
  { name:'Kab. Badung', umk:3534338 }, { name:'Kota Mataram', umk:2859620 }, { name:'Kota Medan', umk:4014072 },
  { name:'Kota Batam', umk:4989600 }, { name:'Kota Pekanbaru', umk:3675937 }, { name:'Kota Palembang', umk:3916635 },
  { name:'Kota Bandar Lampung', umk:3305367 }, { name:'Kota Balikpapan', umk:3701508 }, { name:'Kota Samarinda', umk:3724437 },
  { name:'Kota Banjarmasin', umk:3599192 }, { name:'Kota Pontianak', umk:3024820 }, { name:'Kota Makassar', umk:3880136 }, { name:'Kota Manado', umk:3824264 }
];
const FEE_PRESETS = [
  { label:'Tunai (Cash) / Transfer Bank Langsung (0%)', labelEn:'Cash / Direct Bank Transfer (0%)', val:0 },
  { label:'QRIS Standar BI (0,7%)', labelEn:'Standard QRIS MDR (0.7%)', val:0.007 },
  { label:'Virtual Account / E-Wallet (1,5%)', labelEn:'Virtual Account / E-Wallet (1.5%)', val:0.015 },
  { label:'Kartu Kredit / Payment Gateway (2,9%)', labelEn:'Credit Card / Payment Gateway (2.9%)', val:0.029 },
  { label:'Marketplace / Platform Jasa (5%)', labelEn:'Marketplace / Platform Fee (5%)', val:0.05 }
];

const GL_DATA = {
  umk:{id:'Patokan Upah Minimum Kabupaten/Kota sebagai lantai pendapatan bulanan agar usaha tidak rugi.',en:'Regional Minimum Wage baseline used as your monthly income floor.'},
  level:{id:'Tahap pengalaman (Pemula–Senior) yang otomatis mengatur pengali target gaji dan jam produktif.',en:'Experience tier that scales salary multiplier and billable utilization.'},
  freelanceFactor:{id:'Pengali 1,3× sebagai cadangan karena pekerja lepas tidak mendapat BPJS, THR, atau cuti berbayar.',en:'1.3x buffer because freelancers lack paid leave and benefits.'},
  utilisasi:{id:'Porsi jam kerja yang benar-benar menghasilkan uang (jam produktif).',en:'Share of working hours that directly earn revenue.'},
  overhead:{id:'Biaya rutin bulanan dibagi total jam produktif per bulan.',en:'Monthly fixed costs divided by monthly billable hours.'},
  gear:{id:'Penyusutan otomatis: (Harga Beli × Porsi Kerja × (1 − Nilai Sisa)) ÷ Umur Alat.',en:'Auto depreciation: (Price × Work Share × (1 − Residual)) ÷ Lifespan.'},
  hppModal:{id:'Modal HPP: Upah kerja + overhead + biaya langsung + risiko kontingensi.',en:'Break-Even Cost (COGS): Labor + overhead + direct costs + contingency.'},
  profitTier:{id:'Margin laba bersih dihitung dari Harga Jual agar saat dipotong pajak/fee tidak tekor.',en:'Net margin calculated on Selling Price so fees never erode profit.'},
  cekPasar:{id:'Perbandingan harga paketmu terhadap rentang harga vendor lain di daerahmu (Min / Tengah / Atas).',en:'Compares your calculated price against local vendor market ranges (Low / Mid / High).'},
  directCost:{id:'Biaya langsung yang keluar khusus untuk 1 proyek ini (bensin, makan, asisten, cetak, sewa lokasi).',en:'Direct out-of-pocket expenses for this specific job (transport, meals, assistant, print).'},
  talangan:{id:'Biaya pihak ketiga (cetak album, MUA, vendor lain) yang ditagihkan terpisah + handling 10% agar tidak memotong margin jasamu.',en:'Pass-through third-party costs (album print, MUA) billed separately + 10% handling without cutting your service margin.'},
  modifier:{id:'Tambahan harga opsional (mis. Weekend +10%, Express +35%, Drone) yang otomatis menambah total tagihan di Kalkulator.',en:'Optional price add-ons (Weekend +10%, Express +35%, Drone) added on top of the package.'},
  kesulitan:{id:'Pengali tingkat kerumitan acara (Mudah 1.0×, Standar 1.15×, Sulit 1.3×).',en:'Event complexity multiplier (1.0x, 1.15x, 1.3x).'},
  feePayment:{id:'Potongan admin metode pembayaran (Tunai/Transfer = 0%, QRIS = 0,7%). Masuk ke pembagi Harga Jual agar profit bersih utuh.',en:'Payment transaction fee (Cash/Transfer = 0%, QRIS = 0.7%). Protects net profit margin.'},
  pajak:{id:'Persentase pajak penghasilan/PPN (misal 0,5% = 0.005).',en:'Tax percentage deducted from gross revenue (e.g. 0.005).'},
  nj:{id:'Nilai Jam (Laba Bersih ÷ Jam Aktual). Mengukur berapa rupiah bersih yang kamu hasilkan per 1 jam kerja.',en:'Hourly Yield (Net Profit ÷ Actual Hours). Shows net profit earned per hour worked.'},
  overrun:{id:'Kondisi ketika jam kerja atau biaya aktual di lapangan melebihi perkiraan awal saat deal.',en:'Occurs when actual hours or costs exceed the initial estimate.'},
  estimasiVsAktual:{id:'Perbandingan jam & biaya awal vs kenyataan di lapangan.',en:'Compares quoted hours & costs against actual field work.'},
  impas:{id:'Jumlah minimal peserta pada paket Volume agar tidak rugi (titik impas).',en:'Minimum participants needed in Volume packages to break even.'},
  jamTetap:{id:'Jam persiapan & koordinasi acara massal di luar waktu memotret per orang.',en:'Fixed setup & coordination hours outside per-person shooting speed.'},
  tarifUmum:{id:'Patokan bayaran standar yang biasa ditawarkan vendor lokal untuk peran freelance tersebut.',en:'Typical local vendor rate offered for that freelance role.'},
  logoText:{id:'Teks kotak monokrom yang muncul di kop Invoice jika kamu belum mengunggah gambar logo.',en:'Monochrome text badge shown on the Invoice header when no logo image is uploaded.'},
  ownerPin:{id:'PIN 4–6 digit untuk mengunci akses kembali ke Mode Owner saat perangkat dipinjam Crew atau Klien.',en:'4–6 digit PIN that locks switching back to Owner Mode when Crew or Clients use this device.'},
  appToken:{id:'Kata sandi rahasia tambahan untuk endpoint Apps Script (samakan dengan APP_TOKEN di Script Properties).',en:'Optional secret token for Apps Script doPost (must match APP_TOKEN in Script Properties).'}
};
const GL_LABELS = {
  umk:{id:'UMK (Upah Minimum)',en:'UMK (Regional Min. Wage)'},
  level:{id:'Level Keahlian',en:'Skill Tier'},
  freelanceFactor:{id:'Faktor Freelance (1,3×)',en:'Freelance Factor (1.3x)'},
  utilisasi:{id:'Utilisasi Jam Produktif',en:'Billable Utilization'},
  overhead:{id:'Overhead Bulanan',en:'Monthly Overhead'},
  gear:{id:'Penyusutan Alat (Gear)',en:'Gear Depreciation'},
  hppModal:{id:'HPP / Modal Dasar',en:'COGS / Break-Even Cost'},
  profitTier:{id:'Profit Tier (Margin)',en:'Profit Tier (Margin)'},
  cekPasar:{id:'Cek Pasar',en:'Market Check'},
  directCost:{id:'Direct Cost (Biaya Langsung)',en:'Direct Cost'},
  talangan:{id:'Biaya Talangan (Pass-Through)',en:'Pass-Through Cost'},
  modifier:{id:'Modifier / Add-On',en:'Modifier / Add-On'},
  kesulitan:{id:'Tingkat Kesulitan',en:'Difficulty Multiplier'},
  feePayment:{id:'Fee Payment / Admin',en:'Payment Gateway Fee'},
  pajak:{id:'Pajak (Tax)',en:'Tax Rate'},
  nj:{id:'Nilai Jam (NJ)',en:'Hourly Yield (NJ)'},
  overrun:{id:'Overrun (Pembengkakan)',en:'Overrun'},
  estimasiVsAktual:{id:'Estimasi vs Aktual',en:'Estimate vs Actual'},
  impas:{id:'Titik Impas (BEP Volume)',en:'Break-Even Point (Volume)'},
  jamTetap:{id:'Jam Tetap Acara',en:'Fixed Event Hours'},
  tarifUmum:{id:'Tarif Umum Vendor',en:'Market Freelance Rate'},
  logoText:{id:'Teks Logo Invoice',en:'Invoice Logo Text'},
  ownerPin:{id:'PIN Kunci Mode Owner',en:'Owner Lock PIN'},
  appToken:{id:'App Token (doPost)',en:'App Token (doPost)'}
};

const STD_CATS = ['Wedding', 'Lamaran & Prewed', 'Wisuda & Keluarga', 'Komersial & Produk', 'Event & Dokumentasi', 'Lainnya'];

function defaultState() {
  return {
    lang:'id', theme:'dark', roleMode:'owner', privacyMode:false, ownerPin:'', ownerPinHash:'',
    brand:{ mode:'preset', presetId:'cam', dotColor:'#EF4444', customDataUrl:'', title:'SMART LOG', subtitle:'by KHAF PROJECT' },
    vendor:{ name:'Kudus Studio Foto', email:'halo@kudusstudio.id', ig:'@kudusstudio.id', wa:'', addr:'Kabupaten Kudus, Jawa Tengah', bank:'Bank Jago Syariah (1234 5678 90)\nShopeePay / QRIS a.n. Kudus Studio', logoText:'KUDUS\nSTUDIO', logoImg:'' },
    cfg:{
      wilayah:'Kabupaten Kudus', umk:2818585, level:'Pemula', faktorFreelance:1.15,
      hariKerja:22, jamHari:8, utilisasiOverride:'', feePayment:0.007, pajak:0, kontingensi:0.05,
      handlingPassThrough:0.10, tarifTransportKm:1500, tarifAsistenJam:30000, detikCulling:5,
      roundJob:10000, roundVolume:2500, freelancePremiumMult:1.25, roundFreelance:5000, makanFreelance:30000,
      goalRevenue:5000000, goalJobs:6, defaultLanding:'home',
      tiers:{ 'Batas Bawah':0, 'Aman':0.15, 'Standar':0.25, 'Premium':0.38, 'Prestige':0.50 },
      levels:{ 'Pemula':{factor:1,util:0.50}, 'Menengah':{factor:1.5,util:0.55}, 'Profesional':{factor:2.5,util:0.65}, 'Senior / Spesialis':{factor:4,util:0.70} },
      kesulitan:{ 'Mudah':1.0, 'Standar':1.15, 'Sulit':1.30 },
      clientTypes:[
        { name:'Personal', addKont:0, revFactor:1.0, piutang:0 },
        { name:'Keluarga', addKont:0, revFactor:1.0, piutang:0 },
        { name:'Kelompok', addKont:0.02, revFactor:1.2, piutang:0 },
        { name:'Instansi', addKont:0.03, revFactor:1.5, piutang:0.03 },
        { name:'Massal (Sekolah/Kampus)', addKont:0.05, revFactor:1.5, piutang:0.03 }
      ],
      dense:'', tdense:'', fz:'15', acc:'#6a47e0', rad:'20', shadow:'soft', anim:'on', collapsed:'',
      showHero:true, showKpi:true, showAgenda:true, showCalc:true, showCatalog:true, showCatat:true, showLog:true, showSched:true, showTasks:true, showInv:true, showAi:false, showSum:true, showNotif:true, showHelp:true,
      brandName:'Smart Log', brandIcon:'cam', brandLogo:'', brandPreset:'cam', brandRecDot:'#EF4444', launchTitle:'SMART LOG', launchSub:'by KHAF PROJECT', tabTitle:'', tabIcon:'none',
      clientCtrl:{ showProgress:true, showBilling:true, lockDownload:'auto', showPortfolio:true, showConcierge:true, sessionStage:2, deliveryUrl:'' }, heroIdx:0, heroColor:'', heroImg:'', heroOverlay:0.45, heroTitle:'', heroSub:'', tabStyle:'classic', moodboard:'studio-default', lastDarkMoodboard:'studio-default',
      nOk:true, nSt:true, autoNotif:true, autoSave:true, daily:true, dailyHour:18, gasUrl:'', webhookUrl:'', geminiKey:'', geminiModel:'gemini-3.8-flash', geminiCustomModel:'', aiPersona:'tactical_copilot', hasBackendAiKey:false, invPrefix:'KP-', invQuote:'', timeGuardOn:true, workStartHour:7, workEndHour:21, clientSessionDays:60, sopKeepDays:14, aiPromptSys:'', aiPromptExtra:''
    },
    gearOwned:[
      { id:'g1', name:'Mini PC Geekom IT13 (i7, 32GB)', cat:'Komputer', price:9900000, buyDate:'2024-03-08', lifeMo:48, resPct:0.15, photoPct:0.70, active:true },
      { id:'g2', name:'Handphone Redmi Note 9 Pro', cat:'Komunikasi', price:3600000, buyDate:'2021-02-01', lifeMo:36, resPct:0, photoPct:0.30, active:true },
      { id:'g3', name:'Godox V1S + AK-R1', cat:'Lighting', price:3500000, buyDate:'2026-11-13', lifeMo:48, resPct:0.20, photoPct:1.0, active:true },
      { id:'g4', name:'HDD 2,5" 500GB + enklosur', cat:'Storage', price:850000, buyDate:'2017-06-01', lifeMo:36, resPct:0, photoPct:1.0, active:true }
    ],
    gearRent:[
      { id:'r1', name:'Paket a6400 + Sigma 30mm + 2 flash', rate:150000 },
      { id:'r2', name:'Paket a7C + Sigma 35mm f/1.4 + 2 flash', rate:150000 },
      { id:'r3', name:'iPhone 14 Pro 256GB (WCC)', rate:0 }
    ],
    overhead:[
      { id:'o1', name:'Software editing (Lightroom/Photoshop)', tier:'Starter', amount:150000, active:true },
      { id:'o2', name:'Storage cloud & backup', tier:'Starter', amount:50000, active:true },
      { id:'o3', name:'Internet & listrik (porsi kerja)', tier:'Starter', amount:100000, active:true },
      { id:'o4', name:'Pulsa / paket data kerja', tier:'Starter', amount:50000, active:true },
      { id:'o5', name:'Marketing minimal (IG, boost)', tier:'Starter', amount:100000, active:true },
      { id:'o6', name:'Dana ganti alat (cadangan)', tier:'Growth', amount:150000, active:false }
    ],
    katalogLayanan:[
      { id:'kl1', category:'Lamaran & Prewed', name:'Foto Lamaran (3 jam)', adm:0.5, surv:0, trip:1, shoot:3, raw:350, fin:40, editMin:4, revPct:0.15, deliv:0.5, dc:50000, diff:'Mudah', mLow:450000, mMid:750000, mHigh:1300000, publicPrice:650000, deliverables:'3 jam liputan, 40 foto edit, Google Drive', showPublic:true },
      { id:'kl2', category:'Lamaran & Prewed', name:'Prewedding Outdoor (5 jam)', adm:2, surv:2, trip:2, shoot:5, raw:900, fin:50, editMin:10, revPct:0.25, deliv:1, dc:250000, diff:'Standar', mLow:1500000, mMid:2500000, mHigh:4000000, publicPrice:2500000, deliverables:'5 jam sesi outdoor, 50 foto retouch, 2 cetak 16R', showPublic:true },
      { id:'kl3', category:'Wedding', name:'Pernikahan Akad + Resepsi (8 jam)', adm:3, surv:2, trip:2, shoot:8, raw:2500, fin:300, editMin:3, revPct:0.2, deliv:2, dc:400000, diff:'Sulit', mLow:2500000, mMid:4000000, mHigh:6500000, publicPrice:3800000, deliverables:'8 jam liputan, 300 foto edit, 1 album kolase', showPublic:true },
      { id:'kl4', category:'Wisuda & Keluarga', name:'Wisuda Personal (1,5 jam)', adm:0.5, surv:0.5, trip:1, shoot:1.5, raw:200, fin:20, editMin:4, revPct:0.2, deliv:0.5, dc:50000, diff:'Mudah', mLow:500000, mMid:750000, mHigh:1200000, publicPrice:750000, deliverables:'1.5 jam sesi kampus, 20 foto edit', showPublic:true },
      { id:'kl5', category:'Wisuda & Keluarga', name:'Foto Keluarga (1,5 jam)', adm:0.5, surv:0.5, trip:1, shoot:1.5, raw:150, fin:15, editMin:6, revPct:0.2, deliv:0.5, dc:50000, diff:'Standar', mLow:600000, mMid:950000, mHigh:1500000, publicPrice:950000, deliverables:'1.5 jam sesi, 15 foto edit', showPublic:true }
    ],
    katalogVolume:[
      { id:'kv1', name:'Foto Raport TK/SD (per anak)', fixHr:3, speed:20, rawPer:3, editMinPer:1.5, revPct:0.1, delivHr:1, printCost:3000, packCost:1000, dcFix:150000 },
      { id:'kv2', name:'Wisuda Kolektif (per anak)', fixHr:4, speed:10, rawPer:5, editMinPer:3, revPct:0.15, delivHr:1.5, printCost:15000, packCost:3000, dcFix:250000 },
      { id:'kv3', name:'Yearbook / Buku Tahunan (per siswa)', fixHr:6, speed:12, rawPer:6, editMinPer:6, revPct:0.2, delivHr:3, printCost:90000, packCost:5000, dcFix:500000 }
    ],
    katalogFreelance:[
      { id:'kf1', name:'Asisten Fotografer', attend:8, trip:1.5, wait:0.5, edit:0, gearOwn:'Tidak (alat vendor)', km:30, usual:150000 },
      { id:'kf2', name:'Second Shooter', attend:8, trip:1.5, wait:0.5, edit:0, gearOwn:'Tidak (alat vendor)', km:30, usual:150000 },
      { id:'kf3', name:'WCC (Wedding Content Creator)', attend:8, trip:1.5, wait:0.5, edit:0, gearOwn:'Tidak (alat vendor)', km:30, usual:150000 },
      { id:'kf4', name:'Pengganti Fotografer Utama', attend:8, trip:1.5, wait:0.5, edit:0, gearOwn:'Tidak (alat vendor)', km:30, usual:200000 }
    ],
    modifiers:[
      { id:'m1', name:'Weekend / hari libur', type:'%', val:0.10, internalCost:0 },
      { id:'m2', name:'Peak season', type:'%', val:0.20, internalCost:0 },
      { id:'m3', name:'Express delivery (<= 3 hari)', type:'%', val:0.35, internalCost:0 },
      { id:'m4', name:'Second shooter tambahan', type:'Rp', val:500000, internalCost:300000 },
      { id:'m5', name:'Drone', type:'Rp', val:600000, internalCost:150000 }
    ],
    templates:[
      { id:'tp1', name:'Lamaran Standard Kudus', mode:'Mandiri', svc:'Foto Lamaran (3 jam)', estHours:11.5, estCost:250000, income:1500000 },
      { id:'tp2', name:'Wedding Full Day + 2nd Shooter', mode:'Mandiri', svc:'Pernikahan Akad + Resepsi (8 jam)', estHours:22, estCost:700000, income:4200000 },
      { id:'tp3', name:'Second Shooter Vendor Lokal', mode:'Freelance', svc:'Second Shooter', estHours:10, estCost:45000, income:250000 }
    ],
    seeded:false, jobs:[], invoices:[], trash:[], logs:[], notifs:[], tasks:[], bookings:[], syncQueue:[], diagLogs:[], freelancerRates:{},
    portfolio:[
      {id:'pf1',category:'Wedding',title:'Akad & Resepsi Intimate',caption:'Dokumentasi penuh momen sakral dengan tone hangat sinematik.',img:'',grad:'linear-gradient(135deg,#3b1d5e,#8a4baf)'},
      {id:'pf2',category:'Lamaran & Prewed',title:'Golden Hour Outdoor',caption:'Sesi prewedding santai di alam terbuka dengan arahan pose natural.',img:'',grad:'linear-gradient(135deg,#1e3a5f,#d97757)'},
      {id:'pf3',category:'Wisuda & Keluarga',title:'Potret Wisuda & Keluarga',caption:'Foto studio maupun outdoor yang rapi, tajam, dan siap cetak.',img:'',grad:'linear-gradient(135deg,#0f4c5c,#43aa8b)'},
      {id:'pf4',category:'Komersial & Produk',title:'Katalog Produk Brand',caption:'Pencahayaan studio presisi untuk meningkatkan daya tarik jual.',img:'',grad:'linear-gradient(135deg,#2b2d42,#6a47e0)'}
    ], draft:null
  };
}


  global.SmartLogDefaults = {
    I18N,
    UMK_REGIONS,
    FEE_PRESETS,
    GL_DATA,
    GL_LABELS,
    STD_CATS,
    defaultState
  };
})(typeof window !== 'undefined' ? window : globalThis);
