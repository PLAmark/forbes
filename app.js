'use strict';
const $=id=>document.getElementById(id);let token='',data=null,settings=null,busy=false,editorSave=null,detailsGroup=null,stale=false;
const el=(tag,text,cls)=>{const x=document.createElement(tag);if(text!==undefined)x.textContent=text;if(cls)x.className=cls;return x};
const count=n=>typeof n==='string'?n:Number(n||0).toLocaleString('ru-RU');
function notice(text){$('notice').textContent=text;$('notice').hidden=false;clearTimeout(notice.timer);notice.timer=setTimeout(()=>$('notice').hidden=true,7000)}
async function api(path,body){return RemotePanel.call(path,body,token)}
const savedLoginKey='rakbot.control.admin-key.v1:'+new URL('./',location.href).pathname;
let sessionEpoch=0,loginPending=false;
function readSavedKey(){try{return (localStorage.getItem(savedLoginKey)||'').trim()}catch{return ''}}
function rememberKey(key){try{localStorage.setItem(savedLoginKey,key);return true}catch{return false}}
function signOut(){
 sessionEpoch++;loginPending=false;busy=false;
 try{localStorage.removeItem(savedLoginKey)}catch{}
 for(const id of ['game-chat','diagnostics','details','editor'])if($(id).open)$(id).close();
 chatRows=[];chatCursor=0;$('chat-lines').replaceChildren();$('diagnostic-lines').textContent='';
 token='';data=null;settings=null;detailsGroup=null;stale=false;editorSave=null;
 $('admin-key').value='';$('login-submit').disabled=false;$('dashboard').hidden=true;$('login').hidden=false;$('logout').hidden=true;
 $('connection').textContent='Вход по ключу панели';
}
function showDashboard(){
 $('admin-key').value='';$('login').hidden=true;$('dashboard').hidden=false;$('logout').hidden=false;
 render();$('connection').textContent='Обновлено '+new Date(data.ServerTime).toLocaleTimeString('ru-RU');
}
async function openSession(key,automatic=false){
 if(!key)return;
 const epoch=++sessionEpoch;token=key;settings=null;data=null;stale=false;busy=false;loginPending=true;
 $('login-submit').disabled=true;$('logout').hidden=false;$('connection').textContent=automatic?'Восстанавливаю вход…':'Проверяю ключ…';
 try{
  const nextSettings=await api('settings');if(epoch!==sessionEpoch)return;
  settings=nextSettings;const remembered=rememberKey(key);
  const nextData=await api(period());if(epoch!==sessionEpoch)return;
  data=nextData;showDashboard();
  if(!remembered)notice('Браузер запретил сохранение входа. Сейчас панель доступна, но при следующем открытии понадобится ключ.');
 }catch(e){
  if(epoch!==sessionEpoch)return;
  if(e.status===401){signOut();notice('Ключ панели не подходит. Введи действующий ключ.');}
  else if(automatic||settings){$('connection').textContent='Нет связи с панелью · повторю подключение автоматически';notice(e.message);}
  else{token='';$('logout').hidden=true;$('connection').textContent='Не удалось войти';notice(e.message);}
 }finally{if(epoch===sessionEpoch)loginPending=false;$('login-submit').disabled=loginPending;}
}
function period(){let to=Date.now(),from;if($('period').value==='custom'){from=new Date($('from').value).getTime();to=new Date($('to').value).getTime();if(!Number.isFinite(from)||!Number.isFinite(to))throw Error('Выбери начало и конец периода')}else from=to-Number($('period').value)*3600000+1000;return `dashboard?from=${from}&to=${to}`}
async function refresh(){
 if(!token||busy||loginPending)return;
 if(!settings){await openSession(token,true);return;}
 const epoch=sessionEpoch;busy=true;
 try{const nextData=await api(period());if(epoch!==sessionEpoch)return;data=nextData;stale=false;showDashboard();}
 catch(e){
  if(epoch!==sessionEpoch)return;
  if(e.status===401){signOut();notice('Ключ панели изменился. Введи действующий ключ.');return;}
  stale=true;if(data){data.Nodes.forEach(n=>n.Fresh=false);data.Groups.forEach(g=>g.Fresh=false);data.UnknownNodes=data.Nodes.length;render();}
  $('connection').textContent='Нет свежих данных · '+e.message;
 }finally{if(epoch===sessionEpoch)busy=false;}
}
function button(text,action,cls){const b=el('button',text,cls);b.type='button';b.onclick=async()=>{b.disabled=true;try{await action()}catch(e){notice(e.message)}finally{b.disabled=false}};return b}
function table(headers,rows){const t=el('table'),h=el('tr');headers.forEach(x=>h.append(el('th',x)));const head=el('thead');head.append(h);t.append(head);const body=el('tbody');rows.forEach(row=>{const tr=el('tr');row.forEach(x=>{const td=el('td');x instanceof Node?td.append(x):td.textContent=x;tr.append(td)});body.append(tr)});t.append(body);return t}
function render(){
 $('stats').replaceChildren();[['В онлайне сейчас',stale?'—':data.Online,'По свежим данным подключения'],['Готовы к командам',stale?'—':data.Ready,'Спавн и подготовка завершены'],['Отправлено',data.Sent,'Сообщения и команды за период'],['VDS без связи',data.UnknownNodes,'Онлайн этих узлов неизвестен']].forEach(([title,n,hint])=>{const c=el('div',undefined,'card stat');c.append(el('small',title),el('strong',count(n)),el('small',hint));$('stats').append(c)});
 $('nodes').replaceChildren();for(const n of data.Nodes){const c=el('div',undefined,'card'),head=el('div',undefined,'node-head');head.append(el('strong',n.Name),el('span',n.Fresh?'На связи':'Нет свежих данных','badge'+(n.Fresh?'':' stale')));c.append(head,el('small',n.Fresh?`${n.Online} подключено · ${n.Ready} готовы`:'Последний контакт: '+(n.LastSeen?new Date(n.LastSeen).toLocaleString('ru-RU'):'ещё не подключался')),el('small',n.Fresh?`CPU ${Math.round(n.Cpu)}% · свободно ${Number(n.FreeGiB).toFixed(1)} ГБ`:''));if(n.Fresh&&!n.IpLimitMemorySupported)c.append(el('small','Для общей памяти IP-лимитов обнови агент до 3.15.3.'));if(n.Fresh&&!n.ProxyRotationSupported)c.append(el('small','Для автоперебора обнови агент до 3.15.4.'));if(n.Error)c.append(el('p',n.Error,'error-text'));$('nodes').append(c)}if(!data.Nodes.length)$('nodes').append(el('div','Подключи первый VDS: панель создаст его файл агента.','empty'));
 $('groups').replaceChildren();for(const g of data.Groups){const n=data.Nodes.find(n=>n.Id===g.NodeId),p=data.Proxies.find(p=>p.Id===g.ProxyId);const bots=g.Bots||[],fresh=g.Fresh&&n?.Fresh;
  const online=fresh?bots.filter(b=>b.Active&&b.Connected&&b.HeartbeatAgeSeconds<45).length:0,ready=fresh?bots.filter(b=>b.Active&&b.Ready&&b.Connected&&b.HeartbeatAgeSeconds<45).length:0;
  const applied=bots.filter(b=>b.Active&&b.Revision===g.Revision).length,active=bots.filter(b=>b.Active).length;
  const card=el('article',undefined,'card group'),head=el('div',undefined,'node-head');head.append(el('h3',g.Name),el('span',!fresh?'Связь неизвестна':g.Running?'Запуск разрешён':active?'Останавливается':'Остановлена','badge'+(!fresh?' stale':'')));card.append(head,el('small',`${n?.Name||'VDS'} · старт: ${p?.Name||'прокси'} · ${g.Servers.length} серверов${g.Hospital?' · Больница':''}`));
  const summary=el('div',undefined,'summary');[[fresh?online:'—','онлайн'],[fresh?ready:'—','готовы'],[count(g.Sent),'отправок']].forEach(([a,b])=>{const x=el('div');x.append(el('strong',String(a)),el('small',b));summary.append(x)});card.append(summary,el('small',`Текст v${g.Revision} · применён: ${fresh?applied:'—'} / ${active} активных процессов`));
  const foot=el('footer');foot.append(button('Изменить текст',()=>openGroup(g)),button('Чат',()=>openGameChat(g.Id)),button('Серверы',()=>{detailsGroup=g.Id;renderDetails();$('details').showModal()}),button(g.Running?'Остановить':'Запустить',async()=>{await api('group-run',{Id:g.Id,Running:!g.Running});await refresh()},g.Running?'':'primary'));if(settings?.GroupProxyEditSupported)foot.append(button('Прокси группы',()=>openGroupProxy(g)));if(settings?.GroupDeleteSupported)foot.append(button('Удалить группу',()=>openDeleteGroup(g),'danger'));card.append(foot);$('groups').append(card);
 }if(!data.Groups.length)$('groups').append(el('div','Добавь прокси и создай группу на подключённом VDS.','empty'));
 $('proxies').replaceChildren(table(['Прокси','SOCKS5','Лимит для всех VDS','В очереди',''],data.Proxies.map(p=>[p.Name,`${p.Host}:${p.Port}`,`${p.Used} / ${p.Limit} · 60 с + резерв 5 с`,String(p.Waiting),button('Настроить',()=>openProxy(p))])));if(detailsGroup)renderDetails();renderProxyBlocks();
}
function renderDetails(){const g=data.Groups.find(g=>g.Id===detailsGroup);if(!g)return;$('details-title').textContent=g.Name+' · состояние серверов';$('details-body').replaceChildren(table(['Сервер','Ник','Прокси','Стадия','Связь','Текст','Отправки в сеансе','Чат','Диагностика'],g.Bots.map(b=>[b.Server.toUpperCase(),b.Nickname,b.ProxyName||'Ожидает разрешения',b.Phase,!g.Fresh?'Неизвестно':b.Active&&b.Connected&&b.HeartbeatAgeSeconds<45?'Подключён':'Не подтверждена','v'+b.Revision,count(b.Sent),button('Открыть',()=>openGameChat(g.Id,b.Server)),button('Подробности',()=>openDiagnostics(g.Id,b.Server))])))}
function input(label,value='',type='text'){const l=el('label',label),i=el('input');i.type=type;i.value=value;l.append(i);return [l,i]}
function select(label,values,current){const l=el('label',label),s=el('select');for(const [id,name]of values){const o=el('option',name);o.value=id;s.append(o)}if(current)s.value=current;l.append(s);return [l,s]}
function check(label,value){const l=el('label',undefined,'inline-check'),i=el('input');i.type='checkbox';i.checked=!!value;l.append(i,document.createTextNode(label));return [l,i]}
let editorRequest=0;
function edit(title,content,save,saveText='Сохранить'){editorRequest++;$('save-editor').textContent=saveText;$('editor-title').textContent=title;$('editor-body').replaceChildren(...content);$('form-error').textContent='';editorSave=save;$('editor').showModal()}
function openGroup(g){if(!data.Nodes.length||!data.Proxies.length){notice('Сначала добавь VDS и прокси.');return}const [nl,name]=input('Название',g?.Name||'Группа '+(data.Groups.length+1));const [vl,vds]=select('VDS',data.Nodes.filter(n=>n.Enabled).map(n=>[n.Id,n.Name]),g?.NodeId);const [pl,proxy]=select('Начальный прокси',data.Proxies.map(p=>[p.Id,p.Name+' · '+p.Host+':'+p.Port]),g?.ProxyId);const [hl,hospital]=check('Режим больницы',g?.Hospital),[sl,shuffle]=check('Перемешивать строки',g?.Shuffle);const tl=el('label','Сообщения и команды — по одной на строке'),text=el('textarea');text.value=g?.Commands||'';tl.append(text);const hint=el('small','Новый текст применяется без перезахода, в очередной момент отправки. Паузы 2 → 30 с → 3 → 60 с сохраняются. Пустые строки пропускаются.');const list=el('div',undefined,'checks');for(const key of data.ServerKeys){const [label,c]=check(key.toUpperCase(),!g||g.Servers.includes(key));c.dataset.server=key;list.append(label);if(g)c.disabled=true}if(g){vds.disabled=proxy.disabled=hospital.disabled=shuffle.disabled=true}
 edit(g?'Текст группы':'Новая группа',[nl,vl,pl,el('small','Выбранный прокси используется первым. При IP-лимите выбирается следующий доступный для этого сервера во всех группах и VDS. Общий лимит: до 3 новых входов за 60 с, плюс 5 с на доставку разрешения.'),hl,sl,tl,hint,el('p','Игровые серверы'),list],async()=>{const servers=[...list.querySelectorAll('input:checked')].map(i=>i.dataset.server);await api('group-save',{Id:g?.Id,Name:name.value,NodeId:vds.value,ProxyId:proxy.value,Commands:text.value,Servers:servers,Hospital:hospital.checked,Shuffle:shuffle.checked});notice('Настройки сохранены. Применение текста видно в карточке группы.');});
}
async function openProxy(p){
 const request=++editorRequest,openingToken=token;
 let saved={ProxyText:'',BudgetKey:p?.BudgetKey||''};
 if(p&&settings?.ProxyEditorSupported)saved=await api('proxy-editor?id='+encodeURIComponent(p.Id));
 if(request!==editorRequest||token!==openingToken)return;
 const [nl,name]=input('Название',p?.Name||'Прокси '+(data.Proxies.length+1));
 const [al,address]=input('host:port:login:password',saved.ProxyText,'text');address.autocomplete='off';address.spellcheck=false;
 const [ll,limit]=select('Общий лимит входов',[[2,'2 за 60 секунд'],[3,'3 за 60 секунд'],[1,'1 за 60 секунд']],p?.Limit||3);
 const [kl,key]=input('Группа выходного IP — необязательно',saved.BudgetKey||'');
 const replacing=!!p&&!!settings?.ProxyEditorSupported;
 const hint=el('small',replacing?'Введи новые данные и нажми «Заменить». При изменении подключения будут очищены сохранённые ограничения старого прокси и его группы IP. Если группа IP общая для нескольких прокси, её ограничения общие. Менять можно после подтверждённой остановки использующих его групп.':'Один прокси можно выбрать на нескольких VDS. Для разных адресов с одним выходным IP укажи одинаковую группу IP.');
 if(p&&!replacing)hint.textContent+=' Полная строка и замена с очисткой появятся после обновления бэкенда до 3.15.10.';
 edit(p?'Настройки прокси':'Общий SOCKS5-прокси',[nl,al,ll,kl,hint],async()=>{
  const r=await api(replacing?'proxy-replace':'proxy-save',{Id:p?.Id,Name:name.value,ProxyText:address.value,Limit:Number(limit.value),BudgetKey:key.value});
  notice(r.Replaced?'Прокси заменён. Сброшено записей ограничений: '+r.ClearedRestrictions:'Настройки прокси сохранены.');
 },replacing?'Заменить':'Сохранить');
}
function openGroupProxy(g){
 if(g.Running)throw Error('Сначала останови эту группу и дождись подтверждения агента.');
 const [label,proxy]=select('Прокси для всей группы',data.Proxies.map(p=>[p.Id,p.Name+' · '+p.Host+':'+p.Port]),g.ProxyId);
 edit('Прокси · '+g.Name,[label,el('small','Меняется начальный прокси для всех выбранных серверов этой группы. Аккаунты и текст группы сохраняются. Следующий запуск начнётся с первого выбранного сервера по порядку.')],async()=>{
  await api('group-proxy',{Id:g.Id,ProxyId:proxy.value});notice('Прокси группы сохранён. Можно запускать группу.');
 },'Заменить прокси группы');
}
function openDeleteGroup(g){
 const current=data?.Groups.find(x=>x.Id===g.Id);if(!current)throw Error('Группа уже удалена. Обнови страницу.');
 if(stale)throw Error('Сначала восстанови связь с панелью и обнови страницу.');
 const node=data.Nodes.find(n=>n.Id===current.NodeId),offline=!current.Fresh||!node?.Fresh;
 if(offline&&!settings?.OfflineGroupDeleteSupported)throw Error('Для удаления без связи с VDS обнови бэкенд до 3.15.12.');
 if(!offline&&current.Running)throw Error('Сначала останови эту группу и дождись подтверждения агента.');
 if(!offline&&(current.Bots||[]).some(b=>b.Active))throw Error('Группа ещё останавливается. Дождись подтверждения агента.');
 const content=[el('p','Группа исчезнет из панели. Сохранённые аккаунты останутся на VDS, накопленная статистика сохранится. Созданная позже новая группа будет отдельной.')];
 let confirmed=null;
 if(offline){
  content.push(el('p','Нет связи с VDS «'+(node?.Name||'VDS')+'». Панель не может подтвердить остановку процессов сейчас. Если агент вернётся в сеть, удалённая группа будет остановлена.'));
  const [label,box]=check('Подтверждаю удаление без ответа VDS',false);confirmed=box;content.push(label);
 }
 content.push(el('p','Другие группы продолжат работу. Удаление этой группы нельзя отменить в панели.'));
 edit((offline?'Удалить без связи: «':'Удалить группу «')+current.Name+'»?',content,async()=>{
  if(offline&&!confirmed.checked)throw Error('Подтверди удаление без ответа VDS.');
  const mutation={Id:current.Id};if(offline)mutation.OfflineDelete=true;
  await api('group-delete',mutation);
  if(detailsGroup===current.Id){$('details').close();detailsGroup=null;}
  if($('game-chat').open&&$('chat-group').value===current.Id)$('game-chat').close();
  if(typeof diagnosticGroup!=='undefined'&&diagnosticGroup===current.Id)$('diagnostics').close();
  notice(offline?'Группа удалена без ответа VDS. При возвращении агента она будет остановлена.':'Группа удалена. Аккаунты на VDS и статистика сохранены.');
 },offline?'Удалить без связи':'Удалить группу');
}
function download(name,value){const url=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:'application/json'})),a=el('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)}
$('login-form').onsubmit=async e=>{e.preventDefault();await openSession($('admin-key').value.trim())};
$('logout').onclick=signOut;
$('editor-form').onsubmit=async e=>{e.preventDefault();$('save-editor').disabled=true;try{await editorSave();$('editor').close();await refresh()}catch(e){$('form-error').textContent=e.message}finally{$('save-editor').disabled=false}};
$('close-editor').onclick=()=>$('editor').close();$('close-details').onclick=()=>{$('details').close();detailsGroup=null};$('details').onclose=()=>detailsGroup=null;
$('add-node').onclick=()=>{const [label,name]=input('Название VDS','VDS '+(data.Nodes.length+1));edit('Подключить VDS',[label,el('p','Будет скачан agent.json. Положи его в папку агента NAT3 рядом с Agent-Connect.exe на этом VDS и запусти Start-Agent.cmd. Файл даёт доступ только этому агенту.')],async()=>{const node=await api('node-add',{Name:name.value});download('agent.json',{Hub:'https://127.0.0.1:18463/',RelayUrl:settings.AgentRelayUrl,NodeId:node.Id,Token:node.Token,CertificateSha256:settings.CertificateSha256,DataRoot:''});notice('Файл agent.json скачан. Запусти агент на VDS.');})};
$('add-proxy').onclick=()=>openProxy();$('add-group').onclick=()=>openGroup();
for(const [id,running]of [['start-all',true],['stop-all',false]])$(id).onclick=async()=>{try{await api('all-run',{Running:running});notice(running?'Запуск разрешён. Входы пройдут через общую очередь.':'Остановка запрошена. Доступные VDS выполнят её при ближайшем обмене; недоступные — после восстановления связи.');await refresh()}catch(e){notice(e.message)}};
$('period').onchange=()=>{$('custom-period').hidden=$('period').value!=='custom';if($('period').value!=='custom')refresh()};$('apply-period').onclick=refresh;
setInterval(refresh,5000);
document.addEventListener('DOMContentLoaded',()=>{const key=readSavedKey();if(key)openSession(key,true)},{once:true});
