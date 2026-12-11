'use strict';
let chatRows=[],chatCursor=0,chatGeneration=0,chatBusy=false,chatPaused=false;
function chatGroup(){return data?.Groups.find(g=>g.Id===$('chat-group').value)}
function fillChatSelect(id,items,current){const select=$(id),signature=JSON.stringify(items);if(select.dataset.items!==signature){select.replaceChildren(...items.map(([value,text])=>{const option=el('option',text);option.value=value;return option}));select.dataset.items=signature}if(items.some(([value])=>value===current))select.value=current}
function syncChatSelects(groupId,server){
 const group=data?.Groups.find(g=>g.Id===groupId);
 fillChatSelect('chat-node',(data?.Nodes||[]).map(n=>[n.Id,n.Name]),group?.NodeId||$('chat-node').value);
 const groups=(data?.Groups||[]).filter(g=>g.NodeId===$('chat-node').value);
 fillChatSelect('chat-group',groups.map(g=>[g.Id,g.Name]),groupId||$('chat-group').value);
 fillChatSelect('chat-server',[['*','Все серверы группы'],...(chatGroup()?.Servers||[]).map(s=>[s,s.toUpperCase()])],server||'*');
}
function resetChat(){chatGeneration++;chatRows=[];chatCursor=0;chatBusy=false;$('chat-lines').replaceChildren();$('chat-status').textContent=chatGroup()?'Ожидаю сообщения от агента…':'Создай группу и выбери сервер.';refreshGameChat()}
function openGameChat(groupId,server){chatPaused=false;$('chat-pause').textContent='Пауза просмотра';$('chat-pause').setAttribute('aria-pressed','false');syncChatSelects(groupId,server);if(!$('game-chat').open)$('game-chat').showModal();resetChat()}
function paintGameChat(){
 const list=$('chat-lines'),nearEnd=list.scrollHeight-list.scrollTop-list.clientHeight<45,oldTop=list.scrollTop;
 const search=$('chat-search').value.toLocaleLowerCase('ru-RU'),visible=chatRows.filter(line=>!search||line.Text.toLocaleLowerCase('ru-RU').includes(search));
 list.replaceChildren(...visible.map(line=>el('div',line.Text,'chat-line')));
 if($('chat-follow').checked&&nearEnd)list.scrollTop=list.scrollHeight;else list.scrollTop=oldTop;
 $('chat-count').textContent=`${visible.length} сообщений · хранится до 500 строк`;
}
async function refreshGameChat(){
 if(!token||!$('game-chat').open||chatPaused||chatBusy||!chatGroup())return;
 const group=$('chat-group').value,server=$('chat-server').value;if(!server)return;
 const generation=chatGeneration;chatBusy=true;
 try{
  const result=await api(`chat?group=${encodeURIComponent(group)}&server=${encodeURIComponent(server)}&after=${chatCursor}`);
  if(generation!==chatGeneration||!$('game-chat').open||chatPaused)return;
  if(result.Truncated){chatRows=[];chatCursor=0;paintGameChat();}
  if(result.Lines.length){const known=new Set(chatRows.map(l=>l.Sequence));chatRows.push(...result.Lines.filter(l=>!known.has(l.Sequence)));chatRows=chatRows.slice(-500);paintGameChat()}
  chatCursor=result.Cursor;
  $('chat-status').textContent=!result.Fresh?'Нет свежей связи с агентом. Показаны сохранённые сообщения.':!result.Supported?'Для игрового чата обнови агент на этом VDS до 3.15.2.':result.WaitingForAgent?'Запрашиваю историю у агента… Первый ответ может занять до 15 секунд. '+(result.Phase||''):chatRows.length?'Входящий чат · обновлено '+new Date().toLocaleTimeString('ru-RU'):'Входящих сообщений пока нет. '+(result.Phase||'Боты должны подключиться к игре.');
 }catch(error){if(generation===chatGeneration)$('chat-status').textContent='Не удалось обновить чат: '+error.message}
 finally{if(generation===chatGeneration)chatBusy=false}
}
$('open-chat').onclick=()=>openGameChat();
$('close-chat').onclick=()=>$('game-chat').close();
$('game-chat').onclose=()=>{chatGeneration++;chatBusy=false};
for(const id of ['chat-node','chat-group','chat-server'])$(id).onchange=()=>{syncChatSelects(id==='chat-node'?null:$('chat-group').value,id==='chat-server'?$('chat-server').value:null);resetChat()};
$('chat-search').oninput=paintGameChat;
$('chat-pause').onclick=()=>{chatPaused=!chatPaused;chatGeneration++;chatBusy=false;$('chat-pause').textContent=chatPaused?'Продолжить':'Пауза просмотра';$('chat-pause').setAttribute('aria-pressed',String(chatPaused));if(chatPaused)$('chat-status').textContent='Просмотр на паузе. Боты продолжают работу.';else refreshGameChat()};
$('chat-follow').onchange=()=>{if($('chat-follow').checked)$('chat-lines').scrollTop=$('chat-lines').scrollHeight};
$('chat-copy').onclick=async()=>{try{const search=$('chat-search').value.toLocaleLowerCase('ru-RU');await navigator.clipboard.writeText(chatRows.filter(l=>!search||l.Text.toLocaleLowerCase('ru-RU').includes(search)).map(l=>l.Text).join('\n'));notice('Чат скопирован.')}catch{notice('Не удалось скопировать. Нажми «Пауза просмотра» и выдели текст в чате.')}};
setInterval(refreshGameChat,3000);
