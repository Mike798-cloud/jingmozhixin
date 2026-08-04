/* 《静默之心》证据链深化、存档、移动端与容错补丁 v3.0 */
(function(){
'use strict';
const KEY='jingmozhixin_patch_v3';
const LEGACY_KEY='jingmozhixin_patch_v2';
const defaultState={clues:[],priceParts:[],evidence:{priceRevision:false,roomAccess:false},page:'home',archiveUnlocked:false,ending:'',bookingSubmitted:false,wrongArchiveAttempts:0};
let state=loadState();

function q(s,r=document){return r.querySelector(s)}
function qa(s,r=document){return Array.from(r.querySelectorAll(s))}
function safeText(el,text){if(el)el.textContent=text}
function normalizeState(raw){
  const next=Object.assign({},defaultState,raw||{});
  next.evidence=Object.assign({},defaultState.evidence,(raw&&raw.evidence)||{});
  next.clues=Array.from(new Set((next.clues||[]).map(Number).filter(validClueId))).sort((a,b)=>a-b);
  next.priceParts=Array.from(new Set((next.priceParts||[]).filter(x=>x==='307'||x==='514')));
  next.wrongArchiveAttempts=Number(next.wrongArchiveAttempts)||0;
  if(!(next.evidence.priceRevision&&next.evidence.roomAccess)) next.clues=next.clues.filter(id=>id!==7);
  return next;
}
function loadState(){
  try{
    const current=localStorage.getItem(KEY);
    if(current)return normalizeState(JSON.parse(current));
    const legacy=localStorage.getItem(LEGACY_KEY);
    if(legacy){const migrated=normalizeState(JSON.parse(legacy));migrated.clues=migrated.clues.filter(id=>id!==7);return migrated;}
  }catch(e){}
  return normalizeState({});
}
function saveState(){try{localStorage.setItem(KEY,JSON.stringify(state));}catch(e){}}
function validClueId(id){return Number.isInteger(Number(id))&&Number(id)>=1&&Number(id)<=7}
function clueSet(){return new Set(state.clues.map(Number).filter(validClueId))}
function status(host,msg,type=''){
  if(!host)return null;
  let el=q('.jmx-inline-status',host);
  if(!el){el=document.createElement('div');el.className='jmx-inline-status';host.appendChild(el);}
  el.className='jmx-inline-status '+type;el.textContent=msg;return el;
}
function syncGameState(){
  try{if(typeof gameState!=='undefined'&&gameState.cluesFound){gameState.cluesFound.clear();state.clues.forEach(id=>gameState.cluesFound.add(Number(id)));}}catch(e){}
  safeText(q('#clue-found'),String(state.clues.length));
}
function clueInfo(id){
  const override={
    1:['轮播照片时间标记','第三张宣传照其实来自旧监控存档，录制时间为3月7日晚。'],
    3:['两处异常价格','307与514分别被写入两个无关服务项目。它们是异常值，但仅凭价格本身还不能判断数字含义。'],
    7:['证据链闭合','价格版本记录与307门禁缓存指向同一个日期；它与更早的照片时间构成两组按先后排列的月日信息。']
  };
  if(override[id])return override[id];
  const fallback={2:['被删除的员工信息','林默并非普通离职，任职年限也可能用于排除干扰数字。'],4:['评价中的姓名异常','评价对咨询师的称呼与人员信息存在值得核对之处。'],5:['夜间房间记录','307房间在非营业时段持续亮灯，公开用途与实际使用冲突。'],6:['患者编号0482','0482属于病例编号体系，不是日期。']};
  try{if(typeof clues!=='undefined'&&clues[id])return [clues[id].desc,clues[id].text];}catch(e){}
  return fallback[id]||['未知线索',''];
}
function showClueModal(id){
  const info=clueInfo(id);safeText(q('#clue-modal-desc'),info[0]);safeText(q('#clue-modal-text'),info[1]);q('#clue-modal')?.classList.add('active');
}
function addClue(id,show=true){
  id=Number(id);if(!validClueId(id))return false;
  const set=clueSet();
  if(set.has(id)){if(show)openDrawer();return false;}
  if(id===7&&!canSynthesize()){status(q('#jmx-drawer-body'),'证据链尚未闭合：先找到价格备案版本和307门禁缓存。','error');openDrawer();return false;}
  set.add(id);state.clues=Array.from(set).sort((a,b)=>a-b);saveState();syncGameState();renderDrawer();renderEvidenceLaunches();if(show)showClueModal(id);return true;
}
window.findClue=function(id){if(Number(id)===3){openDrawer();return;}addClue(Number(id),true);};

function buildTools(){
  if(q('.jmx-investigation-bar'))return;
  const bar=document.createElement('div');bar.className='jmx-investigation-bar';bar.innerHTML='<button class="jmx-tool-btn" id="jmx-open-board" type="button">调查记录</button><button class="jmx-tool-btn" id="jmx-open-archive" type="button">档案入口</button>';
  q('header')?.insertAdjacentElement('afterend',bar);q('#jmx-open-board').onclick=openDrawer;q('#jmx-open-archive').onclick=()=>window.showPage('archive');
  const overlay=document.createElement('div');overlay.className='jmx-overlay';overlay.onclick=closeDrawer;document.body.appendChild(overlay);
  const drawer=document.createElement('aside');drawer.className='jmx-drawer';drawer.setAttribute('aria-label','调查记录');drawer.innerHTML='<div class="jmx-drawer-head"><h3>调查记录与交叉核对</h3><button class="jmx-close" type="button" aria-label="关闭">×</button></div><div class="jmx-drawer-body" id="jmx-drawer-body"></div>';document.body.appendChild(drawer);q('.jmx-close',drawer).onclick=closeDrawer;
  buildEvidenceModal();renderDrawer();
}
function openDrawer(){q('.jmx-drawer')?.classList.add('open');q('.jmx-overlay')?.classList.add('show');renderDrawer();}
function closeDrawer(){q('.jmx-drawer')?.classList.remove('open');q('.jmx-overlay')?.classList.remove('show');}
function escapeHtml(v){return String(v).replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]));}
function canSynthesize(){const set=clueSet();return [1,2,3,4,5,6].every(n=>set.has(n))&&state.evidence.priceRevision&&state.evidence.roomAccess;}
function synthesisHint(){
  const parts=[];
  if(!['307','514'].every(x=>state.priceParts.includes(x)))parts.push('先分别记录两处异常价格');
  else if(!state.evidence.priceRevision)parts.push('在服务页查看价格备案历史');
  if(!clueSet().has(5))parts.push('确认307房间的夜间异常');
  else if(!state.evidence.roomAccess)parts.push('查看307门禁缓存');
  if(!clueSet().has(1))parts.push('核对第三张宣传照的录制时间');
  return parts.length?parts.join('；'):'证据来源已经齐全，可以执行综合核对。';
}
function renderDrawer(){
  const body=q('#jmx-drawer-body');if(!body)return;const set=clueSet();
  let html='<div class="jmx-progress">已确认 <strong>'+set.size+'/7</strong> 条调查记录。相同数字可能代表日期、房间、价格或病例编号，必须用独立记录互证。</div><div class="jmx-clue-grid">';
  for(let i=1;i<=7;i++){const info=clueInfo(i);html+='<div class="jmx-clue '+(set.has(i)?'found':'')+'"><b>'+(set.has(i)?'✓ ':'○ ')+'记录 '+i+'</b>'+(set.has(i)?escapeHtml(info[0]):(i===7?'等待证据综合':'尚未确认来源'))+'</div>';}
  html+='</div><div class="jmx-synthesis"><b>证据核对进度</b><div class="jmx-evidence-state '+(state.evidence.priceRevision?'done':'')+'">'+(state.evidence.priceRevision?'✓':'○')+' 价格备案版本记录</div><div class="jmx-evidence-state '+(state.evidence.roomAccess?'done':'')+'">'+(state.evidence.roomAccess?'✓':'○')+' 307门禁使用记录</div><p>'+escapeHtml(synthesisHint())+'</p><button class="jmx-synthesis-action" id="jmx-synthesize" type="button" '+(canSynthesize()?'':'disabled')+'>综合证据并形成第7条记录</button></div><button class="jmx-reset" id="jmx-reset" type="button">清空调查进度并重新体验</button>';
  body.innerHTML=html;q('#jmx-reset').onclick=resetPatch;q('#jmx-synthesize').onclick=()=>{closeDrawer();addClue(7,true);};
}
function resetPatch(){if(!confirm('确定清空线索、档案和结局记录吗？'))return;try{localStorage.removeItem(KEY);localStorage.removeItem(LEGACY_KEY);}catch(e){}location.reload();}

