'use strict';
let diagnosticGroup=null,diagnosticCursor=0,diagnosticGeneration=0,diagnosticBusy=false,diagnosticPaused=false;
function openDiagnostics(groupId,server){
 const group=data?.Groups.find(g=>g.Id===groupId);if(!group)return;
 diagnosticGroup=groupId;diagnosticGeneration++;diagnosticCursor=0;diagnosticBusy=false;diagnosticPaused=false;
 $('diagnostic-pause').textContent='Пауза просмотра';$('diagnostic-pause').setAttribute('aria-pressed','false');
 $('diagnostic-title').textContent=group.Name+' · подробности сервера';
 $('diagnostic-server').replaceChildren(...group.Servers.map(s=>{const option=el('option',s.toUpperCase());option.value=s;return option}));
 if(server)$('diagnostic-server').value=server;
 $('diagnostic-lines').textContent='';$('diagnostic-status').textContent='Запрашиваю технический журнал у агента…';
 if(!$('diagnostics').open)$('diagnostics').showModal();refreshDiagnostics();
}
async function refreshDiagnostics(){
 if(!token||!$('diagnostics').open||diagnosticPaused||diagnosticBusy||!diagnosticGroup)return;
 const generation=diagnosticGeneration;diagnosticBusy=true;
 try{
  const result=await api(`diagnostics?group=${encodeURIComponent(diagnosticGroup)}&server=${encodeURIComponent($('diagnostic-server').value)}&after=${diagnosticCursor}`);
  if(generation!==diagnosticGeneration||!$('diagnostics').open||diagnosticPaused)return;
  if(result.Text!==null&&result.Text!==undefined&&result.Text!==$('diagnostic-lines').textContent){
   const list=$('diagnostic-lines'),nearEnd=list.scrollHeight-list.scrollTop-list.clientHeight<45,oldTop=list.scrollTop;
   list.textContent=result.Text;if($('diagnostic-follow').checked&&nearEnd)list.scrollTop=list.scrollHeight;else list.scrollTop=oldTop;
  }
  diagnosticCursor=result.Cursor;
  $('diagnostic-status').textContent=!result.Fresh?'Нет свежей связи с агентом. Показан сохранённый журнал.':!result.Supported?'Для технического журнала обнови агент на этом VDS до 3.15.2.':result.WaitingForAgent?'Запрашиваю журнал… Первый ответ может занять до 15 секунд.':(result.Phase||'Журнал получен')+' · обновлено '+new Date().toLocaleTimeString('ru-RU');
 }catch(error){if(generation===diagnosticGeneration)$('diagnostic-status').textContent='Не удалось обновить журнал: '+error.message}
 finally{if(generation===diagnosticGeneration)diagnosticBusy=false}
}
$('diagnostic-server').onchange=()=>{diagnosticGeneration++;diagnosticCursor=0;diagnosticBusy=false;$('diagnostic-lines').textContent='';refreshDiagnostics()};
$('close-diagnostics').onclick=()=>$('diagnostics').close();
$('diagnostics').onclose=()=>{diagnosticGeneration++;diagnosticBusy=false};
$('diagnostic-pause').onclick=()=>{diagnosticPaused=!diagnosticPaused;diagnosticGeneration++;diagnosticBusy=false;$('diagnostic-pause').textContent=diagnosticPaused?'Продолжить':'Пауза просмотра';$('diagnostic-pause').setAttribute('aria-pressed',String(diagnosticPaused));if(diagnosticPaused)$('diagnostic-status').textContent='Просмотр на паузе. Бот продолжает работу.';else refreshDiagnostics()};
$('diagnostic-copy').onclick=async()=>{try{await navigator.clipboard.writeText($('diagnostic-lines').textContent);notice('Технический журнал скопирован.')}catch{notice('Нажми «Пауза просмотра» и выдели текст журнала.')}};
$('diagnostic-follow').onchange=()=>{if($('diagnostic-follow').checked)$('diagnostic-lines').scrollTop=$('diagnostic-lines').scrollHeight};
setInterval(refreshDiagnostics,3000);
