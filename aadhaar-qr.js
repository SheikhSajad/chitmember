/* Aadhaar Secure QR reader — decodes the QR, checks UIDAI's RSA-SHA256 signature
   against UIDAI's published public keys, and matches the mobile number.
   Keys copied from uidai.gov.in/en/data-and-download (SPKI, SHA-256 checked). */
window.AadhaarQR=(()=>{
const KEYS=[
  ['uidai_auth_sign_Prod_2026','MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAt6ei4Qnec7W2nWNYa3d6zwNzTPtrHogh1iAv62ydWg4rFKUYGhxP79shMmczd/Ef8ij8uoUUVKvCjn3QLxVnrOqhQYyNCn0VbUw1WX8Nj1IiNaSFMoXtLqqFuszjenGlLiNvGIbYAwMy8tfIOg6dRcXFN+3fIrWVnOz7OUA53tIkFQyV0gITwtxqrKtnXQAbuAILh1YiVVMH4F/N0Chx500tZpAfMGUQBKkwbP2jTcw8Dw4vd6MxKlzr40N5NYaG3Ngx/3ASSOjzPcNvTIP52X6p392vgmCxKbfc79IdkB80QxqlPOshAzS5E50k5t5YOlc3Tzq3Jq9TkN+/NXU2xQIDAQAB'],
  ['uidai_auth_sign_prod_2023','MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEA1Ig2iA6b9jenLPTGogsTgLx4nv1p/V2T0q3RBa4gJDKrZt41bMEWaXkFUEuN5S+NtZvPbO/jJj2Wi1NvSQqVYTA/7Jy0hVUOWJpYev7/PFzAAUOgkotQsmiS8hhpR5IOssO+1KrYrd7Kki+ZLkN/9PqaIEkrJhvEOP7wtNnF5JeHXbEFSz1fpHGRZIzZyogmQ89vaY9gXByG1MJzNqlpRhoahAHqZtvBbU9BHqpfFQFV58V7fvewaHc/K3LRs47D80FgcsRLWn7eNRdKnai+ozGwQQirRz+gKOOFslhQprTX3QSFkPJNiiMa42wPhUJvuMmTXE3ruzMQrJhDYt3/jQIDAQAB'],
  ['uidai_offline_publickey_2026','MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAh1+zYnvbcEm0Yz73s5u42odpUJMr9wv5bVw7sOE5nFNbrB+U++5I0f8cL2HoHnJOkwvLZzrD0jG/vxAKi6vii/gjEzUEgrkdIHxMP3D6GJs0MSQHiEXvIGOwPIH3BLtBOc3m28NVNT6Q9iq0gUwuxnlhV38UdNhCllqNYhWmAMPJkImgaKrRZvY2pWNs6gd+PlAF/9SO69x3+1meA8kPk2ZvQanZlx9tfaExeOe9or3NQiKy2+UbtXrpcoAfYbbWi1OUzXi5bJdhbGp239c1fX6UKyUM5IUMY+m3I7wu2WQ7lmeO2n/vwzQz/PKHXPWYu3bydWMLdCi07vOQBqzCKwIDAQAB'],
  ['uidai_offline_publickey_17022026','MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAmMIJKj28JcTN1B72p2/pgzDCoguhs/rbIXgN/ybNNh0NVOrZV2KllrmT5VOYlMrABpvIp7JU/n6hma3/O14n7nvngJ/y3colh8rk7msDwVAO7ZuVD+GCzfaYPLLkUS+wqH7M7FOHIn/pyJo1Rkxm98lO3dyox5RuLG2Uqm7JfVIomm0t7QKJoM5rf8JNvPXdwsxN89eWlT2Bf7BF//G3FKiF7ZHfvIyyqte/3orRRG/M80QqLrDP1RIeOa53ZTgILXcyQOb2yZOqNH3iN2uSKRsusNO17To5FOb2J9Hd5wIMuDv3zw4MWTrKAWuTYon90QSeGRKv1d5AQNRt0x5dSwIDAQAB'],
  ['uidai_offline_publickey_26022021','MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAonIsDl8t5bpwftk/A27CsfC5VZMjkPrMDwvL8gyAoVwIi0iGhmty6yWrC/VaL+Brae29XMg7dMdwnbIUHmwHxovN+FnT2vfz/O0kHQcgVdwVSIR0tFwsmC+pVKpSqm//skgYYcZQhdhLZBWOn0PZ81ymm0jOkwBSIQKkyuCTv/1HSwjTLR0EBvaH9+Vb0iaiOEv1ikHDhMOXTxx8URWBnJJt463z7LuZBMSG8fXVMDl3vqY1hDZzKbXBaK/clRIXMff0jUOvfPMfabHju+eUnceosQwL3eurq96+oHahz4FmrfBqikHe3xQ7/4NdvSvVuwth0kcsI0ptRBG8m1NglQIDAQAB'],
  ['uidai_offline_publickey_29032019','MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAm3ajjc3OQhTkP92CnmYEjXAwVG0KE5AHu6e5hlx1t2zp6ys9pOVlzVTLdRFWj3yLRbSePe75e2UTet0JUCraF7/NrXsARPyjDoVcTTlyj+JEcOYI7VUwg9e35Xp47ADNso6HzHhG1FJ9DMylWMP7ewob/Z0Lnbp1M4ZYGTBE/bZwrfORmZjl8ZKzExd2uzSDGu9qcX0B6bCLvxlwKSobfCtTgWIoZP06+HcKuJ570fi6Z8W7epbL/OPf92eKUyy39W00KZceuHFGonwhLCF/4t7aMySrpVf65wla8dO2NvXylWRyV7j6rR6DnUSFQZSOgZuJyPxMLS3fEzIEOd82WQIDAQAB'],
  ['uidai_offline_publickey_26022019','MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAvVU9vwpfi5Qw/7KbqFeQWIu+mora/myGB2drvtYg+YWU7GfpXhTYeeAvaXlfFir1jPoIQLXgUIZ3Q6CHPEXbAddT3/kF3tHIZ6A1RrFZr2T+0VJpk6QAj8kYwyOwUwZzvQFrKTV5XvH8CWLGiCy7fsMBowqNpoN+lBVD1mvnNckOEQ2WtcWMn5kxRWGqACPRQmbioZE6FPJp0ZaxO84xA3l5TP590qXj9G2f/qxaNmuUm4/P8S+T6gxhZlWfBVeH9al2MR77VedOFyRm4+AYPUzHoY7nVbJAdIxOGA7HO0wcHDyMOeKWAsCuxLcE1WCSEnLeDia/J21QCWrKCBnXHwIDAQAB'],
  ['uidai_12_06_18_cer','MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAv1DSK9/qrW8RX1vDZMsE8xiiyJlj+6xxDtu+nSZDW9C/iajSqJ2QgLvRgweTw4suzzxZQseOE+kbqlbesNHc0lQjt9T+CGYrUTCbMI/a3zZbr3vPxz3VlN7iqr8U6ISUN53x+6qAc4Z/Pc66IqJA6zXBPKFZiHHMmi00eM14HgNWrLEkYHE5geBmBgEevznskS4Q+sJVX+4seJ/zadc35O4G6gvWZatlsB5STGSdes4TqF1k0FV4a0CF7vAzpUA4EtQohl6dnKWpfWYAJUxbSrH1OCLFBn1ABe9Yw5iZkIMFYauhyFzP16XCiG91TPoORIJ8ssIR9uf21o6rD82OJwIDAQAB'],
  ['uidai_prod_cdup','MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAv0HjbFpvu/kR+gTI2+svGNmW4eZHhTVBG/N+byaq3GH0SDM+jO5RW4BbXNzaSKc0I5mIyN1vQf2KmNV/3Xai6MokiiZrBRfM8a497zCMteHTAzSP1L0DmohUuBQh/s1hfqRIIWpfEu7noW2G8toK0ZOQR1E0FtinWNtqEeuxlNEKgfxkN4/vRzgvGFw+PPcoG5uMdcd7/DjDE1i20zmT+55DgIBrneCwrW7nIM0Md3BPOTV8iBwzjdVcdDHhMtSpi9UKUHw80sDRZp7ygB4Z0QmhSxCMCg9g7KPHYY+PVRC2sFreZBC6rtmIL+HMUPciRCCqMZLx3f6xRSD97lZr/wIDAQAB']
];
const extra=[];
const b64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
const latin=b=>new TextDecoder('iso-8859-1').decode(b);

function numToBytes(str){let h=BigInt(str).toString(16);if(h.length%2)h='0'+h;const o=new Uint8Array(h.length/2);for(let i=0;i<o.length;i++)o[i]=parseInt(h.substr(i*2,2),16);return o}

function parse(text){
  const t=String(text||'').trim();
  if(/^<\?xml|<PrintLetterBarcodeData/i.test(t))throw new Error('OLD_QR');
  if(!/^\d{200,}$/.test(t))throw new Error('NOT_AADHAAR');
  let raw;try{raw=pako.ungzip(numToBytes(t))}catch(e){throw new Error('NOT_AADHAAR')}
  const d=[];for(let i=0;i<raw.length;i++)if(raw[i]===255)d.push(i);
  const v=/^V\d$/.test(latin(raw.slice(0,d[0])));
  const names=['indicator','refid','name','dob','gender','careof','district','landmark','house','location','pincode','po','state','street','subdistrict','vtc'];
  if(v){names.unshift('version');names.push('mobile4')}
  if(d.length<names.length)throw new Error('NOT_AADHAAR');
  const f={};names.forEach((n,k)=>{f[n]=latin(raw.slice(k?d[k-1]+1:0,d[k]))});
  const L=raw.length,ind=parseInt(f.indicator,10)||0;
  const sig=raw.slice(L-256),signed=raw.slice(0,L-256);
  let mobileHash=null,emailHash=null,tail=0;
  if(ind===2||ind===3){mobileHash=raw.slice(L-256-32,L-256);tail+=32}
  if(ind===3){emailHash=raw.slice(L-256-64,L-256-32);tail+=32}
  if(ind===1){emailHash=raw.slice(L-256-32,L-256);tail+=32}
  const photo=raw.slice(d[names.length-1]+1,L-256-tail);
  return {f,sig,signed,mobileHash,emailHash,photo,last4:f.refid.slice(0,4),version:f.version||'V1'};
}

async function verify(signed,sig){
  for(const [name,k] of KEYS.concat(extra)){
    try{const key=await crypto.subtle.importKey('spki',b64(k),{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
      if(await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,sig,signed))return name}catch(e){}
  }
  return null;
}

async function mobileMatches(q,phone){
  const p=String(phone||'').replace(/\D/g,'').slice(-10);
  if(q.f.mobile4&&/^\d{4}$/.test(q.f.mobile4))return p.slice(-4)===q.f.mobile4;
  if(!q.mobileHash)return null;                       // no mobile linked on this Aadhaar
  const n=parseInt(q.f.refid[3],10);let s=p;
  for(let i=0;i<Math.max(1,n);i++)s=hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)));
  return s===hex(q.mobileHash);
}