function patchPrices(){
  qa('.price').forEach(el=>{const txt=el.textContent.replace(/\s/g,'');if(!txt.includes('307')&&!txt.includes('514'))return;const part=txt.includes('307')?'307':'514';
    el.onclick=function(){if(!state.priceParts.includes(part)){state.priceParts.push(part);saveState();}renderPriceMarks();renderEvidenceLaunches();if(['307','514'].every(x=>state.priceParts.includes(x))){addClue(3,true);status(q('#page-services'),'两处异常价格已经记录。它们仍只是价格值，请继续检查页面下方的备案历史。','success');}else status(q('#page-services'),'已记录 '+part+'。单个数字不足以形成结论，请继续寻找另一处异常价格。');};
    el.setAttribute('tabindex','0');el.setAttribute('role','button');el.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();el.click();}};
  });renderPriceMarks();
}
function renderPriceMarks(){qa('.price').forEach(el=>{const txt=el.textContent.replace(/\s/g,'');const part=txt.includes('307')?'307':txt.includes('514')?'514':'';if(!part)return;let mark=q('.jmx-price-mark',el);if(!mark){mark=document.createElement('span');mark.className='jmx-price-mark';el.appendChild(mark);}const found=state.priceParts.includes(part);mark.classList.toggle('found',found);mark.textContent=found?'已记录':'待核对';});}
function patchRedactions(){qa('.redacted').forEach(el=>{el.setAttribute('tabindex','0');el.setAttribute('role','button');const reveal=()=>{el.classList.add('jmx-revealed');addClue(2,true);};el.onclick=reveal;el.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();reveal();}};});}
function patchHotspot(){const h=q('.hidden-hotspot');if(!h)return;h.setAttribute('tabindex','0');h.setAttribute('role','button');h.setAttribute('aria-label','查看旧宣传照的录制时间');h.title='照片边缘似乎叠着一段旧录像时间';h.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();h.click();}};}

