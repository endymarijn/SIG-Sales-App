// ============================================================
// components/batterij-pro.js — Uitgebreide Thuisbatterij Rekentool
//
// Berekeningen: exact overgenomen uit thuisbatterij-rekentool.html
//   - Situatie NU (saldering) vs 2027 (geen saldering)
//   - EPEX day-ahead + Onbalansmarkt + Zelfconsumptie (SAMENSTELLINGEN)
//   - 20-jaars model: inflatie 3%, degradatie, marktverzadiging
//   - Seizoensanalyse zomer vs winter
//   - Financiering: eigen / SVn / Warmtefonds
// ============================================================

// ─── SAMENSTELLINGEN DATA (ongewijzigd uit originele tool) ───────────
// Gevalideerd tegen DNV/CE Delft en 661 echte installaties (onbalansmarkt.com 2025)
const SAMENSTELLINGEN = [
  { label:'1-Fase GoodWe 3,6 kW + 10 kWh',  omv:3.6,  bat:10,   onbalans:585,  P1:{zc:634,epex:147},  P2:{zc:1085,epex:108}, P3:{zc:1799,epex:51}  },
  { label:'3-Fase Solis 5 kW + 10 kWh',     omv:5.0,  bat:10,   onbalans:725,  P1:{zc:623,epex:150},  P2:{zc:1066,epex:114}, P3:{zc:1757,epex:67}  },
  { label:'3-Fase Solis 8 kW + 20 kWh',     omv:8.0,  bat:20,   onbalans:1167, P1:{zc:654,epex:329},  P2:{zc:1191,epex:285}, P3:{zc:2064,epex:194} },
  { label:'3-Fase Solis 8 kW + 23 kWh',     omv:8.0,  bat:23,   onbalans:1250, P1:{zc:654,epex:376},  P2:{zc:1201,epex:333}, P3:{zc:2096,epex:241} },
  { label:'3-Fase Solis 10 kW + 23 kWh',    omv:10.0, bat:23,   onbalans:1292, P1:{zc:654,epex:383},  P2:{zc:1204,epex:338}, P3:{zc:2106,epex:247} },
  { label:'3-Fase Solis 8 kW + 30,7 kWh',   omv:8.0,  bat:30.7, onbalans:1420, P1:{zc:666,epex:461},  P2:{zc:1232,epex:421}, P3:{zc:2219,epex:326} },
  { label:'3-Fase Solis 10 kW + 30,7 kWh',  omv:10.0, bat:30.7, onbalans:1457, P1:{zc:666,epex:509},  P2:{zc:1233,epex:467}, P3:{zc:2234,epex:368} },
  { label:'3-Fase Solis 10 kW + 38,4 kWh',  omv:10.0, bat:38.4, onbalans:1576, P1:{zc:666,epex:577},  P2:{zc:1233,epex:540}, P3:{zc:2286,epex:443} },
  { label:'3-Fase Solis 10 kW + 46,1 kWh',  omv:10.0, bat:46.1, onbalans:1684, P1:{zc:673,epex:636},  P2:{zc:1247,epex:601}, P3:{zc:2342,epex:507} },
  { label:'3-Fase Solis 20 kW + 61,4 kWh',  omv:20.0, bat:61.4, onbalans:1884, P1:{zc:666,epex:1038}, P2:{zc:1234,epex:999}, P3:{zc:2327,epex:903} },
];

const PRO_INFL = 0.03; // 3% energieprijsinflatie per jaar

// ─── DEGRADATIE FUNCTIES (ongewijzigd) ───────────────────────────────
// capZc: zelfconsumptie degradatie (584 cycli/jaar naar 70% bij jaar 17)
function capZc(jaar) {
  const cycli = 365 * jaar;
  if (cycli <= 6000) return 1.0 - 0.20 * (cycli / 6000);
  const extra = cycli - 6000;
  return Math.max(0.65, 0.80 - 0.10 * Math.min(extra / 4000, 1.0));
}
// capH: handels-degradatie (identiek schema, maar op 584 cycli/jaar)
function capH(jaar) {
  const cycli = 584 * jaar;
  return Math.max(0.65, 1.0 - 0.30 * Math.min(cycli / 10000, 1.0));
}
// Onbalansmarkt: 100% → 35% in jaar 10 (marktverzadiging)
// Bron: DNV, CE Delft, Frank Energie Q1 2025
function onbalansMarktfactor(jaar) {
  if (jaar >= 10) return 0.35;
  return 1.0 - (1.0 - 0.35) * ((jaar - 1) / 9);
}

