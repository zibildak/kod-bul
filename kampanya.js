// Kampanya listesi: KampanyaBim uygulamasının ekranı ve akışı. Turuncu düğme etiketi okur (QR'dan kod ve fiyat, yazıdan ad), yeşil düğme listeye ekler, Excel paylaşılır.
// Hepsi telefonda kalır: kb_kam = {ad, mk, spot, ham, l: [{k: kod, a: ad, f: fiyat, n: adet}]}, kb_kamd = son dosyalar
const kmO={ad:'',mk:'',spot:false,ham:false,l:[]};try{Object.assign(kmO,JSON.parse(localStorage.getItem('kb_kam')))}catch(e){}if(!Array.isArray(kmO.l))kmO.l=[];
const kmYaz=()=>sakla('kb_kam',kmO),kmOran=()=>kmO.spot?.7:.8,kmPara=x=>x.toLocaleString('tr-TR',{minimumFractionDigits:2,maximumFractionDigits:2});
const kmZarar=u=>(u.f-u.f*kmOran())*u.n,kmBuyuk=s=>s.toLocaleUpperCase('tr').replace(/\s+/g,' ').trim();
let kmYayin=null,kmSira=0,kmNo=0,kmModul=null,kmInen=0;
const kmOku=()=>kmModul||(kmModul=import('./etiket/oku.js?v=4').then(m=>m.hazirla(y=>{kmInen=y;kmDurumYaz()}).then(()=>{kmInen=100;return m})).catch(e=>{kmModul=null;throw e}));

// "1.249,00" ya da "119.00"
function kmSayi(s){s=String(s).replace(/[^\d.,]/g,'');if(s.includes(','))s=s.replace(/\./g,'').replace(',','.');else if(/^\d{1,3}(\.\d{3})+$/.test(s))s=s.replace(/\./g,'');const x=parseFloat(s);return x>0?Math.round(x*100)/100:0}
// QR: "1644436-119,00", baştaki sıfırlar koda girmez
function kmQr(s){const m=/^\s*0*(\d{3,9})\s*(?:-|$)(?:.*-)?\s*([\d.,]*)\s*$/.exec(s);return m?{k:m[1],f:kmSayi(m[2])}:null}

// 1. Ekran
function kmSay(){$('kamsay').textContent='LİSTEDE '+kmO.l.length+' ÜRÜN VAR';$('kamsay').disabled=!kmO.l.length}
function kmBosalt(){$('kfk').value=$('kfa').value=$('kff').value='';$('kfn').value=1}
function kmAc(){$('kamad').value=kmO.ad;$('kammk').value=kmO.mk;$('kamspot').checked=kmO.spot;$('kamham').checked=kmO.ham;kmSay();const y=oku('kb_kamy');if(y&&y.length===2)kmYer(y[0]*innerWidth,y[1]*innerHeight);kmKamera();kmOku().catch(()=>{});kmQrHaz()}
function kmKapan(){kmDur()}
function kmEkle(){
  document.activeElement&&document.activeElement.blur();
  const u={k:$('kfk').value.replace(/\D/g,'').replace(/^0+/,''),a:kmBuyuk($('kfa').value),f:kmSayi($('kff').value),n:parseInt($('kfn').value)||0};
  const x=!u.k?['kfk','Ürün kodu eksik']:!u.a?['kfa','Ürün adı eksik']:!u.f?['kff','Satış fiyatı eksik']:u.n<1?['kfn','Adet eksik']:null;
  if(x){bildir(x[1]);return $(x[0]).focus()}
  const i=kmO.l.findIndex(y=>y.k===u.k);if(i>=0)kmO.l[i]=u;else kmO.l.push(u);
  kmNo++;kmHal('');kmBosalt();kmYaz();kmSay();bildir(i>=0?'Listede vardı, güncellendi':'Listeye eklendi');
}
function kmListe(){
  $('kamlis').replaceChildren(...kmO.l.map((u,i)=>{
    const r=el('li'),y=el('button','y'),b=el('button','gelx'),h=el('span','h');
    h.append(kmPara(u.f)+' → ',el('b','',kmPara(u.f*kmOran())),' ₺, '+u.n+' adet');y.append(el('b','',u.a),el('span','kd',u.k),h);y.setAttribute('aria-label',u.a+' düzelt');
    y.onclick=()=>{$('kfk').value=u.k;$('kfa').value=u.a;$('kff').value=kmPara(u.f).replace(/\./g,'');$('kfn').value=u.n;kapat()};
    b.setAttribute('aria-label',u.a+' listeden sil');b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="m5 5 14 14M19 5 5 19"/></svg>';
    b.onclick=()=>{kmO.l.splice(i,1);kmYaz();kmSay();kmO.l.length?kmListe():kapat()};
    r.append(y,b);return r}));
}