function installEvidencePanels(){
  const services=q('#page-services'),table=q('.service-table',services||document);
  if(services&&table&&!q('#jmx-price-launch')){const box=document.createElement('div');box.id='jmx-price-launch';box.className='jmx-evidence-launch';box.innerHTML='<div><b>价格备案历史</b><span>公开价目表保留了一个未清理的版本入口。</span></div><button type="button">查看版本记录</button>';table.insertAdjacentElement('afterend',box);q('button',box).onclick=openPriceLog;}
  const reviews=q('#page-reviews'),grid=q('.reviews-grid',reviews||document);
  if(reviews&&grid&&!q('#jmx-room-launch')){const box=document.createElement('div');box.id='jmx-room-launch';box.className='jmx-evidence-launch';box.innerHTML='<div><b>307房间缓存</b><span>夜间留言与内部回访记录可以解锁门禁缓存。</span></div><button type="button">查看门禁记录</button>';grid.insertAdjacentElement('afterend',box);q('button',box).onclick=openRoomLog;}
  renderEvidenceLaunches();
}
function renderEvidenceLaunches(){
  const p=q('#jmx-price-launch'),r=q('#jmx-room-launch');
  if(p){const ready=['307','514'].every(x=>state.priceParts.includes(x)),btn=q('button',p);btn.disabled=!ready;btn.textContent=state.evidence.priceRevision?'已核对版本记录':ready?'查看版本记录':'先记录两处异常价格';p.classList.toggle('done',state.evidence.priceRevision);}
  if(r){const ready=clueSet().has(5),btn=q('button',r);btn.disabled=!ready;btn.textContent=state.evidence.roomAccess?'已核对门禁记录':ready?'查看门禁记录':'先确认307夜间异常';r.classList.toggle('done',state.evidence.roomAccess);}
  renderDrawer();
}
function buildEvidenceModal(){if(q('#jmx-evidence-modal'))return;const modal=document.createElement('div');modal.id='jmx-evidence-modal';modal.className='jmx-evidence-modal';modal.innerHTML='<div class="jmx-evidence-card" role="dialog" aria-modal="true" aria-labelledby="jmx-evidence-title"><button class="jmx-evidence-close" type="button" aria-label="关闭">×</button><div id="jmx-evidence-content"></div></div>';document.body.appendChild(modal);q('.jmx-evidence-close',modal).onclick=closeEvidenceModal;modal.onclick=e=>{if(e.target===modal)closeEvidenceModal();};}
function closeEvidenceModal(){q('#jmx-evidence-modal')?.classList.remove('show');}
function showEvidence(title,lead,rows,footer){const host=q('#jmx-evidence-content');if(!host)return;host.innerHTML='<div class="jmx-evidence-kicker">内部缓存 / 只读副本</div><h3 id="jmx-evidence-title">'+escapeHtml(title)+'</h3><p>'+escapeHtml(lead)+'</p><div class="jmx-record-table">'+rows.map(row=>'<div><span>'+escapeHtml(row[0])+'</span><strong>'+escapeHtml(row[1])+'</strong></div>').join('')+'</div><div class="jmx-record-note">'+escapeHtml(footer)+'</div>';q('#jmx-evidence-modal')?.classList.add('show');}
function openPriceLog(){
  if(!['307','514'].every(x=>state.priceParts.includes(x))){status(q('#page-services'),'备案入口仍被锁定：先分别点击并记录307和514。','error');return;}
  state.evidence.priceRevision=true;saveState();showEvidence('价格表版本变更记录','系统保留了发布前后的字段差异。价格只是被写入的结果，真正可核对的是修改时间。',[['版本号','PRC-2026-0514-B'],['修改时间','2026-05-14 21:37'],['个体咨询','500 → 307'],['危机干预','800 → 514'],['操作账号','LM-05（已停用）']],'两处异常数字在同一次深夜修改中写入；记录日期需要与其他独立系统互证。');renderEvidenceLaunches();
}
function openRoomLog(){
  if(!clueSet().has(5)){status(q('#page-reviews'),'门禁缓存尚不可访问：先确认307房间在夜间仍被使用。','error');return;}
  state.evidence.roomAccess=true;saveState();showEvidence('307房间门禁缓存','这份记录来自与价目表不同的系统，可用于验证某个日期是否只是巧合。',[['记录日期','2026-05-14'],['开门时间','22:11:08'],['关闭时间','22:19:42'],['房间','307（对外标注：设备间）'],['识别卡','LM-05'],['状态','异常时段访问']],'门禁日期与价格版本日期一致；两套系统的操作账号也相同。');renderEvidenceLaunches();
}
window.jmxOpenPriceLog=openPriceLog;window.jmxOpenRoomLog=openRoomLog;

