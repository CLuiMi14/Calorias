/* Mis Calorías — PWA sin build. Datos solo en el teléfono (localStorage + IndexedDB para fotos). */
const KEY='calorias:data';
const MEALS=['Desayuno','Almuerzo','Once','Cena','Colación'];
const OBJ=['Bajar','Mantener','Subir'];
const ACT=[['Sedentario (poco ejercicio)',1.2],['Ligero (1–3 días por semana)',1.375],['Moderado (3–5 días)',1.55],['Alto (6–7 días)',1.725]];
const DB={cur:[],off:[],usda:[],curW:[],offW:[],usdaW:[]};
const $=s=>document.querySelector(s);
const F=n=>Math.round(n).toLocaleString('es-CL');
const F1=n=>String(Math.round(n*10)/10).replace('.',',');
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const TODAY=iso(new Date());
/* ===== Seguridad: validación de datos (v1.1) ===== */
const VER='1.2',RE_DATE=/^\d{4}-\d{2}-\d{2}$/,RE_PH=/^p\d{1,12}$/,RE_KEY=/^[comu]:\d{1,9}$/,RE_IMG=/^data:image\/(png|jpe?g|webp);base64,[A-Za-z0-9+\/=]+$/;
function nm(v,d){v=(v===null||v===''||typeof v==='object'||typeof v==='boolean')?NaN:+v;return Number.isFinite(v)?v:(d||0)}
function tx(v,n){return String(v==null?'':v).slice(0,n||120)}
function pidOk(v){return typeof v==='string'&&RE_PH.test(v)?v:null}
function cleanData(j){
 if(!j||typeof j!=='object'||Array.isArray(j))throw new Error('datos');
 const arr=v=>Array.isArray(v)?v:[],ob=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
 const P=ob(j.profile),o={profile:{sex:P.sex==='F'?'F':'M',age:nm(P.age),h:nm(P.h),w:nm(P.w),act:nm(P.act,1.375),src:tx(P.src,80)},goal:OBJ.includes(j.goal)?j.goal:'Mantener',entries:[],preps:[],mine:[],favs:[],recents:[],lastBackup:nm(j.lastBackup),seenIntro:!!j.seenIntro,nid:1};
 let mx=0;const id=v=>{v=Math.trunc(nm(v));if(v>mx)mx=v;return v};
 const mac=x=>({k:nm(x.k),p:nm(x.p),c:nm(x.c),fa:nm(x.fa),fi:nm(x.fi)});
 for(const e0 of arr(j.entries)){const e=ob(e0);if(!RE_DATE.test(e.date))continue;
  const r={id:id(e.id),date:e.date,meal:MEALS.includes(e.meal)?e.meal:'Colación',name:tx(e.name),desc:tx(e.desc),g:nm(e.g),...mac(e)};
  if(e.per&&typeof e.per==='object')r.per=mac(e.per);
  if(e.prepId!=null)r.prepId=id(e.prepId);
  const ph=pidOk(e.photo);if(ph)r.photo=ph;o.entries.push(r)}
 for(const q of arr(j.preps)){const p=ob(q),t=ob(p.tot);
  o.preps.push({id:id(p.id),name:tx(p.name),ver:Math.trunc(nm(p.ver,1)),
   ings:arr(p.ings).map(i0=>{const i=ob(i0);return{key:RE_KEY.test(i.key)?i.key:'',name:tx(i.name),lab:i.lab==null?null:tx(i.lab,40),s:Math.trunc(nm(i.s)),g:nm(i.g),...mac(i),multi:!!i.multi}}),
   tot:{...mac(t),w:nm(t.w)},remaining:Math.min(1,Math.max(0,nm(p.remaining))),photo:pidOk(p.photo),date:RE_DATE.test(p.date)?p.date:TODAY})}
 for(const m0 of arr(j.mine)){const m=ob(m0);o.mine.push({id:id(m.id),code:String(m.code||'').replace(/\D/g,'').slice(0,14),name:tx(m.name,80),k:nm(m.k),p:nm(m.p),c:nm(m.c),fa:nm(m.fa),por:nm(m.por)})}
 o.favs=arr(j.favs).filter(k=>RE_KEY.test(k)).slice(0,500);o.recents=arr(j.recents).filter(k=>RE_KEY.test(k)).slice(0,8);
 o.nid=Math.max(nm(j.nid,1),mx);return o}