// 2. Kamera: sekme açıkken hep açık durur, böylece düğmeye basınca netlik hazırdır
async function kmKamera(){
  kmDur();const s=++kmSira,acik=()=>s===kmSira&&document.body.dataset.sekme==='kam'&&!document.hidden;$('kamizin').hidden=true;
  try{
    const M=navigator.mediaDevices;if(!M||!M.getUserMedia)throw 0;const iste=(w,h)=>M.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:w},height:{ideal:h}}});
    let y;try{y=await iste(2560,1440)}catch(e){if(e&&e.name==='NotAllowedError')throw e;y=await iste(1280,720)}
    y=await kmMercek(y,2560,1440);
    // Çok mercekli Android'de geniş açılı ya da netlemeyen mercek gelebiliyor: ana mercek 0 numaradır
    try{const ad=y.getVideoTracks()[0].label,m=/camera2?\s*(\d+).*back/i.exec(ad);if(m&&m[1]!=='0'){const d=(await M.enumerateDevices()).find(d=>d.kind==='videoinput'&&/camera2?\s*0\b.*back/i.test(d.label));
      if(d){y.getTracks().forEach(t=>t.stop());try{y=await M.getUserMedia({audio:false,video:{deviceId:{exact:d.deviceId},width:{ideal:2560},height:{ideal:1440}}})}catch(e){y=await iste(1280,720)}}}}catch(e){}
    if(!acik())return y.getTracks().forEach(t=>t.stop());
    kmYayin=y;const v=$('kamvid'),z=y.getVideoTracks()[0];v.srcObject=y;await v.play().catch(()=>{});
    // Yakınlaştırma yok: etiket ortalanınca soldaki QR kadrajdan çıkıyordu
    try{const C=z.getCapabilities();if((C.focusMode||[]).includes('continuous'))await z.applyConstraints({advanced:[{focusMode:'continuous'}]})}catch(e){}
    if(s!==kmSira)return;
    z.onended=()=>{if(s===kmSira)kmDur(),$('kamizin').hidden=false};
  }catch(e){if(s===kmSira&&acik())$('kamizin').hidden=false}
}
// iPhone Pro'nun ana merceği 20 cm'den yakını netleyemez; birleşik kamera yakında kendisi yakın çekim merceğine geçer
async function kmMercek(y,w,h){
  if(!IOS)return y;
  try{
    const M=navigator.mediaDevices,ad=y.getVideoTracks()[0].label;if(/triple|üçlü|dual wide|çift geniş/i.test(ad))return y;
    const l=(await M.enumerateDevices()).filter(d=>d.kind==='videoinput'&&/back|arka/i.test(d.label)),d=l.find(d=>/triple|üçlü/i.test(d.label))||l.find(d=>/dual wide|çift geniş/i.test(d.label));if(!d)return y;
    y.getTracks().forEach(t=>t.stop());
    try{y=await M.getUserMedia({audio:false,video:{deviceId:{exact:d.deviceId},width:{ideal:w},height:{ideal:h}}});const z=y.getVideoTracks()[0],g=z.getSettings().zoom;if(g&&g<1)await z.applyConstraints({advanced:[{zoom:1}]}).catch(()=>{});return y}
    catch(e){return await M.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:w},height:{ideal:h}}})}
  }catch(e){return y}
}
function kmDur(){kmSira++;kmNo++;kmHal('');if(kmYayin){kmYayin.getTracks().forEach(t=>t.stop());kmYayin=null}$('kamvid').srcObject=null}
// Çerçevenin hâli: '' bekliyor, 'ara' QR arıyor, 'ad' ad okunuyor, 'tamam'
let kmH='',kmIz={};
function kmHal(h){kmH=h;$('kamkam').className=h;$('kamtara').classList.toggle('ariyor',h==='ara'||h==='ad');kmDurumYaz()}
function kmDurumYaz(){$('kamnot').textContent=kmH==='ara'?'Etiketi çerçeveye al':kmH==='ad'?(kmInen<100&&kmInen?'Ad okuyucu iniyor, %'+kmInen:'✓  Ürün adını çerçevede tut'):kmH==='tamam'?'✓  Okundu':'Hedefi çerçeveye hizalayın'}

