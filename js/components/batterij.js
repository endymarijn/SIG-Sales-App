// ============================================================
// components/batterij.js — BatterijPage (thuisbatterij calculator)
// ============================================================

function BatterijPage({user}){
  const[form,setForm]=useState({
    opgewekt:'4500',teruggeleverd:'3150',verbruik:'3500',
    prijs:'9539.50',rente:'4',opslag:'15',
    aankoop:'.30',teruglever:'.14',aankoop2027:'.30',
    finType:'contant',leenBedrag:''
  });
  const upd=(k,v)=>setForm(f=>({...f,[k]:v}));
  const r=useMemo(()=>calcBat(form),[form]);
  const hasFin=form.finType!=='contant';
  const F=(l,k,u,p)=>R.createElement('div',{className:'fg'},
    R.createElement('label',null,l+(u?' ('+u+')':'')),
    R.createElement('input',{type:'number',value:form[k]||'',onChange:e=>upd(k,e.target.value),placeholder:p||'',step:'any'})
  );
  const Row=(l,v,b,col)=>R.createElement('div',{style:{display:'flex',justifyContent:'space-between',padding:'5px 0',borderBottom:'1px solid #f5f3f0',fontSize:12}},
    R.createElement('span',{style:{color:'#666'}},l),
    R.createElement('span',{style:{fontWeight:b?700:500,color:col||(b?'var(--or)':'var(--dk)')}},v)
  );

  return R.createElement('div',{className:'pg'},
    R.createElement('h1',{style:{marginBottom:3}},'🔋 Thuisbatterij Calculator'),
    R.createElement('div',{style:{fontSize:12,color:'#aaa',marginBottom:14}},'Op basis van Tumondo rekenformulier — Solar Installatie Groep'),

    user&&R.createElement(KoppelBar,{user,type:'batterij',form,result:r,label:'thuisbatterij',
      onPreFill:(d)=>{
        if(d.verbruik)    upd('verbruik',    d.verbruik);
        if(d.opgewekt)    upd('opgewekt',    d.opgewekt);
        if(d.teruggeleverd) upd('teruggeleverd', d.teruggeleverd);
      }
    }),

    R.createElement('div',{className:'verhaal'},
      R.createElement('h3',null,'💡 Hoe werkt deze berekening?'),
      R.createElement('p',null,'We berekenen stap voor stap wat een thuisbatterij oplevert. Er zijn twee cruciale periodes die heel anders werken.'),
      R.createElement('div',{className:'stap-blok'},R.createElement('div',{className:'stap-nr'},'1'),R.createElement('p',{style:{margin:0,fontSize:13,color:'#444'}},'Nu (saldering): je betaalt alleen het saldo van aankoop minus teruglevering. Kosten relatief laag.')),
      R.createElement('div',{className:'stap-blok'},R.createElement('div',{className:'stap-nr'},'2'),R.createElement('p',{style:{margin:0,fontSize:13,color:'#444'}},'Na 2027 (geen saldering): je moet je totale verbruik (jaarnota + direct verbruik uit panelen) volledig inkopen. Kosten stijgen fors.')),
      R.createElement('div',{className:'stap-blok'},R.createElement('div',{className:'stap-nr'},'3'),R.createElement('p',{style:{margin:0,fontSize:13,color:'#444'}},'Dynamische markt: de batterij verdient extra door slim te laden op goedkope uren en te ontladen op dure uren.')),
      R.createElement('p',{style:{fontWeight:600,color:'var(--or)',margin:'8px 0 0'}},'Terugverdientijd = netto investering (na BTW-teruggave) ÷ totale jaarlijkse besparing')
    ),

    R.createElement('div',{className:'disclaimer',style:{marginBottom:14}},
      '⚠️ Indicatieve berekening ter ondersteuning van ons aanbod. Hieraan kunnen geen rechten worden ontleend.'
    ),

    R.createElement('div',{className:'g2',style:{gap:14,alignItems:'start'}},
      // Linker kolom: invoer
      R.createElement('div',null,
        R.createElement('div',{className:'card',style:{marginBottom:12}},
          R.createElement('h3',{style:{marginBottom:12}},'Situatie zonder thuisbatterij'),
          F('Opgewekte energie zonnepanelen','opgewekt','kWh/jaar','4500'),
          F('Teruggeleverd aan net (~70%)','teruggeleverd','kWh/jaar','3150'),
          F('Verbruik op jaarnota','verbruik','kWh/jaar','3500'),
          R.createElement('div',{className:'ib'},'Direct verbruik: '+r.dv+' kWh  ·  Totaal verbruik: '+r.tv+' kWh  ·  Aankoop nu: '+r.akNu+' kWh'),
          R.createElement('div',{className:'g2'},
            R.createElement('div',{className:'fg'},R.createElement('label',null,'Aankoopprijs energie (€/kWh)'),R.createElement('input',{type:'number',value:form.aankoop||'',onChange:e=>upd('aankoop',e.target.value),placeholder:'.30',step:'any'})),
            R.createElement('div',{className:'fg'},R.createElement('label',null,'Terugleverprijs (€/kWh)'),R.createElement('input',{type:'number',value:form.teruglever||'',onChange:e=>upd('teruglever',e.target.value),placeholder:'.14',step:'any'}))
          ),
          F('Aankoopprijs energie na 2027','aankoop2027','€/kWh','.30'),
        ),
        R.createElement('div',{className:'card',style:{marginBottom:12}},
          R.createElement('h3',{style:{marginBottom:12}},'Offerte & financiering'),
          F('Offerteprijs thuisbatterij incl. BTW','prijs','€','9539.50'),
          F('Opslagcapaciteit batterij','opslag','kWh','15'),
          R.createElement('div',{className:'sep'}),
          R.createElement('div',{className:'fg'},
            R.createElement('label',null,'Financiering'),
            R.createElement('div',{className:'rg',style:{marginTop:5}},
              [['contant','Contant'],['volledig','Volledig gefinancierd'],['deels','Deels gefinancierd']].map(([v,l])=>
                R.createElement('label',{key:v,className:'ri'},R.createElement('input',{type:'radio',name:'ft',checked:form.finType===v,onChange:()=>upd('finType',v)}),l)
              )
            )
          ),
          form.finType==='deels'&&F('Geleend bedrag','leenBedrag','€','bijv. 5000'),
          form.finType!=='contant'&&F('Rente bruto','rente','%','4'),
          form.finType!=='contant'&&r.maand_fin>0&&R.createElement('div',{className:'gb'},'Maandlast financiering: '+f2(r.maand_fin)+'/maand (jaar 8 gemiddeld)'),
        ),
        R.createElement('button',{className:'dl-btn',onClick:()=>downloadBatterij(form,r,'Klant','')},'⬇ Download klantrapport')
      ),
      // Rechter kolom: resultaten
      R.createElement('div',null,
        // Batterijadvies
        r.adv.models.length>0&&R.createElement('div',{className:'bat-adv'},
          R.createElement('h3',null,'🔋 Aanbevolen capaciteit'),
          R.createElement('div',{style:{fontSize:12,color:'#1d4ed8',marginBottom:8}},'Op basis van uw situatie: minimaal '+r.adv.minKwh+' kWh bruikbaar. Passende modellen uit ons assortiment:'),
          [...new Set(r.adv.models.map(m=>m.kwh))].slice(0,3).map(kwh=>{
            const ms=r.adv.models.filter(m=>m.kwh===kwh);
            return R.createElement('div',{key:kwh,style:{marginBottom:7}},
              R.createElement('div',{style:{fontSize:12,fontWeight:600,color:'#1e40af',marginBottom:2}},kwh+' kWh totaal ('+ms[0].usable+' kWh bruikbaar)'),
              ms.map(m=>R.createElement('span',{key:m.model+m.serie,className:'bat-model'},m.model+' · '+m.serie+' · '+m.ip))
            );
          })
        ),
        // Terugverdientijd box
        R.createElement('div',{className:'cr2'},
          hasFin?R.createElement('div',null,
            R.createElement('div',{style:{fontSize:12,color:'#aaa',marginBottom:8}},'Terugverdientijd'),
            R.createElement('div',{style:{display:'flex',justifyContent:'center',gap:24,marginBottom:6}},
              R.createElement('div',null,
                R.createElement('div',{style:{fontSize:11,color:'#aaa',marginBottom:2}},'Contant'),
                R.createElement('div',{className:'val',style:{fontSize:22}},r.tv_snel+'–'+r.tv_traag+' jr')
              )
            ),
            r.tv_fin_snel&&R.createElement('div',{style:{borderTop:'1px solid #fbd8c4',paddingTop:8,marginTop:4}},
              R.createElement('div',{style:{fontSize:11,color:'#e65100',marginBottom:2}},'Incl. financiering ('+f2(r.maand_fin)+'/mnd)'),
              R.createElement('div',{style:{fontSize:22,fontWeight:700,color:'#e65100'}},r.tv_fin_snel+'–'+r.tv_fin_traag+' jr')
            )
          ):R.createElement('div',null,
            R.createElement('div',{style:{fontSize:12,color:'#aaa',marginBottom:6}},'Terugverdientijd (contant)'),
            R.createElement('div',{style:{display:'flex',justifyContent:'center',gap:22}},
              R.createElement('div',null,R.createElement('div',{className:'val',style:{fontSize:26}},r.tv_snel+' jr'),R.createElement('div',{style:{fontSize:10,color:'#aaa'}},'Snelst')),
              R.createElement('div',{style:{color:'#ddd',fontSize:26}},'–'),
              R.createElement('div',null,R.createElement('div',{className:'val',style:{fontSize:26}},r.tv_traag+' jr'),R.createElement('div',{style:{fontSize:10,color:'#aaa'}},'Langzaamst'))
            )
          )
        ),
        // Financieringsoverzicht
        hasFin&&r.maand_fin>0&&R.createElement('div',{className:'fin-box',style:{marginBottom:12}},
          R.createElement('h3',null,'💶 Besparing met financiering'),
          R.createElement('div',{className:'fin-row'},R.createElement('span',null,'Besparing door batterij (min)'),R.createElement('span',{style:{color:'#2e7d32',fontWeight:600}},'+'+f2(r.besp_m_min)+'/mnd')),
          R.createElement('div',{className:'fin-row'},R.createElement('span',null,'Besparing door batterij (max)'),R.createElement('span',{style:{color:'#2e7d32',fontWeight:600}},'+'+f2(r.besp_m_max)+'/mnd')),
          R.createElement('div',{className:'fin-row'},R.createElement('span',null,'Financieringskosten (maandlast)'),R.createElement('span',{style:{color:'#c62828',fontWeight:600}},'−'+f2(r.maand_fin)+'/mnd')),
          R.createElement('div',{className:'sep',style:{margin:'8px 0'}}),
          R.createElement('div',{className:'fin-row netto'},
            R.createElement('span',null,'Netto besparing per maand'),
            r.netto_m_min>0?
              R.createElement('span',{style:{color:'#2e7d32'}},f2(r.netto_m_min)+' – '+f2(r.netto_m_max)):
              R.createElement('span',{style:{color:'#e65100',fontSize:12}},'Financiering > besparing (nog niet break-even)')
          ),
          r.netto_m_min>0&&R.createElement('div',{style:{fontSize:11,color:'#888',marginTop:8,background:'#fff',borderRadius:6,padding:'6px 10px'}},
            '💡 Na 15 jaar aflossing stopt de maandlast en loopt de volledige besparing van '+f2(r.besp_m_min)+'–'+f2(r.besp_m_max)+'/mnd door.'
          )
        ),
        // Situatie NU
        R.createElement('div',{className:'card',style:{marginBottom:12}},
          R.createElement('h3',{style:{marginBottom:9}},'Situatie NU (met saldering)'),
          Row('Aankoop van net',r.akNu+' kWh/jr'),
          Row('Kosten per jaar',f2(r.kostenNu)+'/jr'),
          Row('Per maand',f2(r.kNu_m)+'/maand',true)
        ),
        // Situatie na 2027
        R.createElement('div',{className:'card',style:{marginBottom:12}},
          R.createElement('h3',{style:{marginBottom:9}},'Situatie NA 2027 (geen saldering)'),
          R.createElement('div',{className:'wb',style:{marginBottom:8}},'Volledige inkoop = jaarnota ('+form.verbruik+' kWh) + direct verbruik ('+r.dv+' kWh) = '+r.tv+' kWh totaal'),
          Row('Totaal in te kopen energie',r.tv+' kWh/jr'),
          Row('Kosten na 2027',f2(r.k27)+'/jr'),
          Row('Per maand',f2(r.k27_m)+'/maand',true)
        ),
        // Investering & BTW
        R.createElement('div',{className:'card',style:{marginBottom:12}},
          R.createElement('h3',{style:{marginBottom:9}},'Investering & BTW'),
          Row('BTW (21%)',f2(r.btw)),
          Row('BTW teruggave (max €2.494)',f2(r.btwTg)),
          Row('Netto investering',f2(r.pNaBtw),true),
          hasFin&&Row('Aflossing/jaar (lineair 15jr)',f2(r.afl_j)),
          hasFin&&Row('Maandlast financiering (jaar 8)',f2(r.maand_fin),true,'#e65100')
        ),
        // Besparing
        R.createElement('div',{className:'card'},
          R.createElement('h3',{style:{marginBottom:9}},'Besparing door de batterij'),
          Row('Bruto max ('+form.opslag+' kWh × €63)',f2(r.bmax)+'/jr'),
          Row('Bruto min (−25% veiligheidsmarge)',f2(r.bmin)+'/jr'),
          Row('Correctie inkoopmomenten (30%)','− '+f2(r.ink30)+'/jr'),
          Row('Netto winst dynamisch (min–max)',f2(r.nmin)+' – '+f2(r.nmax)+'/jr'),
          R.createElement('div',{className:'sep'}),
          Row('Totale besparing/jr (incl. na-2027)',f2(r.besp_jr_min)+' – '+f2(r.besp_jr_max),true),
          Row('Besparing/maand (bruto)',f2(r.besp_m_min)+' – '+f2(r.besp_m_max),true,'#2e7d32'),
          hasFin&&Row('Maandlast financiering','− '+f2(r.maand_fin)),
          hasFin&&Row('Netto besparing/maand',f2(r.netto_m_min)+' – '+f2(r.netto_m_max),true,r.netto_m_min>0?'#2e7d32':'#e65100')
        )
      )
    )
  );
}