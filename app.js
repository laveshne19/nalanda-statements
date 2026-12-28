/* Nalanda Enterprises - collection & statements app (static PWA). Data file is AES-GCM encrypted; the passcode never leaves the phone. */
(function(){
'use strict';
var APP=document.getElementById('app'), S={retY:0,bf:'',tq:'',tsort:'',scp:'',d:null,tab:'home',pid:null,q:'',spf:'',minAge:0,from:'',to:'',type:'',sq:'',sort:'out',slug:'',city:''};
var MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function inr(n){n=Math.round(n||0);var neg=n<0;n=Math.abs(n);var s=String(n),l=s.slice(-3),r=s.slice(0,-3);if(r)l=r.replace(/\B(?=(\d{2})+(?!\d))/g,',')+','+l;return(neg?'-':'')+'\u20B9'+l;}
function lk(n){n=n||0;if(Math.abs(n)>=1e7)return'\u20B9'+(n/1e7).toFixed(2)+' Cr';if(Math.abs(n)>=1e5)return'\u20B9'+(n/1e5).toFixed(2)+' L';return inr(n);}
function dstr(i){i=String(i);return i.slice(6,8)+'-'+MON[+i.slice(4,6)-1]+'-'+i.slice(2,4);}
function iso(d){return String(d).replace(/-/g,'');}
function dd(s){if(!s)return'';return s.slice(8,10)+'-'+MON[+s.slice(5,7)-1]+'-'+s.slice(2,4);}
function b64(s){var b=atob(s),a=new Uint8Array(b.length);for(var i=0;i<b.length;i++)a[i]=b.charCodeAt(i);return a;}
function ageCls(a){return a>60?3:a>45?2:a>30?1:0;}
function ageBadge(a){return a==null?'<span class="sub">-</span>':'<span class="badge a'+ageCls(a)+'">'+a+' days</span>';}
function slug(){var p=location.pathname.replace(/index\.html$/,'').replace(/\/+$/,'').split('/');return p[p.length-1]||'x';}

/* ------------------------------------------------------------- unlock */
async function decrypt(blob,pass){
  var enc=new TextEncoder(),km=await crypto.subtle.importKey('raw',enc.encode(pass),'PBKDF2',false,['deriveKey']);
  var key=await crypto.subtle.deriveKey({name:'PBKDF2',salt:b64(blob.salt),iterations:blob.iter,hash:'SHA-256'},km,{name:'AES-GCM',length:256},false,['decrypt']);
  var pt=await crypto.subtle.decrypt({name:'AES-GCM',iv:b64(blob.iv)},key,b64(blob.ct));
  return JSON.parse(new TextDecoder().decode(pt));
}
function loginView(msg){
  APP.innerHTML='<div class="login"><h2 style="margin:0 0 4px">Nalanda Enterprises</h2><div class="sub">Enter your access code</div><input id="pw" type="password" placeholder="Access code" autocomplete="current-password"><button class="btn" id="go" style="width:100%">Open</button><div class="err">'+esc(msg||'')+'</div></div>';
  document.getElementById('go').onclick=function(){boot(document.getElementById('pw').value.trim());};
  document.getElementById('pw').onkeydown=function(e){if(e.key==='Enter')boot(this.value.trim());};
}
async function boot(pass){
  S.slug=slug(); var k='ne_k_'+S.slug;
  var m=/[#&]k=([^&]+)/.exec(location.hash); if(m){pass=decodeURIComponent(m[1]);try{history.replaceState(null,'',location.pathname+location.search);}catch(e){}}
  if(!pass)pass=localStorage.getItem(k);
  if(!pass){loginView();return;}
  APP.innerHTML='<div class="boot">Loading latest data...</div>';
  try{
    var r=await fetch('data.enc?t='+Date.now(),{cache:'no-store'}); if(!r.ok)throw new Error('net');
    var blob=await r.json(); S.d=await decrypt(blob,pass); localStorage.setItem(k,pass);
  }catch(e){
    var cached=localStorage.getItem('ne_d_'+S.slug);
    if(e&&e.name==='OperationError'){localStorage.removeItem(k);loginView('Wrong access code.');return;}
    loginView('Could not load data. Check internet and try again.');return;
  }
  var d=S.d; S.from=masterFrom(); S.to=String(d.meta.maxdate);
  khataLive(pass);
  if(d.meta.role==='admin')S.tab='team';
  var qs=new URLSearchParams(location.search);if(qs.get('t'))S.tab=qs.get('t');if(qs.get('p')!==null&&byId(+qs.get('p')))S.pid=+qs.get('p');
  render();
}
/* ------------------------------------------------------------- helpers over data */
/* ------------------------------------------------------------- SORTING: click any column header */
function makeSortable(){
  document.querySelectorAll('table:not(.nosort)').forEach(function(t){
    var hdr=t.querySelector('tr'); if(!hdr||!hdr.querySelector('th')||t.querySelector('tr.grp'))return;
    Array.prototype.forEach.call(hdr.querySelectorAll('th'),function(th,ci){
      if(!th.textContent.trim())return;
      th.classList.add('srt');
      th.onclick=function(){sortTable(t,ci,th);};
    });
  });
}
function sortTable(t,ci,th){
  var dir=th.getAttribute('data-dir')==='asc'?'desc':'asc';
  Array.prototype.forEach.call(t.querySelectorAll('th'),function(x){x.removeAttribute('data-dir');});
  th.setAttribute('data-dir',dir);
  var rows=Array.prototype.slice.call(t.querySelectorAll('tr')).slice(1);
  var moving=rows.filter(function(r){return !r.querySelector('td[colspan]')&&!r.classList.contains('grp');});
  var fixed=rows.filter(function(r){return moving.indexOf(r)<0;});
  function val(r){var c=r.children[ci];var txt=c?c.textContent.replace(/\s+/g,' ').trim():'';var n=txt.replace(/[\u20B9,%\s]/g,'');if(/^-?\d+(\.\d+)?$/.test(n))return{num:true,v:parseFloat(n)};return{num:false,v:txt.toLowerCase()};}
  var keyed=moving.map(function(r){return{r:r,k:val(r)};});
  keyed.sort(function(a,b){
    var x=a.k,y=b.k,c;
    if(x.num&&y.num)c=x.v-y.v;else if(x.num!==y.num)c=x.num?-1:1;else c=x.v<y.v?-1:x.v>y.v?1:0;
    return dir==='asc'?c:-c;
  });
  var tb=t.querySelector('tbody')||t;
  keyed.forEach(function(k){tb.appendChild(k.r);});
  fixed.forEach(function(r){tb.appendChild(r);});
}
function masterFrom(){var m=S.d&&S.d.meta&&S.d.meta.master_from;return m?String(m).replace(/-/g,''):'20250401';}
function P(){return S.d.parties;}
function byId(id){var m=S.idm;if(!m||m.__n!==S.d.parties.length){m={__n:S.d.parties.length};S.d.parties.concat(S.d.xparties||[]).forEach(function(p){m[p.id]=p;});S.idm=m;}return m[id];}
function openBills(){var out=[];P().forEach(function(p){p.bills.forEach(function(b){out.push({p:p,no:b[0],dt:b[1],orig:b[2],open:b[3],age:b[4]});});if(p.older>0)out.push({p:p,no:'Opening / older balance',dt:'',orig:p.older,open:p.older,age:null,older:true});});return out;}
function cityOf(p){return p.city||'Not set';}
function spOnly(p){return!S.spf||p.sp.indexOf(S.spf)>=0;}
function spOK(p){return spOnly(p)&&(!S.city||cityOf(p)===S.city);}
function over(p,days){var s=0;(p.bills||[]).forEach(function(b){if(b[4]>days)s+=b[3];});return s+(p.older>0?p.older:0);}
/* ------------------------------------------------------------- shell */
function shell(inner){
  var d=S.d,adm=d.meta.role==='admin';
  var tabs=[['home','Home'],['scheme','Incentive'],['parties','Parties'],['overdue','Overdue'],['sales','Sales'],['routes','Routes / Cities'],['inactive','Dealers'],['cash','Cash Khata']];
  if(!d.scheme)tabs=tabs.filter(function(t){return t[0]!=='scheme';});
  if(adm)tabs.unshift(['team','Team']);
  if(adm)tabs.splice(1,0,['vendors','Payables & Zero'],['accounts','All Accounts']);
  APP.innerHTML='<header class="noprint"><div class="top"><div><h1>Nalanda Enterprises</h1><small>'+esc(d.meta.name)+' &middot; updated '+esc(d.meta.updated)+(d.meta.master_from?' &middot; statements from '+esc(d.meta.master_from):'')+'</small></div><button class="rf" onclick="window.print()">Print</button><button class="rf" id="rf">Refresh</button></div><nav>'+tabs.map(function(t){return'<button data-t="'+t[0]+'" class="'+(S.tab===t[0]&&!S.pid&&S.ck==null?'on':'')+'">'+t[1]+'</button>';}).join('')+'</nav></header><main>'+inner+'</main>';
  document.getElementById('rf').onclick=function(){location.reload();};
  makeSortable();
  Array.prototype.forEach.call(document.querySelectorAll('nav button'),function(b){b.onclick=function(){S.tab=b.getAttribute('data-t');S.pid=null;S.ck=null;window.scrollTo(0,0);render();};});
  Array.prototype.forEach.call(document.querySelectorAll('[data-ck]'),function(r){r.onclick=function(e){if(e.target.closest('a,button,input,select,label'))return;S.retY=window.scrollY;S.ck=r.getAttribute('data-ck');window.scrollTo(0,0);render();};});
  Array.prototype.forEach.call(document.querySelectorAll('[data-pid]'),function(r){r.onclick=function(e){if(e.target.closest('a,button'))return;S.retY=window.scrollY;S.pid=+r.getAttribute('data-pid');S.sq='';S.type='';S.from=masterFrom();S.to=String(S.d.meta.maxdate);window.scrollTo(0,0);render();};});
}
function render(){
  if(S.ck!=null){var kp=khataParty(S.ck);if(kp){shell(khataPartyView(kp));bindKhataParty(kp);return;}S.ck=null;}
  if(S.pid!=null){shell(statementView(byId(S.pid)));bindStatement();return;}
  var v={home:homeView,accounts:accountsView,vendors:vendorView,team:teamView,parties:partiesView,overdue:overdueView,sales:salesView,inactive:inactiveView,routes:routesView,scheme:schemeView,cash:cashView}[S.tab]||homeView;
  shell(v());bindCommon();
}
function bindCommon(){
  var q=document.getElementById('q');if(q){q.oninput=function(){S.q=q.value;var pos=q.selectionStart;render();var n=document.getElementById('q');n.focus();n.setSelectionRange(pos,pos);};}
  var s=document.getElementById('spf');if(s)s.onchange=function(){S.spf=s.value;S.city='';render();};
  var sp_=document.getElementById('scp');if(sp_)sp_.onchange=function(){S.scp=sp_.value;render();};
  var cf=document.getElementById('cf');if(cf)cf.onchange=function(){S.city=cf.value;render();};
  var pp=document.getElementById('pdfl');if(pp)pp.onclick=function(){shareListPdf();};
  var m=document.getElementById('minAge');if(m)m.onchange=function(){S.minAge=+m.value;render();};
  var so=document.getElementById('sort');if(so)so.onchange=function(){S.sort=so.value;render();};
  var kf=document.getElementById('ckf');if(kf)kf.onchange=function(){S.ckf=kf.value;render();};
  var ka=document.getElementById('ckall');if(ka)ka.onchange=function(){S.ckall=ka.checked;render();};
  var bf=document.getElementById('bf');if(bf)bf.onchange=function(){S.bf=bf.value;render();};
  var tq=document.getElementById('tq');if(tq)tq.oninput=function(){S.tq=tq.value;var pos=tq.selectionStart;render();var n=document.getElementById('tq');n.focus();n.setSelectionRange(pos,pos);};
  var ts=document.getElementById('tsort');if(ts)ts.onchange=function(){S.tsort=ts.value;render();};
}
function citySelect(){var m={};P().filter(spOnly).forEach(function(p){var c=cityOf(p);(m[c]=m[c]||{n:0,o:0});m[c].n++;m[c].o+=Math.max(0,p.bal);});var ks=Object.keys(m).sort(function(a,b){return a==='Not set'?1:b==='Not set'?-1:m[b].o-m[a].o;});
  return'<select id="cf"><option value="">All routes / cities</option>'+ks.map(function(c){return'<option value="'+esc(c)+'" '+(S.city===c?'selected':'')+'>'+esc(c)+' ('+m[c].n+')</option>';}).join('')+'</select>';}
function spSelect(){var h='';if(S.d.meta.role==='admin'){var sps=(S.d.sps||[]).map(function(x){return x.name;});h='<select id="spf"><option value="">All salespeople</option>'+sps.map(function(n){return'<option '+(S.spf===n?'selected':'')+'>'+esc(n)+'</option>';}).join('')+'</select>';}return h+citySelect();}
/* ------------------------------------------------------------- HOME */
function homeView(){
  var d=S.d,k=d.kpi,parts=P().filter(spOK),h='';
  var bk={'0-10':0,'11-20':0,'21-30':0,'31-45':0,'46-60':0,'60+':0,older:0};
  parts.forEach(function(p){for(var x in p.bk)if(x in bk)bk[x]+=p.bk[x]||0;if(p.older>0)bk.older+=p.older;});
  var tot=0;for(var x in bk)tot+=bk[x];tot=tot||1;
  var cp=k.ctarget?Math.min(100,100*k.coll/k.ctarget):0,pace=100*(+d.meta.today.slice(8))/d.meta.dim;
  var sp2=k.starget?Math.min(100,100*k.sales/k.starget):0;
  h+='<div class="grid"><div class="card kpi"><div class="l">Total outstanding</div><div class="v">'+lk(k.out)+'</div><div class="l">'+k.parties+' parties</div></div>'+
     '<div class="card kpi red"><div class="l">Overdue over 30 days</div><div class="v">'+lk(k.o30)+'</div><div class="l">'+lk(k.o60)+' over 60 days</div></div>'+
     '<div class="card kpi grn"><div class="l">Collected this month</div><div class="v">'+lk(k.coll)+'</div><div class="l">last month '+lk(k.coll_prev)+'</div></div>'+
     '<div class="card kpi"><div class="l">Sales this month</div><div class="v">'+lk(k.sales)+'</div><div class="l">last month '+lk(k.sales_prev)+'</div><div class="l">Orders booked: <b>'+lk(k.so||0)+'</b> ('+(k.so_n||0)+' SOs) &middot; last month '+lk(k.so_prev||0)+'</div></div></div>';
  var spct=k.starget?100*k.sales/k.starget:0,short=Math.max(0,(k.starget||0)-(k.sales||0)),sneed=Math.max(0,(k.starget||0)*(+d.meta.today.slice(8))/d.meta.dim-(k.sales||0));
  if(k.starget)h+='<div class="card"><h3>Sales target - '+MON[+d.meta.month.slice(5)-1]+' '+d.meta.month.slice(0,4)+'</h3><div class="big">'+lk(k.sales)+' <span class="sub">of '+lk(k.starget)+' target ('+spct.toFixed(0)+'%)</span></div><div class="bar"><i style="width:'+sp2+'%"></i><b style="left:'+pace+'%" title="expected pace"></b></div>'+(short>0?'<div class="big" style="font-size:20px;color:#c0392b;margin-top:8px">Short by '+lk(short)+'</div><div class="sub">'+Math.max(0,d.meta.dim-(+d.meta.today.slice(8))+1)+' days left - about '+lk(short/Math.max(1,d.meta.dim-(+d.meta.today.slice(8))+1))+' of sales needed per day.'+(sneed>0?' You are behind the pace for today.':'')+'</div>':'<div class="big" style="font-size:20px;color:#2e7d32;margin-top:8px">Target achieved - extra sales: '+lk(k.sales-k.starget)+'</div>')+'<div class="sub" style="margin-top:6px">Red line = expected pace for today &middot; Orders booked this month (sale orders): <b>'+lk(k.so||0)+'</b> &middot; last month '+lk(k.so_prev||0)+'</div></div>';
  var cls=['c0','c1','c2','c3','c4','c5','c6'],lab=['0-10','11-20','21-30','31-45','46-60','60+','older'],nm=['0-10 days','11-20','21-30','31-45','46-60','60+','Older/opening'];
  h+='<div class="card"><h3>Age of outstanding</h3><div class="stack">'+lab.map(function(l,i){return'<span class="'+cls[i]+'" style="width:'+(100*bk[l]/tot)+'%"></span>';}).join('')+'</div><div class="leg">'+lab.map(function(l,i){return'<span><i class="'+cls[i]+'"></i>'+nm[i]+': '+lk(bk[l])+'</span>';}).join('')+'</div></div>';
  var top=parts.map(function(p){return{p:p,o:over(p,30)};}).filter(function(x){return x.o>0;}).sort(function(a,b){return b.o-a.o;}).slice(0,12);
  h+='<div class="card"><h3>Collect first - biggest old dues</h3><div class="wrap"><table><tr><th>Party</th><th class="r">Over 30 days</th><th>Oldest</th><th></th></tr>'+top.map(function(x){return'<tr class="click" data-pid="'+x.p.id+'"><td><div class="name">'+esc(x.p.n)+'</div><div class="sub">'+esc(x.p.city)+'</div></td><td class="r">'+inr(x.o)+'</td><td>'+ageBadge(x.p.age)+'</td><td>'+(x.p.ph?'<a class="btn sm" href="tel:'+esc(x.p.ph)+'">Call</a>':'')+'</td></tr>';}).join('')+'</table></div></div>';
  if(d.tips&&d.tips.length)h+='<div class="card tips"><h3>What to do today</h3>'+d.tips.map(function(t){return'<p>'+esc(t)+'</p>';}).join('')+'</div>';
  return h;
}
/* ------------------------------------------------------------- TEAM (admin) */
function spsList(){var q=(S.tq||'').toLowerCase();var l=(S.d.sps||[]).filter(function(x){return!q||x.name.toLowerCase().indexOf(q)>=0;});var k={out:function(a,b){return b.out-a.out;},pct:function(a,b){return(b.tset&&b.starget?b.sales/b.starget:-1)-(a.tset&&a.starget?a.sales/a.starget:-1);},short:function(a,b){return(b.tset?Math.max(0,b.starget-b.sales):-1)-(a.tset?Math.max(0,a.starget-a.sales):-1);},sales:function(a,b){return b.sales-a.sales;}}[S.tsort]||function(a,b){return a.name.localeCompare(b.name);};return l.sort(k);}
function vendorView(){
  var d=S.d,q=(S.vq||'').toLowerCase();
  function pidOf(n){var f=(d.parties||[]).concat(d.xparties||[]).filter(function(p){return p.n===n;})[0];return f?f.id:null;}
  function ok(r){return !q||r.n.toLowerCase().indexOf(q)>=0;}
  function stmt(n){var id=pidOf(n);return id==null?'<span class="sub">no statement</span>':'<button onclick="window.__vs('+id+')">Statement</button>';}
  var vend=(d.vendors||[]).filter(ok),pay=vend.filter(function(r){return r.bal>0;}).sort(function(a,b){return b.bal-a.bal;}),adv=vend.filter(function(r){return r.bal<0;}).sort(function(a,b){return a.bal-b.bal;}),zero=(d.zerol||[]).filter(ok).sort(function(a,b){return a.n.localeCompare(b.n);});
  var tot=pay.reduce(function(s,r){return s+r.bal;},0);
  function table(title,list,bal){
    var h='<div class="card"><h3>'+title+' <span class="sub">('+list.length+')</span></h3><div class="wrap"><table><tr><th>Ledger</th><th>Group</th>'+(bal?'<th class="r">Balance</th>':'')+'<th>Statement</th></tr>';
    list.forEach(function(r){h+='<tr><td class="name">'+esc(r.n)+'</td><td>'+esc(r.g)+'</td>'+(bal?'<td class="r">'+inr(r.bal)+'</td>':'')+'<td>'+stmt(r.n)+'</td></tr>';});
    return h+'</table></div></div>';
  }
  var h='<div class="card"><h3>Payables &amp; zero-balance ledgers (admin only)</h3><div class="row noprint"><input class="s" id="vq" placeholder="Search ledger" value="'+esc(S.vq||'')+'" onchange="window.__vq(this.value)"><button onclick="printMode(\'print-full\')">Print</button></div><div class="sub">Total payable to vendors: '+inr(tot)+'. Balances as of the last refresh.</div></div>';
  h+=table('Payables to vendors',pay,true)+table('Advances to vendors',adv,true)+table('Zero-balance ledgers',zero,false);
  return h;
}
window.__vq=function(v){S.vq=v;render();};
/* ------------------------------------------------------------- all accounts (admin) */
function accountsView(){
  var d=S.d,q=(S.aq||'').toLowerCase(),f=S.af||'all',g=S.ag||'';
  var all=(d.accts||[]).slice();
  var groups={};all.forEach(function(r){groups[r.g]=1;});
  var list=all.filter(function(r){
    if(q&&(r.n+' '+(r.city||'')+' '+(r.sp||'')).toLowerCase().indexOf(q)<0)return false;
    if(g&&r.g!==g)return false;
    if(f==='rec')return r.bal>=1; if(f==='pay')return r.bal<=-1; if(f==='nz')return Math.abs(r.bal)>=1; if(f==='zero')return Math.abs(r.bal)<1; return true;});
  list.sort(function(a,b){return Math.abs(b.bal)-Math.abs(a.bal)||a.n.localeCompare(b.n);});
  var rec=0,pay=0,nr=0,np=0;all.forEach(function(r){if(r.bal>=1){rec+=r.bal;nr++;}else if(r.bal<=-1){pay+=-r.bal;np++;}});
  var lr=0,lp=0;list.forEach(function(r){if(r.bal>0)lr+=r.bal;else lp+=-r.bal;});
  var h='<div class="card"><h3>All accounts &middot; receivables and payables (admin only)</h3>'+
    '<div class="grid"><div class="kpi"><div class="l">Total receivable ('+nr+')</div><div class="v">'+inr(rec)+'</div></div><div class="kpi red"><div class="l">Total payable ('+np+')</div><div class="v">'+inr(pay)+'</div></div><div class="kpi"><div class="l">Net (receivable - payable)</div><div class="v">'+inr(rec-pay)+'</div></div><div class="kpi"><div class="l">Ledgers</div><div class="v">'+all.length+'</div></div></div>'+
    '<div class="row noprint"><input class="s" id="aq" placeholder="Search party, city, salesperson" value="'+esc(S.aq||'')+'">'+
    '<select id="af">'+[['all','All ledgers'],['nz','With balance'],['rec','Receivable only'],['pay','Payable only'],['zero','Zero balance']].map(function(o){return'<option value="'+o[0]+'"'+(f===o[0]?' selected':'')+'>'+o[1]+'</option>';}).join('')+'</select>'+
    '<select id="ag"><option value="">All groups</option>'+Object.keys(groups).sort().map(function(x){return'<option'+(g===x?' selected':'')+'>'+esc(x)+'</option>';}).join('')+'</select>'+
    '<button onclick="printMode(\'print-full\')">Print</button></div>'+
    '<div class="sub">Showing '+list.length+' ledgers &middot; receivable '+inr(lr)+' &middot; payable '+inr(lp)+'. Balances as of the last refresh. Tap a row for its statement.</div></div>';
  h+='<div class="card"><div class="wrap"><table><tr><th>Party</th><th>Group</th><th>Salesperson</th><th>City</th><th class="r">Receivable</th><th class="r">Payable</th></tr>';
  list.forEach(function(r){h+='<tr'+(r.id!=null?' data-pid="'+r.id+'" style="cursor:pointer"':'')+'><td class="name">'+esc(r.n)+'</td><td>'+esc(r.g)+'</td><td>'+esc(r.sp||'')+'</td><td>'+esc(r.city||'')+'</td><td class="r">'+(r.bal>=1?inr(r.bal):'')+'</td><td class="r">'+(r.bal<=-1?inr(-r.bal):'')+'</td></tr>';});
  h+='<tr><td colspan="4"><b>Total</b></td><td class="r"><b>'+inr(lr)+'</b></td><td class="r"><b>'+inr(lp)+'</b></td></tr></table></div></div>';
  setTimeout(function(){
    var a=document.getElementById('aq');if(a&&!a.__b){a.__b=1;a.oninput=function(){S.aq=a.value;var pos=a.selectionStart;render();var n=document.getElementById('aq');n.focus();n.setSelectionRange(pos,pos);};}
    var b=document.getElementById('af');if(b)b.onchange=function(){S.af=b.value;render();};
    var c=document.getElementById('ag');if(c)c.onchange=function(){S.ag=c.value;render();};
  },0);
  return h;
}
window.__vs=function(id){S.pid=id;S.retY=0;render();};
function teamView(){
  var h='<div class="card"><h3>Salespeople - sales target &amp; collection this month</h3><div class="row noprint"><input class="s" id="tq" placeholder="Search salesperson" value="'+esc(S.tq||'')+'"><select id="tsort"><option value="" '+(!S.tsort?'selected':'')+'>Sort: name</option><option value="out" '+(S.tsort==='out'?'selected':'')+'>Sort: outstanding</option><option value="pct" '+(S.tsort==='pct'?'selected':'')+'>Sort: sales target %</option><option value="short" '+(S.tsort==='short'?'selected':'')+'>Sort: sales short by</option><option value="sales" '+(S.tsort==='sales'?'selected':'')+'>Sort: sales</option></select></div><div class="wrap"><table><tr><th>Salesperson</th><th class="r">Outstanding</th><th class="r">Over 30d</th><th class="r">Collected</th><th class="r">Sales target</th><th class="r">Sales</th><th class="r">%</th><th class="r">Short by</th><th class="r">Inactive</th></tr>';
  spsList().forEach(function(x){var st=x.tset&&x.starget,pc=st?100*x.sales/x.starget:0,sh=st?Math.max(0,x.starget-x.sales):0;h+='<tr class="click" onclick="window.__sp(\''+esc(x.name).replace(/'/g,"\\'")+'\')"><td class="name">'+esc(x.name)+'</td><td class="r">'+lk(x.out)+'</td><td class="r">'+lk(x.o30)+'</td><td class="r">'+lk(x.coll)+'</td><td class="r">'+(st?lk(x.starget):'-')+'</td><td class="r">'+lk(x.sales)+'</td><td class="r">'+(st?'<span class="badge '+(pc>=100?'a0':pc>=60?'a1':'a2')+'">'+pc.toFixed(0)+'%</span>':'-')+'</td><td class="r" style="'+(sh>0?'color:#c0392b;font-weight:700':'color:#2e7d32;font-weight:700')+'">'+(st?(sh>0?lk(sh):'Done'):'-')+'</td><td class="r">'+x.inactive+'</td></tr>';});
  h+='</table></div><div class="sub">Shared parties are counted under every salesperson they are mapped to.</div></div>';
  h+='<div class="card tips"><h3>Summary</h3>'+(S.d.tips||[]).map(function(t){return'<p>'+esc(t)+'</p>';}).join('')+'</div>';
  return h+homeView();
}
window.__sp=function(n){S.spf=n;S.tab='home';render();};
/* ------------------------------------------------------------- PARTIES */
function partiesView(){
  var q=S.q.toLowerCase(),list=P().filter(spOK).filter(function(p){return(S.bf==='pos'?p.bal>0.5:S.bf==='neg'?p.bal<-0.5:S.bf==='zero'?Math.abs(p.bal)<=0.5:true)&&(!q||p.n.toLowerCase().indexOf(q)>=0||(p.city||'').toLowerCase().indexOf(q)>=0);});
  var f={out:function(a,b){return b.bal-a.bal;},age:function(a,b){return(b.age||0)-(a.age||0);},name:function(a,b){return a.n.localeCompare(b.n);},sale:function(a,b){return(b.ms[b.ms.length-1])-(a.ms[a.ms.length-1]);},city:function(a,b){var x=cityOf(a),y=cityOf(b);if(x!==y)return x==='Not set'?1:y==='Not set'?-1:x.localeCompare(y);return b.bal-a.bal;}};
  list.sort(f[S.sort]||f.out);
  var tot=list.reduce(function(s,p){return s+Math.max(0,p.bal);},0);
  var h='<div class="card"><div class="row"><input class="s" id="q" placeholder="Search party / city" value="'+esc(S.q)+'"><button class="btn sm" onclick="window.print()">Print list</button>'+spSelect()+'<select id="bf"><option value="" '+(!S.bf?'selected':'')+'>All balances</option><option value="pos" '+(S.bf==='pos'?'selected':'')+'>Outstanding</option><option value="zero" '+(S.bf==='zero'?'selected':'')+'>Cleared</option><option value="neg" '+(S.bf==='neg'?'selected':'')+'>Advance</option></select><select id="sort"><option value="out" '+(S.sort==='out'?'selected':'')+'>Sort: outstanding</option><option value="age" '+(S.sort==='age'?'selected':'')+'>Sort: oldest due</option><option value="name" '+(S.sort==='name'?'selected':'')+'>Sort: name</option><option value="sale" '+(S.sort==='sale'?'selected':'')+'>Sort: sales this month</option><option value="city" '+(S.sort==='city'?'selected':'')+'>Sort: route / city wise</option></select><button class="btn sm o" id="pdfl">PDF of this list</button></div><div class="sub">'+list.length+' parties &middot; total receivable '+inr(tot)+'</div></div>';
  h+='<div class="card"><div class="wrap"><table><tr><th>Party</th><th class="r">Outstanding</th><th>Oldest due</th><th class="r">Last bill</th></tr>'+list.slice(0,3000).map(function(p,i,arr){var gh='';if(S.sort==='city'&&(i===0||cityOf(arr[i-1])!==cityOf(p))){var cc=cityOf(p),cs=list.filter(function(x){return cityOf(x)===cc;});gh='<tr class="grp"><td colspan="4"><b>'+esc(cc)+'</b> &middot; '+cs.length+' parties &middot; '+inr(cs.reduce(function(s,x){return s+Math.max(0,x.bal);},0))+'</td></tr>';}return gh+'<tr class="click" data-pid="'+p.id+'"><td><div class="name">'+esc(p.n)+'</div><div class="sub">'+esc(p.city||'')+(S.d.meta.role==='admin'?' &middot; '+esc(p.sp.join(', ')):'')+'</div></td><td class="r"><b>'+inr(p.bal)+'</b></td><td>'+(p.bal>0.5?ageBadge(p.age):'<span class="pill">clear</span>')+'</td><td class="r sub">'+(p.ls?dd(p.ls):'-')+'</td></tr>';}).join('')+'</table></div></div>';
  return h;
}
/* ------------------------------------------------------------- OVERDUE invoices */
function overdueView(){
  var q=S.q.toLowerCase(),ob=openBills().filter(function(b){return spOK(b.p)&&(!q||b.p.n.toLowerCase().indexOf(q)>=0||String(b.no).toLowerCase().indexOf(q)>=0)&&((b.age||999)>=S.minAge);});
  ob.sort(function(a,b){return(b.age==null?9999:b.age)-(a.age==null?9999:a.age);});
  var tot=ob.reduce(function(s,b){return s+b.open;},0);
  var h='<div class="card"><div class="row"><input class="s" id="q" placeholder="Search party / invoice no" value="'+esc(S.q)+'">'+spSelect()+'<select id="minAge">'+[[0,'All pending'],[10,'Over 10 days'],[30,'Over 30 days'],[45,'Over 45 days'],[60,'Over 60 days'],[90,'Over 90 days']].map(function(o){return'<option value="'+o[0]+'" '+(S.minAge===o[0]?'selected':'')+'>'+o[1]+'</option>';}).join('')+'</select></div><div class="sub">'+ob.length+' pending invoices &middot; '+inr(tot)+' &middot; Days since bill = today minus invoice date. Overdue = days beyond the 30-day credit. Payments clear the oldest invoice first.</div></div>';
  h+='<div class="card"><div class="wrap"><table><tr><th>Party</th><th>Invoice</th><th>Date</th><th class="r">Pending</th><th>Days since bill</th><th>Overdue (after 30-day credit)</th></tr>'+ob.slice(0,600).map(function(b){return'<tr class="click o'+(b.age==null?3:ageCls(b.age))+'" data-pid="'+b.p.id+'"><td><div class="name">'+esc(b.p.n)+'</div></td><td>'+esc(b.no)+'</td><td>'+(b.dt?dd(b.dt):'')+'</td><td class="r"><b>'+inr(b.open)+'</b></td><td>'+ageBadge(b.age)+'</td><td>'+(b.age!=null&&b.age>30?(b.age-30)+' days':'-')+'</td></tr>';}).join('')+'</table></div>'+(ob.length>600?'<div class="sub">Showing first 600 - use search or filters.</div>':'')+'</div>';
  return h;
}
/* ------------------------------------------------------------- SALES */
function salesView(){
  var d=S.d,parts=P().filter(spOK),M=d.meta.months,i,sales=M.map(function(_,i){return parts.reduce(function(s,p){return s+p.ms[i];},0);}),coll=M.map(function(_,i){return parts.reduce(function(s,p){return s+p.mc[i];},0);});
  var mx=Math.max.apply(null,sales.concat(coll).concat([1]));
  var h='<div class="card"><div class="row">'+spSelect()+'</div><h3>Last 12 months - sales (green) &amp; collections (orange)</h3><div class="sbars">'+M.map(function(m,i){return'<div><span style="height:'+(95*sales[i]/mx)+'px"></span><span class="c" style="height:'+(95*coll[i]/mx)+'px;margin-top:2px"></span>'+MON[+m.slice(5)-1]+'</div>';}).join('')+'</div><div class="wrap"><table><tr><th>Month</th><th class="r">Sales</th><th class="r">Collected</th></tr>'+M.slice().reverse().map(function(m,j){var i=M.length-1-j;return'<tr><td>'+MON[+m.slice(5)-1]+' '+m.slice(0,4)+'</td><td class="r">'+inr(sales[i])+'</td><td class="r">'+inr(coll[i])+'</td></tr>';}).join('')+'</table></div></div>';
  var top=parts.slice().sort(function(a,b){return b.ms[11]-a.ms[11];}).filter(function(p){return p.ms[11]>0;}).slice(0,15);
  h+='<div class="card"><h3>Top dealers this month</h3><div class="wrap"><table><tr><th>Dealer</th><th class="r">This month</th><th class="r">Last month</th><th class="r">6-mo avg</th></tr>'+top.map(function(p){return'<tr class="click" data-pid="'+p.id+'"><td class="name">'+esc(p.n)+'</td><td class="r">'+inr(p.ms[11])+'</td><td class="r">'+inr(p.ms[10])+'</td><td class="r">'+inr(p.avg6)+'</td></tr>';}).join('')+'</table></div></div>';
  return h;
}
/* ------------------------------------------------------------- DEALERS: inactive / falling */
function inactiveView(){
  var d=S.d,ina=d.inactive.filter(function(x){return spOK(byId(x.id));}),dec=d.decline.filter(function(x){return spOK(byId(x.id));});
  var h='<div class="card"><div class="row">'+spSelect()+'</div><h3>Inactive dealers - no order for 45+ days ('+ina.length+')</h3><div class="wrap"><table><tr><th>Dealer</th><th class="r">Days</th><th class="r">Avg / month</th><th class="r">Outstanding</th><th></th></tr>'+ina.map(function(x){return'<tr class="click" data-pid="'+x.id+'"><td><div class="name">'+esc(x.n)+'</div><div class="sub">last bill '+dd(x.ls)+' ('+inr(x.lsa)+')</div></td><td class="r"><span class="badge '+(x.days>90?'a2':'a1')+'">'+x.days+'</span></td><td class="r">'+inr(x.avg6)+'</td><td class="r">'+inr(x.bal)+'</td><td>'+(x.ph?'<a class="btn sm" href="tel:'+esc(x.ph)+'">Call</a>':'')+'</td></tr>';}).join('')+'</table></div></div>';
  h+='<div class="card"><h3>Buying less - last 3 months vs previous 3 months ('+dec.length+')</h3><div class="wrap"><table><tr><th>Dealer</th><th class="r">Last 3 mo</th><th class="r">Previous 3 mo</th><th class="r">Change</th></tr>'+dec.map(function(x){return'<tr class="click" data-pid="'+x.id+'"><td class="name">'+esc(x.n)+'</td><td class="r">'+inr(x.l3)+'</td><td class="r">'+inr(x.p3)+'</td><td class="r"><span class="badge a2">'+x.pct+'%</span></td></tr>';}).join('')+'</table></div></div>';
  return h;
}
/* ------------------------------------------------------------- CASH & CHEQUES */
function cashView(){
  var d=S.d,adm=d.meta.role==='admin';
  if(S.kpass&&S.kstat!=='loading'&&Date.now()-(S.ktime||0)>180000)khataLive(S.kpass);
  if(d.cash_khata&&d.cash_khata.parties)return khataBanner()+khataView(d.cash_khata,adm);
  if(S.kstat==='loading')return'<div class="card">Loading live cash khata...</div>';
  var h0=khataBanner();
  var cash=d.cash||[],pdc=(d.pdc||[]);
  var tc=cash.reduce(function(s,x){return s+x.balance;},0);
  var h='<div class="card"><h3>Cash receivables (Local Vendor sheet) - '+inr(tc)+'</h3><div class="wrap"><table><tr><th>Party</th>'+(adm?'<th>Salesperson</th>':'')+'<th class="r">Billing</th><th class="r">Received</th><th class="r">Balance</th><th>Days</th></tr>'+cash.map(function(x){return'<tr class="o'+(x.days==null?0:ageCls(x.days))+'"><td class="name">'+esc(x.party)+'</td>'+(adm?'<td>'+esc(x.sp||'')+'</td>':'')+'<td class="r">'+inr(x.billing)+'</td><td class="r">'+inr(x.received)+'</td><td class="r"><b>'+inr(x.balance)+'</b></td><td>'+ageBadge(x.days)+'</td></tr>';}).join('')+'</table></div>'+(cash.length?'':'<div class="sub">No cash balances.</div>')+'</div>';
  h+=pdcCard(pdc);
  return h0+h;
}
function pdcCard(pdc){
  var tp=pdc.reduce(function(s,x){return s+x.amt;},0);
  return'<div class="card"><h3>Post-dated cheques already booked - '+inr(tp)+'</h3><div class="wrap"><table><tr><th>Party</th><th>Cheque date</th><th>Cheque no</th><th class="r">Amount</th></tr>'+pdc.map(function(c){return'<tr><td class="name">'+esc(c.party)+'</td><td>'+dd(c.date)+'</td><td>'+esc(c.no)+'</td><td class="r">'+inr(c.amt)+'</td></tr>';}).join('')+'</table></div>'+(pdc.length?'':'<div class="sub">No post-dated cheques.</div>')+'</div>';
}
/* Cash khata: live ledger of every Cash Account party (opening + DCCASH invoices - receipts), fed from the Cash Khata app / Zoho Books */
function sheetKhata(k,adm){
  var parts=k.parties||[],t=k.totals||{},q=(S.q||'').toLowerCase(),sps={};parts.forEach(function(p){sps[p.salesperson||'Unassigned']=1;});
  var list=parts.filter(function(p){return(!S.ckf||(p.salesperson||'Unassigned')===S.ckf)&&(!q||p.name.toLowerCase().indexOf(q)>=0)&&(S.ckall||Math.abs(p.outstanding)>=1);});
  var sum=function(f){return list.reduce(function(s,p){return s+(p[f]||0);},0);};
  var h='<div class="grid"><div class="card kpi"><div class="l">Cash outstanding</div><div class="v">'+inr(t.outstanding||0)+'</div><div class="l">'+(t.with_balance||0)+' parties with balance</div></div>'+
    '<div class="card kpi"><div class="l">Days counted up to</div><div class="v">'+dd(k.today)+'</div><div class="l">'+esc(String(k.as_of||'').split('|')[0])+'</div></div></div>';
  h+='<div class="card noprint"><div class="row"><input class="s" id="q" placeholder="Search party" value="'+esc(S.q||'')+'">'+(adm?'<select id="ckf"><option value="">All salespeople</option>'+Object.keys(sps).sort().map(function(n){return'<option '+(S.ckf===n?'selected':'')+'>'+esc(n)+'</option>';}).join('')+'</select>':'')+'<label class="sub"><input type="checkbox" id="ckall" '+(S.ckall?'checked':'')+'> show cleared parties</label></div></div>';
  h+='<div class="card"><h3>Cash receivables - '+inr(sum('outstanding'))+' ('+list.length+' parties)</h3><div class="sub">Tap a party to open its full ledger. Days = from the date of the oldest bill still unpaid (payments are set against the oldest bills first).</div><div class="wrap"><table><tr><th>Party</th>'+(adm?'<th>Salesperson</th>':'')+'<th class="r">Billing</th><th class="r">Received</th><th class="r">Balance</th><th>Oldest unpaid bill</th><th>Days</th><th>Last payment</th></tr>'+
    list.map(function(p){return'<tr class="click o'+(p.days==null?0:ageCls(p.days))+'" data-ck="'+esc(p.customer_id)+'"><td class="name">'+esc(p.name)+' &rsaquo;</td>'+(adm?'<td>'+esc(p.salesperson||'')+'</td>':'')+'<td class="r">'+inr(p.total_sales)+'</td><td class="r">'+inr(p.total_received)+'</td><td class="r"><b>'+inr(p.outstanding)+'</b></td><td>'+(p.since?dd(p.since):(p.outstanding>0.5?'<span class="sub">no date in sheet</span>':'-'))+'</td><td>'+(p.days==null?'-':ageBadge(p.days))+'</td><td class="sub">'+(p.last_payment?dd(p.last_payment):'-')+'</td></tr>';}).join('')+
    '</table></div>'+(list.length?'':'<div class="sub">No cash parties match.</div>')+'</div>';
  return h+pdcCard(S.d.pdc||[]);
}
function khataView(k,adm){
  if(k.source==='sheet')return sheetKhata(k,adm);
  var parts=k.parties||[],h='',t=k.totals||{};
  var sps={};parts.forEach(function(p){sps[p.salesperson||'Unassigned']=1;});
  var q=(S.q||'').toLowerCase();
  var list=parts.filter(function(p){return(!S.ckf||(p.salesperson||'Unassigned')===S.ckf)&&(!q||p.name.toLowerCase().indexOf(q)>=0)&&(S.ckall||p.outstanding!==0||(p.lines||[]).length>0);});
  var tot=list.reduce(function(s,p){return s+Math.max(0,p.outstanding);},0);
  h+='<div class="grid"><div class="card kpi"><div class="l">Cash outstanding</div><div class="v">'+lk(t.outstanding||0)+'</div><div class="l">'+(t.with_balance||0)+' of '+(t.parties||0)+' parties</div></div>'+
     '<div class="card kpi"><div class="l">'+(k.source==='sheet'?'Total cash billing':'Cash sales since '+esc(dd(k.start_date||'')))+'</div><div class="v">'+lk(t.sales_since_start||0)+'</div><div class="l">'+(k.source==='sheet'?'as per cash ledger':'DCCASH invoices')+'</div></div>'+
     '<div class="card kpi grn"><div class="l">'+(k.source==='sheet'?'Total cash received':'Cash received since start')+'</div><div class="v">'+lk(t.received_since_start||0)+'</div><div class="l">cash + UPI</div></div>'+
     '<div class="card kpi'+((t.manual_lines||0)>0?' red':'')+'"><div class="l">'+(k.source==='sheet'?'Cash sheet':'Manual lines to fix')+'</div><div class="v">'+(k.source==='sheet'?'':(t.manual_lines||0))+'</div><div class="l">'+(k.source==='sheet'?esc(String(k.as_of||'').split('|')[0]):'typed without invoice / payment')+'</div></div></div>';
  if(adm&&k.by_salesperson){var bs=Object.keys(k.by_salesperson).sort(function(a,b){return k.by_salesperson[b]-k.by_salesperson[a];});
    h+='<div class="card"><h3>Cash outstanding by salesperson</h3><div class="leg">'+bs.map(function(n){return'<span><b>'+esc(n)+'</b>: '+inr(k.by_salesperson[n])+'</span>';}).join('')+'</div></div>';}
  h+='<div class="card"><div class="row"><input class="s" id="q" placeholder="Search party" value="'+esc(S.q||'')+'">'+(adm?'<select id="ckf"><option value="">All salespeople</option>'+Object.keys(sps).sort().map(function(n){return'<option '+(S.ckf===n?'selected':'')+'>'+esc(n)+'</option>';}).join('')+'</select>':'')+'<label class="sub"><input type="checkbox" id="ckall" '+(S.ckall?'checked':'')+'> show cleared parties</label></div>'+
     '<div class="sub">'+list.length+' parties &middot; outstanding '+inr(tot)+' &middot; updated '+esc(k.generated_at?new Date(k.generated_at).toLocaleString('en-IN'):'')+'</div></div>';
  /* 1. cash payments received */
  var pays=[];list.forEach(function(p){(p.lines||[]).forEach(function(l){if(l.type.indexOf('Receipt')===0)pays.push({p:p,l:l});});});
  pays.sort(function(a,b){return a.l.date<b.l.date?1:a.l.date>b.l.date?-1:0;});
  var mon=String(S.d.meta.month||'').slice(0,7),pm=0,pt=0;pays.forEach(function(x){pt+=x.l.credit;if((x.l.date||'').slice(0,7)===mon)pm+=x.l.credit;});
  h+='<div class="card"><h3>Cash payments received - '+inr(pt)+' <span class="sub">(this month '+inr(pm)+')</span></h3><div class="wrap"><table><tr><th>Date</th><th>Party</th><th>Mode</th><th>Ref / collected by</th>'+(adm?'<th>Salesperson</th>':'')+'<th class="r">Amount</th></tr>'+
     pays.map(function(x){return'<tr'+(x.l.manual?' style="background:#fff6e5"':'')+'><td class="sub">'+dd(x.l.date||'')+'</td><td class="name">'+esc(x.p.name)+'</td><td>'+esc(x.l.mode||'')+'</td><td class="sub">'+esc(x.l.ref||'')+(x.l.note?' &middot; '+esc(x.l.note):'')+(x.l.manual?' <b style="color:var(--org)">manual</b>':'')+'</td>'+(adm?'<td>'+esc(x.p.salesperson||'')+'</td>':'')+'<td class="r"><b>'+inr(x.l.credit)+'</b></td></tr>';}).join('')+
     '</table></div>'+(pays.length?'':'<div class="sub">No cash payments since '+esc(dd(k.start_date||''))+'.</div>')+'</div>';
  /* 2. party ledgers */
  h+='<h3 class="sub" style="margin:14px 4px 6px;text-transform:uppercase;letter-spacing:.3px">Party ledgers</h3>';
  list.forEach(function(p){
    h+='<div class="card click" data-ck="'+esc(p.customer_id)+'" id="ck-'+esc(p.customer_id)+'"><div class="row" style="justify-content:space-between;align-items:center"><div><div class="name" style="font-size:16px">'+esc(p.name)+' <span class="sub" style="font-weight:400">&rsaquo; open statement</span></div><div class="sub">'+esc(p.salesperson||'')+(p.open_invoices?' &middot; '+p.open_invoices+' unpaid invoice(s)':'')+(p.outstanding>0?' &middot; oldest due '+(p.oldest_due_days||0)+' days':'')+'</div></div>'+
       '<div style="text-align:right"><div class="sub">Outstanding</div><div style="font-size:19px;font-weight:800;color:'+(p.outstanding>0?'var(--red)':'var(--grn)')+'">'+inr(p.outstanding)+'</div></div></div>'+
       '<div class="leg" style="margin:6px 0 8px"><span>Opening: <b>'+inr(p.opening)+'</b></span><span>Cash sales: <b>'+inr(p.total_sales)+'</b></span><span>Received: <b>'+inr(p.total_received)+'</b></span><span>Last sale: <b>'+(dd(p.last_sale||'')||'-')+'</b></span><span>Last receipt: <b>'+(dd(p.last_payment||'')||'-')+'</b></span></div>'+
       '<div class="wrap"><table class="nosort"><tr><th>Date</th><th>Particulars</th><th>Ref</th><th class="r">Debit</th><th class="r">Credit</th><th class="r">Balance</th></tr>'+
       (p.lines||[]).map(function(l){return'<tr'+(l.manual?' style="background:#fff6e5"':'')+'><td class="sub">'+dd(l.date||'')+'</td><td>'+esc(l.type)+(l.mode?' <span class="sub">('+esc(l.mode)+')</span>':'')+(l.note?'<div class="sub">'+esc(l.note)+'</div>':'')+'</td><td class="sub">'+esc(l.ref||'')+'</td><td class="r">'+(l.debit?inr(l.debit):'')+'</td><td class="r">'+(l.credit?inr(l.credit):'')+'</td><td class="r"><b>'+inr(l.balance)+'</b></td></tr>';}).join('')+
       '<tr class="grp"><td colspan="3"><b>Closing balance</b></td><td class="r">'+inr(p.total_sales+p.opening)+'</td><td class="r">'+inr(p.total_received+((p.lines||[]).reduce(function(s,l){return s+(l.type==='Credit Note'?l.credit:0);},0)))+'</td><td class="r"><b>'+inr(p.outstanding)+'</b></td></tr></table></div></div>';
  });
  if(!list.length)h+='<div class="card sub">No cash parties match.</div>';
  h+=pdcCard(S.d.pdc||[]);
  return h;
}
/* ------------------------------------------------------------- CASH KHATA LIVE FEED (Cash Khata server, synced with Zoho Books every 15 min; the same access code opens it) */
var KHATA_URL='https://srv1693296.hstgr.cloud/khata/api/khata';
function khataLive(pass){
  if(S.d.cash_khata&&S.d.cash_khata.source==='sheet'){S.kstat='';return;} /* cash comes from the Master Party Ledger sheet */
  if(!pass)return;S.kpass=pass;S.kstat='loading';var ck='ne_ck_'+S.slug;
  if(!(S.d.cash_khata&&S.d.cash_khata.parties)){try{var c=JSON.parse(localStorage.getItem(ck)||'null');if(c&&c.parties)S.d.cash_khata=c;}catch(e){}}
  fetch(KHATA_URL+'?k='+encodeURIComponent(pass)+'&t='+Date.now(),{cache:'no-store'}).then(function(r){
    if(r.status===403){S.kstat='Live cash khata is not switched on for this access code yet (add it in the Cash Khata server setup, ACCESS field).';return null;}
    if(!r.ok)throw new Error('HTTP '+r.status);if((r.headers.get('content-type')||'').indexOf('json')<0)return{empty:true,needs_setup:true};return r.json();
  }).then(function(k){
    if(!k)return;
    if(k.empty){S.kstat=k.needs_setup?'Cash Khata server setup is not complete. Open https://srv1693296.hstgr.cloud/khata/setup once, enter the account keys and add this access code under ACCESS.':(k.last_error?'Cash Khata server cannot reach the accounts server: '+k.last_error:'Cash Khata server is set up but has no data yet.');return;}
    S.d.cash_khata=k;S.kstat='ok';S.ktime=Date.now();try{localStorage.setItem(ck,JSON.stringify(k));}catch(e){}
  }).catch(function(e){S.kstat='Cash Khata server not reachable ('+(e&&e.message||'network')+'). Showing the last saved copy.';S.ktime=Date.now();})
  .then(function(){if(S.tab==='cash'||S.ck!=null)render();});
}
function khataBanner(){
  if(!S.kstat||S.kstat==='ok')return'';
  if(S.kstat==='loading')return'<div class="card sub">Refreshing live cash khata...</div>';
  return'<div class="card" style="border-left:4px solid var(--org)"><b>Cash khata live feed:</b> '+esc(S.kstat)+'</div>';
}
function khataParty(id){var k=S.d.cash_khata;if(!k||!k.parties)return null;for(var i=0;i<k.parties.length;i++)if(String(k.parties[i].customer_id)===String(id))return k.parties[i];return null;}
function dayDiff(a,b){if(!a||!b)return null;return Math.round((new Date(b)-new Date(a))/864e5);}
function khataPending(p){
  var k=S.d.cash_khata,today=k.today||'',rows=[],sum=0;
  (p.lines||[]).forEach(function(l){if(l.type==='Cash Sale'&&(l.balance_due||0)>0.5){rows.push({no:l.ref,dt:l.date,orig:l.debit,open:l.balance_due,age:dayDiff(l.date,today)});sum+=l.balance_due;}});
  rows.sort(function(a,b){return(b.age||0)-(a.age||0);});
  var rest=p.outstanding-sum;if(rest>0.5)rows.push({no:'Opening / older balance',dt:'',orig:rest,open:rest,age:null,older:true});
  return rows;
}
function khataPartyView(p){
  var d=S.d,adm=d.meta.role==='admin',k=d.cash_khata,lines=p.lines||[],pend=khataPending(p);
  var dr=0,cr=0;lines.forEach(function(l){dr+=l.debit||0;cr+=l.credit||0;});
  var h='<div class="noprint row"><button class="btn o" id="back">&larr; Back</button></div>';
  h+='<div class="printhead"><h2 style="margin:0">Nalanda Enterprises</h2><div>Cash khata statement</div></div>';
  h+='<div class="card"><div class="name" style="font-size:18px">'+esc(p.name)+'</div><div class="sub">Cash account'+(p.city?' &middot; '+esc(p.city):'')+(p.phone?' &middot; '+esc(p.phone):'')+(adm&&p.salesperson?' &middot; '+esc(p.salesperson):'')+'</div>'+
     '<div class="grid" style="margin-top:8px"><div class="kpi"><div class="l">Outstanding</div><div class="v">'+inr(p.outstanding)+'</div></div><div class="kpi red"><div class="l">Oldest pending</div><div class="v">'+(p.outstanding>0.5?(p.oldest_due_days!=null&&p.open_invoices?p.oldest_due_days+' days':'opening'):'-')+'</div></div><div class="kpi"><div class="l">'+(k.source==='sheet'?'Total cash billing':'Cash sales since '+esc(dd(k.start_date||'')))+'</div><div class="v">'+inr(p.total_sales)+'</div></div><div class="kpi"><div class="l">Last receipt</div><div class="v" style="font-size:16px">'+(p.last_payment?dd(p.last_payment):'-')+'</div></div></div>'+
     '<div class="row noprint">'+(p.phone?'<a class="btn sm" href="tel:'+esc(p.phone)+'">Call</a>':'')+'<button class="btn sm w" id="wa">WhatsApp reminder</button><button class="btn sm" id="shr">Share PDF</button><button class="btn sm o" id="prn">Download PDF</button><button class="btn sm" onclick="window.print()">Print</button></div></div>';
  if(p.outstanding>0.5){h+='<div class="card"><h3>Pending (oldest first)</h3><div class="wrap"><table><tr><th>Invoice</th><th>Bill date</th><th class="r">Bill amount</th><th class="r">Pending</th><th>Days since bill</th></tr>'+
     pend.map(function(b){return'<tr class="o'+(b.older?3:ageCls(b.age||0))+'"><td>'+esc(b.no)+'</td><td>'+(b.dt?dd(b.dt):'')+'</td><td class="r">'+inr(b.orig)+'</td><td class="r"><b>'+inr(b.open)+'</b></td><td>'+(b.older?'<span class="badge a3">older</span>':ageBadge(b.age))+'</td></tr>';}).join('')+
     '<tr><td colspan="3"><b>Total pending</b></td><td class="r"><b>'+inr(p.outstanding)+'</b></td><td></td></tr></table></div></div>';}
  else if(p.outstanding<-0.5)h+='<div class="card"><b>Advance with us: '+inr(-p.outstanding)+'</b></div>';
  h+='<div class="card"><h3>Cash ledger</h3><div class="sub">Opening balance as per khata '+inr(p.opening)+' &middot; '+lines.length+' entries &middot; updated '+esc(k.generated_at?new Date(k.generated_at).toLocaleString('en-IN'):'')+'</div><div class="wrap"><table class="nosort"><tr><th>Date</th><th>Particulars</th><th>Ref</th><th class="r">Debit</th><th class="r">Credit</th><th class="r">Balance</th></tr>'+
     lines.map(function(l){return'<tr'+(l.manual?' style="background:#fff6e5"':'')+'><td>'+dd(l.date||'')+(l.same_day?' *':'')+'</td><td>'+esc(l.type)+(l.mode?' <span class="sub">('+esc(l.mode)+')</span>':'')+(l.note?'<div class="sub">'+esc(l.note)+'</div>':'')+'</td><td class="sub">'+esc(l.ref||'')+'</td><td class="r">'+(l.debit?inr(l.debit):'')+'</td><td class="r">'+(l.credit?inr(l.credit):'')+'</td><td class="r">'+inr(l.balance)+'</td></tr>';}).join('')+
     '<tr><td colspan="3"><b>Closing balance</b></td><td class="r"><b>'+inr(dr)+'</b></td><td class="r"><b>'+inr(cr)+'</b></td><td class="r"><b>'+inr(p.outstanding)+'</b></td></tr></table></div><div class="sub">Debit = bill, Credit = payment received. * = no date written on this line in the sheet, taken from the line above. Positive balance = party owes Nalanda Enterprises.</div></div>';
  return h;
}
function khataWaText(p){
  var k=S.d.cash_khata,t='*Nalanda Enterprises* - Cash khata reminder\nParty: *'+p.name+'*\nBalance as on '+dd(k.today||'')+': *'+inr(p.outstanding)+'*\n';
  var pend=khataPending(p).slice(0,12);
  if(pend.length){t+='\nPending:\n';pend.forEach(function(b){t+='- '+b.no+(b.dt?' ('+dd(b.dt)+')':'')+': '+inr(b.open)+(b.age!=null?' - '+b.age+' days':'')+'\n';});}
  return t+'\nKindly arrange the payment. Thank you.';
}
function khataPdf(p){
  var k=S.d.cash_khata,doc=new PdfDoc(),lines=p.lines||[];doc.foot='Updated '+(k.generated_at?new Date(k.generated_at).toLocaleString('en-IN'):'');
  doc.text(doc.M,doc.y-16,'Nalanda Enterprises',16,1);doc.y-=20;doc.para('Cash khata statement - '+dd(k.today||''),9,0,0.35);
  doc.y-=4;doc.para(p.name,13,1);doc.para('Cash account'+(p.city?'   '+p.city:'')+(p.phone?'   Phone: '+p.phone:''),9,0,0.35);
  doc.para('Balance due (Rs.): '+pdfInr(p.outstanding)+'     Opening (Rs.): '+pdfInr(p.opening)+'     Cash sales (Rs.): '+pdfInr(p.total_sales)+'     Received (Rs.): '+pdfInr(p.total_received),9.5,1);doc.y-=4;
  var pend=khataPending(p);
  if(pend.length){doc.para('Pending (oldest first)',10,1);var rows=pend.map(function(b){return{c:[b.no,b.dt?dd(b.dt):'',pdfInr(b.orig),pdfInr(b.open),b.older?'older':(b.age!=null?b.age+' days':'')],bold:b.older?1:0};});
    rows.push({c:['Total pending','','',pdfInr(p.outstanding),''],bold:1,bg:'0.92 0.96 0.94'});
    doc.table([{h:'Invoice',w:150},{h:'Date',w:70},{h:'Bill amount',w:90,a:'r'},{h:'Pending (Rs.)',w:90,a:'r'},{h:'Days',w:80,a:'r'}],rows,8.5);}
  var dr=0,cr=0;lines.forEach(function(l){dr+=l.debit||0;cr+=l.credit||0;});
  doc.para('Cash ledger',10,1);
  var lr=lines.map(function(l){return[dd(l.date||''),l.type+(l.mode?' ('+l.mode+')':'')+(l.note?' - '+l.note:''),l.ref||'',l.debit?pdfInr(l.debit):'',l.credit?pdfInr(l.credit):'',pdfInr(l.balance)];});
  lr.push({c:['','Closing balance','',pdfInr(dr),pdfInr(cr),pdfInr(p.outstanding)],bold:1,bg:'0.92 0.96 0.94'});
  doc.table([{h:'Date',w:48},{h:'Particulars',w:200},{h:'Ref',w:80},{h:'Debit',w:62,a:'r'},{h:'Credit',w:62,a:'r'},{h:'Balance',w:70,a:'r'}],lr,7.5);
  doc.para('Debit = cash sale / opening, Credit = payment / credit note. Positive balance = amount due to Nalanda Enterprises.',7.5,0,0.4);
  return doc.blob();
}
function bindKhataParty(p){
  document.getElementById('back').onclick=function(){S.ck=null;S.tab='cash';render();window.scrollTo(0,S.retY||0);};
  document.getElementById('wa').onclick=function(){var ph=(p.phone||'').replace(/\D/g,'');if(ph.length===10)ph='91'+ph;window.open('https://wa.me/'+ph+'?text='+encodeURIComponent(khataWaText(p)),'_blank');};
  var pn='CashKhata_'+fname(p.name)+'_'+(S.d.cash_khata.today||'').replace(/-/g,'')+'.pdf';
  document.getElementById('shr').onclick=function(){deliver(khataPdf(p),pn,'Cash khata - '+p.name);};
  document.getElementById('prn').onclick=function(){dlBlob(khataPdf(p),pn);};
}
/* ------------------------------------------------------------- STATEMENT */
function statementRows(p){
  var from=+S.from,to=+S.to,sq=S.sq.toLowerCase(),rows=[],open=p.open,i;
  for(i=0;i<p.st.length;i++){var r=p.st[i];if(r[0]<from){open=r[5];continue;}if(r[0]>to)break;
    if(S.type&&r[1]!==S.type)continue;if(sq&&(String(r[2]).toLowerCase().indexOf(sq)<0&&String(r[6]||'').toLowerCase().indexOf(sq)<0))continue;rows.push(r);}
  return{open:open,rows:rows};
}
function statementView(p){
  var d=S.d,sr=statementRows(p),types={};p.st.forEach(function(r){types[r[1]]=1;});
  var dr=0,cr=0;sr.rows.forEach(function(r){dr+=r[3];cr+=r[4];});
  var ob=p.bills.slice().sort(function(a,b){return b[4]-a[4];});
  var h='<div class="stmt"><div class="noprint row"><button class="btn o" id="back">&larr; Back</button></div>';
  h+='<div class="printhead"><h2 style="margin:0">Nalanda Enterprises</h2><div><b>'+esc(p.n)+'</b></div><div>Statement of account &middot; period '+dstr(S.from)+' to '+dstr(S.to)+'</div></div>';
  h+='<div class="card"><div class="name" style="font-size:18px">'+esc(p.n)+'</div><div class="sub">'+esc(p.city||'')+(p.ph?' &middot; '+esc(p.ph):'')+(d.meta.role==='admin'?' &middot; '+esc(p.sp.join(', ')):'')+'</div>'+
     '<div class="grid" style="margin-top:8px"><div class="kpi"><div class="l">'+(p.bal<=-0.5?'Payable (we owe)':'Outstanding')+'</div><div class="v">'+inr(Math.abs(p.bal))+'</div></div><div class="kpi red"><div class="l">Oldest pending</div><div class="v">'+(p.bal>0.5&&p.age!=null?p.age+' days':(p.older>0?'older':'-'))+'</div></div><div class="kpi"><div class="l">Pending over 30 days</div><div class="v">'+inr(over(p,30))+'</div></div><div class="kpi"><div class="l">Last payment</div><div class="v" style="font-size:16px">'+(p.lr?dd(p.lr)+'<br><span class="sub">'+inr(p.lra)+'</span>':'-')+'</div></div></div>'+
     '<div class="row noprint">'+(p.ph?'<a class="btn sm" href="tel:'+esc(p.ph)+'">Call</a>':'')+'<button class="btn sm w" id="wa">WhatsApp reminder</button><button class="btn sm" id="shr">Share PDF</button><button class="btn sm o" id="prn">Download PDF</button><button class="btn sm" onclick="window.print()">Print</button></div></div>';
  if(p.bal>0.5){h+='<div class="card"><h3>Pending invoices (oldest first)</h3><div class="wrap"><table><tr><th>Invoice</th><th>Bill date</th><th class="r">Bill amount</th><th class="r">Pending</th><th>Days since bill</th><th>Overdue (after 30-day credit)</th></tr>'+
     ob.map(function(b){return'<tr class="o'+ageCls(b[4])+'"><td>'+esc(b[0])+'</td><td>'+dd(b[1])+'</td><td class="r">'+inr(b[2])+'</td><td class="r"><b>'+inr(b[3])+'</b></td><td>'+ageBadge(b[4])+'</td><td>'+(b[4]>30?'<span class="badge a2">'+(b[4]-30)+' days</span>':'<span class="sub">not yet due</span>')+'</td></tr>';}).join('')+
     (p.older>0?'<tr class="o3"><td colspan="3">Opening / older balance (bills before the history window)</td><td class="r"><b>'+inr(p.older)+'</b></td><td><span class="badge a3">older</span></td></tr>':'')+'</table></div></div>';}
  h+='<div class="card ledger-card"><h3>Ledger statement</h3><div class="row noprint"><button class="btn sm o" id="pl">Print ledger only</button><button class="btn sm" id="pf">Print full statement</button></div><div class="row noprint"><label class="sub">From <input type="date" id="df" value="'+isoDate(S.from)+'" min="2025-04-01"></label><label class="sub">To <input type="date" id="dt" value="'+isoDate(S.to)+'"></label><select id="pr"><option value="">Period...</option><option value="1">Last 1 month</option><option value="3">Last 3 months</option><option value="6">Last 6 months</option><option value="12">Last 12 months</option><option value="fy">From master date</option><option value="all">All since start</option></select><select id="ty"><option value="">All entries</option>'+Object.keys(types).map(function(t){return'<option '+(S.type===t?'selected':'')+'>'+esc(t)+'</option>';}).join('')+'</select><input class="s" id="sq" placeholder="Search invoice / narration" value="'+esc(S.sq)+'"></div>'+
     '<div class="sub">Period '+dstr(S.from)+' to '+dstr(S.to)+' &middot; '+sr.rows.length+' entries</div><div class="wrap"><table class="nosort"><tr><th>Date</th><th>Type</th><th>No</th><th class="r">Debit</th><th class="r">Credit</th><th class="r">Balance</th></tr>'+
     '<tr><td colspan="5"><b>Opening balance</b></td><td class="r"><b>'+inr(sr.open)+'</b></td></tr>'+
     sr.rows.map(function(r){var pdx=r[0]>iso(S.d.meta.today)?' <span class="pill">post-dated</span>':'';return'<tr><td>'+dstr(r[0])+'</td><td>'+esc(r[1])+pdx+(r[6]?'<div class="sub">'+esc(r[6])+'</div>':'')+'</td><td>'+esc(r[2])+'</td><td class="r">'+(r[3]?inr(r[3]):'')+'</td><td class="r">'+(r[4]?inr(r[4]):'')+'</td><td class="r">'+inr(r[5])+'</td></tr>';}).join('')+
     '<tr><td colspan="3"><b>Total</b></td><td class="r"><b>'+inr(dr)+'</b></td><td class="r"><b>'+inr(cr)+'</b></td><td class="r"><b>'+inr(sr.rows.length?sr.rows[sr.rows.length-1][5]:sr.open)+'</b></td></tr></table></div><div class="sub">Debit = sale / charge, Credit = payment / credit note. Positive balance = dealer owes us. Updated '+esc(d.meta.updated)+'.</div></div>';
  return h+'</div>';
}
function isoDate(s){s=String(s);return s.slice(0,4)+'-'+s.slice(4,6)+'-'+s.slice(6,8);}
function waText(p){
  var t='*Nalanda Enterprises* - Statement reminder\nParty: *'+p.n+'*\nOutstanding as on '+dstr(iso(S.d.meta.today))+': *'+inr(p.bal)+'*\n';
  var ob=p.bills.slice().sort(function(a,b){return b[4]-a[4];}).slice(0,12);
  if(ob.length){t+='\nPending invoices:\n';ob.forEach(function(b){t+='- '+b[0]+' ('+dd(b[1])+'): '+inr(b[3])+' - '+b[4]+' days\n';});}
  if(p.older>0)t+='- Older/opening balance: '+inr(p.older)+'\n';
  return t+'\nKindly arrange the payment. Thank you.';
}
function bindStatement(){
  var p=byId(S.pid);
  document.getElementById('back').onclick=function(){S.pid=null;render();window.scrollTo(0,S.retY||0);};
  document.getElementById('df').onchange=function(){S.from=iso(this.value)||masterFrom();render();};
  document.getElementById('dt').onchange=function(){S.to=iso(this.value)||String(S.d.meta.maxdate);render();};
  document.getElementById('ty').onchange=function(){S.type=this.value;render();};
  document.getElementById('pr').onchange=function(){
    var v=this.value; if(!v)return;
    var from;
    if(v==='all')from='20250401';
    else if(v==='fy')from=masterFrom();
    else{var t=new Date(String(S.d.meta.today)+'T00:00:00');t.setMonth(t.getMonth()-(+v));from=String(t.getFullYear())+('0'+(t.getMonth()+1)).slice(-2)+('0'+t.getDate()).slice(-2);if(from<masterFrom())from=masterFrom();}
    S.from=from; S.to=String(S.d.meta.maxdate); render();
  };
  var sq=document.getElementById('sq');sq.oninput=function(){S.sq=sq.value;var pos=sq.selectionStart;render();var n=document.getElementById('sq');n.focus();n.setSelectionRange(pos,pos);};
  document.getElementById('wa').onclick=function(){var ph=(p.ph||'').replace(/\D/g,'');if(ph.length===10)ph='91'+ph;window.open('https://wa.me/'+ph+'?text='+encodeURIComponent(waText(p)),'_blank');};
  var pn='Statement_'+fname(p.n)+'_'+iso(S.d.meta.today)+'.pdf';
  document.getElementById('shr').onclick=function(){deliver(statementPdf(p),pn,'Statement - '+p.n);};
  document.getElementById('prn').onclick=function(){dlBlob(statementPdf(p),pn);};
  document.getElementById('pl').onclick=function(){printMode('print-ledger-only');};
  document.getElementById('pf').onclick=function(){printMode('print-full');};
}
function printMode(m){document.body.classList.add(m);window.addEventListener('afterprint',function f(){document.body.classList.remove(m);window.removeEventListener('afterprint',f);});window.print();}
/* ------------------------------------------------------------- ROUTES / CITIES */
function routesView(){
  var m={};P().filter(spOnly).forEach(function(p){var c=cityOf(p),x=(m[c]=m[c]||{c:c,n:0,o:0,o30:0,coll:0,sale:0});x.n++;x.o+=Math.max(0,p.bal);x.o30+=over(p,30);x.coll+=p.mc[p.mc.length-1]||0;x.sale+=p.ms[p.ms.length-1]||0;});
  var rs=Object.keys(m).map(function(k){return m[k];}).sort(function(a,b){return a.c==='Not set'?1:b.c==='Not set'?-1:b.o-a.o;});
  var sm=function(f){return rs.reduce(function(s,x){return s+x[f];},0);};
  var h='<div class="card"><div class="row">'+spSelect()+'</div><h3>Route / city wise - outstanding</h3><div class="sub">Tap a city to see only its dealers.</div><div class="wrap"><table><tr><th>City / route</th><th class="r">Dealers</th><th class="r">Outstanding</th><th class="r">Over 30d</th><th class="r">Collected</th><th class="r">Sales</th></tr>'+
    rs.map(function(x){return'<tr class="click" onclick="window.__city(\''+esc(x.c).replace(/'/g,"\\'")+'\')"><td class="name">'+esc(x.c)+'</td><td class="r">'+x.n+'</td><td class="r"><b>'+inr(x.o)+'</b></td><td class="r">'+inr(x.o30)+'</td><td class="r">'+inr(x.coll)+'</td><td class="r">'+inr(x.sale)+'</td></tr>';}).join('')+
    '<tr><td><b>Total</b></td><td class="r">'+sm('n')+'</td><td class="r"><b>'+inr(sm('o'))+'</b></td><td class="r">'+inr(sm('o30'))+'</td><td class="r">'+inr(sm('coll'))+'</td><td class="r">'+inr(sm('sale'))+'</td></tr></table></div></div>';
  return h;
}
window.__city=function(c){S.city=c;S.tab='parties';S.sort='out';render();};
/* ------------------------------------------------------------- PDF (built on the phone, no internet needed) */
var HW=[278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584];
function pdfClean(s){return String(s==null?'':s).replace(/\u20B9/g,'Rs.').replace(/[\u2013\u2014]/g,'-').replace(/&amp;/g,'&').replace(/[^\x20-\x7E]/g,'?');}
function tw(s,sz,b){var w=0;for(var i=0;i<s.length;i++){var c=s.charCodeAt(i)-32;w+=(HW[c]||556);}return w*sz/1000*(b?1.07:1);}
function fit(s,w,sz,b){s=pdfClean(s);if(tw(s,sz,b)<=w)return s;while(s.length>1&&tw(s+'..',sz,b)>w)s=s.slice(0,-1);return s+'..';}
function pdfEsc(s){return s.replace(/\\/g,'\\\\').replace(/\(/g,'\\(').replace(/\)/g,'\\)');}
function PdfDoc(){this.pages=[];this.cur=null;this.y=0;this.W=595;this.H=842;this.M=28;this.newPage();}
PdfDoc.prototype.newPage=function(){this.cur=[];this.pages.push(this.cur);this.y=this.H-this.M;};
PdfDoc.prototype.text=function(x,y,s,sz,b,gray){s=pdfEsc(pdfClean(s));this.cur.push((gray!=null?gray+' g ':'0 g ')+'BT /'+(b?'F2':'F1')+' '+sz+' Tf '+x.toFixed(1)+' '+y.toFixed(1)+' Td ('+s+') Tj ET');};
PdfDoc.prototype.rect=function(x,y,w,h,rgb){this.cur.push(rgb+' rg '+x.toFixed(1)+' '+y.toFixed(1)+' '+w.toFixed(1)+' '+h.toFixed(1)+' re f');};
PdfDoc.prototype.line=function(x1,y1,x2,y2){this.cur.push('0.75 G 0.4 w '+x1.toFixed(1)+' '+y1.toFixed(1)+' m '+x2.toFixed(1)+' '+y2.toFixed(1)+' l S');};
PdfDoc.prototype.need=function(h){if(this.y-h<this.M+14)this.newPage();};
PdfDoc.prototype.para=function(s,sz,b,gray){this.need(sz+6);this.text(this.M,this.y-sz,s,sz,b,gray);this.y-=sz+5;};
/* cols: [{h,w,a:'l'|'r'}]; rows: arrays of strings or {c:[..],bold:1,fill:'r g b'} */
PdfDoc.prototype.table=function(cols,rows,sz){sz=sz||8;var self=this,rh=sz+5,tot=cols.reduce(function(s,c){return s+c.w;},0),k=(this.W-2*this.M)/tot;
  function head(){self.need(rh*2);self.rect(self.M,self.y-rh,self.W-2*self.M,rh,'0.043 0.365 0.231');var x=self.M;cols.forEach(function(c){var w=c.w*k,t=fit(c.h,w-4,sz,1);self.cur.push('1 g BT /F2 '+sz+' Tf '+(c.a==='r'?(x+w-2-tw(t,sz,1)):(x+2)).toFixed(1)+' '+(self.y-rh+3).toFixed(1)+' Td ('+pdfEsc(t)+') Tj ET');x+=w;});self.y-=rh;}
  head();
  rows.forEach(function(r){var cells=r.c||r;if(self.y-rh<self.M+14){self.newPage();head();}
    if(r.bg)self.rect(self.M,self.y-rh,self.W-2*self.M,rh,r.bg);
    var x=self.M;cols.forEach(function(c,i){var w=c.w*k,t=fit(cells[i]==null?'':cells[i],w-4,sz,r.bold);if(t){self.text(c.a==='r'?(x+w-2-tw(t,sz,r.bold)):(x+2),self.y-rh+3,t,sz,r.bold);}x+=w;});
    self.line(self.M,self.y-rh,self.W-self.M,self.y-rh);self.y-=rh;});
  this.y-=8;};
PdfDoc.prototype.blob=function(){
  var objs=[],self=this;function add(s){objs.push(s);return objs.length;}
  add('<< /Type /Catalog /Pages 2 0 R >>');add('PAGES');
  var f1=add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'),f2=add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  var kids=[],n=this.pages.length;
  this.pages.forEach(function(pg,i){var foot='0.4 g BT /F1 7 Tf '+self.M+' 16 Td (Nalanda Enterprises - page '+(i+1)+' of '+n+(self.foot?' - '+pdfEsc(pdfClean(self.foot)):'')+') Tj ET';var st=pg.join('\n')+'\n'+foot;var c=add('<< /Length '+st.length+' >>\nstream\n'+st+'\nendstream');kids.push(add('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+self.W+' '+self.H+'] /Resources << /Font << /F1 '+f1+' 0 R /F2 '+f2+' 0 R >> >> /Contents '+c+' 0 R >>'));});
  objs[1]='<< /Type /Pages /Count '+n+' /Kids ['+kids.map(function(k){return k+' 0 R';}).join(' ')+'] >>';
  var out='%PDF-1.4\n',off=[];objs.forEach(function(o,i){off.push(out.length);out+=(i+1)+' 0 obj\n'+o+'\nendobj\n';});
  var xr=out.length;out+='xref\n0 '+(objs.length+1)+'\n0000000000 65535 f \n'+off.map(function(o){return('0000000000'+o).slice(-10)+' 00000 n \n';}).join('')+'trailer\n<< /Size '+(objs.length+1)+' /Root 1 0 R >>\nstartxref\n'+xr+'\n%%EOF';
  var u=new Uint8Array(out.length);for(var i=0;i<out.length;i++)u[i]=out.charCodeAt(i)&255;return new Blob([u],{type:'application/pdf'});};
function pdfInr(n){return inr(n).replace('\u20B9','');}
function statementPdf(p){
  var d=S.d,sr=statementRows(p),doc=new PdfDoc();doc.foot='Updated '+d.meta.updated;
  doc.text(doc.M,doc.y-16,'Nalanda Enterprises',16,1);doc.y-=20;doc.para('Statement of account - '+dstr(iso(d.meta.today)),9,0,0.35);
  doc.y-=4;doc.para(p.n,13,1);doc.para((p.city||'')+(p.ph?'   Phone: '+p.ph:''),9,0,0.35);
  doc.para('Outstanding (Rs.): '+pdfInr(p.bal)+'     Oldest pending: '+(p.bal>0.5&&p.age!=null?p.age+' days':(p.older>0?'older':'-'))+'     Over 30 days (Rs.): '+pdfInr(over(p,30)),9.5,1);doc.y-=4;
  if(p.bal>0.5){doc.para('Pending invoices (oldest first)',10,1);var ob=p.bills.slice().sort(function(a,b){return b[4]-a[4];});
    var rows=ob.map(function(b){return[b[0],dd(b[1]),pdfInr(b[2]),pdfInr(b[3]),b[4]+' days'];});if(p.older>0)rows.push({c:['Opening / older balance','','',pdfInr(p.older),'older'],bold:1});
    rows.push({c:['Total pending','','',pdfInr(p.bal),''],bold:1,bg:'0.92 0.96 0.94'});
    doc.table([{h:'Invoice',w:150},{h:'Date',w:70},{h:'Bill amount',w:90,a:'r'},{h:'Pending (Rs.)',w:90,a:'r'},{h:'Days overdue',w:80,a:'r'}],rows,8.5);}
  var dr=0,cr=0;sr.rows.forEach(function(r){dr+=r[3];cr+=r[4];});
  doc.para('Ledger statement: '+dstr(S.from)+' to '+dstr(S.to)+(S.type?' ('+S.type+' only)':''),10,1);
  var lr=[{c:['','Opening balance','','','',pdfInr(sr.open)],bold:1}];
  sr.rows.forEach(function(r){lr.push([dstr(r[0]),r[1]+(r[6]?' - '+r[6]:''),r[2],r[3]?pdfInr(r[3]):'',r[4]?pdfInr(r[4]):'',pdfInr(r[5])]);});
  lr.push({c:['','Total','',pdfInr(dr),pdfInr(cr),pdfInr(sr.rows.length?sr.rows[sr.rows.length-1][5]:sr.open)],bold:1,bg:'0.92 0.96 0.94'});
  doc.table([{h:'Date',w:48},{h:'Particulars',w:200},{h:'No',w:80},{h:'Debit',w:62,a:'r'},{h:'Credit',w:62,a:'r'},{h:'Balance',w:70,a:'r'}],lr,7.5);
  doc.para('Debit = sale / charge, Credit = payment / credit note. Positive balance = amount due to Nalanda Enterprises.',7.5,0,0.4);
  return doc.blob();
}
function listPdf(){
  var q=S.q.toLowerCase(),list=P().filter(spOK).filter(function(p){return!q||p.n.toLowerCase().indexOf(q)>=0||(p.city||'').toLowerCase().indexOf(q)>=0;}).filter(function(p){return p.bal>0.5;});
  list.sort(function(a,b){var x=cityOf(a),y=cityOf(b);if(x!==y)return x==='Not set'?1:y==='Not set'?-1:x.localeCompare(y);return b.bal-a.bal;});
  var doc=new PdfDoc(),d=S.d;doc.foot='Updated '+d.meta.updated;
  doc.text(doc.M,doc.y-16,'Nalanda Enterprises',16,1);doc.y-=20;
  doc.para('Outstanding list - '+(S.spf||d.meta.name)+(S.city?' - '+S.city:' - all routes')+' - as on '+dstr(iso(d.meta.today)),9.5,1);doc.y-=2;
  var rows=[],cc=null,sub=0,tot=0;
  function flush(){if(cc!==null)rows.push({c:['Total '+cc,'','',pdfInr(sub),''],bold:1,bg:'0.92 0.96 0.94'});}
  list.forEach(function(p){var c=cityOf(p);if(c!==cc){flush();cc=c;sub=0;}sub+=p.bal;tot+=p.bal;rows.push([p.n,c,p.ph||'',pdfInr(p.bal),p.age!=null?p.age+' d':'-']);});
  flush();rows.push({c:['GRAND TOTAL ('+list.length+' parties)','','',pdfInr(tot),''],bold:1,bg:'0.85 0.93 0.89'});
  doc.table([{h:'Party',w:210},{h:'City',w:80},{h:'Phone',w:80},{h:'Outstanding (Rs.)',w:90,a:'r'},{h:'Oldest',w:50,a:'r'}],rows,8);
  return doc.blob();
}
function dlBlob(blob,name){var a=document.createElement('a'),u=URL.createObjectURL(blob);a.href=u;a.download=name;document.body.appendChild(a);a.click();setTimeout(function(){URL.revokeObjectURL(u);a.remove();},4000);}
function deliver(blob,name,title){
  var f=null;try{f=new File([blob],name,{type:'application/pdf'});}catch(e){}
  if(f&&navigator.canShare&&navigator.canShare({files:[f]})){navigator.share({files:[f],title:title,text:title}).catch(function(){});return;}
  dlBlob(blob,name);
}
function fname(s){return String(s).replace(/[^A-Za-z0-9]+/g,'_').replace(/^_|_$/g,'').slice(0,50)||'statement';}
function shareListPdf(){deliver(listPdf(),'Outstanding_'+fname(S.city||S.spf||'all')+'_'+iso(S.d.meta.today)+'.pdf','Outstanding list - '+(S.city||'all routes'));}
/* ------------------------------------------------------------- SCHEME / INCENTIVE */
function schemeView(){
  var d=S.d,sc=d.scheme;if(!sc)return'<div class="card">No scheme running.</div>';
  var names=Object.keys(sc.persons);if(!names.length)return'<div class="card">No scheme data for you yet.</div>';
  if(!S.scp||names.indexOf(S.scp)<0)S.scp=names[0];
  var r=sc.persons[S.scp],adm=d.meta.role==='admin',h='';
  var kp=adm?((d.sps||[]).filter(function(x){return x.name===S.scp})[0]||{}):d.kpi;
  var pc=function(a,b){return b?Math.round(100*a/b):0;};
  var bar=function(a,b){var p=b?Math.min(100,100*a/b):0;return'<div class="bar"><i style="width:'+p+'%"></i></div>';};
  h+='<div class="card"><div class="row">'+(adm?'<select id="scp">'+names.map(function(n){return'<option '+(n===S.scp?'selected':'')+'>'+esc(n)+'</option>';}).join('')+'</select>':'')+'</div><h3>'+esc(sc.name)+' ('+dd(sc.from)+' to '+dd(sc.to)+')</h3><div class="sub">Updated '+esc(sc.updated)+' &middot; refreshed 4 times a day from invoices (net of credit notes)</div></div>';
  h+='<div class="grid"><div class="card kpi"><div class="l">Sales target</div><div class="v">'+lk(kp.sales||0)+'</div><div class="l">of '+lk(r.sales_target||kp.starget||0)+' ('+pc(kp.sales||0,r.sales_target||kp.starget)+'%)</div>'+bar(kp.sales||0,r.sales_target||kp.starget)+'</div>'+
     '<div class="card kpi red"><div class="l">Sales short by</div><div class="v">'+(Math.max(0,(r.sales_target||kp.starget||0)-(kp.sales||0))>0?lk(Math.max(0,(r.sales_target||kp.starget||0)-(kp.sales||0))):'Target done')+'</div><div class="l">to reach the sales target</div></div>'+
     '<div class="card kpi"><div class="l">Incentive earned so far</div><div class="v">'+inr(r.total_earned)+'</div><div class="l">of '+(r.has_targets?'up to '+inr(r.total_max):'max - item targets awaited')+'</div></div></div>';
  if(!r.has_targets)h+='<div class="card tips"><p><b>Item targets for '+esc(r.person)+' are being added.</b> Until then you can see the units you have sold of every scheme item and the per-unit rates. Earnings show as soon as targets are loaded.</p></div>';
  h+='<div class="card"><h3>Money on the table</h3><div class="wrap"><table><tr><th>Incentive</th><th class="r">Maximum</th><th class="r">Earned</th></tr>'+
     '<tr><td>A. Focus Model (needs 60% overall to unlock)</td><td class="r">'+inr(r.A.max)+'</td><td class="r"><b>'+inr(r.A.earned)+'</b></td></tr>'+
     '<tr><td>B. Focus Items (every item target must be met)</td><td class="r">'+inr(r.B.max)+'</td><td class="r"><b>'+inr(r.B.earned)+'</b></td></tr>'+
     '<tr><td>C. Per-unit incentive (60% of item target, min billing price)</td><td class="r">'+(r.has_targets?inr(r.C.max):'-')+'</td><td class="r"><b>'+inr(r.C.earned)+'</b></td></tr>'+
     '<tr><td><b>Total</b></td><td class="r"><b>'+inr(r.total_max)+'</b></td><td class="r"><b>'+inr(r.total_earned)+'</b></td></tr></table></div></div>';
  var tdy=function(n){return n>0?' <span class="pill">+'+n+' today</span>':'';};
  h+='<div class="card"><h3>A. Focus Model - '+inr(r.A.max)+' (10 items x '+inr(r.A.per_item)+', pro-rata; paid only if overall is 60% or more)</h3><div class="sub">Overall now: <b>'+(r.A.overall==null?'-':Math.round(100*r.A.overall)+'%')+'</b> '+(r.A.unlocked?'<span class="badge a0">UNLOCKED</span>':'<span class="badge a2">below 60% - not paid yet</span>')+'</div><div class="wrap"><table><tr><th>Model</th><th class="r">Target</th><th class="r">Sold</th><th class="r">Pending</th><th class="r">%</th><th class="r">Earned</th></tr>'+
    r.A.items.map(function(x){return'<tr><td>'+esc(x.label)+tdy(x.today)+'</td><td class="r">'+(x.target==null?'-':x.target)+'</td><td class="r"><b>'+x.sold+'</b></td><td class="r">'+(x.pending==null?'-':x.pending)+'</td><td class="r">'+(x.pct==null?'-':Math.round(100*x.pct)+'%')+'</td><td class="r">'+inr(x.earned)+'</td></tr>';}).join('')+'<tr><td colspan="5"><b>Earned</b></td><td class="r"><b>'+inr(r.A.earned)+'</b></td></tr></table></div></div>';
  h+='<div class="card"><h3>B. Focus Items - '+inr(r.B.max)+' (every item target must be met)</h3><div class="sub"><b>'+r.B.done+' of '+r.B.total+'</b> items complete. <span class="badge a3">STOCK CLEARANCE</span> = the 7 new items.</div><div class="wrap"><table><tr><th>Item</th><th class="r">Target</th><th class="r">Sold</th><th class="r">Pending</th><th></th></tr>'+
    r.B.items.map(function(x){return'<tr><td>'+esc(x.label)+(x.clear?' <span class="badge a3">STOCK CLEARANCE</span>':'')+tdy(x.today)+'</td><td class="r">'+(x.target==null?'-':x.target)+'</td><td class="r"><b>'+x.sold+'</b></td><td class="r">'+(x.pending==null?'-':x.pending)+'</td><td>'+(x.done?'<span class="badge a0">done</span>':'')+'</td></tr>';}).join('')+'</table></div></div>';
  h+='<div class="card"><h3>C. Per-unit incentive - on top of A and B</h3><div class="sub">Rate is paid per unit billed at or above the minimum price (incl. GST), only after you sell 60% of the item target. Units billed below the minimum earn nothing.</div><div class="wrap"><table><tr><th>Item</th><th class="r">Rs/unit</th><th class="r">Min price</th><th class="r">Target</th><th class="r">Unlock at</th><th class="r">Sold</th><th class="r">At/above min</th><th>Status</th><th class="r">Earned</th></tr>'+
    r.C.items.map(function(x){var st=x.target==null?'<span class="sub">target awaited</span>':x.eligible?'<span class="badge a0">earning</span>':'<span class="badge a1">sell '+x.to_unlock+' more to unlock</span>';return'<tr><td>'+esc(x.label)+tdy(x.today)+'</td><td class="r">'+inr(x.rate)+'</td><td class="r">'+(x.min?inr(x.min):'any')+'</td><td class="r">'+(x.target==null?'-':x.target)+'</td><td class="r">'+(x.need==null?'-':x.need)+'</td><td class="r"><b>'+x.sold+'</b></td><td class="r">'+x.qual+(x.below?' <span class="sub">('+x.below+' below min)</span>':'')+'</td><td>'+st+'</td><td class="r"><b>'+inr(x.earned)+'</b></td></tr>';}).join('')+'<tr><td colspan="8"><b>Earned</b></td><td class="r"><b>'+inr(r.C.earned)+'</b></td></tr></table></div></div>';
  return h;
}
window.addEventListener('hashchange',function(){if(/k=/.test(location.hash))boot();});
if('serviceWorker' in navigator){var _rl=false;navigator.serviceWorker.addEventListener('controllerchange',function(){if(_rl||!navigator.serviceWorker.controller)return;_rl=true;});}
boot();
})();
