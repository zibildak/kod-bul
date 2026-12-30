// Kampanya listesi: etiketin QR'ından kod ve fiyat, ad etiketin yazısından (okunamazsa listemizden); indirim ve zarar hesabı, Excel.
// Hepsi telefonda kalır: kb_kam = {ad, mk, spot, l: [{k: kod, a: ad, f: fiyat, n: adet}]}
const kmO={ad:'',mk:'',spot:false,l:[]};try{Object.assign(kmO,JSON.parse(localStorage.getItem('kb_kam')))}catch(e){}if(!Array.isArray(kmO.l))kmO.l=[];
const kmYaz=()=>sakla('kb_kam',kmO),kmOran=()=>kmO.spot?.7:.8,kmPara=x=>x.toLocaleString('tr-TR',{minimumFractionDigits:2,maximumFractionDigits:2});
const kmZarar=u=>(u.f-u.f*kmOran())*u.n,kmBuyuk=s=>s.toLocaleUpperCase('tr').replace(/\s+/g,' ').trim();
let kmYayin=null,kmSira=0,kmNo=0,kmYno=0,kmDuz=-1,kmSil=null,kmYan=0,kmModul=null;
const kmOku=()=>kmModul||(kmModul=import('./etiket/oku.js?v=1').catch(e=>{kmModul=null;throw e}));

// "1.249,00" ya da "119.00"
function kmSayi(s){s=String(s).replace(/[^\d.,]/g,'');if(s.includes(','))s=s.replace(/\./g,'').replace(',','.');else if(/^\d{1,3}(\.\d{3})+$/.test(s))s=s.replace(/\./g,'');const x=parseFloat(s);return x>0?Math.round(x*100)/100:0}
// QR: "1644436-119,00", baştaki sıfırlar koda girmez
function kmQr(s){const m=/^\s*0*(\d{3,9})\s*(?:-|$)(?:.*-)?\s*([\d.,]*)\s*$/.exec(s);return m?{k:m[1],f:kmSayi(m[2])}:null}

// 1. Liste
function kmCiz(){
  const n=kmO.l.length,t=kmO.l.reduce((a,u)=>a+kmZarar(u),0);
  $('kamsay').textContent=n?n+' ürün, toplam zarar '+kmPara(t)+' ₺':'Henüz ürün yok';
  $('kamn').classList.toggle('sec',!kmO.spot);$('kams').classList.toggle('sec',kmO.spot);$('kamn').setAttribute('aria-pressed',!kmO.spot);$('kams').setAttribute('aria-pressed',!!kmO.spot);
  $('kambos').hidden=!!n;$('kamxls').disabled=!n;$('kamyeni').hidden=!n;$('kamyeni').textContent='Yeni liste';kmYan=0;$('kamgeri').hidden=!kmSil;
  $('kamlis').replaceChildren(...kmO.l.map((u,i)=>{
    const r=el('li'),y=el('button','y'),b=el('button','gelx'),h=el('span','h');
    h.append(kmPara(u.f)+' → ',el('b','',kmPara(u.f*kmOran())),' ₺, '+u.n+' adet');
    y.append(el('b','',u.a),el('span','kd',u.k),h,el('span','z','Zarar '+kmPara(kmZarar(u))+' ₺'));y.setAttribute('aria-label',u.a+' düzelt');y.onclick=()=>kmForm({...u},i);
    b.setAttribute('aria-label',u.a+' listeden sil');b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="m5 5 14 14M19 5 5 19"/></svg>';
    b.onclick=()=>{kmSil=[i,u];kmO.l.splice(i,1);kmYaz();kmCiz()};
    r.append(y,b);return r}));
}
function kmAc(){$('kamad').value=kmO.ad;$('kammk').value=kmO.mk;kmSil=null;kmCiz();ac($('kam1'))}