const norm=s=>(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
const MSEC=864e5;

/* ===== Estado persistente ===== */
let D={profile:{sex:'M',age:0,h:0,w:0,act:1.375,src:''},goal:'Mantener',entries:[],preps:[],mine:[],favs:[],recents:[],lastBackup:0,seenIntro:false,nid:1};
let _bad=false;
try{const raw=localStorage.getItem(KEY);if(raw){let j=null;try{j=JSON.parse(raw)}catch(e){}
 if(j){try{D=cleanData(j)}catch(e){j=null}}
 if(!j){localStorage.setItem(KEY+'-danado',raw);_bad=true}}}catch(e){}
function save(){try{localStorage.setItem(KEY,JSON.stringify(D))}catch(e){toast('No pude guardar: el teléfono no tiene espacio o bloqueó el almacenamiento.')}}
const nid=()=>{D.nid++;return D.nid};
const S={tab:'hoy',date:TODAY,selDate:TODAY,mon:{y:+TODAY.slice(0,4),m:+TODAY.slice(5,7)-1},
 add:{key:null,s:0,g:100,meal:defMeal()},b:{name:'',ings:[],photo:null,frac:'0.25',custom:100,meal:defMeal(),from:null}};
function defMeal(){const h=new Date().getHours();return h<11?'Desayuno':h<16?'Almuerzo':h<19?'Once':'Cena'}

/* ===== Fotos (IndexedDB) ===== */
const idb=()=>new Promise((res,rej)=>{const r=indexedDB.open('calorias-photos',1);r.onupgradeneeded=()=>r.result.createObjectStore('p');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});
async function phPut(id,url){if(!RE_PH.test(id)||!RE_IMG.test(url))return false;try{const d=await idb();return await new Promise(r=>{const t=d.transaction('p','readwrite');t.objectStore('p').put(url,id);t.oncomplete=()=>r(true);t.onerror=()=>r(false)})}catch(e){return false}}
async function phGet(id){try{const d=await idb();return await new Promise(r=>{const q=d.transaction('p').objectStore('p').get(id);q.onsuccess=()=>r(q.result||null);q.onerror=()=>r(null)})}catch(e){return null}}
async function phDel(id){try{const d=await idb();d.transaction('p','readwrite').objectStore('p').delete(id)}catch(e){}}
async function phAll(){try{const d=await idb();return await new Promise(r=>{const o={},q=d.transaction('p').objectStore('p').openCursor();q.onsuccess=()=>{const c=q.result;if(c){o[c.key]=c.value;c.continue()}else r(o)};q.onerror=()=>r(o)})}catch(e){return{}}}
function hydrate(){document.querySelectorAll('[data-phid]').forEach(el=>{const id=el.dataset.phid;if(!id)return;phGet(id).then(u=>{if(u&&RE_IMG.test(u)){const im=new Image();im.alt='';im.src=u;el.textContent='';el.appendChild(im)}})})}
const phBox=(id,sz)=>`<span class="ph" ${sz?`style="width:${sz}px;height:${sz}px;font-size:${Math.round(sz/2.3)}px"`:''} data-phid="${esc(id||'')}">🍲</span>`;

/* ===== Utilidades UI ===== */
function toast(t){const e=$('#toast');e.textContent=t;e.style.display='block';clearTimeout(toast.t);toast.t=setTimeout(()=>e.style.display='none',2600)}
function modal(html){const m=$('#modal');m.innerHTML='<div class="mbox">'+html+'</div>';m.style.display='grid'}
function closeModal(){$('#modal').style.display='none';$('#modal').innerHTML=''}
function mealSel(cur,fn){return `<select onchange="${fn}(this.value)">${MEALS.map(m=>`<option ${m===cur?'selected':''}>${m}</option>`).join('')}</select>`}
function dateLabel(d){const x=new Date(d+'T12:00');const s=x.toLocaleDateString('es-CL',{weekday:'short',day:'numeric',month:'short'});return (d===TODAY?'Hoy · ':'')+s}

/* ===== Base de alimentos ===== */
const PTR=[[/\bNLEA serving\b/gi,'porción'],[/\bserving\b/gi,'porción'],[/\btablespoons?\b/gi,'cucharada'],[/\btbsp\b/gi,'cucharada'],[/\bteaspoons?\b/gi,'cucharadita'],[/\btsp\b/gi,'cucharadita'],[/\bcups?\b/gi,'taza'],[/\bmedium\b/gi,'mediana'],[/\bsmall\b/gi,'chica'],[/\blarge\b/gi,'grande'],[/\bslices?\b/gi,'rebanada'],[/\bpieces?\b/gi,'trozo'],[/\bfruit\b/gi,'unidad'],[/\bounces?\b/gi,'onza'],[/\boz\b/gi,'onza'],[/\bwhole\b/gi,'entero'],[/\bdrained\b/gi,'escurrido'],[/\bchopped\b/gi,'picado'],[/\bsliced\b/gi,'en rebanadas'],[/\bcooked\b/gi,'cocido'],[/\braw\b/gi,'crudo'],[/\bpackage\b/gi,'paquete'],[/\bcan\b/gi,'lata'],[/\bpatty\b/gi,'hamburguesa'],[/\bfillet\b/gi,'filete'],[/\bbreast\b/gi,'pechuga'],[/\bleg\b/gi,'pierna'],[/\begg\b/gi,'huevo'],[/\bpotato\b/gi,'papa'],[/\bleaf\b/gi,'hoja'],[/\bclove\b/gi,'diente']];
function tr(l){let s=String(l);for(const[r,t] of PTR)s=s.replace(r,t);return s}
const ESEN={pollo:'chicken',carne:'beef',vacuno:'beef',cerdo:'pork',pescado:'fish',queso:'cheese',leche:'milk',huevo:'egg',pan:'bread',arroz:'rice',papa:'potato',papas:'potato',tomate:'tomato',manzana:'apple',naranja:'orange',aceite:'oil',azucar:'sugar',galleta:'cookie',galletas:'cookies',jugo:'juice',helado:'ice cream',sopa:'soup',ensalada:'salad',frito:'fried',asado:'roasted',cocido:'cooked',crudo:'raw',cruda:'raw',mantequilla:'butter',yogur:'yogurt',pasta:'pasta',fideos:'pasta',lentejas:'lentils',porotos:'beans',verdura:'vegetables',fruta:'fruit',chocolate:'chocolate',cafe:'coffee',te:'tea',vino:'wine',cerveza:'beer',pavo:'turkey',jamon:'ham',tocino:'bacon',cebolla:'onion',zanahoria:'carrot',palta:'avocado',platano:'banana',frutilla:'strawberries'};
function lev1(a,b){if(a===b)return true;if(Math.abs(a.length-b.length)>1)return false;let i=0;while(i<a.length&&i<b.length&&a[i]===b[i])i++;
 if(a.length===b.length)return a.slice(i+1)===b.slice(i+1)||(a[i]===b[i+1]&&a[i+1]===b[i]&&a.slice(i+2)===b.slice(i+2));
 return a.length>b.length?a.slice(i+1)===b.slice(i):b.slice(i+1)===a.slice(i)}
const hit=(words,toks,fz)=>toks.every(t=>words.some(w=>w.startsWith(t)||(fz&&t.length>=4&&lev1(w.slice(0,t.length),t))));
function indexDB(){DB.curW=DB.cur.map(a=>norm(a[0]+' '+a[1].join(' ')).split(' '));DB.offW=DB.off.map(a=>norm(a[1]+' '+a[2]).split(' '));DB.usdaW=DB.usda.map(a=>norm(a[1]).split(' '))}
function mk(key,name,sub,src,st){return{key,name,sub,src,st}}
function getFood(key){const[t,i]=[key[0],key.slice(2)];
 if(t==='c'){const a=DB.cur[+i];if(!a)return null;return mk(key,a[0],'','c',a[2].map(s=>({l:s[0],k:s[1],p:s[2],c:s[3],fa:s[4],fi:s[5],por:s[6]||[]})))}
 if(t==='o'){const a=DB.off[+i];if(!a)return null;return mk(key,a[1]+(a[2]?' · '+a[2]:''),a[3],'o',[{l:null,k:a[4],p:a[5],c:a[6],fa:a[7],fi:0,por:a[8]?[['1 porción',a[8]]]:[]}])}
 if(t==='u'){const a=DB.usda[+i];if(!a)return null;return mk(key,a[1],'','u',[{l:null,k:a[2],p:a[3],c:a[4],fa:a[5],fi:a[6],por:a[7]||[]}])}
 if(t==='m'){const a=D.mine.find(x=>String(x.id)===i);if(!a)return null;return mk(key,a.name,'','m',[{l:null,k:a.k,p:a.p,c:a.c,fa:a.fa,fi:0,por:a.por?[['1 porción',a.por]]:[]}])}
 return null}
const stName=(f,s)=>{const l=f.st[s||0].l;return f.name+(l&&f.st.length>1?' ('+l.toLowerCase()+')':'')};
const per=(st,g)=>({k:st.k*g/100,p:st.p*g/100,c:st.c*g/100,fa:st.fa*g/100,fi:(st.fi||0)*g/100});
function row(key,name,sub,k){return `<div onclick="PICK('${key}')"><span class="nm">${esc(name)}${sub?`<small>${esc(sub)}</small>`:''}</span><small>${k}</small></div>`}
function searchAll(q){q=norm(q);const out={m:[],c:[],o:[],u:[],code:null};if(!q)return out;
 if(/^\d{8,14}$/.test(q)){const i=DB.off.findIndex(a=>a[0]===q);if(i>=0)out.o.push('o:'+i);return out}
 const toks=q.split(' ');
 for(const fz of [false,true]){
  if(fz&&(out.m.length||out.c.length||out.o.length||out.u.length))break;
  D.mine.forEach(a=>{if(hit(norm(a.name).split(' '),toks,fz))out.m.push('m:'+a.id)});
  DB.curW.forEach((w,i)=>{if(hit(w,toks,fz))out.c.push('c:'+i)});
  for(let i=0;i<DB.offW.length&&out.o.length<14;i++)if(hit(DB.offW[i],toks,fz))out.o.push('o:'+i);
  const et=toks.map(t=>ESEN[t]||t),eq=[].concat(...et.map(t=>t.split(' ')));
  for(let i=0;i<DB.usdaW.length&&out.u.length<10;i++)if(hit(DB.usdaW[i],eq,false))out.u.push('u:'+i);
 }
 const fav=k=>D.favs.includes(k)?0:1;
 out.c.sort((a,b)=>fav(a)-fav(b)||DB.cur[+a.slice(2)][0].length-DB.cur[+b.slice(2)][0].length);
 out.u.sort((a,b)=>DB.usda[+a.slice(2)][1].length-DB.usda[+b.slice(2)][1].length);
 return out}
function kcalLbl(f){const s=f.st[0];return F(s.k)+' kcal/100 g'+(s.l&&f.st.length>1?' '+s.l.toLowerCase():'')}
function listRows(keys){return keys.map(k=>{const f=getFood(k);return f?row(k,f.name,f.sub,kcalLbl(f)):''}).join('')}
function searchHtml(q){
 if(!norm(q)){const fv=D.favs.filter(k=>getFood(k)),rc=D.recents.filter(k=>getFood(k)&&!D.favs.includes(k));
  return (fv.length?`<div class="sec">⭐ Favoritos</div>${listRows(fv)}`:'')+(rc.length?`<div class="sec">Recientes</div>${listRows(rc)}`:'')||''}
 const r=searchAll(q);
 const sec=(t,a)=>a.length?`<div class="sec">${t}</div>${listRows(a)}`:'';
 const h=sec('Tus alimentos',r.m)+sec('Alimentos comunes (USDA)',r.c)+sec('Productos de Chile (Open Food Facts)',r.o)+sec('Otros alimentos (USDA, en inglés)',r.u);
 return h||'<div style="cursor:default"><small>Sin resultados. Prueba otra palabra o crea tu propio alimento.</small></div>'}
function onSearch(el,target){const t=document.getElementById(target);t.innerHTML=searchHtml(el.value)}
let PICK=()=>{};

/* ===== Metas ===== */
function goalsCalc(){const P=D.profile;if(!(P.age>=18)||!P.h||!P.w)return null;
 const bmr=10*P.w+6.25*P.h-5*P.age+(P.sex==='M'?5:-161),tdee=bmr*P.act,floor=P.sex==='M'?1500:1200,r=x=>Math.round(x/10)*10;
 return{bmr,tdee,Bajar:Math.max(floor,r(tdee*.85)),Mantener:r(tdee),Subir:r(tdee*1.1),floor}}
const goalKcal=()=>{const g=goalsCalc();return g?g[D.goal]:null};
const dayEntries=d=>D.entries.filter(e=>e.date===d);
const dayTot=d=>dayEntries(d).reduce((a,e)=>({k:a.k+e.k,p:a.p+e.p,c:a.c+e.c,fa:a.fa+e.fa,fi:a.fi+(e.fi||0)}),{k:0,p:0,c:0,fa:0,fi:0});

/* ===== HOY ===== */
function setDate(d){S.date=d;render()}
function shiftDate(n){const x=new Date(S.date+'T12:00');x.setDate(x.getDate()+n);S.date=iso(x);render()}
PICK=function(key){if(S.tab==='prep')return bAdd(key);S.add.key=key;S.add.s=0;S.add.g=100;render();setTimeout(()=>{const e=document.getElementById('addp');if(e)e.scrollIntoView({behavior:'smooth',block:'center'})},50)};
function setS(n){S.add.s=n;render()}
function usePor(g){S.add.g=g;render()}
function setG(v){S.add.g=Math.max(0,Math.round((+v||0)*10)/10);updAdd()}
function stepG(d){const s=S.add.g<50?5:10;setG(S.add.g+d*s);const e=document.getElementById('gin');if(e)e.value=S.add.g}
function setMeal(m){S.add.meal=m}
function updAdd(){const f=getFood(S.add.key);if(!f)return;const x=per(f.st[S.add.s],S.add.g),el=document.getElementById('addout');if(el)el.innerHTML=`<b>${F(x.k)} kcal</b><small>P ${F1(x.p)} · C ${F1(x.c)} · G ${F1(x.fa)} g</small>`}
function toggleFav(key){const i=D.favs.indexOf(key);if(i>=0)D.favs.splice(i,1);else D.favs.push(key);save();render()}
function addFood(){const f=getFood(S.add.key);if(!f)return;if(!S.add.g){toast('Pon un gramaje');return}
 const st=f.st[S.add.s],x=per(st,S.add.g);
 D.entries.push({id:nid(),date:S.date,meal:S.add.meal,name:stName(f,S.add.s),desc:F1(S.add.g)+' g',g:S.add.g,per:{k:st.k,p:st.p,c:st.c,fa:st.fa,fi:st.fi||0},...x});
 D.recents=[S.add.key].concat(D.recents.filter(k=>k!==S.add.key)).slice(0,8);save();
 toast('Agregado a '+S.add.meal);S.add.key=null;render()}
function delEntry(id){D.entries=D.entries.filter(e=>e.id!==id);save();render()}
function editEntry(id){const e=D.entries.find(x=>x.id===id);if(!e)return;
 modal(`<h1>Editar registro</h1><div class="sub">${esc(e.name)}</div>
 ${e.per?`<h2>Gramos</h2><input id="eg" type="number" inputmode="decimal" value="${e.g}">`:''}
 <h2>Comida</h2>${mealSel(e.meal,'E_meal')}<h2>Día</h2><input id="ed" type="text" value="${e.date}" placeholder="AAAA-MM-DD">
 <button class="btn" onclick="saveEdit(${id})">Guardar</button><button class="btn d" onclick="closeModal()">Cancelar</button>`);window.E_meal=function(m){e._m=m}}
function saveEdit(id){const e=D.entries.find(x=>x.id===id);if(!e)return;if(e._m){e.meal=e._m;delete e._m}
 const d=document.getElementById('ed').value.trim();if(/^\d{4}-\d{2}-\d{2}$/.test(d))e.date=d;
 const gi=document.getElementById('eg');if(gi&&e.per){const g=+gi.value;if(g>0){e.g=g;e.desc=F1(g)+' g';Object.assign(e,per(e.per,g))}}
 save();closeModal();render()}
function entryRow(e,ed){return `<div class="it er"><div class="flex">${e.prepId?phBox(e.photo,44):'<span style="font-size:20px;width:44px;text-align:center">🍽️</span>'}<div style="min-width:0">${esc(e.name)}<small>${esc(e.desc)} · P ${F1(e.p)} · C ${F1(e.c)} · G ${F1(e.fa)}</small></div></div><div class="flex"><b>${F(e.k)}</b>${ed?`<button class="x" onclick="editEntry(${e.id})" aria-label="Editar">✎</button><button class="x" onclick="delEntry(${e.id})" aria-label="Quitar">✕</button>`:''}</div></div>`}
function mealsHtml(date,ed){const es=dayEntries(date);if(!es.length)return'<div class="sub" style="margin-top:8px">Sin registros este día.</div>';
 return MEALS.map(m=>{const l=es.filter(e=>e.meal===m);if(!l.length)return'';const k=l.reduce((a,e)=>a+e.k,0);
 return `<div class="meal"><h3><span>${m}</span><span>${F(k)} kcal</span></h3>${l.map(e=>entryRow(e,ed)).join('')}</div>`}).join('')}
function banner(){const old=!D.lastBackup||Date.now()-D.lastBackup>7*MSEC;if(D.entries.length<3||!old)return'';
 const dias=D.lastBackup?Math.floor((Date.now()-D.lastBackup)/MSEC):null;
 return `<div class="banner full">${dias==null?'Aún no haces un respaldo.':'Hace '+dias+' días que no haces un respaldo.'} Tus datos viven solo en este teléfono. <a href="#" onclick="S.tab='datos';render();return false">Hacer respaldo</a></div>`}
function viewHoy(){
 const goal=goalKcal(),t=dayTot(S.date),pct=goal?Math.min(100,t.k/goal*100):0,left=goal?goal-t.k:0,over=goal&&left<0;
 const gp=goal?goal*.2/4:null,gc=goal?goal*.5/4:null,gg=goal?goal*.3/9:null;
 const bar=(n,v,go,col)=>`<div class="row"><span><b>${n}</b><i style="font-style:normal">${F(v)}${go?' / '+F(go):''} g</i></span><div class="bar"><i style="width:${go?Math.min(100,v/go*100):0}%;background:${col}"></i></div></div>`;
 let addPanel='';
 if(S.add.key){const f=getFood(S.add.key);
  if(f){const st=f.st[S.add.s],isFav=D.favs.includes(f.key);
   const srcTxt={c:'Fuente: USDA FoodData Central',u:'Fuente: USDA FoodData Central (nombre en inglés)',o:'Fuente: Open Food Facts · dato colaborativo, puede tener errores',m:'Alimento propio'}[f.src];
   addPanel=`<div class="sel" id="addp"><div class="top"><b>${esc(f.name)}</b><button class="star" onclick="toggleFav('${f.key}')" aria-label="Favorito">${isFav?'★':'☆'}</button></div>${f.sub?`<div class="sub">${esc(f.sub)}</div>`:''}
   ${f.st.length>1?`<div class="chips">${f.st.map((x,n)=>`<span class="ch ${n===S.add.s?'on':''}" onclick="setS(${n})">${esc(x.l)}</span>`).join('')}</div><div class="tag">Las calorías cambian mucho entre crudo y cocido: elige cómo lo pesaste.</div>`:''}
   <div class="tag" style="margin-top:4px">Por 100 g: ${F(st.k)} kcal · P ${F1(st.p)} · C ${F1(st.c)} · G ${F1(st.fa)}</div>
   <div class="gr"><button onclick="stepG(-1)">−</button><input id="gin" type="number" inputmode="decimal" value="${S.add.g}" oninput="setG(this.value)"><span>g</span><button onclick="stepG(1)">+</button></div>
   <div class="chips">${st.por.slice(0,4).map(p=>`<span class="ch" onclick="usePor(${p[1]})">${esc(tr(p[0]))} ≈ ${F1(p[1])} g</span>`).join('')}${[50,100,150,200].map(g=>`<span class="ch" onclick="usePor(${g})">${g} g</span>`).join('')}</div>
   <div class="out" id="addout"></div><div class="tag" style="margin-top:6px">${srcTxt}</div></div>
   <h2>¿En qué comida?</h2>${mealSel(S.add.meal,'setMeal')}<button class="btn" onclick="addFood()">Agregar</button>`}}
 return `<div class="app two">${banner()}
 <div class="card full"><div class="top"><button class="ch" onclick="shiftDate(-1)">◀</button><div style="text-align:center"><h1>${esc(dateLabel(S.date))}</h1>${S.date!==TODAY?`<a href="#" class="sub" onclick="setDate(TODAY);return false">Volver a hoy</a>`:''}</div><button class="ch" onclick="shiftDate(1)">▶</button></div>
 ${goal?`<div class="chips">${OBJ.map(k=>`<span class="ch ${k===D.goal?'on':''}" onclick="D.goal='${k}';save();render()">${k}</span>`).join('')}</div>`:`<div class="sub" style="margin-top:8px">${D.profile.age>0&&D.profile.age<18?'Perfil de menor de edad: solo registro, sin meta de calorías.':'Completa tu <a href="#" onclick="S.tab=\'perfil\';render();return false">perfil</a> para calcular tu meta diaria.'}</div>`}
 <div class="big"><div class="ring" style="background:conic-gradient(${over?'var(--f)':'var(--g)'} 0 ${pct}%,var(--line) 0)"><div><span><b>${F(t.k)}</b>${goal?'de '+F(goal)+' kcal':'kcal'}</span></div></div>
 <div class="mac">${bar('Proteína',t.p,gp,'var(--p)')}${bar('Carbohidratos',t.c,gc,'var(--c)')}${bar('Grasa',t.fa,gg,'var(--f)')}</div></div>
 ${goal?`<div class="sub" style="margin-top:8px">${over?'Superaste la meta por '+F(-left)+' kcal':'Te quedan '+F(left)+' kcal'} · fibra del día: ${F1(t.fi)} g</div>`:''}</div>
 <div class="card"><h1>Agregar alimento</h1>
 <input id="q1" type="search" placeholder="Busca: palta, arroz, pollo… o un código de barras" oninput="onSearch(this,'r1')" style="margin-top:8px" autocomplete="off">
 <div class="res" id="r1">${searchHtml('')}</div>
 <button class="btn" onclick="scan()">📷 Escanear código de barras</button>
 <button class="btn o" onclick="newFood()">+ Crear alimento propio</button>${addPanel}</div>
 <div class="card"><h1>Registro del día</h1>${mealsHtml(S.date,true)}</div></div>`}

/* ===== Alimento propio ===== */
function newFood(code){window._nfCode=code||'';modal(`<h1>Alimento propio</h1>${code?`<div class="sub">Código de barras: ${esc(code)}</div>`:''}<div class="sub">Valores por cada 100 g (mira la etiqueta nutricional).</div>
 <h2>Nombre</h2><input id="nf_n" type="text"><h2>Calorías (kcal)</h2><input id="nf_k" type="number" inputmode="decimal">
 <h2>Proteína (g)</h2><input id="nf_p" type="number" inputmode="decimal"><h2>Carbohidratos (g)</h2><input id="nf_c" type="number" inputmode="decimal"><h2>Grasa (g)</h2><input id="nf_f" type="number" inputmode="decimal">
 <h2>Gramos de una porción (opcional)</h2><input id="nf_s" type="number" inputmode="decimal">
 <button class="btn" onclick="saveFood()">Guardar</button><button class="btn d" onclick="closeModal()">Cancelar</button>`)}
function saveFood(){const v=id=>+document.getElementById(id).value||0,n=document.getElementById('nf_n').value.trim(),k=v('nf_k');
 if(!n||!(k>=0&&k<=900)){toast('Pon un nombre y calorías entre 0 y 900 por 100 g');return}
 const a={id:nid(),name:n,k,p:v('nf_p'),c:v('nf_c'),fa:v('nf_f'),por:v('nf_s')||0,code:window._nfCode||''};window._nfCode='';
 if(a.p+a.c+a.fa>105){toast('Proteína + carbohidratos + grasa no pueden superar 100 g');return}
 D.mine.push(a);save();closeModal();toast('Alimento guardado');if(S.tab==='prep')bAdd('m:'+a.id);else PICK('m:'+a.id)}
function delFood(id){if(!confirm('¿Borrar este alimento propio? Los registros ya hechos no cambian.'))return;D.mine=D.mine.filter(a=>a.id!==id);save();render()}

/* ===== Escáner de código de barras ===== */
let _stream=null,_scanOn=false;
function stopScan(){_scanOn=false;if(_stream){_stream.getTracks().forEach(t=>t.stop());_stream=null}}
function closeScan(){stopScan();closeModal()}
function scanType(){const c=document.getElementById('scc').value;stopScan();closeModal();handleCode(c)}
async function scan(){
 const can='BarcodeDetector' in window&&navigator.mediaDevices&&navigator.mediaDevices.getUserMedia;
 modal(`<h1>Escanear código de barras</h1>${can?'<video id="scv" playsinline muted style="width:100%;border-radius:12px;background:#000;margin-top:8px"></video><div class="sub" id="scs">Apunta la cámara al código…</div>':'<div class="sub" style="margin:8px 0">Este navegador no puede escanear con la cámara. Escribe el código aquí:</div>'}<h2>O escribe el código</h2><input id="scc" type="text" inputmode="numeric" placeholder="7801234567890"><button class="btn" onclick="scanType()">Buscar</button><button class="btn d" onclick="closeScan()">Cerrar</button>`);
 if(!can)return;
 try{_stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});
  const v=document.getElementById('scv');if(!v){stopScan();return}v.srcObject=_stream;await v.play();
  const det=new BarcodeDetector({formats:['ean_13','ean_8','upc_a','upc_e']});_scanOn=true;
  const loop=async()=>{if(!_scanOn)return;try{const r=await det.detect(v);if(r.length){const c=r[0].rawValue;stopScan();closeModal();handleCode(c);return}}catch(e){}setTimeout(loop,250)};loop()
 }catch(e){const t=document.getElementById('scs');if(t)t.textContent='No pude usar la cámara (¿diste el permiso?). Escribe el código abajo.'}}