const originalShowPage=window.showPage;
window.showPage=function(page){const target=q('#page-'+page);if(!target)return;try{originalShowPage(page);}catch(e){qa('.page-section').forEach(s=>s.classList.remove('active'));target.classList.add('active');window.scrollTo(0,0);}state.page=page;saveState();q('header nav')?.classList.remove('jmx-open');if(page==='archive')enhanceArchive();renderEvidenceLaunches();};
function mobileMenu(){const nav=q('header nav'),actions=q('.header-actions');if(!nav||!actions||q('.jmx-mobile-menu'))return;const b=document.createElement('button');b.className='jmx-mobile-menu';b.type='button';b.setAttribute('aria-label','展开导航');b.textContent='☰';b.onclick=()=>nav.classList.toggle('jmx-open');actions.insertAdjacentElement('afterend',b);}

function enhanceArchive(){
  const gate=q('#archive-gate');if(!gate||q('.jmx-archive-reason',gate))return;
  const box=document.createElement('div');box.className='jmx-archive-reason';box.innerHTML='<h4>进入前先完成三段证据核对</h4><p>选出较早日期的来源，并用两个相互独立的后台记录确认较晚日期。系统只核对证据来源，不代替你组合访问凭证。</p><div class="jmx-check-row jmx-check-three"><select id="jmx-date-a"><option value="">较早日期来源</option><option value="photo307">旧宣传照录制时间（03-07）</option><option value="five">林默任职5年</option><option value="patient">患者编号0482</option></select><select id="jmx-date-b"><option value="">较晚日期·记录一</option><option value="price514">价格版本修改时间（05-14）</option><option value="pricevalue">异常价格514本身</option><option value="roomnumber">房间号307</option></select><select id="jmx-date-c"><option value="">较晚日期·记录二</option><option value="room514">307门禁缓存日期（05-14）</option><option value="review">患者评价发布日期</option><option value="phone">页脚电话号码</option></select></div><button class="jmx-tool-btn" id="jmx-check-reason" type="button">核对证据链</button><div id="jmx-reason-result"></div>';
  gate.insertBefore(box,q('.archive-input',gate));
  q('#jmx-check-reason').onclick=()=>{const a=q('#jmx-date-a').value,b=q('#jmx-date-b').value,c=q('#jmx-date-c').value,host=q('#jmx-reason-result');if(!state.evidence.priceRevision||!state.evidence.roomAccess||!clueSet().has(7)){status(host,'尚缺少经过实际查看的后台记录，不能只凭下拉选项猜测。','error');return;}if(a==='photo307'&&b==='price514'&&c==='room514')status(host,'证据链成立：较晚日期被两套独立系统同时确认。请按调查发生先后，将两组月日写成六位访问凭证。','success');else status(host,'核对失败：价格数值、房间号和病例编号不能直接充当日期来源。','error');};
  const p=q('#archive-password');if(p){p.setAttribute('inputmode','numeric');p.setAttribute('autocomplete','off');p.setAttribute('aria-label','六位档案访问凭证');}
}
window.checkArchivePassword=function(){
  const gate=q('#archive-gate'),content=q('#archive-content'),input=q('#archive-password');if(!gate||!content||!input)return;
  const pwd=input.value.replace(/\D/g,'').slice(0,6);input.value=pwd;
  if(!clueSet().has(7)||!state.evidence.priceRevision||!state.evidence.roomAccess){status(gate,'访问被拒绝：请先在调查记录中完成第7条证据综合。','error');return;}
  if(pwd.length!==6){status(gate,'凭证应为六位数字，由两组“月日”按调查时间先后拼接。','error');return;}
  if(pwd==='307514'){gate.style.display='none';content.classList.add('active');state.archiveUnlocked=true;saveState();appendEndingChoice();status(content,'档案已解锁。建议先阅读全部时间记录，再决定证据如何处理。','success');}
  else{state.wrongArchiveAttempts+=1;saveState();let msg='凭证不正确：重新核对较早日期与较晚日期的先后顺序。';if(state.wrongArchiveAttempts>=2)msg='仍未通过：每组日期都应去掉分隔符并保留“月日”顺序；不要使用房间号或病例编号。';status(gate,msg,'error');}
};

