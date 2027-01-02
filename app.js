/* Gramo a Gramo — PWA sin build. Datos solo en el teléfono (localStorage + IndexedDB para fotos).
   Antes se llamaba "Mis Calorías": se mantiene la misma clave de datos para no perder nada. */
const KEY='calorias:data';
const OBJ=['Bajar','Mantener','Subir'];
const DEF_MEALS=[[1,'Desayuno','🍳',1],[2,'Snack AM','🍎',0],[3,'Almuerzo','🍲',1],[4,'Snack PM','🥜',0],[5,'Once','☕',0],[6,'Cena','🌙',1]];
const defMeals=()=>DEF_MEALS.map(m=>({id:m[0],name:m[1],icon:m[2],on:!!m[3]}));
const ACT=[['Sedentario (poco ejercicio)',1.2],['Ligero (1–3 días por semana)',1.375],['Moderado (3–5 días)',1.55],['Alto (6–7 días)',1.725]];
const RANGES={'4s':28,'3m':91,'6m':182,'1a':365};
const BC='<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><g fill="currentColor"><rect x="2" y="5" width="2" height="14"/><rect x="6" y="5" width="1" height="14"/><rect x="9" y="5" width="3" height="14"/><rect x="14" y="5" width="1" height="14"/><rect x="17" y="5" width="2" height="14"/><rect x="21" y="5" width="1" height="14"/></g></svg>';
const DB={cur:[],off:[],usda:[],curW:[],offW:[],usdaW:[]};
const $=s=>document.querySelector(s);
const F=n=>Math.round(n).toLocaleString('es-CL');
const num=v=>{const x=parseFloat(String(v).trim().replace(',','.'));return isFinite(x)?x:0};
const F1=n=>String(Math.round(n*10)/10).replace('.',',');
const F2=n=>String(Math.round(n*100)/100).replace('.',',');
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const TODAY=iso(new Date());
/* ===== Seguridad: validación de datos ===== */
const VER='2.0',RE_DATE=/^\d{4}-\d{2}-\d{2}$/,RE_PH=/^p\d{1,12}$/,RE_KEY=/^[comur]:\d{1,9}$/,RE_IMG=/^data:image\/(png|jpe?g|webp);base64,[A-Za-z0-9+\/=]+$/;
function nm(v,d){v=(v===null||v===''||typeof v==='object'||typeof v==='boolean')?NaN:+v;return Number.isFinite(v)?v:(d||0)}
function tx(v,n){return String(v==null?'':v).slice(0,n||120)}
function pidOk(v){return typeof v==='string'&&RE_PH.test(v)?v:null}
function cleanData(j){
 if(!j||typeof j!=='object'||Array.isArray(j))throw new Error('datos');
 const arr=v=>Array.isArray(v)?v:[],ob=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
 const P=ob(j.profile),PL=ob(j.plan);
 const o={profile:{sex:['M','F','N','P'].includes(P.sex)?P.sex:'M',nac:RE_DATE.test(P.nac||'')?P.nac:'',age:nm(P.age),h:nm(P.h),w:nm(P.w),act:nm(P.act,1.375),src:tx(P.src,80)},
  plan:{obj:OBJ.includes(PL.obj)?PL.obj:(OBJ.includes(j.goal)?j.goal:'Mantener'),target:nm(PL.target),rate:['lig','nor','agr','cus'].includes(PL.rate)?PL.rate:'nor',grams:nm(PL.grams),start:RE_DATE.test(PL.start)?PL.start:'',startW:nm(PL.startW),gnow:nm(PL.gnow),cambios:arr(PL.cambios).slice(0,60).map(c=>ob(c)).filter(c=>RE_DATE.test(c.f||'')&&nm(c.g)>0).map(c=>({f:c.f,g:Math.round(nm(c.g)),rate:['lig','nor','agr','cus'].includes(c.rate)?c.rate:'cus'}))},
  meals:[],entries:[],recipes:[],mine:[],codes:{},favs:[],recents:[],lastBackup:nm(j.lastBackup),seenIntro:!!j.seenIntro,nid:1};
 let mx=0;const id=v=>{v=Math.trunc(nm(v));if(v>mx)mx=v;return v};
 const mac=x=>({k:nm(x.k),p:nm(x.p),c:nm(x.c),fa:nm(x.fa),fi:nm(x.fi)});
 const seen=new Set();
 for(const m0 of arr(j.meals)){const m=ob(m0),n=tx(m.name,30).trim();if(!n||seen.has(n))continue;seen.add(n);o.meals.push({id:id(m.id),name:n,icon:tx(m.icon,4)||'🍽️',on:!!m.on})}
 if(!o.meals.length)o.meals=defMeals();
 for(const e0 of arr(j.entries)){const e=ob(e0);if(!RE_DATE.test(e.date))continue;
  const r={id:id(e.id),date:e.date,meal:tx(e.meal,30).trim()||'Otros',name:tx(e.name),desc:tx(e.desc),g:nm(e.g),...mac(e)};
  if(e.per&&typeof e.per==='object')r.per=mac(e.per);
  if(e.rec&&typeof e.rec==='object'){r.rec=mac(e.rec);r.por=nm(e.por)}
  if(e.rid!=null)r.rid=id(e.rid);
  if(e.prepId!=null)r.prepId=id(e.prepId);
  const ph=pidOk(e.photo);if(ph)r.photo=ph;o.entries.push(r)}
 let rs=arr(j.recipes);
 if(!Array.isArray(j.recipes)&&Array.isArray(j.preps)){const m=new Map();for(const p of arr(j.preps)){const q=ob(p),k=tx(q.name),c=m.get(k);if(!c||nm(q.id)>=nm(c.id))m.set(k,q)}rs=[...m.values()]} // versión anterior: queda la última de cada nombre
 for(const q of rs){const p=ob(q),t=ob(p.tot);
  o.recipes.push({id:id(p.id),name:tx(p.name),ver:Math.max(1,Math.trunc(nm(p.ver,1))),
   ings:arr(p.ings).map(i0=>{const i=ob(i0);return{key:RE_KEY.test(i.key)?i.key:'',name:tx(i.name),lab:i.lab==null?null:tx(i.lab,40),s:Math.trunc(nm(i.s)),g:nm(i.g),...mac(i),multi:!!i.multi}}),
   tot:{...mac(t),w:nm(t.w)},photo:pidOk(p.photo),date:RE_DATE.test(p.date)?p.date:TODAY})}
 for(const m0 of arr(j.mine)){const m=ob(m0);o.mine.push({id:id(m.id),code:String(m.code||'').replace(/\D/g,'').slice(0,14),name:tx(m.name,80),k:nm(m.k),p:nm(m.p),c:nm(m.c),fa:nm(m.fa),por:nm(m.por)})}
 for(const [c,v0] of Object.entries(ob(j.codes)).slice(0,2000)){const v=ob(v0);if(/^\d{8,14}$/.test(c)&&RE_KEY.test(v.k||''))o.codes[c]={k:v.k,n:tx(v.n,120)}}
 o.favs=arr(j.favs).filter(k=>RE_KEY.test(k)).slice(0,500);o.recents=arr(j.recents).filter(k=>RE_KEY.test(k)).slice(0,8);
 o.nid=Math.max(nm(j.nid,1),mx,10);return o}