async function handleCode(raw){const c=String(raw).replace(/\D/g,'');if(c.length<6){toast('Código no válido');return}
 const cands=[c];if(c.length===12)cands.push('0'+c);if(c.length===13&&c[0]==='0')cands.push(c.slice(1));
 const m=D.mine.find(a=>a.code&&cands.includes(a.code));if(m)return PICK('m:'+m.id);
 const i=DB.off.findIndex(a=>cands.includes(a[0]));if(i>=0){toast('Producto encontrado');return PICK('o:'+i)}
 toast('Buscando en Open Food Facts…');
 let exists=false;
 try{const r=await fetch('https://world.openfoodfacts.org/api/v2/product/'+c+'.json?fields=product_name,product_name_es,brands,quantity,serving_quantity,nutriments');const j=await r.json();
  if(j&&j.status===1&&j.product){exists=true;const p=j.product,n=p.nutriments||{},k=n['energy-kcal_100g'];
   if(k!=null&&!isNaN(+k)){const a={id:nid(),code:c,name:((p.product_name_es||p.product_name||'Producto '+c)+(p.brands?' · '+String(p.brands).split(',')[0]:'')).slice(0,80),k:Math.round(+k),p:+(n.proteins_100g||0),c:+(n.carbohydrates_100g||0),fa:+(n.fat_100g||0),por:+p.serving_quantity||0};D.mine.push(a);save();toast('Producto encontrado en Open Food Facts');return PICK('m:'+a.id)}}
 }catch(e){}
 const off='https://world.openfoodfacts.org/cgi/product.pl?type=search_or_add&code='+encodeURIComponent(c);
 modal(`<h1>No lo encontré</h1><p class="sub" style="margin:8px 0">${exists?'El código '+esc(c)+' existe en Open Food Facts, pero sin calorías cargadas.':'El código '+esc(c)+' no está en la base'+(navigator.onLine?' ni en Open Food Facts':' y no hay internet para buscarlo en línea')+'.'} Puedes crearlo ahora con los datos de la etiqueta: la app lo recordará con su código.</p><button class="btn" onclick="closeModal();newFood('${c}')">Crear alimento propio</button><a class="btn o" style="display:block;text-align:center;text-decoration:none" href="${off}" target="_blank" rel="noopener">Ayudar: agregarlo a Open Food Facts</a><div class="tag" style="margin-top:6px">Se abre el sitio de Open Food Facts; necesitas una cuenta gratuita ahí. Así el producto queda disponible para todos.</div><button class="btn d" onclick="closeModal()">Cerrar</button>`)}