window.doSearch=function(keyword){
  const host=q('#search-results');if(!host)return;const term=String(keyword||'').trim().toLowerCase();host.innerHTML='';if(!term){host.innerHTML='<div class="loading-text">请输入姓名、房间号、病例编号、价格备案或档案关键词</div>';return;}
  const data=[
    {title:'中心简介',desc:'成立时间、地址与公开业务说明。',page:'about',url:'/about'},
    {title:'咨询团队',desc:'张雅雯、林默与陈浩的公开履历。',page:'about',url:'/about'},
    {title:'服务价格备案',desc:'不同项目的定价记录，部分字段存在异常。',page:'services',url:'/services'},
    {title:'患者评价索引',desc:'来访者留言与被折叠的夜间记录。',page:'reviews',url:'/reviews'},
    {title:'预约与内部回访',desc:'调查代号和异常关键词可能触发内部值守记录。',page:'booking',url:'/booking'}
  ];
  if(/林默|档案|真相|307|0482/.test(term))data.push({title:'受限：林默私人档案',desc:'入口存在，但凭证必须由多处公开记录交叉推导。',page:'archive',url:'/archive',special:true});
  if(/价格|备案|514/.test(term))data.push({title:'缓存：价格表版本记录',desc:'需要先在服务页分别确认两处异常价格。',url:'/cache/price-history',action:openPriceLog,special:true});
  if(term.includes('307'))data.push({title:'缓存：307房间门禁记录',desc:'需要先通过留言或回访确认夜间使用异常。',url:'/cache/access-307',action:openRoomLog,special:true});
  if(term.includes('0482'))data.push({title:'患者编号索引',desc:'0482属于病例编号体系，不能直接当作日期。',page:'reviews',url:'/patients/0482'});
  const results=data.filter(r=>(r.title+' '+r.desc+' '+r.url).toLowerCase().includes(term)||r.title.startsWith('受限'));
  if(!results.length){host.innerHTML='<div class="no-results">未找到直接结果。可尝试“林默”“307”“0482”“价格备案”或“档案”。</div>';return;}
  results.forEach(r=>{const item=document.createElement('div');item.className='search-result-item '+(r.special?'special-review':'');item.tabIndex=0;item.innerHTML='<h4></h4><p></p><div class="url"></div>';safeText(q('h4',item),r.title);safeText(q('p',item),r.desc);safeText(q('.url',item),'jingxin.center'+r.url);item.onclick=()=>r.action?r.action():window.showPage(r.page);item.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();item.click();}};host.appendChild(item);});
};

