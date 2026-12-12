/**
 * js/ai-assistant.js
 * Mesin Telemetri & Local Smart Engine untuk Smart Assistant Smart Log V2.
 * Diekstrak secara modular (v2.8.17) agar terpisah dari layer UI SPA.
 */
(function (global) {
  'use strict';

  function buildAiLiveContext(ctx) {
    const { S, APP_VERSION, ACTIVE_CLIENT_ID, isClient, computeSopState, rp, localDateStr, getSetupMetrics } = ctx;
    const devMode = global.innerWidth < 768 ? 'Mobile' : global.innerWidth < 1024 ? 'Tablet' : 'Desktop';
    const curHr = new Date().getHours();
    if (isClient()) {
      const sopSummary = (
        ACTIVE_CLIENT_ID
          ? (S.bookings || []).filter(
              (b) =>
                String(b.client || '').toLowerCase().includes(ACTIVE_CLIENT_ID.toLowerCase()) ||
                String(b.title || '').toLowerCase().includes(ACTIVE_CLIENT_ID.toLowerCase())
            )
          : (S.bookings || []).slice(0, 2)
      )
        .map((b) => {
          const st = computeSopState(b);
          return `${b.title}: ${st.badgeText}${st.s.label_antrean ? ' (' + st.s.label_antrean + ')' : ''}, Kuota=${st.minQ}-${st.totalMaxQ}`;
        })
        .join(' | ');
      return `Telemetry=[Ver=${APP_VERSION}, Device=${devMode}, Jam=${curHr}:00, Online=${navigator.onLine}] | Studio=${S.vendor.name}, Paket=[${(S.katalogLayanan || []).filter((k) => k.showPublic !== false).map((k) => k.name + ':' + k.publicPrice).join('; ')}], Status_SOP=[${sopSummary}]`;
    }

    const now = new Date();
    const mJobs = (S.jobs || []).filter(
      (j) => !j.isDeleted && new Date(j.ts).getMonth() === now.getMonth() && new Date(j.ts).getFullYear() === now.getFullYear()
    );
    const revMo = mJobs.reduce((a, b) => a + (+b.income || 0), 0);
    const netMo = mJobs.reduce((a, b) => a + (+b.net || 0), 0);
    const targetLeft = Math.max(0, (S.cfg.umk || 2818585) - netMo);
    const unpaid = (S.jobs || []).filter((j) => !j.isDeleted && j.status === 'Draft');
    const last5 = (S.jobs || [])
      .filter((j) => !j.isDeleted)
      .slice(0, 5)
      .map((j) => `${j.title} (Klien: ${j.client || '-'}, ${j.status}, ${rp(j.income)})`)
      .join('; ');
    const upBookings = (S.bookings || [])
      .filter((b) => b.status !== 'Batal' && b.date >= localDateStr())
      .slice(0, 4)
      .map((b) => `${b.date} ${b.title} (${b.client || '-'})`)
      .join('; ');
    const invList = (S.invoices || [])
      .slice(0, 3)
      .map((iv) => `${iv.no}:${iv.clientName || '-'}=${rp(iv.total || 0)}`)
      .join('; ');
    const openTasks = (S.tasks || []).filter((t) => !t.done);
    const m = getSetupMetrics();

    return [
      `Telemetri=[AppVer=${APP_VERSION}, GlobalVer=${S._globalVersion || 0}, CloudQueue=${(S.syncQueue || []).length}, Conn=${navigator.onLine ? 'online' : 'offline'}, Theme=${S.theme || 'studio-default'}, Lang=${(S.lang || 'id').toUpperCase()}, Device=${devMode}, JamLokal=${curHr}:00]`,
      `Studio=${S.vendor.name}`,
      `BulanIni: Job=${mJobs.length}, Omzet=${rp(revMo)}, LabaBersih=${rp(netMo)}, TargetHidup=${rp(S.cfg.umk || 2818585)}, SisaTarget=${rp(targetLeft)}`,
      `OverheadPerJam=${rp(m.overheadJam)}, TarifLayakJam=${rp(m.tarifJam)}`,
      `5JobTerakhir=[${last5 || 'Belum ada'}]`,
      `KatalogReguler=[${(S.katalogLayanan || []).map((k) => `${k.name}:${rp(k.publicPrice)}`).join('; ')}]`,
      `KatalogFreelance=[${(S.katalogFreelance || []).map((k) => `${k.name}:${rp(k.usual)}`).join('; ')}]`,
      `Alat=[${(S.gearOwned || []).filter((g) => g.active).map((g) => g.name).join(', ')}]`,
      `DraftBelumLunas=${unpaid.length} (${rp(unpaid.reduce((a, b) => a + (+b.income || 0), 0))}), ArsipInvoice=[${invList || '-'}]`,
      `JadwalMendatang=[${upBookings || '-'}], BookingAktif=${(S.bookings || []).filter((b) => b.status !== 'Batal').length}, TugasTerbuka=${openTasks.length}`
    ].join(' | ');
  }

  function answerAssistantRichLocal(ctx, qText, opts = {}) {
    const { S, AI_LAST_OPENERS, AI_LAST_TONE, rp, localDateStr, getSetupMetrics } = ctx;
    const q = String(qText || '').toLowerCase();
    const isEn = S.lang === 'en';
    const curHr = new Date().getHours();
    const cfg = (S && S.cfg) || {};
    const guardOn = cfg.timeGuardOn !== false;
    const sHr = Number.isFinite(+cfg.workStartHour) ? Math.min(23, Math.max(0, Math.round(+cfg.workStartHour))) : 7;
    const eHr = Number.isFinite(+cfg.workEndHour) ? Math.min(23, Math.max(0, Math.round(+cfg.workEndHour))) : 21;
    const isQuiet = guardOn && (sHr < eHr ? (curHr < sHr || curHr >= eHr) : (curHr < sHr && curHr >= eHr));
    const hrsLbl = `${String(sHr).padStart(2, '0')}:00–${String(eHr).padStart(2, '0')}:00`;
    const timeGuard =
      !isEn && isQuiet
        ? `\n\nCatatan Etika Waktu (${String(curHr).padStart(2, '0')}:00): Saat ini di luar jam kerja etis (${hrsLbl}). Sebaiknya jadwalkan pengiriman pesan ini saat jam operasional agar tetap profesional.`
        : isEn && isQuiet
          ? `\n\nTime Etiquette Note (${String(curHr).padStart(2, '0')}:00): Outside standard hours (${hrsLbl}). Schedule sending during business hours.`
          : '';

    const now = new Date();
    const mJobs = (S.jobs || []).filter(
      (j) => !j.isDeleted && new Date(j.ts).getMonth() === now.getMonth() && new Date(j.ts).getFullYear() === now.getFullYear()
    );
    const netMo = mJobs.reduce((a, b) => a + (+b.net || 0), 0);
    const catalog = Array.isArray(S.katalogLayanan) ? S.katalogLayanan : [];
    const target = S.cfg.umk || 2818585;
    const left = Math.max(0, target - netMo);
    const avgNet = mJobs.length ? netMo / mJobs.length : (catalog[0]?.publicPrice || 650000) * 0.65;
    const needJobs = left > 0 ? Math.ceil(left / Math.max(150000, avgNet)) : 0;
    const lastDraft =
      (S.jobs || []).find((j) => !j.isDeleted && j.status === 'Draft') ||
      (S.jobs || []).find((j) => !j.isDeleted);
    const cName = lastDraft && lastDraft.client && lastDraft.client !== '-' ? lastDraft.client : 'Kak';
    const jTitle = lastDraft && lastDraft.title ? lastDraft.title : catalog[0]?.name || 'sesi dokumentasi';
    const jAmt = lastDraft ? rp(lastDraft.income || 0) : rp(catalog[0]?.publicPrice || 650000);

    const openers = [
      `Berikut racikan strategi komunikasi dari ${S.vendor.name}:`,
      `Siap, ini analisis situasi beserta opsi balasan untuk Anda:`,
      `Berdasarkan data studio terkini, ini pendekatan paling efektif:`,
      `Mari kita selesaikan dengan komunikasi yang tenang dan terstruktur:`
    ].filter((op) => !AI_LAST_OPENERS.includes(op));
    const opener = openers[Math.floor(Math.random() * openers.length)] || openers[0] || 'Berikut rekomendasinya:';

    if (opts.refineMode === 'compact1p' && opts.prevText) {
      return `Halo ${cName}, terima kasih sudah menghubungi ${S.vendor.name}. Terkait ${jTitle} senilai ${jAmt}, kami pastikan seluruh jadwal dan proses pengerjaan berjalan sesuai rencana dan siap dikonfirmasi hari ini. Apabila ada detail waktu atau metode pembayaran yang ingin disesuaikan, silakan kabari kami agar segera kami bantu proseskan.${timeGuard}`;
    }

    if (
      q.includes('wa') ||
      q.includes('chat') ||
      q.includes('tagih') ||
      q.includes('dp') ||
      q.includes('lunas') ||
      q.includes('nego') ||
      q.includes('ghosting') ||
      q.includes('komplain') ||
      q.includes('revisi') ||
      q.includes('klien') ||
      opts.refineMode
    ) {
      const warm = `Halo ${cName}, semoga hari Anda berjalan lancar. Kami dari ${S.vendor.name} ingin mengonfirmasi kelanjutan ${jTitle} dengan nilai ${jAmt} agar slot jadwal dan proses produksi tetap aman terjaga. Jika saat ini masih ada hal yang ingin didiskusikan atau disesuaikan, kabari kami ya supaya bisa langsung kami bantu aturkan dengan nyaman.`;
      const firm = `Selamat pagi/siang ${cName}, kami dari ${S.vendor.name} menginformasikan status ${jTitle} senilai ${jAmt} yang masih menunggu konfirmasi pelunasan atau persetujuan jadwal. Untuk memastikan antrean produksi dan pengiriman hasil tetap tepat waktu, mohon konfirmasinya maksimal hari ini pukul 17:00 atau beri tahu kami jika perlu penyesuaian jadwal terlebih dahulu.`;
      const brief = `Halo ${cName}, dari ${S.vendor.name} mengabarkan bahwa ${jTitle} (${jAmt}) siap kami lanjutkan ke tahap berikutnya setelah konfirmasi pembayaran/jadwal dari Anda; silakan balas pesan ini jika ada pertanyaan atau izin telepon singkat bila diperlukan.`;
      return opts.refineMode === 'tone_toggle'
        ? AI_LAST_TONE === 'soft'
          ? `**Variasi Nada Lebih Tegas & Profesional:**\n${firm}`
          : `**Variasi Nada Lebih Hangat & Empatik:**\n${warm}`
        : `${opener}\n\n**1. Analisis Singkat:** Klien umumnya butuh kepastian jadwal dan kejelasan nilai tanpa merasa didesak.\n\n**2. Variasi Hangat & Empatik:**\n${warm}\n\n**3. Variasi Tegas & Profesional:**\n${firm}\n\n**4. Versi Ringkas 1 Paragraf:**\n${brief}\n\n**Plan B (Jika Belum Merespons 2×24 Jam):** Kirim pesan izin menelepon singkat selama 3 menit pada jam kerja untuk memastikan tidak ada kendala teknis.${timeGuard}`;
    }

    if (q.includes('target') || q.includes('profit') || q.includes('laba')) {
      return (
        (isEn
          ? `This month's net profit is **${rp(netMo)}** across ${mJobs.length} job(s) against your ${rp(target)} living target.\n• Remaining target: **${rp(left)}**\n• Estimated jobs needed: **${needJobs} job(s)** at ~${rp(avgNet)} net/job.`
          : `${opener}\nLaba bersih bulan ini sudah terkumpul **${rp(netMo)}** dari ${mJobs.length} job (target hidup: ${rp(target)}).\n• Sisa kekurangan target: **${rp(left)}**\n• Estimasi butuh **${needJobs} job lagi** dengan rata-rata laba bersih ${rp(avgNet)}/job.`) +
        timeGuard
      );
    }

    if (q.includes('tagihan') || q.includes('jadwal') || q.includes('invoice') || q.includes('radar')) {
      const drafts = (S.jobs || []).filter((j) => !j.isDeleted && j.status === 'Draft');
      const upBk = (S.bookings || []).filter((b) => b.status !== 'Batal' && b.date >= localDateStr()).slice(0, 4);
      const openT = (S.tasks || []).filter((t) => !t.done).length;
      return (
        `${opener}\n**Radar Tagihan & Jadwal Minggu Ini:**\n• Job Draft / Belum Lunas: **${drafts.length} job** senilai **${rp(drafts.reduce((a, b) => a + (+b.income || 0), 0))}**\n• Jadwal terdekat: ${upBk.map((b) => `${b.date} (${b.title})`).join(', ') || 'Kosong'}\n• Tugas aktif menunggu: **${openT} tugas**` +
        timeGuard
      );
    }

    if (q.includes('promo') || q.includes('sepi') || q.includes('bundling')) {
      const topPkg = catalog[0] || { name: 'Lamaran', publicPrice: 650000 };
      const bundle = Math.round(topPkg.publicPrice * 0.9);
      return (
        `${opener}\n**Ide Promo Bulan Sepi (${S.vendor.name}):**\n• Buat paket *Weekday Flash Slot* untuk **${topPkg.name}** di harga **${rp(bundle)}** (diskon 10% khusus Senin–Kamis, tetap aman di atas modal overhead).\n• Tambahkan bonus *15 foto edit cepat 48 jam* daripada memotong harga terlalu dalam.` +
        timeGuard
      );
    }

    if (q.includes('waktu') || q.includes('biaya') || q.includes('audit') || q.includes('jam')) {
      const totH = (S.jobs || []).reduce((a, b) => a + (+b.hours || 0), 0);
      const totN = (S.jobs || []).reduce((a, b) => a + (+b.net || 0), 0);
      const avgHr = totH > 0 ? totN / totH : 0;
      const m = getSetupMetrics();
      return (
        `${opener}\n**Audit Waktu & Biaya:**\n• Rata-rata bayaran bersih aktual: **${rp(avgHr)}/jam** (patokan layak minimal: **${rp(m.tarifJam)}/jam**).\n• ${avgHr < m.tarifJam ? 'Saran: perketat batas jam lapangan atau naikkan estimasi durasi edit pada paket paling padat.' : 'Rasio jam kerja kamu sudah sehat di atas tarif layak!'}` +
        timeGuard
      );
    }

    if (isEn) {
      return (
        `Based on your studio data (${mJobs.length} job(s) this month, net profit ${rp(netMo)}, ${catalog.length} service packages), I can help you analyze targets, simulate pricing/discounts, or draft client WhatsApp replies. Which one would you like to explore?` +
        timeGuard
      );
    }

    return (
      `${opener}\nBerdasarkan telemetri ${S.vendor.name} (${mJobs.length} job bulan ini, laba bersih ${rp(netMo)}, ${catalog.length} paket aktif), saya siap membantu menyusun **draf pesan klien**, **simulasi diskon aman**, **radar tagihan**, atau **audit rasio waktu/biaya**. Bagian mana yang ingin langsung dieksekusi?` +
      timeGuard
    );
  }

  global.SmartLogAI = {
    buildAiLiveContext,
    answerAssistantRichLocal
  };
})(typeof window !== 'undefined' ? window : globalThis);
