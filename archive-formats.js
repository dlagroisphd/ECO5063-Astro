// ZIP Store (UTF-8 filenames, CRC-32) and a minimal PDF image-page writer.
// No external dependency and no upload of confidential text to third-party converters.
const enc=new TextEncoder();
const bytes=x=>typeof x==='string'?enc.encode(x):x instanceof Uint8Array?x:new Uint8Array(x);
const crcTable=Uint32Array.from({length:256},(_,n)=>{for(let i=0;i<8;i++)n=(n&1)?0xedb88320^(n>>>1):n>>>1;return n>>>0;});
export function crc32(data){let c=0xffffffff;for(const b of data)c=crcTable[(c^b)&255]^(c>>>8);return (c^0xffffffff)>>>0;}
function header(n){const b=new Uint8Array(n),v=new DataView(b.buffer);return {b,u16:(i,x)=>v.setUint16(i,x,true),u32:(i,x)=>v.setUint32(i,x,true)};}
export function makeZip(files,now=new Date()){
 if(!files.length||files.length>65535)throw Error('Nombre de fichiers ZIP invalide.');
 const chunks=[],central=[];let offset=0,centralSize=0;const names=new Set();
 const date=((Math.max(1980,Math.min(2107,now.getFullYear()))-1980)<<9)|((now.getMonth()+1)<<5)|now.getDate(),time=(now.getHours()<<11)|(now.getMinutes()<<5)|(now.getSeconds()>>1);
 for(const f of files){
  if(names.has(f.name)||!f.name||f.name.includes('/')||f.name.includes('\\'))throw Error('Nom de fichier archive invalide.');names.add(f.name);
  const name=bytes(f.name),data=bytes(f.data),crc=crc32(data);
  if(name.length>65535||offset+data.length>0xffffffff-65536)throw Error('Archive trop volumineuse.');
  let h=header(30);h.u32(0,0x04034b50);h.u16(4,20);h.u16(6,0x800);h.u16(10,time);h.u16(12,date);h.u32(14,crc);h.u32(18,data.length);h.u32(22,data.length);h.u16(26,name.length);
  chunks.push(h.b,name,data);
  let c=header(46);c.u32(0,0x02014b50);c.u16(4,20);c.u16(6,20);c.u16(8,0x800);c.u16(12,time);c.u16(14,date);c.u32(16,crc);c.u32(20,data.length);c.u32(24,data.length);c.u16(28,name.length);c.u32(42,offset);
  central.push(c.b,name);offset+=30+name.length+data.length;centralSize+=46+name.length;
 }
 const end=header(22);end.u32(0,0x06054b50);end.u16(8,files.length);end.u16(10,files.length);end.u32(12,centralSize);end.u32(16,offset);
 return new Blob([...chunks,...central,end.b],{type:'application/zip'});
}
// PDF 1.4, one embedded JPEG per page. Text PDF also includes a TXT companion in the archive.
export function makeImagePdf(pages){
 if(!pages.length)throw Error('PDF vide.');
 const chunks=[],offsets=[0];let length=0;
 const add=x=>{const b=bytes(x);chunks.push(b);length+=b.length;};
 const obj=(id,body,stream)=>{offsets[id]=length;add(id+' 0 obj\n'+body);if(stream){add('\nstream\n');add(stream);add('\nendstream');}add('\nendobj\n');};
 add('%PDF-1.4\n');add(Uint8Array.of(37,226,227,207,211,10));
 obj(1,'<< /Type /Catalog /Pages 2 0 R >>');
 obj(2,'<< /Type /Pages /Count '+pages.length+' /Kids ['+pages.map((_,i)=>(3+3*i)+' 0 R').join(' ')+'] >>');
 pages.forEach((p,i)=>{
  if(!p.width||!p.height||!p.jpeg?.length)throw Error('Page PDF invalide.');
  const id=3+3*i,w=Number(p.pageWidth||595.28),h=Number(p.pageHeight||841.89);
  const margin=p.margin??0,ratio=Math.min((w-2*margin)/p.width,(h-2*margin)/p.height),dw=p.width*ratio,dh=p.height*ratio;
  const cmd=bytes('q '+dw.toFixed(3)+' 0 0 '+dh.toFixed(3)+' '+((w-dw)/2).toFixed(3)+' '+((h-dh)/2).toFixed(3)+' cm /Im0 Do Q\n');
  obj(id,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+w+' '+h+'] /Resources << /XObject << /Im0 '+(id+1)+' 0 R >> >> /Contents '+(id+2)+' 0 R >>');
  obj(id+1,'<< /Type /XObject /Subtype /Image /Width '+p.width+' /Height '+p.height+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+p.jpeg.length+' >>',p.jpeg);
  obj(id+2,'<< /Length '+cmd.length+' >>',cmd);
 });
 const xref=length;add('xref\n0 '+offsets.length+'\n0000000000 65535 f \n');for(let i=1;i<offsets.length;i++)add(String(offsets[i]).padStart(10,'0')+' 00000 n \n');
 add('trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n');
 return new Blob(chunks,{type:'application/pdf'});
}
const W=1240,H=1754,M=90;
function canvas(width,height){const c=document.createElement('canvas');c.width=width;c.height=height;return c;}
async function jpeg(c){const b=await new Promise((resolve,reject)=>c.toBlob(x=>x?resolve(x):reject(Error('Image PDF non générée.')),'image/jpeg',0.93));return new Uint8Array(await b.arrayBuffer());}
function* wrap(ctx,text,width){
 // Keep all text, even long unbroken LaTeX/URLs. Unicode is rendered by the browser.
 for(const source of String(text).replace(/\r\n?/g,'\n').split('\n')){
  let line='';
  for(const word of source.match(/\S+\s*|\s+/gu)||[]){
   if(ctx.measureText(line+word).width<=width){line+=word;continue;}
   if(line){yield line.trimEnd();line='';}
   if(ctx.measureText(word).width<=width){line=word;continue;}
   for(const ch of word){if(line&&ctx.measureText(line+ch).width>width){yield line;line='';}line+=ch;}
  }
  yield line.trimEnd();
 }
}
export async function textPdf(title,subtitle,blocks,check=()=>true){
 const pages=[];let c,ctx,y;
 function start(){c=canvas(W,H);ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,W,H);ctx.font='bold 30px system-ui, sans-serif';ctx.fillStyle='#223a56';ctx.fillText(title,M,M);ctx.font='21px system-ui, sans-serif';ctx.fillStyle='#556477';ctx.fillText(subtitle,M,M+35);ctx.strokeStyle='#b5a375';ctx.beginPath();ctx.moveTo(M,M+56);ctx.lineTo(W-M,M+56);ctx.stroke();y=M+99;}
 async function finish(){ctx.font='20px system-ui, sans-serif';ctx.fillStyle='#556477';ctx.fillText('Page '+(pages.length+1),M,H-45);const data=await jpeg(c);pages.push({width:W,height:H,jpeg:data});c.width=1;c.height=1;if(!check())throw Error('Export annulé : le contexte a changé.');}
 start();
 for(const b of blocks){
  const size=b.heading?29:24,lh=b.heading?39:34;
  const font=(b.heading?'bold ':'')+size+'px system-ui, sans-serif';
  ctx.font=font;
  const lines=[...wrap(ctx,b.text,W-2*M)];
  // Avoid isolating a heading at the very bottom.
  if(b.heading&&y+lh*2>H-90){await finish();start();}
  for(const line of lines){if(y+lh>H-90){await finish();start();}ctx.font=font;ctx.fillStyle=b.color||(b.heading?'#223a56':'#172233');ctx.fillText(line,M,y);y+=lh;}
  y+=b.heading?10:14;
 }
 await finish();return makeImagePdf(pages);
}
export async function mapPdf(dataUri){
 if(typeof dataUri!=='string'||!/^data:image\/png;base64,[A-Za-z0-9+/=\r\n]+$/.test(dataUri))throw Error('Image PNG Draw.io invalide.');
 const img=new Image();img.src=dataUri;await img.decode();
 if(!img.naturalWidth||!img.naturalHeight)throw Error('Carte image vide.');
 const scale=Math.min(1,6000/Math.max(img.naturalWidth,img.naturalHeight),Math.sqrt(16000000/(img.naturalWidth*img.naturalHeight)));
 const w=Math.max(1,Math.round(img.naturalWidth*scale)),h=Math.max(1,Math.round(img.naturalHeight*scale));
 const c=canvas(w,h),ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h);ctx.drawImage(img,0,0,w,h);
 const jpg=await jpeg(c);c.width=1;c.height=1;
 const ratio=w/h;const long=1440,short=Math.max(160,long*Math.min(ratio,1/ratio));
 return makeImagePdf([{jpeg:jpg,width:w,height:h,pageWidth:w>=h?long:short,pageHeight:w>=h?short:long,margin:10}]);
}
