// Moteur de la OptiRace : jauge, prédictions, plan adaptatif, cadenas.
// Fonctions pures : le même code tourne dans le navigateur et sur le serveur.
/* eslint-disable */
export const D=864e5;
export const dt=s=>new Date(s+'T12:00:00'),iso=d=>{const x=new Date(d);return`${x.getFullYear()}-${String(x.getMonth()+1).padStart(2,'0')}-${String(x.getDate()).padStart(2,'0')}`},add=(d,n)=>dt(iso(+d+n*D));
export const monOf=d=>add(d,-((new Date(d).getDay()+6)%7));
export const fr=(n,dg=0)=>Number(n).toLocaleString('fr-FR',{maximumFractionDigits:dg});
export const fmtT=s=>{if(!isFinite(s))return'—';s=Math.round(s);const h=Math.floor(s/3600),m=Math.floor(s%3600/60),x=s%60;return h?`${h} h ${String(m).padStart(2,'0')}`:`${m} min ${String(x).padStart(2,'0')}`};
export const fmtD=m=>{m=Math.round(m);return m>=60?`${Math.floor(m/60)} h ${String(m%60).padStart(2,'0')}`:`${m} min`};
export const pace=s=>`${Math.floor(s/60)}:${String(Math.round(s%60)).padStart(2,'0')}/km`;
export const fdate=(s,o={day:'numeric',month:'long',year:'numeric'})=>dt(s).toLocaleDateString('fr-FR',o);
export const DAYS=['Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi','Dimanche'];
export const SPORT={velo:'Vélo route',course:'Course à pied',trail:'Trail'};
export const famOf=t=>t==='R'?'course':t==='B'||t==='V'?'velo':t==='M'?'renfo':'autre';
export const TAG='[OptiRace]';
export const hhmm=m=>`${String(Math.floor(m/60)).padStart(2,'0')}:${String(m%60).padStart(2,'0')}`;
export function localParts(d,tz){try{const f=new Intl.DateTimeFormat('en-CA',{timeZone:tz||undefined,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(d),o={};for(const p of f)o[p.type]=p.value;return{date:`${o.year}-${o.month}-${o.day}`,min:(+o.hour%24)*60+(+o.minute)}}catch(e){return{date:iso(d),min:d.getHours()*60+d.getMinutes()}}}
export const localToday=tz=>localParts(new Date(),tz).date;
export function vdot(dKm,tSec){const t=tSec/60,v=dKm*1000/t,vo2=-4.6+.182258*v+.000104*v*v,pc=.8+.1894393*Math.exp(-.012778*t)+.2989558*Math.exp(-.1932605*t);return vo2/pc;}
export const DEFAULT_SET={maxS:4,longDay:6,rest:0,run:1,str:1,h0:8,h1:21,gauto:1,cals:['primary']};
export const formLabel=t=>t<-25?['Très fatigué','ko']:t<-10?['En charge','mid']:t<5?['Équilibré','ok']:t<20?['Frais','ok']:['Très frais : la forme baisse','mid'];

/**
 * ctx = { acts, comps, ath, wkStore, busy, set, today (YYYY-MM-DD), tz }
 * acts : [{d,t,f,km,dp,mt,et,re}]  t = R course, B vélo, V home-trainer, M muscu, O autre
 */
export function createEngine(ctx){
  const hrv=ctx.hrv||null,acts=ctx.acts||[],comps=ctx.comps||[],ath=ctx.ath||{pr:{},prRecent:{}},wkStore=ctx.wkStore||{},busy=ctx.busy||{},tz=ctx.tz||'';
  const set={...DEFAULT_SET,...(ctx.set||{})};
  const today=dt(ctx.today||iso(new Date())),TODAY=iso(today);
  const toSave={};
  const EX={id:'ex',example:true,name:'Semi-marathon (exemple)',sport:'course',date:iso(add(today,84)),km:21.1,dp:80,th:1,tm:35,ts:0,jauge:70,prio:'A',out:'auto'};
const targetT=c=>(+c.th||0)*3600+(+c.tm||0)*60+(+c.ts||0);
const list=()=>comps.length?comps.slice().sort((a,b)=>a.date<b.date?-1:1):[EX];
// ---------- modèle ----------
function analyze(c,refOverride){
  const fam=c.sport==='velo'?'velo':'course',race=dt(c.date),past=race<today;
  const end=refOverride||(past?race:today),e=+end,Dk=+c.km,Dp=+c.dp||0;
  const A=days=>acts.filter(a=>a.f===fam&&+dt(a.d)<e&&+dt(a.d)>=e-days*D);
  const w6=A(42),w4=A(28),w8=A(56);
  const L=Math.max(0,...w6.map(a=>a.km)),W=w4.reduce((s,a)=>s+a.km,0)/4,M=Math.max(0,...w6.map(a=>a.dp)),Wd=w4.reduce((s,a)=>s+a.dp,0)/4;
  let ratio=.8,req=Dk*1.5;
  if(fam==='course'){ratio=c.sport==='trail'&&Dk>25?.6:Dk<=12?1:Dk<=25?.85:Dk<=45?.75:.6;req=Math.max(20,Dk*(Dk<=12?2.5:Dk<=25?1.8:1.4));}
  const wk=[];for(let w=5;w>=0;w--)wk.push(acts.filter(a=>a.f===fam&&+dt(a.d)<e-w*7*D&&+dt(a.d)>=e-(w+1)*7*D).length);
  const reg=wk.filter(n=>n>=2).length,target=targetT(c);
  const P=[];
  if(fam==='course'){const De=Dk+Dp/100;for(const a of w8)if(a.km>=3)P.push({t:a.mt*(De/(a.km+a.dp/100))**1.06,a});}
  else for(const a of w8)if(a.t==='B'&&a.km>=30){const v=(a.km+a.dp/80)/(a.mt/3600);P.push({t:(Dk+Dp/80)/v*3600*(Dk/a.km)**.07,a});}
  P.sort((a,b)=>a.t-b.t);
  let pred=P.length?(P.length>1?(P[0].t+P[1].t)/2:P[0].t):Infinity;if(isFinite(pred)&&fam==='course')pred*=.97;
  let pot=Infinity,potSrc='';
  if(fam==='course'){const De=Dk+Dp/100;for(const[k,v]of Object.entries(ath.prRecent||{})){const d=+k,t=v[0]*(De/d)**1.06,w=Math.abs(Math.log(De/d));if(!potSrc||w<potSrc.w){pot=t;potSrc={w,d,t0:v[0],date:v[1]}}}}
  const wl=past?0:Math.max(0,(race-end)/(7*D));
  let predP=pred;
  if(isFinite(pred)){predP=isFinite(pot)&&pot<pred?pred-(pred-pot)*Math.min(1,wl/12)*.6:pred*(1-Math.min(.06,.005*wl));}
  const pace_=p=>!target||!isFinite(p)?0:p<=target?1:Math.max(0,1-(p/target-1)/.2),cl=x=>Math.max(0,Math.min(1,x));
  const parts=[{k:'end',lb:'Endurance',w:25,s:cl(L/(ratio*Dk))},{k:'vol',lb:'Volume',w:20,s:cl(W/req)}];
  if(Dp>=150)parts.push({k:'dp',lb:'Dénivelé',w:c.sport==='trail'?25:15,s:cl(.5*M/(.7*Dp)+.5*Wd/Dp)});
  parts.push({k:'reg',lb:'Régularité',w:15,s:reg/6});
  if(target)parts.push({k:'pace',lb:'Allure',w:25,s:pace_(pred),sp:pace_(predP)});
  const kk=Math.min(1,wl/10)*.7;for(const p of parts)if(p.sp===undefined)p.sp=p.s+(1-p.s)*kk;
  const tw=parts.reduce((s,p)=>s+p.w,0),now=Math.round(parts.reduce((s,p)=>s+p.w*p.s,0)/tw*100),proj=Math.round(parts.reduce((s,p)=>s+p.w*p.sp,0)/tw*100);
  return{fam,past,race,end,wl,parts,now,proj,model:past?now:proj,pred,predP,P,pot,potSrc,target,L,W,M,Wd,ratio,req,reg,wk,Dk,Dp,w6};
}
function outcome(c){
  if(c.out==='ok'||c.out==='ko')return{o:c.out==='ok'?1:0,src:'saisi'};
  const fam=c.sport==='velo'?'velo':'course',m=acts.filter(a=>a.f===fam&&a.d===c.date&&Math.abs(a.km-c.km)/c.km<.25).sort((a,b)=>b.km-a.km)[0];
  if(!m)return null;const t=targetT(c);return{o:!t||m.et<=t?1:0,src:'Strava',t:m.et};
}
// charge : effort relatif Strava, fitness 42 j, fatigue 7 j
function loadSeries(endD,days){
  const L={};for(const a of acts)L[a.d]=(L[a.d]||0)+(a.re||0);
  const start=add(endD,-(days+120));let ctl=0,atl=0;const out=[];
  for(let d=start;+d<=+endD;d=add(d,1)){const l=L[iso(d)]||0;ctl+=(l-ctl)/42;atl+=(l-atl)/7;if(+d>+endD-days*D)out.push({d:iso(d),ctl,atl,tsb:ctl-atl});}
  return out;
}
const formAt=d=>{const s=loadSeries(d,1);return s[s.length-1]||{ctl:0,atl:0,tsb:0}};
const formLabel=t=>t<-25?['Très fatigué','ko']:t<-10?['En charge','mid']:t<5?['Équilibré','ok']:t<20?['Frais','ok']:['Très frais : la forme baisse','mid'];
// ---------- plan adaptatif ----------
function recentRef(){const pr=ath.prRecent||{};return pr['10']?{v:10000/pr['10'][0],k:'10',t:pr['10'][0]}:pr['5']?{v:5000/pr['5'][0]*.96,k:'5',t:pr['5'][0]}:pr['21.0975']?{v:21097.5/pr['21.0975'][0]*1.04,k:'21.0975',t:pr['21.0975'][0]}:null}
function zonesSrc(){if(ath.fit)return'cardio';const r=recentRef();if(ath.zones&&(!r||Math.abs(r.v-ath.zones[2]/.97)/(ath.zones[2]/.97)<=.05))return'strava';return r?'recent':null}
function zonesV(){const s=zonesSrc();if(s==='cardio'){const v=ath.fit.vma/3.6;return[.65,.75,.83,.88,1].map(k=>v*k)}if(s==='strava')return ath.zones;if(s==='recent'){const b=recentRef().v;return[.75,.87,.97,1.035,1.1].map(k=>b*k)}return null}
const Z=()=>{const z=zonesV(),p=v=>1000/v;if(!z)return{ef:null,txtEF:'allure facile (tu peux parler)',txtS:'allure seuil (difficile, tenable 40 min)',txtV:'allure VMA (très dur)'};const r={ef:[p(z[1])*1.03,p(z[0])],seuil:[p(z[3]),p(z[2])],vma:p(z[4])};r.txtEF=`${pace(r.ef[0])} à ${pace(r.ef[1])}`;r.txtS=`${pace(r.seuil[0])}–${pace(r.seuil[1])}`;r.txtV=`${pace(r.vma)} ou plus vite`;return r};
const P=()=>{const f=ath.ftp,w=(a,b,t)=>f?`${Math.round(f*a)}–${Math.round(f*b)} W`:t;return{z2:w(.56,.75,'zone 2 (facile)'),ss:w(.88,.93,'sweet spot (dur mais tenable)'),th:w(.95,1.05,'seuil'),pma:w(1.2,1.3,'PMA (très dur)'),ss0:f?Math.round(f*.88)+' W':'sweet spot',th0:f?Math.round(f*.95)+' W':'seuil'}};
const PR_RANK={A:0,B:1,C:2};
function needWeeks(c){const k=+c.km;let w=c.sport==='velo'?(k<=100?3:5):(k<=12?3:k<=25?4:k<=45?6:8);if(c.sport==='trail')w++;return w;}
function recDays(c){const k=+c.km;return c.sport==='velo'?Math.max(1,Math.ceil(k/60)):Math.max(1,Math.ceil(k/8));}
function targetComp(mon){
  const up=comps.filter(c=>+dt(c.date)>=+mon).sort((a,b)=>a.date<b.date?-1:1);if(!up.length)return null;
  let t=up[0],why='';
  for(const L of up.slice(1)){
    const gapW=(+dt(L.date)-+dt(t.date))/(7*D),rk=x=>PR_RANK[x.prio||'B'];
    if(rk(t)===0&&rk(L)>0)continue;
    const bigger=+L.km>+t.km*1.3||rk(L)<rk(t);if(!bigger)continue;
    const r=analyze(L,+mon<+today?mon:today),far=r.proj<60||(r.target&&isFinite(r.predP)&&r.predP>r.target*1.05),nw=needWeeks(L);
    if(gapW<=nw){why=`${t.name} (${fdate(t.date,{day:'numeric',month:'short'})}) arrive ${fr(gapW)} semaine${gapW>=2?'s':''} avant : il sert de préparation.`;t=L;}
    else if(far&&gapW<=2*nw){why=`Ta prédiction pour ${L.name} est encore loin de ton objectif : le plan la vise déjà, ${t.name} devient une course de préparation.`;t=L;}
  }
  return{c:t,why};
}
function weekPlan(monS){
  const mon=dt(monS),thisMon=monOf(today),k=Math.round((+mon-+thisMon)/(7*D)),tg=targetComp(mon),c=tg?tg.c:(comps.length?null:EX),why=tg?tg.why:'';
  const ref=+mon<+today?mon:today,form=formAt(ref);
  const prevAdh=k>=0?adherence(iso(add(thisMon,-7))):1;
  const S=[];let phase='Entretien',V=0,n=3,fam='course',a=null,daysTo=99,note=[];
  if(c){
    a=analyze(c,ref);fam=a.fam;daysTo=Math.round((+dt(c.date)-+mon)/D);const wl=daysTo/7;
    phase=daysTo<7?'Semaine de course':daysTo<=10?'Affûtage':wl<=4?'Spécifique':wl<=12?'Construction':'Base';
    const ramp=prevAdh<.6?1:1.08,base=Math.max(a.W,a.req*.5);
    V=Math.min(a.req,base*ramp**Math.max(1,k+1));if(phase==='Affûtage')V=.6*Math.min(a.req,base);
    if(prevAdh<.6&&k>=0)note.push('Semaine dernière incomplète : la charge reste stable au lieu de monter.');
    const Dk=+c.km;n=fam==='course'?(Dk<=12?3:Dk<=25?4:5):(Dk<=100?3:4);if(c.sport==='trail')n=4;
    if(a.proj<60&&phase!=='Affûtage')n++;
    if(form.tsb<-25){n--;note.push('Fatigue élevée : une séance en moins et pas de deuxième séance dure.');}
    if(phase==='Affûtage')n--;
    n=Math.max(2,Math.min(set.maxS-(set.str?1:0)-(fam==='velo'&&set.run?1:0)>=2?set.maxS-(set.str?1:0)-(fam==='velo'&&set.run?1:0):2,n));
  }
  const z=Z(),pw=P(),efp=z.txtEF,tp=c&&a&&a.target?a.target/a.Dk:0;
  const mkS=(sport,type,title,detail,km,min,hard)=>({sport,type,title,detail,km:Math.round(km*10)/10,min:Math.round(min),hard});
  const run=(type,km)=>{
    if(type==='long')return mkS('course','long',`Sortie longue ${fr(km)} km`,`${fr(km)} km en endurance (${efp})${a&&a.Dp>=150?', sur parcours vallonné':''}${phase==='Spécifique'&&tp?`, dont les 15 dernières minutes à ${pace(tp)}`:''}. Bois toutes les 20 min au-delà d'1 h 15.`,km,km*(z.ef?z.ef[1]:360)/60,1);
    if(type==='ef')return mkS('course','ef',`Footing ${fr(km)} km`,`${fr(km)} km en endurance fondamentale (${efp}). Tu dois pouvoir parler. Termine par 4 lignes droites de 80 m.`,km,km*(z.ef?z.ef[1]:360)/60,0);
    if(type==='seuil')return mkS('course','q','Seuil 3 × 10 min',`Échauffement 20 min · 3 × 10 min à ${z.txtS} (récup 2 min trot) · 10 min retour au calme.`,10,65,2);
    if(type==='vma')return mkS('course','q','VMA 10 × 400 m',`Échauffement 20 min + gammes · 10 × 400 m à ${z.txtV} (récup 1 min 15 trot) · 10 min calme.`,9,60,2);
    if(type==='cote')return mkS('course','q','Côtes 8 × 45 s',`Échauffement 20 min · 8 × 45 s en côte, fort, descente en récup · 10 min calme. Construit la force sans casser.`,8,55,2);
    if(type==='spe')return mkS('course','q','Allure course 3 × 2 km',`Échauffement 20 min · 3 × 2 km à ${tp?pace(tp):'allure objectif'} (récup 2 min) · 10 min calme.`,11,65,2);
    if(type==='rappel')return mkS('course','q','Rappel allure 3 × 1 km',`Échauffement 15 min · 3 × 1 km à ${tp?pace(tp):'allure objectif'} (récup 2 min) · 10 min calme. Court : on garde le jus.`,7,45,1);
    if(type==='act')return mkS('course','act','Activation 20 min',`20 min très facile + 3 accélérations de 15 s. Prépare tes affaires.`,4,25,0);
  };
  const bike=(type,km)=>{
    if(type==='long')return mkS('velo','long',`Sortie longue ${fr(km)} km`,`${fr(km)} km en zone 2 (${pw.z2})${a&&a.Dp>=150?`, avec du dénivelé (vise ${fr(Math.min(a.Dp,km*10))} m D+)`:''}. 60 à 80 g de glucides par heure.`,km,km/(ath.ftp?26:24)*60,1);
    if(type==='ef')return mkS('velo','ef','Home-trainer Z2 1 h',`1 h à ${pw.z2}, cadence 85–95.`,30,60,0);
    if(type==='seuil')return mkS('velo','q','Sweet spot 3 × 12 min',`Échauffement 15 min · 3 × 12 min à ${pw.ss} (récup 4 min) · 10 min calme.`,35,70,2);
    if(type==='vma')return mkS('velo','q','PMA 2 × 8 × 30/30',`Échauffement 15 min · 2 séries de 8 × 30 s à ${pw.pma} / 30 s facile (5 min entre séries) · 10 min calme.`,28,55,2);
    if(type==='cote')return mkS('velo','q','Seuil 2 × 15 min',`Échauffement 15 min · 2 × 15 min à ${pw.th} (récup 5 min) · 10 min calme.`,32,65,2);
    if(type==='spe')return mkS('velo','q','Rythme course 3 × 10 min',`Sortie de 1 h 30 avec 3 × 10 min au rythme visé le jour J (${pw.ss}).`,45,90,2);
    if(type==='rappel')return mkS('velo','q','Rappel 3 × 5 min',`1 h facile avec 3 × 5 min à ${pw.th0}.`,30,60,1);
    if(type==='act')return mkS('velo','act','Déblocage 45 min',`45 min facile + 3 × 1 min au rythme course. Vérifie le vélo et la pression des pneus.`,20,45,0);
  };
  const mkSport=fam==='velo'?bike:run;
  if(!c){S.push(run('ef',6),bike('ef',30),run('ef',8));if(set.str)S.push(mkS('renfo','renfo','Renfo / gainage 30 min',renfoTxt(),0,30,0));}
  else if(phase==='Semaine de course'){
    const rd=daysTo;
    if(rd>=4)S.push({...mkSport('rappel'),fix:rd-4});if(rd>=2)S.push({...mkSport('ef',fam==='velo'?30:5),title:fam==='velo'?'Home-trainer 45 min facile':'Footing 5 km facile',fix:rd-2});
    if(rd>=1)S.push({...mkSport('act'),fix:rd-1});
    S.push({sport:fam,type:'race',title:c.name,detail:`${fr(c.km,1)} km · ${fr(c.dp||0)} m D+${a.target?` · objectif ${fmtT(a.target)}`:''}. Voir le plan jour J dans Analyse.`,km:+c.km,min:(a.target||a.pred||0)/60,hard:3,fix:rd});
  }else{
    const longT=a.ratio*a.Dk;let lng=Math.min(longT,Math.max(V*(fam==='velo'?.45:.3),a.L*1.1||V*.3));if(phase==='Affûtage')lng=Math.min(lng,.6*longT);
    lng=Math.max(fam==='velo'?40:6,Math.round(lng/(fam==='velo'?5:1))*(fam==='velo'?5:1));
    const qA={Base:['cote','ef'],Construction:k%2?['vma','seuil']:['seuil','vma'],Spécifique:['spe','vma'],Affûtage:['rappel','ef']}[phase];
    const order=['long',qA[0],'ef',form.tsb<-25?'ef':qA[1],'ef','ef'].slice(0,n);
    const nEf=order.filter(t=>t==='ef').length,rest=Math.max(0,V-lng-(order.length-1-nEf)*(fam==='velo'?32:9));
    const efKm=fam==='velo'?30:Math.max(5,Math.min(14,lng*.75,Math.round(rest/Math.max(1,nEf))));
    for(const t of order)S.push(t==='long'?mkSport('long',lng):mkSport(t,efKm));
    if(fam==='velo'&&set.run)S.push(run('ef',phase==='Affûtage'?5:7));
    if(set.str&&phase!=='Affûtage')S.push(mkS('renfo','renfo','Renfo / gainage 30 min',renfoTxt(),0,30,0));
  }
  place(S,mon,c);
  // courses intermédiaires de la semaine + récupération après chaque course
  const monE=iso(add(mon,6)),others=comps.filter(o=>(!c||o.id!==c.id)&&o.date>=monS&&o.date<=monE);
  for(const o of others){const rd=(+dt(o.date)-+mon)/D,ra=analyze(o,ref);
    for(const s of S){if(s.day===rd&&s.type!=='race')s.skip=true;else if(s.day===rd-1||s.day===rd-2){if(s.hard>=2||s.type==='long'){s.lite=1;}}}
    if((o.prio||'B')==='C'){const q=S.find(s=>s.type==='q'&&!s.skip);if(q)q.skip=true;}
    S.push({sport:o.sport==='velo'?'velo':'course',type:'race',title:o.name,detail:`Course ${o.prio||'B'} de préparation · ${fr(o.km,1)} km · ${fr(o.dp||0)} m D+${ra.target?` · objectif ${fmtT(ra.target)}`:''}.`,km:+o.km,min:(ra.target||ra.pred||3600)/60,hard:3,day:rd,date:o.date,cid:o.id});
    note.push(`${o.name} le ${DAYS[rd].toLowerCase()} : séances dures des 2 jours d'avant allégées${(o.prio||'B')==='C'?', une séance de qualité en moins':''}.`);}
  for(const o of comps.filter(o=>o.date<monS&&+dt(o.date)>=+mon-14*D||others.includes(o)||(c&&o.id===c.id&&o.date<=monE))){const rd=(+dt(o.date)-+mon)/D,n2=recDays(o);let hit=0;
    for(const s of S){if(s.type==='race'||s.skip)continue;if(s.day>rd&&s.day<=rd+n2){if(s.day<=rd+2&&s.type==='renfo'){s.skip=true;hit++;}else if(s.type!=='renfo'){s.rec=1;hit++;}}}
    if(hit)note.push(`Récupération après ${o.name} : ${n2} jour${n2>1?'s':''} sans séance dure.`);}
  for(const s of S){if(s.rec||s.lite){const f=s.sport==='velo';Object.assign(s,f?{type:'ef',title:s.rec?'Récupération vélo 45 min':'Vélo facile 45 min',detail:'45 min très facile, petit braquet. Rien de dur.',km:18,min:45,hard:0}:{type:'ef',title:s.rec?'Récupération 30 min':'Footing facile 30 min',detail:s.rec?'30 min très facile, ou repos complet si les jambes sont lourdes.':'30 min facile + 3 accélérations de 15 s pour rester vif.',km:5,min:30,hard:0});}}
  const cnt={};S.forEach(s=>{s.id=s.cid?monS+'-race-'+s.cid:monS+'-b'+s.type+(cnt[s.type]=(cnt[s.type]||0)+1);});
  return{mon:monS,c,a,phase,V,n,form,note,why,sessions:S.filter(s=>!s.skip),fam,mk:{mkS,run,bike,mkSport}};
}
function renfoTxt(){return'3 tours : gainage face 45 s, latéral 2 × 30 s, pont fessier 15, squats 15, fentes 2 × 10, mollets 20, chaise 45 s. Récup 1 min entre tours.'}
function place(S,mon,c){
  const used={},rest=+set.rest,lD=+set.longDay,ok=d=>d!==rest&&!(used[d]);
  const put=(s,prefs)=>{for(const d of prefs)if(ok(d)){used[d]=s.hard>=2?'h':'e';s.day=d;return}for(let d=0;d<7;d++)if(d!==rest&&!used[d]){used[d]=1;s.day=d;return}s.day=prefs[0];};
  for(const s of S)if(s.fix!==undefined){s.day=s.fix;used[s.fix]=1;}
  for(const s of S)if(s.day===undefined&&s.type==='long')put(s,[lD,lD===6?5:6]);
  const q=[1,3,4,2].filter(d=>d!==lD-1&&d!==lD+1),e=[2,4,5,0,3,1,6];
  for(const s of S)if(s.day===undefined&&s.hard>=2)put(s,q);
  for(const s of S)if(s.day===undefined&&s.type!=='renfo')put(s,e);
  for(const s of S)if(s.day===undefined){const d=[2,0,4,1,3,5].find(d=>d!==rest&&used[d]!=='h')??2;s.day=d;}
  for(const s of S)s.date=iso(add(mon,s.day));
}
// ---------- semaine réelle : séances bloquées, faites, régénérées ----------
const hardAct=a=>a.re>0&&a.mt>0&&a.re/(a.mt/3600)>=50;
const FAMS={course:['R'],velo:['B','V'],renfo:['M']};
const fitA=(s,a)=>(FAMS[s.sport]||[]).includes(a.t);
function exactMatch(s,a){if(!fitA(s,a))return false;const vol=s.km>0&&a.km>0?Math.abs(a.km-s.km)/s.km<=.25:s.min>0?Math.abs(a.mt/60-s.min)/s.min<=.3:true;
  const inten=s.hard===1||s.type==='race'||(s.hard>=2)===hardAct(a);return vol&&inten;}
function strip(s){const o={};for(const k of['id','sport','type','title','detail','km','min','hard','date','locked','src','skip','cid'])if(s[k]!==undefined)o[k]=s[k];return o;}
let _bw={};
function buildWeek(monS){
  if(_bw[monS])return _bw[monS];
  const base=weekPlan0(monS),mon=dt(monS),monE=iso(add(mon,6)),stored=wkStore[monS]||null,st0=planStart();
  const wA=acts.filter(a=>a.d>=monS&&a.d<=monE),fam=base.fam,note=[...base.note];
  let sessions;
  const frozen=(stored?stored.filter(s=>s.date<TODAY):base.sessions.filter(s=>s.date<TODAY).map(s=>({...s})));
  if(monE<TODAY){sessions=frozen;}
  else{
    const locked=stored?stored.filter(s=>s.date>=TODAY&&s.locked):[],tomb=locked.filter(s=>s.skip);
    const dOf=ds=>Math.round((+dt(ds)-+mon)/D),banS=new Set(),hardA=new Set(wA.filter(hardAct).map(a=>dOf(a.d)));
    for(const s of base.sessions){if(s.rec||s.lite)banS.add(s.day);if(s.type==='race'){banS.add(s.day-1);banS.add(s.day-2);}}
    const soft=(stored?stored.filter(s=>s.date>=TODAY&&!s.locked&&s.src==='user'&&!s.skip):[]).map(s=>{const d=dOf(s.date);if(s.hard>=2&&(banS.has(d)||hardA.has(d-1)||hardA.has(d+1)||hardA.has(d))){note.push(`« ${s.title} » allégée : trop proche d'une séance dure ou d'une course (cadenas ouvert).`);return{...s,hard:0,type:'ef',title:s.title+' (allégée)',detail:'Allégée par l\u2019app : garde un rythme facile. '+s.detail}}return{...s}});
    const lockA=[...locked.filter(s=>!s.skip),...soft];
    const raceItems=base.sessions.filter(s=>(s.type==='race'||s.fix!==undefined)&&s.date>=TODAY&&!locked.some(l=>l.id===s.id));
    const baseAll=base.sessions.filter(s=>s.type!=='race'&&s.fix===undefined);
    const famItems=baseAll.filter(s=>s.sport===fam),cross=baseAll.filter(s=>s.sport!==fam&&s.sport!=='renfo'),renfo=baseAll.filter(s=>s.sport==='renfo');
    const fA=wA.filter(a=>a.f===fam),kmDone=fA.reduce((t,a)=>t+a.km,0),hardDone=fA.filter(hardAct).length;
    const bLong=famItems.find(s=>s.type==='long'),longDone=bLong&&fA.some(a=>a.km>=.75*bLong.km);
    const lf=lockA.filter(s=>s.sport===fam),kmL=lf.reduce((t,s)=>t+(+s.km||0),0),hardL=lf.filter(s=>s.hard>=2).length,longL=lf.some(s=>s.type==='long');
    const tf=tomb.filter(s=>s.sport===fam);
    const need=[];
    if(bLong&&!longDone&&!longL&&!tf.some(s=>s.type==='long'))need.push({...bLong,id:monS+'-long'});
    const qB=famItems.filter(s=>s.hard>=2),qRem=Math.max(0,qB.length-hardDone-hardL-tf.filter(s=>s.hard>=2).length);
    qB.slice(qB.length-qRem).forEach((s,i)=>need.push({...s,id:monS+'-q'+(qB.length-qRem+i)}));
    if(hardDone>0&&qRem<qB.length)note.push(`Déjà ${hardDone} séance${hardDone>1?'s':''} dure${hardDone>1?'s':''} faite${hardDone>1?'s':''} : ${qB.length-qRem} séance${qB.length-qRem>1?'s':''} de qualité en moins pour la suite.`);
    const slots=famItems.length-fA.length-lf.length-tf.length,nEf=Math.max(0,slots-need.length);
    const remKm=Math.max(0,base.V-kmDone-kmL-need.reduce((t,s)=>t+(+s.km||0),0));
    for(let i=0;i<nEf;i++){const km=fam==='velo'?30:Math.max(4,Math.min(14,(bLong?bLong.km:14)*.75,Math.round(remKm/Math.max(1,nEf))));need.push({...base.mk.mkSport('ef',km),id:monS+'-ef'+i});}
    if(kmDone>0&&fA.length&&nEf)note.push(`${fr(kmDone)} km déjà faits cette semaine : les footings restants font ${fr(need.filter(s=>s.type==='ef')[0]?.km||0)} km.`);
    const crossDone=wA.filter(a=>cross[0]&&a.f===cross[0].sport).length;
    cross.slice(0,Math.max(0,cross.length-crossDone-lockA.filter(s=>s.sport==='course'&&fam!=='course').length-tomb.filter(s=>s.sport==='course'&&fam!=='course').length)).forEach((s,i)=>need.push({...s,id:monS+'-cross'+i}));
    const rDone=wA.filter(a=>a.t==='M').length;
    renfo.slice(0,Math.max(0,renfo.length-rDone-lockA.filter(s=>s.sport==='renfo').length-tomb.filter(s=>s.sport==='renfo').length)).forEach((s,i)=>need.push({...s,id:monS+'-renfo'+i}));
    // jours disponibles
    const dayOf=ds=>Math.round((+dt(ds)-+mon)/D),taken={},hardDays=new Set(),ban=new Set();
    for(const s of base.sessions)if(s.rec||s.lite)ban.add(s.day);
    for(const s of base.sessions)if(s.type==='race'){taken[s.day]=1;ban.add(s.day-1);ban.add(s.day-2);}
    for(const s of raceItems)taken[dayOf(s.date)]=1;
    for(const s of lockA){const d=dayOf(s.date);if(s.sport!=='renfo')taken[d]=1;if(s.hard>=2)hardDays.add(d);}
    for(const a of wA){const d=dayOf(a.d);if(a.t!=='M'&&a.t!=='O')taken[d]=1;if(hardAct(a))hardDays.add(d);}
    const firstDay=Math.max(0,dayOf(TODAY)),free=d=>d>=firstDay&&d<=6&&d!==+set.rest&&!taken[d];
    const nearHard=d=>hardDays.has(d-1)||hardDays.has(d+1)||hardDays.has(d);
    const put=(s,prefs)=>{for(const d of prefs)if(free(d)){s.day=d;taken[d]=1;if(s.hard>=2)hardDays.add(d);s.date=iso(add(mon,d));return true}return false};
    const lD=+set.longDay,placed=[];
    for(const s of need.filter(s=>s.type==='long'))if(put(s,[lD,lD===6?5:6,5,4,3,2,1,0]))placed.push(s);else note.push('Plus de place cette semaine pour la sortie longue.');
    for(const s of need.filter(s=>s.hard>=2)){const pr=[1,3,4,2,5,0,6].filter(d=>!ban.has(d)&&!nearHard(d)&&d!==lD-1);
      if(put(s,pr))placed.push(s);else{const e={...base.mk.mkSport('ef',fam==='velo'?30:6),id:s.id};if(put(e,[2,4,5,0,3,1,6])){placed.push(e);note.push(`Pas de jour assez espacé pour « ${s.title} » : remplacée par une séance facile.`);}}}
    for(const s of need.filter(s=>s.type!=='long'&&s.hard<2&&s.sport!=='renfo'))if(put(s,[2,4,5,0,3,1,6]))placed.push(s);
    for(const s of need.filter(s=>s.sport==='renfo')){const d=[2,0,4,1,3,5,6].find(d=>d>=firstDay&&d!==+set.rest&&!ban.has(d)&&!placed.some(p=>p.day===d&&p.sport==='renfo')&&!lockA.some(l=>dayOf(l.date)===d&&l.sport==='renfo'));if(d!==undefined){s.day=d;s.date=iso(add(mon,d));placed.push(s);}}
    if(hrv&&hrv.low){const hs=placed.find(s=>s.date===TODAY&&s.hard>=2);if(hs){Object.assign(hs,{...base.mk.mkSport('ef',fam==='velo'?30:6),id:hs.id,day:hs.day,date:hs.date});note.push(`VFC basse ce matin (${Math.round(hrv.hrv)} ms contre ${Math.round(hrv.base)} en moyenne) : la séance dure du jour devient facile.`);}}
    sessions=[...frozen,...raceItems,...lockA,...placed];
    sessions.tomb=tomb;
  }
  sessions=sessions.filter(s=>!s.skip).sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:(b.min||0)-(a.min||0));
  // statut : coche verte seulement si c'est exactement la séance prévue
  const used=new Set();
  for(const s of sessions){if(s.date>TODAY)continue;const same=wA.filter(a=>!used.has(a)&&a.d===s.date&&fitA(s,a));
    const ex=same.find(a=>exactMatch(s,a));if(ex){used.add(ex);s.done=ex;s.st='done';continue}
    if(same[0]){used.add(same[0]);s.done=same[0];s.st='diff';continue}
    s.done=null;s.st=s.date<st0?'before':s.date<TODAY?'miss':'today';}
  for(const s of sessions)if(s.date>TODAY){s.st='plan';s.done=null;}
  const p={...base,note,sessions,extra:wA.filter(a=>!used.has(a)),stored:!!stored};
  if(monS===iso(monOf(today))&&monE>=TODAY)toSave[monS]=[...sessions,...(sessions.tomb||[])].map(strip);
  _bw[monS]=p;return p;
}
function planStart(){const c=comps.map(c=>c.created).filter(Boolean).sort()[0];return c||TODAY}
function adherence(monS){const p=buildWeek(monS);const due=p.sessions.filter(s=>s.date<TODAY&&s.st!=='before');return due.length?due.filter(s=>s.st==='done'||s.st==='diff').length/due.length:1;}
let _wp={};function weekPlan0(monS){if(!_wp[monS])_wp[monS]=weekPlan(monS);return _wp[monS];}
const plan=monS=>buildWeek(monS);
function busyOn(ds){const b=busy[iso(monOf(dt(ds)))];if(!b)return[];const out=[];
  for(const ev of b){if(!ev.start||!ev.start.dateTime||ev.own)continue;const s=new Date(ev.start.dateTime),e=new Date(ev.end.dateTime||ev.start.dateTime);if(isNaN(s))continue;
    const S=localParts(s,tz),E=localParts(e,tz);if(ds<S.date||ds>E.date)continue;out.push({a:S.date<ds?0:S.min,b:E.date>ds?1440:Math.max(E.min,S.min+15),t:ev.summary||'Occupé'});}
  return out.sort((x,y)=>x.a-y.a);}
function assignTimes(p){if(!busy[p.mon])return false;const byDay={};
  for(const s of p.sessions){if(s.type==='race')continue;(byDay[s.date]=byDay[s.date]||[]).push(s);}
  for(const[ds,ss]of Object.entries(byDay)){const taken=busyOn(ds).map(x=>[x.a,x.b]),wd=(dt(ds).getDay()+6)%7,h0=set.h0*60,h1=set.h1*60;
    ss.sort((a,b)=>b.min-a.min);
    for(const s of ss){const dur=Math.max(20,Math.round(s.min/5)*5),cand=[];
      if(wd>=5)for(let t=h0+30;t<=h1;t+=15)cand.push(t);else{for(let t=18*60;t<=h1;t+=15)cand.push(t);for(let t=12*60;t<14*60;t+=15)cand.push(t);for(let t=h0;t<h1;t+=15)cand.push(t);}
      const free=t=>t>=h0&&t+dur<=h1&&!taken.some(([a,b])=>t-15<b&&t+dur+15>a);
      const t=cand.find(free);if(t!==undefined){s.t0=t;s.t1=t+dur;taken.push([t,t+dur]);}else s.noSlot=true;}}
  return true;}
function evOf(s){const icon=s.type==='race'?'🏁':s.sport==='velo'?'🚴':s.sport==='renfo'?'💪':'🏃',summary=`${icon} ${s.title}`,description=`${s.detail}\n\n${TAG} id:${s.id}`;
  const e=s.type==='race'?{summary,description,allDay:true,startTime:s.date+'T00:00:00',endTime:iso(add(dt(s.date),1))+'T00:00:00'}:{summary,description,startTime:`${s.date}T${hhmm(s.t0)}:00`,endTime:`${s.date}T${hhmm(s.t1)}:00`};
  if(tz)e.timeZone=tz;e.h=[summary,e.startTime,e.endTime,s.detail].join('|');return e;}
  const planTarget=()=>{const t=targetComp(monOf(today));if(t)return t;const L=list();return{c:L.find(c=>+dt(c.date)>=+today)||L[L.length-1],why:''}};
  return{hrv,today,TODAY,set,EX,list,targetT,analyze,outcome,loadSeries,formAt,formLabel,recentRef,zonesSrc,zonesV,Z,P,needWeeks,recDays,targetComp,planTarget,weekPlan0,buildWeek,plan,planStart,adherence,hardAct,exactMatch,assignTimes,busyOn,evOf,toSave};
}
export const strip=s=>{const o={};for(const k of['id','sport','type','title','detail','km','min','hard','date','locked','src','skip','cid'])if(s[k]!==undefined)o[k]=s[k];return o;};
