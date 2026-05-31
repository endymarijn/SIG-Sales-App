// ============================================================
// reports.js — Klantrapport download: Thuisbatterij & Warmtepomp
// ============================================================

// ─── RAPPORT: THUISBATTERIJ ───
function downloadBatterij(form, r, klantNaam, klantAdres) {
  const now  = new Date().toLocaleDateString('nl-NL');
  const naam = klantNaam || 'Geachte klant';
  const hasFin = form.finType !== 'contant';

  const finHtml = hasFin ? `
<h2>Financiering</h2>
<p>U heeft gekozen voor ${form.finType==='volledig'?'volledige':'gedeeltelijke'} financiering tegen ${form.rente}% bruto rente (netto ${r.rn}% na belastingeffect), lineair afgelost over 15 jaar.</p>
<table>
  <tr><th>Financieringsoverzicht</th><th></th></tr>
  <tr><td>Gefinancierd bedrag</td><td>${f2(r.lenen)}</td></tr>
  <tr><td>Maandlast financiering (jaar 8, gemiddeld)</td><td><strong>${f2(r.fin_m)}/maand</strong></td></tr>
</table>
<h3 style="color:#e8621a;font-family:Arial;margin:16px 0 8px">Netto besparing na aftrek financiering</h3>
<table>
  <tr><th>Onderdeel</th><th>Per maand (min)</th><th>Per maand (max)</th></tr>
  <tr><td>Besparing door de batterij</td><td style="color:#2e7d32">+ ${f2(r.besp_m_min)}</td><td style="color:#2e7d32">+ ${f2(r.besp_m_max)}</td></tr>
  <tr><td>Financieringskosten (maandlast)</td><td style="color:#c62828">− ${f2(r.fin_m)}</td><td style="color:#c62828">− ${f2(r.fin_m)}</td></tr>
  <tr style="background:#f0fdf4;font-weight:700"><td>Netto besparing per maand</td><td>${f2(r.netto_m_min)}</td><td>${f2(r.netto_m_max)}</td></tr>
</table>
<p style="font-size:13px;color:#444;margin-top:10px">Na de aflossingstermijn van 15 jaar vervalt de maandlast en geniet u de <strong>volledige besparing van ${f2(r.besp_m_min)}–${f2(r.besp_m_max)}/maand</strong>.</p>` : '';

  const advModels = r.adv.models.slice(0, 6);
  const modHtml   = advModels.length > 0 ? `
<h2>Aanbevolen batterijmodel</h2>
<p>Op basis van uw situatie adviseren wij een minimale bruikbare capaciteit van <strong>${r.adv.minKwh} kWh</strong>. De volgende modellen uit ons assortiment passen hierbij:</p>
<table>
  <tr><th>Model</th><th>Serie</th><th>Totaal kWh</th><th>Bruikbaar kWh</th><th>IP</th></tr>
  ${advModels.map(m=>`<tr><td>${m.model}</td><td>${m.serie}</td><td>${m.kwh}</td><td>${m.usable}</td><td>${m.ip}</td></tr>`).join('')}
</table>` : '';

  const html = `<!DOCTYPE html>
<html lang="nl"><head><meta charset="UTF-8"><title>Thuisbatterij Rapport — ${naam}</title>
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:Georgia,serif;color:#1a1a1a;max-width:780px;margin:0 auto;padding:40px 48px;line-height:1.7}
.header{display:flex;justify-content:space-between;margin-bottom:32px;padding-bottom:20px;border-bottom:3px solid #e8621a}
.logo{font-family:Arial,sans-serif;font-weight:900;font-size:22px;color:#e8621a}
.logo span{color:#1a1a1a}
.meta{text-align:right;font-size:12px;color:#888;font-family:Arial,sans-serif}
h1{font-size:26px;font-weight:700;font-family:Arial,sans-serif;margin-bottom:6px}
h2{font-size:17px;font-weight:700;color:#e8621a;margin:26px 0 10px;font-family:Arial,sans-serif;border-left:4px solid #e8621a;padding-left:10px}
h3{font-size:14px;font-weight:700;font-family:Arial,sans-serif;margin:12px 0 6px}
.subtitle{font-size:15px;color:#e8621a;font-family:Arial,sans-serif;margin-bottom:24px}
p{font-size:14px;color:#333;margin-bottom:11px}
table{width:100%;border-collapse:collapse;margin:12px 0;font-size:14px}
th{background:#f5f5f0;text-align:left;padding:8px 12px;font-family:Arial,sans-serif;font-size:12px;color:#666;text-transform:uppercase;letter-spacing:.5px}
td{padding:8px 12px;border-bottom:1px solid #f0ede8}
td:last-child{text-align:right;font-weight:600}
.result-box{background:#1a1a1a;color:#fff;border-radius:12px;padding:24px;text-align:center;margin:20px 0}
.result-box .big{font-size:38px;font-weight:900;color:#e8621a;font-family:Arial,sans-serif;line-height:1}
.result-box .lbl{font-size:13px;color:#aaa;margin-top:5px;font-family:Arial,sans-serif}
.versus{display:grid;grid-template-columns:1fr 1fr;border-radius:10px;overflow:hidden;border:1px solid #e0ddd6;margin:14px 0}
.versus-col{padding:14px}
.versus-col.nu{background:#fff8e1}
.versus-col.straks{background:#f0fdf4}
.versus-col .head{font-family:Arial,sans-serif;font-weight:700;font-size:13px;margin-bottom:8px}
.versus-col.nu .head{color:#92400e}
.versus-col.straks .head{color:#15803d}
.versus-col ul{font-size:13px;color:#444;padding-left:16px}
.versus-col ul li{margin-bottom:4px}
.netto-box{background:#f0fdf4;border:2px solid #16a34a;border-radius:10px;padding:16px;margin:14px 0;text-align:center}
.netto-box .big{font-size:26px;font-weight:900;color:#16a34a;font-family:Arial,sans-serif}
.netto-box .lbl{font-size:13px;color:#166534;margin-top:4px;font-family:Arial,sans-serif}
.disclaimer{background:#fff3cd;border:1px solid #ffc107;border-radius:8px;padding:14px 18px;margin:24px 0;font-size:13px;color:#856404}
.disclaimer strong{color:#664d03}
.footer{margin-top:40px;padding-top:14px;border-top:2px solid #e0ddd6;font-size:11px;color:#aaa;font-family:Arial,sans-serif;text-align:center}
@media print{body{padding:20px 30px}}
</style></head><body>
<div class="header">
  <div>
    <div class="logo">☀️ Solar<span> Installatie Groep</span></div>
    <div style="font-size:12px;color:#888;font-family:Arial,sans-serif;margin-top:4px">De best beoordeelde verduurzamingsinstallateur van Nederland</div>
  </div>
  <div class="meta">Opgesteld: ${now}<br>${klantAdres?'Adres: '+klantAdres+'<br>':''}Vertrouwelijk document</div>
</div>
<h1>Thuisbatterij Adviesrapport</h1>
<div class="subtitle">Persoonlijk opgesteld voor ${naam}</div>
<div class="disclaimer">
  <strong>⚠️ Indicatief document — puur ter ondersteuning van ons aanbod.</strong><br>
  Alle berekeningen in dit rapport zijn gebaseerd op de door u opgegeven gegevens en op aannames over energieprijzen en marktopbrengsten.
  Werkelijke resultaten kunnen afwijken. Aan de vermelde bedragen, terugverdientijden en besparingen
  kunnen <strong>geen rechten worden ontleend</strong>. Definitieve prijzen, specificaties en garanties
  staan uitsluitend in de door Solar Installatie Groep uitgebrachte en ondertekende offerte.
</div>

<p>Beste ${naam},</p>
<p>Op basis van uw situatie hebben wij berekend wat een thuisbatterij u oplevert. In dit rapport leggen wij u stap voor stap uit hoe wij tot deze berekening komen — inclusief het cruciale verschil tussen de huidige situatie met saldering en de situatie vanaf 2027.</p>

<h2>1. Uw huidige energiesituatie</h2>
<table>
  <tr><th>Gegeven</th><th>Waarde</th></tr>
  <tr><td>Opgewekte energie (zonnepanelen)</td><td>${form.opgewekt} kWh/jaar</td></tr>
  <tr><td>Direct verbruik uit panelen</td><td>${r.dv} kWh/jaar</td></tr>
  <tr><td>Teruggeleverd aan het net</td><td>${form.teruggeleverd} kWh/jaar</td></tr>
  <tr><td>Verbruik op jaarnota</td><td>${form.verbruik} kWh/jaar</td></tr>
  <tr><td>Totaal verbruik</td><td>${r.tv} kWh/jaar</td></tr>
  <tr><td>Huidige jaarkosten energie</td><td>${f2(r.kostenNu)}/jaar (${f2(r.kNu_m)}/maand)</td></tr>
</table>

<h2>2. Het grote verschil: nu vs. na 2027</h2>
<p>De afschaffing van de salderingsregeling in 2027 is de grootste reden om nu te investeren in een thuisbatterij. Het effect op uw energiekosten is aanzienlijk.</p>
<div class="versus">
  <div class="versus-col nu">
    <div class="head">⚠️ Situatie NU (saldering actief)</div>
    <ul>
      <li>Teruglevering verrekend op jaarnota</li>
      <li>U betaalt alleen het saldo</li>
      <li>Jaarkosten: <strong>${f2(r.kostenNu)}</strong></li>
      <li>${f2(r.kNu_m)} per maand</li>
    </ul>
  </div>
  <div class="versus-col straks">
    <div class="head">📅 Vanaf 2027 (geen saldering)</div>
    <ul>
      <li>Teruglevering levert nauwelijks meer op</li>
      <li>Totale inkoop: <strong>${r.tv} kWh/jaar</strong></li>
      <li>Jaarkosten stijgen naar: <strong>${f2(r.k27)}</strong></li>
      <li>${f2(r.k27_m)} per maand</li>
    </ul>
  </div>
</div>
<p>Zonder batterij stijgen uw energiekosten na 2027 met <strong>${f2(r.k27-r.kostenNu)}/jaar</strong>. Met een thuisbatterij vermijdt u dit volledig door uw eigen zonnestroom op te slaan en te gebruiken.</p>

<h2>3. De investering</h2>
<table>
  <tr><th>Investering</th><th></th></tr>
  <tr><td>Offerteprijs incl. BTW (21%)</td><td>${f2(+form.prijs)}</td></tr>
  <tr><td>BTW teruggave (max. €2.494)</td><td>− ${f2(r.btwTg)}</td></tr>
  <tr><td><strong>Netto investering na BTW-aftrek</strong></td><td><strong>${f2(r.pNaBtw)}</strong></td></tr>
</table>

${finHtml}

<h2>${hasFin?'5.':'4.'} Opbrengst & besparing</h2>
<p>De batterij bespaart op twee manieren: door uw eigen goedkope zonnestroom te gebruiken in plaats van dure netenergie zoals na 2027, en door slim te handelen op de dynamische energiemarkt.</p>
<table>
  <tr><th>Besparing door de batterij</th><th>Per jaar</th></tr>
  <tr><td>Netto dynamische markt winst (min–max)</td><td>${f2(r.nmin)} – ${f2(r.nmax)}</td></tr>
  <tr><td>Besparing energiekosten na 2027</td><td>${f2(r.k27)}</td></tr>
  <tr><td><strong>Totale jaarlijkse besparing (min–max)</strong></td><td><strong>${f2(r.besp_jr_min)} – ${f2(r.besp_jr_max)}</strong></td></tr>
  <tr><td><strong>Besparing per maand (bruto)</strong></td><td><strong>${f2(r.besp_m_min)} – ${f2(r.besp_m_max)}</strong></td></tr>
</table>

${hasFin?`
<div class="netto-box">
  <div class="lbl">Netto besparing per maand (na aftrek financiering)</div>
  <div class="big">${f2(r.netto_m_min)} – ${f2(r.netto_m_max)}</div>
  <div class="lbl">Besparing ${f2(r.besp_m_min)}–${f2(r.besp_m_max)} − maandlast ${f2(r.fin_m)} = netto</div>
</div>`:''}

<h2>${hasFin?'6.':'5.'} Terugverdientijd</h2>
<div class="result-box">
  <div class="lbl">Terugverdientijd (contant betalen)</div>
  <div class="big">${r.tv_snel} – ${r.tv_traag} jaar</div>
  <div class="lbl">Netto investering ${f2(r.pNaBtw)} ÷ jaarlijkse besparing ${f2(r.besp_jr_min)}–${f2(r.besp_jr_max)}</div>
  ${hasFin&&r.tv_fin_snel?`
  <div style="margin-top:14px;padding-top:14px;border-top:1px solid #333">
    <div class="lbl">Terugverdientijd (inclusief financiering)</div>
    <div style="font-size:26px;font-weight:900;color:#f59e0b;font-family:Arial,sans-serif">${r.tv_fin_snel} – ${r.tv_fin_traag} jaar</div>
  </div>`:''}
</div>

${modHtml}

<div class="disclaimer">
  <strong>⚠️ Indicatief document:</strong> Bovenstaande berekeningen zijn puur ter ondersteuning van ons aanbod.
  Werkelijke resultaten kunnen afwijken door energieprijsontwikkelingen, gebruikspatronen en marktomstandigheden.
  Aan dit rapport kunnen <strong>geen rechten worden ontleend</strong>. Definitieve afspraken worden
  uitsluitend vastgelegd in een door Solar Installatie Groep ondertekende offerte.
</div>
<div class="footer">Solar Installatie Groep &nbsp;·&nbsp; ${now} &nbsp;·&nbsp; Indicatief document — geen rechtsgevolgen</div>
<script>setTimeout(()=>window.print(),600)<\/script>
</body></html>`;
  const blob = new Blob([html], {type:'text/html'});
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href = url; a.download = 'SIG_Thuisbatterij_'+(klantNaam||'rapport')+'.html';
  a.click(); URL.revokeObjectURL(url);
}