const norm=s=>(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
const MSEC=864e5;

/* ===== Estado persistente ===== */
let D={profile:{sex:'M',nac:'',age:0,h:0,w:0,act:1.375,src:''},plan:{obj:'Mantener',target:0,rate:'nor',grams:0,start:'',startW:0,gnow:0,cambios:[]},meals:defMeals(),entries:[],recipes:[],mine:[],codes:{},favs:[],recents:[],lastBackup:0,seenIntro:false,nid:10};
let _bad=false;
try{const raw=localStorage.getItem(KEY);if(raw){let j=null;try{j=JSON.parse(raw)}catch(e){}
 if(j){try{D=cleanData(j)}catch(e){j=null}}
 if(!j){localStorage.setItem(KEY+'-danado',raw);_bad=true}}}catch(e){}
function save(){try{localStorage.setItem(KEY,JSON.stringify(D))}catch(e){toast('No pude guardar: el teléfono no tiene espacio o bloqueó el almacenamiento.')}}
const nid=()=>{D.nid++;return D.nid};
const newB=()=>({open:false,rid:null,name:'',ings:[],photo:null,pick:null});
const S={tab:'hoy',date:TODAY,selDate:TODAY,mon:{y:+TODAY.slice(0,4),m:+TODAY.slice(5,7)-1},hs:'cal',hr:'7d',pr:'6m',ad:null,b:newB(),pd:null};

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
function toastU(t,fn){const e=$('#toast');e.innerHTML='';const sp=document.createElement('span');sp.textContent=t+'  ';const b=document.createElement('button');b.textContent='Deshacer';b.style.cssText='background:#fff;color:#1f3a2c;border:0;border-radius:12px;padding:6px 12px;font:inherit;font-weight:700;margin-left:8px;cursor:pointer';b.onclick=()=>{e.style.display='none';fn()};e.append(sp,b);e.style.display='block';clearTimeout(toast.t);toast.t=setTimeout(()=>e.style.display='none',9000)}
function dateLabel(d){const x=new Date(d+'T12:00');const s=x.toLocaleDateString('es-CL',{weekday:'short',day:'numeric',month:'short'});return (d===TODAY?'Hoy · ':'')+s}

function modal(html){const m=$('#modal');m.className='overlay';m.innerHTML='<div class="mbox">'+html+'</div>';m.style.display='grid'}
function closeModal(){const m=$('#modal');m.style.display='none';m.innerHTML='';m.className='overlay';if(S.ad)renderSheet()}
const mealOpts=(cur,id)=>{const names=[...new Set(D.meals.map(m=>m.name).concat(cur?[cur]:[]))];return `<select id="${id}">${names.map(n=>`<option ${n===cur?'selected':''}>${esc(n)}</option>`).join('')}</select>`};
const MES=['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
const fmtD=f=>{const d=+f.slice(8),m=MES[+f.slice(5,7)-1];return d+' '+m};
const fmtL=f=>{const d=+f.slice(8),m=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'][+f.slice(5,7)-1];return d+' de '+m+' de '+f.slice(0,4)};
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
 if(/^\d{8,14}$/.test(q)){const cs=[q];if(q.length===12)cs.push('0'+q);if(q.length===13&&q[0]==='0')cs.push(q.slice(1));D.mine.forEach(a=>{if(a.code&&cs.includes(a.code))out.m.push('m:'+a.id)});const i=DB.off.findIndex(a=>cs.includes(a[0]));if(i>=0)out.o.push('o:'+i);D.codes&&cs.forEach(c=>{const v=D.codes[c];if(v&&getFood(v.k)&&!out.m.includes(v.k))out.m.push(v.k)});out.code=q;return out}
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

/* ===== Metas y gasto ===== */
const dayEntries=d=>D.entries.filter(e=>e.date===d);
const dayTot=d=>dayEntries(d).reduce((a,e)=>({k:a.k+e.k,p:a.p+e.p,c:a.c+e.c,fa:a.fa+e.fa,fi:a.fi+(e.fi||0)}),{k:0,p:0,c:0,fa:0,fi:0});
const r10=x=>Math.round(x/10)*10;
function tdeeInfo(){const P=D.profile;if(!(P.age>=18)||!P.h||!P.w)return null;
 const bmr=10*P.w+6.25*P.h-5*P.age+(P.sex==='M'?5:P.sex==='F'?-161:-78);return{bmr,tdee:bmr*P.act,floor:P.sex==='M'?1500:1200,sex:P.sex}} // N/P: punto medio entre hombre y mujer, piso 1.200
/* g/semana vigentes: si el ritmo es en %, se recalcula con el peso actual (cada pesaje); si es "Personalizado", los que elegiste (con tope). */
function gramsNow(){const pl=D.plan;if(!pl||pl.obj==='Mantener')return 0;const w=curW();
 if(pl.rate&&pl.rate!=='cus'&&w>0&&D.profile.h>0){const im=GG.imc(w,D.profile.h),pc=GG.pctOf(pl.obj,pl.rate,im);if(pc)return Math.min(GG.gramsWeek(w,pc),GG.capGrams(pl.obj,w))}
 const g=pl.gnow>0?pl.gnow:pl.grams;return w>0&&g>0?Math.min(g,GG.capGrams(pl.obj,w)||g):g}
function goalsCalc(){const t=tdeeInfo();if(!t)return null;const pl=D.plan;let kcal,limited=false;
 if(pl.obj==='Mantener')kcal=r10(t.tdee);
 else if(gramsNow()>0){const r=GG.dailyGoal(t.tdee,pl.obj,gramsNow(),t.floor);kcal=r.kcal;limited=r.limited}
 else kcal=pl.obj==='Bajar'?Math.max(t.floor,r10(t.tdee*.85)):r10(t.tdee*1.1); // plan antiguo (15 % menos o 10 % más) hasta que lo configures
 return{...t,kcal,limited,obj:pl.obj,legacy:pl.obj!=='Mantener'&&!(pl.grams>0)}}
const goalKcal=()=>{const g=goalsCalc();return g?g.kcal:null};
/* Calorías gastadas: las publica Mi rutina en el almacenamiento compartido (cl_gasto_v1). */
function gasto(d){try{const j=JSON.parse(localStorage.getItem('cl_gasto_v1')||'null'),x=j&&j.dias&&j.dias[d],k=x?+x.k:0;return k>0&&k<6000?Math.round(k):0}catch(e){return 0}}
const gastoOk=()=>{try{return !!localStorage.getItem('cl_gasto_v1')}catch(e){return false}};
function curW(){if(cmOk()){const u=CLM.ultimo();if(u.peso)return u.peso.v}return D.profile.w}

/* ===== Comidas ===== */
function mealsFor(date){const es=dayEntries(date),has=n=>es.some(e=>e.meal===n),known=new Set(D.meals.map(m=>m.name));
 const l=D.meals.filter(m=>m.on||has(m.name));
 for(const e of es)if(!known.has(e.meal)){known.add(e.meal);l.push({id:0,name:e.meal,icon:'🍽️',on:false})}
 return l}

/* ===== HOY ===== */
function setDate(d){S.date=d;render()}
function shiftDate(n){S.sel=null;S.xo=null;S.date=GG.addDays(S.date,n);render()}
function banner(){const old=!D.lastBackup||Date.now()-D.lastBackup>7*MSEC;if(D.entries.length<3||!old)return'';
 const dias=D.lastBackup?Math.floor((Date.now()-D.lastBackup)/MSEC):null;
 return `<div class="banner full">${dias==null?'Aún no haces un respaldo.':'Hace '+dias+' días que no haces un respaldo.'} Tus datos viven solo en este teléfono. <a href="#" onclick="S.tab='aj';render();setTimeout(()=>{const e=document.getElementById('resp');if(e)e.scrollIntoView()},50);return false">Hacer respaldo</a></div>`}
const macL=e=>`P ${F1(e.p)} · C ${F1(e.c)} · G ${F1(e.fa)}`;
function entryRow(e,ed){const sub=e.rec?`${F2(e.por)} porc.`:esc(e.desc),sel=S.sel,ck=sel&&sel.has(e.id),op=S.xo&&S.xo.has(e.id);
 return `<div class="eit${ck?' sel':''}" onpointerdown="lpStart(event,${e.id})" onpointerup="lpEnd()" onpointerleave="lpEnd()" onpointercancel="lpEnd()" onclick="eTap(${e.id})" oncontextmenu="return false">${sel?`<span class="cbx">${ck?'☑':'☐'}</span>`:''}<div class="enm"><span class="en2">${esc(e.name)}</span>${op?`<small class="edt">${sub} · ${F(e.k)} kcal<br>${macL(e)}</small>`:''}</div><b>${F(e.k)}</b></div>`}
let _lp=null,_lpDone=false;
function lpStart(ev,id){_lpDone=false;clearTimeout(_lp);_lp=setTimeout(()=>{_lpDone=true;if(navigator.vibrate)navigator.vibrate(30);entryMenu(id)},550)}
function lpEnd(){clearTimeout(_lp)}
function eTap(id){if(_lpDone){_lpDone=false;return}
 if(S.sel){S.sel.has(id)?S.sel.delete(id):S.sel.add(id);render();return}
 S.xo=S.xo||new Set();S.xo.has(id)?S.xo.delete(id):S.xo.add(id);render()}
function entryMenu(id){const e=D.entries.find(x=>x.id===id);if(!e)return;
 modal(`<h1>${esc(e.name)}</h1><div class="sub">${esc(e.meal)} · ${F(e.k)} kcal</div>
 <button class="btn" onclick="closeModal();copyModal([${id}])">Copiar a otra fecha o comida</button><button class="btn sec" onclick="closeModal();editEntry(${id})">Editar</button><button class="btn d" onclick="closeModal();delEntries([${id}])">Eliminar</button><button class="btn o" onclick="closeModal()">Cerrar</button>`)}
function selStart(){S.sel=new Set();render()}
function selEnd(){S.sel=null;render()}
function selMeal(name){const ids=dayEntries(S.date).filter(e=>e.meal===name).map(e=>e.id),all=ids.length&&ids.every(i=>S.sel.has(i));ids.forEach(i=>all?S.sel.delete(i):S.sel.add(i));render()}
function copyModal(ids){const es=D.entries.filter(e=>ids.includes(e.id));if(!es.length)return;const same=new Set(es.map(e=>e.meal)).size===1?es[0].meal:'';
 const names=[...new Set(D.meals.filter(m=>m.on).map(m=>m.name).concat(same?[same]:[]))];
 modal(`<h1>Copiar ${es.length>1?es.length+' alimentos':'alimento'}</h1><h2>Día</h2><input id="cd" type="date" value="${GG.addDays(S.date,1)}"><h2>Comida</h2><select id="cm"><option value="">${same?'La misma ('+esc(same)+')':'La misma de cada alimento'}</option>${names.map(n=>`<option>${esc(n)}</option>`).join('')}</select>
 <div class="mfoot"><button class="btn sec" onclick="closeModal()">Cancelar</button><button class="btn" onclick="doCopy([${ids.join(',')}])">Copiar</button></div>`)}
function doCopy(ids){const d=document.getElementById('cd').value.trim(),m=document.getElementById('cm').value;if(!RE_DATE.test(d)){toast('Elige una fecha válida');return}
 const es=D.entries.filter(e=>ids.includes(e.id));es.forEach(e=>{const c=JSON.parse(JSON.stringify(e));c.id=nid();c.date=d;if(m)c.meal=m;D.entries.push(c)});
 save();closeModal();S.sel=null;toast(es.length+(es.length>1?' alimentos copiados':' alimento copiado')+' al '+dateLabel(d));render()}
function delEntries(ids){const es=D.entries.filter(e=>ids.includes(e.id));if(!es.length)return;
 const full=[...new Set(es.map(e=>e.meal+'|'+e.date))].some(k=>{const[m,d]=k.split('|'),all=dayEntries(d).filter(e=>e.meal===m);return all.length>1&&all.every(e=>ids.includes(e.id))});
 if(!confirm(es.length>1?`¿Eliminar ${es.length} alimentos?`:`¿Eliminar "${es[0].name}"?`))return;
 if(full&&!confirm('Vas a vaciar una comida completa. ¿Seguro? (podrás deshacer unos segundos)'))return;
 D.entries=D.entries.filter(e=>!ids.includes(e.id));S.sel=null;save();render();
 toastU(es.length>1?es.length+' alimentos eliminados':'Alimento eliminado',()=>{D.entries.push(...es);save();render()})}
function mealCard(m,date,ed){const l=dayEntries(date).filter(e=>e.meal===m.name),k=l.reduce((a,e)=>a+e.k,0),t=l.reduce((a,e)=>({p:a.p+e.p,c:a.c+e.c,fa:a.fa+e.fa}),{p:0,c:0,fa:0}),sel=S.sel&&S.tab==='hoy',allck=l.length&&sel&&l.every(e=>S.sel.has(e.id));
 return `<div class="card mc"><div class="mrow">${sel&&l.length?`<span class="cbx" data-m="${esc(m.name)}" onclick="selMeal(this.dataset.m)">${allck?'☑':'☐'}</span>`:''}<span class="mic">${esc(m.icon)}</span><b class="mn">${esc(m.name)}</b><span class="mk"><b>${F(k)}</b> kcal${l.length?`<small>P ${F(t.p)} · C ${F(t.c)} · G ${F(t.fa)}</small>`:''}</span>${ed&&!sel?`<button class="addb" data-m="${esc(m.name)}" onclick="openAdd(this.dataset.m)" aria-label="Agregar a ${esc(m.name)}">+</button>`:''}</div>
 ${l.length?l.map(e=>entryRow(e,ed)).join(''):'<div class="empty">Sin alimentos aún</div>'}</div>`}
/* Proyección a 30 días si se mantiene la ingesta del día (7.700 kcal ≈ 1 kg). Advertencia de mínimo: días pasados o hoy desde las 20:00. */
function projInfo(k,sp,date){const t=tdeeInfo();if(!t||!(k>0))return null;
 const fl=t.floor,late=date<TODAY||(date===TODAY&&new Date().getHours()>=20);
 if(k<fl){if(!late)return null;
  return{cls:'wa',short:'⚠️ Muy poco<br>Ver detalle ›',detail:`⚠️ Comiste ${F(k)} kcal: bajo el mínimo de ${F(fl)} kcal sin control profesional (1.500 hombres · 1.200 mujeres). Consulta a un médico o nutricionista.`}}
 const bal=k-(t.tdee+sp),kg=bal*30/7700,a=Math.abs(kg),n=(Math.round(a*10)/10).toLocaleString('es-CL',{minimumFractionDigits:1,maximumFractionDigits:1});
 let cls,short;
 if(a<0.3){cls='';short='Mantendrías tu<br>peso en un mes ›'}
 else if(kg<0){cls='';short=`Bajarías ≈${n} kg<br>en un mes ›`}
 else{cls='up';short=`Subirías ≈${n} kg<br>en un mes ›`}
 const w=a<0.3?'tu peso se mantendría':`tu peso ${kg<0?'bajaría':'subiría'} ≈ <b>${n} kg en 30 días</b>`;
 return{cls,short,detail:`<b>Si mantienes este ritmo:</b> ${w}.<br>Gasto diario estimado: ${F(t.tdee+sp)} kcal. Hoy: ${F(k)} kcal → ${bal<0?'déficit':'superávit'} de ${F(Math.abs(bal))} kcal/día.<br><span class="sub">Estimación (7.700 kcal ≈ 1 kg). Un solo día no define el mes.</span>`}}
function viewHoy(){
 const g=goalsCalc(),goal=g?g.kcal:null,t=dayTot(S.date),sp=gasto(S.date),total=goal!=null?goal+sp:null,left=total!=null?total-t.k:null,over=left!=null&&left<0;
 const gp=total?total*.2/4:null,gc=total?total*.5/4:null,gg=total?total*.3/9:null;
 const bar=(n,v,go,col)=>`<div class="row"><span><b>${n}</b><i style="font-style:normal">${F(v)}${go?'/'+F(go):''} g</i></span><div class="bar"><i style="width:${go?Math.min(100,v/go*100):0}%;background:${col}"></i></div></div>`;
 const pj=left!=null?projInfo(t.k,sp,S.date):null;
 const head=left!=null?`<div class="kr"><div class="kbig"><b class="${over?'neg':''}">${F(Math.abs(left))}</b><span>${over?'kcal de más':'kcal restantes'}</span></div>${pj?`<button class="pj ${pj.cls}" onclick="S.pj=!S.pj;render()" aria-expanded="${!!S.pj}">${pj.short}</button>`:''}</div>
  <div class="sub">Meta ${F(goal)} + Gastadas 🏋️ ${F(sp)} − Consumidas ${F(t.k)}</div>`
  :`<div class="kbig"><b>${F(t.k)}</b><span>kcal consumidas</span></div><div class="sub">${D.profile.age>0&&D.profile.age<18?'Perfil de menor de edad: solo registro, sin meta de calorías.':'Completa tu perfil y tu plan en <a href="#" onclick="S.tab=\'aj\';render();return false">Ajustes</a> para ver cuántas te quedan.'}</div>`;
 const note=g&&g.legacy?`<div class="sub" style="margin-top:6px">Usas la meta antigua (${D.plan.obj==='Bajar'?'15 % menos':'10 % más'}). Define tu ritmo en <a href="#" onclick="S.tab='aj';render();return false">Mi plan</a>.</div>`:g&&g.limited?`<div class="sub" style="margin-top:6px">⚠️ Tu ritmo pedía menos de ${F(g.floor)} kcal: dejé ese mínimo por seguridad.</div>`:'';
 const ed=true;
 return `<div class="app">${banner()}
 <div class="top"><div class="flex"><button class="ch" onclick="shiftDate(-1)" aria-label="Día anterior">◀</button><h1>${esc(dateLabel(S.date))}</h1><button class="ch" onclick="shiftDate(1)" aria-label="Día siguiente">▶</button></div><div class="flex">${S.sel?'':`<button class="ch" onclick="selStart()">☑ Seleccionar</button>`}<button class="inf" onclick="info('hoy')" aria-label="Información">i</button></div></div>
 ${S.date!==TODAY?`<a href="#" class="sub" onclick="setDate(TODAY);return false">Volver a hoy</a>`:''}
 <div class="card sumc">${head}<div class="mac3">${bar('Proteína',t.p,gp,'var(--p)')}${bar('Carbo',t.c,gc,'var(--c)')}${bar('Grasa',t.fa,gg,'var(--f)')}</div>${note}${pj&&S.pj?`<div class="pjd">${pj.detail}</div>`:''}</div>
 ${mealsFor(S.date).map(m=>mealCard(m,S.date,ed)).join('')}
 <div class="sub" style="text-align:center">Las comidas activas se cambian en Ajustes ▸ Mis comidas</div>
 ${S.sel?`<div class="stick"><div class="sub" style="margin-bottom:6px"><b>${S.sel.size}</b> seleccionado${S.sel.size===1?'':'s'} · toca un alimento o el cuadro de una comida</div><div class="mfoot inl"><button class="btn sec" onclick="selEnd()">Cancelar</button><button class="btn" ${S.sel.size?'':'disabled'} onclick="copyModal([...S.sel])">Copiar</button><button class="btn d" ${S.sel.size?'':'disabled'} onclick="delEntries([...S.sel])">Eliminar</button></div></div>`:''}</div>`}
function delEntry(id){D.entries=D.entries.filter(e=>e.id!==id);save();render()}
function editEntry(id){const e=D.entries.find(x=>x.id===id);if(!e)return;
 modal(`<h1>Editar registro</h1><div class="sub">${esc(e.name)}</div>
 ${e.per?`<h2>Gramos</h2><input id="eg" type="number" inputmode="decimal" value="${e.g}">`:''}
 ${e.rec?`<h2>Porciones</h2><input id="ep" type="text" inputmode="decimal" value="${F2(e.por)}">`:''}
 <h2>Comida</h2>${mealOpts(e.meal,'em')}<h2>Día</h2><input id="ed" type="date" value="${e.date}">
 <div class="mfoot"><button class="btn sec" onclick="closeModal()">Cancelar</button><button class="btn" onclick="saveEdit(${id})">Aceptar</button></div>`)}
function saveEdit(id){const e=D.entries.find(x=>x.id===id);if(!e)return;e.meal=document.getElementById('em').value;
 const d=document.getElementById('ed').value.trim();if(RE_DATE.test(d))e.date=d;
 const gi=document.getElementById('eg');if(gi&&e.per){const g=+gi.value;if(g>0){e.g=g;e.desc=F1(g)+' g';Object.assign(e,per(e.per,g))}}
 const pi=document.getElementById('ep');if(pi&&e.rec){const q=num(pi.value);if(q>0&&q<=50){e.por=q;e.desc=F2(q)+' porc.';e.k=e.rec.k*q;e.p=e.rec.p*q;e.c=e.rec.c*q;e.fa=e.rec.fa*q;e.fi=(e.rec.fi||0)*q}}
 save();closeModal();render()}

/* ===== Hoja ➕ Agregar ===== */
const recipeById=id=>D.recipes.find(r=>r.id===id);
function openAdd(meal){S.ad={meal,view:'list',tab:'todos',q:'',key:null,s:0,g:100,por:0.25};renderSheet()}
function closeSheet(){S.ad=null;stopScan();closeModal()}
function renderSheet(){const a=S.ad;if(!a)return;
 const h=a.view==='list'?sheetList(a):a.view==='food'?sheetFood(a):sheetRec(a),m=$('#modal');
 m.className='overlay sheetm';m.innerHTML='<div class="sbox">'+h+'</div>';m.style.display='grid';
 if(a.view==='food')updAdd();if(a.view==='rec')updRec()}
function usualAmts(f){const cnt=new Map();D.entries.forEach(e=>{if(!(e.g>0)||!e.per)return;let s=-1;if(e.key){if(e.key===f.key)s=e.s||0}else{for(let i=0;i<f.st.length;i++)if(e.name===stName(f,i)){s=i;break}}
 if(s<0)return;const g=Math.round(e.g*10)/10,id=s+'|'+g,c=cnt.get(id)||{s,g,n:0,last:0};c.n++;c.last=Math.max(c.last,e.id||0);cnt.set(id,c)});
 return[...cnt.values()].sort((a,b)=>b.n-a.n||b.last-a.last).slice(0,3)}
function rowA(k){const h=rowFor(k);if(!h||k[0]==='r')return h;const f=getFood(k);if(!f)return h;const u=usualAmts(f);if(!u.length)return h;
 const chips=`<span class="usl">${u.map(x=>`<span class="ch usc" onclick="event.stopPropagation();PICKG('${k}',${x.g},${x.s})">${F1(x.g)} g${f.st.length>1?' '+esc((f.st[x.s].l||'').toLowerCase()):''} <small>×${x.n}</small></span>`).join('')}</span>`;return h.replace('</span><small>',chips+'</span><small>')}
function PICKG(k,g,s){if(!S.ad)return;pickSheet(k);S.ad.s=s;S.ad.g=g;renderSheet()}
function rowFor(k){if(k[0]==='r'){const r=recipeById(+k.slice(2));return r?row(k,'🍲 '+r.name,'',F(r.tot.k)+' kcal total'):''}
 const f=getFood(k);return f?row(k,(f.src==='m'?'🥣 ':'')+f.name,f.sub,kcalLbl(f)):''}
function recMatches(q){const toks=norm(q).split(' ').filter(Boolean);return D.recipes.filter(r=>!toks.length||hit(norm(r.name).split(' '),toks,true)).map(r=>'r:'+r.id)}
function mineMatches(q){const toks=norm(q).split(' ').filter(Boolean);return D.mine.filter(a=>!toks.length||hit(norm(a.name).split(' '),toks,true)).map(a=>'m:'+a.id)}
function sheetRows(a){const q=norm(a.q),sec=(t,ks)=>ks.length?`<div class="sec">${t}</div>${ks.map(k=>rowA(k)).join('')}`:'';
 if(a.tab==='mis'){const r=recMatches(a.q),m=mineMatches(a.q);return sec('Mis recetas',r)+sec('Mis alimentos propios',m)||'<div style="cursor:default"><small>Aún no tienes. Créalas en la pestaña Recetas.</small></div>'}
 if(!q){const rc=D.recents.filter(k=>k[0]==='r'?recipeById(+k.slice(2)):getFood(k)).slice(0,8),fv=D.favs.filter(k=>getFood(k)&&!rc.includes(k)).slice(0,6);
  return sec('Recientes',rc)+sec('⭐ Favoritos',fv)+sec('Mis recetas y alimentos propios',recMatches('').concat(mineMatches('')).filter(k=>!rc.includes(k)))||'<div style="cursor:default"><small>Escribe para buscar entre miles de alimentos.</small></div>'}
 const r=searchAll(a.q),mine=r.m;
 const h=sec('Tus alimentos',mine)+sec('Alimentos comunes',r.c)+sec('Productos de Chile',r.o)+sec('Otros alimentos (USDA, en inglés)',r.u)+sec('Mis recetas',recMatches(a.q));
 const cr=r.code?`<div onclick="handleCode('${r.code}')"><span class="nm">🔎 ${h?'Buscar también en línea':'No está en la base: buscar en línea o crear'} el código ${r.code}</span></div>`:'';
 if(r.code)return h+cr;
 return h||'<div style="cursor:default"><small>Sin resultados. Prueba otra palabra o crea tu propio alimento en Recetas.</small></div>'}
function sheetList(a){return `<div class="top"><h1>Agregar a ${esc(a.meal)}</h1><button class="inf" onclick="info('add')" aria-label="Información">i</button></div>
 <div class="srow"><input id="sq" type="search" placeholder="Buscar alimento…" value="${esc(a.q)}" oninput="sSearch(this.value)" autocomplete="off"><button class="sqb" onclick="scan()" aria-label="Escanear código de barras">${BC}</button><button class="sqb" onclick="voz()" aria-label="Dictar alimentos">🎙</button></div>
 <div class="chips"><span class="ch ${a.tab==='todos'?'on':''}" onclick="sTab('todos')">Todos</span><span class="ch ${a.tab==='mis'?'on':''}" onclick="sTab('mis')">Mis recetas</span></div>
 <div class="sres" id="sres">${sheetRows(a)}</div>
 <div class="mfoot"><button class="btn sec" onclick="closeSheet()">Cancelar</button></div>`}
function sSearch(v){S.ad.q=v;const e=document.getElementById('sres');if(e)e.innerHTML=sheetRows(S.ad)}
function sTab(t){S.ad.tab=t;renderSheet()}
function sheetFood(a){const f=getFood(a.key);if(!f)return'';const st=f.st[a.s],isFav=D.favs.includes(f.key);
 const srcTxt={c:/^Empanada (de |napolitana)/.test(f.name)?'Estimación aproximada (promedio de tablas y fichas de Chile): varía según la empanadería y su tamaño':'Fuente: USDA FoodData Central',u:'Fuente: USDA FoodData Central (nombre en inglés)',o:'Fuente: Open Food Facts · dato colaborativo, puede tener errores',m:'Alimento propio'}[f.src];
 return `<div class="top"><h1>${esc(f.name)}</h1><button class="star" onclick="toggleFav('${f.key}')" aria-label="Favorito">${isFav?'★':'☆'}</button></div>${f.sub?`<div class="sub">${esc(f.sub)}</div>`:''}
 <div class="sres">${f.st.length>1?`<div class="chips">${f.st.map((x,n)=>`<span class="ch ${n===a.s?'on':''}" onclick="sS(${n})">${esc(x.l)}</span>`).join('')}</div><div class="tag">Las calorías cambian mucho entre crudo y cocido: elige cómo lo pesaste.</div>`:''}
 <div class="tag" style="margin-top:4px">Por 100 g: ${F(st.k)} kcal · P ${F1(st.p)} · C ${F1(st.c)} · G ${F1(st.fa)}</div>
 <div class="gr"><button onclick="stepG(-1)" aria-label="Menos">−</button><input id="gin" type="number" inputmode="decimal" value="${a.g}" oninput="setG(this.value)"><span>g</span><button onclick="stepG(1)" aria-label="Más">+</button></div>
 <div class="chips big">${[50,100,250].map(g=>`<span class="ch" onclick="usePor(${g})">${g} g</span>`).join('')}</div>
 ${unitOf(a)?`<h2>Porciones o unidades <small>(1 = ${F1(unitOf(a))} g)</small></h2><div class="gr"><button onclick="stepU(-1)" aria-label="Menos">−</button><input id="uin" type="text" inputmode="decimal" value="${F2(a.g/unitOf(a))}" oninput="setU(this.value)"><span>porc.</span><button onclick="stepU(1)" aria-label="Más">+</button></div>`:''}
 <div class="out" id="addout"></div>
 <details class="bcd"><summary>🔢 Código de barras${codeOf(f)?': '+esc(codeOf(f)):' (agregar)'}</summary><div class="tag" style="margin:4px 0">Son los números bajo las barras. Ejemplo: <b>7802910007338</b> (13 dígitos). Así el escáner reconocerá este alimento.</div><div class="gr"><input id="bcin" type="text" inputmode="numeric" maxlength="14" placeholder="7802910007338" value="${esc(codeOf(f))}" style="width:100%;font-size:18px"></div><button class="btn sec" onclick="saveCode()">Guardar código</button></details>
 <div class="tag" style="margin-top:6px">${srcTxt}</div></div>
 <div class="mfoot"><button class="btn sec" onclick="aBack()">Atrás</button><button class="btn" onclick="addFood()">Aceptar</button></div>`}
function sheetRec(a){const r=recipeById(+a.key.slice(2));if(!r)return'';
 return `<div class="top"><h1>${esc(r.name)}</h1></div><div class="sub">Receta completa: ${F(r.tot.k)} kcal · ${r.ings.length} ingredientes</div>
 <div class="sres"><h2>¿Cuántas porciones?</h2><div class="gr"><button onclick="stepP(-1)" aria-label="Menos">−</button><input id="pin" type="text" inputmode="decimal" value="${F2(a.por)}" oninput="setP(this.value)" style="width:110px"><span>porc.</span><button onclick="stepP(1)" aria-label="Más">+</button></div>
 <div class="chips">${[['¼',0.25],['⅓',0.33],['½',0.5],['1',1]].map(p=>`<span class="ch" onclick="usePorc(${p[1]})">${p[0]}</span>`).join('')}</div>
 <div class="out" id="recout"></div><div class="tag" style="margin-top:6px">Se guarda una copia de la receta de hoy: si la cambias después, este registro no cambia.</div></div>
 <div class="mfoot"><button class="btn sec" onclick="aBack()">Atrás</button><button class="btn" onclick="addRec()">Aceptar</button></div>`}
function pickSheet(key){const a=S.ad;a.key=key;a.s=0;a.g=100;if(key[0]!=='r'){const f0=getFood(key),p0=f0&&f0.st[0].por[0];if(p0&&p0[1]>0)a.g=p0[1]}a.por=0.25;a.view=key[0]==='r'?'rec':'food';renderSheet()}
function aBack(){S.ad.view='list';renderSheet()}
function codeOf(f){if(f.key[0]==='m'){const a=D.mine.find(x=>String(x.id)===f.key.slice(2));return a&&a.code||''}for(const[c,v]of Object.entries(D.codes))if(v.k===f.key&&v.n===f.name)return c;return ''}
function saveCode(){const a=S.ad,f=a&&getFood(a.key);if(!f)return;const c=(document.getElementById('bcin').value||'').replace(/\D/g,'');
 if(c&&!/^\d{8,14}$/.test(c)){toast('El código tiene entre 8 y 14 números. Ejemplo: 7802910007338');return}
 if(c&&(D.mine.some(x=>x.code===c&&'m:'+x.id!==f.key)||(D.codes[c]&&D.codes[c].k!==f.key))){toast('Ese código ya está en otro alimento');return}
 if(f.key[0]==='m'){const m=D.mine.find(x=>String(x.id)===f.key.slice(2));if(m)m.code=c}
 else{for(const k of Object.keys(D.codes))if(D.codes[k].k===f.key)delete D.codes[k];if(c)D.codes[c]={k:f.key,n:f.name}}
 save();toast(c?'Código guardado':'Código quitado');renderSheet()}
function sS(n){S.ad.s=n;renderSheet()}
function unitOf(a){const f=getFood(a.key),p=f&&f.st[a.s]&&f.st[a.s].por[0];return p&&p[1]>0?p[1]:0}
function setU(v){const a=S.ad,u=unitOf(a);if(!u)return;a.g=Math.max(0,Math.round(num(v)*u*10)/10);const e=document.getElementById('gin');if(e)e.value=a.g;updAdd()}
function stepU(d){const a=S.ad,u=unitOf(a);if(!u)return;const n=Math.max(0,Math.round((a.g/u+d*(a.g/u<1&&!(d>0&&a.g/u>=0.95)?0.1:0.5))*100)/100);setU(n);const e=document.getElementById('uin');if(e)e.value=F2(n)}
function usePor(g){S.ad.g=g;renderSheet()}
function setG(v){S.ad.g=Math.max(0,Math.round((+v||0)*10)/10);const u=unitOf(S.ad),e=document.getElementById('uin');if(u&&e)e.value=F2(S.ad.g/u);updAdd()}
function stepG(d){const a=S.ad,s=a.g<50?5:10;setG(a.g+d*s);const e=document.getElementById('gin');if(e)e.value=a.g;const u=unitOf(a),e2=document.getElementById('uin');if(u&&e2)e2.value=F2(a.g/u)}
function updAdd(){const a=S.ad,f=getFood(a.key);if(!f)return;const x=per(f.st[a.s],a.g),el=document.getElementById('addout');if(el)el.innerHTML=`<b>${F(x.k)} kcal</b><small>P ${F1(x.p)} · C ${F1(x.c)} · G ${F1(x.fa)} g</small>`}
function setP(v){S.ad.por=Math.max(0,Math.round(num(v)*100)/100);updRec()}
function stepP(d){const a=S.ad;setP(a.por+d*(a.por<1?0.05:0.25));const e=document.getElementById('pin');if(e)e.value=F2(a.por)}
function usePorc(p){S.ad.por=p;renderSheet()}
function updRec(){const a=S.ad,r=recipeById(+a.key.slice(2));if(!r)return;const q=a.por,el=document.getElementById('recout');if(el)el.innerHTML=`<b>= ${F(r.tot.k*q)} kcal</b><small>P ${F1(r.tot.p*q)} · C ${F1(r.tot.c*q)} · G ${F1(r.tot.fa*q)} g</small>`}
function toggleFav(key){const i=D.favs.indexOf(key);if(i>=0)D.favs.splice(i,1);else D.favs.push(key);save();renderSheet()}
function pushRecent(k){D.recents=[k].concat(D.recents.filter(x=>x!==k)).slice(0,8)}
function addFood(){const a=S.ad,f=getFood(a.key);if(!f)return;if(!(a.g>0)){toast('Pon un gramaje');return}
 const st=f.st[a.s],x=per(st,a.g);
 D.entries.push({id:nid(),date:S.date,meal:a.meal,key:a.key,s:a.s,name:stName(f,a.s),desc:F1(a.g)+' g'+(unitOf(a)&&Math.abs(a.g/unitOf(a)-1)>0.01?' · '+F2(a.g/unitOf(a))+' porc.':''),g:a.g,per:{k:st.k,p:st.p,c:st.c,fa:st.fa,fi:st.fi||0},...x});
 pushRecent(a.key);save();toast('Agregado a '+a.meal);closeSheet();render()}
function addRec(){const a=S.ad,r=recipeById(+a.key.slice(2));if(!r)return;if(!(a.por>0&&a.por<=50)){toast('Pon las porciones (por ejemplo 0,25)');return}
 const q=a.por,t=r.tot;
 D.entries.push({id:nid(),date:S.date,meal:a.meal,name:r.name,desc:F2(q)+' porc.',g:0,k:t.k*q,p:t.p*q,c:t.c*q,fa:t.fa*q,fi:(t.fi||0)*q,rec:{k:t.k,p:t.p,c:t.c,fa:t.fa,fi:t.fi||0},por:q,rid:r.id,photo:r.photo||undefined});
 pushRecent('r:'+r.id);save();toast('Agregado a '+a.meal);closeSheet();render()}
let PICK=function(key){if(S.ad)pickSheet(key);else if(S.tab==='rec'&&S.b.open)rPick(key)};

/* ===== RECETAS y alimentos propios ===== */
function ingFrom(f,s,g){const st=f.st[s];return{key:f.key,name:f.name,lab:st.l,s,g,k:st.k,p:st.p,c:st.c,fa:st.fa,fi:st.fi||0,multi:f.st.length>1}}
function sumIngs(ings){return ings.reduce((a,i)=>({k:a.k+i.k*i.g/100,p:a.p+i.p*i.g/100,c:a.c+i.c*i.g/100,fa:a.fa+i.fa*i.g/100,fi:a.fi+(i.fi||0)*i.g/100,w:a.w+i.g}),{k:0,p:0,c:0,fa:0,fi:0,w:0})}
function recDetail(r){const rows=r.ings.map(i=>{const f=i.g/100;return `<div class="ri"><span class="rin">${esc(i.name)}${i.lab?' ('+esc(i.lab)+')':''}</span><small>${F1(i.g)} g · ${F(i.k*f)} kcal · P ${F1(i.p*f)} · C ${F1(i.c*f)} · G ${F1(i.fa*f)}</small></div>`}).join('');
 return `<div class="rdet">${rows}<div class="rtt"><b>Receta completa:</b> ${F(r.tot.k)} kcal · P ${F1(r.tot.p)} · C ${F1(r.tot.c)} · G ${F1(r.tot.fa)} g</div>
 <div class="mfoot inl"><button class="btn sec" onclick="recEdit(${r.id})">Editar</button><button class="btn sec" onclick="recDup(${r.id})">Duplicar</button><button class="btn d" onclick="recDel(${r.id})">Borrar</button></div></div>`}
function recToggle(id){S.ro=S.ro||new Set();S.ro.has(id)?S.ro.delete(id):S.ro.add(id);render()}
function recDup(id){const r=recipeById(id);if(!r)return;const c=JSON.parse(JSON.stringify(r));c.id=nid();c.name=(r.name+' (copia)').slice(0,80);c.ver=1;c.date=TODAY;c.photo=null;D.recipes.push(c);save();toast('Receta duplicada: ajústala y guarda');recEdit(c.id)}
function viewRec(){if(S.b.open)return viewRecEd();
 const rs=D.recipes.slice().sort((a,b)=>a.name.localeCompare(b.name,'es')),ms=D.mine.slice().sort((a,b)=>a.name.localeCompare(b.name,'es'));
 const rr=rs.map(r=>{const op=S.ro&&S.ro.has(r.id);return `<div class="card mc"><div class="mrow" onclick="recToggle(${r.id})" style="cursor:pointer">${phBox(r.photo,40)}<div class="mn rnm"><b>${esc(r.name)}</b><small class="sub" style="display:block">${r.ings.length} ingredientes · ${F(r.tot.k)} kcal total · ${esc(fmtD(r.date))}</small></div><span class="chev">${op?'▴':'▾'}</span></div>${op?recDetail(r):''}</div>`}).join('');
 const mm=ms.map(a=>`<div class="card mc"><div class="mrow"><span class="mic">🥣</span><div class="mn rnm"><b>${esc(a.name)}</b><small class="sub" style="display:block">Alimento propio · ${F(a.k)} kcal/100 g${a.por?' · porción '+F1(a.por)+' g':''}${a.code?' · código '+esc(a.code):''}</small></div><button class="x" onclick="newFood('',${a.id})" aria-label="Editar">✎</button><button class="x" onclick="delFood(${a.id})" aria-label="Borrar">✕</button></div></div>`).join('');
 return `<div class="app"><div class="top"><h1>Recetas</h1><button class="inf" onclick="info('rec')" aria-label="Información">i</button></div>
 <div class="btns2"><button class="btn" onclick="recNew()">＋ Nueva receta</button><button class="btn sec" onclick="newFood()">＋ Nuevo alimento propio</button></div>
 ${rr||''}${mm||''}${rr||mm?'':'<div class="card"><div class="sub">Aún no tienes recetas ni alimentos propios. Una <b>receta</b> junta varios ingredientes; un <b>alimento propio</b> es un solo producto (por ejemplo, tu yogur favorito). Toca la “i” para ver la diferencia.</div></div>'}</div>`}
function recNew(){S.b={...newB(),open:true};render();window.scrollTo(0,0)}
function recEdit(id){const r=recipeById(id);if(!r)return;S.b={open:true,rid:id,name:r.name,ings:r.ings.map(i=>({...i})),photo:null,pick:null};render();window.scrollTo(0,0)}
function recDel(id){if(!confirm('¿Borrar esta receta? Lo que ya comiste con ella se conserva tal cual.'))return;D.recipes=D.recipes.filter(r=>r.id!==id);D.recents=D.recents.filter(k=>k!=='r:'+id);save();render()}
function recClose(){S.b=newB();render()}
function rPick(key){const f=getFood(key);if(!f)return;const p0=f.st[0].por[0];S.b.pick={key,s:0,g:p0&&p0[1]>0?p0[1]:100};render();setTimeout(()=>{const e=document.getElementById('rpk');if(e)e.scrollIntoView({behavior:'smooth',block:'center'})},50)}
function rpS(n){S.b.pick.s=n;render()}
function rpUnit(p){const f=getFood(p.key),q=f&&f.st[p.s]&&f.st[p.s].por[0];return q&&q[1]>0?q[1]:0}
function rpG(v){S.b.pick.g=Math.max(0,+v||0);const u=rpUnit(S.b.pick),e=document.getElementById('rpu');if(u&&e)e.value=F2(S.b.pick.g/u);updPick()}
function rpStep(d){const p=S.b.pick;p.g=Math.max(0,Math.round((p.g+d*(p.g<50?5:10))*10)/10);const e=document.getElementById('rpg');if(e)e.value=p.g;const u=rpUnit(p),e2=document.getElementById('rpu');if(u&&e2)e2.value=F2(p.g/u);updPick()}
function rpU(v){const p=S.b.pick,u=rpUnit(p);if(!u)return;p.g=Math.max(0,Math.round(num(v)*u*10)/10);const e=document.getElementById('rpg');if(e)e.value=p.g;updPick()}
function rpUStep(d){const p=S.b.pick,u=rpUnit(p);if(!u)return;const n=Math.max(0,Math.round((p.g/u+d*(p.g/u<1&&!(d>0&&p.g/u>=0.95)?0.1:0.5))*100)/100);rpU(n);const e=document.getElementById('rpu');if(e)e.value=F2(n)}
function rpPor(g){S.b.pick.g=g;render()}
function updPick(){const p=S.b.pick,f=p&&getFood(p.key);if(!f)return;const x=per(f.st[p.s],p.g),e=document.getElementById('rpo');if(e)e.textContent=F(x.k)+' kcal'}
function rpAdd(){const p=S.b.pick,f=getFood(p.key);if(!f)return;if(!(p.g>0)){toast('Pon los gramos');return}S.b.ings.push(ingFrom(f,p.s,p.g));pushRecent(p.key);save();S.b.pick=null;render()}
function rpCancel(){S.b.pick=null;render()}
function bS(n,s){const i=S.b.ings[n],f=getFood(i.key);if(!f||!f.st[s])return;S.b.ings[n]=ingFrom(f,s,i.g);render()}
function bG(i,v){S.b.ings[i].g=Math.max(0,+v||0);const q=S.b.ings[i],e=document.getElementById('ik'+i);if(e)e.textContent=F(q.k*q.g/100);updTot()}
function bDel(i){S.b.ings.splice(i,1);render()}
function updTot(){const t=sumIngs(S.b.ings),e=document.getElementById('rtot');if(e)e.textContent=F(t.k)+' kcal';const w=document.getElementById('rw');if(w)w.textContent=F(t.w)+' g · P '+F(t.p)+' · C '+F(t.c)+' · G '+F(t.fa)}
function rSearch(v){const e=document.getElementById('r2');if(e)e.innerHTML=norm(v)?(searchHtml(v)+recSec(v)):usedHtml()}
function recSec(v){return ''}
function usedKeys(){const seen=[],set=new Set();D.recipes.slice().sort((a,b)=>b.id-a.id).forEach(r=>r.ings.forEach(i=>{if(i.key&&!set.has(i.key)&&getFood(i.key)){set.add(i.key);seen.push(i.key)}}));return seen}
function usedHtml(){const u=usedKeys().slice(0,8);return u.length?`<div class="sec">Usados en tus recetas</div>${u.map(rowFor).join('')}`:''}
function searchHtml(v){const r=searchAll(v),toks=norm(v).split(' ').filter(Boolean),us=usedKeys().filter(k=>{const f=getFood(k);return f&&toks.every(t=>norm(f.name).includes(t))}).slice(0,8),uset=new Set(us);for(const k of['m','c','o','u'])r[k]=r[k].filter(x=>!uset.has(x));const sec=(t,ks)=>ks.length?`<div class="sec">${t}</div>${ks.map(rowFor).join('')}`:'';
 const h=sec('Usados en tus recetas',us)+sec('Tus alimentos',r.m)+sec('Alimentos comunes',r.c)+sec('Productos de Chile',r.o)+sec('Otros alimentos (USDA, en inglés)',r.u);
 const cr=r.code?`<div onclick="handleCode('${r.code}')"><span class="nm">🔎 ${h?'Buscar también en línea':'No está en la base: buscar en línea o crear'} el código ${r.code}</span></div>`:'';
 return (h||(r.code?'':'<div style="cursor:default"><small>Sin resultados.</small></div>'))+cr}
function bPhoto(inp){const f=inp.files[0];if(!f)return;const r=new FileReader();r.onload=()=>{const im=new Image();im.onload=()=>{const cv=document.createElement('canvas'),m=480,s=Math.min(1,m/Math.max(im.width,im.height));cv.width=im.width*s;cv.height=im.height*s;cv.getContext('2d').drawImage(im,0,0,cv.width,cv.height);S.b.photo=cv.toDataURL('image/jpeg',.72);const prev=document.getElementById('bph');if(prev)prev.innerHTML='<img src="'+S.b.photo+'" alt="">'};im.src=r.result};r.readAsDataURL(f)}
function viewRecEd(){const b=S.b,t=sumIngs(b.ings),p=b.pick,pf=p&&getFood(p.key);
 let pk='';
 if(pf){const st=pf.st[p.s],x=per(st,p.g);
  pk=`<div class="sel" id="rpk"><b>${esc(pf.name)}</b>
  ${pf.st.length>1?`<div class="chips">${pf.st.map((s,n)=>`<span class="ch ${n===p.s?'on':''}" onclick="rpS(${n})">${esc(s.l)}</span>`).join('')}</div><div class="tag">Por defecto se pesa crudo; cámbialo si lo pesaste ya preparado.</div>`:''}
  <div class="gr"><button onclick="rpStep(-1)" aria-label="Menos">−</button><input id="rpg" type="number" inputmode="decimal" value="${p.g}" oninput="rpG(this.value)"><span>g</span><button onclick="rpStep(1)" aria-label="Más">+</button></div><b id="rpo">${F(x.k)} kcal</b>
  <div class="chips big">${[50,100,250].map(g=>`<span class="ch" onclick="rpPor(${g})">${g} g</span>`).join('')}</div>
  ${rpUnit(p)?`<h2>Porciones o unidades <small>(1 = ${F1(rpUnit(p))} g)</small></h2><div class="gr"><button onclick="rpUStep(-1)" aria-label="Menos">−</button><input id="rpu" type="text" inputmode="decimal" value="${F2(p.g/rpUnit(p))}" oninput="rpU(this.value)"><span>porc.</span><button onclick="rpUStep(1)" aria-label="Más">+</button></div>`:''}
  <div class="mfoot" style="position:static;box-shadow:none;padding:8px 0 0"><button class="btn d" onclick="rpCancel()">Quitar</button><button class="btn" onclick="rpAdd()">Agregar</button></div></div>`}
 const rows=b.ings.map((i,n)=>`<div class="ing"><div class="inm">${esc(i.name)}${i.multi?`<div class="chips" style="margin:3px 0 0">${(getFood(i.key)||{st:[]}).st.map((x,m)=>`<span class="ch sm" onclick="bS(${n},${m})" style="${m===i.s?'background:var(--g);color:#fff;border-color:var(--g)':''}">${esc(x.l)}</span>`).join('')}</div>`:''}</div><input type="number" inputmode="decimal" value="${i.g}" oninput="bG(${n},this.value)" aria-label="Gramos"><span class="sub">g</span><b id="ik${n}">${F(i.k*i.g/100)}</b><button class="x" onclick="bDel(${n})" aria-label="Quitar">✕</button></div>`).join('')||'<div class="sub" style="padding:8px 0">Busca un ingrediente y agrégalo con sus gramos.</div>';
 return `<div class="app"><div class="top"><div class="flex"><button class="ch" onclick="recClose()" aria-label="Volver">◀</button><h1>${b.rid?'Editar receta':'Nueva receta'}</h1></div><button class="inf" onclick="info('recEd')" aria-label="Información">i</button></div>
 <div class="card"><input id="rn" type="text" maxlength="80" placeholder="Nombre de la receta" value="${esc(b.name)}" oninput="S.b.name=this.value">
 <div class="srow" style="margin-top:8px"><input id="q2" type="search" placeholder="Buscar ingrediente…" oninput="rSearch(this.value)" autocomplete="off"><button class="sqb" onclick="scan()" aria-label="Escanear código de barras">${BC}</button></div>
 <div class="res" id="r2" style="display:block">${pk?'':usedHtml()}</div>${pk}
 <h2>Ingredientes (por defecto, crudos)</h2><div class="ings"><div class="ing hd"><span>Ingrediente</span><span>Cantidad</span><span></span><span>kcal</span><span></span></div>${rows}</div>
 <h2>Foto (opcional)</h2><div class="flex"><span class="ph" id="bph">${b.photo?`<img src="${b.photo}" alt="">`:'🍲'}</span><input type="file" accept="image/*" onchange="bPhoto(this)" style="font-size:12px;max-width:210px"></div>
 <div class="tag" style="margin-top:8px">${b.rid?'Si mantienes el nombre, lo nuevo vale solo desde ahora: lo que ya comiste queda como foto.':'Lo que registres con esta receta queda congelado: si luego la editas, el pasado no cambia.'}</div></div>
 <div class="stick"><div class="flex"><div style="flex:1"><div class="sub">Total de toda la receta</div><b class="ktot" id="rtot">${F(t.k)} kcal</b><div class="tag" id="rw">${F(t.w)} g · P ${F(t.p)} · C ${F(t.c)} · G ${F(t.fa)}</div></div><button class="btn" style="width:auto;margin:0;padding:14px 22px" onclick="saveRecipe(false)">${b.rid?'Guardar cambios':'Guardar'}</button></div>${b.rid?`<button class="btn o" style="margin-top:8px" onclick="saveRecipe(true)">Guardar como receta nueva</button>`:''}</div></div>`}
function saveRecipe(asNew){const b=S.b;if(!b.ings.length||!b.ings.some(i=>i.g>0)){toast('Agrega al menos un ingrediente con gramos');return}
 const name=(b.name||'').trim()||'Mi receta',t=sumIngs(b.ings),ings=b.ings.map(i=>({...i}));let r=b.rid&&!asNew?recipeById(b.rid):null;
 if(r){Object.assign(r,{name,ings,tot:t,ver:(r.ver||1)+1,date:TODAY})}else{r={id:nid(),name,ver:1,ings,tot:t,photo:null,date:TODAY};D.recipes.push(r)}
 if(b.photo){const pid='p'+r.id+'x'+(r.ver||1);if(RE_PH.test(pid)){phPut(pid,b.photo);r.photo=pid}else{const p2='p'+r.id;phPut(p2,b.photo);r.photo=p2}}
 S.b=newB();save();toast(b.rid&&!asNew?'Receta actualizada (lo anterior no cambia)':'Receta guardada');render();window.scrollTo(0,0)}

/* ===== Alimento propio (un solo producto) ===== */
function newFood(code,id){const a=id?D.mine.find(x=>x.id===id):null;window._nfCode=code||(a&&a.code)||'';window._nfId=id||0;
 modal(`<h1>${a?'Editar alimento propio':'Nuevo alimento propio'}</h1><div class="sub">Un solo producto, con los valores por cada 100 g (mira la etiqueta nutricional).</div>
 <h2>Nombre</h2><input id="nf_n" type="text" maxlength="80" value="${a?esc(a.name):''}"><h2>Calorías (kcal)</h2><input id="nf_k" type="number" inputmode="decimal" value="${a?a.k:''}">
 <h2>Proteína (g)</h2><input id="nf_p" type="number" inputmode="decimal" value="${a?a.p:''}"><h2>Carbohidratos (g)</h2><input id="nf_c" type="number" inputmode="decimal" value="${a?a.c:''}"><h2>Grasa (g)</h2><input id="nf_f" type="number" inputmode="decimal" value="${a?a.fa:''}">
 <h2>Gramos de una porción o unidad (opcional)</h2><input id="nf_s" type="number" inputmode="decimal" value="${a&&a.por?a.por:''}">
 <h2>Código de barras (opcional)</h2><input id="nf_code" type="text" inputmode="numeric" maxlength="14" placeholder="Ej.: 7802910007338" value="${esc(window._nfCode)}"><div class="tag">Son los 13 números bajo las barras del envase. Ejemplo: 7802910007338.</div>
 <div class="mfoot"><button class="btn sec" onclick="closeModal()">Cancelar</button><button class="btn" onclick="saveFood()">Aceptar</button></div>`)}
function saveFood(){const v=id=>+document.getElementById(id).value||0,n=document.getElementById('nf_n').value.trim(),k=v('nf_k');
 if(!n||!(k>=0&&k<=900)){toast('Pon un nombre y calorías entre 0 y 900 por 100 g');return}
 const code=(document.getElementById('nf_code').value||'').replace(/\D/g,'');
 if(code&&!/^\d{8,14}$/.test(code)){toast('El código de barras tiene entre 8 y 14 números');return}
 if(code&&D.mine.some(y=>y.code===code&&y.id!==window._nfId)){toast('Ya tienes otro alimento con ese código');return}
 const x={name:n,k,p:v('nf_p'),c:v('nf_c'),fa:v('nf_f'),por:v('nf_s')||0,code};
 if(x.p+x.c+x.fa>105){toast('Proteína + carbohidratos + grasa no pueden superar 100 g');return}
 const eid=window._nfId;window._nfId=0;
 if(eid){const a=D.mine.find(y=>y.id===eid);if(a)Object.assign(a,x);save();closeModal();toast('Alimento actualizado (lo ya registrado no cambia)');render();return}
 const a={id:nid(),...x};window._nfCode='';D.mine.push(a);save();closeModal();toast('Alimento guardado');if(S.ad)pickSheet('m:'+a.id);else if(S.tab==='rec'&&S.b.open)rPick('m:'+a.id);else render()}
function delFood(id){if(!confirm('¿Borrar este alimento propio? Los registros ya hechos no cambian.'))return;D.mine=D.mine.filter(a=>a.id!==id);save();render()}

/* ===== Escáner de código de barras ===== */
let _stream=null,_scanOn=false;
function stopScan(){_scanOn=false;if(_stream){_stream.getTracks().forEach(t=>t.stop());_stream=null}}
function closeScan(){stopScan();closeModal()}
function scanType(){const c=document.getElementById('scc').value;stopScan();closeModal();handleCode(c)}
function scanTips(){const e=document.getElementById('sct');if(e)e.style.display=e.style.display==='none'?'block':'none'}
async function scan(){
 const can='BarcodeDetector' in window&&navigator.mediaDevices&&navigator.mediaDevices.getUserMedia;
 modal(`<div class="top"><h1>Escanear código de barras</h1><button class="inf" onclick="scanTips()" aria-label="Cómo escanear">i</button></div><div class="sub" id="sct" style="display:none;background:#eaf2ec;border-radius:12px;padding:10px;margin:6px 0;font-size:13.5px;line-height:1.5"><b>Cómo escanear</b><br>1. Pon el código a unos <b>10 a 20 cm</b> de la cámara; si no enfoca, aléjalo un poco.<br>2. Que quede <b>horizontal y completo</b>, ocupando cerca de la mitad del ancho.<br>3. Usa <b>buena luz</b> y evita reflejos en envases brillantes.<br>4. Mantén el celular <b>quieto unos 2 segundos</b>.<br>5. Si no lee, escribe los números del código abajo: funciona igual.</div>${can?'<video id="scv" playsinline muted style="width:100%;border-radius:12px;background:#000;margin-top:8px"></video><div class="sub" id="scs">Apunta la cámara al código…</div>':'<div class="sub" style="margin:8px 0">Este navegador no puede escanear con la cámara. Escribe el código aquí:</div>'}<h2>O escribe el código</h2><input id="scc" type="text" inputmode="numeric" placeholder="7801234567890"><button class="btn" onclick="scanType()">Buscar</button><button class="btn d" onclick="closeScan()">Cerrar</button>`);
 if(!can)return;
 try{_stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});
  const v=document.getElementById('scv');if(!v){stopScan();return}v.srcObject=_stream;await v.play();
  const det=new BarcodeDetector({formats:['ean_13','ean_8','upc_a','upc_e']});_scanOn=true;
  const loop=async()=>{if(!_scanOn)return;try{const r=await det.detect(v);if(r.length){const c=r[0].rawValue;stopScan();closeModal();handleCode(c);return}}catch(e){}setTimeout(loop,250)};loop()
 }catch(e){const t=document.getElementById('scs');if(t)t.textContent='No pude usar la cámara (¿diste el permiso?). Escribe el código abajo.'}}

/* ===== Dictado de alimentos (Web Speech del navegador + voz.js) ===== */
const VOZ_POR={'Huevo':50,'Plátano':120,'Manzana':180,'Naranja':150,'Mandarina':90,'Pera':170,'Durazno':150,'Kiwi':75,'Yogur natural':125,'Yogur natural descremado':125,'Marraqueta':100,'Hallulla':100,'Palta (aguacate)':150,'Tomate':120,'Zanahoria':70,'Papa':150,'Pan blanco':30,'Pan integral':30,'Jamón cocido':20,'Galletas de soda':8,'Pechuga de pollo sin piel':170,'Salchicha de vacuno':50,'Camote':130,'Cebolla':110};
let _vf=null,_vr=null;
function vozFoods(){const n=DB.off.length+D.mine.length;if(_vf&&_vf.n===n)return _vf.l;const l=[];
 DB.cur.forEach((a,i)=>{let por=VOZ_POR[a[0]]||0;if(!por)for(const s of a[2])for(const m of(s[6]||[]))if(!por&&!/cup|oz|tbsp|tsp/i.test(m[0])&&m[1]<700)por=m[1];l.push({key:'c:'+i,name:a[0],alias:a[1]||[],por})});
 D.mine.forEach(a=>l.push({key:'m:'+a.id,name:a.name,alias:[],por:a.por||0,mine:1,w:1.05}));
 DB.off.forEach((a,i)=>l.push({key:'o:'+i,name:a[1]+(a[2]&&!a[1].toLowerCase().includes(a[2].toLowerCase())?' · '+a[2]:''),alias:[],por:a[8]||0,w:.85}));
 _vf={n,l:GGVoz.indexar(l)};return _vf.l}
function voz(){if(!S.ad)return;S.vz={items:[],no:[],txt:'',on:false};stopScan();vozDraw(true)}
function vozDraw(full){const z=S.vz;if(!z)return;
 const SR=window.SpeechRecognition||window.webkitSpeechRecognition,meal=S.ad?S.ad.meal:'';
 if(full){modal(`<div class="top"><h1>Dictar a ${esc(meal)}</h1><button class="inf" onclick="info('voz')" aria-label="Información">i</button></div>
 <div class="vzm"><button id="vzmic" class="vzb" onclick="vozMic()" ${SR?'':'disabled'} aria-label="Hablar">🎙</button><div style="flex:1"><div class="sub" id="vzst">${SR?'Toca el micrófono y habla.':'Este navegador no dicta: escribe la frase o usa el micrófono del teclado.'}</div><textarea id="vzt" rows="2" placeholder="Ej.: 200 gramos de pollo sin piel y 100 de arroz cocido" oninput="S.vz.txt=this.value">${esc(z.txt)}</textarea></div></div>
 <div class="mfoot inl" style="margin-top:6px"><button class="btn sec" onclick="vozBack()">Atrás</button><button class="btn" onclick="vozRun()">Interpretar</button></div>
 <div id="vzr"></div><div class="tag" style="margin-top:8px">El dictado usa el servicio de voz de tu navegador (Chrome envía el audio a Google) y necesita internet.</div>`)}
 vozList()}
function vozList(){const z=S.vz,el=document.getElementById('vzr');if(!el)return;let h='';
 if(z.items.length){h+=`<div class="vzres"><b>Entendí ${z.items.length}</b><div class="tag">Revisa y ajusta antes de agregar.</div>`;
  z.items.forEach((it,i)=>{const c=vozCalc(it),f=c.food;
   h+=`<div class="vzi"><div class="vzn">${esc(f.name)}${it.sure?' ✔':' <small>(revisa)</small>'}</div>
   <div class="gr" style="margin:4px 0"><input type="number" inputmode="decimal" step="any" value="${it.qty==null?'':it.qty}" placeholder="?" oninput="vozQty(${i},this.value)" style="width:96px"><select onchange="vozMode(${i},this.value)"><option value="g" ${it.mode==='g'?'selected':''}>gramos</option>${f.por>0?`<option value="u" ${it.mode==='u'?'selected':''}>unidades (1 = ${F1(f.por)} g)</option>`:''}</select></div>
   ${f.st.length>1?`<div class="tag">Estado: <select onchange="vozSt(${i},this.value)">${f.st.map((s,k)=>`<option value="${k}" ${k===it.state?'selected':''}>${esc(s.l||'')}</option>`).join('')}</select></div>`:''}
   <div><b id="vk${i}">${F(c.k)} kcal</b> <small id="vm${i}">· ${F1(c.g)} g · P ${F1(c.p)} · C ${F1(c.c)} · G ${F1(c.fa)}</small></div>${it.note?`<div class="tag">${esc(it.note)}</div>`:''}
   <div class="chips"><span class="ch" onclick="vozOpen(${i})">Otras opciones ${it.open?'▴':'▾'}</span><span class="ch" onclick="vozDel(${i})">Quitar</span></div>
   ${it.open?`<div style="margin-top:4px">${it.cands.map((cd,k)=>`<label class="vzo"><input type="radio" name="vo${i}" ${k===it.sel?'checked':''} onchange="vozPick(${i},${k})"> ${esc(cd.food.name)} <small>${Math.round(cd.score*100)}%</small></label>`).join('')}<input type="text" placeholder="Buscar otro alimento…" oninput="vozFind(${i},this.value)"><div id="vf${i}"></div></div>`:''}</div>`});
  h+=`<div class="vzt"><span>Total</span><b id="vzk">${F(z.items.reduce((a,it)=>a+vozCalc(it).k,0))} kcal</b></div></div>`;
  h+=`<div class="mfoot inl" style="margin-top:8px"><button class="btn" onclick="vozAdd()">Agregar a ${esc(S.ad.meal)}</button></div>`}
 if(z.no.length){h+=`<div class="vzres"><b>No entendí ${z.no.length}</b><div class="tag">Busca el alimento a mano o corrige la frase.</div>${z.no.map((n,i)=>`<div class="vzi"><div class="vzn">“${esc(n.texto)}”</div><input type="text" placeholder="Buscar alimento…" oninput="vozFindNo(${i},this.value)"><div id="vn${i}"></div></div>`).join('')}</div>`}
 else if(!z.items.length&&z.ran)h+='<div class="sub" style="margin-top:8px">No encontré alimentos en esa frase.</div>';
 el.innerHTML=h}
function vozStIdx(f,p){if(p==='coc'){const i=f.st.findIndex(s=>/coc/i.test(s.l||''));if(i>=0)return i}if(p==='cru'){const i=f.st.findIndex(s=>/cru/i.test(s.l||''));if(i>=0)return i}return 0}
function vozMk(cands,raw,qty,unit,state,sure){const c0=cands[0].food,f=getFood(c0.key);if(!f)return null;
 const conv=GGVoz.aGramos(qty,unit,c0);let mode,q,note='';
 if(qty==null){if(c0.por>0){mode='u';q=1;note='Sin cantidad: puse 1 porción/unidad.'}else{mode='g';q=100;note='Sin cantidad: puse 100 g.'}}
 else if(unit==='u'||unit==='p'){if(c0.por>0){mode='u';q=qty}else{mode='g';q=null;note='No sé cuánto pesa una unidad: escribe los gramos.'}}
 else{mode='g';q=conv&&conv.g!=null?conv.g:null;note=(conv&&conv.nota)||''}
 return{raw,cands,sel:0,mode,qty:q,note,state:vozStIdx(f,state),sure,open:false}}
function vozRun(){const z=S.vz;if(!z)return;const t=document.getElementById('vzt');if(t)z.txt=t.value;
 const r=GGVoz.interpretar(z.txt,vozFoods());z.ran=true;
 z.items=r.items.map(it=>vozMk(it.cand,it.raw,it.qty,it.unit,it.state,it.sure)).filter(Boolean);
 z.no=r.noEntendidos.map(n=>({texto:n.texto,motivo:n.motivo}));vozList()}
function vozCalc(it){const c=it.cands[it.sel].food,f=getFood(c.key),st=f.st[Math.min(it.state,f.st.length-1)],g=it.mode==='u'?(it.qty||0)*(c.por||0):(it.qty||0),x=per(st,g);return{food:f,por:c.por,g,...x}}
function vozUpd(i){const c=vozCalc(S.vz.items[i]),a=document.getElementById('vk'+i),b=document.getElementById('vm'+i),t=document.getElementById('vzk');
 if(a)a.textContent=F(c.k)+' kcal';if(b)b.textContent='· '+F1(c.g)+' g · P '+F1(c.p)+' · C '+F1(c.c)+' · G '+F1(c.fa);if(t)t.textContent=F(S.vz.items.reduce((s,it)=>s+vozCalc(it).k,0))+' kcal'}
function vozQty(i,v){const x=parseFloat(String(v).replace(',','.'));S.vz.items[i].qty=isFinite(x)?x:null;vozUpd(i)}
function vozMode(i,m){const it=S.vz.items[i],c=vozCalc(it),por=it.cands[it.sel].food.por;if(m==='u'&&por>0)it.qty=Math.round(c.g/por*4)/4||1;else if(m==='g')it.qty=Math.round(c.g*10)/10||null;it.mode=m;vozList()}
function vozSt(i,k){S.vz.items[i].state=+k;vozList()}
function vozOpen(i){S.vz.items[i].open=!S.vz.items[i].open;vozList()}
function vozDel(i){S.vz.items.splice(i,1);vozList()}
function vozPick(i,k){const it=S.vz.items[i];it.sel=k;const c=it.cands[k].food;it.state=Math.min(it.state,getFood(c.key).st.length-1);if(it.mode==='u'&&!(c.por>0))it.mode='g';vozList()}
function vozSearch(q){const t=GGVoz.norm(q).split(' ').filter(Boolean);return t.length?vozFoods().filter(f=>{const n=GGVoz.norm(f.name);return t.every(x=>n.includes(x))}).slice(0,6):[]}
function vozFind(i,v){const e=document.getElementById('vf'+i);if(e)e.innerHTML=vozSearch(v).map(f=>`<span class="ch" onclick="vozUse(${i},'${f.key}')">${esc(f.name)}</span>`).join('')}
function vozUse(i,key){const f=vozFoods().find(x=>x.key===key),it=S.vz.items[i];if(!f)return;it.cands.unshift({food:f,score:1});it.sel=0;it.state=0;it.open=false;if(it.mode==='u'&&!(f.por>0))it.mode='g';vozList()}
function vozFindNo(i,v){const e=document.getElementById('vn'+i);if(e)e.innerHTML=vozSearch(v).map(f=>`<span class="ch" onclick="vozNo(${i},'${f.key}')">${esc(f.name)}</span>`).join('')}
function vozNo(i,key){const f=vozFoods().find(x=>x.key===key);if(!f)return;const n=S.vz.no.splice(i,1)[0],it=vozMk([{food:f,score:1}],n.texto,null,null,null,true);if(it)S.vz.items.push(it);vozList()}
function vozAdd(){const z=S.vz;if(!z||!z.items.length)return;let n=0;
 for(const it of z.items){const c=vozCalc(it);if(!(c.g>0)){toast('Falta la cantidad de '+c.food.name);return}}
 for(const it of z.items){const c=vozCalc(it),f=c.food,st=f.st[Math.min(it.state,f.st.length-1)],x=per(st,c.g);
  D.entries.push({id:nid(),date:S.date,meal:S.ad.meal,name:stName(f,Math.min(it.state,f.st.length-1)),desc:F1(c.g)+' g'+(it.mode==='u'&&c.por>0?' · '+F2(c.g/c.por)+' porc.':''),g:c.g,per:{k:st.k,p:st.p,c:st.c,fa:st.fa,fi:st.fi||0},...x});pushRecent(f.key);n++}
 save();toast(n+(n===1?' alimento agregado':' alimentos agregados')+' a '+S.ad.meal);vozStop();S.vz=null;closeSheet();render()}
function vozBack(){vozStop();S.vz=null;renderSheet()}
function vozStop(){try{if(_vr)_vr.stop()}catch(e){}_vr=null}
function vozMic(){const SR=window.SpeechRecognition||window.webkitSpeechRecognition,b=document.getElementById('vzmic'),st=document.getElementById('vzst'),t=document.getElementById('vzt');if(!SR)return;
 if(_vr){vozStop();return}
 const r=new SR();r.lang='es-CL';r.interimResults=true;r.continuous=false;_vr=r;let fin='';
 r.onstart=()=>{if(b)b.classList.add('on');if(st)st.textContent='Escuchando… habla ahora.'};
 r.onresult=ev=>{let tmp='';for(let i=ev.resultIndex;i<ev.results.length;i++){if(ev.results[i].isFinal)fin+=ev.results[i][0].transcript+' ';else tmp+=ev.results[i][0].transcript}if(t){t.value=(fin+tmp).trim();if(S.vz)S.vz.txt=t.value}};
 r.onerror=ev=>{if(st)st.textContent=ev.error==='not-allowed'||ev.error==='service-not-allowed'?'No diste permiso al micrófono. Puedes escribir la frase.':ev.error==='no-speech'?'No te escuché. Toca el micrófono e inténtalo de nuevo.':ev.error==='network'?'Sin internet: el dictado la necesita. Escribe la frase.':'No pude dictar ('+ev.error+'). Escribe la frase.'};
 r.onend=()=>{_vr=null;if(b)b.classList.remove('on');if(t&&t.value.trim()){if(S.vz)S.vz.txt=t.value;vozRun()}};
 try{r.start()}catch(e){_vr=null}}
async function handleCode(raw){const c=String(raw).replace(/\D/g,'');if(c.length<6){toast('Código no válido');return}
 const cands=[c];if(c.length===12)cands.push('0'+c);if(c.length===13&&c[0]==='0')cands.push(c.slice(1));
 const m=D.mine.find(a=>a.code&&cands.includes(a.code));if(m)return PICK('m:'+m.id);
for(const c2 of cands){const v=D.codes[c2];if(v){const f=getFood(v.k);if(f&&f.name===v.n)return PICK(v.k)}}
 const i=DB.off.findIndex(a=>cands.includes(a[0]));if(i>=0){toast('Producto encontrado');return PICK('o:'+i)}
 toast('Buscando en Open Food Facts…');
 let exists=false;
 try{const r=await fetch('https://world.openfoodfacts.org/api/v2/product/'+c+'.json?fields=product_name,product_name_es,brands,quantity,serving_quantity,nutriments');const j=await r.json();
  if(j&&j.status===1&&j.product){exists=true;const p=j.product,n=p.nutriments||{},k=n['energy-kcal_100g'];
   if(k!=null&&!isNaN(+k)){const a={id:nid(),code:c,name:((p.product_name_es||p.product_name||'Producto '+c)+(p.brands?' · '+String(p.brands).split(',')[0]:'')).slice(0,80),k:Math.round(+k),p:+(n.proteins_100g||0),c:+(n.carbohydrates_100g||0),fa:+(n.fat_100g||0),por:+p.serving_quantity||0};D.mine.push(a);save();toast('Producto encontrado en Open Food Facts');return PICK('m:'+a.id)}}
 }catch(e){}
 const off='https://world.openfoodfacts.org/cgi/product.pl?type=search_or_add&code='+encodeURIComponent(c);
 modal(`<h1>No lo encontré</h1><p class="sub" style="margin:8px 0">${exists?'El código '+esc(c)+' existe en Open Food Facts, pero sin calorías cargadas.':'El código '+esc(c)+' no está en la base'+(navigator.onLine?' ni en Open Food Facts':' y no hay internet para buscarlo en línea')+'.'} Puedes crearlo ahora con los datos de la etiqueta: la app lo recordará con su código.</p><button class="btn" onclick="closeModal();newFood('${c}')">Crear alimento propio</button><a class="btn o" style="display:block;text-align:center;text-decoration:none" href="${off}" target="_blank" rel="noopener">Ayudar: agregarlo a Open Food Facts</a><div class="tag" style="margin-top:6px">Se abre el sitio de Open Food Facts; necesitas una cuenta gratuita ahí. Así el producto queda disponible para todos.</div><button class="btn d" onclick="closeModal()">Cerrar</button>`)}

/* ===== Medidas compartidas con Mi rutina y AyuNova (medidas.js) ===== */
const CMN={mirutina:'Mi rutina',ayunova:'AyuNova',calorias:'Calorías'};
const cmOk=()=>!!(window.CLM&&CLM.available());
const fd=f=>new Date(f+'T12:00').toLocaleDateString('es-CL',{day:'numeric',month:'short'});
function cmPull(){if(!cmOk())return false;const u=CLM.ultimo(),P=D.profile;let ch=false;
 if(u.peso&&P.w!==u.peso.v){P.w=u.peso.v;ch=true}
 const e=CLM.estatura();if(e!=null&&P.h!==e){P.h=e;ch=true}
 const pe=CLM.persona(),sx={H:'M',M:'F',N:'N',P:'P'}; // fecha de nacimiento y sexo compartidos; la edad se calcula cada vez
 if(pe.nac){if(P.nac!==pe.nac){P.nac=pe.nac;ch=true}if(P.age!==pe.edad){P.age=pe.edad;ch=true}}
 if(pe.sexo&&sx[pe.sexo]&&P.sex!==sx[pe.sexo]){P.sex=sx[pe.sexo];ch=true}
 const cp=CLM.plan(),pl=D.plan; // el plan y su inicio (editable) vienen de la memoria compartida
 if(cp&&(pl.start!==cp.start||pl.startW!==cp.startW||pl.target!==cp.target||pl.obj!==cp.obj||pl.grams!==cp.grams)){Object.assign(pl,{obj:cp.obj,target:cp.target,grams:cp.grams,start:cp.start,startW:cp.startW});ch=true}
 if(ch){P.src='';save()}return ch}
function cmRefresh(){const a=document.activeElement;if(S.tab==='perfil'&&!(a&&a.tagName==='INPUT'))render()}
function cmSync(){if(!cmOk())return;const P=D.profile;CLM.copiaUnica('calorias',{w:P.w,h:P.h});
 const recs=!CLM.ultimo().peso&&P.w?[{f:iso(new Date()),peso:P.w}]:[]; // un peso suelto sin fecha solo se usa si no hay ninguno compartido
 const toC={M:'H',F:'M',N:'N',P:'P'};CLM.importarPersona('calorias',P.nac||null,P.nac?toC[P.sex]:null);
 const pl0=D.plan;if(pl0&&pl0.obj!=='Mantener'&&pl0.start&&pl0.startW>0)CLM.importarPlan('calorias',{obj:pl0.obj,target:pl0.target,grams:pl0.grams,start:pl0.start,startW:pl0.startW});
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
 if(!cmOk()){if(w!=null)P.w=w;if(h!=null)P.h=h;P.src='';save();closeModal();render();toast('Guardado solo en esta app (este teléfono no permite compartir medidas)');return}
 const o={};if(w!=null)o.peso=w;if(c!=null)o.cint=c;if(a!=null)o.cad=a;
 if(Object.keys(o).length)CLM.set('calorias',iso(new Date()),o);
 if(h!=null&&h!==P.h)CLM.setEst('calorias',h);
 cmPull();CLM.marcar('calorias');closeModal();render();toast('Medidas guardadas')}
function delMed(f){if(!confirm('¿Borrar las medidas del '+fd(f)+'? También se borran en Mi rutina y AyuNova.'))return;CLM.borrar('calorias',f);cmPull();render()}
function medCard(){if(!cmOk())return `<div class="card"><h1>Medidas</h1><div class="sub">Este teléfono no permite compartir medidas entre apps. Anota peso y estatura aquí.</div>${medForm()}</div>`;
 const u=CLM.ultimo(),L=CLM.lista().slice().reverse().slice(0,15);
 return `<div class="card"><h1>Medidas</h1>${cmChip()}<div class="sub">Se comparten con Mi rutina y AyuNova en este teléfono. Escribe solo lo que mediste hoy.</div>${medForm(u)}
 <h2>Historial</h2>${L.length?L.map(x=>`<div class="it"><div>${fd(x.f)}<small>${[x.peso!=null?F1(x.peso)+' kg':null,x.cint!=null?'cintura '+F1(x.cint):null,x.cad!=null?'cadera '+F1(x.cad):null].filter(Boolean).join(' · ')}</small></div><button class="x" onclick="delMed('${x.f}')" aria-label="Borrar">✕</button></div>`).join(''):'<div class="sub">Aún no hay medidas.</div>'}</div>`}
function medForm(u){const P=D.profile,ph=(v,f)=>v!=null?F1(v)+(f?' · '+fd(f):''):'',pw=u&&u.peso?u.peso:null,pc=u&&u.cint?u.cint:null,pa=u&&u.cad?u.cad:null;
 return `<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><div><h2>Peso (kg)</h2><input id="mp" type="text" inputmode="decimal" placeholder="${esc(pw?ph(pw.v,pw.f):P.w?F1(P.w):'')}"></div><div><h2>Estatura (cm)</h2><input id="mh" type="text" inputmode="decimal" placeholder="${esc(P.h?F1(P.h):'')}"></div>
 <div><h2>Cintura (cm)</h2><input id="mc" type="text" inputmode="decimal" placeholder="${esc(pc?ph(pc.v,pc.f):'')}"></div><div><h2>Cadera (cm)</h2><input id="ma" type="text" inputmode="decimal" placeholder="${esc(pa?ph(pa.v,pa.f):'')}"></div></div>
 <button class="btn" style="margin-top:10px" onclick="saveMed()">Guardar medidas de hoy</button>`}

/* ===== DATOS: respaldo, alimentos propios, fuentes ===== */
function dl(name,text){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'application/json'}));a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},500)}
async function exportData(){const withPh=document.getElementById('wph')&&document.getElementById('wph').checked;
 const out={app:'calorias',v:1,exported:Date.now(),data:D,photos:withPh?await phAll():{}};if(cmOk())out.medidas={lista:CLM.lista(),est:CLM.estatura()};
 const prevBk=D.lastBackup;D.lastBackup=Date.now();out.data=D;const r=await CLGuardar.guardar(new Blob([JSON.stringify(out)],{type:'application/json'}),'gramo-a-gramo-respaldo-'+TODAY+'.json',{titulo:'Respaldo Gramo a Gramo'});
 if(r==='cancelado'){D.lastBackup=prevBk;toast(CLGuardar.mensaje(r));return}save();toast(CLGuardar.mensaje(r));render()}
