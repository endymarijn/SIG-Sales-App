// ============================================================
// components/dashboard.js — DashboardPage
// ============================================================

function DashboardPage({user}){
  const all=store.get('afspraken_'+user.email)||[];
  const[pf,setPf]=useState('all');
  const[maandFilter,setMaandFilter]=useState('huidig');

  const items=pf==='all'?all:all.filter(a=>(a.producten||[]).some(p=>p.naam===pf)||a.product===pf);

  const maandOpties=useMemo(()=>{
    const opts=[{v:'huidig',l:'Huidige maand'},{v:'vorig',l:'Vorige maand'}];
    for(let i=0;i<24;i++){
      const d=new Date();d.setMonth(d.getMonth()-i);
      opts.push({v:d.toISOString().substring(0,7),l:MNL_FULL[d.getMonth()]+' '+d.getFullYear()});
    }
    return opts;
  },[]);

  const selMaand=maandFilter==='huidig'?CMO():maandFilter==='vorig'?PMO():maandFilter;
  const prevSelMaand=useMemo(()=>{
    const d=new Date(selMaand+'-01');d.setMonth(d.getMonth()-1);
    return d.toISOString().substring(0,7);
  },[selMaand]);

  function mSt(list,month){
    // getekend én betaald tellen als geslaagde deal
    const gtk=list.filter(a=>mkd(a.date)===month&&(a.status==='getekend'||a.status==='betaald'));
    const gel=list.filter(a=>mkd(a.date)===month&&a.status!=='gepland');
    const tot=gtk.reduce((s,a)=>s+(a.commissieTotaal||0),0);
    const std=gtk.reduce((s,a)=>s+(a.commissieStandaard||0),0);
    const vhg=gtk.reduce((s,a)=>s+(a.commissieVerhoging||0),0);
    return{tot,std,vhg,gem:gel.length?tot/gel.length:0,conv:gel.length?(gtk.length/gel.length)*100:0,cnt:gtk.length,gel:gel.length};
  }

  const TM=mSt(items,selMaand),PM=mSt(items,prevSelMaand);
  const yrTot=items.filter(a=>a.date&&a.date.startsWith(CY())&&(a.status==='getekend'||a.status==='betaald')).reduce((s,a)=>s+(a.commissieTotaal||0),0);

  const last12=[];
  for(let i=11;i>=0;i--){
    const d=new Date();d.setMonth(d.getMonth()-i);
    const k=d.toISOString().substring(0,7);
    last12.push({lbl:MNL[d.getMonth()],key:k,...mSt(items,k)});
  }
  const lbls=last12.map(m=>m.lbl);

  function trend(data){
    const n=data.length,xm=(n-1)/2,ym=data.reduce((a,b)=>a+b,0)/n;
    const num=data.reduce((s,y,x)=>s+(x-xm)*(y-ym),0);
    const den=data.reduce((s,_,x)=>s+(x-xm)**2,0);
    const sl=den?num/den:0,it=ym-sl*xm;
    return data.map((_,x)=>+Math.max(0,it+sl*x).toFixed(2));
  }

  function mkChart(id,data,col,type='line'){
    const ctx=document.getElementById(id);
    if(!ctx)return;if(ctx._ci)ctx._ci.destroy();
    const tr=trend(data);
    const fmt=v=>id==='ch-conv'?Number(v||0).toLocaleString('nl-NL',{maximumFractionDigits:1})+'%':id==='ch-off'?Math.round(v||0).toLocaleString('nl-NL'):'€ '+Math.round(v||0).toLocaleString('nl-NL');
    ctx._ci=new Chart(ctx,{
      type,
      data:{labels:lbls,datasets:[
        {label:id,data,borderColor:col,backgroundColor:col+'22',fill:type==='line',tension:.35,pointRadius:3,borderWidth:2,type},
        {label:'Trend',data:tr,borderColor:'#ccc',borderDash:[4,4],pointRadius:0,borderWidth:1.5,fill:false,type:'line'}
      ]},
      options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false},tooltip:{callbacks:{label:c=>fmt(c.parsed.y)}}},scales:{y:{beginAtZero:true,ticks:{callback:v=>fmt(v)}}}}
    });
  }

  useEffect(()=>{
    mkChart('ch-tot',last12.map(m=>+m.tot.toFixed(2)),'#e8621a');
    mkChart('ch-std',last12.map(m=>+m.std.toFixed(2)),'#1565c0');
    mkChart('ch-vhg',last12.map(m=>+m.vhg.toFixed(2)),'#2e7d32');
    mkChart('ch-gem',last12.map(m=>+m.gem.toFixed(2)),'#e8621a','bar');
    mkChart('ch-off',last12.map(m=>m.cnt),'#e8621a','bar');
    mkChart('ch-conv',last12.map(m=>+m.conv.toFixed(1)),'#7c3aed');
  },[items,pf]);

  const SC=({label,value,sub,color,big})=>R.createElement('div',{className:'sc'},
    R.createElement('div',{className:'sl'},label),
    R.createElement('div',{className:'sv',style:{fontSize:big?22:17,color:color||'var(--dk)'}},value),
    sub&&R.createElement('div',{style:{fontSize:10,color:'#aaa',marginTop:2}},sub)
  );
  const CC=({title,id,col})=>R.createElement('div',{className:'card',style:{marginBottom:12}},
    R.createElement('div',{style:{display:'flex',alignItems:'center',gap:6,marginBottom:9}},
      R.createElement('div',{style:{width:9,height:9,borderRadius:2,background:col,flexShrink:0}}),
      R.createElement('h3',null,title)
    ),
    R.createElement('div',{style:{position:'relative',width:'100%',height:190}},
      R.createElement('canvas',{id,role:'img','aria-label':title})
    )
  );

  const selLabel=maandOpties.find(o=>o.v===maandFilter)?.l||selMaand;
  const prevLabel=useMemo(()=>{
    const d=new Date(selMaand+'-01');d.setMonth(d.getMonth()-1);
    return MNL_FULL[d.getMonth()]+' '+d.getFullYear();
  },[selMaand]);

  return R.createElement('div',{className:'pg'},
    R.createElement('div',{className:'ph'},
      R.createElement('h1',null,'📊 Dashboard'),
      R.createElement('div',{className:'fb'},
        ['all','Zonnepanelen','Thuisbatterij','Warmtepomp'].map(p=>
          R.createElement('div',{key:p,className:'chip '+(pf===p?'act':''),onClick:()=>setPf(p)},
            {all:'Alle producten',Zonnepanelen:'☀️ Zonnepanelen',Thuisbatterij:'🔋 Thuisbatterij',Warmtepomp:'🌡️ Warmtepomp'}[p]
          )
        )
      )
    ),
    // Maandfilter
    R.createElement('div',{style:{display:'flex',alignItems:'center',gap:10,marginBottom:16,background:'var(--wh)',border:'1px solid var(--br)',borderRadius:9,padding:'10px 14px'}},
      R.createElement('span',{style:{fontSize:13,color:'#666'}},'📅 Statistieken voor:'),
      R.createElement('select',{value:maandFilter,onChange:e=>setMaandFilter(e.target.value),style:{fontSize:13,padding:'5px 10px',width:'auto',maxWidth:200,border:'1px solid var(--br)',borderRadius:7}},
        maandOpties.map(o=>R.createElement('option',{key:o.v,value:o.v},o.l))
      ),
      R.createElement('span',{style:{fontSize:11,color:'#aaa'}},'Vergelijking: '+prevLabel)
    ),
    // Jaar totaal
    R.createElement('div',{className:'sc',style:{background:'#fff8f5',border:'1px solid #fbd8c4',marginBottom:14}},
      R.createElement('div',{className:'sl'},'Totaal verdiend '+CY()),
      R.createElement('div',{className:'sv',style:{fontSize:26,color:'var(--or)'}},f0(yrTot))
    ),
    // Geselecteerde maand
    R.createElement('div',{style:{fontSize:10,fontWeight:700,color:'#bbb',textTransform:'uppercase',letterSpacing:.5,marginBottom:7}},selLabel),
    R.createElement('div',{className:'g4',style:{marginBottom:10}},
      R.createElement(SC,{label:'Verdiend',value:f0(TM.tot),color:'var(--or)',big:true,sub:TM.cnt+' getekende offertes'}),
      R.createElement(SC,{label:'Standaard commissie',value:f0(TM.std)}),
      R.createElement(SC,{label:'Commissie verhoging',value:f0(TM.vhg)}),
      R.createElement(SC,{label:'Gem. per afspraak',value:f0(TM.gem)})
    ),
    R.createElement('div',{className:'g2',style:{marginBottom:14}},
      R.createElement(SC,{label:'Conversie',value:TM.conv.toFixed(1)+'%',sub:TM.cnt+' getekend van '+TM.gel+' gelopen'}),
      R.createElement(SC,{label:'Getekende offertes',value:TM.cnt})
    ),
    // Vorige periode
    R.createElement('div',{style:{fontSize:10,fontWeight:700,color:'#bbb',textTransform:'uppercase',letterSpacing:.5,marginBottom:7}},prevLabel+' (vergelijking)'),
    R.createElement('div',{className:'g4',style:{marginBottom:10}},
      R.createElement(SC,{label:'Verdiend',value:f0(PM.tot),sub:PM.cnt+' getekende offertes'}),
      R.createElement(SC,{label:'Standaard commissie',value:f0(PM.std)}),
      R.createElement(SC,{label:'Commissie verhoging',value:f0(PM.vhg)}),
      R.createElement(SC,{label:'Gem. per afspraak',value:f0(PM.gem)})
    ),
    R.createElement('div',{className:'g2',style:{marginBottom:20}},
      R.createElement(SC,{label:'Conversie',value:PM.conv.toFixed(1)+'%',sub:PM.cnt+' getekend van '+PM.gel+' gelopen'}),
      R.createElement(SC,{label:'Getekende offertes',value:PM.cnt})
    ),
    // Grafieken
    R.createElement('div',{className:'g2'},
      R.createElement(CC,{title:'Totale verdiensten per maand',id:'ch-tot',col:'#e8621a'}),
      R.createElement(CC,{title:'Standaard commissie per maand',id:'ch-std',col:'#1565c0'}),
      R.createElement(CC,{title:'Commissie verhoging per maand',id:'ch-vhg',col:'#2e7d32'}),
      R.createElement(CC,{title:'Gemiddelde verdienste per afspraak',id:'ch-gem',col:'#e8621a'}),
      R.createElement(CC,{title:'Getekende offertes per maand',id:'ch-off',col:'#e8621a'}),
      R.createElement(CC,{title:'Conversie % per maand',id:'ch-conv',col:'#7c3aed'})
    )
  );
}