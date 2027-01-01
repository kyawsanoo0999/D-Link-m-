let loggedIn=false;
let pollTimer=null;
function resumeResult(ok,msg){loggedIn=!!ok;document.getElementById('loginmsg').textContent=msg;if(ok){document.getElementById('loginPage').hidden=true;document.getElementById('appPage').hidden=false;refresh();startLivePolling()}}
function startLivePolling(){if(pollTimer)clearInterval(pollTimer);pollTimer=setInterval(()=>{if(loggedIn)M920.refresh()},2500)}
function login(){const u=document.getElementById('user').value,p=document.getElementById('pass').value;if(!u||!p){loginResult(false,'Enter username and password');return}document.getElementById('loginmsg').textContent='Connecting to router…';M920.login(u,p)}
function loginResult(ok,msg){loggedIn=!!ok;document.getElementById('loginmsg').textContent=msg;if(ok){document.getElementById('loginPage').hidden=true;document.getElementById('appPage').hidden=false;refresh();startLivePolling()}}
function logout(){if(pollTimer)clearInterval(pollTimer);pollTimer=null;M920.logout();loggedIn=false;document.getElementById('appPage').hidden=true;document.getElementById('loginPage').hidden=false;document.getElementById('pass').value=''}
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
 const line=(re)=>((msg.match(re)||[])[0]||'');
 const n=line(/\+QNWINFO:[^\r\n]*/i);
 const csqLine=line(/\+CSQ:[^\r\n]*/i);
 const q=line(/\+QENG:\s*"servingcell"[^\r\n]*/i);
 const ca=line(/\+QCAINFO:[^\r\n]*/i);
 const maskLine=line(/\+QCFG:\s*"band"[^\r\n]*/i);
 const scanLine=line(/\+QCFG:\s*"nwscanmode"[^\r\n]*/i);
 const techMatch=n.match(/\+QNWINFO:\s*"([^"]+)"/i);
 const operatorMatch=n.match(/\+QNWINFO:\s*"[^"]+"\s*,\s*"([^"]+)"/i);
 const bandMatch=n.match(/\+QNWINFO:\s*"[^"]+"\s*,\s*"[^"]+"\s*,\s*"([^"]+)"/i);
 const tech=techMatch?techMatch[1]:'—';
 const operator=operatorMatch?operatorMatch[1]:((qParts[4]==='414'&&qParts[5]==='09')?'MPT':(qParts[4]==='414'&&qParts[5]==='01'?'MPT':(qParts[4]==='414'&&qParts[5]==='05'?'Ooredoo':(qParts[4]==='414'&&qParts[5]==='06'?'Mytel':'—')));
 const qParts=q?q.substring(q.indexOf(':')+1).split(',').map(v=>v.trim().replace(/^"|"$/g,'')):[];
 const rat=(qParts[2]||'').toUpperCase();
 let activeBand=bandMatch?bandMatch[1]:'—',cell='—',pci='—',tac='—',earfcn='—',dlbw='—',ulbw='—',rsrp='—',rsrq='—',rssi='—',sinr='—',tx='—';
 if(rat==='LTE' && qParts.length>=18){
   // LTE QENG: servingcell,state,LTE,FDD/TDD,MCC,MNC,CellID,PCI,EARFCN,Band,ULBW,DLBW,TAC,RSRP,RSRQ,RSSI,SINR,CQI,TxPower
   cell=qParts[6]||'—';pci=qParts[7]||'—';earfcn=qParts[8]||'—';
   activeBand='B'+(qParts[9]||'—');ulbw=qParts[10]||'—';dlbw=qParts[11]||'—';tac=qParts[12]||'—';
   rsrp=qParts[13]||'—';rsrq=qParts[14]||'—';rssi=qParts[15]||'—';sinr=qParts[16]||'—';tx='—';
 } else if(rat==='WCDMA'){
   cell=qParts[6]||'—';earfcn=qParts[7]||'—';pci=qParts[8]||'—';rssi=qParts[9]||'—';
 }
 const csq=(csqLine.match(/\+CSQ:\s*(\d+)/i)||[])[1];
 const rssiCsq=csq!==undefined&&Number(csq)!==99?(-113+2*Number(csq))+' dBm':'—';
 set('nettype',tech||rat||'—');set('tech',tech);set('operator',operator);set('operator2',operator);
 set('band',activeBand);set('band2',activeBand);set('activeband',activeBand);set('radioBand',activeBand);set('radioMode',rat==='LTE'?'LTE Connection':rat+' Connection');set('cell',cell);set('pci',pci);set('tac',tac);set('arfcn',earfcn);
 set('rsrp',rsrp==='—'?'—':rsrp+' dBm');set('rsrq',rsrq==='—'?'—':rsrq+' dB');set('sinr',sinr==='—'?'—':sinr+' dB');set('rssi',rssi==='—'?rssiCsq:rssi+' dBm');set('txpower',tx==='—'?'—':tx+' dBm');set('dlbw',dlbw==='—'?'—':dlbw);set('ulbw',ulbw==='—'?'—':ulbw);
 const maskMatch=maskLine.match(/\+QCFG:\s*"band"\s*,\s*([^,]+)\s*,\s*([^,\s]+)/i);
 const mask=maskMatch?maskMatch[2]:'—';
 const maskNum=(()=>{try{return BigInt(mask.trim().toLowerCase().startsWith('0x')?mask.trim():('0x'+BigInt(mask.trim()).toString(16)))}catch(e){return 0n}})();
 const bandBits=[['B1',1n],['B3',4n],['B7',64n],['B8',128n],['B20',524288n],['B28',134217728n],['B38',BigInt('0x200000000')],['B40',BigInt('0x800000000')],['B41',BigInt('0x1000000000')]];
 const configured=bandBits.filter(x=>(maskNum&x[1])!==0n).map(x=>x[0]).join(' + ')||'—';
 set('ltemask',mask);set('configuredbands',configured);set('configuredbands2',configured);set('configuredbandsNetwork',configured);
 set('caState',ca?ca.replace(/.*\+QCAINFO:\s*/i,'').trim():'Not reported');set('caState2',ca?'Active / reported':'Not active / not reported');
 set('scanmode',(scanLine.match(/,\s*(\d+)/)||[])[1]||'—');
 const modeValue=(scanLine.match(/,\s*(\d+)/)||[])[1];
 const modeLabel=modeValue==='0'?'AUTO':modeValue==='3'?'4G ONLY':modeValue==='2'?'3G ONLY':modeValue==='1'?'2G ONLY':'UNKNOWN';
 set('mode',modeLabel);set('modemsg','Configured mode: '+modeLabel);
 const state=(qParts[1]||'').toUpperCase();
 const regLabel=state==='NOCONN'?'LTE cell detected · Idle':state==='CONNECT'?'LTE data connected':q?'Cell status: '+state:'—';set('reg',regLabel);set('regNetwork',regLabel);set('tech',rat||'—');set('operator2',operator);set('nettype',rat||'—');
 const bars=document.getElementById('signalbars');
 const ring=document.querySelector('.gauge-ring');
 let quality='WAITING',pct=0;
 if(rat==='LTE'&&rsrp!=='—'){const v=Number(rsrp);pct=Math.max(0,Math.min(100,Math.round((v+125)*2)));quality=v>=-85?'EXCELLENT':v>=-95?'GOOD':v>=-105?'FAIR':'WEAK'}
 else if(csq!==undefined&&Number(csq)!==99){pct=Math.round(Number(csq)*100/31);quality=pct>=70?'GOOD':pct>=35?'FAIR':'WEAK'}
 set('signal',csq!==undefined?csq+'/31':'—');set('signalpct',pct+'%');set('signalquality',quality);
 const qualityOf=(v,good,excellent)=>v==='—'?'Waiting':(Number(v)>=excellent?'Excellent':Number(v)>=good?'Good':'Weak');
 const rsrpQ=qualityOf(rsrp,-100,-85),rsrqQ=qualityOf(rsrq,-15,-10),sinrQ=qualityOf(sinr,5,20);
 set('rsrpquality',rsrpQ);set('rsrqquality',rsrqQ);set('sinrquality',sinrQ);
 const width=(v,min,max)=>v==='—'?0:Math.max(0,Math.min(100,(Number(v)-min)*100/(max-min)));
 const bar=(id,w)=>{const e=document.getElementById(id);if(e)e.style.width=w+'%'};
 bar('rsrpbar',width(rsrp,-120,-70));bar('rsrqbar',width(rsrq,-20,-3));bar('sinrbar',width(sinr,-5,30));
 const score=document.querySelector('.signal-score');if(score){score.classList.remove('weak','fair','good');score.classList.add(quality==='WEAK'?'weak':quality==='FAIR'?'fair':'good')}
 if(ring){const hue=quality==='WEAK'?'#ff626b':quality==='FAIR'?'#ffd166':'#52e0b4';ring.style.background='conic-gradient(from 220deg, '+hue+' 0%, #a75bff '+pct+'%, #ffffff20 '+pct+'% 100%)'}
 if(bars){bars.classList.toggle('bars-weak',quality==='WEAK');bars.classList.toggle('bars-fair',quality==='FAIR');bars.classList.toggle('bars-good',quality==='GOOD'||quality==='EXCELLENT');[...bars.children].forEach((b,i)=>b.classList.toggle('lit',i<Math.ceil(pct/20)))}
 set('rscp',rssi==='—'?'—':rssi+' dBm');set('ecio','—');set('psc',pci);set('signalquality',quality);
 set('lastupdate','Updated · modem live readout');
}
function set(id,v){const e=document.getElementById(id);if(e)e.textContent=v}
let startY=0;
document.addEventListener('touchstart',e=>{if(window.scrollY===0)startY=e.touches[0].clientY},{passive:true});
document.addEventListener('touchend',e=>{const dy=e.changedTouches[0].clientY-startY;if(startY&&dy>85&&loggedIn)refresh();startY=0},{passive:true});
