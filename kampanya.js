// Kampanya listesi: KampanyaBim uygulamasının ekranı ve akışı. Turuncu düğme etiketi okur (QR'dan kod ve fiyat, yazıdan ad), yeşil düğme listeye ekler, Excel paylaşılır.
// Hepsi telefonda kalır: kb_kam = {ad, mk, spot, ham, l: [{k: kod, a: ad, f: fiyat, n: adet}]}, kb_kamd = son dosyalar
const kmO={ad:'',mk:'',spot:false,ham:false,l:[]};try{Object.assign(kmO,JSON.parse(localStorage.getItem('kb_kam')))}catch(e){}if(!Array.isArray(kmO.l))kmO.l=[];
const kmYaz=()=>sakla('kb_kam',kmO),kmOran=()=>kmO.spot?.7:.8,kmPara=x=>x.toLocaleString('tr-TR',{minimumFractionDigits:2,maximumFractionDigits:2});
const kmZarar=u=>(u.f-u.f*kmOran())*u.n,kmBuyuk=s=>s.toLocaleUpperCase('tr').replace(/\s+/g,' ').trim();
let kmYayin=null,kmSira=0,kmNo=0,kmModul=null,kmInen=0;
const kmOku=()=>kmModul||(kmModul=import('./etiket/oku.js?v=2').then(m=>m.hazirla(y=>{kmInen=y;kmDurumYaz()}).then(()=>{kmInen=100;return m})).catch(e=>{kmModul=null;throw e}));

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
    if(!acik())return y.getTracks().forEach(t=>t.stop());
    kmYayin=y;const v=$('kamvid'),z=y.getVideoTracks()[0];v.srcObject=y;await v.play().catch(()=>{});
    // Etiketteki QR çok küçük, telefon da yakını netleyemez: yakınlaştırınca 15-20 cm'den hem net hem büyük görünür
    let C={};try{C=z.getCapabilities()||{}}catch(e){}
    const A={};let b=1.8;if(C.zoom&&C.zoom.max>C.zoom.min)A.zoom=Math.min(C.zoom.max,1.8*(C.zoom.min>=50?100:1));if((C.focusMode||[]).includes('continuous'))A.focusMode='continuous';
    if(Object.keys(A).length)try{await z.applyConstraints({advanced:[A]});if(A.zoom)b=1}catch(e){}
    if(s!==kmSira)return;kmBuyut=b;v.style.transform=b>1?`scale(${b})`:'';
    z.onended=()=>{if(s===kmSira)kmDur(),$('kamizin').hidden=false};
  }catch(e){if(s===kmSira&&acik())$('kamizin').hidden=false}
}
let kmBuyut=1;
function kmDur(){kmSira++;kmNo++;kmHal('');if(kmYayin){kmYayin.getTracks().forEach(t=>t.stop());kmYayin=null}$('kamvid').srcObject=null}
// Çerçevenin hâli: '' bekliyor, 'ara' QR arıyor, 'ad' ad okunuyor, 'tamam'
let kmH='';
function kmHal(h){kmH=h;$('kamkam').className=h;$('kamtara').classList.toggle('ariyor',h==='ara'||h==='ad');kmDurumYaz()}
function kmDurumYaz(){$('kamnot').textContent=kmH==='ara'?'Etiketi çerçeveye al, 15-20 cm uzakta tut':kmH==='ad'?(kmInen<100&&kmInen?'Ad okuyucu iniyor, %'+kmInen:'✓  Ad okunuyor, sabit tut'):kmH==='tamam'?'✓  Okundu':'Hedefi çerçeveye hizalayın'}

