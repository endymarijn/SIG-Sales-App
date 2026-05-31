// ============================================================
// components/afspraken.js
// ─ Google Agenda sync via GIS OAuth
// ─ Automatisch parsen van beschrijving (contact/technisch/planning)
// ─ Auto-update verleden afspraken naar 'niks' om 00:00
// ─ Status: gepland / niks / offerte / getekend / betaald (met datum)
// ─ Quick links: Huispedia + Google Maps per lead
// Tags in agendatitel: TB / WP / ZP (combinaties mogelijk)
// ============================================================

// ── Productherkenning ─────────────────────────────────────────
function parseProductsFromCalTitle(title) {
  if (!title) return [];
  const t = title.toUpperCase();
  const ps = [];
  if (/(?:^|[^A-Z])TB(?:[^A-Z]|$)/.test(t)) ps.push('Thuisbatterij');
  if (/(?:^|[^A-Z])WP(?:[^A-Z]|$)/.test(t)) ps.push('Warmtepomp');
  if (/(?:^|[^A-Z])ZP(?:[^A-Z]|$)/.test(t)) ps.push('Zonnepanelen');
  return ps.map((naam, i) => ({
    naam, omzet:'', korting:'', verhoogd:'', isHybridWP:false, id:Date.now()+''+i
  }));
}

// ── Beschrijving parser ───────────────────────────────────────
// Parst de gestructureerde tekst uit Google Agenda beschrijvingen
// naar losse velden (contact, technisch, planning).
function parseCalDescription(desc) {
  if (!desc) return {};
  const t = desc.replace(/\r\n/g,'\n').replace(/\r/g,'\n');

  // Flexibele veld-extractor: label gevolgd door : of witruimte
  const fld = (label) => {
    const escaped = label.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
    const re = new RegExp(escaped + '[:\\s]+([^\\n]+)', 'i');
    const m = t.match(re);
    return m ? m[1].trim() : '';
  };

  // ── Contact ──
  const contact_naam  = fld('Naam');
  const contact_email = fld('Email') || fld('E-mail');
  const contact_tel   = fld('Telefoonnummer') || fld('Telefoon');
  const contact_adres = fld('Adres');

  // Postcode + huisnummer + toevoeging uit adres
  let contact_postcode='', contact_huisnummer='', contact_toevoeging='';
  if (contact_adres) {
    const am = contact_adres.match(/(\d+)\s*([a-zA-Z]?),?\s*(\d{4})\s*([A-Z]{2})/i);
    if (am) {
      contact_huisnummer = am[1];
      contact_toevoeging = am[2] || '';
      contact_postcode   = am[3] + ' ' + am[4].toUpperCase();
    }
  }

  // ── Notities: alles na "Notities:" tot technische sectie of Ingepland ──
  let notities = '';
  const notM = t.match(/notities\s*:\s*\n?([\s\S]*?)(?=\ntechnische gegevens|\nIngepland op|\nIngepland voor|\nIngepland door|\nLeadbron|$)/i);
  if (notM) {
    notities = notM[1].replace(/^notities\s*:\s*/i,'').trim();
  }

  // ── Technisch ──
  // Verbruik: "stroomverbruik: 4000" of "stroomverbruik: 4400KWH"
  const tech_verbruik   = fld('stroomverbruik').replace(/[^\d]/g,'');
  const tech_panelen    = fld('aantal panelen');
  const tech_opwekking  = fld('opwekking').replace(/[xX?]/,'').trim();
  const tech_tl         = fld('terugleveren').replace(/[xX?]/,'').trim() || fld('teruglevering').replace(/[xX?]/,'').trim();
  const tech_contract   = fld('Contract');
  const tech_leverancier= fld('Leverancier');
  const tech_meter      = fld('Slimme meter');

  // Omvormer + fase: soms op één regel "Omvormer: micro, fase: 3"
  let tech_omvormer = fld('Omvormer') || fld('omvormer');
  let tech_fase = '';
  if (tech_omvormer.toLowerCase().includes('fase')) {
    const fm = tech_omvormer.match(/,?\s*fase[:\s]+([^\s,]+)/i);
    if (fm) { tech_fase = fm[1]; tech_omvormer = tech_omvormer.replace(/,?\s*fase[:\s]+[^\s,]+/i,'').trim(); }
  }
  if (!tech_fase) tech_fase = fld('fase') || fld('meterkast');

  const tech_plek = fld('plek thb') || fld('plek');

  // ── Planning ──
  const ingepland_op   = fld('Ingepland op');
  const ingepland_voor = fld('Ingepland voor');
  const ingepland_door = fld('Ingepland door');
  const leadbron       = fld('Leadbron');

  return {
    contact_naam, contact_email, contact_tel, contact_adres,
    contact_postcode, contact_huisnummer, contact_toevoeging,
    notities,
    tech_verbruik, tech_panelen, tech_opwekking, tech_tl,
    tech_contract, tech_leverancier, tech_meter, tech_omvormer, tech_fase, tech_plek,
    ingepland_op, ingepland_voor, ingepland_door, leadbron,
  };
}

// ── Google Calendar OAuth ─────────────────────────────────────
let _gcalClient = null;
let _gcalCb = null;
function getGCalClient(cb) {
  _gcalCb = cb;
  const cid = SIG_CONFIG.GOOGLE_CLIENT_ID;
  if (!cid || cid.includes('JOUW_CLIENT_ID')) { notify('Stel SIG_CONFIG.GOOGLE_CLIENT_ID in (js/config.js)', '#c62828'); return null; }
  if (!window.google?.accounts?.oauth2) { notify('Herlaad de pagina en probeer opnieuw.', '#e65100'); return null; }
  if (!_gcalClient) {
    _gcalClient = google.accounts.oauth2.initTokenClient({
      client_id: cid,
      scope: 'https://www.googleapis.com/auth/calendar.readonly',
      callback: (resp) => {
        if (resp.error) { notify('Google: ' + resp.error, '#c62828'); return; }
        if (_gcalCb) _gcalCb(resp.access_token);
      }
    });
  }
  return _gcalClient;
}