const ob2=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
function importData(inp){const f=inp.files[0];if(!f)return;const r=new FileReader();r.onload=()=>{let j;try{j=JSON.parse(r.result)}catch(e){toast('El archivo no es válido');return}
 if(!j||j.app!=='calorias'||!j.data||!Array.isArray(j.data.entries)){toast('Este archivo no es un respaldo de Gramo a Gramo');return}
 modal(`<h1>Restaurar respaldo</h1><p>Se reemplazarán los datos actuales por los del archivo: ${j.data.entries.length} registros, ${(j.data.recipes||j.data.preps||[]).length} recetas. Antes se guarda una copia para poder deshacer.</p><button class="btn" id="rok">Restaurar</button><button class="btn sec" onclick="closeModal()">Cancelar</button>`);
 document.getElementById('rok').onclick=async()=>{let nd;try{nd=cleanData(j.data)}catch(e){toast('El respaldo tiene datos dañados');return}
 try{localStorage.setItem(KEY+'-prev',JSON.stringify({t:Date.now(),d:D}))}catch(e){toast('No pude guardar la copia previa; no restauré nada');return}
 D=nd;for(const[id,u] of Object.entries(ob2(j.photos)))await phPut(id,u);D.lastBackup=Date.now();save();
 if(cmOk()&&j.medidas&&Array.isArray(j.medidas.lista))CLM.importar('calorias',j.medidas.lista.map(x=>x&&{f:x.f,peso:x.peso,cint:x.cint,cad:x.cad}),j.medidas.est);
 closeModal();toast('Respaldo restaurado. Puedes deshacerlo en Datos.');render();cmSync()}};r.readAsText(f)}
