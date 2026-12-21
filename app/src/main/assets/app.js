let loggedIn=false;
function login(){const u=document.getElementById('user').value,p=document.getElementById('pass').value;if(!u||!p){loginResult(false,'Enter username and password');return}document.getElementById('loginmsg').textContent='Connecting to router…';M920.login(u,p)}
function loginResult(ok,msg){loggedIn=!!ok;document.getElementById('loginmsg').textContent=msg;if(ok){document.getElementById('loginPage').hidden=true;document.getElementById('appPage').hidden=false;refresh()}}
function logout(){loggedIn=false;document.getElementById('appPage').hidden=true;document.getElementById('loginPage').hidden=false;document.getElementById('pass').value=''}
function showTab(id,btn){document.querySelectorAll('.screen').forEach(x=>x.classList.remove('active'));document.getElementById(id).classList.add('active');document.querySelectorAll('.tab').forEach(x=>x.classList.remove('active'));btn.classList.add('active')}
function refresh(){if(!loggedIn)return;set('lastupdate','Reading modem data…');M920.refresh()}
function setBand(choice){if(!loggedIn)return;const msg=choice==='b1'?'Lock LTE to B1 (2100 MHz) only?':'Restore the original LTE band selection?';if(!confirm(msg))return;set('bandmsg','Sending band setting…');M920.setBandLock(choice)}
function bandResult(ok,msg){set('bandmsg',msg);set('bandlockstate',ok?'VERIFIED':'CHECK REQUIRED');refresh()}
function currentBandMask(){const t=document.getElementById('ltemask').textContent.trim().replace(/^0x/i,'');try{return BigInt('0x'+t)}catch(e){return 0n}}
function syncBandChecks(){const mask=currentBandMask();document.querySelectorAll('.lte-band').forEach(x=>{const bit=BigInt('0x'+x.value);x.checked=(mask&bit)!==0n})}
function applySelectedBands(){let mask=0n;document.querySelectorAll('.lte-band:checked').forEach(x=>mask|=BigInt('0x'+x.value));if(mask===0n){set('bandmsg','Select at least one band.');return}if(!confirm('Apply selected LTE bands? The modem may disconnect while searching again.'))return;set('bandmsg','Applying selected LTE bands…');M920.setBands(mask.toString(16))}
function applyB1B3(){if(!loggedIn)return;document.querySelectorAll('.lte-band').forEach(x=>x.checked=['1','4'].includes(x.value));applySelectedBands()}
function selectAllBands(){document.querySelectorAll('.lte-band').forEach(x=>x.checked=true)}
function restoreBands(){if(!confirm('Restore the original EC200T-EU LTE band mask?'))return;set('bandmsg','Restoring original supported LTE bands…');M920.setBands('1a0080800c5')}
function bandsResult(ok,msg){set('bandmsg',msg);set('bandlockstate',ok?'VERIFIED':'CHECK REQUIRED');refresh()}
function setMode(mode){if(!loggedIn)return;const label=mode==='auto'?'Automatic network selection':mode==='2g'?'2G only':mode==='3g'?'3G only':'4G only';if(!confirm('Change network mode to '+label+'? The modem may disconnect briefly.'))return;set('modemsg','Applying '+label+'…');M920.setNetworkMode(mode)}
function modeResult(ok,msg){set('modemsg',(ok?'Mode setting verified: ':'Mode setting needs checking: ')+msg);refresh()}
function dataResult(ok,msg){
 set('raw',msg);
 if(!ok){set('lastupdate',msg);return}
 const n=(msg.match(/\+QNWINFO:[^\r\n]*/i)||[])[0]||'';
 const s=(msg.match(/\+CSQ:\s*(\d+)/i)||[])[1];
 const q=(msg.match(/\+QENG:\s*"servingcell"[^\r\n]*/i)||[])[0]||'';
 const techMatch=n.match(/\+QNWINFO:\s*"([^"]+)"/i);
 const operatorMatch=n.match(/\+QNWINFO:\s*"[^"]+"\s*,\s*"([^"]+)"/i);
 const bandMatch=n.match(/\+QNWINFO:\s*"[^"]+"\s*,\s*"[^"]+"\s*,\s*"([^"]+)"/i);
 const qParts=q.match(/\+QENG:\s*"servingcell",\s*"[^"]+",\s*"(?:WCDMA|LTE)",\s*([^\r\n]+)/i);
 const parts=qParts?qParts[1].split(',').map(v=>v.trim()):[];
 const technology=techMatch?techMatch[1]:'—';
 const band=bandMatch?bandMatch[1]:'—';
 const operator=operatorMatch?operatorMatch[1]:'—';
 // After the WCDMA/LTE field: MCC,MNC,LAC,CellID,EARFCN/UARFCN,band,PSC,RSCP,Ec/Io...
 set('nettype',technology);
 set('signal',s!==undefined?s+'/31':'—');
 if(s!==undefined){const csq=Number(s);const pct=Math.max(0,Math.min(100,Math.round(csq*100/31)));const quality=pct<30?'WEAK':pct<70?'FAIR':'GOOD';set('signalpct',pct+'%');set('signalquality',quality);const score=document.querySelector('.signal-score');if(score){score.classList.remove('weak','fair','good');score.classList.add(pct<30?'weak':pct<70?'fair':'good')}}else{set('signalpct','—%');set('signalquality','WAITING')}
 set('operator',operator);
 set('operator2',operator);
 set('band',band);
 set('band2',band);
 set('tech',technology);
 set('cell',parts.length>3?parts[3]:'—');
 set('arfcn',parts.length>4?parts[4]:'—');
 set('psc',parts.length>6?parts[6]:'—');
 set('rscp',parts.length>7?parts[7]+' dBm':'—');
 set('ecio',parts.length>8?parts[8]+' dB':'—');
 set('mode',technology);
 const modeValue=(msg.match(/\+QCFG:\s*"nwscanmode",\s*(\d+)/i)||[])[1];
 const modeLabel=modeValue==='0'?'AUTO':modeValue==='2'?'3G ONLY':modeValue==='3'?'4G ONLY':modeValue==='1'?'2G ONLY':'UNKNOWN';
 set('modemsg','Configured mode: '+modeLabel);
 document.querySelectorAll('.mode-btn').forEach(b=>b.classList.toggle('active',b.textContent.trim().startsWith(modeLabel==='3G ONLY'?'3G':modeLabel==='4G ONLY'?'4G':'AUTO')));
 set('reg',q?'Registered':'—');
 const mask=(msg.match(/\+QCFG:\s*"band",\s*([^,\r\n]+),\s*([^\r\n]+)/i)||[]);
 const scan=(msg.match(/\+QCFG:\s*"nwscanmode",\s*(\d+)/i)||[])[1];
 const domain=(msg.match(/\+QCFG:\s*"servicedomain",\s*(\d+)/i)||[])[1];
 set('ltemask',mask[2]||'—');set('scanmode',scan===undefined?'—':scan);set('servicedomain',domain===undefined?'—':domain);syncBandChecks();
 set('lastupdate','Updated · Pull down to refresh manually');
}
function set(id,v){const e=document.getElementById(id);if(e)e.textContent=v}
let startY=0;
document.addEventListener('touchstart',e=>{if(window.scrollY===0)startY=e.touches[0].clientY},{passive:true});
document.addEventListener('touchend',e=>{const dy=e.changedTouches[0].clientY-startY;if(startY&&dy>85&&loggedIn)refresh();startY=0},{passive:true});
