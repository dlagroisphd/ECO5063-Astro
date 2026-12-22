// Shared private iframe renderer for the archive and official publication.
const origin='https://embed.diagrams.net';
export function pngFromDrawio(xml,check){
 return new Promise((resolve,reject)=>{
  const f=document.createElement('iframe');f.title='Export de la carte';f.style.cssText='position:fixed;left:-10000px;top:0;width:1200px;height:900px;pointer-events:none';
  let stage=0,done=false;
  const timeout=setTimeout(()=>finish(Error('Draw.io ne répond pas à l’export PNG.')),45000);
  const poll=setInterval(()=>{if(!check())finish(Error('Export annulé.'));},500);
  function finish(error,result){if(done)return;done=true;clearTimeout(timeout);clearInterval(poll);window.removeEventListener('message',receive);f.remove();error?reject(error):resolve(result);}
  const send=m=>f.contentWindow.postMessage(JSON.stringify(m),origin);
  function receive(e){
   if(e.source!==f.contentWindow||e.origin!==origin||done)return;
   let m;try{m=typeof e.data==='string'?JSON.parse(e.data):e.data;}catch{return;}
   if(!check()){finish(Error('Export annulé.'));return;}
   if(m?.event==='init'&&stage===0){stage=1;send({action:'load',xml,autosave:0});}
   else if(m?.event==='load'&&stage===1){stage=2;send({action:'export',format:'png',scale:2,border:15,background:'#ffffff'});}
   else if(m?.event==='export'&&stage===2){if(typeof m.data!=='string'||!m.data.startsWith('data:image/png;base64,'))finish(Error('Export PNG absent.'));else finish(null,m.data);}
  }
  window.addEventListener('message',receive);f.src=origin+'/?embed=1&proto=json&spin=1&lang=fr&noExitBtn=1';document.body.append(f);
 });
}
