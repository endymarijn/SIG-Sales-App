// ============================================================
// components/login.js — LoginPage component
// ============================================================

function LoginPage({onLogin}){
  const[mode,setMode]=useState('login');
  const[email,setEmail]=useState('');
  const[pass,setPass]=useState('');
  const[err,setErr]=useState('');
  function handle(){
    setErr('');
    if(!email.endsWith('@solarinstallatiegroep.nl')){setErr('Alleen @solarinstallatiegroep.nl toegestaan');return}
    if(pass.length<6){setErr('Wachtwoord minimaal 6 tekens');return}
    const users=store.get('users')||{};
    if(mode==='register'){
      if(users[email]){setErr('E-mail al geregistreerd');return}
      users[email]={pass,username:fmtU(email),email};
      store.set('users',users);notify('Account aangemaakt!');
      onLogin({email,username:fmtU(email)});
    }else{
      if(!users[email]||users[email].pass!==pass){setErr('Onjuiste gegevens');return}
      onLogin({email,username:users[email].username});
    }
  }
  return R.createElement('div',{className:'lp'},
    R.createElement('div',{className:'lc'},
      R.createElement('div',{className:'ll'},'☀️ Solar Installatie Groep'),
      R.createElement('div',{className:'ls'},'Sales dashboard'),
      R.createElement('div',{className:'tb'},
        R.createElement('div',{className:'t '+(mode==='login'?'act':''),onClick:()=>{setMode('login');setErr('')}},'Inloggen'),
        R.createElement('div',{className:'t '+(mode==='register'?'act':''),onClick:()=>{setMode('register');setErr('')}},'Registreren'),
      ),
      R.createElement('div',{className:'fg'},
        R.createElement('label',null,'E-mailadres'),
        R.createElement('input',{type:'email',value:email,onChange:e=>setEmail(e.target.value),placeholder:'naam@solarinstallatiegroep.nl',onKeyDown:e=>e.key==='Enter'&&handle()})
      ),
      R.createElement('div',{className:'fg'},
        R.createElement('label',null,'Wachtwoord'),
        R.createElement('input',{type:'password',value:pass,onChange:e=>setPass(e.target.value),onKeyDown:e=>e.key==='Enter'&&handle()})
      ),
      err&&R.createElement('div',{style:{color:'#c62828',fontSize:12,marginBottom:10,background:'#ffebee',padding:'7px 10px',borderRadius:7}},err),
      R.createElement('button',{className:'bp',style:{width:'100%'},onClick:handle},mode==='login'?'Inloggen':'Account aanmaken'),
      R.createElement('div',{style:{marginTop:13,textAlign:'center',fontSize:12,color:'#888'}},
        mode==='login'?
          R.createElement('span',null,'Geen account? ',R.createElement('span',{className:'tl',onClick:()=>{setMode('register');setErr('')}},'Registreren')):
          R.createElement('span',null,'Al een account? ',R.createElement('span',{className:'tl',onClick:()=>{setMode('login');setErr('')}},'Inloggen'))
      )
    )
  );
}
