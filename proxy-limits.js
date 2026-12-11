'use strict';
function renderProxyBlocks(){
 const rows=(data?.ProxyBlocks||[]).map(block=>[block.Proxies||'Сохранённый прокси',block.Server.toUpperCase(),new Date(block.DetectedAt).toLocaleString('ru-RU'),block.Group||'—',button('Снять ограничение',async()=>{await api('proxy-block-clear',{Id:block.Id});notice('Ограничение снято. Новые входы снова проходят общую очередь.');await refresh()})]);
 $('proxy-blocks').replaceChildren(rows.length?table(['Прокси / группа IP','Игровой сервер','Обнаружено','Группа-источник',''],rows):el('div','Сохранённых IP-ограничений пока нет.','empty'));
}