// ─── RAPPORT: WARMTEPOMP ───
function downloadWP(form, r, klantNaam, klantAdres) {
  const now  = new Date().toLocaleDateString('nl-NL');
  const naam = klantNaam || 'Geachte klant';
  const html = `<!DOCTYPE html>
<html lang="nl"><head><meta charset="UTF-8"><title>Warmtepomp Rapport — ${naam}</title>
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:Georgia,serif;color:#1a1a1a;max-width:780px;margin:0 auto;padding:40px 48px;line-height:1.7}
.header{display:flex;justify-content:space-between;margin-bottom:32px;padding-bottom:20px;border-bottom:3px solid #e8621a}
.logo{font-family:Arial,sans-serif;font-weight:900;font-size:22px;color:#e8621a}
.logo span{color:#1a1a1a}
h1{font-size:26px;font-weight:700;font-family:Arial,sans-serif;margin-bottom:6px}
h2{font-size:17px;font-weight:700;color:#e8621a;margin:26px 0 10px;font-family:Arial,sans-serif;border-left:4px solid #e8621a;padding-left:10px}
.subtitle{font-size:15px;color:#e8621a;font-family:Arial,sans-serif;margin-bottom:24px}
p{font-size:14px;color:#333;margin-bottom:11px}
.stap{display:flex;gap:14px;margin:12px 0;padding:12px;border-radius:8px;background:#fafaf8;border:1px solid #f0ede8}
.snr{background:#e8621a;color:#fff;border-radius:50%;width:28px;height:28px;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;flex-shrink:0;font-family:Arial,sans-serif}
.sc-wrap{flex:1}
.stitle{font-family:Arial,sans-serif;font-size:13px;font-weight:700;color:#1a1a1a;margin-bottom:4px}
.sbody{font-size:13px;color:#444;line-height:1.6}
.scalc{font-family:Arial,sans-serif;font-size:13px;color:#e8621a;font-weight:700;margin-top:5px;background:#fff8f5;padding:4px 10px;border-radius:5px;display:inline-block}
table{width:100%;border-collapse:collapse;margin:12px 0;font-size:14px}
th{background:#f5f5f0;text-align:left;padding:8px 12px;font-family:Arial,sans-serif;font-size:12px;color:#666;text-transform:uppercase;letter-spacing:.5px}
td{padding:8px 12px;border-bottom:1px solid #f0ede8}
td:last-child{text-align:right;font-weight:600}
.result-box{background:#1a1a1a;color:#fff;border-radius:12px;padding:24px;text-align:center;margin:20px 0}
.result-box .big{font-size:44px;font-weight:900;color:#e8621a;font-family:Arial,sans-serif;line-height:1}
.result-box .sub{font-size:16px;color:#ccc;margin-top:8px;font-family:Arial,sans-serif}
.disclaimer{background:#fff3cd;border:1px solid #ffc107;border-radius:8px;padding:14px 18px;margin:24px 0;font-size:13px;color:#856404}
.disclaimer strong{color:#664d03}
.footer{margin-top:40px;padding-top:14px;border-top:2px solid #e0ddd6;font-size:11px;color:#aaa;font-family:Arial,sans-serif;text-align:center}
@media print{body{padding:20px 30px}}
</style></head><body>
<div class="header">
  <div>
    <div class="logo">☀️ Solar<span> Installatie Groep</span></div>
    <div style="font-size:12px;color:#888;font-family:Arial,sans-serif;margin-top:4px">De best beoordeelde verduurzamingsinstallateur van Nederland</div>
  </div>
  <div style="text-align:right;font-size:12px;color:#888;font-family:Arial,sans-serif">${now}<br>${klantAdres||''}</div>
</div>
<h1>Warmtepomp Adviesrapport</h1>
<div class="subtitle">Persoonlijk opgesteld voor ${naam}</div>
<div class="disclaimer">
  <strong>⚠️ Indicatief document — puur ter ondersteuning van ons aanbod.</strong><br>
  Alle vermogens zijn indicatief berekend op basis van het officiële Solar Installatie Groep stappenplan.
  Aan dit document kunnen <strong>geen rechten worden ontleend</strong>.
  Definitieve specificaties, vermogensberekeningen en garanties staan uitsluitend in de door Solar Installatie Groep uitgebrachte offerte.
</div>
<p>Beste ${naam},</p>
<p>Op basis van uw woning hebben wij berekend welke warmtepomp het beste bij u past en welk vermogen daarvoor nodig is. U vindt hieronder alle 9 stappen van onze berekening — volledig transparant en uitgelegd.</p>
<h2>Woninggegevens</h2>
<table>
  <tr><th>Gegeven</th><th>Waarde</th></tr>
  <tr><td>Type woning</td><td>${WTYPE_NL[form.woningtype]||form.woningtype}</td></tr>
  <tr><td>Bouwjaar</td><td>${BJAAR_NL[form.bouwjaar]||form.bouwjaar}</td></tr>
  <tr><td>Woonoppervlakte</td><td>${form.opp} m²</td></tr>
  <tr><td>Isolatiemaatregelen na bouw</td><td>${form.isolatie.length>0?form.isolatie.map(v=>ISO_NL[v]||v).join(', '):'Geen extra isolatie'}</td></tr>
  <tr><td>Type warmtepompsysteem</td><td>${form.type==='hybride'?'Hybride (warmtepomp + cv-ketel)':'Full electric (geen cv-ketel)'}</td></tr>
  <tr><td>Afgiftesysteem</td><td>${AFG[form.afgifte]?.label||form.afgifte}</td></tr>
  <tr><td>Koude temperatuurcorrectie</td><td>${form.koude?'Ja — ketel verhogen bij −5°C':'Nee'}</td></tr>
</table>
<h2>De berekening — 9 stappen</h2>
<div class="stap"><div class="snr">1</div><div class="sc-wrap">
  <div class="stitle">Basispunten woning</div>
  <div class="sbody">Een ${WTYPE_NL[form.woningtype]} gebouwd ${BJAAR_NL[form.bouwjaar]} heeft als startpuntenscore op basis van het warmteverlies van het gebouw:</div>
  <div class="scalc">${r.base} punten</div>
</div></div>
<div class="stap"><div class="snr">2</div><div class="sc-wrap">
  <div class="stitle">Aftrek isolatiemaatregelen (−10 punten per maatregel)</div>
  <div class="sbody">${form.isolatie.length>0?'U heeft de volgende maatregelen na de bouw toegevoegd: <strong>'+form.isolatie.map(v=>ISO_NL[v]||v).join(', ')+'</strong>. Dit zijn '+form.isolatie.length+' maatregel(en) × −10 punten = −'+form.isolatie.length*10+' punten.':'Geen aanvullende isolatiemaatregelen opgegeven. De basispunten blijven ongewijzigd.'}</div>
  <div class="scalc">${r.s2} punten na aftrek</div>
</div></div>
<div class="stap"><div class="snr">3</div><div class="sc-wrap">
  <div class="stitle">Vermenigvuldigen met woonoppervlakte (${form.opp} m²)</div>
  <div class="sbody">Een groter huis vraagt meer verwarmingsvermogen. De gecorrigeerde puntentelling wordt vermenigvuldigd met het woonoppervlak.</div>
  <div class="scalc">${r.s2} × ${form.opp} = ${r.s3} punten totaal</div>
</div></div>
<div class="stap"><div class="snr">4</div><div class="sc-wrap">
  <div class="stitle">Omrekening naar kilowatt (÷ 1.000)</div>
  <div class="sbody">De puntentelling wordt gedeeld door 1.000. Dit is de schalingsfactor die de abstracte puntenscore omzet naar het benodigde thermische vermogen in kilowatt.</div>
  <div class="scalc">${r.s3} ÷ 1.000 = ${r.s4} kW</div>
</div></div>
<div class="stap"><div class="snr">5</div><div class="sc-wrap">
  <div class="stitle">${form.type==='hybride'?'Hybride factor (× 0,4)':'Full electric factor (× 0,8)'}</div>
  <div class="sbody">${form.type==='hybride'?'Bij een hybride systeem werkt de warmtepomp samen met uw bestaande cv-ketel. De cv-ketel springt bij op de koudste dagen, waardoor de warmtepomp slechts 40% van de totale warmtevraag hoeft te leveren.':'Bij een volledig elektrisch systeem moet de warmtepomp in alle situaties en op alle temperaturen de volledige warmte leveren. Vandaar een hogere factor van 0,8.'}</div>
  <div class="scalc">${r.s4} × ${form.type==='hybride'?'0,4':'0,8'} = ${r.s5} kW</div>
</div></div>
<div class="stap"><div class="snr">6</div><div class="sc-wrap">
  <div class="stitle">Ontwerp-zekerheid (+25%, × 1,25)</div>
  <div class="sbody">Om er zeker van te zijn dat de warmtepomp ook op de koudste dagen van het jaar (−7°C tot −10°C) voldoende vermogen heeft, hanteren wij altijd een veiligheidsmarge van 25%.</div>
  <div class="scalc">${r.s5} × 1,25 = ${r.s6} kW</div>
</div></div>
<div class="stap"><div class="snr">7</div><div class="sc-wrap">
  <div class="stitle">Afgifte-correctie (× ${AFG[form.afgifte]?.factor})</div>
  <div class="sbody">Het afgiftesysteem bepaalt op welke watertemperatuur de installatie moet werken. Uw systeem — <strong>${AFG[form.afgifte]?.label}</strong> — heeft een correctiefactor van ${AFG[form.afgifte]?.factor}. Een hogere watertemperatuur betekent een zwaardere belasting voor de pomp.</div>
  <div class="scalc">${r.s6} × ${AFG[form.afgifte]?.factor} = ${r.s7} kW</div>
</div></div>
${form.koude?`<div class="stap"><div class="snr">8</div><div class="sc-wrap">
  <div class="stitle">Koude temperatuurcorrectie (+10%, × 1,1)</div>
  <div class="sbody">Uit uw situatie blijkt dat de aanvoertemperatuur op koude dagen onvoldoende is — de ketel moet worden verhoogd. Dit betekent dat de aanvoertemperatuur aan de grens zit. Wij voegen een extra marge van 10% toe.</div>
  <div class="scalc">${r.s7} × 1,1 = ${r.s8} kW</div>
</div></div>`:''}
<div class="stap"><div class="snr">9</div><div class="sc-wrap">
  <div class="stitle">Fase-check: 1-fase of 3-fase aansluiting?</div>
  <div class="sbody">De fasekeuze wordt bepaald door het benodigde elektrische piekvermogen. Formule: elektrisch vermogen = thermisch vermogen ÷ COP (≈ 2,0 bij 55°C en koude omstandigheden). Alles boven 5,5 kW elektrisch, of bij full electric/HT-radiatoren, vereist altijd een 3-fase aansluiting.</div>
  <div class="scalc">${r.s8} kW ÷ 2,0 (COP) = ${r.el} kW elektrisch → ${r.fase}</div>
</div></div>
<h2>Conclusie & aanbeveling</h2>
<div class="result-box">
  <div class="lbl">Benodigde thermische vermogen voor uw woning</div>
  <div class="big">${r.s8} kW</div>
  <div class="sub">Elektrisch: ${r.el} kW &nbsp;·&nbsp; Aansluiting: ${r.fase}</div>
</div>
<table>
  <tr><th>Stap</th><th>Resultaat</th></tr>
  <tr><td>Basispunten woning</td><td>${r.base} punten</td></tr>
  <tr><td>Na isolatieaftrek</td><td>${r.s2} punten</td></tr>
  <tr><td>Na oppervlaktecorrectie</td><td>${r.s3} punten</td></tr>
  <tr><td>Warmtevraag in kW</td><td>${r.s4} kW</td></tr>
  <tr><td>Na systeemfactor (${form.type==='hybride'?'hybride ×0,4':'full electric ×0,8'})</td><td>${r.s5} kW</td></tr>
  <tr><td>Na ontwerp-zekerheid (+25%)</td><td>${r.s6} kW</td></tr>
  <tr><td>Na afgifte-correctie (×${AFG[form.afgifte]?.factor})</td><td>${r.s7} kW</td></tr>
  ${form.koude?`<tr><td>Na koude correctie (+10%)</td><td>${r.s8} kW</td></tr>`:''}
  <tr><td><strong>Elektrisch piekvermogen (÷ COP 2,0)</strong></td><td><strong>${r.el} kW</strong></td></tr>
  <tr><td><strong>Aanbevolen aansluiting</strong></td><td><strong>${r.fase}</strong></td></tr>
</table>
<div class="disclaimer">
  <strong>⚠️ Indicatief document:</strong> Bovenstaande vermogensberekening is uitsluitend ter ondersteuning van ons aanbod en gebaseerd op het SIG stappenplan.
  Definitieve specificaties en garanties staan in de uitgebrachte offerte. Aan dit rapport kunnen <strong>geen rechten worden ontleend</strong>.
</div>
<div class="footer">Solar Installatie Groep &nbsp;·&nbsp; ${now} &nbsp;·&nbsp; Indicatief document — geen rechtsgevolgen</div>
<script>setTimeout(()=>window.print(),600)<\/script>
</body></html>`;
  const blob = new Blob([html], {type:'text/html'});
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href = url; a.download = 'SIG_Warmtepomp_'+(klantNaam||'rapport')+'.html';
  a.click(); URL.revokeObjectURL(url);
}
