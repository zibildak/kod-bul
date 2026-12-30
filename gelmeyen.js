// Gelmeyeni bul: günün ürünlerinden etiketi okutulmayanları çıkarır, listeyi resim olarak paylaşır.
// Kayıt telefonda durur: kb_gel = {tarih: {g: [gelen kodlar], s: [elle silinen kodlar]}}
const GLK='kb_gel';let glT=null,GL=new Map(),glD=null,glYayin=null,glSira=0,glAriyor=0,glDed=null,glGeri=[],glZ,glSif;
const glHepsi=()=>{try{const v=JSON.parse(localStorage.getItem(GLK));return v&&!Array.isArray(v)?v:{}}catch(e){return{}}};
function glYaz(){const h=glHepsi();delete h[glT];const y={[glT]:glD};for(const k of Object.keys(h).slice(0,7))y[k]=h[k];if(!glD.g.length&&!glD.s.length)delete y[glT];sakla(GLK,y)}
const glUrun=t=>{const i=T.indexOf(t);return i<0?[]:U.filter(u=>u.g.includes(i))};
const glKalan=()=>[...GL.values()].filter(u=>!glD.g.includes(u.kod)&&!glD.s.includes(u.kod));
const glGelen=()=>[...GL.keys()].filter(k=>glD.g.includes(k)).length;
const glGun=t=>gun(t)+' '+haftagun(t);

// 1. Gün seçimi
function glAc(){
  if(!veri)return;
  glCozucu();glGunCiz();ac($('gel1'));$('gelgun').scrollTop=0;
}
function glGunCiz(){
  const h=glHepsi(),c=$('gelgun'),k=el('div','tk');
  for(const t of T.slice(0,16)){
    const l=glUrun(t),d=h[t],n=d?l.filter(u=>d.g.includes(u.kod)).length:0,b=el('button','gun g'+new Date(t+'T12:00').getDay());
    b.append(el('small','',haftagun(t)),el('b','',par(t)[2]),el('small','',AY[par(t)[1]-1]),el('small','',n?n+' / '+l.length+' geldi':l.length+' ürün'));
    b.onclick=()=>glSec(t);k.append(b);
  }
  c.replaceChildren(k);
}
function glSec(t){
  glT=t;GL=new Map(glUrun(t).map(u=>[u.kod,u]));const d=glHepsi()[t]||{};glD={g:d.g||[],s:d.s||[]};glGeri=[];
  $('gel2b').textContent=glGun(t);$('gelhal').className='';glSayac();ac($('gel2'));glKamera();
}

