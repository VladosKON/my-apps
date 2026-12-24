export function setupShortcut(tg,button,note){
 if(!tg?.initData||!tg.isVersionAtLeast('8.0')||typeof tg.addToHomeScreen!=='function')return
 let revision=0
 function installed(){
  revision++
  button.hidden=true
  note.textContent='Ярлык каталога добавлен'
 }
 function check(){
  const request=++revision
  try{
   tg.checkHomeScreenStatus(status=>{
    if(request!==revision)return
    button.hidden=!['missed','unknown'].includes(status)
    note.textContent=''
   })
  }catch{button.hidden=true}
 }
 button.onclick=()=>{
  revision++
  note.textContent='Подтвердите добавление ярлыка на устройстве.'
  try{tg.addToHomeScreen()}
  catch{note.textContent='Не удалось создать ярлык. Попробуйте обновить Telegram.'}
 }
 tg.onEvent('homeScreenAdded',installed)
 tg.onEvent('activated',check)
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)check()})
 check()
}
