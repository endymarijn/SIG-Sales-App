// ============================================================
// utils.js — Opslag, formatters, hulpfuncties, Huispedia
// ============================================================

// React hooks beschikbaar stellen als globals
const {useState,useEffect,useRef,useMemo,useCallback}=React;
const R=React;

// ─── STORAGE ───
const store={
  get:(k)=>{try{const r=localStorage.getItem('sig_'+k);return r?JSON.parse(r):null}catch{return null}},
  set:(k,v)=>{try{localStorage.setItem('sig_'+k,JSON.stringify(v))}catch{}}
};

// ─── FORMATTERS ───
const f2=(v)=>'€ '+Number(v||0).toLocaleString('nl-NL',{minimumFractionDigits:2,maximumFractionDigits:2});
const f0=(v)=>'€ '+Number(v||0).toLocaleString('nl-NL',{minimumFractionDigits:0,maximumFractionDigits:0});
const td=()=>new Date().toISOString().split('T')[0];
const mkd=(d)=>d?d.substring(0,7):'';
const CMO=()=>new Date().toISOString().substring(0,7);
const PMO=()=>{const d=new Date();d.setMonth(d.getMonth()-1);return d.toISOString().substring(0,7)};
const CY=()=>new Date().getFullYear().toString();
const MNL=['Jan','Feb','Mrt','Apr','Mei','Jun','Jul','Aug','Sep','Okt','Nov','Dec'];
const MNL_FULL=['Januari','Februari','Maart','April','Mei','Juni','Juli','Augustus','September','Oktober','November','December'];

// ─── NOTIFICATIE ───
function notify(msg,col='#2e7d32'){
  const el=document.createElement('div');
  el.className='ntf';el.style.background=col;el.textContent=msg;
  document.body.appendChild(el);setTimeout(()=>el.remove(),3000);
}

// ─── NAAM / DATUM HELPERS ───
function fmtU(e){const p=e.split('@')[0];return p.charAt(0).toUpperCase()+p.slice(1)}
function fmtDate(d){
  if(!d)return 'Onbekend';
  try{return new Date(d+'T12:00:00').toLocaleDateString('nl-NL',{weekday:'long',day:'numeric',month:'long',year:'numeric'})}
  catch{return d}
}

// ─── SANITIZE / POSTCODE HELPERS ───
function escHtml(v){return String(v??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))}
function normalizePc(v){return String(v||'').toUpperCase().replace(/\s+/g,'').trim()}
function hpSlug(v){return String(v||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/&/g,' en ').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'')}
function parseAdresParts(f){
  const pc=normalizePc(f.contact_postcode);
  const nr=String(f.contact_huisnummer||'').trim();
  const tv=String(f.contact_toevoeging||'').trim();
  if(pc&&nr)return{postcode:pc,huisnummer:nr,toevoeging:tv};
  const raw=String(f.contact_adres||f.location||'');
  const m=raw.match(/(\d{4}\s?[a-z]{2})\s*[,.]?\s*(\d+)\s*([a-z0-9\-\/]+)?/i);
  if(m)return{postcode:normalizePc(m[1]),huisnummer:m[2],toevoeging:m[3]||''};
  return null;
}
function firstMatch(txt,patterns){
  for(const re of patterns){const m=txt.match(re);if(m&&m[1])return String(m[1]).replace(/\s+/g,' ').trim()}
  return '';
}

