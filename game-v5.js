'use strict';
const KEY='jjb-impostor-v1';
const GROUP_KEY=KEY+'-groups';
const V5_KEY=KEY+'-groups-questions';
const CATS=[...new Set(WORDS.map(w=>w[1]))].sort((a,b)=>a.localeCompare(b,'es'));
const QCATS=[...new Set(QUESTIONS.map(q=>q[1]))].sort((a,b)=>a.localeCompare(b,'es'));
const QUESTION_BY_ID=new Map(QUESTIONS.map(q=>[q[0],q]));
const CAT_LABEL={'Cultura y comunicacion':'Cultura y comunicación','Ciencia y tecnologia':'Ciencia y tecnología','Numeros y medidas':'Números y medidas','Sociedad y economia':'Sociedad y economía'};
const LANG={es:'Castellano',ca:'Català',en:'English'},IDX={es:4,ca:5,en:6};
const root=document.querySelector('#root'),dlg=document.querySelector('#dialog');
const WORD_BY_ID=new Map(WORDS.map(x=>[x[0],x]));
const FAMILY_EXTRA=/\b(?:violador|violadora|abusador|abusadora|abuser|rapist|perpetrator|adultery|adulterio|adulteri)\b/i;
const hintFor=(w,l)=>HINTS[w[0]]?.[IDX[l]-4]||'';
const norm=s=>String(s).normalize('NFD').replace(/\p{M}/gu,'').trim().toLocaleLowerCase();
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const unique=arr=>[...new Set(arr)];
const defaults=()=>({version:2,players:['','','',''],impostors:1,langs:['es'],categories:CATS.slice(),difficulty:'all',audience:'family',scoring:true,mode:'words',questionCategories:QCATS.slice(),usedQuestions:[],questionRounds:0,used:[],usedTerms:[],scores:Object.create(null),rounds:0});
let storageOK=true,round=null,stage='setup',voteSelection=[],note='',noteKind='',filtersOpen=false;
function realPlayers(c){return c.players.map(x=>x.trim()).filter(Boolean)}
function maxImp(n){return Math.max(1,Math.floor((n-1)/2))}
function validate(raw){
 if(!raw||![1,2].includes(raw.version)||!Array.isArray(raw.players)||raw.players.length<3||raw.players.length>20)throw Error('Archivo de partida no válido.');
 const d=defaults();d.players=raw.players.map(x=>{if(typeof x!=='string'||x.length>40)throw Error('Nombres no válidos.');const n=x.trim();return raw.version===1&&/^Jugador\s+\d+$/i.test(n)?'':n});
 if(new Set(realPlayers(d).map(norm)).size!==realPlayers(d).length)throw Error('Hay nombres repetidos.');
 d.impostors=Math.min(maxImp(realPlayers(d).length),Math.max(1,Math.floor(Number(raw.impostors)||1)));
 d.langs=unique(Array.isArray(raw.langs)?raw.langs.filter(x=>Object.hasOwn(LANG,x)):[]); if(!d.langs.length)d.langs=['es'];
 d.categories=unique(Array.isArray(raw.categories)?raw.categories.filter(x=>CATS.includes(x)):CATS.slice());
 d.difficulty=['all','1','2','3'].includes(raw.difficulty)?raw.difficulty:'all';
 d.audience=raw.audience==='adult'?'adult':'family';d.scoring=raw.scoring!==false;
 d.mode=raw.mode==='questions'?'questions':'words';
 d.questionCategories=unique(Array.isArray(raw.questionCategories)?raw.questionCategories.filter(x=>QCATS.includes(x)):QCATS.slice());
 d.usedQuestions=unique(Array.isArray(raw.usedQuestions)?raw.usedQuestions.filter(x=>typeof x==='string'&&QUESTION_BY_ID.has(x)):[]);
 d.questionRounds=Math.max(0,Math.min(100000,Math.floor(Number(raw.questionRounds)||0)));
 d.used=unique(Array.isArray(raw.used)?raw.used.filter(x=>typeof x==='string'&&WORD_BY_ID.has(x)):[]);
 d.usedTerms=unique(Array.isArray(raw.usedTerms)?raw.usedTerms.filter(x=>typeof x==='string'&&x.length<=40).map(norm):[]).slice(0,20000);

 d.usedTerms=unique(d.usedTerms);
 d.rounds=Math.max(0,Math.min(100000,Math.floor(Number(raw.rounds)||0)));
 d.scores=Object.create(null);if(raw.scores&&typeof raw.scores==='object')for(const [k,v] of Object.entries(raw.scores)){if(typeof k==='string'&&k.length<=80&&Number.isFinite(v)&&v>=0&&v<=300000)d.scores[k]=Math.floor(v)}
 return d
}
let groups=[],activeGroupId='';
const historyOf=c=>({used:c.used.slice(),usedTerms:c.usedTerms.slice(),rounds:c.rounds,usedQuestions:(c.usedQuestions||[]).slice(),questionRounds:c.questionRounds||0});
const groupConfig=c=>validate({...c,used:[],usedTerms:[],rounds:0,usedQuestions:[],questionRounds:0});
function groupId(){return 'g-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10)}
function freshGroup(name,conf=defaults(),id=groupId()){return {id,name,conf:groupConfig(conf)}}
function unpack(raw){
 if(raw&&[3,5].includes(raw.version)){
  if(!Array.isArray(raw.groups)||raw.groups.length<1||raw.groups.length>100)throw Error('La copia no contiene grupos válidos.');
  const ids=new Set(),names=new Set();
  const gs=raw.groups.map(x=>{if(!x||typeof x.id!=='string'||!/^g-[a-z0-9-]{1,60}$/i.test(x.id)||ids.has(x.id)||typeof x.name!=='string'||!x.name.trim()||x.name.length>40||names.has(norm(x.name)))throw Error('Hay grupos inválidos o duplicados.');ids.add(x.id);names.add(norm(x.name));return freshGroup(x.name.trim(),x.conf,x.id)});
  const id=gs.some(g=>g.id===raw.activeGroupId)?raw.activeGroupId:gs[0].id;
  const h=historyOf(validate({...defaults(),used:raw.used,usedTerms:raw.usedTerms,rounds:raw.rounds,usedQuestions:raw.usedQuestions,questionRounds:raw.questionRounds}));
  return {version:5,groups:gs,activeGroupId:id,...h}
 }
 const prior=raw?validate(raw):defaults();return {version:5,groups:[freshGroup('Mi grupo',prior,'g-inicial')],activeGroupId:'g-inicial',...historyOf(prior)}
}
function openState(state){groups=state.groups;activeGroupId=state.activeGroupId;return validate({...groups.find(g=>g.id===activeGroupId).conf,...historyOf(state)})}
function load(){try{const raw=localStorage.getItem(V5_KEY)??localStorage.getItem(GROUP_KEY)??localStorage.getItem(KEY);return openState(unpack(raw?JSON.parse(raw):null))}catch(e){storageOK=false;return openState(unpack(null))}}
let cfg=load();
function syncActive(){const g=groups.find(g=>g.id===activeGroupId);if(g)g.conf=groupConfig(cfg)}
function pack(){syncActive();return {version:3,groups,activeGroupId,...historyOf(cfg)}}
function persist(){const names=realPlayers(cfg);if(new Set(names.map(norm)).size!==names.length)return false;try{localStorage.setItem(V5_KEY,JSON.stringify(pack()));storageOK=true;return true}catch(e){storageOK=false;return false}}
function selectGroup(id){
 if(!groups.some(g=>g.id===id)||id===activeGroupId)return true;
 if(!validNames(false))return false;
 const h=historyOf(cfg);syncActive();activeGroupId=id;cfg=validate({...groups.find(g=>g.id===id).conf,...h});filtersOpen=false;note='';persist();setup();return true
}
function newGroup(name){
 if(groups.length>=100)throw Error('Has alcanzado el límite de 100 grupos.');
 if(!name.trim()||name.trim().length>40)throw Error('Introduce un nombre de grupo de hasta 40 caracteres.');
 if(groups.some(g=>norm(g.name)===norm(name)))throw Error('Ya existe un grupo con ese nombre.');
 const h=historyOf(cfg);syncActive();const g=freshGroup(name.trim());groups.push(g);activeGroupId=g.id;cfg=validate({...g.conf,...h});filtersOpen=false;note='';persist();setup()
}
function renameGroup(name){const n=name.trim();if(!n||n.length>40)throw Error('Introduce un nombre de grupo de hasta 40 caracteres.');if(groups.some(g=>g.id!==activeGroupId&&norm(g.name)===norm(n)))throw Error('Ya existe un grupo con ese nombre.');groups.find(g=>g.id===activeGroupId).name=n;persist();setup()}
function uniqueImportedName(name,gs){let n=name,k=2;while(gs.some(g=>norm(g.name)===norm(n))){let suffix=' (copia '+k+++')';n=name.slice(0,40-suffix.length)+suffix}return n}
function mergeState(imported){
 const current=pack(),out=current.groups.slice(),usedIds=new Set(out.map(g=>g.id));let importedActive='';
 for(const g of imported.groups){
  const existing=out.find(x=>x.id===g.id);
  if(existing&&JSON.stringify(existing.conf)===JSON.stringify(g.conf)&&norm(existing.name)===norm(g.name)){if(g.id===imported.activeGroupId)importedActive=existing.id;continue}
  if(out.length>=100)throw Error('La importación supera el límite de 100 grupos.');
  let copyId=g.id;while(usedIds.has(copyId))copyId=groupId();
  usedIds.add(copyId);const copy=freshGroup(uniqueImportedName(g.name,out),g.conf,copyId);out.push(copy);if(g.id===imported.activeGroupId)importedActive=copy.id
 }
 return {version:5,groups:out,activeGroupId:importedActive||current.activeGroupId,used:unique(current.used.concat(imported.used)),usedTerms:unique(current.usedTerms.concat(imported.usedTerms)),rounds:Math.max(current.rounds,imported.rounds),usedQuestions:unique(current.usedQuestions.concat(imported.usedQuestions)),questionRounds:Math.max(current.questionRounds,imported.questionRounds)}
}
function showGroupName(rename=false){
 if(!validNames(false))return;
 const field=document.querySelector('#groupName'),err=document.querySelector('#groupError'),yes=document.querySelector('#dlgYes');
 document.querySelector('#dlgTitle').textContent=rename?'Renombrar grupo':'Crear un grupo';document.querySelector('#dlgText').textContent=rename?'Cambia el nombre sin perder sus jugadores ni puntos.':'Cada grupo tendrá sus propios jugadores, ajustes y puntos. Los historiales de palabras y preguntas seguirán siendo comunes.';
 field.hidden=false;field.value=rename?groups.find(g=>g.id===activeGroupId).name:'';err.hidden=true;yes.textContent=rename?'Guardar nombre':'Crear grupo';yes.className='primary';
 yes.onclick=()=>{try{if(rename)renameGroup(field.value);else newGroup(field.value);dlg.close();field.hidden=true;err.hidden=true}catch(e){err.textContent=e.message;err.hidden=false}};
 document.querySelector('#dlgNo').onclick=()=>dlg.close();dlg.showModal();field.focus();
}

function rand(n){if(n<1)throw Error('No hay elementos.');return Math.floor(Math.random()*n)}
function shuffle(a){a=a.slice();for(let i=a.length-1;i>0;i--){const j=rand(i+1);[a[i],a[j]]=[a[j],a[i]]}return a}
function candidates(c,includeUsed=false){
 const ids=new Set(c.used),terms=new Set(c.usedTerms),cs=new Set(c.categories);
 return WORDS.filter(w=>Array.isArray(HINTS[w[0]])&&cs.has(w[1])&&(c.audience==='adult'||(w[3]===0&&!FAMILY_EXTRA.test(w.slice(4,7).concat(HINTS[w[0]]).join(' '))))&&(c.difficulty==='all'||w[2]===Number(c.difficulty))&&(includeUsed||(!ids.has(w[0])&&c.langs.some(l=>!terms.has(norm(w[IDX[l]]))))))
}
const isQuestions=c=>c.mode==='questions';
const catsFor=c=>isQuestions(c)?QCATS:CATS;
const selectedCats=c=>isQuestions(c)?c.questionCategories:c.categories;
function questionCandidates(c,includeUsed=false){
 const ids=new Set(c.usedQuestions),cs=new Set(c.questionCategories);
 return QUESTIONS.filter(q=>cs.has(q[1])&&(c.audience==='adult'||q[3]===0)&&(c.difficulty==='all'||q[2]===Number(c.difficulty))&&(includeUsed||!ids.has(q[0])));
}
function chooseQuestion(c){
 const pool=questionCandidates(c);if(!pool.length)return null;
 const usedFamilies=new Set(c.usedQuestions.map(id=>id.slice(0,-1)));
 const recentFamilies=new Set(c.usedQuestions.slice(-12).map(id=>id.slice(0,-1)));
 const fresh=pool.filter(x=>!usedFamilies.has(x[0].slice(0,-1)));
 const varied=pool.filter(x=>!recentFamilies.has(x[0].slice(0,-1)));
 const p=fresh.length?fresh:varied.length?varied:pool;
 return p[rand(p.length)];
}
function currentCandidates(c){return isQuestions(c)?questionCandidates(c):candidates(c)}
function eligibleLanguage(w,c){return c.langs.filter(l=>!c.usedTerms.includes(norm(w[IDX[l]])))}
function createRound(c){
 const names=realPlayers(c);if(names.length<3||new Set(names.map(norm)).size!==names.length)return null;
 if(isQuestions(c)){
  const q=chooseQuestion(c);if(!q||!c.langs.length)return null;
  const lang=c.langs[rand(c.langs.length)],order=shuffle(names.map((_,i)=>i));
  const pair=q[IDX[lang]],reverse=rand(2);
  return {mode:'questions',question:q,lang,common:pair[reverse],alternate:pair[1-reverse],answers:Array(names.length).fill(''),impostors:shuffle(order).slice(0,Math.min(maxImp(names.length),c.impostors)),reveal:order,clues:shuffle(order),voters:shuffle(order),index:0,votes:[],scoring:c.scoring,players:names.slice(),done:false};
 }
 const pool=candidates(c); if(!pool.length)return null;
 const w=pool[rand(pool.length)],langs=eligibleLanguage(w,c),lang=langs[rand(langs.length)],order=shuffle(names.map((_,i)=>i));
 return {mode:'words',word:w,lang,hint:hintFor(w,lang),impostors:shuffle(order).slice(0,Math.min(maxImp(names.length),c.impostors)),reveal:order,clues:shuffle(order),voters:shuffle(order),index:0,votes:[],scoring:c.scoring,players:names.slice(),done:false};
}
function tally(r){
 const counts=r.players.map(()=>0);
 for(const v of r.votes)for(const i of v.choices)counts[i]++;
 const ranking=counts.map((n,i)=>({i,n})).sort((a,b)=>b.n-a.n||a.i-b.i);const k=r.impostors.length;
 const tie=ranking[k-1].n===ranking[k].n;
 const accused=tie?[]:ranking.slice(0,k).map(a=>a.i);
 const won=!tie&&accused.every(i=>r.impostors.includes(i));
 return {counts,ranking,tie,accused,won}
}
function scoreRound(r,t){const inc=r.players.map(()=>0);if(!r.scoring)return inc;
 for(const v of r.votes)if(!r.impostors.includes(v.voter)&&v.choices.length===r.impostors.length&&v.choices.every(i=>r.impostors.includes(i)))inc[v.voter]=1;
 if(!t.won)for(const i of r.impostors)inc[i]=2;return inc
}
function brand(){return '<a class="brand" href="https://jjbavatares.com/" target="_blank" rel="noopener noreferrer"><img class="logo" src="logo-jjb.png" alt="Logo JJB Avatares"><span>JJB Avatares con IA</span></a>'}
const detective='<svg class="icon" viewBox="0 0 160 160" aria-hidden="true"><defs><linearGradient id="hood" x1="0" x2="1" y1="0" y2="1"><stop stop-color="#8176de"/><stop offset="1" stop-color="#222b5a"/></linearGradient></defs><circle cx="80" cy="80" r="72" fill="#222a4b" stroke="#7180ca" stroke-width="2"/><path d="M22 135Q25 102 48 94L38 64Q38 27 80 20Q122 27 122 64L112 94Q135 102 138 135" fill="url(#hood)" stroke="#b6a8ff" stroke-width="3"/><path d="M48 61Q80 41 112 61L102 88Q80 103 58 88Z" fill="#10182d"/><path d="M58 70Q66 67 74 71M86 71Q94 67 102 70" fill="none" stroke="#9fe7fb" stroke-width="4" stroke-linecap="round"/><path d="M80 105V133" stroke="#a2a3ef" stroke-width="2"/><circle cx="115" cy="116" r="20" fill="#252946" stroke="#f0c77c" stroke-width="4"/><path d="M129 130L144 145" stroke="#f0c77c" stroke-width="6" stroke-linecap="round"/></svg>';
function btn(label,action,cl='',attrs=''){return '<button type="button" class="'+cl+'" data-act="'+action+'" '+attrs+'>'+label+'</button>'}
function setNote(t,kind='warning'){note=t;noteKind=kind;updateNote()}
function updateNote(){const e=document.getElementById('message');if(e){e.textContent=note;e.className=note?'banner fixed-msg '+noteKind:'hidden'}}
function playerHTML(){return cfg.players.map((n,i)=>'<div class="player"><span class="num">'+(i+1)+'</span><input type="text" aria-label="Nombre del jugador '+(i+1)+'" maxlength="40" data-name="'+i+'" placeholder="Jugador '+(i+1)+'" value="'+escape(n)+'" autocomplete="off"><button type="button" class="subtle danger" aria-label="Quitar jugador '+(i+1)+'" data-act="remove" data-i="'+i+'" '+(cfg.players.length<=3?'disabled':'')+'>×</button></div>').join('')}
function chip(name,label,arr,type){const active=arr.includes(name);return '<label class="chip '+(active?'active':'')+'"><input type="checkbox" data-type="'+type+'" value="'+escape(name)+'" '+(active?'checked':'')+'><span>'+escape(label)+'</span></label>'}
function setup(){
 stage='setup';round=null;voteSelection=[];const qmode=isQuestions(cfg),cats=catsFor(cfg),selected=selectedCats(cfg);
 root.innerHTML='<header class="panel hero"><div><div class="eyebrow">Juego de misterio en familia</div><h1>EL<br>IMPOSTOR</h1><p>Dos modalidades. Palabras secretas o preguntas diferentes. ¿Quién está fingiendo?</p></div>'+detective+'</header>'+brand()+
 '<section class="panel"><h2>Grupo de juego</h2><div class="field"><label for="groupSelect">Grupo actual</label><select id="groupSelect">'+groups.map(g=>'<option value="'+escape(g.id)+'" '+(g.id===activeGroupId?'selected':'')+'>'+escape(g.name)+'</option>').join('')+'</select></div><div class="row" style="margin-top:12px">'+btn('+ Nuevo grupo','newGroup','secondary')+btn('Renombrar','renameGroup','secondary')+'</div><p class="muted" style="margin-top:10px">Se abre siempre el último grupo. Cada grupo conserva jugadores, ajustes y puntuación; los historiales son comunes a todos los grupos.</p></section>'+
 '<section class="panel"><h2>Modalidad</h2><div class="grid">'+btn('🕵️ Palabras<small>5.000 conceptos</small>','modeWords','mode '+(!qmode?'selected':''),'aria-pressed="'+!qmode+'"')+btn('💬 Preguntas<small>1.000 parejas</small>','modeQuestions','mode '+(qmode?'selected':''),'aria-pressed="'+qmode+'"')+'</div><p class="muted" style="margin-top:10px">Un solo móvil · De 3 a 20 jugadores · Sin conexión a servidores de juego.</p></section>'+
 '<section class="panel"><h2>¿Quién juega?</h2><div id="players" class="players">'+playerHTML()+'</div><div class="row" style="margin-top:12px">'+btn('+ Añadir jugador','add','secondary','id="addPlayer" '+(cfg.players.length>=20?'disabled':''))+'</div><p class="muted" style="margin-top:10px">Solo cuentan los nombres que escribas. Los nombres se guardan automáticamente en este navegador.</p><p id="playerCount" class="banner" style="margin-top:10px" aria-live="polite"></p><p class="muted small">Mínimo 3 jugadores reales.</p>'+
 '<div class="field" style="margin-top:15px"><label for="imp">Número de impostores</label><select id="imp" data-setting="impostors">'+Array.from({length:maxImp(realPlayers(cfg).length)},(_,i)=>'<option value="'+(i+1)+'" '+(cfg.impostors===i+1?'selected':'')+'>'+(i+1)+'</option>').join('')+'</select><span class="muted small">Siempre habrá más jugadores normales que impostores.</span></div></section>'+
 '<section class="panel"><h2>Configura tu partida</h2><div class="stack"><div class="field"><label>Idioma '+(qmode?'de la pregunta':'de la palabra')+'</label><div class="chipgrid" style="margin-top:0">'+Object.keys(LANG).map(l=>chip(l,LANG[l],cfg.langs,'lang')).join('')+'</div><span class="muted small">Si eliges varios, cada ronda se sortea un idioma disponible.</span></div><div class="grid"><div class="field"><label for="difficulty">Dificultad</label><select id="difficulty" data-setting="difficulty">'+[['all','Mezclada'],['1','Fácil'],['2','Media'],['3','Difícil']].map(([v,l])=>'<option value="'+v+'" '+(cfg.difficulty===v?'selected':'')+'>'+l+'</option>').join('')+'</select></div><div class="field"><label for="audience">Público</label><select id="audience" data-setting="audience"><option value="family" '+(cfg.audience==='family'?'selected':'')+'>Familiar (filtro automático)</option><option value="adult" '+(cfg.audience==='adult'?'selected':'')+'>Adultos (ampliado)</option></select></div></div><details id="themes" '+(filtersOpen?'open':'')+'><summary>Temáticas <span id="catCount" class="pill">'+selected.length+'/'+cats.length+'</span></summary><div class="row" style="margin-top:12px">'+btn('Todas','allCats','subtle')+btn('Ninguna','noCats','subtle')+'</div><div class="chipgrid">'+cats.map(c=>chip(c,CAT_LABEL[c]||c,selected,'cat')).join('')+'</div></details><label class="control"><input type="checkbox" id="scoring" data-setting="scoring" '+(cfg.scoring?'checked':'')+'> Activar marcador acumulado</label><div class="stat"><span>'+(qmode?'Parejas disponibles':'Palabras disponibles')+'<br><span class="muted small">Con los filtros y sin repetir</span></span><b id="available">—</b></div><div class="stat"><span>'+(qmode?'Parejas únicas en el banco':'Conceptos distintos en el banco')+'</span><b>'+(qmode?QUESTIONS.length:WORDS.length).toLocaleString('es-ES')+'</b></div><p id="storageWarning" class="banner warning '+(storageOK?'hidden':'')+'">El navegador no permite guardar datos. Exporta una copia al terminar para conservar el historial.</p></div><div id="message" class="hidden"></div><div class="actions">'+btn('Empezar ronda','start','primary','id="start"')+'</div></section>'+
 '<section class="panel"><h2>Cómo se juega</h2><div class="stack">'+(qmode?'<p>1. Pasad el móvil. Cada persona lee su pregunta en secreto y escribe una respuesta corta, sin repetir la pregunta.</p><p>2. Nadie sabe de antemano si es impostor. Cuando todos hayan respondido, se revela la pregunta común junto con las respuestas: defendedlas y buscad las que no encajan.</p>':'<p>1. Pasad el móvil. Cada persona descubre su papel en secreto y lo oculta antes de pasarlo.</p><p>2. Por turnos, dad una pista relacionada con la palabra sin decirla. El impostor intentará pasar desapercibido usando su pista relacionada.</p>')+'<p>3. Debatid y votad en secreto. Si los más votados son exactamente los impostores, gana el grupo. Si hay empate en el corte, ganan los impostores.</p><p class="muted">Marcador: +1 por acertar todos los impostores al votar; +2 para cada impostor si gana su equipo.</p></div></section>'+
 '<section class="panel"><h2>Guardado local</h2><div class="stat"><span>Rondas de palabras comenzadas</span><b>'+cfg.used.length+'</b></div><div class="stat"><span>Rondas de preguntas comenzadas</span><b>'+cfg.usedQuestions.length+'</b></div><div class="actions">'+btn('Ver marcador','scoreboard')+btn('Exportar copia de seguridad','export')+btn('Importar copia de seguridad','import')+btn('Reiniciar historial de palabras','resetHistory','ghost danger')+btn('Reiniciar historial de preguntas','resetQuestions','ghost danger')+btn('Reiniciar puntos de este grupo','resetScores','ghost danger')+'</div><p class="muted small" style="margin-top:10px">Cada modalidad tiene su propio historial, común a todos los grupos e idiomas. Los puntos se acumulan por grupo. La copia de seguridad incluye todos los grupos y se puede guardar o llevar a otro teléfono.</p></section>'+
 '<footer><details><summary>Créditos del banco</summary><p>Banco multilingüe adaptado de Princeton WordNet 3.0, Open Multilingual WordNet y Multilingual Central Repository 3.0 (CC BY 3.0). Frecuencias orientativas: FrequencyWords, Hermit Dave / OpenSubtitles 2018 (CC BY-SA 4.0). Selección, clasificación y niveles adaptados para este juego. Banco de preguntas original: 200 parejas de situaciones y cinco enfoques distintos. <a href="CREDITOS.txt" target="_blank" rel="noopener">Atribuciones y licencias</a></p></details><p style="margin-top:12px">El impostor · JJB Avatares con IA</p></footer>';
 document.getElementById('themes').addEventListener('toggle',e=>filtersOpen=e.target.open);
 available();updateNote();
}
function available(){const e=document.getElementById('available');if(!e)return;const names=realPlayers(cfg),num=names.length,dups=new Set(names.map(norm)).size!==num;const cap=maxImp(num),imp=document.getElementById('imp');cfg.impostors=Math.min(cfg.impostors,cap);if(imp&&imp.options.length!==cap)imp.innerHTML=Array.from({length:cap},(_,i)=>'<option value="'+(i+1)+'">'+(i+1)+'</option>').join('');if(imp)imp.value=String(cfg.impostors);const pc=document.getElementById('playerCount');if(pc){pc.textContent=num+' de '+cfg.players.length+' jugadores con nombre'+(num<3?' · Escribe al menos '+(3-num)+' más para jugar.':dups?' · Cada nombre debe ser diferente.':' · Listos para jugar.');pc.className='banner '+(num<3||dups?'warning':'safe')}const n=currentCandidates(cfg).length;e.textContent=n.toLocaleString('es-ES');document.getElementById('start').disabled=!n||!cfg.langs.length||num<3||dups;document.getElementById('catCount').textContent=selectedCats(cfg).length+'/'+catsFor(cfg).length;document.getElementById('storageWarning').classList.toggle('hidden',storageOK)}
function saveNames(){const inputs=[...document.querySelectorAll('[data-name]')];if(inputs.length)cfg.players=inputs.map(x=>x.value.trim());}
function validNames(requireMinimum=true){saveNames();const names=realPlayers(cfg);if(requireMinimum&&names.length<3){setNote('Escribe al menos tres nombres reales para empezar.');return false}if(new Set(names.map(norm)).size!==names.length){setNote('Cada jugador debe tener un nombre diferente.');return false}return true}
function focusTop(){window.scrollTo(0,0)}
function shell(title,body,progress=0,info=''){
 root.innerHTML='<div class="game"><div class="statusline"><span>'+escape(title)+'</span><span>'+escape(info)+'</span></div><div class="progress"><span style="width:'+Math.max(0,Math.min(100,progress))+'%"></span></div><section class="panel">'+body+'</section><div class="row" style="margin-top:15px">'+btn('Abandonar ronda','abort','ghost subtle')+'</div></div>';focusTop()
}
function render(){
 if(stage==='setup'){setup();return}
 if(!round){setup();return}
 const r=round,n=r.players.length,qmode=r.mode==='questions';
 if(qmode&&(stage==='pass'||stage==='secret')){
  const i=r.reveal[r.index],seen=stage==='secret';
  const content=seen?'<div class="safeicon">💬</div><div class="eyebrow">Tu pregunta secreta · '+LANG[r.lang]+'</div><h2 class="question-text">'+escape(r.impostors.includes(i)?r.alternate:r.common)+'</h2><label for="answer" class="muted">Escribe una respuesta corta. No copies la pregunta.</label><textarea id="answer" rows="2" maxlength="160" autocomplete="off" placeholder="Tu respuesta…" aria-label="Tu respuesta"></textarea><p class="muted small">No dejes que nadie vea la pantalla.</p>':'<div class="safeicon">🔒</div><div class="eyebrow">Ahora juega</div><div class="name">'+escape(r.players[i])+'</div><p>Asegúrate de que nadie más mira la pantalla.</p>';
  shell('Preguntas secretas',content+'<div class="actions">'+(seen?btn('Guardar y '+(r.index===n-1?'ver las respuestas':'pasar móvil'),'answerCommit','primary','id="answerCommit" disabled'):btn('Ver mi pregunta','reveal','primary'))+'</div>',(r.index+Number(seen))/n*100,'Jugador '+(r.index+1)+' de '+n);return
 }
 if(stage==='pass'||stage==='secret'){
  const i=r.reveal[r.index],name=escape(r.players[i]),isImp=r.impostors.includes(i),seen=stage==='secret';
  const content=seen?(isImp?'<div class="safeicon">🕵️</div><div class="eyebrow">Tu papel secreto</div><div class="secret red">IMPOSTOR</div><div class="eyebrow">Tu palabra relacionada · '+LANG[r.lang]+'</div><div class="secret">'+escape(r.hint)+'</div><p>No es la palabra real. Utilízala para dar pistas y pasar desapercibido.</p>':'<div class="safeicon">🔑</div><div class="eyebrow">Tu palabra secreta · '+LANG[r.lang]+'</div><div class="secret">'+escape(r.word[IDX[r.lang]])+'</div><p>Memorízala. No la digas ni la enseñes.</p>'):'<div class="safeicon">🔒</div><div class="eyebrow">Ahora juega</div><div class="name">'+name+'</div><p>Asegúrate de que nadie más mira la pantalla.</p>';
  shell('Reparto secreto',content+'<div class="actions">'+(seen?btn('Ocultar y '+(r.index===n-1?'empezar las pistas':'pasar móvil'),'hide','primary'):btn('Ver mi papel','reveal','primary'))+'</div>',(r.index+Number(seen))/n*100,'Jugador '+(r.index+1)+' de '+n);return
 }
 if(stage==='clues'&&qmode){
  shell('Respuestas y debate','<div class="safeicon">💬</div><div class="eyebrow">Pregunta común</div><h2 class="question-text">'+escape(r.common)+'</h2><p>Leed las respuestas. Cada persona explica la suya sin contar qué pregunta recibió.</p><div class="results">'+r.clues.map((i,k)=>'<div class="answer-card"><b>'+escape(r.players[i])+'</b><p>'+escape(r.answers[i])+'</p></div>').join('')+'</div><p class="muted">Debatid y decidid qué respuestas no encajan.</p><div class="actions">'+btn('Ya hemos debatido · Votar','voteStart','primary')+'</div>',100,'Respuestas guardadas');return
 }
 if(stage==='clues'){
  shell('Pistas y debate','<div class="safeicon">💬</div><div class="eyebrow">Primera vuelta</div><h2>Empieza '+escape(r.players[r.clues[0]])+'</h2><p>Seguid este orden. Dad una pista por persona, sin decir la palabra.</p><div class="results">'+r.clues.map((i,k)=>'<div class="stat"><span><span class="pill">'+(k+1)+'</span> '+escape(r.players[i])+'</span></div>').join('')+'</div><p class="muted">Podéis dar otra vuelta de pistas si necesitáis más tiempo.</p><div class="actions">'+btn('Ya hemos debatido · Votar','voteStart','primary')+'</div>',100,'Palabra oculta');return
 }
 if(stage==='votePass'||stage==='vote'){
  const i=r.voters[r.index],who=escape(r.players[i]),k=r.impostors.length;
  const body=stage==='votePass'?'<div class="safeicon">🗳️</div><div class="eyebrow">Voto secreto</div><div class="name">'+who+'</div><p>Solo tú puedes ver tu voto.</p><div class="actions">'+btn('Votar','showVote','primary')+'</div>':'<div class="eyebrow">Vota '+who+'</div><h2>¿Quién'+(k>1?'es son':' es')+' '+(k>1?'los impostores':'el impostor')+'?</h2><p>Elige '+k+' '+(k===1?'persona':'personas')+'. No puedes votarte.</p><div class="vote-list">'+r.players.map((name,j)=>i===j?'':btn('<span>'+escape(name)+'</span><span>'+(voteSelection.includes(j)?'✓':'○')+'</span>','votePick','vote '+(voteSelection.includes(j)?'on':''),'data-i="'+j+'" aria-pressed="'+voteSelection.includes(j)+'"')).join('')+'</div><div class="actions">'+btn('Confirmar voto','voteConfirm','primary','id="confirmVote" '+(voteSelection.length===k?'':'disabled'))+'</div>';
  shell('Votación',body,(r.index+(stage==='vote'?0.45:0))/n*100,'Voto '+(r.index+1)+' de '+n);return
 }
 if(stage==='result'){
  const t=r.result,inc=r.inc;
  const revealSummary=qmode?'<div class="eyebrow" style="margin-top:20px">La pregunta común era</div><h3 class="question-text">'+escape(r.common)+'</h3><div class="eyebrow" style="margin-top:15px">La pregunta de los impostores era</div><h3 class="question-text alternate">'+escape(r.alternate)+'</h3><div class="results">'+r.clues.map(i=>'<div class="answer-card"><b>'+escape(r.players[i])+(r.impostors.includes(i)?' 🕵️':'')+'</b><p>'+escape(r.answers[i])+'</p></div>').join('')+'</div>':'<div class="eyebrow" style="margin-top:20px">La palabra era</div><div class="secret">'+escape(r.word[IDX[r.lang]])+'</div><p class="muted" style="margin-bottom:10px">La pista del impostor era: <strong>'+escape(r.hint)+'</strong></p>';
  shell('Resultado','<div class="safeicon">'+(t.won?'🎉':'🕵️')+'</div><div class="result-title '+(t.won?'win':'lose')+'">'+(t.won?'¡El grupo gana!':'¡Ganan los impostores!')+'</div><p>'+ (t.tie?'Hubo empate en la última posición de la votación.':t.won?'Habéis descubierto a todos los impostores.':'No se descubrió a todos los impostores.')+'</p>'+revealSummary+'<p>Impostor'+(r.impostors.length>1?'es':'')+': <strong>'+r.impostors.map(i=>escape(r.players[i])).join(', ')+'</strong></p><div class="results">'+t.ranking.map(x=>'<div class="stat"><span>'+escape(r.players[x.i])+(r.impostors.includes(x.i)?' 🕵️':'')+'</span><span>'+x.n+' voto'+(x.n!==1?'s':'')+(r.scoring?' · +'+inc[x.i]+' pts':'')+'</span></div>').join('')+'</div>'+(r.scoring?'<h3>Marcador acumulado</h3>'+scoreHTML(r.players):'')+'<div class="actions">'+btn('Siguiente ronda','next','primary')+btn('Cambiar configuración','setup')+'</div>',100,'Ronda finalizada');document.querySelector('[data-act=abort]').classList.add('hidden');return
 }
 if(stage==='scores'){setup()}
}
function scoreHTML(names){return '<div class="results">'+names.map(n=>({n,points:cfg.scores[norm(n)]||0})).sort((a,b)=>b.points-a.points||a.n.localeCompare(b.n,'es')).map(x=>'<div class="stat"><span>'+escape(x.n)+'</span><b>'+x.points+'</b></div>').join('')+'</div>'}
function begin(){
 if(!validNames())return;
 cfg.impostors=Math.min(maxImp(realPlayers(cfg).length),cfg.impostors);const newRound=createRound(cfg);
 if(!newRound){setup();setNote('No quedan '+(isQuestions(cfg)?'preguntas':'palabras')+' con estos filtros. Amplía categorías, idiomas o dificultad. No se repiten automáticamente.');return}
 round=newRound;
 if(round.mode==='questions'){cfg.usedQuestions.push(round.question[0]);cfg.questionRounds++}
 else{cfg.used.push(round.word[0]);cfg.usedTerms=unique(cfg.usedTerms.concat(norm(round.word[IDX[round.lang]])));cfg.rounds++}
 persist();stage='pass';note='';render()
}
function finish(){
 if(round.done)return;round.done=true;round.result=tally(round);round.inc=scoreRound(round,round.result);
 if(round.scoring)for(let i=0;i<round.players.length;i++){const k=norm(round.players[i]);if(!Object.hasOwn(cfg.scores,k))Object.defineProperty(cfg.scores,k,{value:0,writable:true,enumerable:true,configurable:true});cfg.scores[k]+=round.inc[i]}
 persist();stage='result';render()
}
function confirmAction(title,text,callback){document.querySelector('#groupName').hidden=true;document.querySelector('#groupError').hidden=true;document.querySelector('#dlgYes').textContent='Confirmar';document.querySelector('#dlgYes').className='danger';document.querySelector('#dlgTitle').textContent=title;document.querySelector('#dlgText').textContent=text;document.querySelector('#dlgYes').onclick=()=>{dlg.close();callback()};document.querySelector('#dlgNo').onclick=()=>dlg.close();dlg.showModal()}
function download(){if(!validNames(false))return;persist();const a=document.createElement('a'),blob=new Blob([JSON.stringify(pack(),null,2)],{type:'application/json'});a.href=URL.createObjectURL(blob);a.download='impostor-copia-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);setNote('Copia de seguridad de todos los grupos preparada. Puedes guardarla o compartirla desde los archivos del teléfono.','safe')}
root.addEventListener('input',e=>{if(e.target.id==='answer'){const b=document.getElementById('answerCommit');if(b)b.disabled=!e.target.value.trim();return}if(e.target.matches('[data-name]')){saveNames();available();persist()}});
root.addEventListener('change',e=>{
 const el=e.target;if(el.id==='groupSelect'){const selected=el.value;if(!selectGroup(selected))el.value=activeGroupId;return}if(el.dataset.type){const prop=el.dataset.type==='lang'?'langs':(isQuestions(cfg)?'questionCategories':'categories');cfg[prop]=el.checked?unique([...cfg[prop],el.value]):cfg[prop].filter(x=>x!==el.value);
 if(prop==='langs'&&!cfg.langs.length){cfg.langs=[el.value];el.checked=true;setNote('Debe quedar al menos un idioma.');}
 el.closest('.chip').classList.toggle('active',el.checked);persist();available();return}
 if(el.dataset.setting){const p=el.dataset.setting;cfg[p]=el.type==='checkbox'?el.checked:p==='impostors'?Number(el.value):el.value;persist();available()}
});
root.addEventListener('click',e=>{
 const b=e.target.closest('button[data-act]');if(!b||b.disabled)return;const a=b.dataset.act,i=Number(b.dataset.i);
 switch(a){
 case 'newGroup':showGroupName(false);break;
 case 'renameGroup':showGroupName(true);break;
 case 'modeWords':case 'modeQuestions':
  if(!validNames(false))break;cfg.mode=a==='modeWords'?'words':'questions';filtersOpen=false;note='';persist();setup();break;
 case 'add':saveNames();if(cfg.players.length<20){cfg.players.push('');persist();setup()}break;
 case 'remove':saveNames();if(cfg.players.length>3){cfg.players.splice(i,1);cfg.impostors=Math.min(cfg.impostors,maxImp(realPlayers(cfg).length));persist();setup()}break;
 case 'allCats':cfg[isQuestions(cfg)?'questionCategories':'categories']=catsFor(cfg).slice();persist();setup();break;
 case 'noCats':cfg[isQuestions(cfg)?'questionCategories':'categories']=[];persist();setup();break;
 case 'start':begin();break;
 case 'reveal':stage='secret';render();break;
 case 'answerCommit':{if(!round||round.mode!=='questions'||stage!=='secret')return;const el=document.getElementById('answer'),answer=el?.value.trim();if(!answer||answer.length>160)return;round.answers[round.reveal[round.index]]=answer;el.value='';round.index++;if(round.index>=round.players.length){round.index=0;stage='clues'}else stage='pass';render();break;}
 case 'hide':if(round.mode!=='words')return;round.index++;if(round.index>=round.players.length){round.index=0;stage='clues'}else stage='pass';render();break;
 case 'abort':confirmAction('¿Abandonar ronda?','Se perderá esta ronda, pero '+(round.mode==='questions'?'la pareja de preguntas seguirá marcada como usada.':'la palabra seguirá marcada como usada.'),()=>{note='';setup();focusTop()});break;
 case 'voteStart':round.index=0;stage='votePass';render();break;
 case 'showVote':voteSelection=[];stage='vote';render();break;
 case 'votePick':if(i!==round.voters[round.index]){if(voteSelection.includes(i))voteSelection=voteSelection.filter(x=>x!==i);else if(voteSelection.length<round.impostors.length)voteSelection.push(i);else return;const btns=[...root.querySelectorAll('[data-act=votePick]')];for(const x of btns){const on=voteSelection.includes(Number(x.dataset.i));x.classList.toggle('on',on);x.setAttribute('aria-pressed',String(on));x.lastElementChild.textContent=on?'✓':'○'}document.getElementById('confirmVote').disabled=voteSelection.length!==round.impostors.length}break;
 case 'voteConfirm':if(voteSelection.length!==round.impostors.length)return;round.votes.push({voter:round.voters[round.index],choices:voteSelection.slice()});voteSelection=[];round.index++;if(round.index===round.players.length)finish();else{stage='votePass';render()}break;
 case 'next':begin();break;
 case 'setup':note='';setup();focusTop();break;
 case 'scoreboard':root.innerHTML='<div class="game"><section class="panel"><h2>Marcador acumulado</h2>'+scoreHTML(realPlayers(cfg))+'<div class="actions">'+btn('Volver','setup','primary')+'</div></section></div>';focusTop();break;
 case 'export':download();break;
 case 'import':document.getElementById('importFile').click();break;
 case 'resetHistory':confirmAction('¿Reiniciar historial?','Las palabras ya jugadas podrán volver a salir. Los nombres y puntos de todos los grupos se conservan.',()=>{cfg.used=[];cfg.usedTerms=[];cfg.rounds=0;persist();setup();setNote('Historial reiniciado.','safe')});break;
 case 'resetQuestions':confirmAction('¿Reiniciar historial de preguntas?','Las preguntas ya jugadas podrán volver a salir en todos los grupos. No se modificarán las palabras, los nombres ni los puntos.',()=>{cfg.usedQuestions=[];cfg.questionRounds=0;persist();setup();setNote('Historial de preguntas reiniciado.','safe')});break;
 case 'resetScores':confirmAction('¿Reiniciar puntos?','Se pondrán a cero solo los puntos de este grupo. Los otros grupos, el historial y los nombres se conservan.',()=>{cfg.scores=Object.create(null);persist();setup();setNote('Puntuaciones reiniciadas.','safe')});break;
 }
});
document.getElementById('importFile').addEventListener('change',async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{if(!validNames(false))return;if(f.size>2e6)throw Error('Archivo demasiado grande.');const imported=unpack(JSON.parse(await f.text()));
 confirmAction('¿Importar copia?','Se añadirán los grupos de la copia sin eliminar los existentes y se unirán los historiales de palabras y preguntas.',()=>{try{cfg=openState(mergeState(imported));persist();setup();setNote('Grupos recuperados. No se ha eliminado ningún grupo y el historial está combinado.','safe')}catch(err){setNote('No se pudo importar: '+err.message)}})
 }catch(err){setNote('No se pudo importar: '+err.message)}});
dlg.addEventListener('close',()=>{document.querySelector('#groupName').hidden=true;document.querySelector('#groupError').hidden=true;document.querySelector('#dlgYes').textContent='Confirmar';document.querySelector('#dlgYes').className='danger'});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&stage==='secret'){stage='pass';render()}else if(document.hidden&&stage==='vote'){stage='votePass';voteSelection=[];render()}});
if(storageOK)persist();
setup();