/* ===== PREPARAR ===== */
const FR=[['⅛','0.125'],['¼','0.25'],['½','0.5'],['Todo','1'],['Otros g','g']];
function ingFrom(f,s,g){const st=f.st[s];return{key:f.key,name:f.name,lab:st.l,s,g,k:st.k,p:st.p,c:st.c,fa:st.fa,fi:st.fi||0,multi:f.st.length>1}}
function bAdd(key){const f=getFood(key);if(!f)return;S.b.ings.push(ingFrom(f,0,100));render()}
function bS(n,s){const i=S.b.ings[n],f=getFood(i.key);if(!f||!f.st[s])return;S.b.ings[n]=ingFrom(f,s,i.g);render()}
function bG(i,v){S.b.ings[i].g=Math.max(0,+v||0);const e=document.getElementById('ik'+i),q=S.b.ings[i];if(e)e.textContent=F(q.k*q.g/100);updB()}
function bDel(i){S.b.ings.splice(i,1);render()}
function sumIngs(ings){return ings.reduce((a,i)=>({k:a.k+i.k*i.g/100,p:a.p+i.p*i.g/100,c:a.c+i.c*i.g/100,fa:a.fa+i.fa*i.g/100,fi:a.fi+(i.fi||0)*i.g/100,w:a.w+i.g}),{k:0,p:0,c:0,fa:0,fi:0,w:0})}
function share(){const t=sumIngs(S.b.ings);const fr=S.b.frac==='g'?(t.w?Math.min(1,S.b.custom/t.w):0):+S.b.frac;return{t,fr}}
function updB(){const{t,fr}=share(),el=document.getElementById('btot');if(!el)return;
 el.innerHTML=`<div class="sub">Total de la preparación · ${F(t.w)} g</div><div class="k">${F(t.k)} kcal</div><div class="m"><span>P ${F(t.p)} g</span><span>C ${F(t.c)} g</span><span>G ${F(t.fa)} g</span></div><div class="sub" style="margin-top:6px">Por 100 g de preparación: ${t.w?F(t.k/t.w*100):0} kcal</div>`;
 document.getElementById('bpor').innerHTML=`<b style="font-size:26px">${F(t.k*fr)} kcal</b><div class="m"><span>P ${F1(t.p*fr)} g</span><span>C ${F1(t.c*fr)} g</span><span>G ${F1(t.fa*fr)} g</span></div><div class="sub" style="margin-top:6px">Quedan ${F(t.k*(1-fr))} kcal guardadas para otros días</div>`}
