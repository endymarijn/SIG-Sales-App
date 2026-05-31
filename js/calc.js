// ============================================================
// calc.js — Berekeningen: commissie, batterij, warmtepomp
// ============================================================

// ─── BATTERIJ ADVIES ───
function adviseerBatterij(teruggeleverd, verbruik) {
  const tg=+teruggeleverd||0, vb=+verbruik||0;
  const dagOpvang = tg / 365;
  const minKwh = Math.max(dagOpvang * 1.2, 5);
  const candidates = BAT_MODELS
    .filter(m => m.usable >= minKwh && m.usable <= minKwh * 3.5)
    .sort((a,b) => a.kwh - b.kwh);
  const uniqKwh = [...new Set(candidates.map(m => m.kwh))].slice(0, 3);
  return { minKwh: +minKwh.toFixed(1), models: candidates.filter(m => uniqKwh.includes(m.kwh)) };
}

// ─── COMMISSIE BEREKENING ───
function calcComm(omzet, korting, verhoogd, isHybridWP) {
  const o=+omzet||0, k=+korting||0, v=+verhoogd||0;
  if (o <= 0) return {std:0, vhg:0, tot:0, lbl:''};
  if (isHybridWP) {
    const vg = Math.min(v, 500) * .5;
    return {std:300, vhg:vg, tot:300+vg, lbl:'Prijsvechter WP (€300)'};
  }
  const kp = (k / o) * 100;
  let p, lbl;
  if      (kp <= 0)  { p=7.5; lbl='7,5% (geen korting)' }
  else if (kp <= 5)  { p=5;   lbl='5% (1–5% korting)' }
  else if (kp <= 10) { p=4;   lbl='4% (5–10% korting)' }
  else               { p=3;   lbl='3% (10–15% korting)' }
  const std = (o - k) * (p / 100);
  const vhg = kp <= 0 ? v * .5 : 0;
  return {std, vhg, tot: std+vhg, lbl};
}

// ─── WARMTEPOMP BEREKENING (9-stappen SIG stappenplan) ───
function calcWP(s) {
  const base = WPP[s.woningtype]?.[s.bouwjaar] || 80;
  const s2   = base - (s.isolatie.length * 10);
  const s3   = s2 * (+s.opp || 0);
  const s4   = s3 / 1e3;
  const s5   = s4 * (s.type === 'hybride' ? .4 : .8);
  const s6   = s5 * 1.25;
  const af   = AFG[s.afgifte]?.factor || 1;
  const s7   = s6 * af;
  const s8   = s.koude ? s7 * 1.1 : s7;
  const el   = s8 / 2;
  const isHT = s.afgifte === 'ht' || s.afgifte === 'vloer_ht';
  let fase, fl;
  if      (s.type === 'full' || isHT)  { fase='3-fase (verplicht)'; fl='Radiatoren HT of full electric → altijd 3-fase' }
  else if (s8 < 8 && el <= 5.5)        { fase='1-fase mogelijk';    fl='<8kW en ≤5,5kW elektrisch: 1-fase toegestaan' }
  else if (s8 <= 12)                    { fase='3-fase voorkeur';    fl='8–12kW: 3-fase voorkeur' }
  else                                  { fase='3-fase (verplicht)'; fl='>12kW: altijd 3-fase' }
  return {
    base,
    s2: +s2.toFixed(1), s3: +s3.toFixed(0), s4: +s4.toFixed(2),
    s5: +s5.toFixed(2), s6: +s6.toFixed(2), s7: +s7.toFixed(2),
    s8: +s8.toFixed(2), el: +el.toFixed(2), fase, fl
  };
}

