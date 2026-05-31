// ============================================================
// components/warmtepomp.js — WarmtepompPage
// ============================================================

function WarmtepompPage({user}){
  const[form,setForm]=useState({woningtype:'tussenwoning',bouwjaar:'1940',isolatie:[],opp:'',type:'hybride',afgifte:'vloer',koude:false});
  const upd=(k,v)=>setForm(f=>({...f,[k]:v}));
  const togIso=(v)=>setForm(f=>({...f,isolatie:f.isolatie.includes(v)?f.isolatie.filter(x=>x!==v):[...f.isolatie,v]}));
  const result=useMemo(()=>+form.opp>0?calcWP(form):null,[form]);

  return R.createElement('div',{className:'pg'},
    R.createElement('h1',{style:{marginBottom:3}},'🌡️ Warmtepomp Calculator'),
    R.createElement('div',{style:{fontSize:12,color:'#aaa',marginBottom:14}},'Stappenplan advies warmtepomp — Solar Installatie Groep'),

    user&&R.createElement(KoppelBar,{user,type:'warmtepomp',form,result,label:'warmtepomp',
      onPreFill:(d)=>{
        if(d.opp) upd('opp', d.opp);
      }
    }),

    R.createElement('div',{className:'verhaal'},
      R.createElement('h3',null,'💡 Hoe bepalen wij het juiste vermogen?'),
      R.createElement('p',null,'Elke woning is anders. Hoe ouder en slechter geïsoleerd, hoe meer verwarmingsvermogen nodig. Wij volgen het officiële SIG stappenplan — 9 stappen van puntentelling naar kW naar fase-keuze.'),
      R.createElement('div',{className:'stap-blok'},R.createElement('div',{className:'stap-nr'},'1–2'),R.createElement('p',{style:{margin:0,fontSize:13,color:'#444'}},'Woningtype + bouwjaar → basispunten. Isolatie na bouw → −10 punten per maatregel.')),
      R.createElement('div',{className:'stap-blok'},R.createElement('div',{className:'stap-nr'},'3–6'),R.createElement('p',{style:{margin:0,fontSize:13,color:'#444'}},'Punten × oppervlakte ÷ 1000 = kW. Hybride (×0,4) of full electric (×0,8) + 25% veiligheidsmarge voor de koudste dagen.')),
      R.createElement('div',{className:'stap-blok'},R.createElement('div',{className:'stap-nr'},'7–9'),R.createElement('p',{style:{margin:0,fontSize:13,color:'#444'}},'Afgifte-correctie op watertemperatuur. Fase-check: elektrisch piekvermogen bepaalt 1- of 3-fase aansluiting.')),
      R.createElement('p',{style:{fontWeight:600,color:'var(--or)',margin:'8px 0 0'}},'Resultaat: het exacte thermisch vermogen én de juiste elektrische aansluiting voor jouw woning.')
    ),

    R.createElement('div',{className:'disclaimer',style:{marginBottom:14}},
      '⚠️ Indicatieve berekening ter ondersteuning van ons aanbod. Hieraan kunnen geen rechten worden ontleend.'
    ),

    R.createElement('div',{className:'g2',style:{gap:14,alignItems:'start'}},
      // Linker kolom: invoer
      R.createElement('div',null,
        R.createElement('div',{className:'card',style:{marginBottom:12}},
          R.createElement('h3',{style:{marginBottom:12}},'Stap 1 & 2 — Woning & isolatie'),
          R.createElement('div',{className:'fg'},
            R.createElement('label',null,'Type woning'),
            R.createElement('select',{value:form.woningtype,onChange:e=>upd('woningtype',e.target.value)},
              R.createElement('option',{value:'tussenwoning'},'Tussenwoning'),
              R.createElement('option',{value:'hoekwoning'},'Hoekwoning'),
              R.createElement('option',{value:'vrijstaand'},'Vrijstaande woning')
            )
          ),
          R.createElement('div',{className:'fg'},
            R.createElement('label',null,'Bouwjaar'),
            R.createElement('select',{value:form.bouwjaar,onChange:e=>upd('bouwjaar',e.target.value)},
              R.createElement('option',{value:'1940'},'Voor 1970'),
              R.createElement('option',{value:'1980'},'1970–1990'),
              R.createElement('option',{value:'1995'},'1990–2000'),
              R.createElement('option',{value:'2005'},'2000–2010'),
              R.createElement('option',{value:'2020'},'Nieuwbouw')
            )
          ),
          R.createElement('div',{className:'fg'},
            R.createElement('label',null,'Isolatiemaatregelen na bouw (−10 punten per maatregel)'),
            R.createElement('div',{className:'ckg',style:{marginTop:5}},
              [['dak','Dakisolatie'],['vloer','Vloerisolatie'],['spouw','Spouwmuurisolatie'],['glas','Dubbel/triple glas'],['gevel','Gevelisolatie']].map(([v,l])=>
                R.createElement('label',{key:v,className:'ci'},R.createElement('input',{type:'checkbox',checked:form.isolatie.includes(v),onChange:()=>togIso(v)}),l)
              )
            )
          )
        ),
        R.createElement('div',{className:'card',style:{marginBottom:12}},
          R.createElement('h3',{style:{marginBottom:12}},'Stap 3–6 — Oppervlakte & type installatie'),
          R.createElement('div',{className:'fg'},
            R.createElement('label',null,'Oppervlakte woning (m²)'),
            R.createElement('input',{type:'number',value:form.opp,onChange:e=>upd('opp',e.target.value),placeholder:'bijv. 140'})
          ),
          R.createElement('div',{className:'fg'},
            R.createElement('label',null,'Type installatie'),
            R.createElement('div',{className:'rg'},
              R.createElement('label',{className:'ri'},R.createElement('input',{type:'radio',checked:form.type==='hybride',onChange:()=>upd('type','hybride')}),'Hybride (×0,4)'),
              R.createElement('label',{className:'ri'},R.createElement('input',{type:'radio',checked:form.type==='full',onChange:()=>upd('type','full')}),'Full electric (×0,8)')
            )
          )
        ),
        R.createElement('div',{className:'card',style:{marginBottom:12}},
          R.createElement('h3',{style:{marginBottom:12}},'Stap 7 & 8 — Afgiftesysteem & koude correctie'),
          R.createElement('div',{className:'fg'},
            R.createElement('label',null,'Afgiftesysteem'),
            R.createElement('select',{value:form.afgifte,onChange:e=>upd('afgifte',e.target.value)},
              Object.entries(AFG).map(([k,v])=>R.createElement('option',{key:k,value:k},v.label+' (×'+v.factor+')'))
            )
          ),
          R.createElement('label',{className:'ci'},
            R.createElement('input',{type:'checkbox',checked:form.koude,onChange:e=>upd('koude',e.target.checked)}),
            'Koude temperatuurcorrectie (+10%) — ketel verhogen bij −5°C'
          )
        ),
        result&&R.createElement('button',{className:'dl-btn',onClick:()=>downloadWP(form,result,'Klant','')},'⬇ Download klantrapport')
      ),
      // Rechter kolom: resultaten
      R.createElement('div',null,
        result?R.createElement('div',null,
          R.createElement('div',{className:'cr2'},
            R.createElement('div',{style:{fontSize:12,color:'#aaa',marginBottom:3}},'Benodigde thermisch vermogen'),
            R.createElement('div',{className:'val'},result.s8+' kW'),
            R.createElement('div',{style:{fontSize:13,marginTop:5,color:'#666'}},'Elektrisch: '+result.el+' kW'),
            R.createElement('div',{style:{fontSize:13,fontWeight:700,marginTop:3,color:result.fase.includes('verplicht')?'#c62828':'#2e7d32'}},result.fase),
            R.createElement('div',{style:{fontSize:10,color:'#aaa',marginTop:2}},result.fl)
          ),
          R.createElement('div',{className:'card'},
            R.createElement('h3',{style:{marginBottom:10}},'Berekening stap voor stap'),
            [
              ['Stap 1','Basispunten woning',result.base+' punten'],
              ['Stap 2','Na isolatie (−'+form.isolatie.length+'×10)',result.s2+' punten'],
              ['Stap 3','× '+form.opp+' m²',result.s3+' punten'],
              ['Stap 4','÷ 1.000',result.s4+' kW'],
              ['Stap 5','× '+(form.type==='hybride'?'0,4 (hybride)':'0,8 (full electric)'),result.s5+' kW'],
              ['Stap 6','× 1,25 (ontwerp zekerheid)',result.s6+' kW'],
              ['Stap 7','× '+AFG[form.afgifte]?.factor+' (afgifte correctie)',result.s7+' kW'],
              form.koude&&['Stap 8','× 1,1 (koude correctie)',result.s8+' kW'],
              ['Stap 9',result.s8+' ÷ 2,0 → '+result.fase,result.el+' kW elektrisch'],
            ].filter(Boolean).map(([s,l,v])=>
              R.createElement('div',{key:s,style:{display:'flex',justifyContent:'space-between',padding:'5px 0',borderBottom:'1px solid #f0ede8',fontSize:12}},
                R.createElement('div',null,
                  R.createElement('span',{style:{fontWeight:700,color:'var(--or)',marginRight:5}},s),
                  R.createElement('span',{style:{color:'#666'}},l)
                ),
                R.createElement('span',{style:{fontWeight:600}},v)
              )
            )
          )
        ):R.createElement('div',{className:'card',style:{textAlign:'center',padding:36,color:'#aaa'}},
          R.createElement('div',{style:{fontSize:34,marginBottom:10,opacity:.3}},'🌡️'),
          R.createElement('div',{style:{fontSize:13}},'Vul de oppervlakte in om de berekening te starten')
        )
      )
    )
  );
}