function wipe(){if(!confirm('¿Borrar TODOS los datos de esta app en este teléfono? Las medidas compartidas con Mi rutina y AyuNova NO se borran. No se puede deshacer.'))return;[KEY,KEY+'-prev',KEY+'-danado',PINK].forEach(k=>localStorage.removeItem(k));indexedDB.deleteDatabase('calorias-photos');location.reload()}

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
 <button class="btn" onclick="pinSave('${mode}')">Guardar</button><button class="btn sec" onclick="closeModal()">Cancelar</button>`)}
async function pinSave(mode){const g=i=>(document.getElementById(i)||{}).value||'',c=pinCfg();
 if(c&&mode!=='set'&&await hashPin(g('pcur'),c.s)!==c.h){toast('El PIN actual no es correcto');return}
 if(mode==='remove'){localStorage.removeItem(PINK);closeModal();toast('PIN quitado');render();return}
 if(!/^\d{4,6}$/.test(g('pn1'))){toast('El PIN debe tener de 4 a 6 números');return}
 if(g('pn1')!==g('pn2')){toast('Los PIN no coinciden');return}
 const s=Array.from(crypto.getRandomValues(new Uint8Array(8))).map(x=>x.toString(16).padStart(2,'0')).join('');
 localStorage.setItem(PINK,JSON.stringify({s,h:await hashPin(g('pn1'),s)}));closeModal();toast('PIN activado');render()}
function lockScreen(){const c=pinCfg();if(!c||!(window.crypto&&crypto.subtle))return Promise.resolve();
 return new Promise(res=>{let fails=0,until=0;const d=document.createElement('div');d.className='lock';
  d.innerHTML='<div class="mbox"><h1>Gramo a Gramo</h1><div class="sub">Escribe tu PIN</div><input id="lpin" type="password" inputmode="numeric" maxlength="6" autocomplete="off"><button class="btn" id="lok">Entrar</button><button class="btn d" id="lforgot">Olvidé mi PIN</button></div>';
  document.body.appendChild(d);const inp=d.querySelector('#lpin');inp.focus();
  const go=async()=>{if(Date.now()<until){toast('Espera unos segundos');return}
   if(await hashPin(inp.value,c.s)===c.h){d.remove();res()}else{fails++;inp.value='';toast('PIN incorrecto');if(fails>=5){until=Date.now()+30000;fails=0}}};
  d.querySelector('#lok').onclick=go;inp.onkeydown=e=>{if(e.key==='Enter')go()};
  d.querySelector('#lforgot').onclick=()=>{if(confirm('Para entrar sin PIN hay que borrar TODOS los datos de la app en este teléfono (luego puedes restaurar un respaldo). ¿Borrar?'))wipe()}})}

/* ===== HISTORIAL: calorías, peso, cintura y cadera ===== */
const dOff=f=>GG.diffDays(TODAY,f);
function selDay(d){S.selDate=d;render()}
function monShift(n){let m=S.mon.m+n,y=S.mon.y;if(m<0){m=11;y--}if(m>11){m=0;y++}S.mon={y,m};render()}
function setHs(v){S.hs=v;render();window.scrollTo(0,0)}
function setHr(v){S.hr=v;render()}
function setPr(v){S.pr=v;render()}
function goPlan(){S.tab='aj';render();setTimeout(()=>{const e=document.getElementById('plan');if(e)e.scrollIntoView()},60)}
const rangeBtns=(cur,fn,list)=>`<div class="seg">${list.map(r=>`<button class="${cur===r[0]?'on':''}" onclick="${fn}('${r[0]}')">${r[1]}</button>`).join('')}</div>`;
const PR_LIST=[['4s','4 sem'],['3m','3 meses'],['6m','6 meses'],['1a','1 año']];
function niceStep(r){const p=Math.pow(10,Math.floor(Math.log10(r))),f=r/p;return (f<=1?1:f<=2?2:f<=5?5:10)*p}
function chart(o){const W=360,H=o.h||230,l=40,r=12,t=14,b=28,sp=(o.y1-o.y0)||1,xs=(o.x1-o.x0)||1;
 const X=d=>l+(W-l-r)*(d-o.x0)/xs,Y=v=>t+(H-t-b)*(o.y1-v)/sp;
 const st=niceStep(sp/4);let g='';for(let v=Math.ceil(o.y0/st)*st;v<=o.y1+1e-9;v+=st)g+=`<line x1="${l}" x2="${W-r}" y1="${Y(v)}" y2="${Y(v)}" stroke="#e4e8e1"/><text x="${l-5}" y="${Y(v)+4}" font-size="11" text-anchor="end" fill="#5b6a60">${F1(v)}</text>`;
 const step=[7,14,30,61,91].find(s=>s>=xs/5)||91;
 for(let d=Math.ceil(o.x0/step)*step;d<=o.x1;d+=step)g+=`<text x="${X(d)}" y="${H-8}" font-size="11" text-anchor="middle" fill="#5b6a60">${fmtD(GG.addDays(TODAY,d))}</text>`;
 g+=`<line x1="${X(0)}" x2="${X(0)}" y1="${t}" y2="${H-b}" stroke="#cfd8d0" stroke-dasharray="2 3"/>`;
 for(const h of o.hl||[])g+=`<line x1="${l}" x2="${W-r}" y1="${Y(h.v)}" y2="${Y(h.v)}" stroke="${h.c}" stroke-width="1.5"/><text x="${W-r}" y="${Y(h.v)-4}" font-size="11" text-anchor="end" fill="${h.c}">${esc(h.t)}</text>`;
 for(const s of o.series){if(s.pts.length>1)g+=`<polyline points="${s.pts.map(p=>X(p.x).toFixed(1)+','+Y(p.y).toFixed(1)).join(' ')}" fill="none" stroke="${s.c}" stroke-width="${s.w||3}" ${s.dash?`stroke-dasharray="${s.dash}"`:''} stroke-linejoin="round"/>`;
  if(s.dot)g+=s.pts.map(p=>`<circle cx="${X(p.x).toFixed(1)}" cy="${Y(p.y).toFixed(1)}" r="${s.dot}" fill="${s.c}"/>`).join('')}
 for(const f of o.flags||[])g+=`<circle cx="${X(f.x)}" cy="${Y(f.y)}" r="6" fill="#fff" stroke="#2f6b4f" stroke-width="3"/><text x="${Math.min(X(f.x),W-34)}" y="${Y(f.y)-12}" font-size="12" font-weight="700" text-anchor="middle" fill="#2f6b4f">🚩 ${esc(f.t)}</text>`;
 return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${esc(o.aria||'Gráfico')}">${g}</svg>`}