// 2. Okutma
function glSayac(){
  const n=glGelen(),t=GL.size;
  $('gelsay').textContent=n+' / '+t+' ürün geldi';$('gelcub').style.width=(t?n/t*100:0)+'%';
  $('gelsif').hidden=!glD.g.length&&!glD.s.length;$('gelsif').textContent='Baştan başla';glSif=0;
}
async function glKamera(){
  glDur();const s=++glSira;$('gelizin').hidden=true;$('gelok').disabled=true;
  try{
    if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia)throw 0;
    const y=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1080}}});
    if(s!==glSira||!$('gel2').open)return y.getTracks().forEach(t=>t.stop());
    glYayin=y;const v=$('gelvid');v.srcObject=y;await v.play().catch(()=>{});
    const z=y.getVideoTracks()[0];try{if((z.getCapabilities().focusMode||[]).includes('continuous'))await z.applyConstraints({advanced:[{focusMode:'continuous'}]})}catch(e){}
    if(s===glSira)$('gelok').disabled=false;
  }catch(e){if(s!==glSira)return;$('gelizin').hidden=false}
}
function glDur(){glSira++;glAra(false);if(glYayin){glYayin.getTracks().forEach(t=>t.stop());glYayin=null}$('gelvid').srcObject=null}
// Telefonun kendi okuyucusu varsa o, yoksa (iPhone) jsQR
async function glCozucu(){
  if(glDed)return;
  try{if('BarcodeDetector' in window&&(await BarcodeDetector.getSupportedFormats()).includes('qr_code'))return glDed=new BarcodeDetector({formats:['qr_code']})}catch(e){}
  glJs();
}
let glJsY=null;
const glJs=()=>glJsY=glJsY||new Promise((t,r)=>{const s=document.createElement('script');s.src='jsqr.js';s.onload=t;s.onerror=()=>{glJsY=null;s.remove();r()};document.head.append(s)}).catch(()=>{});
const glTuval=document.createElement('canvas'),glC=glTuval.getContext('2d',{willReadFrequently:true});
async function glBak(n){
  const v=$('gelvid'),w=v.videoWidth,h=v.videoHeight;if(!w)return'';
  // Önce ortadaki çerçeve, arada bir görüntünün tamamı
  const m=Math.min(w,h),tam=n%4===3,a=tam?w:m*(n%4===2?.45:.75),b=tam?h:a,o=Math.min(1,(tam?1100:720)/Math.max(a,b));
  glTuval.width=Math.round(a*o);glTuval.height=Math.round(b*o);glC.drawImage(v,(w-a)/2,(h-b)/2,a,b,0,0,glTuval.width,glTuval.height);
  if(glDed)try{
    const X=glTuval.width/2,Y=glTuval.height/2,u=r=>Math.hypot(r.boundingBox.x+r.boundingBox.width/2-X,r.boundingBox.y+r.boundingBox.height/2-Y);
    const l=(await glDed.detect(glTuval)).filter(r=>r.rawValue).sort((p,q)=>u(p)-u(q));return l.length?l[0].rawValue:'';
  }catch(e){glDed=null}
  if(!window.jsQR){await glJs();if(!window.jsQR)return''}
  const r=jsQR(glC.getImageData(0,0,glTuval.width,glTuval.height).data,glTuval.width,glTuval.height,{inversionAttempts:'dontInvert'});
  return r?r.data:'';
}
function glAra(a){glAriyor=a?glAriyor+1||1:0;$('gelok').classList.toggle('ariyor',!!a);$('gelok').querySelector('b').textContent=a?'Okunuyor…':'Okut';$('gelcer').classList.toggle('ariyor',!!a)}
let glNo=0;
async function glOkut(){
  if(glAriyor){glNo++;return glAra(false)}
  const no=++glNo;$('gelhal').className='';glAra(true);
  const bit=performance.now()+7000;
  for(let n=0;no===glNo&&glAriyor&&performance.now()<bit;n++){
    const s=await glBak(n);if(no!==glNo||!glAriyor)return;
    if(s){glAra(false);return glSonuc(s)}
    await new Promise(r=>setTimeout(r,30));
  }
  if(no===glNo&&glAriyor){glAra(false);glHal('yok','Okunamadı','Etikete yaklaş, tekrar bas');glSes('yok')}
}
// Etiketten çıkan yazıdaki ürün kodu
function glKod(s){
  const l=(s.match(/\d+/g)||[]).map(x=>x.replace(/^0+/,''));
  return l.find(x=>GL.has(x))||[...GL.keys()].find(k=>k.length>5&&l.some(x=>x.includes(k)))||l.find(x=>UK.has(x))||'';
}
function glSonuc(s){
  const k=glKod(s),u=GL.get(k);
  if(!u){const d=UK.get(k);glHal('yok','Bu günün listesinde yok',d?d.ad+' '+d.kod:s.slice(0,40));return glSes('yok')}
  if(glD.g.includes(k)){glHal('tekrar','Zaten okundu',u.ad+' '+k);return glSes('tekrar')}
  glD.g.push(k);glD.s=glD.s.filter(x=>x!==k);glYaz();glSayac();glHal('geldi','Geldi',u.ad+' '+k);glSes('geldi');
}
function glHal(c,b,y){const h=$('gelhal');h.className='';h.children[0].textContent=b;h.children[1].textContent=y;void h.offsetWidth;h.className='on '+c;clearTimeout(glZ);glZ=setTimeout(()=>h.className='',c==='geldi'?1500:2600)}
function glSes(c){
  try{navigator.vibrate&&navigator.vibrate(c==='yok'?[90,70,90]:60)}catch(e){}
  if(!SES)return;
  const N={geldi:[[1500,0,.09],[2100,.1,.14]],tekrar:[[1100,0,.12]],yok:[[260,0,.16],[200,.2,.24]]}[c];
  try{for(const[f,b,u] of N){const t=SES.currentTime+.01+b,o=SES.createOscillator(),g=SES.createGain();o.type='square';o.frequency.value=f;g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(.16,t+.005);g.gain.setValueAtTime(.16,t+u-.02);g.gain.linearRampToValueAtTime(.0001,t+u);o.connect(g).connect(SES.destination);o.start(t);o.stop(t+u+.01)}}catch(e){}
}