function bPhoto(inp){const f=inp.files[0];if(!f)return;const r=new FileReader();r.onload=()=>{const im=new Image();im.onload=()=>{const cv=document.createElement('canvas'),m=480,s=Math.min(1,m/Math.max(im.width,im.height));cv.width=im.width*s;cv.height=im.height*s;cv.getContext('2d').drawImage(im,0,0,cv.width,cv.height);S.b.photo=cv.toDataURL('image/jpeg',.72);const prev=document.getElementById('bph');if(prev)prev.innerHTML='<img src="'+S.b.photo+'" alt="">'};im.src=r.result};r.readAsDataURL(f)}
function viewPrep(){const b=S.b;
 const ings=b.ings.map((i,n)=>`<div class="ing"><div>${esc(i.name)}${i.multi?`<div class="chips" style="margin:3px 0 0">${(getFood(i.key)||{st:[]}).st.map((x,m)=>`<span class="ch ${m===i.s?'on':''}" style="padding:3px 9px;font-size:11px" onclick="bS(${n},${m})">${esc(x.l)}</span>`).join('')}</div>`:''}</div><input type="number" inputmode="decimal" value="${i.g}" oninput="bG(${n},this.value)"><span class="sub">g · <b id="ik${n}">${F(i.k*i.g/100)}</b></span><button class="x" onclick="bDel(${n})">✕</button></div>`).join('')||'<div class="sub" style="padding:8px 0">Agrega ingredientes con el buscador.</div>';
 const saved=D.preps.slice().reverse().map(p=>`<div class="it"><div class="flex">${phBox(p.photo,48)}<div style="min-width:0">${esc(p.name)} · v${p.ver}<small>Quedan ${Math.round(p.remaining*100)}% · ${F(p.tot.k)} kcal totales · ${esc(p.date)}</small></div></div>
 <div class="flex" style="flex-wrap:wrap;justify-content:flex-end">${p.remaining>0.001?`<button class="btn s" onclick="eatPrep(${p.id},0.25)">¼</button><button class="btn s" onclick="eatPrep(${p.id},0.5)">½</button><button class="btn s" onclick="eatPrep(${p.id},1)">Resto</button>`:''}<button class="btn s o" onclick="variant(${p.id})">Variante</button><button class="x" onclick="delPrep(${p.id})" aria-label="Borrar">✕</button></div></div>`).join('');
 return `<div class="app two">
 <div class="card"><div class="top"><div><h1>Armar preparación</h1><div class="sub">${b.from?'Variante basada en una anterior':'Pesa tus ingredientes y arma el plato completo'}</div></div></div>
 <h2>Nombre</h2><input type="text" value="${esc(b.name)}" placeholder="Ej: Lentejas con choricillo" oninput="S.b.name=this.value">
 <h2>Ingredientes</h2><input id="q2" type="search" placeholder="Buscar ingrediente…" oninput="onSearch(this,'r2')" autocomplete="off"><div class="res" id="r2">${searchHtml('')}</div>
 <button class="btn" onclick="scan()">📷 Escanear código de barras</button>
 <button class="btn o" onclick="newFood()">+ Crear alimento propio</button>${ings}
 <div class="tag" style="margin-top:8px">Por defecto cada ingrediente se pesa crudo; cámbialo a cocido si así lo pesaste.</div></div>
 <div class="card"><div class="sum" id="btot"></div>
 <h2>¿Cuánto vas a comer ahora?</h2><div class="chips">${FR.map(f=>`<span class="ch ${b.frac===f[1]?'on':''}" onclick="S.b.frac='${f[1]}';render()">${f[0]}</span>`).join('')}</div>
 ${b.frac==='g'?`<input type="number" inputmode="decimal" value="${b.custom}" oninput="S.b.custom=+this.value||0;updB()" placeholder="gramos del plato">`:''}
 <div class="sum" style="background:#fff" id="bpor"></div>
 <h2>Comida</h2>${mealSel(b.meal,'bMeal')}
 <h2>Foto de la preparación (opcional)</h2><div class="flex"><span class="ph" id="bph">${b.photo?`<img src="${b.photo}" alt="">`:'🍲'}</span><input type="file" accept="image/*" onchange="bPhoto(this)" style="font-size:12px;max-width:210px"></div>
 <button class="btn" onclick="savePrep()">Guardar y agregar a ${b.meal}</button>
 <div class="tag" style="margin-top:6px;text-align:center">Lo registrado queda congelado: si cambias la receta, el pasado no cambia.</div></div>
 <div class="card full"><h1>Mis preparaciones</h1>${saved||'<div class="sub">Aún no tienes.</div>'}</div></div>`}
function bMeal(m){S.b.meal=m}
function fracLabel(){return S.b.frac==='g'?F(S.b.custom)+' g':({'0.125':'⅛','0.25':'¼','0.5':'½','1':'Toda'})[S.b.frac]+' de la preparación'}
function savePrep(){const b=S.b;if(!b.ings.length||!b.ings.some(i=>i.g>0)){toast('Agrega al menos un ingrediente con gramos');return}
 const name=b.name.trim()||'Mi preparación',{t,fr}=(()=>{const x=share();return{t:x.t,fr:x.fr}})();if(!fr){toast('Indica cuánto comerás');return}
 const ver=D.preps.filter(p=>p.name===name).length+1,id=nid(),pid=b.photo?('p'+id):null;
 if(pid)phPut(pid,b.photo);
 D.preps.push({id,name,ver,ings:b.ings.map(i=>({...i})),tot:t,remaining:Math.max(0,1-fr),photo:pid,date:S.date});
 D.entries.push({id:nid(),date:S.date,meal:b.meal,name:`${name} · v${ver}`,desc:fracLabel(),k:t.k*fr,p:t.p*fr,c:t.c*fr,fa:t.fa*fr,fi:t.fi*fr,prepId:id,photo:pid});
 S.b={name:'',ings:[],photo:null,frac:'0.25',custom:100,meal:b.meal,from:null};save();toast('Guardada y agregada a '+b.meal);S.tab='hoy';render()}
function eatPrep(id,f){const p=D.preps.find(x=>x.id===id),fr=Math.min(f,p.remaining);if(!p||fr<=0)return;
 D.entries.push({id:nid(),date:S.date,meal:S.b.meal,name:`${p.name} · v${p.ver}`,desc:`${Math.round(fr*100)}% de la preparación`,k:p.tot.k*fr,p:p.tot.p*fr,c:p.tot.c*fr,fa:p.tot.fa*fr,fi:(p.tot.fi||0)*fr,prepId:p.id,photo:p.photo});
 p.remaining=Math.max(0,p.remaining-fr);save();toast('Agregado a '+S.b.meal+' ('+dateLabel(S.date)+')');render()}
function variant(id){const p=D.preps.find(x=>x.id===id);S.b={name:p.name,ings:p.ings.map(i=>({...i})),photo:null,frac:'0.25',custom:100,meal:S.b.meal,from:id};toast('Cambia lo que quieras: se guardará como v'+(D.preps.filter(x=>x.name===p.name).length+1));render()}
function delPrep(id){if(!confirm('¿Borrar esta preparación? Los registros ya hechos se conservan.'))return;const p=D.preps.find(x=>x.id===id);D.preps=D.preps.filter(x=>x.id!==id);save();render()}