function viewHist(){
 const tabs=[['cal','Calorías'],['peso','Peso'],['med','Cintura y cadera']];
 return `<div class="app"><div class="top"><h1>Historial</h1><button class="inf" onclick="info(S.hs==='cal'?'hist':S.hs)" aria-label="Información">i</button></div>
 <div class="seg big">${tabs.map(t=>`<button class="${S.hs===t[0]?'on':''}" onclick="setHs('${t[0]}')">${t[1]}</button>`).join('')}</div>
 ${S.hs==='cal'?histCal():S.hs==='peso'?histPeso():histMed()}</div>`}
function calBars(){const goal=goalKcal(),hr=S.hr,b=[];
 const avg=(a,z)=>{let s=0,n=0;for(let d=a;d<=z;d=GG.addDays(d,1)){const k=dayTot(d).k;if(k>0){s+=k;n++}}return n?s/n:0};
 if(hr==='7d')for(let i=6;i>=0;i--){const d=GG.addDays(TODAY,-i);b.push({l:new Date(d+'T12:00').toLocaleDateString('es-CL',{weekday:'narrow'}),v:dayTot(d).k,m:goal!=null?goal+gasto(d):null})}
 else if(hr==='4s')for(let w=3;w>=0;w--){const z=GG.addDays(TODAY,-w*7),a=GG.addDays(z,-6);b.push({l:fmtD(a),v:avg(a,z),m:goal})}
 else for(let m=5;m>=0;m--){const x=new Date(+TODAY.slice(0,4),+TODAY.slice(5,7)-1-m,1),y=x.getFullYear(),mo=x.getMonth(),a=y+'-'+String(mo+1).padStart(2,'0')+'-01',z=y+'-'+String(mo+1).padStart(2,'0')+'-'+String(new Date(y,mo+1,0).getDate()).padStart(2,'0');b.push({l:MES[mo],v:avg(a,z),m:goal})}
 return b}
