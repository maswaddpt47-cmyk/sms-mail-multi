/* Vérification ciblée du modèle statistique, données exclusivement fictives.
   Exécuter : node scripts/check-stats-rdv.js */
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync(process.env.INDEX_HTML||require('node:path').join(__dirname,'../index.html'),'utf8');
function section(from,to){const start=html.indexOf(from);assert(start>=0,from);return html.slice(start,html.indexOf(to,start));}
const ctx=vm.createContext({Date});
vm.runInContext(section('function toLocalDateStr(d){','\n')+'\n'+section('var DUREE_CRENEAU=60;','function hasConflict(')+section('function preparationDayUTC(','function preparationParisDay(')+section('function decalageParis(','function tsParis(')+section('function instantParis(','\n')+'\n'+section('function lireTs(','/* Texte affiché ou exporté')+section('function statsRdvModel(','/* ============================== RENDER: STATS'),ctx);
function row(id,date,status,time,commune='A',type='confirmation'){return{id,date,statut:status,heure:time,commune,msgType:type,nom:'FICTIF '+id,prenom:'Exemple',demarche:status==='realise'?'Démarche fictive':'Autre',ts:'01/01/2000'};}
const date='2026-10-20',today=new Date(2026,9,22,12);
const keys=['realise','confirme','en_attente','annule','excuse','lapin','pas_de_retour'];
const history=keys.map((k,i)=>row(String(i),date,k,String(9+i).padStart(2,'0')+':30'));
history.push(row('bloc',date,null,'16:30','A','indispo'),row('ancien','2026-05-01','realise','09:30'),row('futur','2026-12-01','confirme','09:30'),row('autre',date,'realise','09:30','B'),row('sans date','','realise','09:30'));
const perm={exceptDate:date,commune:'A',debut:'09:30',fin:'16:30',archived:true};
const days=[perm,{...perm,id:'doublon'}];const before=JSON.stringify({history,days});
const calculate=(period='1m',cms='A')=>ctx.statsRdvModel(history,days,period,cms,today);
const m=calculate();
// Même population : chaque statut est présent une fois, année/mois issus du RDV.
assert.equal(m.entries.length,7);assert.equal(m.past.length,7);assert.equal(m.realised.length,1);assert.equal(m.lapins.length,1);
assert.equal(Object.values(m.byMonth['2026-10']).reduce((a,b)=>a+b,0),7);
keys.forEach(k=>assert.equal(m.byMonth['2026-10'][k],1));assert.equal(m.byDemarche['Démarche fictive'],1);
// La planification future exclut cette permanence passée/archivée.
assert.equal(m.days.length,0);assert.equal(m.free,0);
assert.equal(calculate('all').entries.length,9);assert.equal(calculate('1m','B').entries.length,1);
assert.equal(JSON.stringify(calculate()),JSON.stringify(m));assert.equal(JSON.stringify({history,days}),before);
const empty=ctx.statsRdvModel([],[],'1m','',today);assert.equal(empty.entries.length,0);assert.equal(empty.free,0);
assert.equal(ctx.statsRdvModel([],[],'1m','',new Date(2026,2,31,12)).start,'2026-02-28');
// Capacité utilisateur de six, indépendante de la grille Agenda et du filtre historique.
const future='2026-10-23';
const futurePerm={...perm,exceptDate:future,archived:false};
const futureDays=[futurePerm,{...futurePerm,id:'doublon futur'},perm,{...futurePerm,exceptDate:'2026-10-24',archived:true},{...futurePerm,commune:'B'}];
const active=['09:30','10:30','11:30','13:30','14:30'].map((t,i)=>row('prévu-'+i,future,i===4?'en_attente':'confirme',t));
const replaced=row('ancienne annulation',future,'annule','09:30');
const plan=ctx.statsRdvModel(active.concat(replaced),futureDays,'1m','A',today);
assert.equal(plan.entries.length,0);assert.equal(plan.days.length,1);assert.equal(plan.days[0].total,6);assert.equal(plan.days[0].occupied,5);assert.equal(plan.free,1);assert.equal(plan.days[0].pending,1);
const blocked=ctx.statsRdvModel(active.slice(0,4).concat(row('indispo',future,null,'14:30','A','indispo'),row('excusé',future,'excuse','15:30')),futureDays,'1m','A',today);
assert.equal(blocked.days[0].occupied,4);assert.equal(blocked.days[0].blocked,1);assert.equal(blocked.free,1);
const overload=ctx.statsRdvModel(['09:30','10:30','11:30','12:30','13:30','14:30','15:30'].map((t,i)=>row('surplus-'+i,future,'confirme',t)),futureDays,'1m','A',today);
assert.equal(overload.days[0].occupied,7);assert.equal(overload.free,0);assert.equal(overload.days[0].overbooked,1);
const untouched=JSON.stringify({active,futureDays});ctx.statsRdvModel(active,futureDays,'1m','A',today);assert.equal(JSON.stringify({active,futureDays}),untouched);
// Deux demi-journées complémentaires : ne pas compter les fermetures opposées.
const splitDate='2026-11-04',am='Lieu fictif matin',pm='Lieu fictif après-midi';
const splitPerms=[{...futurePerm,exceptDate:splitDate,commune:am},{...futurePerm,exceptDate:splitDate,commune:pm}];
const splitHistory=['09:30','10:30','11:30'].map((t,i)=>row('matin-'+i,splitDate,i===2?'en_attente':'confirme',t,am));
splitHistory.push(row('après-midi',splitDate,'confirme','14:00',pm));
for(const t of ['12:30','13:30','14:30','15:30','16:30'])splitHistory.push(row('fermé matin-'+t,splitDate,null,t,am,'indispo'));
for(const t of ['09:30','10:30','11:30','12:30'])splitHistory.push(row('fermé après-midi-'+t,splitDate,null,t,pm,'indispo'));
const beforeSplit=JSON.stringify({splitHistory,splitPerms}),split=ctx.statsRdvModel(splitHistory,splitPerms,'1m','',today);
assert.equal(split.days.length,2);assert.equal(split.days.reduce((n,d)=>n+d.total,0),5); // 14:00 hors grille masque 13:30 et 14:30 : l'après-midi n'a plus que 2 places (28/10)
const morning=split.days.find(d=>d.commune===am),afternoon=split.days.find(d=>d.commune===pm);
assert.equal(morning.half,'morning');assert.equal(morning.total,3);assert.equal(morning.occupied,3);assert.equal(morning.blocked,0);assert.equal(morning.free,0);assert.equal(morning.pending,1);assert.equal(morning.overbooked,0);
assert.equal(afternoon.half,'afternoon');assert.equal(afternoon.total,2);assert.equal(afternoon.occupied,1);assert.equal(afternoon.blocked,0);assert.equal(afternoon.free,1);assert.equal(split.free,1);assert.equal(afternoon.freeHours.join(','),'15:30');
const filtered=ctx.statsRdvModel(splitHistory,splitPerms,'1m',pm,today);assert.equal(filtered.days.length,1);assert.equal(filtered.days[0].total,2);assert.equal(filtered.free,1);
assert.equal(JSON.stringify({splitHistory,splitPerms}),beforeSplit);
// Créneaux libres chevauchés par un RDV hors grille : masqués (28/10, Saint-Pardoux 04/11 : RDV à 14:00, 15:00, 16:00).
const spC='Lieu fictif décalé',spPerm={...futurePerm,exceptDate:splitDate,commune:spC};
const spHist=[row('d14',splitDate,'confirme','14:00',spC),row('d15',splitDate,'confirme','15:00',spC),row('d16',splitDate,'confirme','16:00',spC)];
for(const t of ['09:30','10:30','11:30','12:30'])spHist.push(row('fermé matin sp-'+t,splitDate,null,t,spC,'indispo'));
const spSlots=ctx.getSlots(spC,splitDate,spHist,spPerm);
assert.equal(spSlots.filter(x=>!x.taken).length,0);assert.equal(spSlots.masquees.map(x=>x.heure).join(','),'13:30,14:30,15:30');
const spDay=ctx.statsRdvModel(spHist,[spPerm],'1m','',today).days[0];
assert.equal(spDay.occupied,3);assert.equal(spDay.free,0);assert.equal(spDay.marks.filter(m=>m==='free').length,0);assert.equal(spDay.freeHours.length,0);
// Non-régression : RDV à l'heure pile ou libéré → rien n'est masqué.
const onGrid=ctx.getSlots(spC,splitDate,[row('p1',splitDate,'confirme','14:30',spC)],spPerm);assert.equal(onGrid.masquees.length,0);assert.ok(onGrid.some(x=>x.heure==='13:30'&&!x.taken));
const freed=ctx.getSlots(spC,splitDate,[row('p2',splitDate,'annule','14:00',spC)],spPerm);assert.equal(freed.masquees.length,0);
// Le jour même, une place libérée n'est pas réattribuable ; les jours futurs la rendent libre.
const todayStr='2026-10-22',tp={...perm,exceptDate:todayStr,archived:false};
const sameDay=ctx.statsRdvModel([row('s1',todayStr,'lapin','09:30'),row('s2',todayStr,'lapin','10:30'),row('s3',todayStr,'confirme','11:30'),row('s4',todayStr,'annule','13:30'),row('s5',todayStr,'excuse','14:30'),row('s6',todayStr,'pas_de_retour','15:30')],[tp],'1m','A',today);
const sd=sameDay.days[0];assert.equal(sd.occupied,1);assert.equal(sd.releasedN,5);assert.equal(JSON.stringify(sd.released),JSON.stringify({lapin:2,excuse:1,annule:1,pas_de_retour:1}));assert.equal(sd.free,0);assert.equal(sameDay.free,0);
// Créneau réattribué : titulaire actif → réservé, plus de place libérée comptée.
const realloc=ctx.statsRdvModel([row('r1',todayStr,'lapin','09:30'),row('r2',todayStr,'confirme','09:30')],[tp],'1m','A',today).days[0];
assert.equal(realloc.occupied,1);assert.equal(realloc.releasedN,0);assert.equal(realloc.free,5);
// Même lapin sur un jour futur : place libre immédiatement (comportement inchangé).
const futureLapin=ctx.statsRdvModel([row('f1',future,'lapin','09:30')],[futurePerm],'1m','A',today).days[0];
assert.equal(futureLapin.releasedN,0);assert.equal(futureLapin.free,6);
// Cases en ordre chronologique, tous types mêlés ; les places disponibles viennent après.
const chrono=ctx.statsRdvModel([row('c1',todayStr,'confirme','09:30'),row('c2',todayStr,'lapin','10:30'),row('c3',todayStr,'lapin','11:30'),row('c4',todayStr,'en_attente','13:30'),row('c5',todayStr,'confirme','14:30')],[tp],'1m','A',today).days[0];
assert.equal(chrono.marks.join(','),'booked,lapin,lapin,pending,booked,free');assert.equal(chrono.free,1);
const unsorted=ctx.statsRdvModel([row('u1',todayStr,'en_attente','15:30'),row('u2',todayStr,'confirme','09:30')],[tp],'1m','A',today).days[0];
assert.equal(unsorted.marks.join(','),'booked,free,free,free,free,pending');   // la barre suit les créneaux : 09:30 occupé, libres, 15:30 en attente
// Lapins par permanence passée : groupés date+CMS, plus récents d'abord, total = tous les RDV du jour.
const lp=ctx.statsRdvModel([row('l1','2026-10-20','lapin','09:30'),row('l2','2026-10-20','confirme','10:30'),row('l3','2026-10-21','realise','09:30'),row('l4','2026-10-21','lapin','10:30','B'),row('l5','2026-10-21','lapin','11:30','B'),row('l6',todayStr,'lapin','09:30')],[],'all','',today);
assert.equal(lp.lapinDays.map(d=>d.date+d.commune+d.lapins+'/'+d.total).join(','),'2026-10-22A1/1,2026-10-21B2/2,2026-10-20A1/2');
assert.equal(ctx.statsRdvModel([row('l7','2026-10-20','lapin','09:30','B')],[],'all','A',today).lapinDays.length,0);
// Créneaux, pas fiches : trois fiches sur 14:00 (réalisé, annulé, excusé) ne valent qu'un créneau.
const slotCount=ctx.statsRdvModel([row('s1',todayStr,'lapin','10:30'),row('s2',todayStr,'lapin','11:30'),row('s3',todayStr,'realise','14:00'),row('s4',todayStr,'annule','14:00'),row('s5',todayStr,'excuse','14:00'),row('s6',todayStr,'lapin','14:00')],[],'all','',today).lapinDays[0];
assert.equal(slotCount.lapins+'/'+slotCount.total,'3/3');
const slotCount2=ctx.statsRdvModel([row('t1',todayStr,'lapin','10:30'),row('t2',todayStr,'lapin','10:30'),row('t3',todayStr,'realise','14:00'),row('t4',todayStr,'annule','14:00')],[],'all','',today).lapinDays[0];
assert.equal(slotCount2.lapins+'/'+slotCount2.total,'1/2');
// Taux par créneau : 14:00 porte réalisé+annulé+excusé = 1 créneau réalisé ; cas 23/10 réel : 2 lapins sur 6.
const sr=ctx.statsRdvModel([row('q1',todayStr,'realise','09:30'),row('q2',todayStr,'lapin','10:30'),row('q3',todayStr,'lapin','11:30'),row('q4',todayStr,'realise','14:00'),row('q5',todayStr,'annule','14:00'),row('q6',todayStr,'excuse','14:00'),row('q7',todayStr,'realise','15:00'),row('q8',todayStr,'realise','16:00')],[],'all','A',today).slotRates;
assert.equal(sr.total+'/'+sr.realised+'/'+sr.lapins,'6/4/2');
const both=ctx.statsRdvModel([row('b1',todayStr,'lapin','10:30'),row('b2',todayStr,'realise','10:30')],[],'all','A',today).slotRates;
assert.equal(both.total+'/'+both.realised+'/'+both.lapins,'1/1/1');
// Remplissage (30/10) : base de 6 places par journée (date + CMS) portant un RDV avec heure ; sans heure et indispo hors compte.
assert.equal(sr.jours+'/'+sr.places,'1/6');
const fill=ctx.statsRdvModel([row('f1',todayStr,'realise','09:30'),row('f2',todayStr,'realise','10:30','B'),row('f3','2026-03-02','lapin','09:30'),row('f4',todayStr,'realise',''),row('f5',todayStr,null,'11:30','A','indispo')],[],'all','',today).slotRates;
assert.equal(fill.jours+'/'+fill.places+'/'+fill.total,'3/18/3');
// Audit Codex du 30/10 (AG-006) — identiques en UTC et Europe/Paris.
// Pt 1 : délai message → RDV en jours civils, zéro inclus, antérieur ou invalide exclus.
assert.equal(ctx.delaiRdvJours('25/10/2026 10:00','2026-10-25'),0);assert.equal(ctx.delaiRdvJours('25/10/2026','2026-11-04'),10);
assert.equal(ctx.delaiRdvJours('25/10/2026','2026-10-24'),null);assert.equal(ctx.delaiRdvJours('31/02/2026','2026-03-05'),null);assert.equal(ctx.delaiRdvJours('','2026-03-05'),null);
assert.equal(ctx.delaiRdvJours('28/03/2026','2026-03-30'),2);   // passage à l'heure d'été
// Pt 3 : début de période d'après la date civile Paris (30/09 22:30 UTC = 01/10 00:30 Paris), quel que soit le fuseau de l'appareil.
assert.equal(ctx.statsRdvModel([],[],'1m','',new Date(Date.UTC(2026,8,30,22,30))).start,'2026-09-01');
// Pt 4 : clé usager avec séparateur ; homonymes = un seul usager (limite connue).
assert.notEqual(ctx.usagerKey({nom:'AB',prenom:'C'}),ctx.usagerKey({nom:'A',prenom:'BC'}));
assert.equal(ctx.usagerKey({nom:' Dupont ',prenom:'Ana'}),ctx.usagerKey({nom:'DUPONT',prenom:'ana'}));assert.equal(ctx.usagerKey({}),'');
// Pt 7 : statut vide, inconnu ou propriété héritée = « Statut à vérifier » (AG-014 B, décision du 31/10) ; démarche nommée « constructor » comptée, absente signalée.
assert.equal(ctx.statutAffiche({statut:'toString'}),'a_verifier');assert.equal(ctx.statutAffiche({statut:''}),'a_verifier');assert.equal(ctx.statutAffiche({}),'a_verifier');assert.equal(ctx.statutAffiche({statut:'en_attente'}),'en_attente');assert.equal(ctx.statutAffiche(null),'a_verifier');   // AG-014 B : plus assimilé à « En attente »assert.equal(ctx.statutAffiche({statut:'lapin'}),'lapin');
const p7=ctx.statsRdvModel([row('p1',todayStr,'toString','09:30'),row('p2',todayStr,'inconnu','10:30'),row('p3',todayStr,null,'11:30'),{...row('p4',todayStr,'realise','14:30'),demarche:'constructor'},{...row('p5',todayStr,'realise','15:30'),demarche:''},{...row('p6',todayStr,'realise','16:30'),demarche:'__proto__'}],[],'all','A',today);
assert.equal(p7.byStatut.en_attente,0,'AG-014 B : statut vide/inconnu/hérité non assimilé à En attente');assert.equal(p7.byStatut.a_verifier,3);assert.equal(p7.byStatut.realise,3);assert.equal(Object.values(p7.byStatut).reduce((a,b)=>a+b,0),p7.entries.length);   // somme des huit catégories = fiches : rien ne sort des totaux
assert.equal(Object.values(p7.byMonth).reduce((n,m)=>n+m.a_verifier,0),3,'graphe mensuel : même règle');assert.equal(Object.values(p7.byMonth).reduce((n,m)=>n+m.en_attente,0),0)
assert.equal(p7.byDemarche.constructor,1);assert.equal(p7.byDemarche['__proto__'],1);assert.equal(p7.sansDemarche,1);
// Amendement Codex sur AG-006 : mêmes regroupements à l'écran et dans les nouvelles archives (CMS par cmsKey, démarches sans prototype, types en clés propres).
const parCms=ctx.comptageParCms([{commune:'Fumel'},{commune:'FUMEL '},{commune:''},{commune:'Agen'},{commune:'fumel'},{commune:'constructor'}]);
assert.equal(JSON.stringify(parCms),JSON.stringify([{nom:'Fumel',n:3},{nom:'Agen',n:1},{nom:'constructor',n:1}]));
const dems=ctx.comptageDemarches([{demarche:'constructor'},{demarche:'__proto__'},{demarche:'constructor'},{demarche:''}]);
assert.equal(dems.constructor,2);assert.equal(dems['__proto__'],1);assert.deepEqual(Object.keys(dems).sort(),['__proto__','constructor']);
assert.equal(JSON.parse(JSON.stringify(dems)).constructor,2);   // l'archive survit à la sérialisation
const types=ctx.comptageTypes([{msgType:'toString'},{msgType:'proposition'},{msgType:'relance'},{msgType:'proposition'}],['proposition','confirmation','sans_appel']);
assert.equal(JSON.stringify(types),JSON.stringify({proposition:2,confirmation:0,sans_appel:0}));
assert.equal(ctx.comptageTypes([{msgType:'relance'}],['proposition','relance']).relance,1);
// Remplissage net : un créneau dont toutes les fiches sont libérées ne compte pas ; une fiche active le fait compter.
const net=ctx.statsRdvModel([row('n1',todayStr,'realise','09:30'),row('n2',todayStr,'lapin','10:30'),row('n3',todayStr,'annule','11:30'),row('n4',todayStr,'excuse','11:30'),row('n5',todayStr,'confirme','11:30'),row('n6',todayStr,null,'14:30'),row('n7',todayStr,'toString','15:30')],[],'all','A',today).slotRates;
assert.equal(net.total+'/'+net.occupes+'/'+net.places,'5/4/6');   // 5 créneaux ; 10:30 libéré ; 11:30 porte une fiche confirmée ; statut vide ou inconnu = non libéré
// Demi-journée (30/10, Saint-Pardoux) : permanence d'après-midi seule = 3 places ; sans permanence enregistrée = 6, signalé.
const pDemi={id:'pd',commune:'A',exceptDate:'2026-10-20',debut:'13:30',fin:'16:30'};
const rowsDemi=[row('d1','2026-10-20','realise','13:30'),row('d2','2026-10-20','realise','14:30'),row('d3','2026-10-20','lapin','15:30')];
const dm=ctx.statsRdvModel(rowsDemi,[pDemi],'all','A',today).slotRates;
assert.equal(dm.places+'/'+dm.joursDemi+'/'+dm.sansPerm+'/'+dm.total,'3/1/0/3');
const dm0=ctx.statsRdvModel(rowsDemi,[],'all','A',today).slotRates;assert.equal(dm0.places+'/'+dm0.joursDemi+'/'+dm0.sansPerm,'6/0/1');
assert.equal(dm.occupes+'/'+Math.round(dm.occupes/dm.places*100),'2/67');   // le lapin de 15:30 libère son créneau : 2 non libérés sur 3 places (tuile Statistiques, plus dans le bilan)
// Bilan mensuel (AG-011) : une seule base, les rendez-vous enregistrés ; recomptage indépendant, anonymat, état vide, mois en cours.
const bil=[];let bid=0;const add=(date,heure,statut,commune,demarche,msgType='confirmation')=>bil.push({...row('b'+(bid++),date,statut,heure,commune,msgType),demarche});
add('2026-09-03','09:30','realise','A','Impôts');add('2026-09-03','10:30','lapin','A','Impôts');add('2026-09-03','11:30','realise','B','CAF');
add('2026-09-03','10:30','realise','A','CAF');            // créneau 10:30 réattribué : lapin puis réalisé, deux rendez-vous enregistrés
add('2026-09-04','09:30','excuse','B','CAF');add('2026-09-04','09:30','realise','B','Logement');add('2026-09-04','14:30','annule','B','Logement');
add('2026-09-04','16:30',null,'B','', 'indispo');add('2026-08-31','09:30','realise','A','Août');add('2026-10-05','09:30','confirme','A','Octobre');
for(let i=0;i<12;i++)add('2026-09-10','1'+(i%7)+':30','realise','A','Démarche '+String(i).padStart(2,'0'));
const bilBefore=JSON.stringify(bil),nowBil=new Date(2026,9,25,12);
const r1=ctx.monthlyReportData(bil,'2026-09','',nowBil);
assert.equal(JSON.stringify(ctx.monthlyReportData(bil,'2026-09','',nowBil)),JSON.stringify(r1));assert.equal(JSON.stringify(bil),bilBefore);   // idempotent, lecture seule
// recomptage indépendant depuis la source brute
const sep=bil.filter(h=>h.date.startsWith('2026-09')&&h.msgType!=='indispo');
assert.equal(r1.entries,sep.length);assert.equal(r1.realised,sep.filter(h=>h.statut==='realise').length);
assert.equal(r1.accompanied,new Set(sep.filter(h=>h.statut==='realise').map(h=>(h.nom+'|'+h.prenom).toLowerCase())).size);
assert.equal(r1.today,'2026-09-30');       // mois échu : « aujourd'hui » = fin du mois
// plus aucun indicateur par créneau dans le bilan
for(const k of ['slots','realisedSlots','lapinSlots','concretPct','lapinPct','places','fillPct','occupes','fillNetPct','supplementaires','ecart','jours','joursDemi','sansHeure','issues'])assert.equal(r1[k],undefined,k);
// les statuts totalisent les rendez-vous du mois, et chaque statut se recompte
assert.equal(Object.values(r1.byStatut).reduce((a,b)=>a+b,0),r1.entries);
for(const st of Object.keys(r1.byStatut))assert.equal(r1.byStatut[st],sep.filter(h=>(h.statut||'en_attente')===st).length,'statut '+st);
// mêmes populations : somme des CMS = global, un CMS filtré = sa ligne, bilan = écran
assert.equal(r1.byCms.reduce((n,c)=>n+c.entries,0),r1.entries);assert.equal(r1.byCms.reduce((n,c)=>n+c.realised,0),r1.realised);
const rB=ctx.monthlyReportData(bil,'2026-09','B',nowBil),lineB=r1.byCms.find(c=>c.cms==='B');assert.equal(rB.entries,lineB.entries);assert.equal(rB.byCms.length,1);
const screen=ctx.statsRdvModel(bil.filter(h=>h.date.startsWith('2026-09')),[],'all','',new Date(2026,8,30,12));assert.equal(screen.entries.length,r1.entries);assert.equal(screen.realised.length,r1.realised);
// top 10 démarches + « autres » ne tronquent rien
assert.equal(r1.demarches.length,10);assert.equal(r1.demarches.reduce((n,d)=>n+d.n,0)+r1.otherDemarchesN,sep.filter(h=>h.statut==='realise'&&h.demarche).length);
// document : une seule base, ligne par statut (n / total · %), Total à 100 %, note sur les arrondis, anonymat
const htmlB=ctx.monthlyReportHtml(r1,{profil:'Profil fictif',date:'25/10/2026',archivedYear:false});
for(const [st,lib] of [['realise','Réalisé'],['excuse','Excusé'],['annule','Annulé'],['lapin','Lapin'],['pas_de_retour','Pas de retour']]){
  const n=sep.filter(h=>(h.statut||'en_attente')===st).length;
  assert(htmlB.includes('<td>'+lib+'</td><td class="n">'+n+'</td><td class="n">'+(n+' / '+sep.length+' · '+Math.round(n/sep.length*100)+' %')+'</td>'),'ligne '+lib);
}
assert.match(htmlB,new RegExp('<b>Total</b></td><td class="n"><b>'+sep.length+'</b></td><td class="n"><b>'+sep.length+' / '+sep.length+' · 100 %'));
assert.match(htmlB,/Rendez-vous du mois \(tous statuts\)/);assert.match(htmlB,/Personnes accompagnées/);assert.match(htmlB,/dont réalisés/);assert.match(htmlB,/Part des rendez-vous/);
assert.match(htmlB,/pourcentages arrondis peuvent ne pas totaliser exactement 100 %/);
assert.doesNotMatch(htmlB,/créneau|Taux de|remplissage|concrétisation|Lecture\.|place offerte|capacité/i);   // aucune notion technique : une seule façon de compter
assert.doesNotMatch(htmlB,/fiche/i);assert.doesNotMatch(htmlB,/FICTIF|Exemple|0[1-9]( ?\d{2}){4}/);assert.match(htmlB,/ne reprend ni nom, ni téléphone/);
assert.match(htmlB,/<th>CMS<\/th><th>Rendez-vous<\/th><th>dont réalisés<\/th>/);assert.doesNotMatch(htmlB,/bilan-info/);   // pas d'infobulle dans le document imprimé
const htmlTip=ctx.monthlyReportHtml(r1,{profil:'Profil fictif',date:'25/10/2026',archivedYear:false,infobulles:true});
assert.match(htmlTip,/class="bilan-info"[^>]*data-tip="/);assert.equal((htmlTip.match(/class="bilan-info"/g)||[]).length,4);
// lignes transitoires à zéro masquées, affichées dès qu'elles ne sont pas vides
assert.doesNotMatch(htmlB,/<td>Confirmé<\/td>/);assert.doesNotMatch(htmlB,/<td>En attente<\/td>/);assert.match(htmlB,/<td>Pas de retour<\/td>/);
const htmlOct=ctx.monthlyReportHtml(ctx.monthlyReportData(bil,'2026-10','',nowBil),{profil:'Profil fictif',date:'25/10/2026',archivedYear:false});
assert.match(htmlOct,/<td>Confirmé<\/td>/);
assert.equal(ctx.monthlyReportData(bil,'2026-10','',nowBil).today,'2026-10-25');      // mois en cours : jusqu'au jour courant
// Mois en cours (30/10) : un RDV du 28/10 est exclu au 25/10 (volumes et statuts), rapport marqué partiel ; mois échu non partiel.
const avecFutur=bil.concat([row('z1','2026-10-28','confirme','09:30','A')]);
const oct=ctx.monthlyReportData(bil,'2026-10','',nowBil),octF=ctx.monthlyReportData(avecFutur,'2026-10','',nowBil);
assert.equal(octF.entries,oct.entries);assert.equal(octF.byStatut.confirme,oct.byStatut.confirme);assert.equal(oct.partiel,true);assert.equal(r1.partiel,false);
assert.equal(ctx.monthlyReportData(avecFutur,'2026-10','',new Date(2026,10,2,12)).entries,oct.entries+1);   // mois échu : le RDV du 28/10 compte
const vide=ctx.monthlyReportData(bil,'2025-01','',nowBil);assert.equal(vide.empty,true);
assert.match(ctx.monthlyReportHtml(vide,{profil:'P',date:'d',archivedYear:true}),/archivée/);assert.match(ctx.monthlyReportHtml(vide,{profil:'P',date:'d',archivedYear:false}),/Aucun rendez-vous daté/);
assert.equal(ctx.monthlyReportData(bil,'2026-9','',nowBil),null);
// AG-012 : le suivi compte les RDV du mois/CMS ayant une relance renseignée, une fois chacun.
// L'ancien champ dateRelance ne prouve pas un envoi : il reste une trace, même sans horodatage.
const followed=[
  {...row('suivi-realise','2026-10-03','realise','09:30',' A '),dateRelance:'2026-09-29',tsRelance:'2026-09-29T09:00:00Z'},
  {...row('suivi-deux-marques','2026-10-03','pas_de_retour','10:30','A','relance'),dateRelance:'2026-10-02'},
  row('suivi-type-seul','2026-10-04','confirme','09:30','A','relance'),
  {...row('suivi-autre-cms','2026-10-05','excuse','09:30','B'),dateRelance:'2026-10-03'},
  {...row('suivi-cms-vide','2026-10-06','lapin','09:30',''),dateRelance:'2026-10-04'},
  row('suivi-absent','2026-10-07','realise','09:30','A'),
  {...row('suivi-futur','2026-10-28','confirme','09:30','A'),dateRelance:'2026-10-20'},
  {...row('suivi-autre-mois','2026-09-30','realise','09:30','A'),dateRelance:'2026-10-01'},
  {...row('suivi-bloque','2026-10-03',null,'11:30','A','indispo'),dateRelance:'2026-10-02'},
  {...row('suivi-sans-date','','realise','09:30','A'),dateRelance:'2026-10-02'}
];
const followBefore=JSON.stringify(followed),followReport=ctx.monthlyReportData(followed,'2026-10','',nowBil);
assert.equal(followReport.followup.recorded,5);
assert.equal(ctx.monthlyReportData(followed,'2026-10','a',nowBil).followup.recorded,3);
assert.equal(ctx.monthlyReportData(followed,'2026-10','B',nowBil).followup.recorded,1);
assert.equal(ctx.monthlyReportData(followed,'2026-10','Inconnu',nowBil).followup.recorded,0);
assert.equal(ctx.monthlyReportData(followed,'2026-10','',new Date(2026,10,2,12)).followup.recorded,6);
// Recomptage indépendant et unité : ni marqueurs additionnés, ni regroupement par personne ou par statut.
let followExpected=0;
for(const h of followed){
  if(h.msgType==='indispo'||!/^2026-10-\d{2}$/.test(h.date||'')||h.date>'2026-10-25')continue;
  if(h.dateRelance)followExpected++;else if(h.msgType==='relance')followExpected++;
}
assert.equal(followReport.followup.recorded,followExpected);
assert.equal(JSON.stringify(ctx.monthlyReportData(followed,'2026-10','',nowBil)),JSON.stringify(followReport));
assert.equal(JSON.stringify(followed),followBefore);
assert.equal(ctx.monthlyReportData([], '2026-10','',nowBil).followup.recorded,0);
const followHtml=ctx.monthlyReportHtml(followReport,{profil:'Profil fictif',date:'25/10/2026'});
assert.match(followHtml,/Suivi des rendez-vous/);
assert.match(followHtml,/relance renseignée/);
assert.match(followHtml,/automatiquement/);
assert.match(followHtml,/mois.*rendez-vous/i);
assert.doesNotMatch(followHtml,/SMS envoyés|relances envoyées|taux de réussite/i);
assert(followHtml.indexOf('Démarches accompagnées')<followHtml.indexOf('Répartition par statut'));
// Pause déjeuner d'office : conditions d'application, puis les chiffres de places ne bougent pas.
const lp0={id:'p',commune:'A',exceptDate:'2026-10-30',debut:'09:30',fin:'16:30'},todayL='2026-10-25';
const lunch=ctx.lunchBreakEntry(lp0,[],todayL);
assert.equal(lunch.heure+'|'+lunch.nom+'|'+lunch.msgType+'|'+lunch.date,'12:30|Pause déjeuner|indispo|2026-10-30');
assert.equal(ctx.lunchBreakEntry({...lp0,pauseAuto:true},[],todayL),null);                 // déjà traitée (ou libérée à la main) : ne revient pas
assert.equal(ctx.lunchBreakEntry({...lp0,exceptDate:'2026-10-20'},[],todayL),null);        // journée passée
assert.equal(ctx.lunchBreakEntry({...lp0,archived:true},[],todayL),null);
assert.equal(ctx.lunchBreakEntry({...lp0,debut:'13:30'},[],todayL),null);                  // après-midi seul
assert.equal(ctx.lunchBreakEntry({...lp0,fin:'12:30'},[],todayL),null);                    // matin seul
assert.equal(ctx.lunchBreakEntry(lp0,[row('x','2026-10-30','confirme','12:30')],todayL),null);   // 12:30 déjà réservé
assert.equal(ctx.lunchBreakEntry(lp0,[row('y','2026-10-30',null,'12:30','A','indispo')],todayL),null); // déjà bloqué
assert.equal(ctx.lunchBreakEntry(lp0,[row('z','2026-10-30','lapin','12:30')],todayL).heure,'12:30');   // créneau libéré : on bloque
const pauseRow=row('pause','2026-10-30',null,'12:30','A','indispo');pauseRow.nom='Pause déjeuner';
const withP=(hist)=>[hist,hist.concat([pauseRow])].map(h=>{const d=ctx.statsRdvModel(h,[lp0],'1m','A',new Date(2026,9,25,12)).days[0];return JSON.stringify([d.total,d.occupied,d.free,d.blocked,d.overbooked,d.marks.length]);});
const base1=[row('a1','2026-10-30','confirme','09:30'),row('a2','2026-10-30','confirme','10:30'),row('a3','2026-10-30','en_attente','14:30')];
const [noP,yesP]=withP(base1);assert.equal(yesP,noP);                                      // la pause ne retire pas une place
const allH=['09:30','10:30','11:30','12:30','13:30','14:30','15:30','16:30'];
const closedOther=allH.map((h,i)=>{const r=row('c'+i,'2026-10-30',null,h,'A','indispo');r.nom='Fermé';return r;});
const closedPause=closedOther.map(r=>r.heure==='12:30'?{...r,nom:'Pause déjeuner'}:r);
const dClosedOther=ctx.statsRdvModel(closedOther,[lp0],'1m','A',new Date(2026,9,25,12)).days[0],dClosedPause=ctx.statsRdvModel(closedPause,[lp0],'1m','A',new Date(2026,9,25,12)).days[0];
assert.equal([dClosedPause.total,dClosedPause.free,dClosedPause.overbooked].join(),[dClosedOther.total,dClosedOther.free,dClosedOther.overbooked].join());
assert.equal(dClosedPause.free+'|'+dClosedPause.overbooked,'0|0');                         // journée fermée avec pause : 0 place, pas de faux dépassement
// Grille par CMS : après-midi à 3 créneaux d'1 h, début réglable (défaut 13:30, Fumel 14:00) ; plus de 16:30.
const gp={commune:'Marmande',exceptDate:'2026-11-03',debut:'09:30',fin:'16:30'};
const hours=(c,hist=[])=>ctx.getSlots(c,'2026-11-03',hist,{...gp,commune:c}).map(s=>s.heure).join(',');
ctx.S={cmsList:[{id:1,nom:'Marmande'},{id:2,nom:'Fumel',debutApresMidi:'14:00'},{id:3,nom:'Villeneuve-Sur-Lot',debutApresMidi:'99:99'}]};
assert.equal(hours('Marmande'),'09:30,10:30,11:30,12:30,13:30,14:30,15:30');
assert.equal(hours('Fumel'),'09:30,10:30,11:30,12:30,14:00,15:00,16:00');
assert.equal(hours('FUMEL'),'09:30,10:30,11:30,12:30,14:00,15:00,16:00');                // casse et accents sans effet
assert.equal(hours('Villeneuve-Sur-Lot'),'09:30,10:30,11:30,12:30,13:30,14:30,15:30');      // valeur invalide : défaut
assert.equal(hours('Inconnu'),'09:30,10:30,11:30,12:30,13:30,14:30,15:30');
assert.match(hours('Marmande',[row('t1','2026-11-03','confirme','16:30','Marmande')]),/15:30,16:30$/);   // RDV existant à 16:30 : conservé, hors grille
assert.match(hours('Fumel',[row('t2','2026-11-03','confirme','13:30','Fumel')]),/12:30,13:30,15:00/);     // RDV existant à 13:30 : conservé ; 14:00 libre masqué (chevauchement, 28/10)
assert.deepEqual(Array.from(ctx.afternoonGridHours('Fumel')),['14:00','15:00','16:00']);
// demi-journée ouverte détectée avec la grille du CMS (Fumel : 14:00/15:00/16:00)
const fp={id:'f',commune:'Fumel',exceptDate:'2026-11-03',debut:'09:30',fin:'16:30'};
const blk=(c,h)=>{const r=row('k'+c+h,'2026-11-03',null,h,c,'indispo');r.nom='Fermé';return r;};
const fAm=ctx.statsRdvModel(['09:30','10:30','11:30','12:30'].map(h=>blk('Fumel',h)),[fp],'1m','Fumel',new Date(2026,10,1,12)).days[0];
assert.equal(fAm.half+'|'+fAm.total+'|'+fAm.free,'afternoon|3|3');
const fMo=ctx.statsRdvModel(['14:00','15:00','16:00'].map(h=>blk('Fumel',h)),[fp],'1m','Fumel',new Date(2026,10,1,12)).days[0];
assert.equal(fMo.half+'|'+fMo.total+'|'+fMo.free,'morning|3|3');
delete ctx.S;
// Journée jamais ouverte : pas de 12:30 dans la grille (la pause y sera posée à l'ouverture) ; journée ouverte : 12:30 présent.
ctx.getPermanence=()=>null;
assert.equal(ctx.getSlots('Marmande','2026-11-10',[]).map(s=>s.heure).join(','),'09:30,10:30,11:30,13:30,14:30,15:30');
assert.match(ctx.getSlots('Marmande','2026-11-10',[row('o1','2026-11-10','confirme','12:30','Marmande')]).map(s=>s.heure).join(','),/11:30,12:30,13:30/);   // RDV déjà pris à 12:30 : conservé
assert.match(ctx.getSlots('Marmande','2026-11-10',[],{...gp,exceptDate:'2026-11-10'}).map(s=>s.heure).join(','),/11:30,12:30,13:30/);                // journée ouverte : 12:30 présent
delete ctx.getPermanence;
// Audit Codex (AG-004) : données manquantes, fuseau Paris, variantes de CMS.
const nowQ=new Date(2026,9,25,12);
const q=(arr,month='2026-10',cms='')=>ctx.monthlyReportData(arr,month,cms,nowQ);
const qr=(id,h,st,c,dem,extra={})=>({...row(id,'2026-10-05',st,h,c),demarche:dem,...extra});
// CMS absent : ligne « CMS non renseigné », la somme des lignes retrouve le total
const noC=q([qr('n1','09:30','realise','A','Impôts'),qr('n2','10:30','realise','','Impôts')]);
assert.equal(noC.entries,2);assert.equal(noC.byCms.reduce((n,c)=>n+c.entries,0)+noC.sansCms,noC.entries);assert.equal(noC.sansCms+'|'+noC.sansCmsRealised,'1|1');
assert.match(ctx.monthlyReportHtml(noC,{profil:'P',date:'d'}),/CMS non renseigné/);
// Heure absente : ni créneau ni taux, signalée
const noH=q([qr('h1','','realise','A','X'),qr('h2','','lapin','A','X')]);
assert.equal(noH.entries,2);assert.equal(noH.realised,1);   // sans heure : toujours des rendez-vous enregistrés
// Statut absent : classé « Statut à vérifier » partout (AG-014 B), la répartition retrouve le total
const noS=q([qr('s1','09:30',null,'A','X'),qr('s2','10:30','realise','A','X')]);
assert.equal(Object.values(noS.byStatut).reduce((a,b)=>a+b,0),noS.entries);assert.equal(noS.byStatut.a_verifier,1);assert.equal(noS.byStatut.en_attente,0);
// Démarche absente : comptée et nommée, plus de « Aucun accompagnement » contradictoire
const noD=q([qr('d1','09:30','realise','A','')]);
assert.equal(noD.realised+'|'+noD.sansDemarche,'1|1');const hd=ctx.monthlyReportHtml(noD,{profil:'P',date:'d'});assert.match(hd,/Démarche non renseignée/);assert.doesNotMatch(hd,/Aucun accompagnement réalisé/);
// Fuseau : le 01/10 à 00 h 30 Paris, le jour courant est le 01/10 (même si l'appareil est en UTC)
const t0=new Date(Date.UTC(2026,8,30,22,30));assert.equal(ctx.parisDayStr(t0),'2026-10-01');
const tz=ctx.statsRdvModel([{...row('z1','2026-10-01','realise','09:30','A')}],[],'all','',t0);assert.equal(tz.slotRates.total+'|'+tz.slotRates.realised,'1|1');
// Variantes de CMS : « Fumel » et « FUMEL » sont un seul CMS (un créneau, 100 % / 100 %), filtre inclus
const vr=[qr('v1','09:30','realise','Fumel','X'),qr('v2','09:30','lapin','FUMEL','X')];
const v=q(vr);assert.equal(v.byCms.length+'|'+v.entries,'1|2');assert.equal(q(vr,'2026-10','fumel').entries,2);
// Promesse de confidentialité : plus aucune formule absolue, rappel de relire les textes libres
const ph=ctx.monthlyReportHtml(v,{profil:'P',date:'d'});assert.match(ph,/saisies librement/);assert.doesNotMatch(ph,/Aucun nom, téléphone/);
// Heures libres d'une journée à venir (mêmes créneaux que les tuiles libres de l'Agenda).
const fhDay=(hist,perm=lp0,when=new Date(2026,9,25,12))=>ctx.statsRdvModel(hist,[perm],'1m','A',when).days[0].freeHours.join(',');
assert.equal(fhDay([row('f1','2026-10-30','confirme','09:30'),row('f2','2026-10-30','confirme','10:30'),row('f3','2026-10-30','en_attente','14:30')]),'11:30,13:30,15:30');
assert.equal(fhDay([row('f4','2026-10-30','lapin','09:30')]),'09:30,10:30,11:30,13:30,14:30,15:30');           // créneau libéré un jour futur : de nouveau libre
const todayFree=ctx.statsRdvModel([row('f5','2026-10-25','lapin','09:30')],[{...lp0,exceptDate:'2026-10-25'}],'1m','A',new Date(2026,9,25,12)).days[0].freeHours.join(',');
assert.equal(todayFree.includes('09:30'),false);                                                                      // libéré aujourd'hui : non réattribuable
const fAll=['09:30','10:30','11:30','12:30','13:30','14:30','15:30'].map(h=>{const r=row('x'+h,'2026-10-30',null,h,'A','indispo');r.nom='Fermé';return r;});
assert.equal(fhDay(fAll),'');                                                                                          // journée fermée : aucune heure libre
// Barre = créneaux dans l'ordre des heures (le vendredi 30/10 de Fumel commence par une case vide si 09:30 est libre).
const fum=ctx.statsRdvModel([row('u1','2026-10-30','confirme','10:30','A'),row('u2','2026-10-30','confirme','14:30','A')],[lp0],'1m','A',new Date(2026,9,25,12)).days[0];
assert.equal(fum.marks.join(','),'free,booked,free,free,booked,free');assert.equal(fum.markInfo.map(i=>i.heure).join(','),'09:30,10:30,11:30,13:30,14:30,15:30');
assert.equal(fum.marks.length,fum.total);assert.equal(fum.marks.filter(k=>k==='free').length,fum.free);
const full=ctx.statsRdvModel(['09:30','10:30','11:30','13:30','14:30','15:30'].map((h,i)=>row('g'+i,'2026-10-30','confirme',h,'A')),[lp0],'1m','A',new Date(2026,9,25,12)).days[0];
assert.equal(full.marks.join(','),'booked,booked,booked,booked,booked,booked');                                        // journée pleine : aucune case libre
const offGrid=ctx.statsRdvModel([row('o1','2026-10-30','confirme','14:00','A')],[lp0],'1m','A',new Date(2026,9,25,12)).days[0];
assert.equal(offGrid.marks.length,5);assert.equal(offGrid.total,5);assert.equal(offGrid.marks.indexOf('booked'),3);   // RDV hors grille à 14:00 : 13:30 et 14:30 masqués (chevauchement), capacité 5 (28/10)
console.log('Statistiques RDV et planification : périodes/CMS, six places, annulation remplacée, blocage, dépassement, idempotence et lecture seule OK.');

/* ── Étape 4 d'AG-013 (AG-014) : une seule table des statuts, aucun jeu local qui diverge ── */
{
  // table de vérité figée (anciens jeux écrits en dur) : la table doit rendre exactement les mêmes réponses
  const anciensLiberes=['pas_de_retour','lapin','excuse','annule'];
  const valeurs=['en_attente','confirme','realise','excuse','annule','lapin','pas_de_retour','','libre',undefined,null,'toString','constructor','__proto__','inconnu'];
  valeurs.forEach(v=>assert.equal(ctx.estLibere(v),anciensLiberes.includes(v),'estLibere('+String(v)+')'));
  assert.deepEqual(Object.keys(ctx.STATUTS_LIBERES).sort(),anciensLiberes.slice().sort());
  // statuts abîmés (Codex, AG-014) : jamais libérés, jamais d'erreur
  [['lapin'],{lapin:1},{toString:null},{valueOf:null},[],{},0,1,true,false,NaN].forEach(v=>assert.equal(ctx.estLibere(v),false,'estLibere valeur non texte '+JSON.stringify(v)));
  assert.equal(ctx.slotRates([{date:'2026-10-20',heure:'09:30',commune:'A',statut:['lapin']}]).occupes,1,'slotRates : un statut non texte ne libère pas');
  assert.deepEqual([...ctx.STATUTS_CONNUS],['en_attente','confirme','realise','excuse','annule','lapin','pas_de_retour'],'ordre des statuts connus inchangé');
  assert.equal(ctx.STATUTS.length,7);ctx.STATUTS.forEach(s=>assert.equal(typeof s[1],'string','libellé de '+s[0]));
  // garde contre la dérive : tout littéral (tableau ou objet) qui énumère des statuts « libérés » sans aucun autre statut les cite tous les quatre
  const sansCommentaires=html.replace(/\/\*[\s\S]*?\*\//g,'');
  const ECART_ASSUME=new Set();   // la tendance mensuelle des absences (Annulé absent) n'est plus archivée : retirée des nouvelles archives (AG-017, Q4, 01/11/2026)
  const trouves=[];
  for(const m of sansCommentaires.matchAll(/[\[{]([^\[\]{}]{0,400})[\]}]/g)){
    const cles=new Set([...m[1].matchAll(/['"]?(en_attente|confirme|realise|excuse|annule|lapin|pas_de_retour)['"]?(?=\s*(?:[,:]|$))/g)].map(x=>x[1]));
    const libres=anciensLiberes.filter(k=>cles.has(k)),autres=[...cles].filter(k=>!anciensLiberes.includes(k));
    if(libres.length>=3&&!autres.length){trouves.push(m[0]);
      if(!ECART_ASSUME.has(m[0].replace(/\s/g,'')))assert.equal(libres.length,4,'jeu de statuts libérés incomplet : '+m[0].slice(0,100));}
  }
  assert(trouves.length>=6,'le garde voit bien les littéraux locaux ('+trouves.length+')');
  assert(!trouves.some(t=>t.replace(/\s/g,'')==='{lapin:0,excuse:0,pas_de_retour:0}'),'tendance des absences sans Annulé revenue (retirée par AG-017, Q4)');
  // plus aucune copie en dur du prédicat « libère la place »
  assert.equal((sansCommentaires.match(/\.statut!=='pas_de_retour'&&/g)||[]).length,0,'copie en dur du prédicat de libération');
}
console.log('Table des statuts OK.');

/* Étape 5 d'AG-013 (AG-015 A) : calculs partagés. Valeurs recomptées à la main, puis aucune copie restante des trois calculs. */
{
  const f=(nom,prenom,channel,extra)=>Object.assign({nom,prenom,channel,msgType:'confirmation'},extra||{});
  const jeu=[f('FICTIF','Paul','sms'),f(' fictif ','PAUL','mail'),f('','','sms'),f('EXEMPLE','Léa','',{dateRelance:'2026-10-02'}),f('ESSAI','Zoé',undefined,{msgType:'relance'}),f('ESSAI','Zoé','fax')];
  assert.equal(ctx.personnesDistinctes(jeu),3);   // FICTIF/Paul (×2, casse et espaces), EXEMPLE/Léa, ESSAI/Zoé ; nom et prénom vides : non comptés
  assert.deepEqual({...ctx.compterCanaux(jeu)},{total:6,sms:2,mail:1,inconnu:3});
  assert.equal(jeu.filter(ctx.aRelanceRenseignee).length,2);
  assert.equal(ctx.aRelanceRenseignee({dateRelance:''}),false);
  // AG-044 : relancés À PARTIR DU 27/10/2026, statut actuel Confirmé/Réalisé, sur tous les relancés depuis cette date ; valeurs recomptées à la main, données fictives
  {
    const g=(statut,extra)=>Object.assign({nom:'DU TEST',prenom:'Alice',msgType:'confirmation',statut},extra||{});
    const d=(statut,dateRelance,extra)=>g(statut,Object.assign({dateRelance},extra||{}));
    const rel=[d('confirme','2026-10-27'),d('realise','2026-12-02'),d('en_attente','2026-11-03'),d('annule','2026-11-10'),d('lapin','2026-11-12'),d('pas_de_retour','2026-11-20')];
    const avant=[d('confirme','2026-10-26'),d('realise','2026-07-30'),d('pas_de_retour','2026-09-01')];   // date d'office possible : écartées (borne 27/10 incluse, 26/10 exclue)
    const sans=[g('confirme'),g('realise'),g('annule')];                                                   // jamais relancés
    const indispo={msgType:'indispo',statut:'confirme',dateRelance:'2026-11-02'};
    assert.deepEqual({...ctx.relancesConfirmees(rel.concat(avant,sans,[indispo]))},{n:2,total:6,sansDate:0});   // 2 sur 6 = 33 %
    assert.deepEqual({...ctx.relancesConfirmees(sans)},{n:0,total:0,sansDate:0});
    assert.deepEqual({...ctx.relancesConfirmees(avant)},{n:0,total:0,sansDate:0});   // tout avant la borne : vide
    assert.deepEqual({...ctx.relancesConfirmees([d('inconnu','2026-11-01')])},{n:0,total:1,sansDate:0});   // statut inconnu : « à vérifier », jamais compté
    // type relance sans date : ni au numérateur ni au dénominateur, compté à part ; date illisible : même sort
    assert.deepEqual({...ctx.relancesConfirmees([g('confirme',{msgType:'relance'}),d('confirme','ILLISIBLE FICTIF'),d('realise','2026-11-05')])},{n:1,total:1,sansDate:2});
    // R1 de Codex (AG-044) : dates impossibles exclues et comptées à part, 29/02 bissextile valide ; la confirmation à date illisible est exclue aussi
    assert.deepEqual({...ctx.relancesConfirmees([d('confirme','2026-11-31'),d('confirme','2026-13-01'),d('confirme','2026-99-99'),d('confirme','2027-02-29'),d('realise','2028-02-29')])},{n:1,total:1,sansDate:4});
    assert.deepEqual({...ctx.relancesConfirmees([d('confirme','2026-11-30'),d('confirme','2026-12-31')])},{n:2,total:2,sansDate:0});   // fins de mois valides comptées
    // R1 : un relancé sans date de RDV ou très ancien compte s'il est relancé depuis la borne (population = tout l'historique)
    assert.deepEqual({...ctx.relancesConfirmees([d('confirme','2026-11-02',{date:'2025-01-10'}),d('realise','2026-11-03',{date:''})])},{n:2,total:2,sansDate:0});
  }
  // AG-045 : statut par créneau ; valeurs recomptées à la main, données fictives
  {
    const f=(statut,date,heure,ts,commune)=>({nom:'DU TEST',prenom:'Alice',msgType:'confirmation',statut,date,heure,ts,commune:commune||'X'});
    const e=[f('lapin','2026-11-02','10:00','2026-11-01T09:00:00Z'),f('realise','2026-11-02','10:00','2026-11-02T08:00:00Z'),   // lapin puis réalisé : un créneau Réalisé
      f('excuse','2026-11-03','09:00','2026-11-01T09:00:00Z'),f('pas_de_retour','2026-11-03','09:00','2026-11-02T09:00:00Z'),   // deux libérées : la plus récente
      f('confirme','2026-11-04','11:00','2026-11-01T09:00:00Z',' x '),f('en_attente','2026-11-04','11:00','2026-11-01T08:00:00Z','X'),   // CMS normalisé : même créneau
      f('realise','2026-11-06','10:00','2026-11-01T09:00:00Z'),f('excuse','2026-11-06','10:00','2026-11-05T09:00:00Z'),   // réalisé PUIS fiche plus récente libérée : reste Réalisé
      f('annule','2026-11-05',''),f('realise','2026-11-05',undefined)];                                                                  // sans heure : ni créneau ni compté
    assert.deepEqual(JSON.parse(JSON.stringify(ctx.statutsParCreneau(e))),{total:4,sansHeure:2,parStatut:{realise:2,pas_de_retour:1,confirme:1}});
    assert.deepEqual(JSON.parse(JSON.stringify(ctx.statutsParCreneau([]))),{total:0,sansHeure:0,parStatut:{}});
    // suite AG-045 : libérés repris / sans suite ; actif = non libéré (comme slotRates) ; sans heure à part ; repris+sansSuite+sansHeure = total
    {
      const g=(statut,date,heure,commune)=>({nom:'DU TEST',prenom:'Alice',msgType:'confirmation',statut,date,heure,commune:commune||'X'});
      const e=[g('pas_de_retour','2026-11-02','10:00'),g('realise','2026-11-02','10:00'),   // repris par un Réalisé
        g('pas_de_retour','2026-11-03','09:00'),g('excuse','2026-11-03','09:00'),         // deux libérées, aucune active : sans suite (2 fiches)
        g('lapin','2026-11-04','11:00',' x '),g('en_attente','2026-11-04','11:00','X'),   // CMS normalisé : repris
        g('annule','2026-11-05',''),g('pas_de_retour','2026-11-06','14:00'),g('confirme','2026-11-06','14:00','AUTRE'),   // sans heure ; autre CMS : pas repris
        g('excuse','2026-11-07','10:00'),g('inconnu','2026-11-07','10:00')];                // statut inconnu = actif : repris
      assert.deepEqual(JSON.parse(JSON.stringify(ctx.repriseParStatutLibere(e))),{pas_de_retour:{total:3,repris:1,sansSuite:2,sansHeure:0},excuse:{total:2,repris:1,sansSuite:1,sansHeure:0},lapin:{total:1,repris:1,sansSuite:0,sansHeure:0},annule:{total:1,repris:0,sansSuite:0,sansHeure:1}});
    }
    // R1 de Codex : ordre par instants (ISO, français, décalages), pas par texte
    const un=(a,b)=>JSON.parse(JSON.stringify(ctx.statutsParCreneau([f('confirme','2026-11-01','10:00',a),f('pas_de_retour','2026-11-01','10:00',b)]).parStatut));
    assert.deepEqual(un('2026-11-01T10:00:00+01:00','31/10/2026 10:00'),{confirme:1});                    // ISO récent contre français ancien
    assert.deepEqual(un('2026-11-01T10:00:00Z','2026-11-01T10:30:00+01:00'),{confirme:1});               // 10:00Z = 11:00 Paris, après 10:30 Paris
    assert.deepEqual(un('2026-11-01T10:00:00+01:00','2026-11-01T11:00:00+01:00'),{pas_de_retour:1});    // PdR 11:00 plus récent
    assert.deepEqual(un('2026-11-01T11:00:00+01:00','2026-11-01T10:00:00Z'),{confirme:1});              // même instant : la première ligne reste
    assert.deepEqual(un('', 'illisible'),{confirme:1});                                                  // ts absent/illisible : la première ligne reste
    assert.deepEqual(un('', '2026-11-01T10:00:00+01:00'),{pas_de_retour:1});                            // un ts lisible l'emporte sur un absent
    assert.deepEqual(JSON.parse(JSON.stringify(ctx.statutsParCreneau([f('annule','2026-11-05',''),f('realise','2026-11-05','')]))),{total:0,sansHeure:2,parStatut:{}});   // R2 : tous sans heure
  }
  const code=html.replace(/\/\*[\s\S]*?\*\//g,'');
  assert.equal((code.match(/msgType==='relance'\|\|h\.dateRelance;/g)||[]).length,0,'copie du prédicat « relance renseignée »');
  assert.equal((code.match(/usagerKey\(h\);if\(k\)/g)||[]).length,1,'copie du comptage des personnes (seule personnesDistinctes doit rester)');
  assert.equal((code.match(/\.channel===["']sms["'];\}\)\.length/g)||[]).length,0,'copie du comptage des canaux');
}
console.log('Calculs partagés OK.');

/* AG-015 (C, D2) : la liste ouverte depuis une tuile compte les usagers comme la tuile (usagerKey) ; les fiches sans identité restent listées à part. */
{
  const g=vm.createContext({usagerKey:ctx.usagerKey});
  vm.runInContext('function groupByUsager'+section('function groupByUsager','function openStatList').slice('function groupByUsager'.length),g);
  const r=(id,nom,prenom)=>({id,date:'2026-10-05',heure:'09:30',commune:'A',statut:'realise',msgType:'confirmation',nom,prenom});
  const jeu=[r('1','FICTIF','Paul'),r('2','FICTIF ','Paul'),r('3','',''),r('4','',''),r('5','EXEMPLE','Léa')];
  const items=g.groupByUsager(jeu),usagers=items.filter(x=>!x._sansIdentite);
  assert.equal(usagers.length,ctx.personnesDistinctes(jeu));assert.equal(usagers.length,2);   // même nombre que la tuile
  assert.equal(items.filter(x=>x._sansIdentite).reduce((n,x)=>n+x._count,0),2);   // les fiches sans nom ni prénom ne disparaissent pas
  assert.equal(items.reduce((n,x)=>n+x._count,0),jeu.length);
  const entete=section("var slSans=","var slList=");
  assert(/filter\(function\(g\)\{return !g\._sansIdentite;\}\)\.length\+' usager\(s\)'/.test(entete),'en-tête de la liste : usagers sans le groupe sans identité');
}
console.log('Liste des usagers OK.');

/* AG-015 (B) : « Fiches préparées » au jour de la première préparation (décision 4), canal inconnu à part (D1), aucun repli sur ts ni le RDV (D3). */
{
  const p=vm.createContext({});
  vm.runInContext(section('function preparationDayUTC(','/* Réception exclue'),p);
  ctx.preparationParisDay=p.preparationParisDay;
  const f=(id,prep,extra)=>Object.assign({id,nom:'FICTIF '+id,prenom:'X',commune:'A',channel:'sms',msgType:'confirmation',date:'2026-12-01',ts:'15/10/2026 10:00:00',premierePreparationAt:prep},extra||{});
  const jeu=[
    f('1','2026-10-05T08:00:00.000Z'),
    f('2','2026-09-30T22:30:00.000Z',{channel:'mail'}),            // 30/09 en UTC, 01/10 à Paris : octobre
    f('3','2026-10-20T09:00:00.000Z',{channel:'fax',msgType:'relance'}), // canal inconnu
    f('4',undefined),                                               // ancienne fiche : non mesurable, malgré ts et date
    f('5','',{ts:''}),                                              // ts vide (D3) : non mesurable, jamais rattachée au RDV
    f('6','2026-08-10T09:00:00.000Z'),                              // hors période
    f('7','2026-10-06T09:00:00.000Z',{commune:'B'}),               // autre CMS
    f('8','2026-10-07T09:00:00.000Z',{msgType:'indispo'}),         // blocage
    f('9','pas une date'),
    f('10','2026-11-02T09:00:00.000Z')                              // après la fin de période
  ];
  const before=JSON.stringify(jeu);
  const m=ctx.fichesPrepareesModel(jeu,'2026-10-01','2026-10-31','A');
  assert.deepEqual([...m.fiches.map(x=>x.id)],['1','2','3']);
  assert.equal(m.nonMesurables,3);   // 4, 5, 9 : comptées à part, sans mois
  assert.deepEqual({...m.canaux},{total:3,sms:1,mail:1,inconnu:1});
  assert.deepEqual(JSON.parse(JSON.stringify(m.byMonth)),{'2026-10':{sms:1,mail:1,inconnu:1}});
  assert.equal(m.personnes,3);assert.equal(m.types.relance,1);assert.equal(m.types.confirmation,2);
  assert.deepEqual(JSON.parse(JSON.stringify(m.byCms.map(c=>[c.nom,c.n]))),[['A',3]]);
  const tout=ctx.fichesPrepareesModel(jeu,null,'2026-10-31','');   // « Tout » : toutes les premières préparations connues
  assert.deepEqual([...tout.fiches.map(x=>x.id)],['1','2','3','6','7','10']);assert.equal(tout.nonMesurables,3);
  assert.equal(JSON.stringify(jeu),before);   // lecture seule
  // raccordement de l'écran : plus de population « date du dernier message », plus de délai RDV
  const rendu=section('/* ── KPI ── */','/* ── Heatmap').replace(/\/\*[\s\S]*?\*\//g,'');
  assert(!/inPeriod|delaiRdvJours|Délai moy\. RDV|channel===["']mail["']\?["']mail["']:["']sms["']/.test(rendu),'ancien calcul Messages encore présent');
  assert(/prep\.canaux/.test(rendu)&&/monthMap=prep\.byMonth/.test(rendu)&&/typeMap=prep\.types/.test(rendu)&&/prep\.byCms/.test(rendu),'écran non raccordé au modèle des fiches préparées');
  assert(/relanceN=rdv\.entries\.filter\(aRelanceRenseignee\)/.test(rendu),'M1 : relances sur les RDV de la période');
  assert(/if\(!n&&!rp\)return;/.test(rendu),'AG-045 : un statut de défection sans créneau final garde sa ligne et sa mention');
  assert(/rp\?rp\.total\+" fiche\(s\)"/.test(rendu)&&/'dont '\+rp\.repris\+' repris · '\+rp\.sansSuite\+' sans suite'/.test(rendu)&&!/Par dossier : un créneau réattribué/.test(rendu),'AG-045 : une seule liste, par créneau, avec la mention « sur N fiches »');
  assert(/if\(parC\.total\|\|parC\.sansHeure\)\{/.test(rendu),'AG-045 R2 : la note par créneau reste affichée quand tous les dossiers sont sans heure');
  assert(/relancesConfirmees\(S\.history\|\|\[\]\)/.test(rendu)&&!/relancesConfirmees\(rdv\.entries\)/.test(rendu),'AG-042 R1 : le nouvel indicateur ne reçoit pas la population filtrée par la période');
}
console.log('Fiches préparées OK.');

/* AG-026 : activité datée au dernier message ; les anciennes fiches datées ne sont plus exclues faute de première préparation. */
{
  vm.runInContext(section('function preparationDayUTC(','function preparationParisDay('),ctx);
  const f=(id,ts,extra)=>Object.assign({id,nom:'FICTIF '+id,prenom:'X',commune:'A',channel:'sms',msgType:'confirmation',date:'2027-02-01',ts},extra);
  const jeu=[
    f('ancienne','05/07/2026 10:00'),
    f('minuit','2026-07-31T22:30:00Z',{channel:'mail'}), // 01/08 à Paris, hors juillet
    f('regeneree','2026-07-10T09:00:00+02:00',{premierePreparationAt:'2026-10-25T08:00:00Z'}),
    f('canal-inconnu','11/07/2026 10:00',{channel:'fax',msgType:'relance'}),
    f('sans-message',''),f('date-impossible','31/02/2026 10:00'),
    f('autre-cms','05/07/2026 10:00',{commune:'B'}),
    f('blocage','05/07/2026 10:00',{msgType:'indispo'}),
    f('hors-periode','03/08/2026 10:00'),
    f('borne','2026-07-01T00:00:00+02:00',{channel:'mail'})
  ];
  const before=JSON.stringify(jeu),m=ctx.fichesMessagesModel(jeu,'2026-07-01','2026-07-31',' a ');
  assert.deepEqual([...m.fiches.map(h=>h.id)],['ancienne','regeneree','canal-inconnu','borne']);
  assert.deepEqual({...m.canaux},{total:4,sms:2,mail:1,inconnu:1});assert.equal(m.nonMesurables,2);
  assert.deepEqual(JSON.parse(JSON.stringify(m.byMonth)),{'2026-07':{sms:2,mail:1,inconnu:1}});
  assert.equal(m.personnes,4);assert.equal(m.types.relance,1);assert.equal(m.types.confirmation,3);
  assert.deepEqual(JSON.parse(JSON.stringify(m.byCms.map(c=>[c.nom,c.n]))),[['A',4]]);
  const tout=ctx.fichesMessagesModel(jeu,null,'2026-07-31','');assert.equal(tout.canaux.total,7);
  assert.equal(tout.nonMesurables,2);assert.equal(tout.byMonth['2026-08'].mail,1);
  assert.equal(JSON.stringify(jeu),before,'aucune date ni première préparation écrite');
  assert.equal(JSON.stringify(ctx.fichesMessagesModel(jeu,'2026-07-01','2026-07-31','A')),JSON.stringify(m),'idempotence');
  const anciennes=Array.from({length:162},(_,i)=>f('ancienne-'+i,'05/10/2026 10:00'));
  const recentes=Array.from({length:13},(_,i)=>f('recente-'+i,'25/10/2026 10:00',{premierePreparationAt:'2026-10-25T08:00:00Z'}));
  const toutes=ctx.fichesMessagesModel(anciennes.concat(recentes),null,'2026-11-01','');
  assert.equal(toutes.canaux.total,175,'162 anciennes datées + 13 horodatées = 175 fiches, pas 13');
  assert.equal(toutes.nonMesurables,0);assert.equal(toutes.byMonth['2026-10'].sms,175);
  // Vrais fragments de rendu : le total et le graphique utilisent la même population, sans prétendre dater la première préparation.
  const nd=(tag,attrs,kids)=>{const n={tag,attrs:attrs||{},kids:[],appendChild(k){this.kids.push(k);return k;}};if(kids!=null)n.kids=Array.isArray(kids)?kids:[kids];return n;};
  const txt=n=>typeof n==='object'?n.kids.map(txt).join('|'):String(n);
  const rc=vm.createContext({prep:m,wrap:nd('div'),el:nd,canaux:m.canaux});
  const deb=html.indexOf('  var canaux=prep.canaux;'),fin=html.indexOf('  var dm=reactiviteDernierMessage',deb);
  assert(deb>0&&fin>deb);vm.runInContext(html.slice(deb,fin),rc);
  // Retest Codex du 23/12/2026 (1fa7afe), données fictives : les deux rapprochements d'identité de l'import ICS.
  {const lire=historique=>{const c=vm.createContext({S:{history:historique,demarches:[]}});
     ['icsNorm','icsSplitNom','icsNormTel','icsTelephone','icsDemarche','icsIdentite'].forEach(n=>vm.runInContext(section('function '+n+'(','\nfunction '),c));
     return (resume,desc)=>({...c.icsIdentite(resume,desc)});};
   const h=(nom,prenom,telephone)=>({msgType:'confirmation',nom,prenom,telephone});
   // 1 : le même numéro écrit en national et en international ne fait qu'un numéro
   assert.equal(lire([h('DU TEST','Alice','06 00 00 00 01'),h('DU TEST','Alice','+33 6 00 00 00 01'),h('DU TEST','Alice','0033600000001')])('DU TEST Alice','').telephone,'0600000001','ICS : 06… et +33 6… = même numéro');
   // 2 : deux découpages de l'historique pour le même résumé → aucun choisi, aucun téléphone repris, dans les deux ordres
   const deux=[h('DU TEST','ALICE','0600000001'),h('DU','TEST ALICE','0600000002')];
   [deux,[...deux].reverse()].forEach(liste=>{const r=lire(liste)('DU TEST ALICE','');
     assert.deepEqual([r.nom,r.prenom,r.telephone,r.ambigu],['DU TEST ALICE','','',true],'ICS : découpage nom/prénom ambigu');});}
  // Reprise d'une fiche vers Messages (28/12/2026), données fictives : la démarche suit la fiche, y compris importée.
  {const c=vm.createContext({S:{demarches:[{id:1,nom:'Logement'}]}});vm.runInContext(section('function chargerDemarcheDeFiche(','\nfunction '),c);
   const lire=h=>{c.S.selectedDemarche='9';c.S.demarcheAutre='ancienne';c.chargerDemarcheDeFiche(h);return [c.S.selectedDemarche,c.S.demarcheAutre];};
   assert.deepEqual(lire({demarche:'Logement'}),['1',''],'reprise : fiche importée');
   assert.deepEqual(lire({selectedDemarche:'1',demarche:'x'}),['1',''],'reprise : identifiant');
   assert.deepEqual(lire({demarche:'Hors liste'}),['__autre__','Hors liste'],'reprise : hors liste');
   assert.deepEqual(lire({selectedDemarche:'__autre__',demarcheAutre:'Libre'}),['__autre__','Libre'],'reprise : Autre');
   assert.deepEqual(lire({}),['',''],'reprise : sans démarche, rien de repris du dossier précédent');}
  // AG-046 : journal de diagnostic, données fictives.
  {const m=new Map();let panne=false;const c=vm.createContext({localStorage:{getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>{if(panne)throw new Error('quota');m.set(k,v);}}});
   vm.runInContext(section('var _journalOnglet','\nfunction texteJournal('),c);
   const f=(civ,bloc)=>JSON.stringify([{msgType:'rdv',nom:'DU TEST',civilite:civ,demarche:'D'},...(bloc?[{msgType:'indispo',nom:'Indisponible'}]:[])]);
   const lignes=()=>JSON.parse(m.get('ess-journal')||'[]');
   c.journaliser('ess-michel-history',f('M.',true));c.journaliser('ess-michel-history',f('M.',true));
   assert.equal(lignes().length,1,'journal : pas de ligne sans changement');
   c.journaliser('ess-michel-history',f('',false));
   assert.deepEqual(lignes().map(e=>[e.e,e.n,e.b,e.c,e.d]),[['ouverture',1,1,1,1],['changement',1,0,0,1]],'journal : perte visible');
   c.journaliser('ess-cms','[]');assert.equal(lignes().length,2,'journal : historique seulement');
   assert(!m.get('ess-journal').includes('DU TEST'),'journal : aucun nom');
   panne=true;c.journaliser('ess-michel-history',f('M.',true));}
  // AG-046, amendement de Codex : une opération groupée annulée ne laisse aucune ligne intermédiaire.
  {const m=new Map(),K='ess-michel-history',c=vm.createContext({localStorage:{getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,v)},_versionLue:{},_ecrituresGroupees:0,cleSuivie:()=>true});
   vm.runInContext(section('var _journalOnglet','\nfunction texteJournal(')+'\n'+html.match(/^function noterVersion\(.*$/m)[0],c);
   const vide='[]',bloc=JSON.stringify([{msgType:'indispo'}]);
   c.noterVersion(K,vide);c._ecrituresGroupees=1;c.noterVersion(K,bloc);c.noterVersion(K,vide);c._ecrituresGroupees=0;c.journaliserFinOperation([K]);
   assert.deepEqual(JSON.parse(m.get('ess-journal')).map(e=>e.b),[0],'journal : état intermédiaire non noté');}
  // D1 (contradiction de Claude) : RDV importés sans message — vraie fonction importICSText, addHistory et tsParis simulés.
  {const ic=vm.createContext({Date,S:{history:[]},tsParis:()=>'2026-07-15T10:00:00+02:00',operationHistorique:fn=>{fn();return {ok:true};},addHistory:function(item){ic.S.history.unshift(item);return true;}});
   ['icsNorm','icsSplitNom','icsNormTel','icsTelephone','icsDemarche','icsIdentite','importICSText'].forEach(n=>vm.runInContext(section('function '+n+'(','\nfunction '),ic));   // 23/12 : l'import lit nom, téléphone et démarche par des fonctions dédiées
   assert.equal(ic.importICSText('BEGIN:VEVENT\r\nDTSTART:20260720T093000\r\nSUMMARY:FICTIF ICS\r\nLOCATION:A\r\nEND:VEVENT'),1);
   const imp=ic.S.history[0];assert.equal(imp.body,'');assert.equal(imp.msgType,'rdv');
   const plan=f('planning','',{body:''});   // import du planning : corps et date vides
   const avec=jeu.concat([imp,plan]),md=ctx.fichesMessagesModel(avec,'2026-07-01','2026-07-31','A');
   assert.equal(md.fiches.indexOf(imp),-1,'D1 : RDV importé hors des dossiers');assert.deepEqual({...md.canaux},{...m.canaux},'D1 : totaux et canaux inchangés par les imports');
   assert.equal(md.sansMessage,2,'D1 : import ICS (juillet) + planning (date inconnue)');assert.equal(md.nonMesurables,m.nonMesurables,'planning : plus compté « sans date lisible »');
   assert.equal(ctx.fichesMessagesModel(avec,'2026-08-01','2026-08-31','A').sansMessage,1,'août : seul le planning (date inconnue)');
   const rcD=vm.createContext({prep:md,wrap:nd('div'),el:nd,canaux:md.canaux});vm.runInContext(html.slice(deb,fin),rcD);
   assert.match(txt(rcD.wrap),/2 fiches sans message \(RDV importé du calendrier ou du planning\) : hors total\./,'D1 : écrit sous « Dossiers »');}
  const rendu=txt(rc.wrap)+'|'+txt(rc.kpiRow);assert.match(rendu,/Dossiers/);assert.match(rendu,/4\|Dossiers/);
  assert.doesNotMatch(rendu,/sans date de première préparation|depuis le 22\/10|Fiches préparées/);
  assert.match(rendu,/2 dossiers sans date lisible du dernier message/);
  const gd=html.indexOf('  var monthMap=prep.byMonth'),gf=html.indexOf('  wrap.appendChild(charts);',gd);
  rc.monthlyChart=(title,desc,months,map,series)=>{assert.equal(title,'Dossiers par mois du message');assert.match(desc,/dernier message enregistré/);assert.deepEqual([...months],['2026-07']);assert.equal(map,m.byMonth);assert.equal(series.length,3);return nd('div');};
  vm.runInContext(html.slice(gd,gf),rc);
  assert.match(section('function renderStats(){','  function groupByUsager('),/var prep=fichesMessagesModel\(S.history,rdv.start,rdv.today,S.statsCMS\)/,'raccordement réel de Statistiques');
}
console.log('Activité au dernier message : anciennes fiches, formats, filtres, totaux et graphique cohérents OK.');

/* AG-016 (A), étape 3 d'AG-013 : la date du jour est la date civile à Paris, quel que soit le fuseau de l'appareil. Horloge simulée. */
{
  const A=section('function parisDayStr(','function cmsKey(');
  const RealDate=Date;
  function horloge(iso){const fixe=new RealDate(iso).getTime();class D extends RealDate{constructor(...a){a.length?super(...a):super(fixe);}static now(){return fixe;}}return D;}
  function charger(iso){const c=vm.createContext({Date:horloge(iso),Intl,S:{relanceDelai:3}});vm.runInContext('function toLocalDateStr(d){return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");}\n'+A+section('function isDepasse(','\n}\n')+'\n}'+section('function prochainJourOuvre(','\n}\n')+'\n}'+section('function todayFR(','\n\n/* P07')+'\n',c);return c;}
  const cas=[['2026-11-01T23:30:00Z','2026-11-02'],['2026-11-01T22:59:59Z','2026-11-01'],['2026-12-31T23:00:00Z','2027-01-01'],['2026-12-31T22:59:00Z','2026-12-31'],
    ['2026-10-24T22:30:00Z','2026-10-25'],['2026-03-28T23:30:00Z','2026-03-29'],['2026-06-30T22:00:00Z','2026-07-01']];   // minuit, fin d'année, changements d'heure, 1er juillet (heatmap)
  for(const [iso,jour] of cas){const c=charger(iso);assert.equal(c.jourParis(),jour,iso);assert.equal(c.anneeParis(),Number(jour.slice(0,4)),iso);}
  const c=charger('2026-11-01T23:30:00Z');
  assert.equal(c.joursCivilsEntre('2026-10-24','2026-10-26'),2);   // à travers le changement d'heure du 25/10
  assert.equal(c.joursCivilsEntre('2026-12-31','2027-01-01'),1);
  assert(Number.isNaN(c.joursCivilsEntre('','2026-11-02')));
  // dépassement de relance compté au jour de Paris : demande du 29/10, délai 3, il est 00:30 le 02/11 à Paris → 4 jours, dépassé
  assert.equal(c.isDepasse({statut:'en_attente',dateDemande:'2026-10-29'}),true);
  assert.equal(charger('2026-11-01T22:30:00Z').isDepasse({statut:'en_attente',dateDemande:'2026-10-29'}),false);   // 23:30 le 01/11 : 3 jours
  assert.equal(c.isDepasse({statut:'en_attente',dateDemande:'pas une date'}),false);
  // plus aucune date du jour en UTC ni à l'heure de l'appareil ; seule exception : la conversion d'une date Excel
  const code=html.replace(/\/\*[\s\S]*?\*\//g,'');
  assert.equal((code.match(/toISOString\(\)\.slice\(0,10\)/g)||[]).length,0,'date du jour en UTC (excelDate retirée par AG-018 : plus aucune exception)');
  assert.equal((code.match(/toLocalDateStr\(new Date\(\)\)/g)||[]).length,0,'date du jour à l\'heure de l\'appareil');
  assert.equal((code.match(/new Date\(\)\.getFullYear\(\)|now\.getFullYear\(\)/g)||[]).length,0,'année à l\'heure de l\'appareil');
  assert.equal((code.match(/setHours\(0,0,0,0\)/g)||[]).length,0,'minuit de l\'appareil');
  assert(!/todayN/.test(code),'D1 : code mort de la pastille Historique retiré');
  // (A) suite, revue Codex de AG-016 : prochain jour ouvré, mandat, nom de sauvegarde, dernière connexion au jour de Paris
  assert.equal(charger('2026-11-01T23:30:00Z').prochainJourOuvre(),'2026-11-03');   // lundi 02/11 00:30 à Paris → mardi 03/11
  assert.equal(charger('2026-11-01T22:30:00Z').prochainJourOuvre(),'2026-11-02');   // dimanche 01/11 23:30 à Paris → lundi 02/11
  assert.equal(charger('2026-12-31T23:30:00Z').todayFR(),'1 janvier 2027');        // date du mandat : le 1er janvier à Paris
  const sv=vm.createContext({Date:horloge('2026-11-01T23:30:00Z'),Intl,S:{activeProfile:'p'},GH_BACKUP_DIR:'bk'});
  vm.runInContext(A+section('function ghBackupDir(','/* déclenche un backup'),sv);
  assert.equal(vm.runInContext('ghNowFile("p")',sv),'bk/p/backup-2026-11-02-0030.json');   // nom des sauvegardes en heure de Paris
  // écritures ts en français : heure de Paris quel que soit l'appareil, relues par le lecteur unique à l'instant exact
  const ecrit=vm.runInContext('new Date().toLocaleString("fr-FR",{timeZone:"Europe/Paris"})',charger('2026-11-02T12:00:00Z'));
  assert.equal(ecrit,'02/11/2026 13:00:00');
  assert.equal(charger('2026-11-02T12:00:00Z').lireTs(ecrit).instant,Date.UTC(2026,10,2,12));
  assert.equal((code.match(/new Date\(\)\.toLocaleString\('fr-FR'\)/g)||[]).length,0,'écriture ts à l\'heure de l\'appareil');
  assert(/'ess-'\+id\+'-lastLogin',new Date\(\)\.toLocaleDateString\('fr-FR',\{timeZone:'Europe\/Paris'\}\)/.test(code),'dernière connexion à l\'heure de l\'appareil');
}
console.log('Date du jour à Paris OK.');

/* AG-016 (B) : un seul lecteur de ts, texte français ET ISO avec fuseau ; même jour à Paris pour un même instant. */
{
  const c=vm.createContext({Date,Intl});
  vm.runInContext(section('function parisDayStr(','function cmsKey(')+section('function timeAgo(','var _toastId'),c);
  // [instant UTC, texte français tel qu'écrit en France, jour de Paris attendu]
  const cas=[['2026-11-01T23:30:00.000Z','02/11/2026 00:30:00','2026-11-02'],['2026-11-01T22:59:00.000Z','01/11/2026 23:59:00','2026-11-01'],
    ['2026-12-31T23:05:00.000Z','01/01/2027 00:05:00','2027-01-01'],['2026-09-30T22:10:00.000Z','01/10/2026 00:10:00','2026-10-01'],
    ['2026-10-25T00:30:00.000Z','25/10/2026 02:30:00','2026-10-25'],['2026-10-25T01:30:00.000Z','25/10/2026 02:30:00','2026-10-25'],   // heure répétée au passage à l'heure d'hiver
    ['2026-03-29T01:30:00.000Z','29/03/2026 03:30:00','2026-03-29']];
  for(const [iso,fr,jour] of cas){
    const a=c.lireTs(iso),b=c.lireTs(fr),z=c.lireTs(iso.replace('.000Z','+00:00'));
    assert.equal(a.jour,jour,iso);assert.equal(b.jour,jour,fr);assert.equal(z.jour,jour);assert.equal(a.instant,Date.parse(iso));
    if(iso!=='2026-10-25T00:30:00.000Z')assert.equal(b.instant,a.instant,fr);   // l'heure répétée est ambiguë en texte : une des deux seulement
    assert.equal(c.afficherTs(fr),fr);   // texte français : affiché tel quel
    assert.equal(c.lireTs(c.afficherTs(iso)).jour,jour);   // ISO affiché en heure de Paris, relu au même jour
    if(iso!=='2026-10-25T00:30:00.000Z')assert.equal(c.afficherTs(iso),fr,'ISO affiché comme le texte français du même instant');
  }
  assert.equal(c.lireTs('01/11/2026, 10:00:00').jour,'2026-11-01');   // séparateur virgule de certains navigateurs
  assert.equal(c.lireTs('01/11/2026').instant,null);assert.equal(c.lireTs('01/11/2026').jour,'2026-11-01');
  for(const x of ['',null,undefined,'x','2026-11-01','2026-11-01T10:00:00','2026-02-31T10:00:00Z',{},[]])assert.equal(c.lireTs(x),null,String(x));   // ISO sans fuseau ou impossible : illisible
  assert.equal(c.afficherTs(''),'');assert.equal(c.afficherTs('x'),'x');
  // timeAgo : même résultat pour l'ISO et le texte français d'un même instant
  const R=Date,f=R.parse('2026-11-02T09:00:00Z');class D extends R{constructor(...a){a.length?super(...a):super(f);}static now(){return f;}}
  const t=vm.createContext({Date:D,Intl});vm.runInContext(section('function parisDayStr(','function cmsKey(')+section('function timeAgo(','var _toastId'),t);
  assert.equal(t.timeAgo('02/11/2026 09:30:00'),'il y a 30 min');assert.equal(t.timeAgo('2026-11-02T08:30:00.000Z'),'il y a 30 min');assert.equal(t.timeAgo('02/11/2026'),'');
  // plus aucun lecteur de ts en dehors de lireTs / afficherTs
  const code=html.replace(/\/\*[\s\S]*?\*\//g,'');
  assert.equal((code.match(/\(\\d\{2\}\)\\\/\(\\d\{2\}\)\\\/\(\\d\{4\}\)/g)||[]).length,1,'motif JJ/MM/AAAA hors de lireTs');
  assert(!/return\[h\.ts,|\(h\.ts\|\|'Date non renseignée'\)|\+\(h\.ts\|\|""\)|'Message envoyé le '\+h\.ts/.test(code),'ts affiché ou exporté sans afficherTs (Historique, mandats, CSV)');
}
console.log('Lecteur de ts OK.');

/* AG-016 (C), étape 3 d'AG-013 : ts des nouvelles fiches en ISO avec le décalage de Paris (Q1). Horloge simulée, vrais lireTs/afficherTs. */
{
  const A=section('function parisDayStr(','function cmsKey(');
  const c=vm.createContext({Date,Intl});vm.runInContext(A,c);
  const cas=[['2026-12-31T23:30:00Z','2027-01-01T00:30:00+01:00','01/01/2027 00:30:00'],   // nouvelle année à Paris
    ['2026-11-01T23:30:00Z','2026-11-02T00:30:00+01:00','02/11/2026 00:30:00'],             // minuit
    ['2026-07-01T10:00:00Z','2026-07-01T12:00:00+02:00','01/07/2026 12:00:00'],             // heure d'été
    ['2026-10-25T00:30:00Z','2026-10-25T02:30:00+02:00','25/10/2026 02:30:00'],             // 02:30, première occurrence
    ['2026-10-25T01:30:00Z','2026-10-25T02:30:00+01:00','25/10/2026 02:30:00'],             // 02:30, seconde occurrence : distinguée
    ['2026-03-29T01:30:00Z','2026-03-29T03:30:00+02:00','29/03/2026 03:30:00'],             // passage à l'heure d'été
    ['2026-02-28T23:59:59.900Z','2026-03-01T00:59:59+01:00','01/03/2026 00:59:59']];        // fin de mois, millisecondes tronquées
  for(const [iso,attendu,fr] of cas){
    const t=new Date(iso).getTime(),ts=c.tsParis(new Date(t));
    assert.equal(ts,attendu,iso);
    const lu=c.lireTs(ts);assert.equal(lu.instant,Math.floor(t/1000)*1000,'instant relu '+iso);assert.equal(lu.jour,c.parisDayStr(new Date(t)),'jour relu '+iso);
    assert.equal(c.afficherTs(ts),fr,'affiché et exporté en français '+iso);
    // transition (Codex) : une page antérieure à (B) lit le début de la chaîne → date et mois de Paris
    assert.equal(ts.slice(0,10),lu.jour,'ancien lecteur slice(0,10) '+iso);assert.equal(ts.substring(0,7),lu.jour.slice(0,7),'ancien lecteur substring(0,7) '+iso);
  }
  // sans argument : l'instant courant
  const avant=Math.floor(Date.now()/1000)*1000,lu=c.lireTs(c.tsParis()),apres=Date.now();assert(lu.instant>=avant&&lu.instant<=apres);
  // écrivains : les cinq écritures d'historique en ISO ; le ts distinct des mandats reste en texte français (contrat non étendu)
  const code=html.replace(/\/\*[\s\S]*?\*\//g,'');
  assert.equal((code.match(/ts:tsParis\(\)/g)||[]).length,5,'écritures ts de l\'historique');
  assert.equal((code.match(/ts:new Date\(\)\.toLocaleString/g)||[]).length,1,'seul le mandat garde un ts français');
  assert(/date:todayFR\(\),ts:new Date\(\)\.toLocaleString\('fr-FR',\{timeZone:'Europe\/Paris'\}\)/.test(code),'mandat inchangé');
}
console.log('ts ISO avec décalage de Paris OK.');

/* 06/11/2026 : prochain créneau libre proposé quand une orientation est préparée dans Messages (mêmes heures libres que
   les Statistiques et l'Agenda). Horloge injectée ; données fictives. */
{
  assert.equal(typeof ctx.prochainCreneauLibre,'function');
  const now=new Date('2026-11-06T09:45:00Z');   // 06/11/2026, 10:45 à Paris
  const perm=(id,commune,date,extra)=>Object.assign({id,commune,exceptDate:date,debut:'09:30',fin:'16:30'},extra);
  const rdvf=(id,date,heure,commune,statut,extra)=>Object.assign({id,date,heure,commune,statut:statut||'confirme',msgType:'confirmation',nom:'FICTIF '+id,prenom:'X'},extra);
  const perms=[perm(1,'Marmande','2026-11-02'),perm(2,'Marmande','2026-11-06'),perm(3,'Marmande','2026-11-09'),perm(4,'Fumel','2026-11-07'),perm(5,'Marmande','2026-11-08',{archived:true})];
  const hist=[rdvf('a','2026-11-06','11:30','Marmande'),rdvf('b','2026-11-06','13:30','Marmande','lapin'),rdvf('c','2026-11-09','09:30','Marmande','excuse')];
  const avant=JSON.stringify({hist,perms});
  // Aujourd'hui : 09:30 et 10:30 sont passées, 11:30 prise, 12:30 jamais proposée, 13:30 libérée le jour même (non réattribuable) → 14:30.
  assert.deepEqual({...ctx.prochainCreneauLibre('Marmande',hist,perms,now)},{date:'2026-11-06',heure:'14:30',commune:'Marmande'});
  assert.equal(ctx.prochainCreneauLibre('marmande ',hist,perms,now).heure,'14:30','CMS comparé par cmsKey');
  assert.equal(ctx.prochainCreneauLibre('Marmande',hist,perms.slice().reverse(),now).date,'2026-11-06','journées rangées dans le désordre : la plus proche d\'abord');
  // Journée du jour pleine → journée suivante ouverte ; la place libérée (excusé) d'un jour futur est proposée.
  const plein=hist.concat(['14:30','15:30'].map((h,i)=>rdvf('p'+i,'2026-11-06',h,'Marmande')));
  assert.deepEqual({...ctx.prochainCreneauLibre('Marmande',plein,perms,now)},{date:'2026-11-09',heure:'09:30',commune:'Marmande'},'excusé d\'un jour futur : réutilisable');
  // Le soir : plus aucune heure à venir aujourd'hui.
  assert.equal(ctx.prochainCreneauLibre('Marmande',hist,perms,new Date('2026-11-06T16:00:00Z')).date,'2026-11-09');
  // Autre CMS, journée archivée, journée passée ignorées ; aucun créneau → null ; CMS vide → null.
  assert.equal(ctx.prochainCreneauLibre('Fumel',hist,perms,now).date,'2026-11-07');
  assert.equal(ctx.prochainCreneauLibre('Agen',hist,perms,now),null);
  // 30/12 (AG-047) : « Reporter » déplace la fiche d'origine ; source recontrôlée (retour Codex R2 et R3).
  {const fiche={id:7,nom:'DU TEST',prenom:'Alice',date:'2026-11-06',heure:'09:30',commune:'Marmande',statut:'excuse',excuseMotif:'x',notes:'n'};
   const bac={S:{activeProfile:'michel',history:[]},cmsKey:v=>String(v||'').trim().toLowerCase(),estLibere:v=>['excuse','annule','lapin'].includes(v)};
   vm.createContext(bac);vm.runInContext(section('function appliquerReport(','\nfunction addHistory('),bac);
   const rep={owner:'michel',id:7,date:'2026-11-06',heure:'09:30',commune:'Marmande',nom:'DU TEST',prenom:'Alice'};
   const vers={nom:'du test',prenom:'Alice',date:'2026-11-09',heure:'10:30',commune:'Marmande'};
   const essai=(hist,item)=>{bac.S.history=hist.map(h=>({...h}));return bac.appliquerReport(item||vers,rep);};
   assert.equal(essai([fiche],{...vers,prenom:'Bob'}).etat,'autre');assert.equal(bac.S.history[0].date,'2026-11-06','autre personne : rien ne bouge');
   assert.equal(essai([{...fiche,prenom:'Bob'}]).etat,'changee','source modifiée : rien ne bouge');assert.equal(bac.S.history[0].date,'2026-11-06');
   assert.equal(essai([{...fiche,heure:'11:30'}]).etat,'changee','source déjà déplacée');
   const ailleurs={...fiche,id:8,date:'2026-11-09',heure:'10:30'};
   assert.equal(essai([{...ailleurs,statut:'confirme'},fiche]).etat,'occupee','doublon actif à l’arrivée : source gardée');
   const r=essai([{...ailleurs,statut:'annule'},fiche]);
   assert.equal(r.etat,'deplacee');assert.equal(r.cible,bac.S.history[1],'la cible est la source, pas la fiche annulée du même créneau');
   assert.deepEqual([r.cible.id,r.cible.date,r.cible.heure,r.cible.statut,r.cible.excuseMotif,r.cible.notes],[7,'2026-11-09','10:30','en_attente',undefined,'n']);}
  // 30/12 : CMS d'une orientation — la Structure prime sur la commune de la personne.
  {const bac={};vm.createContext(bac);vm.runInContext(section('function secteurDOrientation(','\nfunction prochainCreneauLibre('),bac);
   const n=v=>String(v||'').toLowerCase().trim(),secteurs=['Agen Montanou','Agen Louis Vivent','Fumel'],lv={nom:'Agen Louis Vivent'};
   const f=(commune,communeBenef,cms)=>bac.secteurDOrientation({commune,communeBenef},cms,secteurs,n);
   assert.equal(f('CMS Agen Louis Vivent','Agen',lv),'Agen Louis Vivent','Structure avant commune de la personne');
   assert.equal(f('Agen Louis Vivent','Agen',lv),'Agen Louis Vivent');
   assert.equal(f('','Fumel',undefined),'Fumel','sans Structure : commune de la personne');
   assert.equal(f('Fumel','Agen',{nom:'Fumel'}),'Fumel');
   assert.equal(f('Inconnue','Nulle',undefined),undefined);}
  // 30/12 : « Créneau libre suivant » — strictement après le créneau affiché, puis la journée d'après, puis rien.
  {const s1=ctx.prochainCreneauLibre('Marmande',hist,perms,now,{date:'2026-11-06',heure:'14:30'});
   assert(s1&&s1.date+' '+s1.heure>'2026-11-06 14:30','suivant : après le créneau affiché');
   assert.equal(ctx.prochainCreneauLibre('Marmande',hist,perms,now,{date:'2026-11-06',heure:'23:00'}).date,'2026-11-09','suivant : journée d’après');
   assert.equal(ctx.prochainCreneauLibre('Marmande',hist,perms,now,{date:'2026-11-09',heure:'23:00'}),null,'suivant : plus rien');
   assert.equal(ctx.prochainCreneauLibre('Marmande',hist,perms,now,{date:'2026-01-01',heure:''}).heure,'14:30','suivant : date passée, on repart de maintenant');}
  assert.equal(ctx.prochainCreneauLibre('',hist,perms,now),null);
  assert.equal(ctx.prochainCreneauLibre('Marmande',hist,perms.filter(p=>p.exceptDate!=='2026-11-09'&&p.exceptDate!=='2026-11-06'),now),null,'seules une journée passée et une archivée');
  assert.equal(JSON.stringify({hist,perms}),avant,'lecture seule');
  // Raccordement réel : « Préparer le message » vide la date et l'heure du dossier précédent et propose le créneau.
  const prep=html.slice(html.indexOf("S.msgType='sans_appel';"),html.indexOf('},"Préparer le message");'));
  assert.match(prep,/var proposition=prochainCreneauLibre\(S\.commune,S\.history,S\.permanences\|\|\[\],new Date\(\)\);/);
  assert.match(prep,/S\.date=proposition\?proposition\.date:'';S\.heure=proposition\?proposition\.heure:'';/);
}
console.log('Prochain créneau libre proposé à la préparation d\'une orientation OK.');