// ─── THUISBATTERIJ BEREKENING (Excel-formules + financiering) ───
function calcBat(f) {
  const opg=+f.opgewekt||0, tg=+f.teruggeleverd||0, vb=+f.verbruik||0;
  const prijs=+f.prijs||0, rente=+f.rente||4, opsl=+f.opslag||15;
  const ak=+f.aankoop||.30, tl=+f.teruglever||.14, ak27=+f.aankoop2027||.30;
  const finType=f.finType||'contant', leenB=+f.leenBedrag||prijs;

  // Energiesituatie
  const dv = opg - tg;
  const tv = dv + vb;
  const akNu = tv - opg;

  // Kosten NU (met saldering)
  const kostenNu = (akNu * ak) + (tg * tl);
  const kNu_m    = kostenNu / 12;

  // Kosten NA 2027 (geen saldering, volledig inkopen)
  const k27   = vb * ak27 + dv * ak27;
  const k27_m = k27 / 12;

  // BTW
  const btw   = prijs / 1.21 * .21;
  const btwTg = Math.min(btw, 2494);
  const pNaBtw = prijs - btwTg;

  // Financiering (lineaire aflossing, rente op middelpunt jaar 8)
  let afl_j=0, rn=0, maand_fin=0, lenen=0;
  if (finType !== 'contant') {
    rn       = (rente / 100) * .59;
    lenen    = finType === 'volledig' ? pNaBtw : Math.min(leenB, pNaBtw);
    afl_j    = lenen / 15;
    const rj8 = (lenen - 7 * afl_j) * rn;
    maand_fin = (afl_j + rj8) / 12;
  }

  // Dynamische markt opbrengst
  const bmax  = opsl * 63;
  const bmin  = bmax * .75;
  const ink30 = vb * .30 * .10;
  const nmin  = +(bmin - ink30).toFixed(2);
  const nmax  = +(bmax - ink30).toFixed(2);

  // Totale besparing BRUTO
  const besp_jr_min = +(nmin + k27).toFixed(2);
  const besp_jr_max = +(nmax + k27).toFixed(2);
  const besp_m_min  = +(besp_jr_min / 12).toFixed(2);
  const besp_m_max  = +(besp_jr_max / 12).toFixed(2);

  const fin_jr = +(maand_fin * 12).toFixed(2);
  const fin_m  = +maand_fin.toFixed(2);

  // Netto besparing na financiering
  const netto_jr_min = +(besp_jr_min - fin_jr).toFixed(2);
  const netto_jr_max = +(besp_jr_max - fin_jr).toFixed(2);
  const netto_m_min  = +(netto_jr_min / 12).toFixed(2);
  const netto_m_max  = +(netto_jr_max / 12).toFixed(2);

  // Terugverdientijd CONTANT
  const tv_snel  = +(pNaBtw / (besp_jr_max || 1)).toFixed(1);
  const tv_traag = +(pNaBtw / (besp_jr_min || 1)).toFixed(1);

  // Terugverdientijd MET FINANCIERING
  let tv_fin_snel=null, tv_fin_traag=null;
  if (finType !== 'contant' && maand_fin > 0) {
    if (netto_jr_max > 0) tv_fin_snel  = +(pNaBtw / besp_jr_max).toFixed(1);
    if (netto_jr_min > 0) tv_fin_traag = +(pNaBtw / besp_jr_min).toFixed(1);
  }

  const adv = adviseerBatterij(tg, vb);

  return {
    dv, tv, akNu: +akNu.toFixed(0),
    kostenNu: +kostenNu.toFixed(2), kNu_m: +kNu_m.toFixed(2),
    k27: +k27.toFixed(2), k27_m: +k27_m.toFixed(2),
    btw: +btw.toFixed(2), btwTg: +btwTg.toFixed(2), pNaBtw: +pNaBtw.toFixed(2),
    rn: +(rn * 100).toFixed(2), afl_j: +afl_j.toFixed(2), maand_fin: fin_m, lenen: +lenen.toFixed(2),
    bmax: +bmax.toFixed(2), bmin: +bmin.toFixed(2), ink30: +ink30.toFixed(2), nmin, nmax,
    besp_jr_min, besp_jr_max, besp_m_min, besp_m_max,
    fin_jr, fin_m,
    netto_jr_min, netto_jr_max, netto_m_min, netto_m_max,
    tv_snel, tv_traag, tv_fin_snel, tv_fin_traag,
    adv, finType
  };
}