function histCal(){
 const{y,m}=S.mon,first=new Date(y,m,1),off=(first.getDay()+6)%7,days=new Date(y,m+1,0).getDate(),goal=goalKcal();let cells='';
 for(let i=0;i<off;i++)cells+='<div class="c e"></div>';
 for(let d=1;d<=days;d++){const ds=y+'-'+String(m+1).padStart(2,'0')+'-'+String(d).padStart(2,'0'),es=dayEntries(ds),k=es.reduce((a,e)=>a+e.k,0),ph=es.some(e=>e.rid||e.prepId),cl=!es.length?'':goal==null?'has':(k<=goal+gasto(ds)+50?'ok':'hi');
  cells+=`<div class="c ${cl} ${ds===S.selDate?'on':''}" onclick="selDay('${ds}')">${d}<small>${es.length?F(k):'&nbsp;'}</small>${ph?'<span class="dot"></span>':''}</div>`}
 const bars=calBars(),mx=Math.max(1,goal||0,...bars.map(x=>Math.max(x.v,x.m||0)))*1.1,bw=300/bars.length;
 const svg=`<svg viewBox="0 0 340 150" width="100%" role="img" aria-label="Calorías consumidas">${bars.map((x,i)=>{const h=x.v/mx*110,xx=30+i*bw;return `<rect x="${xx+bw*.15}" y="${125-h}" width="${bw*.7}" height="${h}" rx="6" fill="${x.m!=null&&x.v>x.m+50?'#d9a441':'#4f8f6c'}"/><text x="${xx+bw/2}" y="142" font-size="11" text-anchor="middle" fill="#5b6a60">${esc(x.l)}</text>${x.v>0&&bars.length<=7?`<text x="${xx+bw/2}" y="${120-h}" font-size="9" text-anchor="middle" fill="#5b6a60">${F(x.v)}</text>`:''}`}).join('')}${goal!=null?`<line x1="26" x2="336" y1="${125-goal/mx*110}" y2="${125-goal/mx*110}" stroke="#c0563f" stroke-dasharray="4 3"/><text x="336" y="${120-goal/mx*110}" font-size="10" text-anchor="end" fill="#c0563f">meta ${F(goal)}</text>`:''}</svg>`;
 const logged=bars.filter(x=>x.v>0),av=logged.length?logged.reduce((a,x)=>a+x.v,0)/logged.length:0,t=dayTot(S.selDate);
 return `<div class="card cmp"><div class="top"><button class="ch" onclick="monShift(-1)" aria-label="Mes anterior">◀</button><h1>${first.toLocaleDateString('es-CL',{month:'long',year:'numeric'})}</h1><button class="ch" onclick="monShift(1)" aria-label="Mes siguiente">▶</button></div>
 <div class="cal"><span class="d">L</span><span class="d">M</span><span class="d">M</span><span class="d">J</span><span class="d">V</span><span class="d">S</span><span class="d">D</span>${cells}</div></div>
 <div class="card cmp"><h1 style="font-size:14px">Calorías consumidas</h1>${rangeBtns(S.hr,'setHr',[['7d','7 días'],['4s','4 semanas'],['6m','6 meses']])}${svg}
 <div class="sub">${S.hr==='7d'?'Promedio de los días con registro':S.hr==='4s'?'Promedio diario de cada semana':'Promedio diario de cada mes'}: <b>${F(av)} kcal</b>${goal!=null?' · meta '+F(goal):''}</div></div>
 <div class="card"><h1>${esc(dateLabel(S.selDate))}</h1><div class="sub">${F(t.k)}${goal!=null?' de '+F(goal+gasto(S.selDate)):''} kcal · P ${F(t.p)} · C ${F(t.c)} · G ${F(t.fa)} g</div>
 ${mealsFor(S.selDate).map(mm=>dayEntries(S.selDate).some(e=>e.meal===mm.name)?mealCard(mm,S.selDate,true):'').join('')||'<div class="sub" style="margin-top:8px">Sin registros este día.</div>'}
 <button class="btn o" onclick="S.date=S.selDate;S.tab='hoy';render()">Agregar alimentos a este día</button></div>`}
function wpts(){if(!cmOk())return D.profile.w?[{f:TODAY,v:D.profile.w}]:[];return CLM.lista().filter(x=>x.peso!=null).map(x=>({f:x.f,v:x.peso}))}
function histPeso(){
 const pts=wpts(),cur=pts.length?pts[pts.length-1].v:0,pl=D.plan,has=pl.obj!=='Mantener'&&pl.target>0&&pl.grams>0&&!!pl.start&&pl.startW>0,R=RANGES[S.pr];
 if(!pts.length)return `<div class="card"><div class="sub">Aún no hay pesos. Registra el primero para ver tu gráfico.</div></div><div class="stick"><button class="btn" onclick="pesoModal()">＋ Registrar peso</button></div>`;
 const sl=GG.slope(pts,TODAY,28),eta=has?GG.eta(cur,pl.target,sl,TODAY):null,end=has?GG.planEnd(pl):null,exp=has?GG.expected(pl,TODAY):null;
 const eo=eta?dOff(eta):null,po=end?dOff(end):null;let x1=Math.round(R*0.4);
 if(po!=null&&po>0&&po<=R)x1=Math.max(x1,po+Math.round(R*0.04));if(eo!=null&&eo>0&&eo<=R)x1=Math.max(x1,eo+Math.round(R*0.04));
 const x0=-R,real=pts.filter(p=>dOff(p.f)>=x0).map(p=>({x:dOff(p.f),y:p.v})),ser=[{pts:real,c:'#2f6b4f',w:3.5,dot:real.length>40?0:3.5}],ys=real.map(p=>p.y),hl=[];
 if(has){hl.push({v:pl.target,c:'#d9a441',t:'Meta '+F1(pl.target)+' kg'});ys.push(pl.target);
  const xa=Math.max(x0,dOff(pl.start)),xb=Math.min(x1,po);
  if(xb>xa){const a={x:xa,y:GG.expected(pl,GG.addDays(TODAY,xa))},z={x:xb,y:GG.expected(pl,GG.addDays(TODAY,xb))};ser.unshift({pts:[a,z],c:'#7a8f84',w:2,dash:'6 4'});ys.push(a.y,z.y)}
  if(eta&&sl!=null){const xe=Math.min(x1,eo);ser.push({pts:[{x:0,y:cur},{x:xe,y:cur+sl*xe}],c:'#4f8f6c',w:2.5,dash:'2 4'});ys.push(cur+sl*xe)}}
 let y0=Math.min(...ys)-0.6,y1=Math.max(...ys)+0.6;if(y1-y0<2){const mid=(y0+y1)/2;y0=mid-1;y1=mid+1}
 const svg=chart({x0,x1,y0,y1,series:ser,hl,flags:eta&&eo<=x1?[{x:eo,y:pl.target,t:fmtD(eta)}]:[],aria:'Peso en el tiempo'});
 const ritmo=sl!=null?(sl<0?'−':'+')+F1(Math.abs(sl*7))+' kg':'—';
 let etaCard='',motiv='';
 if(has){
  if(eta){const dif=po!=null?Math.round((dOff(end)-eo)/7):0;etaCard=`<div class="card dark"><div class="sm2">📅 Llegada estimada a ${F1(pl.target)} kg, a tu ritmo real</div><div class="bigd">${fmtL(eta)}</div><div class="sm2">${dif>0?dif+' semana'+(dif>1?'s':'')+' antes de tu plazo':dif<0?(-dif)+' semana'+(dif<-1?'s':'')+' después de tu plazo':'justo en tu plazo'} (${fmtL(end)})</div></div>`}
  else etaCard=`<div class="card dark"><div class="sm2">📅 Llegada estimada a ${F1(pl.target)} kg</div><div class="bigd" style="font-size:18px">${sl==null?'Aún no hay ritmo':'Hoy no avanzas hacia la meta'}</div><div class="sm2">${sl==null?'Necesito al menos 2 pesos con una semana de diferencia (en los últimos 28 días).':'Tu peso de las últimas semanas no se mueve hacia la meta. Revisa tu plan o sigue registrando.'}</div></div>`;
  const diff=exp!=null?cur-exp:0,ahead=pl.obj==='Bajar'?-diff:diff;
  motiv=Math.abs(diff)<0.1?`<div class="card ok"><div class="bigm">Vas justo según el plan 🎯</div><div class="m2">Hoy deberías pesar ${F1(exp)} kg. ¡Sigue así!</div></div>`
   :ahead>0?`<div class="card ok"><div class="bigm">Vas ${F1(Math.abs(diff))} kg adelante 👏</div><div class="m2">Según tu plan, hoy deberías pesar ${F1(exp)} kg. ¡Sigue así!</div></div>`
   :`<div class="card ok"><div class="bigm">Vas ${F1(Math.abs(diff))} kg atrás, y se puede 💪</div><div class="m2">Según tu plan, hoy deberías pesar ${F1(exp)} kg. Un día a la vez: los registros constantes marcan la diferencia.</div></div>`}
 else motiv=`<div class="card ok"><div class="bigm">Define tu plan 🎯</div><div class="m2">Con una meta y un ritmo verás tu línea de tendencia y la fecha estimada de llegada.</div></div>`;
 return `<div class="kp"><div>Actual<b>${F1(cur)} kg</b></div><div>Meta<b>${has?F1(pl.target)+' kg':'—'}</b></div><div>Ritmo real x sem<b>${ritmo}</b></div></div>
 ${cmOk()&&window.CLG?`<div class="card">${CLG.html('calorias')}</div>`:`${rangeBtns(S.pr,'setPr',PR_LIST)}
 <div class="card">${svg}<div class="leg"><b style="color:#2f6b4f">━</b> Peso real ${has?'&nbsp; <b style="color:#7a8f84">┅</b> Plan &nbsp; <b style="color:#4f8f6c">┈</b> A tu ritmo real':''}</div></div>
 ${etaCard}${motiv}`}
 ${has?`<div class="card"><div class="sub">Objetivo: ${pl.obj==='Bajar'?'bajar':'subir'} ${F1(pl.startW)} → ${F1(pl.target)} kg · hasta ${fmtL(end)} · ${F(pl.grams)} g por semana</div></div>`:''}
 <div class="stick"><div class="flex"><button class="btn sec" style="flex:1;margin:0" onclick="goPlan()">Mi plan</button><button class="btn" style="flex:1;margin:0" onclick="pesoModal()">＋ Registrar peso</button></div></div>`}