// ─── HUISPEDIA ───
async function fetchTextWithFallback(url){
  try{
    const r=await fetch(url,{cache:'no-store'});
    if(r.ok)return await r.text();
  }catch{}
  const proxy='https://api.allorigins.win/raw?url='+encodeURIComponent(url);
  const pr=await fetch(proxy,{cache:'no-store'});
  if(!pr.ok)throw new Error('Huispedia kon niet automatisch worden gelezen');
  return await pr.text();
}
function parseHuispedia(html){
  const doc=new DOMParser().parseFromString(html,'text/html');
  const txt=(doc.body?.textContent||html).replace(/\s+/g,' ').trim();
  const waarde=firstMatch(txt,[
    /Realistische woningwaarde\s*(€\s?[\d.]+\s*[-–]\s*€?\s?[\d.]+)/i,
    /Huispedia Woningwaarde(?:\s+[a-z]{3,}\s+\d{4})?\s*(€\s?[\d.]+\s*[-–]\s*€?\s?[\d.]+)/i,
    /Woningwaarde van .*? is\s*(€\s?[\d.]+\s*[-–]\s*€?\s?[\d.]+)/i,
    /(€\s?[\d.]+\s*[-–]\s*€?\s?[\d.]+)\s*Huispedia Woningwaarde/i
  ]);
  const bouwjaar=firstMatch(txt,[/Bouwjaar\s*(\d{4})/i,/gebouwd in\s*(\d{4})/i]);
  const energielabel=firstMatch(txt,[/Energielabel\s*([A-G][+]{0,5})/i,/energielabel\s*([A-G][+]{0,5})/i]);
  const woonoppervlakte=firstMatch(txt,[/Woonoppervlakte\s*(\d+)\s*m/i,/woonoppervlakte van\s*(\d+)\s*m/i,/(\d+)\s*m²\s*wonen/i]);
  return{realistischeWoningwaarde:waarde,bouwjaar,energielabel,woonoppervlakte:woonoppervlakte?woonoppervlakte+' m²':''};
}
async function haalHuispediaInfo(form){
  const parts=parseAdresParts(form);
  if(!parts||!parts.postcode||!parts.huisnummer)throw new Error('Vul minimaal postcode en huisnummer in');
  let straat='',plaats='',adres='';
  const q=new URLSearchParams({postcode:parts.postcode,huisnummer:parts.huisnummer});
  if(parts.toevoeging)q.set('huisnummertoevoeging',parts.toevoeging);
  try{
    const ar=await fetch('https://openpostcode.nl/api/v2/address?'+q.toString(),{cache:'no-store'});
    if(ar.ok){
      const data=await ar.json();
      const rec=Array.isArray(data)?data[0]:(data.address||data.result||data);
      straat=rec.straat||rec.street||'';
      plaats=rec.woonplaats||rec.plaats||rec.city||rec.gemeente||'';
      adres=[straat,[parts.huisnummer,parts.toevoeging].filter(Boolean).join('-'),parts.postcode.replace(/^(\d{4})([A-Z]{2})$/,'$1 $2'),plaats].filter(Boolean).join(', ');
    }
  }catch{}
  const base=straat&&plaats
    ? 'https://huispedia.nl/'+hpSlug(plaats)+'/'+parts.postcode.toLowerCase()+'/'+hpSlug(straat)+'/'+hpSlug([parts.huisnummer,parts.toevoeging].filter(Boolean).join('-'))
    : 'https://huispedia.nl/wat-is-mijn-huis-waard';
  let parsed={};
  try{parsed=parseHuispedia(await fetchTextWithFallback(base));}catch(e){parsed={error:e.message||'Automatisch uitlezen geblokkeerd'}}
  const gevonden=parsed.realistischeWoningwaarde||parsed.bouwjaar||parsed.energielabel||parsed.woonoppervlakte;
  return{
    status:gevonden?'gevonden':'link',source:'Huispedia',url:base,opgehaaldOp:new Date().toLocaleString('nl-NL'),
    postcode:parts.postcode.replace(/^(\d{4})([A-Z]{2})$/,'$1 $2'),huisnummer:parts.huisnummer,toevoeging:parts.toevoeging,
    straat,plaats,adres,
    realistischeWoningwaarde:parsed.realistischeWoningwaarde||'',bouwjaar:parsed.bouwjaar||'',energielabel:parsed.energielabel||'',woonoppervlakte:parsed.woonoppervlakte||'',
    error:gevonden?'':(parsed.error||'Geen woningkenmerken automatisch gevonden; open Huispedia om te controleren.')
  };
}

// ─── QUICK LINK BUILDERS ───

// Bouwt Huispedia URL op basis van adresgegevens van een afspraak.
// Structuur: https://huispedia.nl/{stad}/{postcode}/{straat}/{nr}{-toev}
// Voorbeeld: https://huispedia.nl/emmen/7813bc/rozentuin/35
//            https://huispedia.nl/alteveer/9661ad/beumeesweg/129-a
function buildHuispediaUrl(afspraak) {
  const adres = (afspraak.contact_adres || afspraak.location || '').trim();
  if (!adres) return null;
  // Match "Straatnaam 35A, 7813 BC Stad" of "Straatnaam 35A, 7813BC Stad"
  const m = adres.match(/^(.+?)\s+(\d+)([a-zA-Z]?),?\s*(\d{4})\s*([a-zA-Z]{2})\s+([^,]+)/i);
  if (!m) return null;
  const [, straat, nr, toev, pc4, pc2, stad] = m;
  const slug = s => String(s).toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '').replace(/-+/g, '-').replace(/^-|-$/g, '');
  const postcode = (pc4 + pc2).toLowerCase();
  const huisnr   = nr + (toev ? '-' + toev.toLowerCase() : '');
  return `https://huispedia.nl/${slug(stad)}/${postcode}/${slug(straat)}/${huisnr}`;
}

// Bouwt Google Maps zoek-URL op basis van het adres.
// Voorbeeld: https://www.google.com/maps/search/?api=1&query=Rozentuin+35%2C+7813+BC+Emmen
function buildGoogleMapsUrl(afspraak) {
  const adres = (afspraak.contact_adres || afspraak.location || '').trim()
    .replace(/,?\s*Nederland\s*$/i, '').trim();
  if (!adres) return null;
  return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(adres);
}

// ─── MAIL RAPPORT HELPER ───
function mailRapport(a,p){
  if(!p?.situatieType||!p.situatieData)return;
  if(!a.contact_email){notify('Geen e-mailadres bij deze afspraak','#c62828');return}
  const naam=a.contact_naam||a.title||'klant';
  const adres=a.contact_adres||a.location||'';
  if(p.situatieType==='batterij')downloadBatterij(p.situatieData.form,p.situatieData.result,naam,adres);
  else downloadWP(p.situatieData.form,p.situatieData.result,naam,adres);
  const onderwerp=encodeURIComponent((p.naam||'Advies')+' rapport - Solar Installatie Groep');
  const tekst=encodeURIComponent('Beste '+naam+',\n\nBijgaand ontvangt u het adviesrapport van Solar Installatie Groep.\n\nMet vriendelijke groet,\nSolar Installatie Groep');
  window.location.href='mailto:'+String(a.contact_email).trim()+'?subject='+onderwerp+'&body='+tekst;
  notify('Rapport gedownload en e-mail geopend');
}
