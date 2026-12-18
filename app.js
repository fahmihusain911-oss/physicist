/* Physicist app.js — penyimpanan di browser (IndexedDB), AI via Gemini (gratis) */
const $=s=>document.querySelector(s);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const cat=id=>CATEGORIES.find(c=>c.id===id)||CATEGORIES[CATEGORIES.length-1];

/* ---------- penyimpanan ---------- */
const db=new Promise((ok,no)=>{const r=indexedDB.open('physicist',1);r.onupgradeneeded=()=>r.result.createObjectStore('res',{keyPath:'id'});r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const tx=async(m,f)=>{const d=await db;return new Promise((ok,no)=>{const t=d.transaction('res',m),q=f(t.objectStore('res'));t.oncomplete=()=>ok(q.result);t.onerror=()=>no(t.error)})};
const dbAll=()=>tx('readonly',s=>s.getAll());
const dbPut=r=>tx('readwrite',s=>s.put(r));
const dbDel=id=>tx('readwrite',s=>s.delete(id));
const getAll=async()=>[...(await dbAll().catch(()=>[])).sort((a,b)=>b.added-a.added),...DEMO];

/* ---------- kategorisasi lokal (tanpa AI, tanpa biaya) ---------- */
function classify(t){t=t.toLowerCase().slice(0,200000);let best='lainnya',bs=0;
for(const c of CATEGORIES){let s=0;for(const k of c.kw){let i=-1,n=0;while((i=t.indexOf(k,i+1))>-1&&n<50)n++;s+=n}if(s>bs){bs=s;best=c.id}}return best}

/* ---------- AI: Gemini (free tier, key milik sendiri) ---------- */
async function ask(text){
  let k=localStorage.gkey;
  if(!k){k=(window.prompt('Tempel API key Gemini (gratis di aistudio.google.com/apikey). Disimpan hanya di browser ini.')||'').trim();
    if(!k)throw new Error('API key belum diisi');localStorage.gkey=k}
  const m=localStorage.gmodel||'gemini-2.5-flash';
  const r=await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+m+':generateContent?key='+encodeURIComponent(k),
    {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({contents:[{parts:[{text}]}]})});
  const j=await r.json().catch(()=>({}));
  if(!r.ok){if(r.status===400||r.status===403)localStorage.removeItem('gkey');throw new Error((j.error&&j.error.message)||('HTTP '+r.status))}
  return ((j.candidates||[])[0]?.content?.parts||[]).map(p=>p.text).join('')||'(jawaban kosong)';
}

/* ---------- tampilan ---------- */
function card(r){const c=cat(r.cat);
return `<a class="journal-card" href="journal.html?id=${encodeURIComponent(r.id)}"><div class="journal-cover" style="background:${c.color}"><span class="cover-label">${esc(r.type)}</span><span class="cover-symbol">${c.sym}</span></div><div class="journal-card-body"><div class="card-meta"><span class="pill">${esc(c.name)}</span><span>${esc(r.year)}</span></div><h3>${esc(r.title)}</h3><p class="authors">${esc(r.authors)}</p><div class="card-bottom"><span>${r.demo?'Data demo':'Materi saya'}</span><span>Buka</span></div></div></a>`}

async function home(){
  $('#home-categories').innerHTML=CATEGORIES.map(c=>`<a class="category-card" href="library.html?cat=${c.id}"><div class="category-icon">${c.sym}</div><div><b>${esc(c.name)}</b><small>${esc(c.desc)}</small></div></a>`).join('');
  $('#featured-journals').innerHTML=(await getAll()).slice(0,3).map(card).join('');
}

async function lib(){
  const all=await getAll();let q='',c=new URLSearchParams(location.search).get('cat')||'';
  const box=$('#category-filters'),out=$('#resource-results'),rb=$('#reset-filters');
  const draw=()=>{
    box.innerHTML=[{id:'',name:'Semua'},...CATEGORIES].map(x=>`<button class="filter-chip${x.id===c?' selected':''}" data-c="${x.id}">${esc(x.name)}</button>`).join('');
    const l=all.filter(r=>(!c||r.cat===c)&&(!q||[r.title,r.authors,(r.keywords||[]).join(' '),cat(r.cat).name].join(' ').toLowerCase().includes(q)));
    $('#result-count').textContent=l.length+' records';rb.style.display=(q||c)?'inline':'none';
    out.innerHTML=l.length?l.map(card).join(''):'<div class="empty-state"><h3>Tidak ada hasil</h3><p>Ubah kata kunci atau filter, atau upload materi baru.</p></div>';
  };
  box.onclick=e=>{if(e.target.dataset.c!==undefined){c=e.target.dataset.c;draw()}};
  $('#resource-search').oninput=e=>{q=e.target.value.toLowerCase().trim();draw()};
  $('#clear-search').onclick=()=>{$('#resource-search').value='';q='';draw()};
  rb.onclick=()=>{q='';c='';$('#resource-search').value='';draw()};
  draw();
}

async function detail(){
  const id=new URLSearchParams(location.search).get('id'),box=$('#journal-detail'),r=(await getAll()).find(x=>x.id===id);
  if(!r){box.innerHTML='<a class="back-link" href="library.html">← Kembali ke library</a><div class="empty-state"><h3>Materi tidak ditemukan</h3><p>Materi tersimpan di browser tempat kamu mengunggahnya.</p></div>';return}
  const c=cat(r.cat);document.title=r.title+' | Physicist';
  box.innerHTML=`<a class="back-link" href="library.html">← Kembali ke library</a>
  <div class="detail-banner" style="background:${c.color}"><div class="detail-banner-inner"><span>${esc(c.name)} · ${esc(r.type)}</span><h1>${esc(r.title)}</h1></div></div>
  <div class="detail-layout"><div class="detail-main"><h2>Isi materi</h2>
  <p class="hint">Blok sebagian teks lalu tekan Terjemahkan atau Jelaskan. Tanpa blok, yang diproses 4.000 karakter pertama.</p>
  <div class="text-view">${esc(r.text||'(tidak ada teks)')}</div>
  <div class="btn-row"><button class="btn btn-primary" id="b-tr">Terjemahkan</button><button class="btn btn-outline" id="b-ex">Jelaskan</button></div>
  <div class="ask"><input id="q" placeholder="Tanya tentang materi ini..."><button class="btn btn-primary" id="b-q">Tanya</button></div>
  <div class="ai-out" id="out" hidden></div></div>
  <div class="detail-side"><div class="side-card"><h3>Info</h3><small>Bidang</small><b>${esc(c.name)}</b><small>Penulis</small><b>${esc(r.authors||'-')}</b><small>Kata kunci</small><div class="keyword-list">${(r.keywords||[]).map(k=>`<span class="pill">${esc(k)}</span>`).join('')||'-'}</div></div>
  ${r.demo?'':`<div class="side-card">${r.blob?'<a class="btn btn-outline" id="open" target="_blank" style="width:100%">Buka file asli</a>':''}<button class="btn btn-outline" id="del" style="width:100%;margin-top:8px;color:#b42318">Hapus materi</button><button class="btn btn-outline" id="key" style="width:100%;margin-top:8px">Ganti API key</button></div>`}</div></div>`;
  if(r.blob)$('#open').href=URL.createObjectURL(r.blob);
  if($('#del'))$('#del').onclick=async()=>{if(confirm('Hapus materi ini secara permanen?')){await dbDel(r.id);location.href='library.html'}};
  if($('#key'))$('#key').onclick=()=>{localStorage.removeItem('gkey');alert('API key dihapus. Akan diminta lagi saat memakai AI.')};
  const sel=()=>(getSelection().toString().trim())||(r.text||'').slice(0,4000);
  const out=$('#out'),run=async p=>{out.hidden=false;out.textContent='Memproses…';try{out.textContent=await ask(p)}catch(e){out.textContent='Gagal: '+e.message}};
  $('#b-tr').onclick=()=>run('Terjemahkan teks fisika berikut ke bahasa Indonesia yang jelas. Pertahankan istilah teknis dan persamaan.\n\n'+sel());
  $('#b-ex').onclick=()=>run('Jelaskan teks fisika berikut dalam bahasa Indonesia secara bertahap dan runtut. Setelah tiap persamaan, beri keterangan variabel.\n\n'+sel());
  $('#b-q').onclick=()=>{const q=$('#q').value.trim();if(q)run('Jawab dalam bahasa Indonesia berdasarkan materi fisika berikut. Jika jawabannya tidak ada di materi, katakan terus terang.\n\nMATERI:\n'+(r.text||'').slice(0,60000)+'\n\nPERTANYAAN: '+q)};
}

/* ---------- upload ---------- */
async function extract(f){
  if(/\.pdf$/i.test(f.name)){
    pdfjsLib.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
    const d=await pdfjsLib.getDocument({data:await f.arrayBuffer()}).promise;let t='';
    for(let i=1;i<=d.numPages;i++){t+=(await(await d.getPage(i)).getTextContent()).items.map(x=>x.str).join(' ')+'\n\n';$('#status').textContent='Membaca halaman '+i+'/'+d.numPages+'…'}
    return t;
  }
  return f.text();
}
function up(){
  $('#cat').innerHTML='<option value="">Otomatis</option>'+CATEGORIES.map(c=>`<option value="${c.id}">${esc(c.name)}</option>`).join('');
  $('#upload-form').onsubmit=async e=>{
    e.preventDefault();const st=$('#status'),btn=$('#go'),f=$('#file').files[0],pasted=$('#paste').value.trim();
    if(!f&&!pasted){st.textContent='Pilih file atau tempel teks dulu.';return}
    btn.disabled=true;st.textContent='Memproses…';
    try{
      const text=pasted||await extract(f);
      if(text.trim().length<200){st.textContent='Teks hampir kosong. Kalau PDF hasil scan, teksnya tidak bisa dibaca (butuh OCR).';btn.disabled=false;return}
      const r={id:'u'+Date.now(),title:$('#title').value.trim(),authors:$('#authors').value.trim(),type:$('#type').value,year:$('#year').value.trim(),text,keywords:[],cat:$('#cat').value,added:Date.now(),blob:f||null};
      if(!r.title)r.title=f?f.name.replace(/\.\w+$/,''):'Tanpa judul';
      const manual=!!r.cat;
      if(!manual)r.cat=classify(text);
      if($('#useai').checked){
        st.textContent='AI sedang mengategorikan…';
        try{
          const j=JSON.parse((await ask('Kategorikan materi fisika ini. Balas HANYA JSON valid: {"cat":"<salah satu dari '+CATEGORIES.map(c=>c.id).join(', ')+'>","title":"judul singkat","authors":"penulis jika ada","keywords":["maks 6 kata kunci"]}\n\n'+text.slice(0,6000))).replace(/```json|```/g,'').trim());
          if(!manual&&CATEGORIES.some(c=>c.id===j.cat))r.cat=j.cat;
          if(!$('#title').value.trim()&&j.title)r.title=j.title;
          if(!r.authors&&j.authors)r.authors=j.authors;
          if(Array.isArray(j.keywords))r.keywords=j.keywords.slice(0,6).map(String);
        }catch(err){st.textContent='AI gagal ('+err.message+'). Memakai kategori otomatis lokal.'}
      }
      await dbPut(r);navigator.storage&&navigator.storage.persist&&navigator.storage.persist();
      location.href='journal.html?id='+encodeURIComponent(r.id);
    }catch(err){st.textContent='Gagal: '+err.message;btn.disabled=false}
  };
}

document.addEventListener('DOMContentLoaded',()=>{
  if($('#home-categories'))home();
  if($('#resource-results'))lib();
  if($('#journal-detail'))detail();
  if($('#upload-form'))up();
});