/* ===== HISTORIAL ===== */
function selDay(d){S.selDate=d;render()}
function monShift(n){let m=S.mon.m+n,y=S.mon.y;if(m<0){m=11;y--}if(m>11){m=0;y++}S.mon={y,m};render()}
function viewHist(){
 const{y,m}=S.mon,first=new Date(y,m,1),off=(first.getDay()+6)%7,days=new Date(y,m+1,0).getDate();let cells='';
 for(let i=0;i<off;i++)cells+='<div class="c e"></div>';
 for(let d=1;d<=days;d++){const ds=y+'-'+String(m+1).padStart(2,'0')+'-'+String(d).padStart(2,'0'),es=dayEntries(ds),k=es.reduce((a,e)=>a+e.k,0),ph=es.some(e=>e.prepId);
  cells+=`<div class="c ${es.length?'has':''} ${ds===S.selDate?'on':''}" onclick="selDay('${ds}')">${d}<small>${es.length?F(k):'&nbsp;'}</small>${ph?'<span class="dot"></span>':''}</div>`}
 const t=dayTot(S.selDate),goal=goalKcal();
 const wk=[];for(let i=6;i>=0;i--){const x=new Date(S.selDate+'T12:00');x.setDate(x.getDate()-i);const d=iso(x);wk.push({d,k:dayTot(d).k,l:x.toLocaleDateString('es-CL',{weekday:'narrow'})})}
 const mx=Math.max(goal||0,...wk.map(w=>w.k),1),logged=wk.filter(w=>w.k>0),avg=logged.length?logged.reduce((a,w)=>a+w.k,0)/logged.length:0;
 return `<div class="app two"><div class="card"><div class="top"><button class="ch" onclick="monShift(-1)">◀</button><h1>${first.toLocaleDateString('es-CL',{month:'long',year:'numeric'})}</h1><button class="ch" onclick="monShift(1)">▶</button></div>
 <div class="cal"><span class="d">L</span><span class="d">M</span><span class="d">M</span><span class="d">J</span><span class="d">V</span><span class="d">S</span><span class="d">D</span>${cells}</div>
 <div class="sub" style="margin-top:10px">Punto = día con una preparación propia. Toca un día para ver el detalle.</div>
 <h2>Últimos 7 días hasta el ${esc(dateLabel(S.selDate))}</h2><div class="week">${wk.map(w=>`<div><i style="height:${Math.round(w.k/mx*70)}px"></i>${w.l}</div>`).join('')}</div>
 <div class="sub" style="margin-top:6px">Promedio de los días con registro: ${F(avg)} kcal${goal?' · meta '+F(goal):''}</div></div>
 <div class="card"><h1>${esc(dateLabel(S.selDate))}</h1><div class="sub">${F(t.k)}${goal?' de '+F(goal):''} kcal · P ${F(t.p)} · C ${F(t.c)} · G ${F(t.fa)} g</div>${mealsHtml(S.selDate,true)}
 <button class="btn o" onclick="S.date=S.selDate;S.tab='hoy';render()">Agregar alimentos a este día</button></div></div>`}

/* ===== PERFIL ===== */
function pset(k,v){const P=D.profile;P[k]=(k==='sex')?v:(+v||0);if(k==='w'||k==='h'||k==='age')P.src='';save();updPerfil()}
function updPerfil(){const g=goalsCalc(),P=D.profile,el=document.getElementById('pres');if(!el)return;
 if(!g){el.innerHTML=P.age>0&&P.age<18?'<b>Perfil de menor de edad.</b><div class="sub" style="margin-top:4px">La app solo registra lo que se come, sin meta de calorías ni objetivo de bajar de peso. Si hay dudas sobre su alimentación, conviene consultar a un pediatra o nutricionista.</div>':'<div class="sub">Completa edad (18 o más), estatura y peso para calcular tu meta.</div>';return}
 el.innerHTML=`<div class="sub">Metabolismo basal (Mifflin-St Jeor): <b>${F(g.bmr)} kcal</b> · Gasto diario estimado: <b>${F(g.tdee)} kcal</b></div>
 <div class="m" style="margin-top:8px"><span>Bajar: <b>${F(g.Bajar)}</b> kcal</span><span>Mantener: <b>${F(g.Mantener)}</b></span><span>Subir: <b>${F(g.Subir)}</b></span></div>
 <div class="tag" style="margin-top:8px">Bajar = 15% menos, con un mínimo de ${F(g.floor)} kcal. Subir = 10% más. Son estimaciones, no indicaciones médicas. Los macros se reparten 20% proteína, 50% carbohidratos y 30% grasa.</div>`}
function fromAyu(){let j=null;try{j=JSON.parse(localStorage.getItem('ayunova:data')||'null')}catch(e){}
 if(!j){toast('No encontré datos de AyuNova en este teléfono. Escribe la edad a mano.');return}
 const P=D.profile;if(!(j.profile&&j.profile.edad>0)){toast('AyuNova no tiene la edad guardada todavía.');return}
 P.age=j.profile.edad;P.src='AyuNova: edad';save();toast('Edad traída de AyuNova');render()}
/* ===== Medidas compartidas con Mi rutina y AyuNova (medidas.js) ===== */
const CMN={mirutina:'Mi rutina',ayunova:'AyuNova',calorias:'Calorías'};
const cmOk=()=>!!(window.CLM&&CLM.available());
const fd=f=>new Date(f+'T12:00').toLocaleDateString('es-CL',{day:'numeric',month:'short'});
function cmPull(){if(!cmOk())return false;const u=CLM.ultimo(),P=D.profile;let ch=false;
 if(u.peso&&P.w!==u.peso.v){P.w=u.peso.v;ch=true}
 const e=CLM.estatura();if(e!=null&&P.h!==e){P.h=e;ch=true}
 if(ch){P.src='';save()}return ch}
function cmRefresh(){const a=document.activeElement;if(S.tab==='perfil'&&!(a&&a.tagName==='INPUT'))render()}
function cmSync(){if(!cmOk())return;const P=D.profile;CLM.copiaUnica('calorias',{w:P.w,h:P.h});
 const recs=!CLM.ultimo().peso&&P.w?[{f:iso(new Date()),peso:P.w}]:[]; // un peso suelto sin fecha solo se usa si no hay ninguno compartido
 const r=CLM.importar('calorias',recs,P.h||null);let t='';
 if(r&&r.est)t='Estatura distinta en otra app ('+F1(r.est.otro)+' cm). Quedó '+F1(r.est.quedo)+' cm.';
 const ch=cmPull();CLM.marcar('calorias');if(t)toast(t);if(ch||t)cmRefresh()}
function cmChip(){if(!cmOk())return '';const v=CLM.vistoEn('calorias');let t;
 if(!v.length)t='aún no vistas en Mi rutina ni AyuNova';else{const m=Math.round((Date.now()-v[0].t)/60000);t='visto en '+CMN[v[0].app]+' '+(m<2?'ahora':m<60?'hace '+m+' min':m<1440?'hace '+Math.round(m/60)+' h':'hace '+Math.round(m/1440)+' d')}
 return `<div style="font-size:12px;padding:4px 10px;border-radius:8px;background:#e3f1e8;color:#1f6b3d;display:inline-block;margin:6px 0">🔗 Medidas compartidas · ${t}</div>`}
function saveMed(){const g=id=>{const v=document.getElementById(id).value.replace(',','.').trim();return v===''?null:+v};
 const w=g('mp'),h=g('mh'),c=g('mc'),a=g('ma'),R=CLM.RANGE||{peso:[20,400],est:[100,230],cint:[30,250],cad:[30,250]},P=D.profile;
 const bad=(k,v,n)=>v!=null&&!(v>=R[k][0]&&v<=R[k][1])?n+' va entre '+R[k][0]+' y '+R[k][1]:'';
 if(w==null&&h==null&&c==null&&a==null){toast('Anota al menos una medida');return}
 const e=bad('peso',w,'El peso')||bad('est',h,'La estatura')||bad('cint',c,'La cintura')||bad('cad',a,'La cadera');if(e){toast(e);return}
 if(!cmOk()){if(w!=null)P.w=w;if(h!=null)P.h=h;P.src='';save();render();toast('Guardado solo en esta app (este teléfono no permite compartir medidas)');return}
 const o={};if(w!=null)o.peso=w;if(c!=null)o.cint=c;if(a!=null)o.cad=a;
 if(Object.keys(o).length)CLM.set('calorias',iso(new Date()),o);
 if(h!=null&&h!==P.h)CLM.setEst('calorias',h);
 cmPull();CLM.marcar('calorias');render();toast('Medidas guardadas')}