async function fetchCalEvents(token) {
  const from = new Date(); from.setMonth(from.getMonth()-1); from.setDate(1);
  const to   = new Date(); to.setMonth(to.getMonth()+3); to.setDate(1);
  const url  = 'https://www.googleapis.com/calendar/v3/calendars/primary/events?'
    + 'timeMin=' + encodeURIComponent(from.toISOString())
    + '&timeMax=' + encodeURIComponent(to.toISOString())
    + '&singleEvents=true&orderBy=startTime&maxResults=300';
  const r = await fetch(url, {headers:{Authorization:'Bearer '+token}});
  if (!r.ok) { const e = await r.json(); throw new Error(e.error?.message||r.status); }
  return (await r.json()).items || [];
}

// ── STATUS HELPERS ────────────────────────────────────────────
const STATUS_LBL = {
  gepland:  'Moet nog lopen',
  niks:     'Niks geworden',
  offerte:  'Offerte uitgebracht',
  getekend: 'Offerte getekend',
  betaald:  'Betaald',
};
const STATUS_BDG = {
  gepland:'bb', niks:'bg2b', offerte:'bo', getekend:'bgr', betaald:'bbt'
};
const STATUS_DOT = {
  gepland:'db', niks:'dg2', offerte:'do', getekend:'dgr', betaald:'dbt'
};

