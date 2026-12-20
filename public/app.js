const statuses = { saved:'İlgileniyorum', applied:'Başvuruldu', interview:'Görüşme', offer:'Teklif', rejected:'Olumsuz', replied:'Yanıt alındı', acknowledged:'Otomatik yanıt', undelivered:'Teslim sorunu' };
const pages = { panel:'Genel bakış', applications:'Başvurular', companies:'Şirketler', followups:'Takip takvimi', mail:'iCloud Mail' };
const content = document.querySelector('#content');
const editor = document.querySelector('#editor');
const form = document.querySelector('#form');
const storageKey = 'kariyer-panosu-v1';
const dayFormat = new Intl.DateTimeFormat('tr-TR',{ day:'numeric', month:'short', year:'numeric' });
const colors = ['#ece6ff','#ffe8dc','#dcf5e9','#dfefff','#fce8f1'];
function day(offset = 0) {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return [date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
}
const samples = [
  ['Kuzey Studio','Ürün Tasarımcısı','interview',-2,2,'LinkedIn'],
  ['Mavi Teknoloji','Frontend Developer','applied',-3,5,'Kariyer sitesi'],
  ['Atlas Digital','UX Designer','offer',-5,3,'iCloud Mail'],
  ['Nova Yazılım','UI Designer','saved',-7,0,'LinkedIn'],
  ['Pera Labs','Product Designer','rejected',-8,0,'iCloud Mail']
].map(([company,role,status,offset,follow,source],index)=>({id:'sample-'+index,company,role,status,date:day(offset),follow:follow ? day(follow) : '',source,notes:''}));
let entries;
try { entries = JSON.parse(localStorage.getItem(storageKey)) ?? samples; }
catch { entries = samples; }
let currentPage, activeId, draftMail, companyFilter = '', toastTimer;
let mailResults = [];
let panelKey = '', revision, saving = false;
const access = document.querySelector('#access');
const accessForm = document.querySelector('#access-form');
const accessStatus = document.querySelector('#access-status');

function showBoard() {
  access.hidden=true;
  document.querySelector('.sidebar').hidden=false;
  document.querySelector('main').hidden=false;
  render();
}

async function loadBoard(key) {
  const response = await fetch('/api/records',{headers:key ? {Authorization:'Bearer '+key} : {}});
  const result = await response.json();
  if (!response.ok) throw new Error(response.status===401 && !key ? 'Devam etmek için pano erişim anahtarını gir.' : result.error);
  if (result.mode!=='local') {
    panelKey=key;
    revision=result.revision;
    entries=result.entries;
  }
  showBoard();
}
accessForm.addEventListener('submit',async event=>{
  event.preventDefault();
  const button=accessForm.querySelector('button');
  button.disabled=true;
  try {
    await loadBoard(accessForm.elements.key.value.trim());
    accessForm.reset();
  } catch(error) { accessStatus.textContent=error.message; }
  finally { button.disabled=false; }
});
const escape = value => String(value ?? '').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const options = Object.entries(statuses).map(([id,label])=>`<option value="${id}">${label}</option>`).join('');
form.elements.status.innerHTML = options;
function notify(message) {
  const toast = document.querySelector('#toast');
  toast.textContent = message;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(()=>{ toast.textContent = ''; },4000);
}
async function save(next) {
  if (saving) return false;
  if (panelKey) {
    saving=true;
    try {
      const response=await fetch('/api/records',{
        method:'PUT',headers:{'Content-Type':'application/json',Authorization:'Bearer '+panelKey},
        body:JSON.stringify({revision,entries:next})
      });
      const result=await response.json();
      if (!response.ok) {
        if(response.status===409) await loadBoard(panelKey);
        notify(result.error);
        return false;
      }
      revision=result.revision;
      entries=next;
      return true;
    } catch { notify('Kayıt Neon’a gönderilemedi.'); return false; }
    finally { saving=false; }
  }
  try { localStorage.setItem(storageKey,JSON.stringify(next)); }
  catch { notify('Tarayıcı kayıt yapamadı. Depolama alanını kontrol et.'); return false; }
  entries = next;
  return true;
}
const title = text => `<h1 class="page-title">${text}</h1>`;
const empty = text => `<p class="empty">${text}</p>`;
const sorted = () => [...entries].sort((a,b)=>b.date.localeCompare(a.date));
const followups = () => entries.filter(entry=>entry.follow && entry.status !== 'rejected').sort((a,b)=>a.follow.localeCompare(b.follow));
const formatDay = value => value ? dayFormat.format(new Date(value+'T12:00:00')) : '—';
const normalize = value => value.trim().toLocaleLowerCase('tr');
function companyTile(name) {
  const initials = name.split(/\s+/).slice(0,2).map(word=>word[0]).join('').toLocaleUpperCase('tr');
  const color = colors[name.charCodeAt(0)%colors.length];
  return `<span class="company"><span style="--tile:${color}">${escape(initials)}</span>${escape(name)}</span>`;
}
function table(items) {
  if (!items.length) return empty('Gösterilecek başvuru yok.');
  return `<div class="table-wrap"><table><thead><tr><th>Şirket</th><th>Pozisyon</th><th>Durum</th><th>Tarih</th><th><span class="muted">İşlem</span></th></tr></thead><tbody>${items.map(entry=>`
    <tr><td>${companyTile(entry.company)}</td><td>${escape(entry.role)}<small>${escape(entry.source)}</small></td><td><span class="badge ${entry.status}">${statuses[entry.status]}</span></td><td class="muted">${formatDay(entry.date)}${entry.sentAt ? `<small>${escape(entry.sentAt.slice(11,19))} TSİ</small>` : ''}</td><td><button class="text-link" data-edit="${escape(entry.id)}">Düzenle</button></td></tr>`).join('')}</tbody></table></div>`;
}
function timeline(items) {
  if (!items.length) return empty('Planlanmış takip bulunmuyor.');
  return items.map(entry=>{
    const date = new Date(entry.follow+'T12:00:00');
    return `<button class="follow-row" data-edit="${escape(entry.id)}"><span class="date-box">${date.getDate()}<small>${date.toLocaleDateString('tr',{month:'short'})}</small></span><span>${escape(entry.company)}<small>${escape(entry.role)} · ${entry.follow < day() ? 'Gecikti' : entry.follow === day() ? 'Bugün' : formatDay(entry.follow)}</small></span></button>`;
  }).join('');
}
const followDayFormat = new Intl.DateTimeFormat('tr-TR',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
const followInstructions = {
  interview:'Son yazışmayı aç ve görüşme tarihini kontrol et.',
  undelivered:'Teslim hatasını incele ve geçerli bir başvuru kanalı bul.',
  replied:'Son yanıtı aç ve sıradaki adımı kontrol et.',
  acknowledged:'Başvuruya yeni bir dönüş gelip gelmediğini kontrol et.'
};
function followupPage() {
  const today=day();
  const items=followups();
  if(!items.length) return title('Takip Takvimi')+'<section class="card">'+empty('Planlanmış takip yok. Başvuru düzenleme ekranından takip tarihi ekleyebilirsin.')+'</section>';
  const groups=new Map();
  for(const entry of items) {
    if(!groups.has(entry.follow)) groups.set(entry.follow,[]);
    groups.get(entry.follow).push(entry);
  }
  const overdue=items.filter(entry=>entry.follow<today).length;
  const dueToday=groups.get(today)?.length ?? 0;
  return title('Takip Takvimi')+`
    <div class="follow-summary" aria-label="Takip özeti">
      <span><strong>${items.length}</strong> planlandı</span>
      <span><strong>${dueToday}</strong> bugün</span>
      <span><strong>${overdue}</strong> geciken</span>
    </div>
    <div class="follow-calendar">${[...groups].map(([date,group])=>`
      <section class="card follow-group">
        <header class="card-head"><h2><time datetime="${escape(date)}">${followDayFormat.format(new Date(date+'T12:00:00'))}</time></h2><span class="muted">${group.length} takip</span></header>
        <ul>${group.map(entry=>{
          const firstLine=entry.notes?.split('\n',1)[0];
          const task=firstLine?.startsWith('Takip planı · ') ? firstLine.slice('Takip planı · '.length) : followInstructions[entry.status] ?? 'Yeni bir dönüş olup olmadığını kontrol et.';
          return `<li class="follow-task">
            <div><strong>${escape(entry.company)}</strong> <span class="badge ${entry.status}">${statuses[entry.status]}</span><small>${escape(entry.role)}</small><p>${escape(task)}</p></div>
            <div class="follow-actions"><button class="ghost" data-edit="${escape(entry.id)}">Düzenle</button><button class="text-link" data-complete-follow="${escape(entry.id)}">Tamamla</button></div>
          </li>`;
        }).join('')}</ul>
      </section>`).join('')}</div>`;
}
function dashboard() {
  const stats = [['Toplam başvuru',entries.length,'▤'],['Yanıt bekleyen',entries.filter(e=>e.status==='applied').length,'◷'],['Görüşme',entries.filter(e=>e.status==='interview').length,'◉'],['Teklif',entries.filter(e=>e.status==='offer').length,'◇']];
  const hasSamples = entries.some(entry=>entry.id.startsWith('sample-'));
  return `<section class="hero"><span class="eyebrow">Kariyer takibi</span><h1>Başvuru panon</h1><p>Başvurularını, şirketleri ve takip tarihlerini tek yerde yönet.</p></section>
    <div class="metric-grid">${stats.map(([label,count,icon])=>`<div class="metric"><span>${label}</span><strong>${count}</strong><span aria-hidden="true">${icon}</span></div>`).join('')}</div>
    <div class="dashboard"><section class="card"><div class="card-head"><h2>Son başvurular</h2><a class="text-link" href="#applications">Tümünü gör →</a></div>${table(sorted().slice(0,5))}</section>
    <section class="card"><div class="card-head"><h2>Yaklaşan takipler</h2><a class="text-link" href="#followups">Takvim →</a></div>${timeline(followups().slice(0,4))}</section></div>
    ${hasSamples ? '<button class="text-link" data-clear-samples style="margin-top:12px">Örnek kayıtları temizle</button>' : ''}`;
}
function companies() {
  const groups = new Map();
  for (const entry of sorted()) {
    const name = normalize(entry.company);
    if (!groups.has(name)) groups.set(name,[]);
    groups.get(name).push(entry);
  }
  return title('Şirketler') + (groups.size ? `<div class="company-grid">${[...groups.values()].map(items=>`<button class="card company-card" data-company="${escape(items[0].company)}">${companyTile(items[0].company)}<span class="muted">${items.length} kayıt</span></button>`).join('')}</div>` : '<div class="card">'+empty('Şirketler, başvuru ekledikçe burada görünür.')+'</div>');
}
function mailPage() {
  return title('iCloud Mail') + `<section class="card"><form class="mail-form" id="mail-form">
    <h2>Başvuru iletilerini bul</h2><p class="hint">Gelen kutusundaki iletileri konuya göre ara ve seçtiğin iletiden bir başvuru oluştur.</p>
    ${panelKey ? '' : '<label>Pano erişim anahtarı<input name="key" type="password" required autocomplete="off"></label>'}
    <label>Arama terimi<input name="query" maxlength="100" placeholder="Örn. mülakat"></label>
    <p class="hint">Arama terimini boş bırakırsan yaygın başvuru ifadeleri kullanılır.</p>
    <button class="primary">İletileri bul</button><p class="hint" role="status" id="mail-status"></p>
    </form><div id="mail-results"></div></section>`;
}
function showMailResults() {
  const results = document.querySelector('#mail-results');
  if (!results) return;
  results.innerHTML = mailResults.map((message,index)=>{
    const added = entries.some(entry=>entry.mailId===message.id);
    return `<div class="mail-result"><div><strong>${escape(message.subject)}</strong><small>${escape(message.sender || message.address)} · ${formatDay(mailDay(message.date))}</small></div><button data-mail="${index}" ${added?'disabled':''}>${added?'Eklendi':'Başvuru oluştur'}</button></div>`;
  }).join('');
}
function mailDay(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-CA',{year:'numeric',month:'2-digit',day:'2-digit'}).format(date);
}
function filterApplications() {
  const query = normalize(document.querySelector('#search').value);
  const status = document.querySelector('#status').value;
  const items = sorted().filter(entry=>(!status || entry.status===status) && [entry.company,entry.role,entry.source,entry.notes].some(value=>normalize(value ?? '').includes(query)));
  document.querySelector('#application-results').innerHTML = table(items);
}
function render() {
  const page = location.hash.slice(1);
  currentPage = Object.hasOwn(pages,page) ? page : 'panel';
  document.querySelector('#breadcrumb').textContent = pages[currentPage];
  document.querySelectorAll('[data-page]').forEach(link=>{
    const active = link.dataset.page === currentPage;
    link.classList.toggle('active',active);
    if(active) link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
  });
  if (currentPage==='panel') content.innerHTML = dashboard();
  if (currentPage==='companies') content.innerHTML = companies();
  if (currentPage==='followups') content.innerHTML = followupPage();
  if (currentPage==='applications') {
    const search = document.querySelector('#search')?.value ?? companyFilter;
    const status = document.querySelector('#status')?.value ?? '';
    content.innerHTML = title('Başvurular')+`<section class="card"><div class="toolbar"><input id="search" type="search" aria-label="Başvuru ara" placeholder="Şirket veya pozisyon ara"><select id="status" aria-label="Duruma göre filtrele"><option value="">Tüm durumlar</option>${options}</select></div><div id="application-results"></div></section>`;
    document.querySelector('#search').value=search;
    document.querySelector('#status').value=status;
    companyFilter='';
    filterApplications();
  }
  if (currentPage==='mail') { content.innerHTML = mailPage(); showMailResults(); }
}
function openEditor(entry, message) {
  form.reset();
  activeId = entry?.id;
  draftMail = message;
  document.querySelector('#editor-title').textContent = entry ? 'Başvuruyu düzenle' : message ? 'İletiden başvuru oluştur' : 'Yeni başvuru';
  document.querySelector('#remove').hidden = !entry;
  const values = entry ?? (message ? {
    company:message.sender || message.address,role:'',status:'applied',date:mailDay(message.date) || day(),source:'iCloud Mail',
    notes:message.subject
  } : { status:'applied',date:day() });
  for (const field of ['company','role','status','date','follow','source','notes']) form.elements[field].value = values[field] ?? '';
  editor.showModal();
}
document.querySelector('#new').addEventListener('click',()=>openEditor());
document.querySelector('#close').addEventListener('click',()=>editor.close());
document.querySelector('#remove').addEventListener('click',async ()=>{
  if (!confirm('Bu başvuru silinsin mi?') || !await save(entries.filter(entry=>entry.id!==activeId))) return;
  editor.close();
  if (currentPage==='mail') showMailResults();
  else render();
  notify('Başvuru silindi.');
});
form.addEventListener('submit',async event=>{
  event.preventDefault();
  const fields = Object.fromEntries([...new FormData(form)].map(([name,value])=>[name,value.trim()]));
  if (!fields.company || !fields.role) { notify('Şirket ve pozisyon alanlarını doldur.'); return; }
  const existing = entries.find(entry=>entry.id===activeId);
  const entry = {...existing,...fields,id:existing?.id ?? crypto.randomUUID()};
  if (draftMail) {
    if (entries.some(item=>item.mailId===draftMail.id)) { notify('Bu ileti zaten eklendi.'); return; }
    entry.mailId=draftMail.id;
  }
  const next = existing ? entries.map(item=>item.id===activeId ? entry : item) : [entry,...entries];
  if(!await save(next)) return;
  editor.close();
  if (currentPage==='mail') showMailResults();
  else render();
  notify('Başvuru kaydedildi.');
});
content.addEventListener('click',async event=>{
  const button = event.target.closest('button');
  if(!button) return;
  if(button.dataset.edit) openEditor(entries.find(entry=>entry.id===button.dataset.edit));
  if(button.dataset.completeFollow) {
    const entry=entries.find(item=>item.id===button.dataset.completeFollow);
    if(!entry?.follow) return;
    button.disabled=true;
    const note=`Takip tamamlandı · ${formatDay(day())} (planlanan ${formatDay(entry.follow)})`;
    const next=entries.map(item=>item.id===entry.id ? {...item,follow:'',notes:[item.notes,note].filter(Boolean).join('\n\n')} : item);
    if(await save(next)) {
      render();
      notify('Takip tamamlandı.');
    } else button.disabled=false;
  }

  if(button.dataset.company) { companyFilter=button.dataset.company; location.hash='applications'; }
  if(button.dataset.mail !== undefined) openEditor(null,mailResults[Number(button.dataset.mail)]);
  if(button.hasAttribute('data-clear-samples') && confirm('Tüm örnek kayıtlar temizlensin mi?') && await save(entries.filter(entry=>!entry.id.startsWith('sample-')))) render();
});
content.addEventListener('input',event=>{ if(event.target.id==='search') filterApplications(); });
content.addEventListener('change',event=>{ if(event.target.id==='status') filterApplications(); });
content.addEventListener('submit',async event=>{
  if(event.target.id!=='mail-form') return;
  event.preventDefault();
  const mailForm = event.target;
  const button = mailForm.querySelector('button');
  const status = mailForm.querySelector('#mail-status');
  const key = panelKey || mailForm.elements.key.value;
  if(mailForm.elements.key) mailForm.elements.key.value='';
  button.disabled=true;
  status.textContent='iCloud Mail aranıyor…';
  mailResults=[];
  showMailResults();
  try {
    const response = await fetch('/api/mail',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+key},body:JSON.stringify({query:mailForm.elements.query.value})});
    const result = await response.json();
    if(!response.ok) throw new Error(result.error);
    if (!mailForm.isConnected) return;
    mailResults = result.messages;
    showMailResults();
    status.textContent = mailResults.length ? `${mailResults.length} ileti bulundu.` : 'Eşleşen ileti bulunamadı.';
  } catch(error) { status.textContent = error instanceof SyntaxError ? 'Posta servisine ulaşılamadı.' : error.message; }
  finally { button.disabled=false; }
});
window.addEventListener('hashchange',()=>{
  if (currentPage==='mail') mailResults=[];
  if(access.hidden) render();
});
loadBoard('').catch(error=>{ accessStatus.textContent=error.message; })
  .finally(()=>{ accessForm.querySelector('button').disabled=false; });