window.submitBooking=function(){
  const form=q('.booking-form'),name=q('#book-name'),note=q('#book-note');if(!form||!name||!note)return;const alias=name.value.trim(),memo=note.value.trim();if(!alias){status(form,'请输入调查代号；本游戏不需要填写真实姓名。','error');name.focus();return;}
  if(/林默|真相|307|夜间|灯/.test(memo)){state.bookingSubmitted=true;saveState();status(form,'系统拦截了内部关键词，并返回一条值守摘要：307房间在非营业时段仍有门禁活动。详细缓存需在患者心声页或搜索中查看。','success');addClue(5,true);}
  else{state.bookingSubmitted=true;saveState();status(form,'普通预约已模拟提交。这里是虚构页面，不会发送姓名、电话或日期。');}
  renderEvidenceLaunches();
};
function bookingPrivacy(){const name=q('#book-name'),phone=q('#book-phone');if(name){name.placeholder='输入调查代号（无需真实姓名）';safeText(name.closest('.form-group')?.querySelector('label'),'调查代号');}if(phone){phone.placeholder='可留空，不会发送';safeText(phone.closest('.form-group')?.querySelector('label'),'回访编号（选填）');}}

function appendEndingChoice(){const content=q('#archive-content');if(!content||q('.jmx-ending-box',content))return;const box=document.createElement('div');box.className='jmx-ending-box';box.innerHTML='<h4>证据处理决定</h4><p>真相已经明确，但公开方式会影响受害者隐私与证据效力。该选择不改变核心真相，只展示不同后续。</p><div class="jmx-ending-actions"><button type="button" data-ending="preserve">先保全证据，再联系警方</button><button type="button" data-ending="publish">立即公开全部档案</button></div><div class="jmx-ending-result" id="jmx-ending-result"></div>';content.appendChild(box);qa('button[data-ending]',box).forEach(btn=>btn.onclick=()=>chooseEnding(btn.dataset.ending));if(state.ending)chooseEnding(state.ending,false);}
function chooseEnding(kind,save=true){const result=q('#jmx-ending-result');if(!result)return;state.ending=kind;if(save)saveState();result.classList.add('show');result.innerHTML=kind==='preserve'?'<b>结局：证据链</b><br>你制作只读副本、记录网页时间戳并联系魏警官。公开被延后，但关键证据和患者隐私得到保护，调查进入正式程序。':'<b>结局：公开风暴</b><br>你立即发布全部资料，中心受到舆论追问；与此同时，未经处理的病例内容造成二次伤害，部分证据真实性也遭到质疑。';}

function contentNote(){if(q('.jmx-content-note'))return;const footer=q('footer');if(!footer)return;const note=document.createElement('div');note.className='jmx-content-note';note.textContent='内容说明：本作中的机构与事件均属虚构。剧情中的违法记忆实验不代表现实心理咨询、心理治疗或催眠实践；现实中需要帮助时，应咨询正规专业机构。';footer.insertAdjacentElement('beforebegin',note);}
function imageFallbacks(){qa('img').forEach(img=>img.addEventListener('error',()=>{img.style.visibility='hidden';img.parentElement?.classList.add('jmx-img-fallback');},{once:true}));}
function miscFixes(){const modal=q('#clue-modal');if(modal)modal.addEventListener('click',e=>{if(e.target===modal)window.closeClueModal?.();});qa('footer a[href="#"]').forEach(a=>{if(!a.getAttribute('onclick'))a.onclick=e=>e.preventDefault();});document.addEventListener('keydown',e=>{if(e.key==='Escape'){closeDrawer();closeEvidenceModal();q('#clue-modal')?.classList.remove('active');}});const big=q('#big-search');if(big)big.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();window.doSearch(big.value);}});}
function restore(){syncGameState();if(state.archiveUnlocked){const g=q('#archive-gate'),c=q('#archive-content');if(g)g.style.display='none';c?.classList.add('active');appendEndingChoice();}if(state.page&&q('#page-'+state.page))setTimeout(()=>window.showPage(state.page),0);}
function init(){buildTools();mobileMenu();patchPrices();patchRedactions();patchHotspot();installEvidencePanels();enhanceArchive();bookingPrivacy();contentNote();imageFallbacks();miscFixes();restore();renderEvidenceLaunches();}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
