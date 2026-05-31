// ============================================================
// components/app.js — App root + ReactDOM.render
// ============================================================

function App(){
  const[user,setUser]=useState(()=>store.get('cur_user'));
  const[page,setPage]=useState('dashboard');
  if(!user) return R.createElement(LoginPage,{onLogin:u=>{setUser(u);store.set('cur_user',u)}});
  return R.createElement('div',{className:'al'},
    R.createElement(Sidebar,{page,setPage,user,onLogout:()=>{setUser(null);store.set('cur_user',null)}}),
    R.createElement('div',{className:'ms'},
      page==='dashboard'     && R.createElement(DashboardPage,   {user}),
      page==='afspraken'     && R.createElement(AfsprakenPage,   {user}),
      page==='warmtepomp'    && R.createElement(WarmtepompPage,  {user}),
      page==='batterij'      && R.createElement(BatterijPage,    {user}),
      page==='batterij-pro'  && R.createElement(BatterijProPage, {user}),
    )
  );
}

ReactDOM.render(R.createElement(App), document.getElementById('root'));