// ─── 20-JAARS MODEL (ongewijzigd) ────────────────────────────────────
function bereken20jr(sam, cijfers) {
  let cum = 0, cumJ10 = 0, cumJ20 = 0;
  for (let j = 1; j <= 20; j++) {
    const infl = Math.pow(1 + PRO_INFL, j - 1);
    const cap  = capH(j);
    const mf   = onbalansMarktfactor(j);
    cum += cijfers.zc * infl * cap + cijfers.epex * infl * cap + sam.onbalans * infl * mf * cap;
    if (j === 10) cumJ10 = cum;
    if (j === 20) cumJ20 = cum;
  }
  return { cumJ10, cumJ20 };
}

function breakEven20jr(sam, cijfers, investering) {
  if (!investering || investering <= 0) return null;
  let cum = 0;
  for (let j = 1; j <= 20; j++) {
    const infl = Math.pow(1 + PRO_INFL, j - 1);
    const cap  = capH(j);
    const mf   = onbalansMarktfactor(j);
    const jt   = cijfers.zc * infl * cap + cijfers.epex * infl * cap + sam.onbalans * infl * mf * cap;
    const prev = cum; cum += jt;
    if (cum >= investering) return j - 1 + (investering - prev) / jt;
  }
  return null;
}

// ─── SITUATIE-SCORE & INTERPOLATIE ───────────────────────────────────
function bepaalScore(sit) {
  let s = 0;
  if      (sit.airco === 'koel') s += 0.10;
  else if (sit.airco === 'warm') s += 0.15;
  else if (sit.airco === 'beide') s += 0.20;
  if      (sit.wp === 'hybride')    s += 0.65;
  else if (sit.wp === 'full')       s += 1.20;
  else if (sit.wp === 'elec-anders') s += 0.50;
  if      (sit.ev === 'dag')   s += 0.05;
  else if (sit.ev === 'nacht') s += 0.15;
  return s;
}
function niveauLabel(score) {
  if (score < 0.15) return 'Laag (gas-CV)';
  if (score < 0.50) return 'Laag-midden';
  if (score < 0.85) return 'Midden';
  if (score < 1.20) return 'Midden-hoog';
  return 'Hoog (all-electric)';
}
function interpoleer(sam, sit) {
  const score = bepaalScore(sit);
  const P1 = sam.P1, P2 = sam.P2, P3 = sam.P3;
  let zc, epex;
  if (score <= 0.5) {
    const t = score / 0.5;
    zc = P1.zc + t * (P2.zc - P1.zc);
    epex = P1.epex + t * (P2.epex - P1.epex);
  } else {
    const t = Math.min(1.0, (score - 0.5) / 1.0);
    zc = P2.zc + t * (P3.zc - P2.zc);
    epex = P2.epex + t * (P3.epex - P2.epex);
  }
  return { zc, epex, score };
}

