// ============================================================
// components/sidebar.js — Sidebar navigatie
// ============================================================

function Sidebar({page, setPage, user, onLogout}){
  const N=(id,ic,lb)=>R.createElement('div',{className:'ni '+(page===id?'act':''),onClick:()=>setPage(id)},
    R.createElement('span',{style:{fontSize:16}},ic),lb
  );
  return R.createElement('div',{className:'sb'},
    R.createElement('div',{style:{padding:'18px 14px 10px',borderBottom:'1px solid var(--br)',marginBottom:10}},
      R.createElement('div',{style:{fontWeight:800,fontSize:15,color:'var(--or)'}},'☀️ SIG Sales'),
      R.createElement('div',{style:{fontSize:10,color:'var(--lt)'}},'Solar Installatie Groep')
    ),
    R.createElement('div',{className:'sl2'},'Menu'),
    N('dashboard','📊','Dashboard'),
    N('afspraken','📅','Afspraken'),
    R.createElement('div',{className:'sl2',style:{marginTop:6}},'Rekentools'),
    N('warmtepomp','🌡️','Warmtepomp calc.'),
    N('batterij','🔋','Thuisbatterij (basis)'),
    // Uitgebreide batterij rekentool — als interne pagina
    R.createElement('div',{className:'ni '+(page==='batterij-pro'?'act':''),onClick:()=>setPage('batterij-pro'),style:{flexDirection:'column',alignItems:'flex-start',gap:0}},
      R.createElement('div',{style:{display:'flex',alignItems:'center',gap:8}},
        R.createElement('span',{style:{fontSize:16}},'🔋'),
        R.createElement('div',null,
          R.createElement('div',null,'Batterij Pro'),
          R.createElement('div',{style:{fontSize:10,color:'var(--lt)'}},'20-jr · EPEX · Onbalansmarkt')
        )
      )
    ),
    R.createElement('div',{style:{padding:'11px 14px',borderTop:'1px solid var(--br)',marginTop:'auto'}},
      R.createElement('div',{style:{fontSize:12,fontWeight:600}},user.username),
      R.createElement('div',{style:{fontSize:10,color:'var(--lt)',marginBottom:7}},user.email),
      R.createElement('button',{className:'bs bsm',style:{width:'100%'},onClick:onLogout},'Uitloggen')
    )
  );
}