function delMed(f){if(!confirm('¿Borrar las medidas del '+fd(f)+'? También se borran en Mi rutina y AyuNova.'))return;CLM.borrar('calorias',f);cmPull();render()}
function medCard(){if(!cmOk())return `<div class="card"><h1>Medidas</h1><div class="sub">Este teléfono no permite compartir medidas entre apps. Anota peso y estatura aquí.</div>${medForm()}</div>`;
 const u=CLM.ultimo(),L=CLM.lista().slice().reverse().slice(0,15);
 return `<div class="card"><h1>Medidas</h1>${cmChip()}<div class="sub">Se comparten con Mi rutina y AyuNova en este teléfono. Escribe solo lo que mediste hoy.</div>${medForm(u)}
 <h2>Historial</h2>${L.length?L.map(x=>`<div class="it"><div>${fd(x.f)}<small>${[x.peso!=null?F1(x.peso)+' kg':null,x.cint!=null?'cintura '+F1(x.cint):null,x.cad!=null?'cadera '+F1(x.cad):null].filter(Boolean).join(' · ')}</small></div><button class="x" onclick="delMed('${x.f}')" aria-label="Borrar">✕</button></div>`).join(''):'<div class="sub">Aún no hay medidas.</div>'}</div>`}
function medForm(u){const P=D.profile,ph=(v,f)=>v!=null?F1(v)+(f?' · '+fd(f):''):'',pw=u&&u.peso?u.peso:null,pc=u&&u.cint?u.cint:null,pa=u&&u.cad?u.cad:null;
 return `<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><div><h2>Peso (kg)</h2><input id="mp" type="text" inputmode="decimal" placeholder="${esc(pw?ph(pw.v,pw.f):P.w?F1(P.w):'')}"></div><div><h2>Estatura (cm)</h2><input id="mh" type="text" inputmode="decimal" placeholder="${esc(P.h?F1(P.h):'')}"></div>
 <div><h2>Cintura (cm)</h2><input id="mc" type="text" inputmode="decimal" placeholder="${esc(pc?ph(pc.v,pc.f):'')}"></div><div><h2>Cadera (cm)</h2><input id="ma" type="text" inputmode="decimal" placeholder="${esc(pa?ph(pa.v,pa.f):'')}"></div></div>
 <button class="btn" style="margin-top:10px" onclick="saveMed()">Guardar medidas de hoy</button>`}
function viewPerfil(){const P=D.profile;return `<div class="app two"><div class="card"><h1>Mi perfil</h1><div class="sub">Con esto se calcula tu meta diaria. Se guarda solo en este teléfono.</div>
 <button class="btn o" onclick="fromAyu()">Traer edad desde AyuNova</button>
 ${P.src?`<div class="tag" style="margin-top:6px">${esc(P.src)}</div>`:''}
 <h2>Sexo</h2><select onchange="pset('sex',this.value)"><option value="M" ${P.sex==='M'?'selected':''}>Hombre</option><option value="F" ${P.sex==='F'?'selected':''}>Mujer</option></select>
 <h2>Edad</h2><input type="number" inputmode="numeric" value="${P.age||''}" oninput="pset('age',this.value)">
 <h2>Actividad física</h2><select onchange="pset('act',this.value)">${ACT.map(a=>`<option value="${a[1]}" ${a[1]===P.act?'selected':''}>${a[0]}</option>`).join('')}</select></div>
 ${medCard()}
 <div class="card"><h1>Tu meta</h1><div class="sum" id="pres" style="background:#fff"></div></div></div>`}

/* ===== DATOS: respaldo, alimentos propios, fuentes ===== */
function dl(name,text){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'application/json'}));a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},500)}
async function exportData(){const withPh=document.getElementById('wph')&&document.getElementById('wph').checked;
 const out={app:'calorias',v:1,exported:Date.now(),data:D,photos:withPh?await phAll():{}};if(cmOk())out.medidas={lista:CLM.lista(),est:CLM.estatura()};
 D.lastBackup=Date.now();out.data=D;save();dl('calorias-respaldo-'+TODAY+'.json',JSON.stringify(out));toast('Respaldo descargado');render()}
const ob2=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
function importData(inp){const f=inp.files[0];if(!f)return;const r=new FileReader();r.onload=()=>{let j;try{j=JSON.parse(r.result)}catch(e){toast('El archivo no es válido');return}
 if(!j||j.app!=='calorias'||!j.data||!Array.isArray(j.data.entries)){toast('Este archivo no es un respaldo de Mis Calorías');return}
 modal(`<h1>Restaurar respaldo</h1><p>Se reemplazarán los datos actuales por los del archivo: ${j.data.entries.length} registros, ${(j.data.preps||[]).length} preparaciones. Antes se guarda una copia para poder deshacer.</p><button class="btn" id="rok">Restaurar</button><button class="btn d" onclick="closeModal()">Cancelar</button>`);
 document.getElementById('rok').onclick=async()=>{let nd;try{nd=cleanData(j.data)}catch(e){toast('El respaldo tiene datos dañados');return}
 try{localStorage.setItem(KEY+'-prev',JSON.stringify({t:Date.now(),d:D}))}catch(e){toast('No pude guardar la copia previa; no restauré nada');return}
 D=nd;for(const[id,u] of Object.entries(ob2(j.photos)))await phPut(id,u);D.lastBackup=Date.now();save();
 if(cmOk()&&j.medidas&&Array.isArray(j.medidas.lista))CLM.importar('calorias',j.medidas.lista.map(x=>x&&{f:x.f,peso:x.peso,cint:x.cint,cad:x.cad}),j.medidas.est);
 closeModal();toast('Respaldo restaurado. Puedes deshacerlo en Datos.');render();cmSync()}};r.readAsText(f)}
function wipe(){if(!confirm('¿Borrar TODOS los datos de esta app en este teléfono? Las medidas compartidas con Mi rutina y AyuNova NO se borran. No se puede deshacer.'))return;[KEY,KEY+'-prev',KEY+'-danado',PINK].forEach(k=>localStorage.removeItem(k));indexedDB.deleteDatabase('calorias-photos');location.reload()}
function viewDatos(){const dias=D.lastBackup?Math.floor((Date.now()-D.lastBackup)/MSEC):null;
 return `<div class="app two"><div class="card"><h1>Respaldo</h1><div class="sub">${dias==null?'Aún no has hecho un respaldo.':'Último respaldo: hace '+dias+' días.'} Tus datos viven solo en este teléfono: si lo pierdes o desinstalas la app, se pierden. La app te avisa cuando pasa una semana.</div>
 <label class="sub" style="display:block;margin-top:8px"><input type="checkbox" id="wph" checked> Incluir fotos (pesa más)</label>
 <button class="btn" onclick="exportData()">Descargar respaldo</button>
 <h2>Restaurar desde un archivo</h2><input type="file" accept="application/json,.json" onchange="importData(this)"></div>
 ${seguridadCard()}
 <div class="card"><h1>Mis alimentos propios</h1>${D.mine.length?D.mine.map(a=>`<div class="it"><div>${esc(a.name)}<small>${F(a.k)} kcal · P ${F1(a.p)} · C ${F1(a.c)} · G ${F1(a.fa)} por 100 g</small></div><button class="x" onclick="delFood(${a.id})">✕</button></div>`).join(''):'<div class="sub" style="margin-top:6px">Aún no tienes. Créalos desde Hoy o Preparar.</div>'}</div>
 <div class="card full"><h1>Fuentes y avisos</h1>
 <p class="sub" style="margin-top:6px">Esta app es una guía y no reemplaza a un nutricionista ni a un médico. Las calorías son estimaciones: cambian con la cocción, la marca y la forma de pesar. No es adecuada para menores de edad como herramienta de dieta, ni para personas con trastornos alimentarios.</p>
 <p class="sub" style="margin-top:8px"><b>Alimentos comunes:</b> USDA FoodData Central (dominio público, CC0). Datos en inglés traducidos en los nombres comunes; los porciones también son del USDA. <a href="https://fdc.nal.usda.gov" target="_blank" rel="noopener">fdc.nal.usda.gov</a></p>
 <p class="sub" style="margin-top:8px"><b>Productos de Chile:</b> contiene información de Open Food Facts, disponible bajo la licencia ODbL; el contenido individual bajo DbCL. Son datos colaborativos y pueden tener errores. <a href="https://world.openfoodfacts.org" target="_blank" rel="noopener">openfoodfacts.org</a></p>
 <p class="sub" style="margin-top:8px"><b>Ayudar a completar la base:</b> si un producto chileno no aparece o no tiene calorías, puedes agregarlo a Open Food Facts (cuenta gratuita) y quedará disponible para todos. <a href="https://world.openfoodfacts.org/cgi/product.pl?type=search_or_add" target="_blank" rel="noopener">Agregar un producto</a></p>
 <p class="sub" style="margin-top:8px">Base cargada: ${DB.cur.length} alimentos comunes en español, ${F(DB.usda.length)} del USDA y ${F(DB.off.length)} productos chilenos.</p>
 <button class="btn d" onclick="wipe()">Borrar todos mis datos</button></div></div>`}