function nameMatches(a,b){
  const t=s=>String(s).toLowerCase().replace(/[^a-z ]/g,' ').split(/\s+/).filter(w=>w.length>1);
  const A=t(a),B=t(b);if(!A.length||!B.length)return false;
  const hit=A.filter(w=>B.some(x=>x===w||(w.length>3&&x.startsWith(w.slice(0,4))))).length;
  return hit/Math.min(A.length,B.length)>=.5;
}

async function check(text,member){
  const q=parse(text);
  const signer=await verify(q.signed,q.sig);
  const mobile=await mobileMatches(q,member.phone);
  const name=nameMatches(q.f.name,member.name);
  return {q,signer,genuine:!!signer,mobile,name};
}

/* ---------- scanning ---------- */
let stopFn=null;
const hints=()=>{const h=new Map();h.set(ZXing.DecodeHintType.TRY_HARDER,true);h.set(ZXing.DecodeHintType.POSSIBLE_FORMATS,[ZXing.BarcodeFormat.QR_CODE]);return h};
const hasBD=async()=>{try{return 'BarcodeDetector' in window&&(await BarcodeDetector.getSupportedFormats()).includes('qr_code')}catch(e){return false}};

async function scanCamera(video,onText){
  stop();
  if(!navigator.mediaDevices?.getUserMedia)throw new Error('NO_CAMERA');
  const constraints={video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1080}},audio:false};
  if(await hasBD()){
    const stream=await navigator.mediaDevices.getUserMedia(constraints);video.srcObject=stream;video.setAttribute('playsinline','');await video.play();
    const det=new BarcodeDetector({formats:['qr_code']});let alive=true,busy=false;
    const tick=async()=>{if(!alive)return;if(!busy&&video.readyState>=2){busy=true;try{const r=await det.detect(video);const hit=r.find(x=>/^\d{200,}$/.test(x.rawValue)||x.rawValue.length>200);if(hit){stop();onText(hit.rawValue);return}}catch(e){}busy=false}setTimeout(tick,250)};
    stopFn=()=>{alive=false;stream.getTracks().forEach(t=>t.stop());video.srcObject=null};tick();return;
  }
  const reader=new ZXing.BrowserQRCodeReader(500,hints());
  stopFn=()=>{try{reader.reset()}catch(e){}};
  reader.decodeFromConstraints(constraints,video,(res)=>{if(res){stop();onText(res.getText())}}).catch(e=>{throw e});
}
function stop(){if(stopFn){const f=stopFn;stopFn=null;f()}}

