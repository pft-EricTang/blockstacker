/* 模擬 Switch 手把 bridge — Phone-as-Switch-controller for the Block games.
 * The phone opens pad.html; this script (on the computer) pairs with it by a short code over
 * Supabase Realtime and turns each button into the game's own keyboard keys.
 * Button layout follows 魔法氣泡 特趣思 (Puyo Puyo Tetris) on Switch:
 *   Sideways Joy-Con (PPT): stick ←→ move · ↓ soft drop · ↑ hard drop · right/top button rotate right · bottom/left rotate left · SL/SR hold · +/− pause
 *   L / R / ZL / ZR hold · + pause/start. X = this game's ultimate (extra, not in PPT).
 */
(function(){
'use strict';
if(window.PadBridge)return;
const CFG={url:'https://nqkvrpvadfqpyjqbkvxv.supabase.co',key:'sb_publishable_gT1l6dx42Am44wLbEU71bA_JcPGr0ZT'};
const QR_SRC='https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js';
// Switch button -> [game key, held?]. held keys (move / soft drop) use refcounts so D-pad + stick don't fight.
const MAP={DL:['a',1],DR:['d',1],DD:['s',1],DU:['w',0],SL:['a',1],SR:['d',1],SD:['s',1],SU:['w',0],
  A:['p',0],B:['l',0],X:['p',0],Y:['l',0],L:[' ',0],R:[' ',0],ZL:[' ',0],ZR:[' ',0],HOME:['q',0]}; // sideways Joy-Con: all four face buttons rotate (PPT)
const ALPH='ABCDEFGHJKMNPQRSTUVWXYZ23456789';
let opts={},code='',sb=null,ch=null,phoneId=null,lastRx=0,wd=0,ui=null,status='off';
const down={};            // button -> true while held
const cnt={};             // held game key -> refcount
const fire=(type,key)=>window.dispatchEvent(new KeyboardEvent(type,{key,bubbles:true,cancelable:true}));
function blurInput(){const a=document.activeElement;if(a&&/INPUT|TEXTAREA|SELECT/.test(a.tagName))a.blur()}
function press(b,d){
  if(b==='PLUS'){if(d){blurInput();if(typeof opts.onPlus==='function')opts.onPlus();else{fire('keydown','Escape');fire('keyup','Escape');fire('keydown','Enter');fire('keyup','Enter')}}return}
  const m=MAP[b];if(!m)return;
  if(!!down[b]===!!d)return;          // ignore duplicates
  down[b]=!!d;const[k,held]=m;
  if(d)blurInput();
  if(held){const n=cnt[k]||0;
    if(d){cnt[k]=n+1;if(n===0)fire('keydown',k)}
    else{cnt[k]=Math.max(0,n-1);if(n===1)fire('keyup',k)}}
  else fire(d?'keydown':'keyup',k);
}
function releaseAll(){Object.keys(down).forEach(b=>{if(down[b])press(b,0)})}
function reconcile(list){ // phone's periodic list of held buttons: drop anything we think is held but isn't
  const set=new Set(Array.isArray(list)?list:[]);
  Object.keys(down).forEach(b=>{if(down[b]&&!set.has(b))press(b,0)});
}
function setStatus(s){status=s;paint()}
function mkCode(){let c='';const r=crypto.getRandomValues(new Uint8Array(4));for(const x of r)c+=ALPH[x%ALPH.length];return c}
function padUrl(){const u=new URL('pad.html',location.href);u.search='';u.hash='';u.searchParams.set('c',code);return u.toString()}
function connect(){
  if(ch||!window.supabase)return;
  try{code=sessionStorage.getItem('pf_padcode')||''}catch(e){}
  if(!/^[A-Z0-9]{4}$/.test(code)){code=mkCode();try{sessionStorage.setItem('pf_padcode',code)}catch(e){}}
  sb=sb||window.supabase.createClient(CFG.url,CFG.key,{realtime:{params:{eventsPerSecond:60}}});
  ch=sb.channel('bspad-'+code,{config:{broadcast:{self:false,ack:false}}});
  ch.on('broadcast',{event:'p'},({payload:m})=>{if(!m||other(m.id))return;onPhone(m.id);press(String(m.b),m.d?1:0)});
  ch.on('broadcast',{event:'st'},({payload:m})=>{if(!m||other(m.id))return;onPhone(m.id);reconcile(m.h)});
  ch.on('broadcast',{event:'hi'},({payload:m})=>{if(!m||other(m.id))return;onPhone(m.id);send('ok',{id:m.id})});
  ch.on('broadcast',{event:'bye'},({payload:m})=>{if(m&&m.id&&phoneId&&m.id!==phoneId)return;releaseAll();phoneId=null;setStatus('wait')});
  ch.subscribe(s=>{if(s==='SUBSCRIBED'){setStatus(phoneId?'on':'wait');send('ok',{})}else if(s==='CHANNEL_ERROR'||s==='TIMED_OUT')setStatus('err')});
  clearInterval(wd);wd=setInterval(()=>{if(phoneId&&Date.now()-lastRx>5000){releaseAll();phoneId=null;setStatus('wait')}},1000);
  setStatus('wait');
}
function send(event,payload){try{ch&&ch.send({type:'broadcast',event,payload}).catch(()=>{})}catch(e){}}
// one phone per game window: a second phone on the same code is told it's busy and ignored
function other(id){if(phoneId&&id&&id!==phoneId&&Date.now()-lastRx<5000){send('busy',{id});return true}return false}
function onPhone(id){lastRx=Date.now();if(phoneId!==id){const first=!phoneId;phoneId=id||'x';setStatus('on');if(first)toast('🎮 手把已連線 Controller connected')}}
function newCode(){releaseAll();try{ch&&sb.removeChannel(ch)}catch(e){}ch=null;phoneId=null;try{sessionStorage.removeItem('pf_padcode')}catch(e){}connect();if(ui&&ui.m.classList.contains('on'))openModal()}

/* ---------------- UI ---------------- */
const CSS=`
.pbCard{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:0 0 16px;padding:12px 16px;border-radius:12px;color:#fff;background:linear-gradient(135deg,#e60012,#ff4554);border:1px solid #ff7a85;font-weight:800;cursor:pointer;font-family:system-ui,"Noto Sans TC",sans-serif;text-align:left;width:100%;box-sizing:border-box}
body.playing .pbCard{display:none!important}
.pbCard small{font-weight:500;opacity:.92}.pbCard .go{background:#fff;color:#b0000e;padding:7px 14px;border-radius:999px;white-space:nowrap;font-size:13px}
.pbCard .st{display:inline-block;margin-top:4px;font-size:12px;padding:2px 9px;border-radius:999px;background:#0003}
.pbCard .st.on{background:#16a34a}
#pbM{position:fixed;inset:0;z-index:9999;display:none;align-items:center;justify-content:center;background:#000a;padding:14px;font-family:system-ui,"Noto Sans TC",sans-serif}
#pbM.on{display:flex}
#pbM .bx{position:relative;width:min(560px,100%);max-height:94vh;overflow:auto;background:#1a1f2e;color:#e8ecf5;border:1px solid #2b3247;border-radius:14px;padding:18px 18px 16px;box-sizing:border-box}
#pbM h3{margin:0 34px 4px 0;font-size:18px}#pbM h3 small{display:block;font-size:13px;color:#8b93a9;font-weight:500}
#pbM .x{position:absolute;top:10px;right:10px;width:30px;height:30px;border-radius:50%;border:0;background:#ffffff1a;color:#fff;font:700 16px/30px system-ui;cursor:pointer}
#pbM .row{display:flex;gap:16px;align-items:center;flex-wrap:wrap;margin:12px 0}
#pbM .qr{width:170px;height:170px;background:#fff;border-radius:10px;display:flex;align-items:center;justify-content:center;color:#333;font-size:12px;text-align:center;flex:none}
#pbM .qr img,#pbM .qr svg{width:156px;height:156px}
#pbM .code{font:800 34px/1 ui-monospace,Menlo,monospace;letter-spacing:.18em;color:#ffc857}
#pbM .lnk{display:flex;gap:6px;margin-top:8px}#pbM .lnk input{flex:1;min-width:0;font-size:12px;background:#10131c;color:#e8ecf5;border:1px solid #2b3247;border-radius:8px;padding:6px 8px}
#pbM button.s{background:#2b3247;color:#fff;border:1px solid #3b4460;border-radius:8px;padding:6px 10px;cursor:pointer;font:600 12px system-ui}
#pbM .stt{font-size:13px;margin-top:8px}#pbM .stt b.on{color:#4ade80}#pbM .stt b.w{color:#ffc857}#pbM .stt b.e{color:#f87171}
#pbM table{width:100%;border-collapse:collapse;font-size:13px;margin-top:6px}#pbM td{border-top:1px solid #2b3247;padding:5px 4px;vertical-align:top}
#pbM td:first-child{white-space:nowrap;font-weight:700;color:#ffc857;width:1%}#pbM td small{color:#8b93a9}
#pbM .tip{font-size:12px;color:#aab4c8;margin-top:10px;line-height:1.5}
.pbToast{position:fixed;left:50%;top:14px;transform:translateX(-50%);z-index:9999;background:#16a34a;color:#fff;padding:8px 16px;border-radius:999px;font:700 14px system-ui,"Noto Sans TC",sans-serif;box-shadow:0 4px 14px #0006;transition:opacity .4s;pointer-events:none}
`;
const ROWS=[
 ['搖桿 ← →','左右移動','Stick left / right: move'],
 ['搖桿 ↓','軟降（加速落下）','Stick down: soft drop'],
 ['搖桿 ↑','硬降（直接落地）','Stick up: hard drop'],
 ['右邊 / 上面的鍵','向右轉（順時針）','Right or top button: rotate right'],
 ['下面 / 左邊的鍵','向左轉（逆時針）','Bottom or left button: rotate left'],
 ['SL / SR','HOLD 暫存方塊','Hold piece'],
 ['− 或 ＋','開始 / 暫停','Start / pause'],
 ['⌂ 或 ◻ 小鍵','大招（本遊戲額外功能，魔法氣泡沒有）','Home / capture button: ultimate (extra in this game only)']
];
function esc(s){return String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))}
function stText(){return status==='on'?['on','✅ 手機已連線，可以開始玩','Phone connected — ready to play']:status==='err'?['e','⚠️ 連線失敗，請重新整理再試','Connection failed — reload and try again']:['w','⏳ 等待手機連線…','Waiting for the phone…']}
function paint(){
  if(!ui)return;const[c,zh,en]=stText();
  ui.card.querySelector('.st').className='st'+(status==='on'?' on':'');
  ui.card.querySelector('.st').textContent=status==='off'?'點這裡配對 Tap to pair':(zh+' · '+en);
  const s=ui.m.querySelector('.stt');if(s)s.innerHTML='<b class="'+c+'">'+esc(zh)+'</b><br><small>'+esc(en)+'</small>';
}
let qrLoading=null;
function loadQR(){if(window.qrcode)return Promise.resolve();if(qrLoading)return qrLoading;
  qrLoading=new Promise((ok,no)=>{const s=document.createElement('script');s.src=QR_SRC;s.onload=ok;s.onerror=no;document.head.appendChild(s)});return qrLoading}
