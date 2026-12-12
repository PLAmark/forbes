'use strict';
const RemotePanel=(()=>{
 let configPromise,keys;
 const base64=bytes=>{let text='';for(const b of bytes)text+=String.fromCharCode(b);return btoa(text)};
 const bytes=text=>Uint8Array.from(atob(text),c=>c.charCodeAt(0));
 async function config(){
  if(!configPromise)configPromise=fetch('./mobile-config.json',{cache:'no-store'}).then(async response=>{if(!response.ok)throw Error('Не загружены настройки подключения к панели');const value=await response.json();if(value.version!==1||!/^wss:\/\/rakbot-api\.alexeyvatutin\.com\/[a-f0-9]{48}$/.test(value.url)||bytes(value.publicKey).length!==32)throw Error('Некорректные настройки подключения');return value});
  return configPromise;
 }
 async function call(path,body,token){
  if(typeof nacl==='undefined')throw Error('Не загружена библиотека шифрования. Обнови страницу или загрузи nacl-fast.min.js рядом с index.html.');
  const settings=await config();if(!keys)keys=nacl.box.keyPair();const publicKey=bytes(settings.publicKey);
  const id=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
  const plain=new TextEncoder().encode(JSON.stringify({v:1,type:'request',id,expires:Date.now()+45000,method:body===undefined?'GET':'POST',path:'/api/'+path,body,token}));
  if(plain.length>1024*1024)throw Error('Слишком большой запрос');
  const nonce=nacl.randomBytes(24),box=nacl.box(plain,nonce,publicKey,keys.secretKey);
  const envelope=JSON.stringify({v:1,key:base64(keys.publicKey),nonce:base64(nonce),box:base64(box)});
  return new Promise((resolve,reject)=>{
   const ws=new WebSocket(settings.url);let finished=false;
   const timer=setTimeout(()=>done(Error('Нет ответа от сервера управления.')),20000);
   function done(error,result){if(finished)return;finished=true;clearTimeout(timer);ws.close();if(error)reject(error);else resolve(result)}
   ws.onopen=()=>ws.send(envelope);
   ws.onerror=()=>done(Error('Не удалось подключиться к серверу управления'));
   ws.onclose=()=>{if(!finished)done(Error('Соединение с сервером управления прервано. Проверь подключение VDS.'))};
   ws.onmessage=event=>{
    try{
     if(typeof event.data!=='string'||event.data.length>16000000)throw Error('Некорректный ответ панели');
     const response=JSON.parse(event.data),opened=nacl.box.open(bytes(response.box),bytes(response.nonce),publicKey,keys.secretKey);
     if(!opened)throw Error('Не подтверждён ключ управляющего узла');
     const data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(opened));
     if(data.v!==1||data.type!=='response'||data.id!==id||!Number.isInteger(data.status))throw Error('Некорректный ответ панели');
     if(data.status<200||data.status>=300){const error=Error(data.body?.error||'Запрос не выполнен');error.status=data.status;done(error);}else done(null,data.body);
    }catch(error){done(error)}
   };
  });
 }
 return {call};
})();
