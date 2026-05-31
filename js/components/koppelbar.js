// ============================================================
// components/koppelbar.js — KoppelBar: koppel situatie aan afspraak
// ============================================================

function KoppelBar({user, type, form, result, label}){
  const sk = 'afspraken_'+user.email;
  const[afs,setAfs]    = useState(()=>store.get(sk)||[]);
  const[zoek,setZoek]  = useState('');
  const[sel,setSel]    = useState('');
  const[gekoppeld,setGekoppeld] = useState(null);
  useEffect(()=>{ setAfs(store.get(sk)||[]); },[]);
  const gefilterd = useMemo(()=>{
    if(!zoek.trim()) return afs.slice(0,25);
    const q = zoek.toLowerCase();
    return afs.filter(a=>
      (a.title||'').toLowerCase().includes(q)||
      (a.contact_naam||'').toLowerCase().includes(q)||
      (a.location||'').toLowerCase().includes(q)
    );
  },[afs,zoek]);
  function koppel(){
    if(!sel) return;
    const list = afs.map(a=>{
      if(a.id !== sel) return a;
      const prods = a.producten||[];
      const pNaam = type==='batterij'?'Thuisbatterij':'Warmtepomp';
      let upd = false;
      const np = prods.map(p=>{
        if(p.naam===pNaam){upd=true;return{...p,situatieType:type,situatieData:{form,result}}}
        return p;
      });
      if(!upd) np.push({naam:pNaam,omzet:'',korting:'',verhoogd:'',isHybridWP:false,id:Date.now()+'',situatieType:type,situatieData:{form,result}});
      return{...a,producten:np};
    });
    store.set(sk,list); setAfs(list);
    const af = afs.find(a=>a.id===sel);
    setGekoppeld(af?.title||af?.contact_naam||'Afspraak');
    notify('Situatie gekoppeld aan '+(af?.title||'afspraak')+'!');
  }
  return R.createElement('div',{className:'koppel-bar'},
    R.createElement('div',null,
      R.createElement('div',{style:{fontWeight:600,fontSize:13,color:'#15803d'}},'🔗 Koppelen aan afspraak'),
      R.createElement('div',{style:{fontSize:11,color:'#888'}},'Sla deze '+label+' situatie op bij een bestaande afspraak')
    ),
    gekoppeld?
      R.createElement('span',{className:'koppel-badge'},
        '✅ Gekoppeld aan: '+gekoppeld,
        R.createElement('span',{style:{cursor:'pointer',marginLeft:4,opacity:.6},onClick:()=>setGekoppeld(null)},'✕')
      ):
      R.createElement('div',{style:{display:'flex',gap:7,alignItems:'center',flexWrap:'wrap'}},
        R.createElement('input',{type:'text',value:zoek,onChange:e=>setZoek(e.target.value),placeholder:'Zoek naam / locatie...',style:{width:170,fontSize:12,padding:'5px 9px'}}),
        R.createElement('select',{value:sel,onChange:e=>setSel(e.target.value),style:{fontSize:12,padding:'5px 9px',maxWidth:230}},
          R.createElement('option',{value:''},'— Kies afspraak —'),
          gefilterd.map(a=>R.createElement('option',{key:a.id,value:a.id},(a.title||a.contact_naam||'Afspraak')+' — '+(a.date||'')))
        ),
        R.createElement('button',{className:'koppel-btn',onClick:koppel,disabled:!sel},'Koppelen')
      )
  );
}
