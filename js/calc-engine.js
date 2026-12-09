/**
 * js/calc-engine.js
 * Mesin Perhitungan Finansial, Depresiasi Alat & Kalkulator 5-Tier Smart Log V2.
 * Diekstrak secara modular (v2.8.17) agar terpisah dari layer UI SPA.
 */
(function (global) {
  'use strict';

  function calcGearDepr(S) {
    const ref = new Date();
    let total = 0;
    const items = (S.gearOwned || []).map((g) => {
      const bd = g.buyDate ? new Date(g.buyDate) : null;
      const moUsed = bd
        ? Math.max(0, (ref.getFullYear() - bd.getFullYear()) * 12 + (ref.getMonth() - bd.getMonth()))
        : 0;
      const expired = g.lifeMo > 0 && moUsed >= g.lifeMo;
      const depr =
        g.active && g.price > 0 && g.lifeMo > 0 && !expired
          ? (g.price * (g.photoPct || 1) * (1 - (g.resPct || 0))) / g.lifeMo
          : 0;
      total += depr;
      return { ...g, moUsed, expired, depr };
    });
    return { total, items };
  }

  function getSetupMetrics(S) {
    const c = S.cfg;
    const lv = (c.levels && c.levels[c.level]) || { factor: 1, util: 0.4 };
    const targetBulan = c.umk * lv.factor * c.faktorFreelance;
    const util =
      c.utilisasiOverride !== '' && c.utilisasiOverride !== null
        ? Number(c.utilisasiOverride)
        : lv.util;
    const jamPenuh = c.hariKerja * c.jamHari;
    const jamBillable = jamPenuh * util;
    const tarifJam = jamBillable > 0 ? targetBulan / jamBillable : 0;
    const gearInfo = calcGearDepr(S);
    const overheadLain = (S.overhead || [])
      .filter((o) => o.active)
      .reduce((a, b) => a + (+b.amount || 0), 0);
    const totalOverhead = gearInfo.total + overheadLain;
    const overheadJam = jamBillable > 0 ? totalOverhead / jamBillable : 0;
    return {
      lv,
      targetBulan,
      util,
      jamPenuh,
      jamBillable,
      tarifJam,
      gearDepr: gearInfo.total,
      gearItems: gearInfo.items,
      totalOverhead,
      overheadJam,
      upahUmkJam: jamPenuh ? c.umk / jamPenuh : 0,
      tarifLayakJam: jamPenuh ? targetBulan / jamPenuh : 0
    };
  }

  function computeMandiri(S, inp, m) {
    const c = S.cfg;
    const svc = S.katalogLayanan.find((x) => x.name === inp.svc) || S.katalogLayanan[0];
    const cli = c.clientTypes.find((x) => x.name === inp.client) || c.clientTypes[0];
    const diffFactor = c.kesulitan[inp.diffOverride || svc.diff || 'Standar'] || 1.15;
    const val = (k, def) => (inp.ov && inp.ov[k] !== '' && inp.ov[k] !== undefined ? +inp.ov[k] : def);
    const cullingHr = (val('raw', svc.raw) * c.detikCulling) / 3600;
    const editHr = (val('fin', svc.fin) * val('editMin', svc.editMin)) / 60;
    const revHr = editHr * val('revPct', svc.revPct) * cli.revFactor;
    const totalHours =
      val('adm', svc.adm) +
      val('surv', svc.surv) +
      val('trip', svc.trip) +
      val('shoot', svc.shoot) +
      val('deliv', svc.deliv) +
      cullingHr +
      editHr +
      revHr;

    const rentPkg = (S.gearRent || []).find((r) => r.id === inp.rentId);
    const rentCost = rentPkg ? rentPkg.rate * (+inp.rentDays || 1) : 0;
    const d = inp.dc || {};
    const nonPt =
      (d.useStd ? svc.dc : 0) +
      rentCost +
      (+d.km || 0) * c.tarifTransportKm +
      (+d.tol || 0) +
      (+d.meal || 0) +
      (+d.assistHr || 0) * c.tarifAsistenJam +
      (+d.studio || 0) +
      (+d.prop || 0) +
      (d.printPt ? 0 : +d.print || 0) +
      (d.vendorPt ? 0 : +d.vendor || 0);
    const passThroughBilled =
      ((d.printPt ? +d.print || 0 : 0) + (d.vendorPt ? +d.vendor || 0 : 0)) *
      (1 + c.handlingPassThrough);

    let modPct = 0;
    let modRp = 0;
    let modInt = 0;
    (inp.mods || []).forEach((s) => {
      const md = (S.modifiers || []).find((x) => x.id === s.id);
      if (!md) return;
      const q = +s.qty || 1;
      if (md.type === '%') modPct += md.val;
      else {
        modRp += md.val * q;
        modInt += (md.internalCost || 0) * q;
      }
    });

    const dcHpp = nonPt + modInt;
    const upah = totalHours * m.tarifJam * diffFactor;
    const oh = totalHours * m.overheadJam;
    const hpp = (upah + oh + dcHpp) * (1 + c.kontingensi + cli.addKont);
    const cutPct = c.feePayment + c.pajak + cli.piutang;

    const cekPasar = (price) =>
      !svc.mLow || !svc.mMid || !svc.mHigh
        ? 'Isi pasar'
        : price < svc.mLow
          ? 'Di bawah pasar'
          : price <= svc.mMid
            ? 'Pasar bawah-tengah'
            : price <= svc.mHigh
              ? 'Pasar tengah-atas'
              : 'Di atas pasar';

    const tiers = Object.entries(c.tiers).map(([name, prof]) => {
      const denom = 1 - prof - cutPct;
      const baseRound = Math.ceil((denom > 0 ? hpp / denom : hpp) / c.roundJob) * c.roundJob;
      const finalPrice = Math.ceil((baseRound * (1 + modPct) + modRp) / c.roundJob) * c.roundJob;
      const totalBill = finalPrice + passThroughBilled;
      const profitRealRp = finalPrice * (1 - cutPct) - hpp;
      return {
        name,
        finalPrice,
        totalBill,
        profitRealPct: finalPrice ? profitRealRp / finalPrice : 0,
        effPerHr: totalHours ? (finalPrice * (1 - cutPct) - dcHpp - oh) / totalHours : 0,
        market: cekPasar(finalPrice)
      };
    });

    const plan = +inp.planPrice || 0;
    const verdict = !plan
      ? '-'
      : plan < tiers[0].finalPrice
        ? 'BONCOS (Rugi)'
        : plan < tiers[1].finalPrice
          ? 'TIPIS'
          : plan < tiers[3].finalPrice
            ? 'SEHAT'
            : 'PREMIUM';
    const planProfit = plan * (1 - cutPct) - hpp;
    return {
      svc,
      cli,
      totalHours,
      dcHpp,
      hpp,
      tiers,
      verdict,
      planProfit,
      planMargin: plan ? planProfit / plan : 0
    };
  }

  function computeFreelance(S, inp, m) {
    const c = S.cfg;
    const role = S.katalogFreelance.find((x) => x.name === inp.role) || S.katalogFreelance[0];
    const ov = inp.ov || {};
    const attend = ov.attend !== '' ? +ov.attend : role.attend;
    const trip = ov.trip !== '' ? +ov.trip : role.trip;
    const wait = ov.wait !== '' ? +ov.wait : role.wait;
    const edit = ov.edit !== '' ? +ov.edit : role.edit;
    const km = ov.km !== '' ? +ov.km : role.km;
    const totalHours = attend + trip + wait + edit;
    const dc = km * c.tarifTransportKm + (inp.meal === 'Ya' ? 0 : c.makanFreelance) + (+inp.tol || 0);
    const gearOwn = inp.gearOwn || role.gearOwn;
    const ohShare = gearOwn.startsWith('Penuh') ? 1 : gearOwn.startsWith('Sebagian') ? 0.5 : 0;
    const oh = m.overheadJam * (edit + ohShare * (attend + trip + wait));
    const totalCost = dc + oh;
    const roundF = c.roundFreelance || 5000;
    const hasOffer = inp.offer !== '' && inp.offer !== null && inp.offer !== undefined;
    const offer = hasOffer ? +inp.offer || 0 : 0;
    const tiers = [
      ['Batas Bawah (UMK)', m.upahUmkJam],
      ['Layak (Target Penuh)', m.tarifLayakJam],
      ['Wajar Pasaran (1.25x)', m.tarifLayakJam * 1.25],
      ['Ideal / Premium (1.5x)', m.tarifLayakJam * 1.5]
    ].map(([label, rate]) => {
      const minFee = Math.ceil(((totalHours * rate + totalCost) / (1 - c.pajak)) / roundF) * roundF;
      return {
        label,
        minFee,
        perHour: totalHours ? minFee / totalHours : 0,
        diff: hasOffer ? offer - minFee : null
      };
    });
    const decision = !hasOffer
      ? 'MENUNGGU INPUT'
      : offer < tiers[0].minFee
        ? inp.strategic === 'Ya'
          ? 'TERIMA TERBATAS'
          : 'TOLAK'
        : offer < tiers[1].minFee
          ? inp.strategic === 'Ya'
            ? 'TERIMA TERBATAS'
            : 'TAWAR'
          : offer < tiers[2].minFee
            ? 'AMBIL BILA KOSONG'
            : 'AMBIL';
    const net = hasOffer ? offer * (1 - c.pajak) - totalCost : 0;
    const jpm = +inp.jobsPerMonth || 0;
    const projMonth = net * jpm;
    return {
      hasOffer,
      role,
      totalHours,
      dc,
      totalCost,
      tiers,
      decision,
      net,
      netPerHr: totalHours ? net / totalHours : 0,
      projMonth,
      jpm,
      pctTarget: m.targetBulan ? projMonth / m.targetBulan : 0,
      overtimeRate: Math.ceil(m.tarifLayakJam / roundF) * roundF,
      editRate: Math.ceil((m.tarifLayakJam + m.overheadJam) / roundF) * roundF
    };
  }

  function computeVolume(S, inp, m) {
    const c = S.cfg;
    const svc = S.katalogVolume.find((x) => x.name === inp.svc) || S.katalogVolume[0];
    const cli = c.clientTypes.find((x) => x.name === inp.client) || c.clientTypes[4];
    const hasN = +inp.n > 0;
    const n = hasN ? +inp.n : 50;
    const avail = +inp.availHours > 0 ? +inp.availHours : 4;
    const rateHr = m.tarifJam + m.overheadJam;
    const shootHr = svc.speed > 0 ? n / svc.speed : 1;
    const neededPhotog = Math.max(1, Math.ceil(shootHr / avail));
    const fixedHr = svc.fixHr + svc.delivHr;
    const varHrPer =
      1 / svc.speed +
      (svc.rawPer * c.detikCulling) / 3600 +
      (svc.editMinPer / 60) * (1 + svc.revPct * cli.revFactor);
    const totalHours = fixedHr + n * varHrPer;
    const rentPkg = (S.gearRent || []).find((r) => r.id === inp.rentId);
    const rentCost = rentPkg ? rentPkg.rate * (+inp.rentDays || 1) : 0;
    const fixedCost =
      fixedHr * rateHr +
      svc.dcFix +
      (+inp.extraAssist || 0) * c.tarifAsistenJam * Math.min(avail, shootHr) +
      rentCost;
    const varCostPer = varHrPer * rateHr + svc.printCost + svc.packCost;
    const kontPct = c.kontingensi + cli.addKont;
    const cutPct = c.feePayment + c.pajak + cli.piutang;
    const hppTotal = (fixedCost + n * varCostPer) * (1 + kontPct);
    const dcTotal = svc.dcFix + rentCost + n * (svc.printCost + svc.packCost);
    const ohTotal = totalHours * m.overheadJam;

    const tiers = Object.entries(c.tiers).map(([name, prof]) => {
      const d = 1 - prof - cutPct;
      const perOrg = d > 0 ? Math.ceil(hppTotal / n / d / c.roundVolume) * c.roundVolume : 0;
      const totalJob = perOrg * n;
      return {
        name,
        perOrg,
        totalJob,
        effHr: totalHours ? (totalJob * (1 - cutPct) - dcTotal - ohTotal) / totalHours : 0
      };
    });
    const planPer = +inp.planPerPerson || 0;
    const impasDenom = planPer * (1 - cutPct) - varCostPer * (1 + kontPct);
    const minImpas = impasDenom > 0 ? Math.ceil((fixedCost * (1 + kontPct)) / impasDenom) : null;
    const matrixN = [20, 30, 50, 75, 100, 150, 200, 300, 500].map((qty) => {
      const h = (fixedCost + qty * varCostPer) * (1 + kontPct);
      const row = { qty };
      Object.entries(c.tiers).forEach(([tn, tp]) => {
        const d = 1 - tp - cutPct;
        row[tn] = d > 0 ? Math.ceil(h / qty / d / c.roundVolume) * c.roundVolume : 0;
      });
      return row;
    });
    return { hasN, svc, shootHr, neededPhotog, totalHours, hppTotal, dcTotal, tiers, minImpas, matrixN };
  }

  global.SmartLogCalc = {
    calcGearDepr,
    getSetupMetrics,
    computeMandiri,
    computeFreelance,
    computeVolume
  };
})(typeof window !== 'undefined' ? window : globalThis);