// 2. Kamera
async function kmKamera(){
  kmDur();const s=++kmSira;$('kamizin').hidden=true;$('kamok').disabled=true;
  try{
    if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia)throw 0;
    const y=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1080}}});
    if(s!==kmSira||!$('kam2').open)return y.getTracks().forEach(t=>t.stop());
    kmYayin=y;const v=$('kamvid');v.srcObject=y;await v.play().catch(()=>{});
    const z=y.getVideoTracks()[0];try{if((z.getCapabilities().focusMode||[]).includes('continuous'))await z.applyConstraints({advanced:[{focusMode:'continuous'}]})}catch(e){}
    if(s===kmSira)$('kamok').disabled=false;
  }catch(e){if(s===kmSira)$('kamizin').hidden=false}
}
function kmDur(){kmSira++;kmNo++;kmAra('');if(kmYayin){kmYayin.getTracks().forEach(t=>t.stop());kmYayin=null}$('kamvid').srcObject=null}
function kmAra(t){$('kamok').classList.toggle('ariyor',!!t);$('kamok').querySelector('b').textContent=t||'Okut';$('kamcer').classList.toggle('ariyor',!!t)}
function kmNot(t){$('kamnot').textContent=t||'Etiketin tamamını çerçeveye al'}
const kmT1=document.createElement('canvas'),kmT2=document.createElement('canvas');
// Bir kare al, QR'ı ve köşelerini bul
async function kmBak(n){
  const v=$('kamvid'),w=v.videoWidth,h=v.videoHeight;if(!w)return null;
  kmT1.width=w;kmT1.height=h;kmT1.getContext('2d').drawImage(v,0,0);
  if(glDed)try{
    const l=(await glDed.detect(kmT1)).filter(r=>kmQr(r.rawValue)).sort((a,b)=>b.boundingBox.width-a.boundingBox.width)[0];
    return l?{s:l.rawValue,q:kmKose(l.cornerPoints.map(p=>({x:p.x,y:p.y})))}:null;
  }catch(e){glDed=null}
  if(!window.jsQR){await glJs();if(!window.jsQR)return null}
  const oran=[1,.6,1,.8][n%4],a=w*oran,b=h*oran,o=Math.min(1,[1000,1000,1500,1100][n%4]/Math.max(a,b)),x=(w-a)/2,y=(h-b)/2;
  kmT2.width=Math.round(a*o);kmT2.height=Math.round(b*o);const g=kmT2.getContext('2d',{willReadFrequently:true});g.drawImage(kmT1,x,y,a,b,0,0,kmT2.width,kmT2.height);
  const r=jsQR(g.getImageData(0,0,kmT2.width,kmT2.height).data,kmT2.width,kmT2.height,{inversionAttempts:'dontInvert'});if(!r||!kmQr(r.data))return null;
  const L=r.location;return{s:r.data,q:kmKose([L.topLeftCorner,L.topRightCorner,L.bottomRightCorner,L.bottomLeftCorner].map(p=>({x:p.x/o+x,y:p.y/o+y})))};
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
async function kmOkut(){
  if($('kamok').classList.contains('ariyor')){kmNo++;kmNot();return kmAra('')}
  const no=++kmNo,var_=()=>no===kmNo&&kmYayin;kmAra('Okunuyor…');kmNot();
  let r=null;for(let n=0,bit=performance.now()+8000;performance.now()<bit;n++){
    r=await kmBak(n);if(!var_())return;if(r)break;await new Promise(t=>setTimeout(t,30));if(!var_())return;
  }
  if(!r){kmAra('');kmNot('Okunamadı, etikete biraz yaklaş');return glSes('yok')}
  glSes('geldi');const u=kmQr(r.s),i=kmO.l.findIndex(x=>x.k===u.k),d=UK.get(u.k)||UK.get('0'+u.k);
  if(i>=0){kmAra('');kmNot();return kmForm({...kmO.l[i],f:u.f||kmO.l[i].f},i)}
  // Ad etiketten okunur: listemizdeki adlar afişten geldiği için etikettekinden farklı ya da bozuk olabiliyor
  kmAra('Ad okunuyor…');kmNot('Etiketi sabit tut');
  const a=await kmAdBul(r,u.k,var_);if(!var_())return;
  kmAra('');kmNot();const l=!a.ad&&d?kmBuyuk(d.ad):'';
  kmForm({k:u.k,a:a.ad||l,f:u.f,n:1},-1,a.kesin?'':a.ad||l?'Adı kontrol et':'Ad okunamadı, elle yaz');
}
// Okunan kelimeler listemizdeki adda da geçiyorsa ikinci kareye gerek yok
function kmUyar(ad,k){const d=UK.get(k)||UK.get('0'+k);if(!d)return false;const L=kmKat(kmBuyuk(d.ad)).split(/[^A-Z0-9%]+/),w=kmKat(ad).split(' ').filter(x=>x.length>2);return w.length>1&&w.every(x=>L.includes(x))&&L.filter(x=>x.length>2).every(x=>w.includes(x))}
async function kmAdBul(r,k,var_){
  let M;try{M=await kmOku();await M.hazirla()}catch(e){return{ad:''}}
  let en={ad:'',guven:0},onceki='';const bit=performance.now()+9000;
  for(let n=0,t=0;t<5&&var_();n++){
    if(r){
      t++;await new Promise(c=>setTimeout(c,20));let s;try{s=await M.adOku(kmT1,r.q,kmDuzelt)}catch(e){return en}
      if(!var_())break;
      if(s.ad){
        const b=onceki&&M.benzer(s.ad,onceki)>.85;
        if(s.guven+Math.min(s.ad.length,40)/200>en.guven+Math.min(en.ad.length,40)/200)en=s;  // uzun okunan genelde daha doğrudur
        if((b&&!en.supheli)||kmUyar(s.ad,k))return{...en,kesin:true};onceki=s.ad;
      }
    }
    if(performance.now()>bit)break;
    r=await kmBak(n);if(r&&kmQr(r.s).k!==k)r=null;if(!r)await new Promise(c=>setTimeout(c,40));
  }
  return en;
}

// 3. Ürün bilgisi
function kmForm(u,i,uy){
  kmDuz=i;$('kam3b').textContent=i>=0?'Ürünü düzelt':'Ürünü ekle';$('kfk').value=u.k||'';$('kfa').value=u.a||'';$('kff').value=u.f?kmPara(u.f).replace(/\./g,''):'';$('kfn').value=u.n||1;
  $('kfu').textContent=uy||(i>=0&&$('kam2').open?'Bu ürün listede var, adedini değiştirebilirsin':'');$('kfok').textContent=i>=0?'Kaydet':'Listeye ekle';$('kfe').hidden=!$('kam2').open||!kmYayin;
  kmHesap();ac($('kam3'));document.activeElement&&document.activeElement.blur();
}
function kmHesap(){const f=kmSayi($('kff').value),n=parseInt($('kfn').value)||0;$('kfh').textContent=f&&n?'Yeni fiyat '+kmPara(f*kmOran())+' ₺, zarar '+kmPara((f-f*kmOran())*n)+' ₺':''}
function kmKaydet(e){
  e.preventDefault();const u={k:$('kfk').value.replace(/\D/g,'').replace(/^0+/,''),a:kmBuyuk($('kfa').value),f:kmSayi($('kff').value),n:parseInt($('kfn').value)||0};
  const x=!u.k?['kfk','Ürün kodunu yaz']:!u.a?['kfa','Ürün adını yaz']:!u.f?['kff','Satış fiyatını yaz']:u.n<1?['kfn','Adedi yaz']:null;
  if(x){$('kfu').textContent=x[1];return $(x[0]).focus()}
  const j=kmO.l.findIndex((y,i)=>y.k===u.k&&i!==kmDuz);
  if(j>=0){$('kfu').textContent='Bu kod listede zaten var';return}
  if(kmDuz>=0)kmO.l[kmDuz]=u;else kmO.l.push(u);kmSil=null;kmYaz();kmCiz();if($('kam2').open)kmNot((kmDuz>=0?'Kaydedildi: ':'Eklendi: ')+u.a);kapat();
}
async function kmAdYeniden(){
  const b=$('kfe'),k=$('kfk').value.replace(/^0+/,'');b.disabled=true;b.textContent='Okunuyor…';const no=++kmYno;
  const son=performance.now()+4000;let r=null;for(let n=0;!r&&performance.now()<son&&no===kmYno;n++){r=await kmBak(n);if(r&&kmQr(r.s).k!==k)r=null;if(!r)await new Promise(c=>setTimeout(c,40))}
  const a=r?await kmAdBul(r,k,()=>no===kmYno&&$('kam3').open):{ad:''};b.disabled=false;b.textContent='Adı yeniden oku';if(no!==kmYno)return;
  if(a.ad){$('kfa').value=a.ad;$('kfu').textContent=a.kesin?'':'Adı kontrol et'}else $('kfu').textContent='Okunamadı, telefonu etikete tut';
}

// 4. Excel: eski uygulamanın çizelgesiyle aynı düzen. Hücrelerde formül var, fiyat ya da adet değişirse kendisi hesaplar.
const kmX=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'');
function kmExcel(){
  const S=[],SI=new Map(),R=[],o=kmOran(),n=kmO.l.length,b=6,t=b+n,yv=x=>Math.round(x*1e6)/1e6;
  const m=(r,s,v)=>{let i=SI.get(v);if(i===undefined){i=S.length;SI.set(v,i);S.push(v)}return`<c r="${r}" s="${s}" t="s"><v>${i}</v></c>`},s=(r,st,v,f)=>`<c r="${r}" s="${st}">${f?`<f>${f}</f>`:''}<v>${yv(v)}</v></c>`,bo=(r,st)=>`<c r="${r}" s="${st}"/>`;
  const sat=(r,h,c)=>R.push(`<row r="${r}"${h?` ht="${h}" customHeight="1"`:''}>${c}</row>`);
  // biçimler: 1 başlık, 2 orta, 3 sol, 4 sayı, 5 sarı orta, 6 sarı sayı, 7 kırmızı sayı, 8 gri orta, 9 gri kırmızı sayı, 10 koyu başlık, 11 sarı sol, 12 oran, 13 gri tam sayı
  sat(1,0,s('E1',12,o));sat(2,0,m('C2',3,'Kampanya Başlangıç Tarihi :'));sat(3,0,m('C3',3,'Kampanya Bitiş Tarihi:'));
  const H=kmO.spot?['SN','SAP KODU','ÜRÜN ADI','SATIŞ FİYATI','KAMPANYA FİYATI','İNDİRİM %','MAĞAZA STOK','TOPLAM ZARAR']:['S.No','Ürün\nKodu','Ürün Adı','Satış\nFiyatı','Talep Edilen\nYeni Fiyat','Değişim\nYüzdesi (%)','Tahmini\nSatış Adedi','Tahmini\nZarar(TL)'];
  sat(5,28,H.map((h,i)=>m('ABCDEFGH'[i]+5,1,h)).join(''));
  kmO.l.forEach((u,i)=>{const r=b+i;sat(r,14,s('A'+r,2,i+1)+m('B'+r,5,u.k)+m('C'+r,3,u.a)+s('D'+r,6,u.f)+s('E'+r,4,u.f*o,`D${r}*$E$1`)+s('F'+r,2,kmO.spot?-30:-20)+s('G'+r,5,u.n)+s('H'+r,7,(u.f-u.f*o)*u.n,`(D${r}-E${r})*G${r}`))});
  sat(t,16,bo('A'+t,8)+bo('B'+t,8)+m('C'+t,8,'Toplam')+bo('D'+t,8)+bo('E'+t,8)+bo('F'+t,8)+s('G'+t,13,kmO.l.reduce((a,u)=>a+u.n,0),`SUM(G${b}:G${t-1})`)+s('H'+t,9,kmO.l.reduce((a,u)=>a+kmZarar(u),0),`SUM(H${b}:H${t-1})`));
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
async function kmPaylas(){
  if(!kmO.ad){$('kamad').focus();return bildir('Önce mağaza adını yaz')}
  const b=kmExcel(),z=new Date(),i=x=>String(x).padStart(2,'0'),ad=kmO.ad.replace(/[\\/:*?"<>|]/g,' ').trim()+(kmO.spot?'-Spot-Kampanya-':'-Kampanya-')+i(z.getDate())+'.'+i(z.getMonth()+1)+'.'+z.getFullYear()+'_'+i(z.getHours())+'-'+i(z.getMinutes())+'.xlsx';
  if(window.KodBulTel){const r=new FileReader();r.onload=()=>KodBulTel.paylas(r.result.split(',')[1],ad);return r.readAsDataURL(b)}
  const d=new File([b],ad,{type:b.type});
  if(navigator.canShare&&navigator.canShare({files:[d]}))try{return await navigator.share({files:[d]})}catch(e){if(e.name==='AbortError')return}
  const a=el('a');a.href=URL.createObjectURL(b);a.download=ad;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),9000);bildir('Excel indirildi');
}

$('kamac').onclick=kmAc;$('kamok').onclick=kmOkut;$('kamizinb').onclick=kmKamera;$('kamxls').onclick=kmPaylas;$('kamf').onsubmit=kmKaydet;$('kfe').onclick=kmAdYeniden;
$('kamad').oninput=e=>{kmO.ad=kmBuyuk(e.target.value);kmYaz()};$('kammk').oninput=e=>{kmO.mk=kmBuyuk(e.target.value);kmYaz()};
$('kamn').onclick=()=>{kmO.spot=false;kmYaz();kmCiz()};$('kams').onclick=()=>{kmO.spot=true;kmYaz();kmCiz()};
$('kamekle').onclick=()=>kmForm({},-1);
$('kamokut').onclick=()=>{glCozucu();kmOku().then(m=>m.hazirla()).catch(()=>{});kmNot();ac($('kam2'));kmKamera()};
$('kamyeni').onclick=()=>{if(!kmYan){kmYan=1;$('kamyeni').textContent='Emin misin?';setTimeout(()=>{if(kmYan){kmYan=0;$('kamyeni').textContent='Yeni liste'}},3000);return}kmO.l=[];kmSil=null;kmYaz();kmCiz()};
$('kamgeri').onclick=()=>{if(kmSil){kmO.l.splice(kmSil[0],0,kmSil[1]);kmSil=null;kmYaz();kmCiz()}};
$('kff').oninput=$('kfn').oninput=kmHesap;$('kfeksi').onclick=()=>{$('kfn').value=Math.max(1,(parseInt($('kfn').value)||1)-1);kmHesap()};$('kfarti').onclick=()=>{$('kfn').value=(parseInt($('kfn').value)||0)+1;kmHesap()};
$('kam2').addEventListener('close',kmDur);$('kam3').addEventListener('close',()=>{kmYno++;$('kfe').disabled=false;$('kfe').textContent='Adı yeniden oku'});