async function scanImage(file){
  const url=URL.createObjectURL(file);
  try{
    if(await hasBD()){const bmp=await createImageBitmap(file);const r=await new BarcodeDetector({formats:['qr_code']}).detect(bmp);if(r.length)return r.sort((a,b)=>b.rawValue.length-a.rawValue.length)[0].rawValue}
    const img=await new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=()=>rej(new Error('BAD_IMAGE'));i.src=url});
    const reader=new ZXing.BrowserQRCodeReader(500,hints());
    for(const max of [0,2000,1400,1000]){
      try{let src=img;if(max&&Math.max(img.width,img.height)>max){const k=max/Math.max(img.width,img.height);const c=document.createElement('canvas');c.width=img.width*k;c.height=img.height*k;c.getContext('2d').drawImage(img,0,0,c.width,c.height);src=c}
        const lum=new ZXing.HTMLCanvasElementLuminanceSource(src instanceof HTMLCanvasElement?src:(()=>{const c=document.createElement('canvas');c.width=img.width;c.height=img.height;c.getContext('2d').drawImage(img,0,0);return c})());
        const r=new ZXing.QRCodeReader().decode(new ZXing.BinaryBitmap(new ZXing.HybridBinarizer(lum)),hints());if(r)return r.getText()}catch(e){}
    }
    throw new Error('NO_QR');
  }finally{URL.revokeObjectURL(url)}
}

if(/^(localhost|127\.0\.0\.1)$/.test(location.hostname))window.__addTestKey=(n,k)=>extra.push([n,k]);   // local testing only
return {parse,check,scanCamera,scanImage,stop};
})();