// 3. QR: telefonun kendi okuyucusu ile zxing birlikte. Küçük ve bulanık QR için görüntü sırayla büyütülür, zemini düzlenir.
let kmQrY=null;
const kmQrHaz=()=>kmQrY||(kmQrY=new Promise((t,r)=>{const s=document.createElement('script');s.src='etiket/qr.js';s.onload=t;s.onerror=()=>{s.remove();r()};document.head.append(s)}).then(()=>ZXingWASM.prepareZXingModule({overrides:{locateFile:()=>new URL('etiket/qr.wasm',document.baseURI).href},fireImmediately:true})).catch(()=>{kmQrY=null}));
const kmT1=document.createElement('canvas'),kmT2=document.createElement('canvas');
function kmKutu(b,w,H,r){  // kutu bulanıklığı
  const n=w*H,t=new Float32Array(n),u=new Float32Array(n),m=1/(2*r+1),s=new Float32Array(w);
  for(let y=0;y<H;y++){let a=0;const z=y*w;for(let x=-r;x<=r;x++)a+=b[z+Math.max(0,Math.min(w-1,x))];for(let x=0;x<w;x++){t[z+x]=a*m;a+=b[z+Math.min(w-1,x+r+1)]-b[z+Math.max(0,x-r)]}}
  for(let y=-r;y<=r;y++){const z=Math.max(0,Math.min(H-1,y))*w;for(let x=0;x<w;x++)s[x]+=t[z+x]}
  for(let y=0;y<H;y++){const z=y*w,p=Math.min(H-1,y+r+1)*w,q=Math.max(0,y-r)*w;for(let x=0;x<w;x++){u[z+x]=s[x]*m;s[x]+=t[p+x]-t[q+x]}}return u;
}
// [genişlik, gürültü, keskinlik yarıçapı, keskinlik, zemin yarıçapı]; null: görüntü olduğu gibi
const KMV=[null,[1620,1,4,8,24],[2160],null,[1620,0,4,4,20],[1080,1,4,6,16]];
async function kmQrAra(n){  // kmT1 içinde ara
  const uy=l=>l.filter(r=>kmQr(r.s)).sort((a,b)=>b.b-a.b)[0]||null;
  if(glDed)try{const r=uy((await glDed.detect(kmT1)).map(r=>({s:r.rawValue,b:r.boundingBox.width,q:kmKose(r.cornerPoints.map(p=>({x:p.x,y:p.y})))})));if(r)return r}catch(e){glDed=null}
  await kmQrHaz();if(!window.ZXingWASM)return null;
  const v=KMV[n%KMV.length],w=kmT1.width,h=kmT1.height,o=v?v[0]/w:1;let g=kmT1.getContext('2d',{willReadFrequently:true});
  if(v){kmT2.width=v[0];kmT2.height=Math.round(h*o);g=kmT2.getContext('2d',{willReadFrequently:true});g.imageSmoothingQuality='high';g.drawImage(kmT1,0,0,kmT2.width,kmT2.height)}
  const W=v?kmT2.width:w,H=v?kmT2.height:h,d=g.getImageData(0,0,W,H),duz=v&&v.length>1;
  if(duz){const a=d.data,m=W*H,[,r0,r1,k,r2]=v;let x=new Float32Array(m);for(let i=0,j=0;i<m;i++,j+=4)x[i]=a[j]*.45+a[j+1]*.55;if(r0)x=kmKutu(x,W,H,r0);const b=kmKutu(x,W,H,r1),z=kmKutu(x,W,H,r2);
    for(let i=0,j=0;i<m;i++,j+=4)a[j]=a[j+1]=a[j+2]=Math.max(0,Math.min(255,128+2*(x[i]-z[i]+k*(x[i]-b[i]))))}
  try{return uy((await ZXingWASM.readBarcodes(d,{formats:['QRCode'],tryHarder:true,tryRotate:n%5===4,tryInvert:false,tryDownscale:!v,binarizer:duz?'FixedThreshold':'LocalAverage',maxNumberOfSymbols:4})).filter(r=>r.isValid).map(r=>{
    const P=r.position,q=[P.topLeft,P.topRight,P.bottomRight,P.bottomLeft].map(p=>({x:p.x/o,y:p.y/o}));return{s:r.text,b:Math.hypot(q[1].x-q[0].x,q[1].y-q[0].y),q:kmKose(q)}}))}catch(e){return null}
}
async function kmBak(n){  // bir kare al: ekranda görünen yer ve biraz üstü, altı
  const v=$('kamvid'),w=v.videoWidth,h=v.videoHeight,k=$('kamkam');if(!w||!k.clientWidth)return null;
  const o=Math.max(k.clientWidth/w,k.clientHeight/h)*kmBuyut,a=Math.min(w,k.clientWidth/o),b=Math.min(h,k.clientHeight/o*1.35);
  kmT1.width=Math.round(a);kmT1.height=Math.round(b);kmT1.getContext('2d',{willReadFrequently:true}).drawImage(v,(w-a)/2,(h-b)/2,a,b,0,0,kmT1.width,kmT1.height);
  return kmQrAra(n);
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
  if(e===k||n<2*(m.get(k)||0)||[...k].some((c,i)=>c!==e[i]&&!/[IGSC]/.test(c)))return k;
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
  const no=++kmNo,var_=()=>no===kmNo&&kmYayin;kmBosalt();kmHal('ara');$('kam').scrollIntoView();
  let r=null;for(let n=0;var_()&&!r;n++){r=await kmBak(n);if(!r)await new Promise(t=>setTimeout(t,15))}
  if(!var_())return;
  const u=kmQr(r.s),e=kmO.l.find(x=>x.k===u.k),d=UK.get(u.k)||UK.get('0'+u.k);
  $('kfk').value=u.k;$('kff').value=u.f?kmPara(u.f).replace(/\./g,''):'';glSes('geldi');
  if(e){$('kfa').value=e.a;$('kfn').value=e.n;kmHal('tamam');return bildir('Bu ürün listede var')}
  kmHal('ad');const a=await kmAdBul(r,u.k,var_);if(!var_())return;
  if(!a.ad&&d&&!$('kfa').value)$('kfa').value=kmBuyuk(d.ad);
  kmHal('tamam');if(!$('kfa').value){kmHal('');bildir('Ad okunamadı, elle yaz')}else if(!a.kesin)bildir('Adı kontrol et');
}
// Okunan kelimeler listemizdeki adda da geçiyorsa ikinci kareye gerek yok
function kmUyar(ad,k){const d=UK.get(k)||UK.get('0'+k);if(!d)return false;const L=kmKat(kmBuyuk(d.ad)).split(/[^A-Z0-9%]+/),w=kmKat(ad).split(' ').filter(x=>x.length>2);return w.length>1&&w.every(x=>L.includes(x))&&L.filter(x=>x.length>2).every(x=>w.includes(x))}
async function kmAdBul(r,k,var_){
  const kare=document.createElement('canvas');kare.width=kmT1.width;kare.height=kmT1.height;kare.getContext('2d').drawImage(kmT1,0,0);  // okuyucu iniyorsa bile bu kare elde
  let M;try{M=await kmOku()}catch(e){return{ad:''}}
  let en={ad:'',guven:0},onceki='',elle=false;const f=$('kfa'),bit=performance.now()+7000;let kay=kare;
  for(let n=0,t=0;t<5&&var_();n++){
    if(r){
      t++;let s;try{s=await M.adOku(kay,r.q,kmO.ham?null:kmDuzelt)}catch(e){return en}
      if(!var_())break;
      if(s.ad){
        if(f.value!==(en.ad||''))elle=true;  // kullanıcı yazmaya başladıysa dokunma
        const b=onceki&&M.benzer(s.ad,onceki)>.85;
        if(s.guven+Math.min(s.ad.length,40)/200>en.guven+Math.min(en.ad.length,40)/200)en=s;  // uzun okunan genelde daha doğrudur
        if(!elle)f.value=en.ad;
        if((b&&!en.supheli)||kmUyar(s.ad,k))return{...en,kesin:true};onceki=s.ad;
      }
    }
    if(performance.now()>bit)break;
    r=await kmBak(n);kay=kmT1;if(r&&kmQr(r.s).k!==k)r=null;if(!r)await new Promise(c=>setTimeout(c,15));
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
