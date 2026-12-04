(function(){'use strict';
const DB='aqvero-cricket-history',STORE='auctions',LIMIT=10;
function openDB(){return new Promise((resolve,reject)=>{const q=indexedDB.open(DB,1);q.onupgradeneeded=()=>{const d=q.result;if(!d.objectStoreNames.contains(STORE)){const s=d.createObjectStore(STORE,{keyPath:'id'});s.createIndex('savedAt','savedAt')}};q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error)})}
async function all(){const d=await openDB();return new Promise((resolve,reject)=>{const q=d.transaction(STORE).objectStore(STORE).getAll();q.onsuccess=()=>resolve(q.result.sort((a,b)=>b.savedAt-a.savedAt));q.onerror=()=>reject(q.error)})}
async function save(record){if(!record||!record.id)return;const d=await openDB();await new Promise((resolve,reject)=>{const tx=d.transaction(STORE,'readwrite');tx.objectStore(STORE).put({...record,savedAt:Date.now()});tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error)});const rows=await all();const keep=rows.slice(0,LIMIT).map(x=>x.id);await new Promise((resolve,reject)=>{const tx=d.transaction(STORE,'readwrite'),s=tx.objectStore(STORE);rows.forEach(x=>{if(!keep.includes(x.id))s.delete(x.id)});tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error)});return rows.length}
function esc(v){return String(v??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))}
function money(n){return '₹'+(Number(n)||0).toLocaleString('en-IN')}
function render(container,rows){
 if(!rows.length){container.innerHTML='<p class="muted">No completed auctions saved on this device yet.</p>';return}
 container.innerHTML=rows.map(x=>{
  const teams=Array.isArray(x.teams)&&x.teams.length?x.teams:[{name:x.teamName,emoji:x.teamEmoji,squad:x.squad||[],spent:x.spent,remaining:x.remaining,fines:x.fines}];
  const squadsHtml=teams.map(t=>{
   const players=(t.squad||[]).map(p=>'<div><span>'+esc(p.name||p.player?.name||'Player')+'</span><b>'+money(p.price)+'</b></div>').join('')||'<p>No player details saved.</p>';
   return '<section style="padding:8px 0;border-bottom:1px solid #2b3e59"><b>'+esc(t.emoji||'🏏')+' '+esc(t.name||'Team')+'</b><p class="muted">Spent: '+money(t.spent)+' · Purse left: '+money(t.remaining)+' · Fines: '+money(t.fines)+'</p><div class="history-players">'+players+'</div></section>';
  }).join('');
  const leaderboardHtml=Array.isArray(x.careerPoints)&&x.careerPoints.length?x.careerPoints.map((t,i)=>{
   const captain=t.captain?.name||'',vice=t.vice?.name||'';
   const players=(t.players||[]).map(p=>{
    const points=p.complete?Number(p.weightedPoints||0).toLocaleString()+' pts':p.basePoints===null||p.basePoints===undefined?'Stats missing':(p.reason||'Incomplete')+' · '+Number(p.basePoints).toLocaleString()+' pts';
    return '<div><span>'+esc(p.name)+(p.role?' · '+esc(p.role)+' ×'+esc(p.multiplier):'')+'</span><b>'+esc(points)+'</b></div>';
   }).join('');
   return '<section style="padding:8px 0;border-bottom:1px solid #2b3e59"><div><span><b>'+(i+1)+'. '+esc(t.emoji||'🏏')+' '+esc(t.name)+'</b> · '+(t.known||0)+'/'+(t.total||0)+' players complete</span><b>'+Number(t.points||0).toLocaleString()+' pts</b></div><p class="muted">'+(captain?'Captain: '+esc(captain)+' (2×) · ':'')+(vice?'Vice-captain: '+esc(vice)+' (1.5×)':'')+(t.complete?'':' · Multipliers pending')+'</p><div class="history-players">'+players+'</div></section>';
  }).join(''):(x.teams||[]).map((t,i)=>'<div><span>'+(i+1)+'. '+esc(t.emoji||'🏏')+' '+esc(t.name)+' · score unavailable</span><b>—</b></div>').join('')||'<p>Leaderboard has not been saved for this auction yet.</p>';
  return '<article class="history-card"><div class="history-head"><div><b>'+esc(x.roomName||x.mode||'Cricket Auction')+'</b><p>'+esc(x.format||'Format not set')+' · '+esc(x.completionStatus||'Completed')+' · '+new Date(x.completedAt||x.savedAt).toLocaleString()+'</p></div><span>'+esc(x.teamEmoji||'🏏')+' '+esc(x.teamName||'My team')+'</span></div><div class="history-meta">Your squad: '+((x.squad||[]).length)+' · Spent: '+money(x.spent)+' · Purse left: '+money(x.remaining)+'</div><details><summary>View all team squads & purchase prices ('+teams.length+' teams)</summary><div class="history-players">'+squadsHtml+'</div></details><details><summary>View room leaderboard & player points</summary><div class="history-players">'+leaderboardHtml+'</div></details></article>';
 }).join('');
}
function exportXlsx(rows){
 if(!window.XLSX){alert('Excel export library did not load. Check your internet connection and retry.');return}
 if(!rows.length){alert('There is no auction history to export yet.');return}
 const summary=[],squads=[],roomTeams=[],bids=[],careerLeaderboard=[],playerPoints=[];
 rows.forEach((a,i)=>{
  const auction=i+1,date=new Date(a.completedAt||a.savedAt).toLocaleString();
  summary.push({Auction:auction,Date:date,Room:a.roomName||'',Format:a.format||'',Team:a.teamName||'',TeamKey:a.teamId||a.teamName||'',TeamEmoji:a.teamEmoji||'🏏',Mode:a.mode||'',Players:(a.squad||[]).length,Spent:a.spent||0,'Purse Remaining':a.remaining||0,Fines:a.fines||0});
  const teams=Array.isArray(a.teams)&&a.teams.length?a.teams:[{name:a.teamName||'',remaining:a.remaining||0,spent:a.spent||0,fines:a.fines||0,squad:a.squad||[]}];
  teams.forEach(t=>{
   roomTeams.push({Auction:auction,Team:t.name||'',TeamKey:t.user_id||t.name||'',TeamEmoji:t.emoji||'🏏',Spent:t.spent||0,'Purse Remaining':t.remaining||0,Fines:t.fines||0,Players:(t.squad||[]).length});
   (t.squad||[]).forEach(p=>squads.push({Auction:auction,Team:t.name||'',TeamKey:t.user_id||t.name||'',TeamEmoji:t.emoji||'🏏',Player:p.name||p.player?.name||'',Country:p.country||p.player?.country||'',Role:p.role||p.player?.role||'',Category:p.category||p.player?.category||'',Price:p.price||0}));
  });
  (a.bidHistory||[]).forEach(b=>bids.push({Auction:auction,Team:b.team||'',Bid:b.amount||0,Fine:b.fine||0,Time:b.at||''}));
  (a.careerPoints||[]).forEach((t,rank)=>{
   careerLeaderboard.push({Auction:auction,Rank:rank+1,Team:t.name||'',TeamKey:t.teamId||t.name||'',TeamEmoji:t.emoji||'🏏',Points:t.points||0,KnownPlayers:t.known||0,TotalPlayers:t.total||0,Complete:!!t.complete,Captain:t.captain?.name||'',ViceCaptain:t.vice?.name||''});
   (t.players||[]).forEach(p=>playerPoints.push({Auction:auction,Team:t.name||'',TeamKey:t.teamId||t.name||'',TeamEmoji:t.emoji||'🏏',Player:p.name||'',Country:p.country||'',BasePoints:p.basePoints??'',Role:p.role||'',Multiplier:p.multiplier??1,WeightedPoints:p.weightedPoints??'',Complete:!!p.complete,Reason:p.reason||''}));
  });
 });
 const wb=XLSX.utils.book_new();
 [['Auction Summary',summary],['Room Teams',roomTeams],['Squads',squads],['Bid History',bids],['Career Leaderboard',careerLeaderboard],['Player Points',playerPoints]].forEach(([name,data])=>XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(data),name));
 XLSX.writeFile(wb,'AQVERO-Cricket-Auction-History.xlsx');
}
async function importXlsx(file){
 if(!window.XLSX)throw new Error('Excel library did not load.');
 const wb=XLSX.read(await file.arrayBuffer(),{type:'array'});
 const read=name=>wb.Sheets[name]?XLSX.utils.sheet_to_json(wb.Sheets[name]):[];
 const summary=read('Auction Summary'),squads=read('Squads'),teams=read('Room Teams'),bids=read('Bid History'),career=read('Career Leaderboard'),playerPoints=read('Player Points');
 if(!summary.length)throw new Error('This workbook has no Auction Summary sheet.');
 const bool=value=>value===true||String(value).toLowerCase()==='true';
 const records=summary.map((a,i)=>{
  const key=a.Auction??i+1;
  const squadRows=squads.filter(p=>String(p.Auction)===String(key));
  const buildSquad=(team,teamKey)=>squadRows.filter(p=>String(p.TeamKey||p.Team||'')===String(teamKey||team||'')).map(p=>({name:String(p.Player||'Player'),country:String(p.Country||''),role:String(p.Role||''),category:String(p.Category||''),price:Number(p.Price)||0}));
  const teamRows=teams.filter(t=>String(t.Auction)===String(key)).map(t=>({name:String(t.Team||''),user_id:String(t.TeamKey||''),emoji:String(t.TeamEmoji||'🏏'),remaining:Number(t['Purse Remaining'])||0,spent:Number(t.Spent)||0,fines:Number(t.Fines)||0,squad:buildSquad(t.Team,t.TeamKey||t.Team)}));
  const mySquad=buildSquad(a.Team,a.TeamKey||a.Team);
  const bidRows=bids.filter(x=>String(x.Auction)===String(key)).map(x=>({team:String(x.Team||''),amount:Number(x.Bid)||0,fine:Number(x.Fine)||0,at:x.Time||''}));
  const careerRows=career.filter(x=>String(x.Auction)===String(key)).sort((x,y)=>(Number(x.Rank)||0)-(Number(y.Rank)||0)).map(t=>{
   const players=playerPoints.filter(p=>String(p.Auction)===String(key)&&String(p.TeamKey||p.Team||'')===String(t.TeamKey||t.Team||'')).map(p=>({name:String(p.Player||'Player'),country:String(p.Country||''),basePoints:p.BasePoints===''?null:Number(p.BasePoints),role:String(p.Role||''),multiplier:Number(p.Multiplier)||1,weightedPoints:p.WeightedPoints===''?null:Number(p.WeightedPoints),complete:bool(p.Complete),reason:String(p.Reason||'')}));
   return {name:String(t.Team||''),teamId:String(t.TeamKey||''),emoji:String(t.TeamEmoji||'🏏'),points:Number(t.Points)||0,known:Number(t.KnownPlayers)||0,total:Number(t.TotalPlayers)||players.length,complete:bool(t.Complete),captain:players.find(p=>p.name===String(t.Captain||''))||null,vice:players.find(p=>p.name===String(t.ViceCaptain||''))||null,players,missing:players.filter(p=>!p.complete).map(p=>p.name)};
  });
  const date=Date.parse(a.Date);
  return {id:'import-'+Date.now()+'-'+i,completedAt:Number.isFinite(date)?date:Date.now(),mode:String(a.Mode||'Imported'),roomName:String(a.Room||'Imported auction'),format:String(a.Format||''),teamName:String(a.Team||'Imported team'),teamId:String(a.TeamKey||''),teamEmoji:String(a.TeamEmoji||'🏏'),squad:mySquad,spent:Number(a.Spent)||0,remaining:Number(a['Purse Remaining'])||0,fines:Number(a.Fines)||0,teams:teamRows,bidHistory:bidRows,careerPoints:careerRows};
 });
 for(const record of records.reverse())await save(record);
 return records.length;
}
window.AQCricketHistory={all,save,render,exportXlsx,importXlsx,LIMIT};
})();