function pesoModal(){modal(`<h1>Registrar peso</h1><div class="sub">Se guarda con la fecha de hoy y se comparte con Mi rutina y AyuNova.</div><h2>Peso (kg)</h2><input id="wp" type="text" inputmode="decimal" placeholder="${esc(curW()?F1(curW()):'')}"><div class="mfoot"><button class="btn sec" onclick="closeModal()">Cancelar</button><button class="btn" onclick="pesoSave()">Aceptar</button></div>`)}
function pesoSave(){const v=+document.getElementById('wp').value.replace(',','.').trim(),R=(window.CLM&&CLM.RANGE)||{peso:[20,400]};
 if(!(v>=R.peso[0]&&v<=R.peso[1])){toast('El peso va entre '+R.peso[0]+' y '+R.peso[1]+' kg');return}
 if(cmOk()){CLM.set('calorias',TODAY,{peso:v});cmPull();CLM.marcar('calorias')}else{D.profile.w=v;D.profile.src='';save()}
 closeModal();render();toast('Peso guardado')}
function histMed(){
 const R=RANGES[S.pr],L=cmOk()?CLM.lista():[],x0=-R,mk=k=>L.filter(x=>x[k]!=null&&dOff(x.f)>=x0).map(x=>({x:dOff(x.f),y:x[k]})),ci=mk('cint'),ca=mk('cad');
 if(!ci.length&&!ca.length)return `<div class="card"><div class="sub">Aún no hay medidas de cintura ni cadera en este período. Regístralas para ver su evolución.</div></div><div class="stick"><button class="btn" onclick="medModal()">＋ Registrar medidas</button></div>`;
 const all=ci.concat(ca).map(p=>p.y);let y0=Math.min(...all)-1.5,y1=Math.max(...all)+1.5;
 const dl=a=>a.length>1?a[a.length-1].y-a[0].y:null,dtxt=v=>v==null?'':`<span style="color:${v<=0?'#2f6b4f':'#c0563f'}">${v<=0?'▼':'▲'} ${F1(Math.abs(v))} cm</span>`;
 const svg=chart({x0,x1:Math.round(R*0.04),y0,y1,series:[{pts:ci,c:'#c0563f',w:3,dot:3.5},{pts:ca,c:'#4f8fb8',w:3,dot:3.5}],aria:'Cintura y cadera'});
 return `<div class="kp"><div>Cintura<b>${ci.length?F1(ci[ci.length-1].y)+' cm':'—'}</b>${dtxt(dl(ci))}</div><div>Cadera<b>${ca.length?F1(ca[ca.length-1].y)+' cm':'—'}</b>${dtxt(dl(ca))}</div></div>
 ${rangeBtns(S.pr,'setPr',PR_LIST)}
 <div class="card">${svg}<div class="leg"><b style="color:#c0563f">━</b> Cintura &nbsp; <b style="color:#4f8fb8">━</b> Cadera</div></div>
 <div class="card"><div class="sub">Van en un gráfico aparte del peso porque sus valores son muy distintos. Las medidas se comparten con Mi rutina y AyuNova.</div></div>
 <div class="stick"><button class="btn" onclick="medModal()">＋ Registrar medidas</button></div>`}
function medModal(){modal(`<h1>Registrar medidas</h1>${medForm(cmOk()?CLM.ultimo():null)}<button class="btn sec" onclick="closeModal()">Cancelar</button>`)}

/* ===== AJUSTES ===== */
function pset(k,v){const P=D.profile;P[k]=(k==='sex')?v:(+v||0);if(k==='w'||k==='h')P.src='';
 if(k==='sex'&&cmOk())CLM.setPersona('calorias',{sexo:{M:'H',F:'M',N:'N',P:'P'}[v]});
 save();updPerfil();updPlan()}
function nacTxt(el){const t=el.value.trim();if(!t)return;const f=cmOk()?CLM.parseFecha(t):null;if(!f){toast('Escribe la fecha así: 14/01/1977');return}nacSet(f)}
function nacSet(v){const P=D.profile;if(!v)return;const e=cmOk()?CLM.edadDe(v):null;if(e==null){toast('Esa fecha de nacimiento no sirve.');return}
 P.nac=v;P.age=e;P.src='';if(cmOk())CLM.setPersona('calorias',{nac:v});save();const el=document.getElementById('edadro');if(el)el.textContent=e+' años 🔒';const st=document.getElementById('nacst');if(st&&cmOk())st.textContent=CLM.estadoNac('calorias');toast('Fecha de nacimiento guardada y compartida');updPerfil();updPlan()}
function updPerfil(){const t=tdeeInfo(),P=D.profile,el=document.getElementById('pres');if(!el)return;
 if(!t){el.innerHTML=P.age>0&&P.age<18?'<b>Perfil de menor de edad.</b><div class="sub" style="margin-top:4px">La app solo registra lo que se come, sin meta de calorías ni objetivo de bajar o subir de peso. Si hay dudas sobre la alimentación, conviene consultar a un pediatra o nutricionista.</div>':'<div class="sub">Completa edad (18 o más), estatura y peso para calcular tu meta.</div>';return}
 const g=goalsCalc();
 el.innerHTML=`<div class="sub">Metabolismo basal (Mifflin-St Jeor): <b>${F(t.bmr)} kcal</b> · Gasto diario estimado: <b>${F(t.tdee)} kcal</b></div><div class="sub" style="margin-top:4px">Tu meta diaria hoy: <b>${F(g.kcal)} kcal</b> (${esc(D.plan.obj)}). Los macros se reparten 20 % proteína, 50 % carbohidratos y 30 % grasa. Son estimaciones, no indicaciones médicas.</div>`}
function perfilCard(){const P=D.profile;return `<div class="card"><h1>Mi perfil</h1><div class="sub">Con esto se calcula tu meta diaria. Se guarda solo en este teléfono.</div>
 <h2>Fecha de nacimiento (escríbela: dd/mm/aaaa)</h2><input type="text" inputmode="numeric" autocomplete="off" maxlength="10" placeholder="dd/mm/aaaa" style="width:100%" value="${esc(window.CLM?CLM.fechaTxt(P.nac):'')}" oninput="CLM.mascaraEv(this)" onchange="nacTxt(this)"><div class="sub" id="nacst" style="margin-top:4px">${cmOk()?esc(CLM.estadoNac('calorias')):''}</div>
 <h2>Edad (solo lectura)</h2><div class="sum" id="edadro" style="background:#efe9da;margin:0">${P.nac&&P.age>0?P.age+' años 🔒':P.age>0?P.age+' años (anotada antes; ingresa tu fecha de nacimiento para reemplazarla)':'Ingresa tu fecha de nacimiento'}</div>
 <h2>Sexo</h2><div class="seg" style="flex-wrap:wrap">${[['M','Hombre'],['F','Mujer'],['N','No definido'],['P','Prefiero no contestar']].map(s=>`<button class="${P.sex===s[0]?'on':''}" onclick="pset('sex','${s[0]}');render()">${s[1]}</button>`).join('')}</div>
 ${P.sex==='N'||P.sex==='P'?'<div class="sub" style="margin-top:6px">Se utiliza el punto medio entre Hombre y Mujer en la base de calorías a consumir.</div>':''}
 <div class="sub" style="margin-top:6px">🔗 Fecha de nacimiento y sexo se comparten con Mi rutina y AyuNova.</div>
 <h2>Actividad física (sin contar lo que registras en Mi rutina)</h2><select onchange="pset('act',this.value)">${ACT.map(a=>`<option value="${a[1]}" ${a[1]===P.act?'selected':''}>${a[0]}</option>`).join('')}</select>
 <div class="sum" id="pres" style="background:#fff;margin-top:10px"></div></div>`}
/* --- Mi plan --- */
function pdInit(){const p=D.plan,mn=D.profile.age>0&&D.profile.age<18;S.pd={obj:mn?'Mantener':p.obj,target:p.target?String(p.target).replace('.',','):'',rate:p.rate,cus:p.rate==='cus'&&gramsNow()>0?String(gramsNow()):''}}
function pdSet(k,v,soft){if(!S.pd)pdInit();S.pd[k]=v;if(k==='obj'&&v==='Mantener')S.pd.rate='nor';if(soft)updPlan();else render()}
function planPreview(d){const P=D.profile,w=curW(),t=tdeeInfo(),o={err:'',w};
 if(!t){o.err=P.age>0&&P.age<18?'Para menores de 18 años solo está “Mantener” y no hay meta de calorías.':'Completa edad (18 o más), estatura y peso en Mi perfil y Medidas.';return o}
 const im=GG.imc(w,P.h);o.imc=im;
 if(d.obj==='Mantener'){o.g=0;o.kcal=GG.dailyGoal(t.tdee,'Mantener',0,t.floor).kcal;return o}
 const tg=+String(d.target).replace(',','.');
 if(!(tg>=20&&tg<=400)){o.err='Escribe tu peso meta en kg.';return o}
 if(d.obj==='Bajar'&&tg>=w){o.err='La meta debe ser menor que tu peso actual ('+F1(w)+' kg).';return o}
 if(d.obj==='Subir'&&tg<=w){o.err='La meta debe ser mayor que tu peso actual ('+F1(w)+' kg).';return o}
 if(d.obj==='Bajar'&&im<18.5){o.err='Con tu IMC (menos de 18,5) no se recomienda bajar de peso. Consulta a un profesional de salud.';return o}
 if(d.obj==='Bajar'&&GG.imc(tg,P.h)<18.5){o.err='Esa meta te dejaría con IMC bajo 18,5. Elige una meta más alta.';return o}
 o.cap=GG.capGrams(d.obj,w);let g;
 if(d.rate==='cus'){g=Math.round(+String(d.cus).replace(',','.'));if(!(g>0)){o.err='Escribe los gramos por semana.';return o}
  if(g>o.cap){o.err='Máximo '+F(o.cap)+' g por semana ('+GG.TOPE[d.obj]+' % de tu peso). Más rápido no es seguro.';return o}}
 else g=GG.gramsWeek(w,GG.pctOf(d.obj,d.rate,im));
 o.g=g;o.tg=tg;o.weeks=GG.weeksTo(w,tg,g);o.end=GG.addDays(baseMeta(d.obj,tg),Math.ceil(o.weeks*7));
 const r=GG.dailyGoal(t.tdee,d.obj,g,t.floor);o.kcal=r.kcal;o.limited=r.limited;o.floor=t.floor;return o}
/* Misma base que Historial: si no cambia objetivo ni meta, se cuenta desde el último pesaje o el inicio del plan (el más reciente). */
function baseMeta(obj,tg){const pl=D.plan;if(!(pl.start&&obj===pl.obj&&Math.abs(tg-pl.target)<=0.05))return TODAY;
 const l=cmOk()?CLM.lista().filter(x=>x.peso!=null):[],f=l.length?l[l.length-1].f:'';return f>pl.start?f:pl.start}
function planSum(d){const o=planPreview(d);if(o.err)return `<div class="sub" style="color:var(--f)">${esc(o.err)}</div>`;
 if(d.obj==='Mantener')return `<b>Resumen</b><div class="sub" style="margin-top:3px">Mantener tu peso. Meta diaria: <b>${F(o.kcal)} kcal</b> (+ lo que gastes en ejercicio).</div>`;
 return `<b>Resumen</b><div class="sub" style="margin-top:3px">${d.obj==='Bajar'?'Bajar':'Subir'} ${F1(Math.abs(o.w-o.tg))} kg en unas ${Math.round(o.weeks)} semanas (hasta el ${fmtL(o.end)}).<br>Meta diaria: <b>${F(o.kcal)} kcal</b> (+ lo que gastes en ejercicio).${o.limited?'<br>⚠️ Para ese ritmo tocaría comer menos de '+F(o.floor)+' kcal; dejé ese mínimo por seguridad, así que irás más lento.':''}</div>`}
function updPlan(){const e=document.getElementById('pdsum');if(e&&S.pd)e.innerHTML=planSum(S.pd)}
function planIni(){const pl=D.plan;if(!pl||pl.obj==='Mantener'||!(pl.target>0&&pl.grams>0&&pl.start&&pl.startW>0))return null;
 const gap=Math.abs(pl.startW-pl.target),r=pl.grams/1000,sem=gap/r;return{start:pl.start,w:pl.startW,g:pl.grams,mid:GG.addDays(pl.start,Math.ceil(sem/2*7)),end:GG.addDays(pl.start,Math.ceil(sem*7)),pw:(pl.startW+pl.target)/2}}
function planCard(){if(!S.pd)pdInit();const d=S.pd,P=D.profile,w=curW(),minor=P.age>0&&P.age<18,im=GG.imc(w,P.h),objs=minor?['Mantener']:OBJ;
 const incomplete=!minor&&!(P.age>=18&&P.h&&w),meta=d.obj!=='Mantener'&&!minor;
 let rates='';
 if(meta){const tr=GG.tramos(d.obj,im),nm3=['Ligera','Normal','Agresiva'],ks=['lig','nor','agr'];
  rates=`<h2>Planes · g por semana</h2><div class="pg">`+ks.map((k,i)=>`<div class="opt pl ${d.rate===k?'on':''}" onclick="pdSet('rate','${k}')"><b>${nm3[i]}${k==='agr'?' ⚠️':''}</b><span>${String(tr[i]).replace('.',',')} % · ${w?F(GG.gramsWeek(w,tr[i])):'—'} g</span></div>`).join('')
  +`<div class="opt pl ${d.rate==='cus'?'on':''}" onclick="pdSet('rate','cus')"><b>Personalizado</b><span>máx. ${w?F(GG.capGrams(d.obj,w)):'—'} g</span></div></div>`
  +(d.rate==='cus'?`<input type="number" inputmode="numeric" placeholder="Gramos por semana" value="${esc(d.cus)}" oninput="pdSet('cus',this.value,true)" style="margin-top:6px">`:'')}
 const pi=planIni();
 const ini=pi?`<div class="sub pini">📍 <b>Plan inicial</b>: ${fmtD(pi.start)} ${pi.start.slice(0,4)} · ${F1(pi.w)} kg · ${F(pi.g)} g/sem<br>50 % (${F1(pi.pw)} kg): ${fmtD(pi.mid)} · Meta: ${fmtD(pi.end)} ${pi.end.slice(0,4)}${(D.plan.cambios||[]).length?`<br>Cambios de ritmo: ${D.plan.cambios.map(c=>fmtD(c.f)+' ('+F(c.g)+' g)').join(', ')}`:''}</div>
  <button class="btn o" onclick="planReset()">Reiniciar comparación</button>`:'';
 return `<div class="card" id="plan"><div class="top"><h1>Mi plan</h1><button class="inf" onclick="info('plan')" aria-label="Información">i</button></div>
 <div class="sub">Peso actual ${w?F1(w)+' kg':'—'}${im?' · IMC '+F1(im):''}</div>
 ${incomplete?'<div class="sub" style="margin-top:6px">Completa edad, estatura y peso (más abajo) para armar tu plan.</div>':''}
 <div class="orow"><div class="oc1"><h2>Objetivo</h2><div class="seg sm">${objs.map(o=>`<button class="${d.obj===o?'on':''}" onclick="pdSet('obj','${o}')">${o}</button>`).join('')}</div></div>
 ${meta?`<div class="oc2"><h2>Meta (kg)</h2><input type="text" inputmode="decimal" value="${esc(d.target)}" placeholder="Ej: 90" oninput="pdSet('target',this.value,true)"></div>`:''}</div>
 ${minor?'<div class="sub" style="margin-top:6px">Para menores de 18 años solo está “Mantener”: bajar o subir de peso debe hacerse con un adulto responsable y un médico o nutricionista.</div>':''}
 ${rates}<div class="sum" id="pdsum" style="margin-top:10px"></div>
 ${minor?'':`<div class="mfoot inl"><button class="btn sec" onclick="S.pd=null;render()">Cancelar</button><button class="btn" onclick="planSave()">Aceptar</button></div>`}${ini}</div>`}