// ─── HOOFD COMPONENT ─────────────────────────────────────────────────
function BatterijProPage({ user }) {
  // Invoer situatie
  const [f, setF] = useState({
    opgewekt: '4500', teruglevering: '3150', verbruik: '3500',
    aankoopPrijs: '0.30', terugPrijs: '0.08', terugKosten: '0.01',
    tlVerg27: '0.07', tlKost27: '0.02',
    offerte: '', eigenInbreng: '', renteBruto: '4',
    contract: 'vast',  // vast | dynamisch
    finKeuze: 'eigen', // eigen | svn | warmtefonds
    wfLaagInkomen: false
  });
  const upd = (k, v) => setF(p => ({ ...p, [k]: v }));

  // Woonsituatie
  const [sit, setSit] = useState({ airco: 'none', wp: 'none', ev: 'none' });
  const updSit = (k, v) => setSit(p => ({ ...p, [k]: v }));

  // Samenstelling
  const [selIdx, setSelIdx] = useState(-1);
  const sam = selIdx >= 0 ? SAMENSTELLINGEN[selIdx] : null;

  // ─── BEREKENINGEN (live, exact uit originele tool) ───
  const R_ = useMemo(() => {
    const opgewekt  = +f.opgewekt  || 0;
    const teruglev  = +f.teruglevering || 0;
    const verbruik  = +f.verbruik  || 0;
    const aanP      = +f.aankoopPrijs || 0;
    const terP      = +f.terugPrijs || 0;
    const terK      = +f.terugKosten || 0;
    const tlV27     = +f.tlVerg27 || 0;
    const tlK27     = +f.tlKost27 || 0;
    const offerte   = +f.offerte || 0;
    const renteBr   = +f.renteBruto || 0;

    const directVbr = Math.max(0, opgewekt - teruglev);
    const totVbr    = directVbr + verbruik;

    // ─ Situatie NU (saldering) ─
    const nettoVbr  = Math.max(0, verbruik - teruglev);
    const aankoopNu = nettoVbr * aanP;
    const kostenTl  = teruglev * terK;
    const overcap   = Math.max(0, opgewekt - totVbr);
    const vergNu    = overcap * terP;
    const totNu     = aankoopNu + kostenTl - vergNu;

    // ─ Situatie 2027 ─
    const aankoop27  = verbruik * aanP;
    const tlVerg27Eur = teruglev * tlV27;
    const tlKost27Eur = teruglev * tlK27;
    const tot27      = aankoop27 - tlVerg27Eur + tlKost27Eur;
    const verschil27 = tot27 - totNu;

    // ─ Referentie voor besparing ─
    const ref = f.contract === 'dynamisch' ? totNu : tot27;

    // ─ BTW-teruggave ─
    const btw       = offerte - (offerte / 1.21);
    const btwTg     = Math.min(btw, 2495);
    const prijsNaBtw = Math.max(0, offerte - btwTg);

    // ─ Financiering ─
    let renteNetto = renteBr;
    if (f.finKeuze === 'svn') renteNetto = 1.7;
    else if (f.finKeuze === 'warmtefonds') renteNetto = f.wfLaagInkomen ? 0 : 4.15;
    const rnetto = renteNetto * 0.59 / 100;
    const eigenInbreng = f.eigenInbreng !== '' ? Math.min(+f.eigenInbreng || 0, offerte) : null;
    let teFin = 0, maandBedrag = 0;
    if (eigenInbreng !== null && offerte > 0) {
      teFin = Math.max(0, offerte - eigenInbreng);
      if (f.finKeuze === 'warmtefonds' && teFin > 8500) teFin = 8500;
      const afl = teFin / 15;
      const rj  = (teFin / 2) * rnetto;
      maandBedrag = (afl + rj) / 12;
    }

    // ─ Samenstelling / opbrengst ─
    let cijfers = null, handelWinst = 0, jaarC = 0, jaarMin = 0, jaarMax = 0;
    let r20 = null, be = null;
    if (sam) {
      cijfers = interpoleer(sam, sit);
      handelWinst = cijfers.zc + cijfers.epex + sam.onbalans;
      jaarC   = handelWinst;
      jaarMin = jaarC * 0.90;
      jaarMax = jaarC * 1.10;
      r20 = bereken20jr(sam, cijfers);
      if (prijsNaBtw > 0) be = breakEven20jr(sam, cijfers, prijsNaBtw);
    } else {
      // Fallback zonder samenstelling: vuistregel op teruglevering
      const fb = teruglev * 0.15;
      jaarC   = fb * 0.85; jaarMin = fb * 0.75; jaarMax = fb;
      handelWinst = jaarC;
    }

    // ─ Seizoensanalyse ─
    const extraWarmte = sit.wp==='hybride'?3300 : sit.wp==='full'?7000 : sit.wp==='elec-anders'?3000 : 0;
    const extraEv     = sit.ev==='nacht' ? 2500 : 0;
    const aircoZ      = (sit.airco==='koel'||sit.airco==='beide') ? 250 : 0;
    const aircoW      = (sit.airco==='warm'||sit.airco==='beide') ? 500 : 0;
    const gemOpwekDag = opgewekt / 365;
    const dirDag      = directVbr / 365;
    const gemVbDag    = totVbr / 365;
    const zomerTheo   = Math.max(0, (gemOpwekDag * 2.2) - dirDag - aircoZ / 365);
    const winterTheo  = (gemVbDag * 1.6 * 0.96) + (extraWarmte + extraEv + aircoW) / 365;
    const aanbevolen  = Math.max(zomerTheo, winterTheo) * 1.10;

    // ─ Met batterij: energiekosten ─
    const refAanP  = aanP;
    const refTlV   = f.contract==='dynamisch' ? terP : tlV27;
    const refTlK   = f.contract==='dynamisch' ? terK : tlK27;
    const aankoopBat   = f.contract==='dynamisch' ? nettoVbr * refAanP : verbruik * refAanP;
    const vergBat      = teruglev * refTlV;
    const kostBat      = teruglev * refTlK;
    const totBat       = aankoopBat - vergBat + kostBat - handelWinst;
    const bespBat      = ref - totBat;

    return {
      directVbr, totVbr, overcap,
      aankoopNu, kostenTl, vergNu, totNu,
      aankoop27, tlVerg27Eur, tlKost27Eur, tot27, verschil27,
      btw, btwTg, prijsNaBtw, ref,
      teFin, maandBedrag, eigenInbreng, renteNetto: rnetto*100,
      cijfers, handelWinst, jaarC, jaarMin, jaarMax,
      bespM: jaarC/12, bespMinM: jaarMin/12,
      aankoopBat, vergBat, kostBat, totBat, bespBat,
      zomerTheo, winterTheo, aanbevolen,
      r20, be,
      mult: (r20 && prijsNaBtw>0) ? r20.cumJ20/prijsNaBtw : null,
      nettoWinst: (r20 && prijsNaBtw>0) ? r20.cumJ20-prijsNaBtw : null,
    };
  }, [f, sit, sam]);

  // Koppelform voor KoppelBar
  const koppelForm = { ...f, samenstelling: sam?.label || '', situatieScore: R_.cijfers?.score };
  const koppelResult = { ...R_, sam };

  const nl0 = n => Math.round(n||0).toLocaleString('nl-NL');
  const nl2 = n => Number(n||0).toLocaleString('nl-NL',{minimumFractionDigits:2,maximumFractionDigits:2});
  const yr1 = n => Number(n||0).toLocaleString('nl-NL',{minimumFractionDigits:1,maximumFractionDigits:1});

  const Row = (label, val, bold, color) =>
    R.createElement('div',{style:{display:'flex',justifyContent:'space-between',padding:'4px 0',borderBottom:'1px solid #f5f3f0',fontSize:12}},
      R.createElement('span',{style:{color:'#666'}},label),
      R.createElement('span',{style:{fontWeight:bold?700:500,color:color||(bold?'var(--or)':'var(--dk)')}},val)
    );

  const SitBtn = (group, val, label) =>
    R.createElement('button',{
      key:val, className:'chip'+(sit[group]===val?' act':''),
      onClick:()=>updSit(group, sit[group]===val?'none':val),
      style:{padding:'5px 12px',fontSize:12}
    }, label);

  return R.createElement('div',{className:'pg'},
    R.createElement('h1',{style:{marginBottom:3}},'🔋 Thuisbatterij Rekentool Pro'),
    R.createElement('div',{style:{fontSize:12,color:'#aaa',marginBottom:14}},'Uitgebreide berekening — 20-jaars rendement, EPEX & onbalansmarkt'),

    user && R.createElement(KoppelBar,{user,type:'batterij-pro',form:koppelForm,result:koppelResult,label:'thuisbatterij pro',
      onPreFill:(d)=>{
        if(d.verbruik)      upd('verbruik',     d.verbruik);
        if(d.opgewekt)      upd('opgewekt',     d.opgewekt);
        if(d.teruggeleverd) upd('teruglevering',d.teruggeleverd);
      }
    }),

    R.createElement('div',{className:'disclaimer',style:{marginBottom:14}},
      '⚠️ Indicatieve berekening. Bronnen: ENTSO-E EPEX 2025-2026 (24.746 datapunten), 661 installaties onbalansmarkt.com 2025, degradatie conform Solis-garantie. Hieraan kunnen geen rechten worden ontleend.'
    ),

    R.createElement('div',{className:'g2',style:{gap:14,alignItems:'start'}},

      // ──── LINKERKOLOM: INVOER ────
      R.createElement('div',null,

        // Contract type
        R.createElement('div',{className:'card',style:{marginBottom:12}},
          R.createElement('h3',{style:{marginBottom:10}},'Type energiecontract'),
          R.createElement('div',{className:'rg'},
            R.createElement('label',{className:'ri'},R.createElement('input',{type:'radio',checked:f.contract==='vast',onChange:()=>upd('contract','vast')}),'Vast / variabel'),
            R.createElement('label',{className:'ri'},R.createElement('input',{type:'radio',checked:f.contract==='dynamisch',onChange:()=>upd('contract','dynamisch')}),'Dynamisch')
          ),
          R.createElement('div',{style:{fontSize:11,color:'#888',marginTop:6}},
            f.contract==='vast'
              ? 'Vanaf 2027 vervalt saldering. Referentie = kosten 2027.'
              : 'Betaal per uur marktprijs. Referentie = huidige kosten.'
          )
        ),

        // Energiesituatie
        R.createElement('div',{className:'card',style:{marginBottom:12}},
          R.createElement('h3',{style:{marginBottom:12}},'Energiesituatie'),
          R.createElement('div',{className:'g2'},
            R.createElement('div',{className:'fg'},R.createElement('label',null,'Zonnepanelen opwek (kWh/jr)'),R.createElement('input',{type:'number',value:f.opgewekt,onChange:e=>upd('opgewekt',e.target.value)})),
            R.createElement('div',{className:'fg'},R.createElement('label',null,'Teruglevering (kWh/jr)'),R.createElement('input',{type:'number',value:f.teruglevering,onChange:e=>upd('teruglevering',e.target.value)}))
          ),
          R.createElement('div',{className:'fg'},R.createElement('label',null,'Verbruik op jaarnota (kWh/jr)'),R.createElement('input',{type:'number',value:f.verbruik,onChange:e=>upd('verbruik',e.target.value)})),
          R.createElement('div',{className:'ib',style:{marginTop:4}},
            'Direct verbruik: '+nl0(R_.directVbr)+' kWh · Totaal: '+nl0(R_.totVbr)+' kWh'+(R_.overcap>0?' · Overcap: '+nl0(R_.overcap)+' kWh':'')
          )
        ),

        // Tarieven
        R.createElement('div',{className:'card',style:{marginBottom:12}},
          R.createElement('h3',{style:{marginBottom:12}},'Energietarieven'),
          R.createElement('div',{className:'g2'},
            R.createElement('div',{className:'fg'},R.createElement('label',null,'Aankoopprijs (€/kWh)'),R.createElement('input',{type:'number',value:f.aankoopPrijs,onChange:e=>upd('aankoopPrijs',e.target.value),step:'0.001'})),
            R.createElement('div',{className:'fg'},R.createElement('label',null,'Terugleververgoeding nu (€/kWh)'),R.createElement('input',{type:'number',value:f.terugPrijs,onChange:e=>upd('terugPrijs',e.target.value),step:'0.001'}))
          ),
          R.createElement('div',{className:'fg'},R.createElement('label',null,'Terugleverkosten nu (onbalans, €/kWh)'),R.createElement('input',{type:'number',value:f.terugKosten,onChange:e=>upd('terugKosten',e.target.value),step:'0.001'})),
          R.createElement('div',{style:{fontSize:10,fontWeight:700,color:'#bbb',textTransform:'uppercase',letterSpacing:.5,margin:'10px 0 6px'}},'Tarieven na 2027 (geen saldering)'),
          R.createElement('div',{className:'g2'},
            R.createElement('div',{className:'fg'},R.createElement('label',null,'Terugleververgoeding 2027 (€/kWh)'),R.createElement('input',{type:'number',value:f.tlVerg27,onChange:e=>upd('tlVerg27',e.target.value),step:'0.001'})),
            R.createElement('div',{className:'fg'},R.createElement('label',null,'Terugleverkosten 2027 (€/kWh)'),R.createElement('input',{type:'number',value:f.tlKost27,onChange:e=>upd('tlKost27',e.target.value),step:'0.001'}))
          )
        ),

        // Woonsituatie
        R.createElement('div',{className:'card',style:{marginBottom:12}},
          R.createElement('h3',{style:{marginBottom:10}},'Woonsituatie'),
          R.createElement('div',{style:{marginBottom:10}},
            R.createElement('label',{style:{marginBottom:5}},'Hoofdverwarming'),
            R.createElement('div',{style:{display:'flex',gap:5,flexWrap:'wrap'}},
              SitBtn('wp','none','🔥 Gas-CV'), SitBtn('wp','hybride','♨️ Hybride WP'), SitBtn('wp','full','⚡ Full electric WP'), SitBtn('wp','elec-anders','🌡️ Anders elektrisch')
            )
          ),
          R.createElement('div',{style:{marginBottom:10}},
            R.createElement('label',{style:{marginBottom:5}},'Elektrische auto'),
            R.createElement('div',{style:{display:'flex',gap:5,flexWrap:'wrap'}},
              SitBtn('ev','none','Geen EV'), SitBtn('ev','dag','🚗 Overdag laden'), SitBtn('ev','nacht','🌙 Nacht laden')
            )
          ),
          R.createElement('div',null,
            R.createElement('label',{style:{marginBottom:5}},'Airco'),
            R.createElement('div',{style:{display:'flex',gap:5,flexWrap:'wrap'}},
              SitBtn('airco','none','Geen airco'), SitBtn('airco','koel','❄️ Alleen koelen'), SitBtn('airco','warm','♨️ Alleen verwarmen'), SitBtn('airco','beide','🔄 Koelen + verwarmen')
            )
          ),
          R_.cijfers && R.createElement('div',{style:{marginTop:8,fontSize:11,color:'#888'}},'Verbruiksprofiel: '+niveauLabel(R_.cijfers.score)+' (score '+yr1(R_.cijfers.score)+')')
        ),

        // Samenstelling
        R.createElement('div',{className:'card',style:{marginBottom:12}},
          R.createElement('h3',{style:{marginBottom:8}},'Samenstelling batterijsysteem'),
          R.createElement('div',{className:'fg'},
            R.createElement('label',null,'Kies een samenstelling'),
            R.createElement('select',{value:selIdx,onChange:e=>setSelIdx(+e.target.value),style:{fontWeight:600}},
              R.createElement('option',{value:-1},'— Kies samenstelling voor exacte cijfers —'),
              SAMENSTELLINGEN.map((s,i)=>R.createElement('option',{key:i,value:i},s.label))
            )
          ),
          !sam && R.createElement('div',{style:{fontSize:11,color:'#888'}},
            'Aanbevolen capaciteit: ~'+yr1(R_.aanbevolen)+' kWh (op basis van seizoensanalyse)'
          )
        ),

        // Offerte & financiering
        R.createElement('div',{className:'card',style:{marginBottom:12}},
          R.createElement('h3',{style:{marginBottom:12}},'Offerte & financiering'),
          R.createElement('div',{className:'fg'},R.createElement('label',null,'Offerteprijs incl. BTW (€)'),R.createElement('input',{type:'number',value:f.offerte,onChange:e=>upd('offerte',e.target.value),placeholder:'bijv. 9500'})),
          +f.offerte>0&&R.createElement('div',{className:'ib',style:{marginBottom:8}},'BTW: €'+nl2(R_.btw)+' · Teruggave: €'+nl2(R_.btwTg)+' · Netto: €'+nl2(R_.prijsNaBtw)),
          R.createElement('div',{style:{fontSize:10,fontWeight:700,color:'#bbb',textTransform:'uppercase',letterSpacing:.5,margin:'8px 0 6px'}},'Financiering'),
          R.createElement('div',{style:{display:'flex',gap:5,flexWrap:'wrap',marginBottom:8}},
            [['eigen','Eigen rente'],['svn','SVn 1,7%'],['warmtefonds','Warmtefonds']].map(([v,l])=>
              R.createElement('button',{key:v,className:'chip'+(f.finKeuze===v?' act':''),onClick:()=>upd('finKeuze',v),style:{padding:'5px 12px',fontSize:12}},l)
            )
          ),
          f.finKeuze==='warmtefonds'&&R.createElement('label',{className:'ci',style:{marginBottom:8}},
            R.createElement('input',{type:'checkbox',checked:!!f.wfLaagInkomen,onChange:e=>upd('wfLaagInkomen',e.target.checked)}),
            '0% rente (inkomen onder €60.000)'
          ),
          R.createElement('div',{className:'g2'},
            R.createElement('div',{className:'fg'},R.createElement('label',null,'Eigen inbreng (€)'),R.createElement('input',{type:'number',value:f.eigenInbreng,onChange:e=>upd('eigenInbreng',e.target.value),placeholder:'leeg = contant'})),
            R.createElement('div',{className:'fg'},R.createElement('label',null,'Rente bruto (%)'),R.createElement('input',{type:'number',value:f.renteBruto,onChange:e=>upd('renteBruto',e.target.value),readOnly:f.finKeuze!=='eigen',style:{background:f.finKeuze!=='eigen'?'#f5f3f0':''}}))
          ),
          R_.maandBedrag>0&&R.createElement('div',{className:'gb'},'Maandlast: €'+nl2(R_.maandBedrag)+'/mnd (15 jr lineair, netto rente '+yr1(R_.renteNetto)+'%)')
        ),

        // Download knop
        sam&&R.createElement('button',{className:'dl-btn',onClick:()=>downloadBatterij(koppelForm,koppelResult,'Klant','')},'⬇ Download klantrapport')
      ),

      // ──── RECHTERKOLOM: RESULTATEN ────
      R.createElement('div',null,

        // Grote resultatenbox
        R.createElement('div',{className:'cr2',style:{marginBottom:14}},
          R.createElement('div',{style:{fontSize:12,color:'#aaa',marginBottom:4}},'Besparing per jaar'),
          R.createElement('div',{className:'val',style:{fontSize:28}},'€ '+nl0(R_.jaarC)),
          R.createElement('div',{style:{fontSize:13,color:'#888'}},'€ '+nl2(R_.bespM)+'/maand · minimaal €'+nl0(R_.jaarMin)+'/jr'),
          +f.offerte>0&&R_.be&&R.createElement('div',{style:{marginTop:10,paddingTop:10,borderTop:'1px solid #fbd8c4'}},
            R.createElement('div',{style:{fontSize:11,color:'#aaa'}},'Terugverdientijd (20-jaars model)'),
            R.createElement('div',{style:{fontSize:22,fontWeight:800,color:'var(--or)'}},yr1(R_.be)+' jaar')
          ),
          R_.mult&&R.createElement('div',{style:{marginTop:6,fontSize:12,color:'#e65100',fontWeight:600}},'20-jaars multiplier: '+yr1(R_.mult)+'× op investering')
        ),

        // Situatie vergelijking
        R.createElement('div',{className:'card',style:{marginBottom:12}},
          R.createElement('h3',{style:{marginBottom:10}},'Kostenvergelijking'),
          R.createElement('div',{style:{display:'grid',gridTemplateColumns:'1fr 1fr 1fr',gap:8}},
            [
              ['Nu\n(saldering)', R_.totNu, '#1565c0'],
              [f.contract==='dynamisch'?'Dynamisch\n(huidig)':'2027\n(geen saldering)', R_.tot27, '#e65100'],
              ['Met batterij', R_.totBat, '#2e7d32'],
            ].map(([lbl,val,col])=>
              R.createElement('div',{key:lbl,style:{background:'#f9f8f6',border:'1px solid var(--br)',borderRadius:8,padding:'10px',textAlign:'center'}},
                R.createElement('div',{style:{fontSize:10,fontWeight:700,color:'#aaa',whiteSpace:'pre-line',marginBottom:4}},lbl),
                R.createElement('div',{style:{fontSize:18,fontWeight:800,color:col}},val<0?'+ €'+nl0(-val):'€ '+nl0(val)),
                R.createElement('div',{style:{fontSize:10,color:'#aaa'}},'per jaar')
              )
            )
          ),
          R_.verschil27>0&&R.createElement('div',{className:'wb',style:{marginTop:8}},
            'Zonder batterij stijgen kosten t.o.v. nu met € '+nl0(R_.verschil27)+'/jr na 2027 (€'+nl2(R_.verschil27/12)+'/mnd)'
          ),
          R_.bespBat>0&&R.createElement('div',{className:'gb',style:{marginTop:4}},
            'Besparing met batterij t.o.v. referentie: € '+nl0(R_.bespBat)+'/jr (€'+nl2(R_.bespBat/12)+'/mnd)'
          )
        ),

        // Samenstelling resultaten
        sam&&R_.cijfers&&R.createElement('div',{className:'card',style:{marginBottom:12}},
          R.createElement('h3',{style:{marginBottom:10}},'Jaar 1 opbrengst — '+sam.label),
          Row('Zelfconsumptie (bespaard inkopen)', '€ '+nl0(R_.cijfers.zc)+'/jr'),
          Row('EPEX day-ahead handel', '€ '+nl0(R_.cijfers.epex)+'/jr'),
          Row('Onbalansmarkt', '€ '+nl0(sam.onbalans)+'/jr'),
          Row('Totaal jaar 1', '€ '+nl0(R_.handelWinst)+'/jr', true, '#2e7d32'),
          R_.r20&&R.createElement('div',null,
            R.createElement('div',{style:{height:1,background:'#f0ede8',margin:'8px 0'}}),
            Row('Cumulatief na 10 jaar', '€ '+nl0(R_.r20.cumJ10)),
            Row('Cumulatief na 20 jaar', '€ '+nl0(R_.r20.cumJ20), true),
            R_.nettoWinst!==null&&Row('Netto winst (20jr − investering)', '€ '+nl0(R_.nettoWinst), true, '#2e7d32'),
            R_.mult&&Row('Multiplier op investering', yr1(R_.mult)+'×', true, 'var(--or)')
          ),
          R.createElement('div',{style:{marginTop:8,fontSize:10,color:'#aaa',lineHeight:1.5}},
            '3% inflatie/jr · degradatie naar 70% in jr 17 · onbalansmarkt: 100%→35% in jr 10'
          )
        ),

        // Seizoensanalyse
        R.createElement('div',{className:'card',style:{marginBottom:12}},
          R.createElement('h3',{style:{marginBottom:10}},'Seizoensanalyse — aanbevolen capaciteit'),
          R.createElement('div',{style:{display:'grid',gridTemplateColumns:'1fr 1fr 1fr',gap:8,marginBottom:8}},
            [
              ['☀️ Zomer', R_.zomerTheo, 'Opwek-overschot op topdag'],
              ['❄️ Winter', R_.winterTheo, 'Piekverbruik + WP/EV/airco'],
              ['🎯 Aanbevolen', R_.aanbevolen, 'Max. seizoen × 1,1 buffer'],
            ].map(([lbl,val,sub])=>
              R.createElement('div',{key:lbl,style:{background:'#f9f8f6',border:'1px solid var(--br)',borderRadius:8,padding:'10px',textAlign:'center'}},
                R.createElement('div',{style:{fontSize:12,fontWeight:600,marginBottom:3}},lbl),
                R.createElement('div',{style:{fontSize:20,fontWeight:800,color:'var(--or)'}},(+val||0).toLocaleString('nl-NL',{maximumFractionDigits:1})+' kWh'),
                R.createElement('div',{style:{fontSize:10,color:'#aaa'}},sub)
              )
            )
          ),
          R.createElement('div',{style:{fontSize:11,color:'#888',lineHeight:1.55}},
            R_.winterTheo > R_.zomerTheo * 1.2
              ? '❄️ Winter is leidend in jouw situatie. Een batterij van '+yr1(R_.aanbevolen)+' kWh dekt ook nachtladen goed af.'
              : R_.zomerTheo > R_.winterTheo * 1.2
              ? '☀️ Zomer is leidend. Een batterij van '+yr1(R_.aanbevolen)+' kWh vangt het zonneoverschot maximaal op.'
              : '⚖️ Zomer en winter vragen vergelijkbare capaciteit. '+yr1(R_.aanbevolen)+' kWh dekt beide goed af.'
          )
        ),

        // Financiering detail
        R_.maandBedrag>0&&R.createElement('div',{className:'fin-box',style:{marginBottom:12}},
          R.createElement('h3',null,'💶 Financiering overzicht'),
          Row('Offerteprijs incl. BTW', '€ '+nl2(+f.offerte)),
          Row('BTW-teruggave (max €2.495)', '− €'+nl2(R_.btwTg)),
          Row('Netto investering', '€ '+nl2(R_.prijsNaBtw), true),
          R_.eigenInbreng!==null&&Row('Eigen inbreng', '€ '+nl2(R_.eigenInbreng)),
          R_.eigenInbreng!==null&&Row('Te financieren (15 jr)', '€ '+nl2(R_.teFin)),
          Row('Maandlast', '€ '+nl2(R_.maandBedrag)+'/mnd', true, '#e65100'),
          R.createElement('div',{style:{marginTop:6,fontSize:11,color:'#888'}},'Na 15 jaar aflossing: volle besparing van €'+nl2(R_.bespM)+'/mnd')
        )
      )
    )
  );
}