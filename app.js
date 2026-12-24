const $=s=>document.querySelector(s),tg=window.Telegram?.WebApp,cloud=!!tg?.initData,key='mini_catalog_v1'
let base=[],state={personal:[],fav:[],recent:[],order:[]},tab='all',edit=false,current,ready=false,queue=Promise.resolve()
const form=$('form'),dialog=$('dialog'),frame=$('iframe')
const theme=()=>document.body.classList.toggle('dark',tg?.colorScheme==='dark'||(!cloud&&matchMedia('(prefers-color-scheme:dark)').matches))
theme();tg?.onEvent('themeChanged',theme);tg?.ready();tg?.expand()
import {setupShortcut} from './shortcut.mjs'
setupShortcut(tg,$('#shortcut'),$('#shortcutNote'))
const call=(method,...args)=>new Promise((resolve,reject)=>tg.CloudStorage[method](...args,(err,v)=>err||v===false?reject(Error('Telegram недоступен')):resolve(v)))
const status=msg=>$('#status').textContent=msg
const hint=()=>status(cloud?'Личные настройки · Telegram':'Личные настройки сохраняются в этом браузере')
const all=()=>[...base,...state.personal]
const ids=()=>[...new Set([...state.order,...all().map(a=>a.id)])].filter(id=>all().some(a=>a.id===id))
function save(){
 const json=JSON.stringify(state)
 if(!ready)return
 if(json.length>4096){status('Настройки не сохранены. Сократите список личных ссылок.');return}
 queue=queue.then(async()=>{if(cloud)await call('setItem',key,json);else localStorage.setItem(key,json);hint()}).catch(()=>status('Не удалось сохранить изменения. Проверьте соединение.'))
}
function element(parent,tag,cls,text,click){
 const node=document.createElement(tag);node.className=cls;node.textContent=text
 if(click)node.onclick=click
 parent.append(node);return node
}
function render(){
 const grid=$('#grid');grid.replaceChildren()
 $('#manage').textContent=edit?'Готово':'Изменить'
 $('#manage').disabled=!ready
 for(const b of document.querySelectorAll('nav button'))b.classList.toggle('on',tab===b.dataset.tab)
 const order=ids()
 const list=(tab==='recent'?state.recent:order).filter(id=>order.includes(id)&&(tab!=='fav'||state.fav.includes(id)))
 if(!list.length&&tab!=='all')element(grid,'p','empty',tab==='fav'?'Нажмите ☆ на карточке, чтобы добавить её в избранное.':'Здесь появятся приложения, которые вы откроете.')
 list.forEach((id,i)=>{
 const a=all().find(x=>x.id===id),personal=state.personal.includes(a)
 const card=element(grid,'article','',''),top=element(card,'div','top','')
 element(top,'span','icon '+a.color,a.icon)
 const fav=state.fav.includes(id)
 const star=element(top,'button','star',fav?'★':'☆',()=>{state.fav=fav?state.fav.filter(x=>x!==id):[...state.fav,id];save();render()})
 star.ariaLabel=(fav?'Убрать из избранного ':'В избранное ')+a.name;star.disabled=!ready
 element(card,'button','open',a.name+(personal?' ↗':''),()=>launch(a,personal))
 element(card,'small','',a.description||'Личная ссылка')
 if(edit){
 const tools=element(card,'div','tools','')
 for(const d of [-1,1]){
 const b=element(tools,'button','',d<0?'←':'→',()=>{order.splice(i,1);order.splice(i+d,0,id);state.order=order;save();render()})
 b.disabled=!order[i+d];b.ariaLabel=d<0?'Переместить раньше':'Переместить позже'
 }
 if(personal)element(tools,'button','','Править',()=>show(a))
 }
 })
 if(ready&&tab==='all'){const b=element(grid,'button','add','Добавить',()=>show());b.prepend(Object.assign(document.createElement('span'),{textContent:'＋'}))}
}
function show(a){
 current=a;form.reset();$('#error').textContent='';$('#remove').hidden=!a
 if(a)for(const field of form.elements)if(field.name)field.value=a[field.name]
 dialog.showModal()
}
$('#cancel').onclick=()=>dialog.close()
$('#remove').onclick=()=>{
 if(!confirm('Удалить личную ссылку «'+current.name+'»?'))return
 state.personal=state.personal.filter(a=>a!==current)
 for(const k of ['order','fav','recent'])state[k]=state[k].filter(id=>id!==current.id)
 dialog.close();save();render()
}
form.onsubmit=e=>{
 e.preventDefault()
 const a=Object.fromEntries(new FormData(form)),error=s=>$('#error').textContent=s
 a.name=a.name.trim();if(!a.name)return error('Укажите название.')
 let u;try{u=new URL(a.url)}catch{return error('Проверьте ссылку.')}
 if(u.protocol!=='https:'||u.username||u.password)return error('Нужна HTTPS-ссылка без логина и пароля.')
 a.url=u.href;a.id=current?.id||crypto.randomUUID()
 if(all().some(x=>x.id!==a.id&&x.url===a.url))return error('Эта ссылка уже есть в каталоге.')
 const personal=current?state.personal.map(x=>x===current?a:x):[...state.personal,a]
 if(JSON.stringify({...state,personal}).length>3400)return error('Для настроек мало места. Сократите описания или удалите лишние ссылки.')
 state.personal=personal;dialog.close();save();render()
}
$('#manage').onclick=()=>{edit=!edit;tab='all';render()}
for(const b of document.querySelectorAll('nav button'))b.onclick=()=>{edit=false;tab=b.dataset.tab;render()}
let generation=0
function back(){
 generation++;frame.removeAttribute('srcdoc');frame.src='about:blank';$('section').hidden=true;$('main').hidden=false
 if(cloud)tg.BackButton.hide()
 render()
}
$('#back').onclick=back
if(cloud&&tg.isVersionAtLeast('6.9'))tg.BackButton.onClick(back)
async function launch(a,personal){
 const url=new URL(a.url)
 if(url.protocol!=='https:')return
 state.recent=[a.id,...state.recent.filter(x=>x!==a.id)].slice(0,6);save()
 if(personal||url.origin!==location.origin||!url.pathname.match(/^\/[a-z0-9_-]+\/$/i)){
 if(cloud)tg.openLink(url.href);else window.open(url.href,'_blank','noopener,noreferrer')
 return
 }
 const id=++generation
 $('main').hidden=true;$('section').hidden=false;$('#title').textContent=a.name
 if(cloud&&tg.isVersionAtLeast('6.9'))tg.BackButton.show()
 if(!cloud){frame.src=url.href;return}
 try{
 const r=await fetch(url,{redirect:'error'})
 if(!r.ok)throw Error()
 const doc=new DOMParser().parseFromString(await r.text(),'text/html')
 let baseTag=doc.querySelector('base')
 if(!baseTag){baseTag=document.createElement('base');doc.head.prepend(baseTag)}
 baseTag.href=new URL(baseTag.getAttribute('href')||'.',url).href
 for(const script of doc.querySelectorAll('script[src^="https://telegram.org/js/telegram-web-app.js"]'))script.remove()
 const bridge=doc.createElement('script');bridge.textContent='window.Telegram=parent.Telegram';doc.head.prepend(bridge)
 if(id===generation)frame.srcdoc='<!doctype html>'+doc.documentElement.outerHTML
 }catch{if(id===generation){back();status('Не удалось открыть приложение. Проверьте соединение.')}}
}
try{
 const r=await fetch('./apps.json',{cache:'no-store'});base=await r.json()
 if(cloud&&!tg.isVersionAtLeast('6.9'))throw Error()
 const data=cloud?await call('getItem',key):localStorage.getItem(key)
 if(data)state=JSON.parse(data)
 ready=true;hint()
}catch{status('Не удалось загрузить каталог или настройки. Обновите страницу.')}
render()