function pubPlan(){if(cmOk()&&D.plan.obj!=='Mantener')CLM.setPlan('calorias',{obj:D.plan.obj,target:D.plan.target,grams:D.plan.grams,start:D.plan.start,startW:D.plan.startW,gnow:D.plan.gnow,cambios:D.plan.cambios})}
function planSave(){const d=S.pd,o=planPreview(d);if(o.err){toast(o.err);return}
 if(d.rate==='agr'&&d.obj!=='Mantener'&&!confirm('El ritmo agresivo es el máximo permitido y exige más disciplina. Conviene hacerlo con apoyo de un nutricionista. ¿Usar este ritmo?'))return;
 const pl=D.plan,has=pl.obj!=='Mantener'&&pl.target>0&&pl.grams>0&&!!pl.start&&pl.startW>0;let msg='Plan guardado';
 const nuevo=()=>{D.plan=d.obj==='Mantener'?{obj:'Mantener',target:0,rate:'nor',grams:0,start:TODAY,startW:o.w,gnow:0,cambios:[]}:{obj:d.obj,target:o.tg,rate:d.rate,grams:o.g,start:TODAY,startW:o.w,gnow:o.g,cambios:[]};pubPlan()};
 if(d.obj==='Mantener'||!has)nuevo();
 else if(d.obj!==pl.obj||Math.abs(o.tg-pl.target)>0.05){if(!confirm('Cambiaste el objetivo o la meta: esto reinicia la comparación y tu plan inicial pasa a ser este. ¿Continuar?'))return;nuevo()}
 else if(d.rate!==pl.rate||(d.rate==='cus'&&o.g!==gramsNow())){pl.cambios=(pl.cambios||[]).concat([{f:TODAY,g:o.g,rate:d.rate}]).slice(-60);pl.rate=d.rate;pl.gnow=o.g;pubPlan();msg='Ritmo cambiado. Tu plan inicial y sus fechas no cambian.'}
 else msg='Plan sin cambios';
 S.pd=null;save();toast(msg);render()}
function planReset(){const pi=planIni(),w=curW();if(!pi||!(w>0))return;const g=gramsNow();
 if(!confirm('Reiniciar la comparación: tu peso de hoy ('+F1(w)+' kg) y el plan actual ('+F(g)+' g/sem) pasan a ser el plan inicial. Las fechas del 50 % y de la meta se calcularán desde hoy. ¿Reiniciar?'))return;
 Object.assign(D.plan,{grams:g,start:TODAY,startW:w,gnow:g,cambios:[]});pubPlan();save();toast('Comparación reiniciada con tu plan de hoy');render()}
/* --- Mis comidas --- */
function mealsCard(){return `<div class="card"><div class="top"><h1>Mis comidas</h1><button class="inf" onclick="info('comidas')" aria-label="Información">i</button></div>
 <div class="sub">Activa las comidas que haces. Desactivar una no borra lo que ya registraste.</div>
 ${D.meals.map((m,i)=>`<div class="it er"><div class="flex"><span class="mic">${esc(m.icon)}</span><b>${esc(m.name)}</b></div><div class="flex"><label class="sw"><input type="checkbox" ${m.on?'checked':''} onchange="mealOn(${i},this.checked)" aria-label="Activar ${esc(m.name)}"><span></span></label><button class="x" onclick="mealRen(${i})" aria-label="Renombrar">✎</button>${DEF_MEALS.some(d=>d[0]===m.id)?'<span style="width:34px"></span>':`<button class="x" onclick="mealDel(${i})" aria-label="Borrar">✕</button>`}</div></div>`).join('')}
 <div class="srow" style="margin-top:10px"><input id="nm_new" type="text" maxlength="30" placeholder="Nueva comida (ej: Colación)"><button class="btn s" style="margin:0" onclick="mealAdd()">Agregar</button></div></div>`}
function mealOn(i,v){D.meals[i].on=v;save();render()}
function mealAdd(){const el=document.getElementById('nm_new'),n=el.value.trim();if(!n)return;if(D.meals.some(m=>m.name.toLowerCase()===n.toLowerCase())){toast('Ya existe una comida con ese nombre');return}
 D.meals.push({id:nid(),name:n.slice(0,30),icon:'🍽️',on:true});save();render()}
function mealRen(i){const m=D.meals[i];modal(`<h1>Renombrar comida</h1><input id="mr_n" type="text" maxlength="30" value="${esc(m.name)}"><div class="sub" style="margin-top:6px">Los registros antiguos de “${esc(m.name)}” pasan a llamarse igual.</div><div class="mfoot"><button class="btn sec" onclick="closeModal()">Cancelar</button><button class="btn" onclick="mealRenOk(${i})">Aceptar</button></div>`)}
function mealRenOk(i){const m=D.meals[i],n=document.getElementById('mr_n').value.trim().slice(0,30);if(!n)return;if(D.meals.some((x,j)=>j!==i&&x.name.toLowerCase()===n.toLowerCase())){toast('Ya existe una comida con ese nombre');return}
 D.entries.forEach(e=>{if(e.meal===m.name)e.meal=n});m.name=n;save();closeModal();render()}
function mealDel(i){const m=D.meals[i];if(!confirm('¿Quitar “'+m.name+'” de tu lista? Lo ya registrado se conserva.'))return;D.meals.splice(i,1);save();render()}
function viewAj(){return `<div class="app"><div class="top"><h1>Ajustes</h1><button class="inf" onclick="info('aj')" aria-label="Información">i</button></div>
 ${planCard()}${mealsCard()}${perfilCard()}${medCard()}${respaldoCard()}${seguridadCard()}${fuentesCard()}</div>`}
if(window.CL_MANT)window.CL_MANT.backup=()=>exportData();
function respaldoCard(){const dias=D.lastBackup?Math.floor((Date.now()-D.lastBackup)/MSEC):null;
 return `<div class="card" id="resp"><h1>Respaldo</h1><div class="sub">${dias==null?'Aún no has hecho un respaldo.':'Último respaldo: hace '+dias+' días.'} Tus datos viven solo en este teléfono: si lo pierdes o desinstalas la app, se pierden. La app te avisa cuando pasa una semana.</div>
 <label class="sub" style="display:block;margin-top:8px"><input type="checkbox" id="wph" checked> Incluir fotos (pesa más)</label>
 <button class="btn" onclick="exportData()">Descargar respaldo</button>
 <h2>Restaurar desde un archivo</h2><input type="file" accept="application/json,.txt,text/plain,.json" onchange="importData(this)"></div>`}
function fuentesCard(){
 return `<div class="card"><h1>Fuentes y avisos</h1>
 <p class="sub" style="margin-top:6px">Gramo a Gramo es una guía y no reemplaza a un nutricionista ni a un médico. Las calorías son estimaciones: cambian con la cocción, la marca y la forma de pesar. No es adecuada para menores de edad como herramienta de dieta, ni para personas con trastornos alimentarios.</p>
 <p class="sub" style="margin-top:8px"><b>Alimentos comunes:</b> USDA FoodData Central (dominio público, CC0). Datos en inglés traducidos en los nombres comunes; los porciones también son del USDA. <a href="https://fdc.nal.usda.gov" target="_blank" rel="noopener">fdc.nal.usda.gov</a></p>
 <p class="sub" style="margin-top:8px"><b>Productos de Chile:</b> contiene información de Open Food Facts, disponible bajo la licencia ODbL; el contenido individual bajo DbCL. Son datos colaborativos y pueden tener errores. <a href="https://world.openfoodfacts.org" target="_blank" rel="noopener">openfoodfacts.org</a></p>
 <p class="sub" style="margin-top:8px"><b>Ayudar a completar la base:</b> si un producto chileno no aparece o no tiene calorías, puedes agregarlo a Open Food Facts (cuenta gratuita) y quedará disponible para todos. <a href="https://world.openfoodfacts.org/cgi/product.pl?type=search_or_add" target="_blank" rel="noopener">Agregar un producto</a></p>
 <p class="sub" style="margin-top:8px">Base cargada: ${DB.cur.length} alimentos comunes en español, ${F(DB.usda.length)} del USDA y ${F(DB.off.length)} productos chilenos.</p>
 <div id="clm-host"></div></div>`}

/* ===== Información (botón i) ===== */
const INFO={
 hoy:['Hoy','<p><b>Resumen:</b> kcal restantes = meta + calorías gastadas (de Mi rutina) − consumidas. Las barras finas muestran proteína, carbohidratos y grasa.</p><p><b>Comidas:</b> toca <b>+</b> en cada comida para agregar alimentos. Las comidas se activan, crean o renombran en Ajustes ▸ Mis comidas.</p><p><b>Alimentos:</b> toca uno para ver gramos, kcal y macros. Mantén presionado para copiar, editar o eliminar. “Seleccionar” permite copiar o eliminar varios; al eliminar puedes deshacer unos segundos.</p><p>Una comida activa sin alimentos se ve vacía. Desactivar una comida nunca borra lo ya registrado.</p>'],
voz:['Dictar alimentos','<p>Toca 🎙 y di, por ejemplo: <b>“200 gramos de pollo sin piel”</b>, <b>“250 de pollo y 100 de arroz cocido”</b> o <b>“dos huevos y un plátano”</b>. También sirve decir solo el alimento.</p><p>Revisa lo entendido: puedes cambiar gramos, unidades, crudo/cocido y elegir “Otras opciones”. Lo que no entienda queda aparte para buscarlo a mano.</p><p>El dictado usa el servicio de voz del navegador (Chrome envía el audio a Google) y necesita internet. Si no funciona, escribe la frase.</p>'],
 add:['Agregar alimento','<p>Se muestran tus 8 alimentos más recientes y, abajo, tus recetas. Al escribir se busca en toda la guía de alimentos.</p><p>El botón de barras escanea un producto. “Mis recetas” muestra tus recetas y alimentos propios; ahí puedes elegir una receta e indicar porciones (por ejemplo 0,25).</p><p>Por defecto los pesos son en crudo; cámbialo a cocido si así lo pesaste.</p>'],
 rec:['Recetas','<p><b>Nueva receta:</b> varios ingredientes con sus gramos (por defecto crudos). Suma las calorías de <b>toda</b> la olla y luego comes por porciones, por ejemplo 0,25.</p><p><b>Nuevo alimento propio:</b> un solo producto con sus valores por 100 g (por ejemplo, tu yogur favorito). Lo encuentras rápido sin buscarlo entre miles.</p><p>Toca una receta para ver sus ingredientes (gramos, kcal y macros). Ahí puedes Editar, Duplicar o Borrar.</p><p>Si editas una receta o un alimento, lo ya registrado no cambia: cada registro guarda una “foto” de sus calorías.</p>'],
 recEd:['Armar o editar una receta','<p>Busca un ingrediente (o escanéalo), indica los gramos y agrégalo. Puedes cambiar gramos, crudo/cocido o quitarlo cuando quieras.</p><p>Al guardar con el mismo nombre, lo nuevo vale solo hacia adelante. “Guardar como receta nueva” crea una versión aparte.</p>'],
 hist:['Historial de calorías','<p><b>Colores:</b> verde = dentro de tu meta; ámbar = sobre la meta; punto = día con una receta. Toca un día para ver su detalle.</p><p>El calendario colorea cada día: verde si quedaste dentro de tu meta y ámbar si la superaste (la meta incluye lo que gastaste en ejercicio).</p><p>Los botones cambian el gráfico: 7 días, 4 semanas (promedio por semana) o 6 meses (promedio por mes).</p>'],
 peso:['Peso','<p>Línea verde: tu peso real. Gris punteada: el plan según tu ritmo elegido. Verde punteada: hacia dónde vas a tu ritmo real de las últimas 4 semanas; la bandera marca la fecha estimada de llegada.</p><p>Es una estimación y el peso sube y baja día a día: mira la tendencia, no un día suelto.</p>'],
 med:['Cintura y cadera','<p>Van en un gráfico aparte del peso porque sus valores son muy distintos. Se comparten con Mi rutina y AyuNova.</p>'],
 plan:['Mi plan','<p>Elige si quieres bajar, mantener o subir, tu meta en kg y el plan semanal (como % de tu peso). El tope es 1 % por semana para bajar y 0,5 % para subir.</p><p><b>Planes para bajar:</b> con IMC de 25 o más: Ligera 0,3 %, Normal 0,6 %, Agresiva 1 %. Con IMC bajo 25 son más suaves: 0,1 %, 0,4 % y 0,8 %. Para subir: 0,15 %, 0,25 % y 0,5 %. “Personalizado” permite elegir los tuyos, hasta el tope.</p><p><b>Reglas:</b> con cada pesaje se recalculan tus kcal diarias y las fechas desde tu último peso. Tu <b>plan inicial</b> (fecha, peso y fechas del 50 % y la meta) queda fijo y es contra lo que se compara tu avance. Cambiar de plan es un hito: lo anterior se conserva. “Reiniciar comparación” toma tu peso de hoy y tu plan actual como nuevo plan inicial.</p><p>Menores de 18 años: solo “Mantener”. Son aproximaciones, no consejo médico.</p>'],
 comidas:['Mis comidas','<p>Activa o desactiva las comidas que haces. Por defecto: Desayuno, Almuerzo y Cena. Puedes crear otras o renombrarlas. Lo ya registrado nunca se borra.</p>'],
 aj:['Ajustes','<p>Aquí están tu plan, tus comidas, tu perfil y medidas, los respaldos, el PIN opcional y las fuentes de datos.</p>']};
function info(t){const x=INFO[t];modal(`<h1>${x?x[0]:'Gramo a Gramo'} <small style="font-size:13px;color:var(--mut)">v${VER}</small></h1>
 <div class="sub" style="margin:8px 0;line-height:1.45">${x?x[1]:''}</div>
 <p class="sub" style="margin:8px 0"><b>Tus datos:</b> quedan solo en este teléfono. No hay cuenta ni servidor. Haz respaldos desde Ajustes.</p>
 <p class="sub" style="margin:8px 0"><b>Internet:</b> solo al escanear un código que no está en la base (se consulta Open Food Facts y solo se envía el número del código).</p>
 <p class="sub" style="margin:8px 0"><b>Aviso:</b> no reemplaza a un nutricionista ni a un médico. Los valores son estimaciones.</p>
 <div class="mfoot"><button class="btn" onclick="closeModal()">Aceptar</button></div>`)}

/* ===== Render ===== */
function render(){
 if(S.tab!=='hoy'&&S.tab!=='hist')S.sel=null;
 const v={hoy:viewHoy,rec:viewRec,hist:viewHist,aj:viewAj}[S.tab]();
 $('#main').innerHTML=v;
 $('#nav').innerHTML=[['hoy','Hoy'],['rec','Recetas'],['hist','Historial'],['aj','Ajustes']].map(t=>`<button class="${S.tab===t[0]?'on':''}" onclick="S.tab='${t[0]}';render();window.scrollTo(0,0)">${t[1]}</button>`).join('');
 if(S.tab==='aj'){updPerfil();updPlan()}
 hydrate()}
function intro(){if(D.seenIntro)return;modal(`<h1>Bienvenido a Gramo a Gramo</h1><p class="sub" style="margin:8px 0">Es una guía para registrar lo que comes y seguir tu peso. No reemplaza a un nutricionista ni a un médico, y los valores son estimaciones.</p><p class="sub">No uses metas de calorías ni dietas con menores de edad sin indicación de un pediatra o nutricionista. Tus datos se guardan solo en este teléfono: haz respaldos de vez en cuando.</p><p class="sub" style="margin-top:8px">Al escanear un código que no está en la base se consulta Open Food Facts por internet (solo se envía el número del código).</p><div class="mfoot"><button class="btn" onclick="D.seenIntro=true;save();closeModal()">Entiendo</button></div>`)}
async function boot(){
 $('#main').innerHTML='<div class="app"><div class="card">Cargando base de alimentos…</div></div>';
 try{const[c,o,u]=await Promise.all(['curated','off_cl','usda'].map(n=>fetch('data/'+n+'.json').then(r=>{if(!r.ok)throw new Error(n);return r.json()})));DB.cur=c;DB.off=o;DB.usda=u;indexDB()}
 catch(e){$('#main').innerHTML='<div class="app"><div class="card">No pude cargar la base de alimentos. Revisa tu conexión y recarga.</div></div>';return}
 if(pinCfg())await lockScreen();
 render();intro();cmSync();if(window.CLM)CLM.vigilar(()=>{if(cmPull())cmRefresh()});document.addEventListener('visibilitychange',()=>{if(!document.hidden){if(cmOk()){CLM.marcar('calorias');if(cmPull())cmRefresh()}if(S.tab==='hoy'&&!S.ad&&$('#modal').style.display==='none')render()}});if(_bad)toast('Tus datos estaban dañados: guardé una copia aparte (Ajustes ▸ Respaldo).');
 if('serviceWorker' in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('sw.js').catch(()=>{});
}
boot();