// ── AFSPRAKEN PAGINA ──────────────────────────────────────────
function AfsprakenPage({user}) {
  const sk = 'afspraken_'+user.email;
  const [items,  setItems]      = useState(()=>store.get(sk)||[]);
  const [modal,  setModal]      = useState(false);
  const [editItem, setEditItem] = useState(null);
  const [expanded, setExpanded] = useState(null);
  const [syncing,  setSyncing]  = useState(false);
  const [lastSync, setLastSync] = useState(()=>store.get('lsync_'+user.email)||null);
  const [gConn,    setGConn]    = useState(()=>!!store.get('gcal_tok_'+user.email));
  const [backendOk,setBackendOk]= useState(null);
  const [zoek,     setZoek]     = useState('');
  const [fStatus,  setFStatus]  = useState('all');
  const [fVan,     setFVan]     = useState('');
  const [fTot,     setFTot]     = useState('');

  // Backend status
  useEffect(()=>{ api.status().then(s=>setBackendOk(s.online)); },[]);

  // Laad afspraken (backend of localStorage)
  useEffect(()=>{
    api.getAfspraken(user.email).then(list=>{
      if(list.length>0){setItems(list);store.set(sk,list);}
    });
  },[]);

  function save(list){setItems(list);api.saveAfspraken(user.email,list);}

  // ── Auto-update: afspraken in verleden → 'niks' om 00:00 ──
  useEffect(()=>{
    function checkPast(){
      const today = new Date().toISOString().split('T')[0];
      const list  = store.get(sk)||[];
      let changed = false;
      const updated = list.map(a=>{
        // Alleen 'gepland' afspraken van vóór vandaag updaten
        if(a.date && a.date < today && a.status==='gepland'){
          changed=true; return{...a,status:'niks'};
        }
        return a;
      });
      if(changed){ save(updated); notify('Verlopen afspraken bijgewerkt naar "Niks geworden"','#9e9e9e'); }
    }
    checkPast();
    // Timer naar volgende middernacht
    const now  = new Date();
    const next = new Date(now.getFullYear(),now.getMonth(),now.getDate()+1,0,0,5);
    const tid  = setTimeout(checkPast, next-now);
    return ()=>clearTimeout(tid);
  },[]);

  // ── Google koppelen ──
  function handleKoppelen(){
    const cl = getGCalClient((token)=>{
      store.set('gcal_tok_'+user.email,token); setGConn(true); runSync(token);
    });
    if(cl) cl.requestAccessToken({hint:user.email});
  }
  function handleOntkoppelen(){
    const tok=store.get('gcal_tok_'+user.email);
    if(tok&&window.google?.accounts?.oauth2) google.accounts.oauth2.revoke(tok);
    store.set('gcal_tok_'+user.email,null); _gcalClient=null; setGConn(false);
    notify('Google Agenda ontkoppeld');
  }

  async function runSync(token){
    setSyncing(true);
    try{
      const events   = await fetchCalEvents(token);
      const existing = store.get(sk)||[];
      const existIds = new Set(existing.map(a=>a.gcal_id).filter(Boolean));
      const nieuw    = [];
      for(const ev of events){
        if(existIds.has(ev.id)) continue;
        const datum  = ev.start?.date||ev.start?.dateTime?.split('T')[0]||'';
        const tijd   = ev.start?.dateTime?ev.start.dateTime.split('T')[1]?.substring(0,5):'';
        const titel  = ev.summary||'';
        const prods  = parseProductsFromCalTitle(titel);
        if(prods.length===0) continue; // Sla afspraken zonder SIG-tag over
        // ── Beschrijving parsen ──
        const parsed = parseCalDescription(ev.description||'');
        nieuw.push({
          id:Date.now()+'_'+ev.id, gcal_id:ev.id, source:'google',
          title:titel, date:datum, time:tijd,
          location:ev.location||parsed.contact_adres||'',
          status:'gepland', producten:prods,
          // Contact (uit beschrijving)
          contact_naam:       parsed.contact_naam,
          contact_email:      parsed.contact_email,
          contact_tel:        parsed.contact_tel,
          contact_adres:      parsed.contact_adres,
          contact_postcode:   parsed.contact_postcode,
          contact_huisnummer: parsed.contact_huisnummer,
          contact_toevoeging: parsed.contact_toevoeging,
          // Notities
          notities: parsed.notities,
          // Technisch
          tech_verbruik:    parsed.tech_verbruik,
          tech_panelen:     parsed.tech_panelen,
          tech_opwekking:   parsed.tech_opwekking,
          tech_tl:          parsed.tech_tl,
          tech_fase:        parsed.tech_fase,
          tech_meter:       parsed.tech_meter,
          tech_omvormer:    parsed.tech_omvormer,
          tech_leverancier: parsed.tech_leverancier,
          tech_contract:    parsed.tech_contract,
          tech_plek:        parsed.tech_plek,
          // Planning
          ingepland_op:    parsed.ingepland_op,
          ingepland_voor:  parsed.ingepland_voor,
          ingepland_door:  parsed.ingepland_door,
          leadbron:        parsed.leadbron,
          woningInfo:null, betaald_datum:'',
        });
      }
      const updated=[...existing,...nieuw];
      save(updated);
      const ts=new Date().toLocaleTimeString('nl-NL',{hour:'2-digit',minute:'2-digit'});
      setLastSync(ts); store.set('lsync_'+user.email,ts);
      notify(nieuw.length>0?nieuw.length+' nieuwe afspraak(en) gesynchroniseerd':'Agenda up-to-date \u2713');
    }catch(e){
      notify('Sync mislukt: '+(e.message||'fout'),'#c62828');
      if(String(e.message).includes('401')){store.set('gcal_tok_'+user.email,null);setGConn(false);}
    }finally{setSyncing(false);}
  }

  function doSync(){
    const tok=store.get('gcal_tok_'+user.email);
    if(tok) runSync(tok); else handleKoppelen();
  }

  function addItem(data){
    const updated=editItem
      ?items.map(a=>a.id===editItem.id?{...a,...data}:a)
      :[...items,{...data,id:Date.now()+'',source:'manual',betaald_datum:''}];
    save(updated); setModal(false); setEditItem(null);
    notify(editItem?'Bijgewerkt':'Afspraak toegevoegd');
  }

  const filtered=useMemo(()=>{
    let r=items;
    if(zoek.trim()){const q=zoek.toLowerCase();r=r.filter(a=>(a.title||'').toLowerCase().includes(q)||(a.contact_naam||'').toLowerCase().includes(q)||(a.location||'').toLowerCase().includes(q));}
    if(fStatus!=='all') r=r.filter(a=>a.status===fStatus);
    if(fVan) r=r.filter(a=>a.date&&a.date>=fVan);
    if(fTot) r=r.filter(a=>a.date&&a.date<=fTot);
    return r.sort((a,b)=>(b.date||'').localeCompare(a.date||''));
  },[items,zoek,fStatus,fVan,fTot]);

  const groups={};
  filtered.forEach(a=>{const d=a.date||'?';if(!groups[d])groups[d]=[];groups[d].push(a);});

  // Quick links helper
  function QuickLinks({a}){
    const hpUrl = buildHuispediaUrl(a);
    const gmUrl = buildGoogleMapsUrl(a);
    if(!hpUrl&&!gmUrl) return null;
    return R.createElement('div',{style:{display:'flex',gap:6,marginTop:7,flexWrap:'wrap'}},
      hpUrl&&R.createElement('a',{href:hpUrl,target:'_blank',rel:'noopener',className:'bi bsm',style:{textDecoration:'none',fontSize:11}},'🏠 Huispedia'),
      gmUrl&&R.createElement('a',{href:gmUrl,target:'_blank',rel:'noopener',className:'bi bsm',style:{textDecoration:'none',fontSize:11}},'📍 Google Maps')
    );
  }

  return R.createElement('div',{className:'pg'},
    // Header
    R.createElement('div',{className:'ph'},
      R.createElement('h1',null,'\uD83D\uDCC5 Afspraken'),
      R.createElement('div',{style:{display:'flex',gap:8,alignItems:'center'}},
        backendOk!==null&&R.createElement('span',{style:{fontSize:11,padding:'3px 10px',borderRadius:20,background:backendOk?'#e8f5e9':'#fff8e1',color:backendOk?'#2e7d32':'#e65100',border:'1px solid '+(backendOk?'#a5d6a7':'#ffe082')}},
          backendOk?'\uD83D\uDFE2 MongoDB online':'\uD83D\uDFE1 Lokaal (start backend)'),
        R.createElement('button',{className:'bp',onClick:()=>{setEditItem(null);setModal(true);}},'+  Afspraak toevoegen')
      )
    ),

    // Google Agenda bar
    R.createElement('div',{className:'sy'},
      R.createElement('div',null,
        R.createElement('div',{style:{fontWeight:600,fontSize:13}},'\uD83D\uDCC5 Google Agenda'),
        R.createElement('div',{style:{fontSize:11,color:'#888'}},
          gConn?(syncing?'\u23F3 Synchroniseren...':'\u2705 Gekoppeld'+(lastSync?' \u2014 sync: '+lastSync:''))
               :'E\u00e9n klik koppelen \u2014 geen technische kennis nodig'),
        R.createElement('div',{style:{fontSize:10,color:'#aaa',marginTop:2}},
          'Agendatitel tags: TB = \uD83D\uDD0B Thuisbatterij \u00b7 WP = \uD83C\uDF21\uFE0F Warmtepomp \u00b7 ZP = \u2600\uFE0F Zonnepanelen')
      ),
      R.createElement('div',{style:{display:'flex',gap:7}},
        gConn&&R.createElement('button',{className:'bi bsm',onClick:doSync,disabled:syncing},syncing?'\u23F3 Bezig...':'\uD83D\uDD04 Sync nu'),
        gConn
          ?R.createElement('button',{className:'bs bsm',onClick:handleOntkoppelen},'Ontkoppelen')
          :R.createElement('button',{onClick:handleKoppelen,style:{background:'#fff',border:'1px solid #dadce0',borderRadius:7,padding:'7px 14px',fontSize:12,fontWeight:600,cursor:'pointer',display:'flex',alignItems:'center',gap:8}},
            R.createElement('svg',{width:16,height:16,viewBox:'0 0 18 18'},
              R.createElement('path',{fill:'#4285F4',d:'M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844a4.14 4.14 0 01-1.796 2.716v2.259h2.908c1.702-1.567 2.684-3.875 2.684-6.615z'}),
              R.createElement('path',{fill:'#34A853',d:'M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 009 18z'}),
              R.createElement('path',{fill:'#FBBC05',d:'M3.964 10.71A5.41 5.41 0 013.682 9c0-.593.102-1.17.282-1.71V4.958H.957A8.996 8.996 0 000 9c0 1.452.348 2.827.957 4.042l3.007-2.332z'}),
              R.createElement('path',{fill:'#EA4335',d:'M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 00.957 4.958L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58z'})
            ),'Koppel met Google')
      )
    ),

    // Filterbar
    R.createElement('div',{className:'search-filter-bar'},
      R.createElement('div',{style:{display:'flex',gap:8,flexWrap:'wrap',alignItems:'center'}},
        R.createElement('div',{style:{display:'flex',alignItems:'center',gap:6,flex:'1 1 180px',minWidth:140,background:'#f5f3f0',borderRadius:7,padding:'5px 10px'}},
          R.createElement('span',{style:{color:'#aaa',fontSize:13}},'\uD83D\uDD0D'),
          R.createElement('input',{type:'text',value:zoek,onChange:e=>setZoek(e.target.value),placeholder:'Zoek naam, titel of locatie...',style:{border:'none',background:'transparent',outline:'none',fontSize:12,width:'100%'}})
        ),
        R.createElement('select',{value:fStatus,onChange:e=>setFStatus(e.target.value),style:{fontSize:12,padding:'5px 8px',border:'1px solid var(--br)',borderRadius:7}},
          R.createElement('option',{value:'all'},'Alle statussen'),
          Object.entries(STATUS_LBL).map(([v,l])=>R.createElement('option',{key:v,value:v},l))
        ),
        R.createElement('div',{style:{display:'flex',alignItems:'center',gap:5,fontSize:12,color:'#888'}},
          'Van',R.createElement('input',{type:'date',value:fVan,onChange:e=>setFVan(e.target.value),style:{fontSize:12,padding:'5px 8px',width:130,border:'1px solid var(--br)',borderRadius:7}}),
          't/m',R.createElement('input',{type:'date',value:fTot,onChange:e=>setFTot(e.target.value),style:{fontSize:12,padding:'5px 8px',width:130,border:'1px solid var(--br)',borderRadius:7}})
        ),
        (zoek||fStatus!=='all'||fVan||fTot)&&R.createElement('button',{className:'bi bsm',style:{fontSize:11},onClick:()=>{setZoek('');setFStatus('all');setFVan('');setFTot('');}},'\u2715 Wis')
      ),
      (zoek||fStatus!=='all'||fVan||fTot)&&R.createElement('div',{style:{fontSize:11,color:'#888',marginTop:7}},filtered.length+' van '+items.length+' afspraken')
    ),

    filtered.length===0&&R.createElement('div',{className:'es'},
      R.createElement('div',{style:{fontSize:36,marginBottom:8,opacity:.3}},'\uD83D\uDCC5'),'Geen afspraken gevonden'),

    // Afsprakelijst
    Object.entries(groups).map(([date,its])=>
      R.createElement('div',{key:date},
        R.createElement('div',{className:'dgh'},fmtDate(date)),
        its.map(a=>{
          const prods    = a.producten||[];
          const totComm  = prods.reduce((s,p)=>s+calcComm(p.omzet,p.korting,p.verhoogd,p.isHybridWP).tot,0);
          const totOmzet = prods.reduce((s,p)=>s+(+p.omzet||0),0);
          const wi       = a.woningInfo||{};

          return R.createElement('div',{key:a.id,className:'ac'+(expanded===a.id?' exp':'')},
            // Rij header
            R.createElement('div',{onClick:()=>setExpanded(expanded===a.id?null:a.id),style:{display:'flex',alignItems:'center',justifyContent:'space-between'}},
              R.createElement('div',{style:{display:'flex',alignItems:'center',gap:8}},
                R.createElement('span',{className:'sdot '+(STATUS_DOT[a.status||'gepland']||'db')}),
                R.createElement('div',null,
                  R.createElement('div',{style:{fontWeight:600,fontSize:13}},a.title||'Afspraak'),
                  R.createElement('div',{style:{fontSize:11,color:'#888'}},[a.time,a.location].filter(Boolean).join(' \u00b7 ')),
                  prods.length>0&&R.createElement('div',{style:{display:'flex',flexWrap:'wrap',marginTop:3}},
                    prods.map((p,i)=>R.createElement('span',{key:i,className:'ptag '+(PROD_TAGS[p.naam]||'')},PROD_ICONS[p.naam],' ',p.naam))
                  )
                )
              ),
              R.createElement('div',{style:{display:'flex',alignItems:'center',gap:7}},
                a.source==='google'&&R.createElement('span',{style:{fontSize:10,color:'#aaa'}},'\uD83D\uDCC5'),
                totOmzet>0&&R.createElement('span',{style:{fontSize:12,fontWeight:700,color:'var(--or)'}},f2(totOmzet)),
                totComm>0&&R.createElement('span',{style:{fontSize:11,color:'#2e7d32',fontWeight:600}},f2(totComm)+' comm.'),
                R.createElement('div',{className:'badge '+(STATUS_BDG[a.status||'gepland']||'bb'),style:{fontSize:10}},STATUS_LBL[a.status||'gepland']),
                R.createElement('span',{style:{fontSize:15,color:'#bbb'}},expanded===a.id?'\u25b2':'\u25bc')
              )
            ),

            // Detail sectie
            expanded===a.id&&R.createElement('div',{style:{marginTop:11,paddingTop:11,borderTop:'1px solid #f0ede8'}},

              // Status + quick links naast elkaar
              R.createElement('div',{style:{display:'flex',gap:10,alignItems:'flex-start',flexWrap:'wrap',marginBottom:10}},
                R.createElement('div',null,
                  R.createElement('label',null,'Status'),
                  R.createElement('div',{className:'badge '+(STATUS_BDG[a.status||'gepland']||'bb')},STATUS_LBL[a.status||'gepland']),
                  a.status==='betaald'&&a.betaald_datum&&R.createElement('div',{style:{fontSize:11,color:'#7c3aed',marginTop:3}},'\uD83D\uDCC5 Betaald op: '+new Date(a.betaald_datum).toLocaleDateString('nl-NL'))
                ),
                R.createElement(QuickLinks,{a})
              ),

              // Producten
              prods.length>0&&R.createElement('div',{style:{marginBottom:10}},
                R.createElement('label',{style:{marginBottom:6}},'Producten'),
                prods.map((p,i)=>{
                  const c=calcComm(p.omzet,p.korting,p.verhoogd,p.isHybridWP);
                  return R.createElement('div',{key:i,className:'pitem',style:{marginTop:6}},
                    R.createElement('div',{className:'pitem-hdr'},
                      R.createElement('span',{className:'ptag '+(PROD_TAGS[p.naam]||'')},PROD_ICONS[p.naam],' ',p.naam),
                      R.createElement('span',{style:{fontSize:12,fontWeight:700,color:'var(--or)'}},f2(c.tot)+' comm.')
                    ),
                    +p.omzet>0&&R.createElement('div',{className:'cb'},
                      R.createElement('div',{className:'cr'},R.createElement('span',null,'Standaard ('+c.lbl+')'),R.createElement('span',null,f2(c.std))),
                      R.createElement('div',{className:'cr'},R.createElement('span',null,'Verhoging'),R.createElement('span',null,f2(c.vhg))),
                      R.createElement('div',{className:'cr ct'},R.createElement('span',null,'Totaal commissie'),R.createElement('span',null,f2(c.tot)))
                    ),
                    p.situatieType&&R.createElement('div',{style:{display:'flex',gap:6,flexWrap:'wrap',marginTop:6}},
                      R.createElement('button',{className:'bi bsm',onClick:()=>{if(p.situatieType==='batterij')downloadBatterij(p.situatieData.form,p.situatieData.result,a.contact_naam||a.title,a.contact_adres||a.location);else downloadWP(p.situatieData.form,p.situatieData.result,a.contact_naam||a.title,a.contact_adres||a.location);}},'⬇ Rapport'),
                      R.createElement('button',{className:'bs bsm',onClick:()=>mailRapport(a,p)},'✉ Mailen')
                    )
                  );
                })
              ),

              // Contact
              (a.contact_naam||a.contact_email||a.contact_tel||a.contact_adres)&&R.createElement('div',{className:'crd',style:{marginBottom:8}},
                R.createElement('div',{style:{fontSize:10,fontWeight:700,color:'#aaa',marginBottom:5}},'CONTACT'),
                a.contact_naam&&R.createElement('div',{className:'crow'},R.createElement('span',{className:'clb'},'Naam'),R.createElement('span',{className:'cv'},a.contact_naam)),
                a.contact_email&&R.createElement('div',{className:'crow'},R.createElement('span',{className:'clb'},'E-mail'),R.createElement('span',{className:'cv'},a.contact_email)),
                a.contact_tel&&R.createElement('div',{className:'crow'},R.createElement('span',{className:'clb'},'Telefoon'),R.createElement('span',{className:'cv'},a.contact_tel)),
                a.contact_adres&&R.createElement('div',{className:'crow'},R.createElement('span',{className:'clb'},'Adres'),R.createElement('span',{className:'cv'},a.contact_adres))
              ),

              // Woninginformatie
              a.woningInfo&&R.createElement('div',{className:'crd',style:{marginBottom:8}},
                R.createElement('div',{style:{fontSize:10,fontWeight:700,color:'#aaa',marginBottom:5}},'WONING'),
                wi.realistischeWoningwaarde&&R.createElement('div',{className:'crow'},R.createElement('span',{className:'clb'},'Waarde'),R.createElement('span',{className:'cv'},wi.realistischeWoningwaarde)),
                wi.bouwjaar&&R.createElement('div',{className:'crow'},R.createElement('span',{className:'clb'},'Bouwjaar'),R.createElement('span',{className:'cv'},wi.bouwjaar)),
                wi.energielabel&&R.createElement('div',{className:'crow'},R.createElement('span',{className:'clb'},'Energielabel'),R.createElement('span',{className:'cv'},wi.energielabel)),
                wi.url&&R.createElement('button',{className:'bi bsm',style:{marginTop:7},onClick:()=>window.open(wi.url,'_blank')},'Open Huispedia')
              ),

              // Technisch
              (a.tech_verbruik||a.tech_panelen||a.tech_omvormer||a.tech_fase)&&R.createElement('div',{className:'crd',style:{marginBottom:8}},
                R.createElement('div',{style:{fontSize:10,fontWeight:700,color:'#aaa',marginBottom:5}},'TECHNISCH'),
                a.tech_verbruik&&R.createElement('div',{className:'crow'},R.createElement('span',{className:'clb'},'Verbruik'),R.createElement('span',{className:'cv'},a.tech_verbruik+' kWh')),
                a.tech_panelen&&R.createElement('div',{className:'crow'},R.createElement('span',{className:'clb'},'Panelen'),R.createElement('span',{className:'cv'},a.tech_panelen)),
                a.tech_opwekking&&R.createElement('div',{className:'crow'},R.createElement('span',{className:'clb'},'Opwekking'),R.createElement('span',{className:'cv'},a.tech_opwekking)),
                a.tech_tl&&R.createElement('div',{className:'crow'},R.createElement('span',{className:'clb'},'Teruglevering'),R.createElement('span',{className:'cv'},a.tech_tl)),
                a.tech_fase&&R.createElement('div',{className:'crow'},R.createElement('span',{className:'clb'},'Fase'),R.createElement('span',{className:'cv'},a.tech_fase)),
                a.tech_meter&&R.createElement('div',{className:'crow'},R.createElement('span',{className:'clb'},'Slimme meter'),R.createElement('span',{className:'cv'},a.tech_meter)),
                a.tech_omvormer&&R.createElement('div',{className:'crow'},R.createElement('span',{className:'clb'},'Omvormer'),R.createElement('span',{className:'cv'},a.tech_omvormer)),
                a.tech_leverancier&&R.createElement('div',{className:'crow'},R.createElement('span',{className:'clb'},'Leverancier'),R.createElement('span',{className:'cv'},a.tech_leverancier)),
                a.tech_contract&&R.createElement('div',{className:'crow'},R.createElement('span',{className:'clb'},'Contract'),R.createElement('span',{className:'cv'},a.tech_contract)),
                a.tech_plek&&R.createElement('div',{className:'crow'},R.createElement('span',{className:'clb'},'Plek batterij'),R.createElement('span',{className:'cv'},a.tech_plek))
              ),

              // Planning
              (a.ingepland_voor||a.ingepland_door||a.leadbron)&&R.createElement('div',{className:'crd',style:{marginBottom:8}},
                R.createElement('div',{style:{fontSize:10,fontWeight:700,color:'#aaa',marginBottom:5}},'PLANNING'),
                a.ingepland_op&&R.createElement('div',{className:'crow'},R.createElement('span',{className:'clb'},'Ingepland op'),R.createElement('span',{className:'cv'},a.ingepland_op)),
                a.ingepland_voor&&R.createElement('div',{className:'crow'},R.createElement('span',{className:'clb'},'Ingepland voor'),R.createElement('span',{className:'cv'},a.ingepland_voor)),
                a.ingepland_door&&R.createElement('div',{className:'crow'},R.createElement('span',{className:'clb'},'Ingepland door'),R.createElement('span',{className:'cv'},a.ingepland_door)),
                a.leadbron&&R.createElement('div',{className:'crow'},R.createElement('span',{className:'clb'},'Leadbron'),R.createElement('span',{className:'cv'},a.leadbron))
              ),

              // Notities
              a.notities&&R.createElement('div',{style:{marginTop:6,marginBottom:8}},
                R.createElement('label',null,'Notities'),
                R.createElement('div',{style:{fontSize:12,background:'#fafaf7',padding:'7px 10px',borderRadius:7,lineHeight:1.6,color:'#444',whiteSpace:'pre-wrap'}},a.notities)
              ),

              // Acties
              R.createElement('div',{style:{display:'flex',gap:7,marginTop:10,flexWrap:'wrap'}},
                R.createElement('button',{className:'bs bsm',onClick:()=>{setEditItem(a);setModal(true);}},'✏️ Bewerken'),
                R.createElement('button',{style:{padding:'5px 11px',fontSize:12,background:'#ffebee',color:'#c62828',borderRadius:7,border:'1px solid #ffcdd2',cursor:'pointer'},
                  onClick:()=>{if(confirm('Afspraak verwijderen?')){save(items.filter(x=>x.id!==a.id));notify('Verwijderd');}}},'🗑️ Verwijderen')
              )
            )
          );
        })
      )
    ),
    modal&&R.createElement(AfspraakModal,{item:editItem,onSave:addItem,onClose:()=>{setModal(false);setEditItem(null);}})
  );
}