document.querySelector('#import-records').addEventListener('change',async event=>{
  const file = event.target.files[0];
  event.target.value='';
  if (!file) return;
  try {
    const data=JSON.parse(await file.text());
    if (data.version!==1 || !Array.isArray(data.records) || data.records.length>5000) throw new Error();
    const additions=new Map();
    for (const row of data.records) {
      const {id,company,role,status,date,sentAt,notes}=row;
      if (![id,company,role,date,notes].every(value=>typeof value==='string') || !id.startsWith('icloud-history:') ||
          !company.trim() || !role.trim() || !Object.hasOwn(statuses,status) ||
          !/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date)) ||
          (sentAt && (typeof sentAt!=='string' || Number.isNaN(Date.parse(sentAt))))) throw new Error();
      additions.set(id,{id,company,role,status,date,sentAt,notes,source:'iCloud Mail',follow:''});
    }
    for(const entry of entries) additions.delete(entry.id);
    if (!additions.size) { notify('Eklenecek yeni kayıt bulunamadı.'); return; }
    if(await save([...entries.filter(entry=>!entry.id.startsWith('sample-')),...additions.values()])) {
      location.hash='applications';
      render();
      notify(additions.size+' başvuru aktarıldı.');
    }
  } catch { notify('Başvuru dosyası okunamadı veya biçimi geçersiz.'); }
});