// 3. Gelmeyenler
function glListe(){
  const l=glKalan();glDurum();
  $('gellis').replaceChildren(...l.map(u=>{
    const r=el('li'),y=el('div','y'),b=el('button','gelx'),i=el('span','r');
    if(u.r){const m=new Image();m.loading='lazy';m.alt='';m.onerror=()=>m.remove();m.src=resim(u);i.append(m)}
    y.append(el('b','',u.ad),el('strong','',u.kod));if(u.s)y.append(el('span','s',uyari(u)));
    b.setAttribute('aria-label',u.ad+' listeden sil');b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="m5 5 14 14M19 5 5 19"/></svg>';
    b.onclick=()=>{glD.s.push(u.kod);glGeri.push(u.kod);glYaz();r.remove();glDurum()};
    r.append(i,y,b);return r}));
}
function glDurum(){
  const n=glKalan().length;$('gel3s').textContent=glGun(glT)+', '+n+' ürün';
  $('gelbos').hidden=!!n;$('gelnot').hidden=!n;$('gelgeri').hidden=!glGeri.length;$('gelpay').disabled=!n;
}
function glResim(l){
  const iki=l.length>24,G=iki?1500:1080,P=40,S=iki?(G-P*3)/2:G-P*2,F='-apple-system,Roboto,"Segoe UI",Arial,sans-serif',c=document.createElement('canvas'),x=c.getContext('2d');
  const AF='600 34px '+F,KF='800 42px '+F;x.font=KF;const kw=Math.max(...l.map(u=>x.measureText(u.kod).width));x.font=AF;
  const bol=a=>{const r=[''];for(const k of a.split(' ')){const d=(r[r.length-1]+' '+k).trim();if(x.measureText(d).width<=S-kw-66)r[r.length-1]=d;else r.push(k)}return r.filter(Boolean).slice(0,3)};
  const R=l.map(u=>{const s=bol(u.ad+(u.s===1||u.s===3?' (kodu kontrol et)':''));return{u,s,h:Math.max(78,s.length*42+36)}}),yar=iki?Math.ceil(l.length/2):l.length,K=[R.slice(0,yar),R.slice(yar)],B=170;
  c.width=G;c.height=B+P/2+Math.max(...K.map(k=>k.reduce((t,r)=>t+r.h,0)))+P;
  x.fillStyle='#fff';x.fillRect(0,0,G,c.height);x.fillStyle='#d8111f';x.fillRect(0,0,G,B);
  x.fillStyle='#fff';x.textBaseline='middle';x.font='800 56px '+F;x.fillText('Gelmeyen ürünler',P,62);x.font='600 36px '+F;x.fillText(glGun(glT)+', '+l.length+' ürün',P,124);
  K.forEach((k,i)=>{let y=B+P/2;const X=P+i*(S+P);k.forEach((r,j)=>{
    if(j%2===0){x.fillStyle='#f3f3f5';x.fillRect(X,y,S,r.h)}
    x.fillStyle='#17171a';x.font=AF;x.textAlign='left';r.s.forEach((s,n)=>x.fillText(s,X+18,y+r.h/2+(n-(r.s.length-1)/2)*42));
    x.font=KF;x.textAlign='right';x.fillText(r.u.kod,X+S-18,y+r.h/2);y+=r.h})});
  return c;
}
async function glPaylas(){
  const c=glResim(glKalan()),ad='gelmeyenler-'+glT+'.png';
  if(window.KodBulTel)return KodBulTel.paylas(c.toDataURL('image/png').split(',')[1],ad);  // telefondaki kendi uygulamamız
  const b=await new Promise(r=>c.toBlob(r,'image/png')),d=new File([b],ad,{type:'image/png'});
  if(navigator.canShare&&navigator.canShare({files:[d]}))try{return await navigator.share({files:[d]})}catch(e){if(e.name==='AbortError')return}
  const a=el('a');a.href=URL.createObjectURL(b);a.download=ad;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),9000);
}

$('gelac').onclick=glAc;$('gelok').onclick=glOkut;$('gelizinb').onclick=glKamera;
$('gelbit').onclick=()=>{glGeri=[];glDur();glListe();ac($('gel3'));$('gellis').parentNode.scrollTop=0};
$('gelsif').onclick=()=>{if(!glSif){glSif=1;$('gelsif').textContent='Emin misin?';setTimeout(()=>{if(glSif)glSayac()},3000);return}glD={g:[],s:[]};glYaz();glSayac()};
$('gelgeri').onclick=()=>{const k=glGeri.pop();glD.s=glD.s.filter(x=>x!==k);glYaz();glListe()};
$('gelpay').onclick=glPaylas;
$('gel2').addEventListener('close',()=>{glDur();if(veri)glGunCiz()});
$('gel3').addEventListener('close',()=>{if($('gel2').open){glSayac();glKamera()}});
document.addEventListener('visibilitychange',()=>{if(!$('gel2').open||$('gel3').open)return;document.hidden?glDur():glKamera()});