// 3. QR: telefonun kendi okuyucusu ile üç arka plan okuyucusu aynı anda, her biri ayrı karede ve ayrı ayarla arar
const kmYuva=[0,1,2].map(()=>({t:document.createElement('canvas'),b:document.createElement('canvas'),w:null,bek:new Map(),i:0}));
let kmSayfada=null;const kmBetik=a=>new Promise((t,r)=>{const s=document.createElement('script');s.src=a;s.onload=t;s.onerror=()=>{s.remove();r()};document.head.append(s)});
const kmQrSayfada=()=>kmSayfada||(kmSayfada=kmBetik('etiket/qr.js').then(()=>kmBetik('etiket/qr-is.js')).catch(e=>{kmSayfada=null;throw e}));
function kmQrHaz(){for(const y of kmYuva)if(!y.w&&!y.yok)try{y.w=new Worker('etiket/qr-is.js');y.w.onmessage=e=>{const f=y.bek.get(e.data.i);y.bek.delete(e.data.i);if(f)f(e.data.l)};y.w.onerror=()=>{y.w=null;y.yok=true;for(const f of y.bek.values())f(null);y.bek.clear()}}catch(e){y.yok=true}}
async function kmCoz(y,d,v,egik){  // arka plan açılamazsa sayfada
  kmQrHaz();if(y.w){const l=await new Promise(t=>{const i=++y.i;y.bek.set(i,t);y.w.postMessage({i,d,v,e:egik},[d.data.buffer])});return l||[]}
  try{await kmQrSayfada();return await qrCoz(d,v,egik)}catch(e){return[]}
}
// [bant, genişlik, keskinleştirme]: bant, ekranda görünen yüksekliğin katı
const KMV=[[1.8,0],[1.15,1080,[1,3,6,16]],[1.15,1620,[1,4,8,24]],[1.15,1620,[0,4,4,20]],[1.15,2160],[1.15,2160,[2,5,8,30]]];
const KMK={v:$('kamvid'),k:$('kamkam'),uygun:kmQr};  // hangi kamera görüntüsü; gelmeyen.js kendi ekranını verir
// El titrerken karelerin çoğu bulanıktır: son karelerin netliği ölçülür, her okuyucu en net ve daha bakmadığı kareyi alır
const kmOrn=document.createElement('canvas'),kmHav=[0,1,2,3].map(()=>({c:document.createElement('canvas'),net:0,t:-1e9,no:0}));let kmOrT=0,kmEnNet=0,kmKNo=0,kmOrK=null;
function kmOrnek(K){
  const{v,k}=K,w=v.videoWidth,h=v.videoHeight,z=performance.now();if(!w||!k.clientWidth)return;
  if(kmOrK!==K||z-kmOrT>1500){kmOrK=K;kmEnNet=0;for(const e of kmHav)e.t=-1e9}
  if(z-kmOrT<40||(v.currentTime===kmOrn.an&&z-kmOrT<150))return;kmOrT=z;kmOrn.an=v.currentTime;
  const o=Math.max(k.clientWidth/w,k.clientHeight/h),a=Math.round(Math.min(w,k.clientWidth/o)),b=Math.round(Math.min(h,k.clientHeight/o*1.8,a*1.15)),x=(w-a)/2,y=(h-b)/2;
  const W=kmOrn.width=400,H=kmOrn.height=Math.round(Math.min(b,k.clientHeight/o)*400/a),g=kmOrn.getContext('2d',{willReadFrequently:true});g.drawImage(v,x,(h-H*a/400)/2,a,H*a/400,0,0,W,H);
  const p=g.getImageData(0,0,W,H).data;let t=0;for(let r=1;r<H;r+=2)for(let c=1;c<W;c+=2){const i=(r*W+c)*4,m=p[i+1],e=p[i-3]-m,f=p[i+1-W*4]-m;t+=e*e+f*f}
  kmEnNet=Math.max(t,kmEnNet*.96);if(t<kmEnNet*.72)return;
  const e=kmHav.reduce((a,b)=>z-a.t>900?a:z-b.t>900||b.net<a.net?b:a);if(z-e.t<900&&e.net>t&&kmHav.some(x=>x.t>z-200))return;
  e.c.width=a;e.c.height=b;e.c.getContext('2d',{willReadFrequently:true}).drawImage(v,x,y,a,b,0,0,a,b);e.net=t;e.t=z;e.no=++kmKNo;
}
async function kmKare(c,K){  // c: okuyucunun kendi tuvali
  const son=performance.now()+260;c.gor=c.gor||new Set();
  for(;;){
    kmOrnek(K);const z=performance.now(),e=kmHav.filter(e=>z-e.t<900&&!c.gor.has(e.no)).sort((a,b)=>b.net-a.net)[0];
    if(e){c.gor.add(e.no);if(c.gor.size>40)c.gor=new Set([...c.gor].slice(-10));c.width=e.c.width;c.height=e.c.height;c.getContext('2d',{willReadFrequently:true}).drawImage(e.c,0,0);return 1}
    if(z>son)return 0;await new Promise(t=>setTimeout(t,20));
  }
}
async function kmBak(y,n,K){  // y yuvasıyla bir kare al ve QR ara
  const{v,k}=K,w=v.videoWidth,h=v.videoHeight;if(!w||!k.clientWidth){await new Promise(t=>setTimeout(t,60));return null}
  const o=Math.max(k.clientWidth/w,k.clientHeight/h),a=Math.round(Math.min(w,k.clientWidth/o)),c=y.t;if(!await kmKare(c,K))return null;const b=c.height,uy=l=>l.map(r=>({...r,q:kmKose(r.q)})).map(r=>({...r,b:Math.hypot(r.q[1].x-r.q[0].x,r.q[1].y-r.q[0].y)})).filter(r=>K.uygun(r.s)).sort(K.orta?(p,q)=>Math.hypot(p.q[0].x-a/2,p.q[0].y-b/2)-Math.hypot(q.q[0].x-a/2,q.q[0].y-b/2):(a,b)=>b.b-a.b)[0]||null;
  if(glDed&&y===kmYuva[0])try{const r=uy((await glDed.detect(c)).map(r=>({s:r.rawValue,q:r.cornerPoints.map(p=>({x:p.x,y:p.y}))})));if(r)return r}catch(e){glDed=null}
  const[bant,W,ks]=KMV[n%KMV.length],H=Math.min(b,Math.round(k.clientHeight/o*bant)),x=Math.round(Math.min(W||a,Math.sqrt(3.6e6*a/H))),z=x/a,t=y.b,ust=(b-H)/2;t.width=x;t.height=Math.round(H*z);const g=t.getContext('2d',{willReadFrequently:true});g.imageSmoothingQuality='high';g.drawImage(c,0,ust,a,H,0,0,t.width,t.height);
  return uy((await kmCoz(y,g.getImageData(0,0,t.width,t.height),ks||null,n%7===6)).map(r=>({s:r.s,q:r.q.map(p=>({x:p.x/z,y:p.y/z+ust}))})));
}
// Bütün yuvalar birden: ilk bulan kazanır. surekli değilse her yuva bir kez bakar.
function kmAra(n,devam,surekli,K=KMK){
  return new Promise(t=>{let kal=kmYuva.length,bit=false;kmYuva.forEach(async(y,i)=>{
    for(let j=n;!bit&&devam();j++){let r=null;try{r=await kmBak(y,j*kmYuva.length+i,K)}catch(e){}if(r&&!bit){bit=true;return t({...r,c:y.t})}if(!surekli)break;await new Promise(c=>setTimeout(c,r===null&&y.yok?30:4))}
    if(!--kal&&!bit)t(null)})});
}
// QR okunamıyorsa: etiketin altında yazıyla duran kod ve fiyat okunur. Listemizdeki kod hemen, bilinmeyen kod birkaç kare aynı okununca kabul edilir.
const kmYazT=document.createElement('canvas');let kmYazN=0;
async function kmYaziBak(M,K,fiyatli){if(!await kmKare(kmYazT,K))return null;const r=await M.yazidanOku(kmYazT,fiyatli,kmYazN++%3===2?1056:736);return r&&r.kod?r:null}
async function kmYazidan(devam,K=KMK,bilinen=k=>UK.has(k)||UK.has('0'+k),fiyatli=true){
  let M;try{M=await kmOku()}catch(e){return null}
  const O={},F={},G={};let son=null,ek=0;
  while(devam()){
    let r=null;try{r=await kmYaziBak(M,K,fiyatli)}catch(e){}if(!devam())return null;
    if(!r){await new Promise(c=>setTimeout(c,40));continue}
    O[r.kod]=(O[r.kod]||0)+1;G[r.kod]=Math.min(G[r.kod]||1,r.guven);if(r.f)F[r.kod+'-'+r.f]=(F[r.kod+'-'+r.f]||0)+1;
    const rakip=Math.max(0,...Object.keys(O).filter(k=>k!==r.kod).map(k=>O[k])),emin=bilinen(r.kod);
    if(!emin&&(O[r.kod]-rakip<2||(O[r.kod]-rakip<4&&G[r.kod]<.97)))continue;  // tek rakam yanlış okunabilir: net iki kare ya da fazladan dört kare
    const f=Object.keys(F).filter(x=>x.startsWith(r.kod+'-')).sort((a,b)=>F[b]-F[a])[0];
    if(fiyatli&&(!f||F[f]<2)&&++ek<4)continue;  // kod tamam, fiyat için birkaç kare daha
    return{s:r.kod,emin,f:f?+f.slice(r.kod.length+1):0,fk:!!f&&F[f]>1,q:r.q,b:Math.hypot(r.q[1].x-r.q[0].x,r.q[1].y-r.q[0].y),c:kmYazT,yazi:true};
  }
  return null;
}
// İkisi birlikte: QR hemen aranır, 0,2 saniyede bulunmazsa yazıdan okuma da başlar. Titrek görüntüde yazı QR'dan çok daha sık okunuyor.
async function kmBul(devam,K=KMK,bilinen,fiyatli){
  let bit=false;const d=()=>!bit&&devam();
  const r=await new Promise(t=>{let kal=2;const s=r=>{if(r&&!bit){bit=true;t(r)}else if(!--kal)t(null)};
    kmAra(0,d,true,K).then(s,()=>s(null));setTimeout(()=>d()?kmYazidan(d,K,bilinen,fiyatli).then(s,()=>s(null)):s(null),200)});
  bit=true;return r;
}
// Köşeleri sol üstten başlat (raf etiketi hep düz durur)
function kmKose(q){let e=0;q.forEach((p,i)=>{if(p.x+p.y<q[e].x+q[e].y)e=i});return[0,1,2,3].map(i=>q[(e+i)%4])}