// ── AFSPRAAK MODAL ────────────────────────────────────────────
function AfspraakModal({item,onSave,onClose}){
  const[tab,setTab]=useState('basis');
  const def={
    title:'',date:td(),time:'',location:'',status:'gepland',notities:'',
    betaald_datum:'',producten:[],
    contact_naam:'',contact_email:'',contact_tel:'',contact_adres:'',
    contact_postcode:'',contact_huisnummer:'',contact_toevoeging:'',woningInfo:null,
    tech_verbruik:'',tech_panelen:'',tech_opwekking:'',tech_tl:'',tech_fase:'',
    tech_meter:'',tech_omvormer:'',tech_leverancier:'',tech_contract:'',tech_plek:'',
    ingepland_op:'',ingepland_voor:'',ingepland_door:'',leadbron:''
  };
  const[form,setForm]=useState(item?{...def,...item}:def);
  const[infoLoading,setInfoLoading]=useState(false);
  const upd=(k,v)=>setForm(f=>({...f,[k]:v}));
  const F=(l,k,t='text',p='')=>R.createElement('div',{className:'fg'},
    R.createElement('label',null,l),
    R.createElement('input',{type:t,value:form[k]||'',onChange:e=>upd(k,e.target.value),placeholder:p})
  );
  function addProd(naam){upd('producten',[...form.producten,{naam,omzet:'',korting:'',verhoogd:'',isHybridWP:false,id:Date.now()+''}]);}
  function updProd(i,p){upd('producten',form.producten.map((x,j)=>j===i?p:x));}
  function remProd(i){upd('producten',form.producten.filter((_,j)=>j!==i));}
  const totOmzet=form.producten.reduce((s,p)=>s+(+p.omzet||0),0);
  const totComm =form.producten.reduce((s,p)=>{const c=calcComm(p.omzet,p.korting,p.verhoogd,p.isHybridWP);return s+c.tot;},0);
  function doSave(){
    onSave({...form,omzet:totOmzet,
      commissieStandaard:form.producten.reduce((s,p)=>s+calcComm(p.omzet,p.korting,p.verhoogd,p.isHybridWP).std,0),
      commissieVerhoging:form.producten.reduce((s,p)=>s+calcComm(p.omzet,p.korting,p.verhoogd,p.isHybridWP).vhg,0),
      commissieTotaal:totComm,product:form.producten.map(p=>p.naam).join(', ')
    });
  }
  async function doWoningInfo(){
    setInfoLoading(true);
    try{
      const info=await haalHuispediaInfo(form);
      setForm(f=>({...f,contact_postcode:info.postcode||f.contact_postcode,contact_huisnummer:info.huisnummer||f.contact_huisnummer,contact_toevoeging:info.toevoeging||f.contact_toevoeging,contact_adres:info.adres||f.contact_adres,location:f.location||info.adres,woningInfo:info}));
      notify(info.status==='gevonden'?'Woninginformatie opgehaald':'Huispedia-link opgeslagen',info.status==='gevonden'?'#2e7d32':'#e65100');
    }catch(e){notify(e.message||'Mislukt','#c62828');}
    finally{setInfoLoading(false);}
  }

  const statusOpties=[['gepland','\uD83D\uDD35 Moet nog lopen'],['niks','\u26AA Niks geworden'],['offerte','\uD83D\uDFE0 Offerte uitgebracht'],['getekend','\uD83D\uDFE2 Offerte getekend'],['betaald','\uD83D\uDFE3 Betaald']];

  return R.createElement('div',{className:'mo',onClick:e=>e.target.classList.contains('mo')&&onClose()},
    R.createElement('div',{className:'md'},
      R.createElement('div',{style:{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:14}},
        R.createElement('h2',null,item?'Afspraak bewerken':'Afspraak toevoegen'),
        R.createElement('button',{style:{background:'none',border:'none',fontSize:18,cursor:'pointer',color:'#aaa'},onClick:onClose},'\u2715')
      ),
      R.createElement('div',{className:'tb'},
        ['basis','producten','contact','technisch','planning'].map(t=>
          R.createElement('div',{key:t,className:'t '+(tab===t?'act':''),onClick:()=>setTab(t)},
            {basis:'Afspraak',producten:'Producten'+(form.producten.length>0?' ('+form.producten.length+')':''),contact:'Contact',technisch:'Technisch',planning:'Planning'}[t]
          )
        )
      ),

      // Tab: Basis
      tab==='basis'&&R.createElement('div',null,
        R.createElement('div',{className:'g2'},F('Naam / Titel','title','text','Klantnaam'),F('Datum','date','date')),
        R.createElement('div',{className:'g2'},F('Tijd','time','time'),F('Locatie','location','text','Adres')),
        R.createElement('div',{className:'fg'},
          R.createElement('label',null,'Status'),
          R.createElement('div',{className:'rg'},
            statusOpties.map(([v,l])=>R.createElement('label',{key:v,className:'ri'},R.createElement('input',{type:'radio',name:'st2',checked:form.status===v,onChange:()=>upd('status',v)}),l))
          )
        ),
        // Betaald datum tonen als status = betaald
        form.status==='betaald'&&R.createElement('div',{className:'fg'},
          R.createElement('label',null,'\uD83D\uDCC5 Betaald op (datum)'),
          R.createElement('input',{type:'date',value:form.betaald_datum||'',onChange:e=>upd('betaald_datum',e.target.value)})
        ),
        R.createElement('div',{className:'fg'},
          R.createElement('label',null,'Notities'),
          R.createElement('textarea',{value:form.notities||'',onChange:e=>upd('notities',e.target.value),rows:4,style:{fontSize:13,padding:'7px 10px',border:'1px solid var(--br)',borderRadius:7,width:'100%',fontFamily:'inherit',resize:'vertical'}})
        )
      ),

      // Tab: Producten
      tab==='producten'&&R.createElement('div',null,
        form.producten.length===0&&R.createElement('div',{style:{textAlign:'center',padding:'16px',color:'#aaa',fontSize:12}},'Voeg een product toe via de knoppen hieronder.'),
        form.producten.map((p,i)=>{
          const c=calcComm(p.omzet,p.korting,p.verhoogd,p.isHybridWP);
          return R.createElement('div',{key:p.id||i,className:'pitem',style:{marginBottom:8}},
            R.createElement('div',{className:'pitem-hdr'},
              R.createElement('span',{className:'ptag '+(PROD_TAGS[p.naam]||'')},PROD_ICONS[p.naam],' ',p.naam),
              R.createElement('button',{style:{background:'#ffebee',color:'#c62828',border:'none',borderRadius:6,padding:'3px 8px',fontSize:11,cursor:'pointer'},onClick:()=>remProd(i)},'\u2715')
            ),
            R.createElement('div',{className:'g3'},
              R.createElement('div',{className:'fg'},R.createElement('label',null,'Omzet (\u20ac)'),R.createElement('input',{type:'number',value:p.omzet||'',onChange:e=>updProd(i,{...p,omzet:e.target.value}),placeholder:'0'})),
              R.createElement('div',{className:'fg'},R.createElement('label',null,'Korting (\u20ac)'),R.createElement('input',{type:'number',value:p.korting||'',onChange:e=>updProd(i,{...p,korting:e.target.value}),placeholder:'0'})),
              R.createElement('div',{className:'fg'},R.createElement('label',null,'Verhoging (\u20ac)'),R.createElement('input',{type:'number',value:p.verhoogd||'',onChange:e=>updProd(i,{...p,verhoogd:e.target.value}),placeholder:'0'}))
            ),
            p.naam==='Warmtepomp'&&R.createElement('label',{className:'ci',style:{marginBottom:8}},R.createElement('input',{type:'checkbox',checked:!!p.isHybridWP,onChange:e=>updProd(i,{...p,isHybridWP:e.target.checked})}),'Hybride WP prijsvechter'),
            +p.omzet>0&&R.createElement('div',{className:'cb'},
              R.createElement('div',{className:'cr'},R.createElement('span',null,'Standaard ('+c.lbl+')'),R.createElement('span',null,f2(c.std))),
              R.createElement('div',{className:'cr'},R.createElement('span',null,'Verhoging'),R.createElement('span',null,f2(c.vhg))),
              R.createElement('div',{className:'cr ct'},R.createElement('span',null,'Totaal'),R.createElement('span',null,f2(c.tot)))
            )
          );
        }),
        totOmzet>0&&R.createElement('div',{className:'cb',style:{marginBottom:10}},R.createElement('div',{className:'cr ct'},R.createElement('span',null,'Totaal'),R.createElement('span',null,f2(totOmzet)+' omzet \u00b7 '+f2(totComm)+' commissie'))),
        R.createElement('div',null,
          R.createElement('label',null,'Product toevoegen'),
          R.createElement('div',{style:{display:'flex',gap:7,marginTop:5}},
            ['Zonnepanelen','Thuisbatterij','Warmtepomp'].map(p=>R.createElement('button',{key:p,className:'bi bsm',onClick:()=>addProd(p)},PROD_ICONS[p]+' '+p))
          )
        )
      ),

      // Tab: Contact
      tab==='contact'&&R.createElement('div',null,
        F('Naam klant','contact_naam'),F('E-mail','contact_email','email'),F('Telefoon','contact_tel','tel'),
        R.createElement('div',{className:'g2'},F('Postcode','contact_postcode','text','7813 BC'),F('Huisnummer','contact_huisnummer','text','35')),
        R.createElement('div',{className:'g2'},F('Toevoeging','contact_toevoeging','text','A'),F('Adres','contact_adres','text','Straat nr, PC Stad')),
        R.createElement('div',{className:'crd'},
          R.createElement('div',{style:{display:'flex',justifyContent:'space-between',gap:8,alignItems:'center',flexWrap:'wrap'}},
            R.createElement('div',null,
              R.createElement('div',{style:{fontSize:10,fontWeight:700,color:'#aaa',marginBottom:3}},'WONINGINFORMATIE'),
              R.createElement('div',{style:{fontSize:11,color:'#888'}},'Ophalen via postcode + huisnummer')
            ),
            R.createElement('button',{className:'bi bsm',onClick:doWoningInfo,disabled:infoLoading},infoLoading?'Bezig...':'Haal info op')
          ),
          form.woningInfo&&R.createElement('div',{style:{marginTop:9}},
            form.woningInfo.realistischeWoningwaarde&&R.createElement('div',{className:'crow'},R.createElement('span',{className:'clb'},'Waarde'),R.createElement('span',{className:'cv'},form.woningInfo.realistischeWoningwaarde)),
            form.woningInfo.bouwjaar&&R.createElement('div',{className:'crow'},R.createElement('span',{className:'clb'},'Bouwjaar'),R.createElement('span',{className:'cv'},form.woningInfo.bouwjaar)),
            form.woningInfo.energielabel&&R.createElement('div',{className:'crow'},R.createElement('span',{className:'clb'},'Energielabel'),R.createElement('span',{className:'cv'},form.woningInfo.energielabel)),
            form.woningInfo.url&&R.createElement('button',{className:'bi bsm',style:{marginTop:7},onClick:()=>window.open(form.woningInfo.url,'_blank')},'Open Huispedia')
          )
        )
      ),

      // Tab: Technisch
      tab==='technisch'&&R.createElement('div',null,
        R.createElement('div',{className:'g2'},F('Stroomverbruik (kWh)','tech_verbruik','number'),F('Aantal panelen','tech_panelen')),
        R.createElement('div',{className:'g2'},F('Opwekking (kWh)','tech_opwekking'),F('Teruglevering (kWh)','tech_tl')),
        R.createElement('div',{className:'g2'},F('Fase','tech_fase','text','1- of 3-fase'),F('Slimme meter','tech_meter','text','Ja / Nee')),
        R.createElement('div',{className:'g2'},F('Omvormer type','tech_omvormer'),F('Leverancier','tech_leverancier')),
        R.createElement('div',{className:'g2'},F('Contract type','tech_contract'),F('Plek batterij','tech_plek'))
      ),

      // Tab: Planning
      tab==='planning'&&R.createElement('div',null,
        F('Ingepland op','ingepland_op','date'),
        F('Ingepland voor','ingepland_voor'),
        F('Ingepland door','ingepland_door'),
        F('Leadbron','leadbron')
      ),

      // Save / Cancel
      R.createElement('div',{style:{display:'flex',gap:7,justifyContent:'flex-end',marginTop:14}},
        R.createElement('button',{className:'bs bsm',onClick:onClose},'Annuleren'),
        R.createElement('button',{className:'bp bsm',onClick:doSave},item?'Opslaan':'Toevoegen')
      )
    )
  );
}