function drawQR(){const box=ui.m.querySelector('.qr');const url=padUrl();
  loadQR().then(()=>{const q=window.qrcode(0,'M');q.addData(url);q.make();box.innerHTML=q.createSvgTag({cellSize:4,margin:2,scalable:true})})
  .catch(()=>{box.textContent='QR 載入失敗，請用下方連結或代碼 QR failed — use the link or code'})}
function openModal(){
  connect();const url=padUrl();
  ui.m.querySelector('.bx').innerHTML='<button class="x" aria-label="close">✕</button>'+
   '<h3>🎮 模擬 Switch 手把<small>手機變成一支橫握的 Joy-Con（按鍵照「魔法氣泡 特趣思」）Your phone becomes one sideways Joy-Con (Puyo Puyo Tetris layout)</small></h3>'+
   '<div class="row"><div class="qr">QR 載入中… Loading…</div><div style="flex:1;min-width:200px">'+
   '<div style="font-size:13px">① 用手機掃 QR 碼<br><small style="color:#8b93a9">Scan the QR code with your phone</small></div>'+
   '<div style="font-size:13px;margin-top:8px">② 或在手機打開連結，輸入代碼<br><small style="color:#8b93a9">Or open the link on your phone and enter the code</small></div>'+
   '<div class="code" style="margin-top:6px">'+esc(code)+'</div>'+
   '<div class="lnk"><input readonly value="'+esc(url)+'"><button class="s" data-a="copy">複製 Copy</button></div>'+
   '<div class="stt"></div></div></div>'+
   '<b style="font-size:14px">按鍵對照 Button map</b><table>'+ROWS.map(r=>'<tr><td>'+esc(r[0])+'</td><td>'+esc(r[1])+'<br><small>'+esc(r[2])+'</small></td></tr>').join('')+'</table>'+
   '<div class="tip">💡 手機請橫放，像比賽時一樣單手橫握一支 Joy-Con；手把畫面上按「? 說明」可以看按鍵。關掉這個視窗不會斷線。<br>Hold the phone sideways like one Joy-Con; tap “? 說明” on the controller for the button map. Closing this window keeps the connection.<br>'+
   '💡 兩人同一台電腦練習：開兩個瀏覽器視窗左右並排（用多人連線進同一房間），每個視窗各配對一支手機。<br>Two players, one computer: open two browser windows side by side (join the same room), and pair one phone to each window.</div>'+
   '<div style="margin-top:10px;text-align:right"><button class="s" data-a="new">換一組代碼 New code</button></div>';
  ui.m.classList.add('on');paint();drawQR();
}
function closeModal(){ui.m.classList.remove('on')}
function toast(t){const d=document.createElement('div');d.className='pbToast';d.textContent=t;document.body.appendChild(d);setTimeout(()=>{d.style.opacity='0'},1800);setTimeout(()=>d.remove(),2400)}
function mount(where,pos,o){
  if(ui)return;opts=o||{};
  const st=document.createElement('style');st.textContent=CSS;document.head.appendChild(st);
  const card=document.createElement('button');card.type='button';card.className='pbCard';
  card.innerHTML='<span>🎮 新功能 New！<b>模擬 Switch 手把 Phone as Switch controller</b><br><small>手機變成一支橫握 Joy-Con、按鍵照「魔法氣泡 特趣思」，在電腦畫面上練習尾牙比賽<br>Your phone becomes one sideways Joy-Con with Puyo Puyo Tetris buttons and play on this screen.</small><br><span class="st"></span></span><span class="go">配對 Pair ➜</span>';
  if(where&&where.parentNode){if(pos==='before')where.parentNode.insertBefore(card,where);else where.parentNode.insertBefore(card,where.nextSibling)}
  else document.body.insertBefore(card,document.body.firstChild);
  const m=document.createElement('div');m.id='pbM';m.innerHTML='<div class="bx"></div>';document.body.appendChild(m);
  ui={card,m};
  card.addEventListener('click',openModal);
  m.addEventListener('click',e=>{if(e.target===m)return closeModal();const b=e.target.closest('button');if(!b)return;
    if(b.classList.contains('x'))closeModal();
    else if(b.dataset.a==='copy'){const i=m.querySelector('.lnk input');i.select();try{navigator.clipboard.writeText(i.value)}catch(x){document.execCommand('copy')}b.textContent='已複製 Copied'}
    else if(b.dataset.a==='new')newCode()});
  m.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape')closeModal()});m.addEventListener('keyup',e=>e.stopPropagation());
  // reconnect automatically if this tab was already paired before a refresh
  try{if(sessionStorage.getItem('pf_padcode'))connect()}catch(e){}
  paint();
}
window.PadBridge={mount,press,releaseAll,_state:()=>({code,status,phoneId,down:Object.assign({},down),cnt:Object.assign({},cnt)})};
})();