// Kelime düzeltme yalnız yardımcıdır: listemizde spotlar var, kampanya ürünleri ise çoğunlukla liste ürünü. Nokta ve çengeller görüntüden okunur,
// burada kalan tek tük eksik tamamlanır (PEYNIR → PEYNİR). Türkçede olabilecek bir I'ya dokunulmaz (BUĞDAYLI, FAMILY).
let kmSoz=null,kmSozV=null;const kmKat=s=>s.replace(/[ÇĞİÖŞÜ]/g,c=>({'Ç':'C','Ğ':'G','İ':'I','Ö':'O','Ş':'S','Ü':'U'})[c]);
function kmDuzelt(k){
  if(k.length<4)return k;
  if(kmSozV!==veri){kmSozV=veri;kmSoz=new Map();for(const u of U)for(const w of u.ad.toLocaleUpperCase('tr').split(/[^A-ZÇĞİÖŞÜ]+/))if(w.length>2){const a=kmKat(w);let m=kmSoz.get(a);if(!m)kmSoz.set(a,m=new Map());m.set(w,(m.get(w)||0)+1)}}
  const m=kmSoz.get(kmKat(k));if(!m)return kmYakin(k);const[e,n]=[...m].sort((a,b)=>b[1]-a[1])[0];
  if(e===k||n<2*(m.get(k)||0)||[...k].some((c,i)=>c!==e[i]&&!/[IGSC]/.test(c))&&(n<5||m.has(k)))return k;  // O/Ö, U/Ü yalnız kelime hep öteki türlü yazılıyorsa
  if([...k].some((c,i)=>/[ÖÜOU]/.test(c)&&c!==e[i]))return e;
  const I=[...k].some((c,i)=>c==='I'&&e[i]==='İ');if(!I)return e;
  return(/[ÇĞİÖŞÜ]/.test(k)&&(/[Eİ]/.test(k)||!/[AOU]/.test(k)))||(n>=15&&!m.has(k))?e:k;  // yabancı markaya (NIVEA) nokta koymamak için: kelimede başka Türkçe harf olmalı ya da PEYNİR gibi çok bilinmeli
}
function kmYakin(k){  // listede hiç geçmeyen kelime: arada düşmüş tek Türkçe harf (KAIT → KAĞIT)
  const a=kmKat(k),n=a.length;if(n<4||/[^A-Z]/.test(a))return k;const l=[];
  for(const[b,m]of kmSoz){
    if(b.length!==n+1)continue;let i=0;while(i<n&&a[i]===b[i])i++;if(a.slice(i)!==b.slice(i+1))continue;
    const[w,s]=[...m].sort((x,y)=>y[1]-x[1])[0];if(/[ÇĞİÖŞÜ]/.test(w[i])&&s>=8)l.push([w,s]);
  }
  l.sort((x,y)=>y[1]-x[1]);return l.length&&(!l[1]||l[0][1]>=4*l[1][1])?l[0][0]:k;
}
// Turuncu düğme: QR bulunana kadar arar. Bulununca kod ve fiyat hemen yazılır, ad ilk okunan kareyle dolar, sonraki karelerle doğrulanır.
async function kmOkut(){
  if(kmH==='ara'||kmH==='ad'){kmNo++;return kmHal('')}
  if(!kmYayin)return kmKamera();
  document.activeElement&&document.activeElement.blur();glCozucu();
  kmIz={};const bas=performance.now(),no=++kmNo,var_=()=>no===kmNo&&kmYayin;kmBosalt();kmHal('ara');$('kam').scrollIntoView();
  const r=await kmBul(var_);if(!r||!var_())return;
  kmIz.qr=Math.round(performance.now()-bas);kmIz.px=Math.round(r.b);
  const u=r.yazi?{k:r.s,f:r.f}:kmQr(r.s),e=kmO.l.find(x=>x.k===u.k),d=UK.get(u.k)||UK.get('0'+u.k);
  $('kfk').value=u.k;$('kff').value=u.f?kmPara(u.f).replace(/\./g,''):'';glSes('geldi');
  if(e){$('kfa').value=e.a;$('kfn').value=e.n;kmHal('tamam');return bildir('Bu ürün listede var')}
  kmIz.y=r.yazi?'yazı':'QR';kmHal('ad');const a=await kmAdBul(r,u.k,var_);if(!var_())return;kmOlcu(performance.now()-bas);
  if(!a.ad&&d&&!$('kfa').value)$('kfa').value=kmBuyuk(d.ad);
  kmHal('tamam');if(!$('kfa').value){kmHal('');bildir('Ad okunamadı, elle yaz')}else if(r.yazi&&!r.emin)bildir('Kodu kontrol et');else if(r.yazi&&!r.fk)bildir(u.f?'Fiyatı kontrol et':'Fiyat okunamadı, elle yaz');else if(!a.kesin)bildir('Adı kontrol et');
}
// Yalnız sahibinin telefonunda: ne kadar sürede, hangi görüntüyle okunduğu
function kmOlcu(t){if(localStorage.getItem('kb_sahip')!==SAHIP)return;const v=$('kamvid'),i=x=>(x/1000).toFixed(1);document.querySelector('.kmg').textContent=`${v.videoWidth}x${v.videoHeight} · ${kmIz.y} ${kmIz.px} px ${i(kmIz.qr)} sn · toplam ${i(t)} sn · ${glDed?'G':'-'}${self.crossOriginIsolated?4:1}`}
// Okunan kelimeler listemizdeki adda da geçiyorsa ikinci kareye gerek yok
function kmUyar(ad,k){const d=UK.get(k)||UK.get('0'+k);if(!d)return false;const H=kmBuyuk(d.ad).split(/[^A-ZÇĞİÖŞÜ0-9%]+/),L=H.map(kmKat),w=kmKat(ad).split(' ').filter(x=>x.length>2);return w.length>1&&w.every(x=>L.includes(x))&&L.filter(x=>x.length>2).every(x=>w.includes(x))&&ad.split(' ').map(x=>{const i=L.indexOf(kmKat(x));return i<0?x:H[i]}).join(' ')}
// Okumaların çoğunluğu: harfleri aynı çıkanlar bir oydur, satır atlamış okuma da tam olana oy verir.
// Noktalar ve çengeller kolay düşer: net bir okumada görülen işaret alınır, bulanıkta çoğunluk aranır.
function kmOyla(L,benzer){
  const p=s=>s.guven+Math.min(s.ad.length,40)/100-(s.serbest?.3:0),K=s=>' '+kmKat(s.ad)+' ';
  const l=L.map(s=>{const y=L.filter(x=>K(x)===K(s)),z=s.guven>.85&&!s.serbest?L.filter(x=>K(x)!==K(s)&&K(s).includes(K(x))):[];return{...s,y,oy:y.length+z.length,yakin:L.filter(x=>benzer(x.ad,s.ad)>.85).length,qr:[...y,...z].some(x=>!x.serbest)}}).sort((a,b)=>b.qr-a.qr||b.oy-a.oy||b.yakin-a.yakin||p(b)-p(a));
  const e=l[0];return{...e,ad:[...e.ad].map((c,i)=>{const m={},n={};for(const x of e.y){const h=x.ad[i];m[h]=(m[h]||0)+1;if(x.guven>.93)n[h]=1}const t=Object.keys(m).find(k=>/[ÇĞİÖŞÜ]/.test(k)&&(m[k]*2>e.y.length||(n[k]&&m[k]*3>=e.y.length)));return t||kmKat(c)}).join('')};
}
async function kmAdBul(r,k,var_){const yazi=r.yazi;  // QR kadrajdan çıksa da ad okunur; aynı ad iki kez okununca biter. Hiç okunamadıysa vazgeçilene kadar arar.
  const kop=c=>{const k=document.createElement('canvas');k.width=c.width;k.height=c.height;k.getContext('2d',{willReadFrequently:true}).drawImage(c,0,0);return k};let kay=kop(r.c);  // okuyucu iniyorsa bile bu kare elde
  let M;try{M=await kmOku()}catch(e){return{ad:''}}
  let en={ad:'',guven:0},elle=false,q=r.q,serbest=false,hata=0,yok=0;const f=$('kfa'),bas=performance.now(),L=[];
  for(let n=0;var_();n++){
    if(kay){
      let s;try{s=await M.adOku(kay,q,kmO.ham?null:kmDuzelt,serbest);hata=0}catch(e){if(++hata>2)return en;s={ad:''}}
      if(!var_())break;
      if(s.ad){
        if(f.value!==(en.ad||''))elle=true;  // kullanıcı yazmaya başladıysa dokunma
        s.serbest=serbest;const bil=!serbest&&kmUyar(s.ad,k);if(bil)s.ad=bil;L.push(s);en=kmOyla(L,M.benzer);
        if(!elle)f.value=en.ad;
        if(bil||en.oy>1||en.yakin>2)return{...en,kesin:bil||en.qr};  // yalnız QR'sız karelerden okunduysa kullanıcı bir baksın
      }
      kmIz.n=n+1;kmIz.ad=Math.round(performance.now()-bas);
    }
    if(en.ad&&performance.now()-bas>8000)break;
    if(yazi){let y=null;try{y=await kmYaziBak(M,KMK,false)}catch(e){}r=y?{s:M.benzer(y.kod,k)>.7?k:y.kod,q:y.q,c:kmYazT}:null}else r=await kmAra(n,var_);
    if(!var_())break;if(r&&kmQr(r.s).k!==k){kay=null;await new Promise(c=>setTimeout(c,60));continue}  // başka etikete kaydı
    if(r){yok=0;q=r.q}else if(++yok<3){kay=null;continue}  // bir iki karede kaçan QR titremedendir, bulanık kareyi okuma
    serbest=!r;kay=kop(r?r.c:yazi?kmYazT:kmYuva[0].t);
  }
  return en;
}