/* ===== Deshacer restauración, PIN opcional e información ===== */
const PINK='calorias:pin';
function pinCfg(){try{return JSON.parse(localStorage.getItem(PINK)||'null')}catch(e){return null}}
async function hashPin(pin,salt){const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(salt+':'+pin));return Array.from(new Uint8Array(b)).map(x=>x.toString(16).padStart(2,'0')).join('')}
function undoRestore(){let p=null;try{p=JSON.parse(localStorage.getItem(KEY+'-prev'))}catch(e){}
 if(!p||!p.d){toast('No hay nada que deshacer');return}
 if(!confirm('¿Volver a los datos que tenías antes de restaurar el respaldo?'))return;
 try{D=cleanData(p.d)}catch(e){toast('La copia previa está dañada');return}
 localStorage.removeItem(KEY+'-prev');save();render();toast('Restauración deshecha');cmSync()}
function dlBad(){const r=localStorage.getItem(KEY+'-danado');if(r)dl('calorias-datos-danados-'+TODAY+'.json',r)}
function seguridadCard(){
 const has=!!pinCfg(),prev=!!localStorage.getItem(KEY+'-prev'),bad=!!localStorage.getItem(KEY+'-danado');
 return `<div class="card"><h1>Seguridad</h1>
 ${window.crypto&&crypto.subtle?`<h2>Bloqueo con PIN (opcional)</h2><div class="sub">${has?'PIN activado: se pide al abrir la app.':'Sin PIN: la app abre directo.'} Es solo una traba de pantalla: no cifra los datos ni el respaldo.</div>
 ${has?`<button class="btn o" onclick="pinForm('change')">Cambiar PIN</button><button class="btn o" onclick="pinForm('remove')">Quitar PIN</button>`:`<button class="btn o" onclick="pinForm('set')">Activar PIN</button>`}`:''}
 ${prev?`<h2>Última restauración</h2><div class="sub">Guardé una copia de tus datos antes de restaurar.</div><button class="btn o" onclick="undoRestore()">Deshacer restauración</button>`:''}
 ${bad?`<h2>Datos dañados</h2><div class="sub">Al abrir, tus datos estaban dañados. Guardé una copia aparte.</div><button class="btn o" onclick="dlBad()">Descargar copia dañada</button>`:''}</div>`}
function pinForm(mode){const c=pinCfg();
 modal(`<h1>${mode==='set'?'Activar PIN':mode==='change'?'Cambiar PIN':'Quitar PIN'}</h1>
 ${mode!=='set'?'<h2>PIN actual</h2><input id="pcur" type="password" inputmode="numeric" maxlength="6" autocomplete="off">':''}
 ${mode!=='remove'?'<h2>PIN nuevo (4 a 6 números)</h2><input id="pn1" type="password" inputmode="numeric" maxlength="6" autocomplete="off"><h2>Repite el PIN nuevo</h2><input id="pn2" type="password" inputmode="numeric" maxlength="6" autocomplete="off">':''}
 <div class="sub" style="margin-top:8px">Si lo olvidas, solo podrás entrar borrando los datos de la app y restaurando un respaldo.</div>
 <button class="btn" onclick="pinSave('${mode}')">Guardar</button><button class="btn d" onclick="closeModal()">Cancelar</button>`)}
async function pinSave(mode){const g=i=>(document.getElementById(i)||{}).value||'',c=pinCfg();
 if(c&&mode!=='set'&&await hashPin(g('pcur'),c.s)!==c.h){toast('El PIN actual no es correcto');return}
 if(mode==='remove'){localStorage.removeItem(PINK);closeModal();toast('PIN quitado');render();return}
 if(!/^\d{4,6}$/.test(g('pn1'))){toast('El PIN debe tener de 4 a 6 números');return}
 if(g('pn1')!==g('pn2')){toast('Los PIN no coinciden');return}
 const s=Array.from(crypto.getRandomValues(new Uint8Array(8))).map(x=>x.toString(16).padStart(2,'0')).join('');
 localStorage.setItem(PINK,JSON.stringify({s,h:await hashPin(g('pn1'),s)}));closeModal();toast('PIN activado');render()}
function lockScreen(){const c=pinCfg();if(!c||!(window.crypto&&crypto.subtle))return Promise.resolve();
 return new Promise(res=>{let fails=0,until=0;const d=document.createElement('div');d.className='lock';
  d.innerHTML='<div class="mbox"><h1>Mis Calorías</h1><div class="sub">Escribe tu PIN</div><input id="lpin" type="password" inputmode="numeric" maxlength="6" autocomplete="off"><button class="btn" id="lok">Entrar</button><button class="btn d" id="lforgot">Olvidé mi PIN</button></div>';
  document.body.appendChild(d);const inp=d.querySelector('#lpin');inp.focus();
  const go=async()=>{if(Date.now()<until){toast('Espera unos segundos');return}
   if(await hashPin(inp.value,c.s)===c.h){d.remove();res()}else{fails++;inp.value='';toast('PIN incorrecto');if(fails>=5){until=Date.now()+30000;fails=0}}};
  d.querySelector('#lok').onclick=go;inp.onkeydown=e=>{if(e.key==='Enter')go()};
  d.querySelector('#lforgot').onclick=()=>{if(confirm('Para entrar sin PIN hay que borrar TODOS los datos de la app en este teléfono (luego puedes restaurar un respaldo). ¿Borrar?'))wipe()}})}
function info(){modal(`<h1>Mis Calorías <small style="font-size:13px;color:var(--mut)">v${VER}</small></h1>
 <p class="sub" style="margin:8px 0"><b>Qué hace:</b> registra lo que comes, calcula calorías y macros y los compara con tu meta diaria.</p>
 <p class="sub" style="margin:8px 0"><b>Tus datos:</b> quedan solo en este teléfono. No hay cuenta ni servidor. Haz respaldos desde la pestaña Datos.</p>
 <p class="sub" style="margin:8px 0"><b>Internet:</b> solo al escanear un código que no está en la base. Se consulta Open Food Facts y solo se envía el número del código.</p>
 <p class="sub" style="margin:8px 0"><b>Aviso:</b> no reemplaza a un nutricionista ni a un médico. Los valores son estimaciones.</p>
 <button class="btn" onclick="closeModal()">Cerrar</button>`)}

/* ===== Render ===== */
function render(){
 const v={hoy:viewHoy,prep:viewPrep,hist:viewHist,perfil:viewPerfil,datos:viewDatos}[S.tab]();
 $('#main').innerHTML=v;
 $('#nav').innerHTML=[['hoy','Hoy'],['prep','Preparar'],['hist','Historial'],['perfil','Perfil'],['datos','Datos']].map(t=>`<button class="${S.tab===t[0]?'on':''}" onclick="S.tab='${t[0]}';render();window.scrollTo(0,0)">${t[1]}</button>`).join('')+'<button class="inf" onclick="info()" aria-label="Información">i</button>';
 if(S.tab==='hoy'&&S.add.key)updAdd();
 if(S.tab==='prep')updB();
 if(S.tab==='perfil')updPerfil();
 hydrate()}
function intro(){if(D.seenIntro)return;modal(`<h1>Antes de empezar</h1><p class="sub" style="margin:8px 0">Mis Calorías es una guía para registrar lo que comes. No reemplaza a un nutricionista ni a un médico, y los valores son estimaciones.</p><p class="sub">No uses metas de calorías ni dietas con menores de edad sin indicación de un pediatra o nutricionista. Tus datos se guardan solo en este teléfono: haz respaldos de vez en cuando.</p><p class="sub" style="margin-top:8px">Al escanear un código que no está en la base se consulta Open Food Facts por internet (solo se envía el número del código).</p><button class="btn" onclick="D.seenIntro=true;save();closeModal()">Entiendo</button>`)}
async function boot(){
 $('#main').innerHTML='<div class="app"><div class="card">Cargando base de alimentos…</div></div>';
 try{const[c,o,u]=await Promise.all(['curated','off_cl','usda'].map(n=>fetch('data/'+n+'.json').then(r=>{if(!r.ok)throw new Error(n);return r.json()})));DB.cur=c;DB.off=o;DB.usda=u;indexDB()}
 catch(e){$('#main').innerHTML='<div class="app"><div class="card">No pude cargar la base de alimentos. Revisa tu conexión y recarga.</div></div>';return}
 if(pinCfg())await lockScreen();
 render();intro();cmSync();if(window.CLM)CLM.vigilar(()=>{if(cmPull())cmRefresh()});document.addEventListener('visibilitychange',()=>{if(!document.hidden&&cmOk()){CLM.marcar('calorias');if(cmPull())cmRefresh()}});if(_bad)toast('Tus datos estaban dañados: guardé una copia aparte (pestaña Datos).');
 if('serviceWorker' in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('sw.js').catch(()=>{});
}
boot();