// 4. Excel: eski uygulamanın çizelgesiyle aynı düzen. Hücrelerde formül var, fiyat ya da adet değişirse kendisi hesaplar.
const kmX=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'');
function kmExcel(kmO){
  const S=[],SI=new Map(),R=[],o=kmO.spot?.7:.8,n=kmO.l.length,b=6,t=b+n,yv=x=>Math.round(x*1e6)/1e6;
  const m=(r,s,v)=>{let i=SI.get(v);if(i===undefined){i=S.length;SI.set(v,i);S.push(v)}return`<c r="${r}" s="${s}" t="s"><v>${i}</v></c>`},s=(r,st,v,f)=>`<c r="${r}" s="${st}">${f?`<f>${f}</f>`:''}<v>${yv(v)}</v></c>`,bo=(r,st)=>`<c r="${r}" s="${st}"/>`;
  const sat=(r,h,c)=>R.push(`<row r="${r}"${h?` ht="${h}" customHeight="1"`:''}>${c}</row>`);
  // biçimler: 1 başlık, 2 orta, 3 sol, 4 sayı, 5 sarı orta, 6 sarı sayı, 7 kırmızı sayı, 8 gri orta, 9 gri kırmızı sayı, 10 koyu başlık, 11 sarı sol, 12 oran, 13 gri tam sayı
  sat(1,0,s('E1',12,o));sat(2,0,m('C2',3,'Kampanya Başlangıç Tarihi :'));sat(3,0,m('C3',3,'Kampanya Bitiş Tarihi:'));
  const H=kmO.spot?['SN','SAP KODU','ÜRÜN ADI','SATIŞ FİYATI','KAMPANYA FİYATI','İNDİRİM %','MAĞAZA STOK','TOPLAM ZARAR']:['S.No','Ürün\nKodu','Ürün Adı','Satış\nFiyatı','Talep Edilen\nYeni Fiyat','Değişim\nYüzdesi (%)','Tahmini\nSatış Adedi','Tahmini\nZarar(TL)'];
  sat(5,28,H.map((h,i)=>m('ABCDEFGH'[i]+5,1,h)).join(''));
  kmO.l.forEach((u,i)=>{const r=b+i;sat(r,14,s('A'+r,2,i+1)+m('B'+r,5,u.k)+m('C'+r,3,u.a)+s('D'+r,6,u.f)+s('E'+r,4,u.f*o,`D${r}*$E$1`)+s('F'+r,2,kmO.spot?-30:-20)+s('G'+r,5,u.n)+s('H'+r,7,(u.f-u.f*o)*u.n,`(D${r}-E${r})*G${r}`))});
  sat(t,16,bo('A'+t,8)+bo('B'+t,8)+m('C'+t,8,'Toplam')+bo('D'+t,8)+bo('E'+t,8)+bo('F'+t,8)+s('G'+t,13,kmO.l.reduce((a,u)=>a+u.n,0),`SUM(G${b}:G${t-1})`)+s('H'+t,9,kmO.l.reduce((a,u)=>a+(u.f-u.f*o)*u.n,0),`SUM(H${b}:H${t-1})`));
  sat(t+3,18,m('A'+(t+3),10,'S.No')+m('B'+(t+3),10,'Kodu')+m('C'+(t+3),10,'Mağaza Adı'));
  for(let i=0;i<8;i++){const r=t+4+i;sat(r,14,s('A'+r,11,i+1)+(i||!kmO.mk?bo('B'+r,11):m('B'+r,11,kmO.mk))+(i||!kmO.ad?bo('C'+r,11):m('C'+r,11,kmO.ad)))}
  const f=(k,r)=>`<font>${k?'<b/>':''}<sz val="9"/><color rgb="FF${r}"/><name val="Calibri"/><family val="2"/></font>`,d=c=>`<fill><patternFill patternType="solid"><fgColor rgb="FF${c}"/><bgColor indexed="64"/></patternFill></fill>`;
  const x=(nf,fo,fi,h,w)=>`<xf numFmtId="${nf}" fontId="${fo}" fillId="${fi}" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="${h}" vertical="center"${w?' wrapText="1"':''}/></xf>`;
  const B='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n',N='http://schemas.openxmlformats.org/',P='application/vnd.openxmlformats-officedocument.spreadsheetml.';
  const k=['left','right','top','bottom'].map(a=>`<${a} style="thin"><color auto="1"/></${a}>`).join('');
  return kmZip({
    '[Content_Types].xml':B+`<Types xmlns="${N}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${P}sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${P}worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="${P}styles+xml"/><Override PartName="/xl/sharedStrings.xml" ContentType="${P}sharedStrings+xml"/></Types>`,
    '_rels/.rels':B+`<Relationships xmlns="${N}package/2006/relationships"><Relationship Id="rId1" Type="${N}officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml':B+`<workbook xmlns="${N}spreadsheetml/2006/main" xmlns:r="${N}officeDocument/2006/relationships"><sheets><sheet name="Kampanya" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels':B+`<Relationships xmlns="${N}package/2006/relationships"><Relationship Id="rId1" Type="${N}officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${N}officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rId3" Type="${N}officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/></Relationships>`,
    'xl/styles.xml':B+`<styleSheet xmlns="${N}spreadsheetml/2006/main"><fonts count="4">${f(0,'000000')}${f(1,'000000')}${f(1,'FFFFFF')}${f(1,'FF0000')}</fonts><fills count="5"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>${d('FFFF00')}${d('C0C0C0')}${d('808080')}</fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border>${k}<diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="14"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>${x(0,1,0,'center',1)}${x(0,0,0,'center')}${x(0,0,0,'left')}${x(4,0,0,'right')}${x(0,1,2,'center')}${x(4,1,2,'right')}${x(4,3,0,'right')}${x(0,1,3,'center')}${x(4,3,3,'right')}${x(0,2,4,'center')}${x(0,0,2,'left')}${x(4,1,0,'right')}${x(0,1,3,'center')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
    'xl/sharedStrings.xml':B+`<sst xmlns="${N}spreadsheetml/2006/main" uniqueCount="${S.length}">${S.map(v=>`<si><t xml:space="preserve">${kmX(v)}</t></si>`).join('')}</sst>`,
    'xl/worksheets/sheet1.xml':B+`<worksheet xmlns="${N}spreadsheetml/2006/main"><cols>${[7,14.8,62.5,14.8,17.6,15.6,14.8,17.6].map((g,i)=>`<col min="${i+1}" max="${i+1}" width="${g}" customWidth="1"/>`).join('')}</cols><sheetData>${R.join('')}</sheetData></worksheet>`
  });
}
function kmZip(D){  // sıkıştırmasız zip
  const T=kmZip.t||(kmZip.t=Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=n&1?n>>>1^0xEDB88320:n>>>1;return n>>>0})),E=new TextEncoder(),P=[],M=[];let y=0,n=0;
  const z=new Date(),sa=z.getHours()<<11|z.getMinutes()<<5|z.getSeconds()>>1,gu=(z.getFullYear()-1980)<<9|(z.getMonth()+1)<<5|z.getDate();
  for(const[ad,ic]of Object.entries(D)){
    const a=E.encode(ad),v=E.encode(ic);let c=-1;for(const b of v)c=T[(c^b)&255]^c>>>8;c=(c^-1)>>>0;
    const h=new DataView(new ArrayBuffer(30));h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x800,true);h.setUint16(10,sa,true);h.setUint16(12,gu,true);h.setUint32(14,c,true);h.setUint32(18,v.length,true);h.setUint32(22,v.length,true);h.setUint16(26,a.length,true);
    const m=new Uint8Array(46);new DataView(m.buffer).setUint32(0,0x02014b50,true);m[4]=20;m.set(new Uint8Array(h.buffer,4,26),6);new DataView(m.buffer).setUint32(42,y,true);
    P.push(h.buffer,a,v);M.push(m,a);y+=30+a.length+v.length;n++;
  }
  const mb=M.reduce((t,x)=>t+x.length,0),s=new DataView(new ArrayBuffer(22));s.setUint32(0,0x06054b50,true);s.setUint16(8,n,true);s.setUint16(10,n,true);s.setUint32(12,mb,true);s.setUint32(16,y,true);
  return new Blob([...P,...M,s.buffer],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}
// Excel hazırlanınca liste boşalır, dosya "Önceki dosyalar"da kalır
const kmDosya=()=>{try{const v=JSON.parse(localStorage.getItem('kb_kamd'));return Array.isArray(v)?v:[]}catch(e){return[]}};
function kmKaydet(){
  if(!kmO.l.length)return bildir('Listede ürün yok');
  if(!kmO.ad){$('kamad').focus();return bildir('Önce mağaza adını yaz')}
  const z=new Date(),i=x=>String(x).padStart(2,'0'),d={i:kmO.ad.replace(/[\\/:*?"<>|]/g,' ').trim()+(kmO.spot?'-Spot-Kampanya-':'-Kampanya-')+i(z.getDate())+'.'+i(z.getMonth()+1)+'.'+z.getFullYear()+'_'+i(z.getHours())+'-'+i(z.getMinutes()),z:+z,ad:kmO.ad,mk:kmO.mk,spot:kmO.spot,l:kmO.l};
  sakla('kb_kamd',[d,...kmDosya()].slice(0,30));kmO.l=[];kmYaz();kmSay();kmPaylas(d);
}
async function kmPaylas(v){
  const b=kmExcel(v),ad=v.i+'.xlsx';
  if(window.KodBulTel){const r=new FileReader();r.onload=()=>KodBulTel.paylas(r.result.split(',')[1],ad);return r.readAsDataURL(b)}
  const d=new File([b],ad,{type:b.type});
  if(navigator.canShare&&navigator.canShare({files:[d]}))try{return await navigator.share({files:[d]})}catch(e){if(e.name==='AbortError')return}
  const a=el('a');a.href=URL.createObjectURL(b);a.download=ad;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),9000);bildir('Excel indiriliyor');
}
function kmDosyalar(){
  const l=kmDosya();$('kamdos').replaceChildren(...l.map((v,i)=>{
    const r=el('li'),y=el('div','y'),g=el('button','gor','GÖR'),s=el('button','sil','SİL'),z=new Date(v.z);let e=0;
    y.append(el('b','',v.i),el('span','h',z.toLocaleString('tr-TR',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'})+', '+v.l.length+' ürün'));
    g.onclick=()=>kmPaylas(v);s.onclick=()=>{if(!e){e=1;s.textContent='EMİN?';return setTimeout(()=>{e=0;s.textContent='SİL'},3000)}sakla('kb_kamd',kmDosya().filter(x=>x.z!==v.z));kmDosyalar()};
    r.append(y,g,s);return r}));$('kamdosb').hidden=!!l.length;
}

// 4. Yüzen iki düğme birlikte sürüklenir
const KMF=$('kamyuz');let kmS=null,kmFY=null;
function kmYer(x,y){const w=KMF.offsetWidth,h=KMF.offsetHeight;if(!w)return;kmFY=[Math.max(6,Math.min(x,innerWidth-w-6)),Math.max(6,Math.min(y,innerHeight-altY()-h-6))];KMF.style.left=kmFY[0]+'px';KMF.style.top=kmFY[1]+'px';KMF.style.right='auto';KMF.style.bottom='auto'}
KMF.addEventListener('pointerdown',e=>{const r=KMF.getBoundingClientRect();kmS={x:e.clientX,y:e.clientY,l:r.left,t:r.top,oy:false,b:e.target.closest('button')};try{KMF.setPointerCapture(e.pointerId)}catch(x){}});
KMF.addEventListener('pointermove',e=>{if(!kmS)return;const a=e.clientX-kmS.x,b=e.clientY-kmS.y;if(!kmS.oy&&Math.hypot(a,b)<8)return;kmS.oy=true;kmYer(kmS.l+a,kmS.t+b)});
const kmBirak=e=>{const s=kmS;kmS=null;if(s&&s.oy)sakla('kb_kamy',[kmFY[0]/innerWidth,kmFY[1]/innerHeight]);if(!s||e.type!=='pointerup'||s.oy||!s.b)return;KMF.dataset.d='1';setTimeout(()=>delete KMF.dataset.d,400);s.b.id==='kamtara'?kmOkut():kmEkle()};
KMF.addEventListener('pointerup',kmBirak);KMF.addEventListener('pointercancel',kmBirak);
KMF.addEventListener('click',e=>{if(KMF.dataset.d)return;const b=e.target.closest('button');if(b)b.id==='kamtara'?kmOkut():kmEkle()});  // klavye ve ekran okuyucu
addEventListener('resize',()=>{if(kmFY)kmYer(...kmFY)});

$('kamizinb').onclick=kmKamera;$('kamxls').onclick=kmKaydet;$('kamonc').onclick=()=>{kmDosyalar();ac($('kam4'))};$('kamsay').onclick=()=>{kmListe();ac($('kam3'))};
$('kamad').oninput=e=>{kmO.ad=kmBuyuk(e.target.value);kmYaz()};$('kammk').oninput=e=>{kmO.mk=kmBuyuk(e.target.value);kmYaz()};
$('kamspot').onchange=e=>{kmO.spot=e.target.checked;kmYaz()};$('kamham').onchange=e=>{kmO.ham=e.target.checked;kmYaz()};
document.addEventListener('visibilitychange',()=>{if(document.body.dataset.sekme==='kam')document.hidden?kmDur():kmKamera()});
