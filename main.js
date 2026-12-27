(function(){
  const SEVS = [
    ['all','Tümü'],
    ['critical','Critical'],
    ['high','High'],
    ['medium','Medium'],
    ['info','Info']
  ];
  const state = { sev:'all', q:'', tag:'' };
  let posts = [];
  const bodies = {};
  let renderToken = 0;
  let listScroll = null;
  let current = 'list';

  const $ = id => document.getElementById(id);
  const views = { list:$('view-list'), post:$('view-post'), about:$('view-about') };
  const navList = $('nav-list');
  const navAbout = $('nav-about');

  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const caseId = i => 'CASE-' + String(posts.length - i).padStart(3,'0');
  const months = {ocak:'01',şubat:'02',mart:'03',nisan:'04',mayıs:'05',haziran:'06',temmuz:'07',ağustos:'08',eylül:'09',ekim:'10',kasım:'11',aralık:'12'};
  function shortDate(d){
    const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(d).trim());
    if(iso) return iso[3] + '.' + iso[2] + '.' + iso[1];
    const m = String(d).trim().split(/\s+/);
    if(m.length === 3 && months[m[1].toLocaleLowerCase('tr')]) return m[0].padStart(2,'0') + '.' + months[m[1].toLocaleLowerCase('tr')] + '.' + m[2];
    return d;
  }
  function plain(html){
    const t = document.createElement('div');
    t.innerHTML = html;
    return t.textContent || '';
  }
  function readMinutes(html){
    const words = plain(html).trim().split(/\s+/).length;
    return Math.max(1, Math.round(words / 200));
  }
  function slug(s){
    return s.toLocaleLowerCase('tr')
      .replace(/ç/g,'c').replace(/ğ/g,'g').replace(/ı/g,'i').replace(/ö/g,'o').replace(/ş/g,'s').replace(/ü/g,'u')
      .replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,60) || 'bolum';
  }
  function tagsHtml(tags){
    return (tags || []).map(t => '<span class="tag">' + esc(t) + '</span>').join('');
  }

  function copyText(text){
    if(navigator.clipboard && window.isSecureContext){
      return navigator.clipboard.writeText(text).catch(() => fallbackCopy(text));
    }
    return Promise.resolve(fallbackCopy(text));
  }
  function fallbackCopy(text){
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly','');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try{ document.execCommand('copy'); }catch(e){}
    document.body.removeChild(ta);
  }

  function renderFilters(){
    const counts = { all:posts.length };
    posts.forEach(p => { counts[p.severity] = (counts[p.severity] || 0) + 1; });
    $('filters').innerHTML = SEVS.filter(([id]) => id === 'all' || counts[id]).map(([id,label]) =>
      '<button type="button" class="pill' + (state.sev === id ? ' active' : '') + '" data-sev="' + id + '" aria-pressed="' + (state.sev === id) + '">' +
      '<i class="' + (id === 'all' ? '' : 'bg-' + id) + '" style="' + (id === 'all' ? 'background:#9aa7b4' : '') + '"></i>' + label + '</button>'
    ).join('');
  }

  let ddIndex = -1;
  function tagOptions(){
    const counts = {};
    posts.forEach(p => (p.tags || []).forEach(t => { counts[t] = (counts[t] || 0) + 1; }));
    const tags = Object.keys(counts).sort((a,b) => a.localeCompare(b,'tr'));
    return [{ v:'', label:'Tüm etiketler', n:posts.length }].concat(tags.map(t => ({ v:t, label:t, n:counts[t] })));
  }
  function renderTagFilter(){
    const opts = tagOptions();
    $('tag-label').textContent = state.tag || 'Tüm etiketler';
    $('tag-btn').classList.toggle('has', !!state.tag);
    $('tag-list').innerHTML = opts.map((o,i) =>
      (i === 1 ? '<li class="dd-sep" role="presentation"></li>' : '') +
      '<li class="dd-opt" role="option" id="tag-opt-' + i + '" data-i="' + i + '" data-v="' + esc(o.v) + '" aria-selected="' + (state.tag === o.v) + '">' +
      '<span class="ck" aria-hidden="true">' + (state.tag === o.v ? '✓' : '') + '</span>' + esc(o.label) + '<span class="n">' + o.n + '</span></li>'
    ).join('');
  }
  function ddOpts(){ return [...$('tag-list').querySelectorAll('.dd-opt')]; }
  function ddFocus(i){
    const opts = ddOpts();
    if(!opts.length) return;
    ddIndex = (i + opts.length) % opts.length;
    opts.forEach((o,k) => o.classList.toggle('focus', k === ddIndex));
    $('tag-list').setAttribute('aria-activedescendant', opts[ddIndex].id);
    opts[ddIndex].scrollIntoView({ block:'nearest' });
  }
  function ddOpen(){
    $('tag-list').hidden = false;
    $('tag-btn').setAttribute('aria-expanded','true');
    const sel = ddOpts().findIndex(o => o.dataset.v === state.tag);
    ddFocus(sel < 0 ? 0 : sel);
    $('tag-list').focus();
  }
  function ddClose(focusBtn){
    $('tag-list').hidden = true;
    $('tag-btn').setAttribute('aria-expanded','false');
    if(focusBtn) $('tag-btn').focus();
  }
  function ddPick(v){
    state.tag = v;
    renderTagFilter();
    renderList();
    ddClose(true);
  }

  function renderList(){
    const q = state.q.trim().toLocaleLowerCase('tr');
    const rows = posts.map((p,i) => ({p,i})).filter(({p}) => {
      if(state.sev !== 'all' && p.severity !== state.sev) return false;
      if(state.tag && !(p.tags || []).includes(state.tag)) return false;
      if(!q) return true;
      const hay = (p.title + ' ' + p.excerpt + ' ' + (p.tags || []).join(' ')).toLocaleLowerCase('tr');
      return hay.includes(q);
    });
    $('log-count').textContent = rows.length + ' / ' + posts.length + ' kayıt gösteriliyor';
    $('log-rows').innerHTML = rows.length ? rows.map(({p,i}) =>
      '<a class="log-row" href="#' + encodeURIComponent(p.id) + '">' +
        '<span class="c-case">' + caseId(i) + '</span>' +
        '<span class="c-sev sev-' + esc(p.severity) + '"><span class="sev-dot"></span>' + esc(p.severity) + '</span>' +
        '<span class="c-title"><span class="row-title">' + esc(p.title) + '</span>' +
          '<span class="row-excerpt">' + esc(p.excerpt || '') + '</span>' +
          '<span class="row-tags">' + tagsHtml(p.tags) + '</span></span>' +
        '<span class="c-date">' + esc(shortDate(p.date)) + '</span>' +
      '</a>'
    ).join('') : '<div class="empty">Bu filtreye uyan kayıt yok.</div>';
  }

  function guessLang(text){
    const t = text.trim();
    if(/^(DeviceProcessEvents|DeviceFileEvents|DeviceEvents|DeviceNetworkEvents|DeviceLogonEvents|SecurityEvent|SecurityIncident|SecurityAlert|SigninLogs|IdentityLogonEvents|IdentityDirectoryEvents|AlertInfo|AlertEvidence|EmailEvents|let\s)/.test(t) || /^\|\s*where/m.test(t)) return 'KQL';
    if(/#event_simpleName|event_simpleName=/.test(t)) return 'CrowdStrike FQL';
    if(/^rule\s+\w+/m.test(t)) return 'YARA';
    if(/\b(Get-|Select-String|Select-Object|Set-|New-|Invoke-|Where-Object)\w*/.test(t)) return 'PowerShell';
    if(/^(sudo |apt |nmap |python3? |bash |curl |grep |cat |ls )/m.test(t)) return 'Shell';
    if(/^(index=|sourcetype=)/m.test(t)) return 'SPL';
    if(/^\s*[{\[]/.test(t)) return 'JSON';
    return 'Kod';
  }

  function enhanceBody(root){
    root.querySelectorAll('pre').forEach(pre => {
      const text = pre.textContent;
      const wrap = document.createElement('div');
      wrap.className = 'code';
      const bar = document.createElement('div');
      bar.className = 'code-bar';
      const lang = document.createElement('span');
      lang.className = 'code-lang';
      lang.textContent = guessLang(text);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'code-copy';
      btn.textContent = 'Kopyala';
      btn.setAttribute('aria-label', lang.textContent + ' kodunu kopyala');
      btn.addEventListener('click', () => {
        copyText(text).then(() => {
          btn.textContent = 'Kopyalandı ✓';
          btn.classList.add('done');
          clearTimeout(btn._t);
          btn._t = setTimeout(() => { btn.textContent = 'Kopyala'; btn.classList.remove('done'); }, 1600);
        });
      });
      bar.appendChild(lang);
      bar.appendChild(btn);
      pre.parentNode.insertBefore(wrap, pre);
      wrap.appendChild(bar);
      wrap.appendChild(pre);
    });
    root.querySelectorAll('a[href^="http"]').forEach(a => {
      a.target = '_blank';
      a.rel = 'noopener';
    });
    const used = {};
    const heads = [];
    root.querySelectorAll('h2').forEach(h => {
      let id = slug(h.textContent);
      while(used[id]) id += '-2';
      used[id] = true;
      h.id = id;
      heads.push(h);
    });
    return heads;
  }

  let spy = null;
  function buildToc(heads){
    const toc = $('toc');
    if(spy){ spy.disconnect(); spy = null; }
    if(heads.length < 3){ toc.innerHTML = ''; toc.hidden = true; return; }
    toc.hidden = false;
    toc.innerHTML = '<div class="toc-title">İÇİNDEKİLER</div>' + heads.map(h =>
      '<a href="#' + h.id + '" data-toc="' + h.id + '">' + esc(h.textContent) + '</a>'
    ).join('');
    toc.querySelectorAll('a').forEach(a => {
      a.addEventListener('click', e => {
        e.preventDefault();
        const t = document.getElementById(a.dataset.toc);
        if(t) t.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block:'start' });
      });
    });
    if('IntersectionObserver' in window){
      const links = {};
      toc.querySelectorAll('a').forEach(a => { links[a.dataset.toc] = a; });
      spy = new IntersectionObserver(entries => {
        entries.forEach(en => {
          if(en.isIntersecting){
            Object.values(links).forEach(l => l.classList.remove('active'));
            if(links[en.target.id]) links[en.target.id].classList.add('active');
          }
        });
      }, { rootMargin:'-90px 0px -70% 0px' });
      heads.forEach(h => spy.observe(h));
    }
  }

  function loadBody(id){
    if(bodies[id]) return Promise.resolve(bodies[id]);
    return fetch('posts/' + encodeURIComponent(id) + '.html', { cache:'no-cache' }).then(r => {
      if(!r.ok) throw new Error(r.status);
      return r.text();
    }).then(t => (bodies[id] = t));
  }

  function renderPost(i){
    const p = posts[i];
    const token = ++renderToken;
    $('post-dossier').innerHTML =
      '<div class="dossier-top"><span class="dossier-case">' + caseId(i) + '</span>' +
      '<span class="badge sev-' + esc(p.severity) + '"><span class="sev-dot"></span>' + esc(p.severity) + '</span></div>' +
      '<h1>' + esc(p.title) + '</h1>' +
      '<div class="dossier-grid">' +
        '<div class="dossier-cell"><div class="cell-label">TARİH</div><div class="cell-value">' + esc(shortDate(p.date)) + '</div></div>' +
        '<div class="dossier-cell"><div class="cell-label">OKUMA</div><div class="cell-value" id="read-time">…</div></div>' +
        '<div class="dossier-cell" style="grid-column:span 2"><div class="cell-label">ETİKETLER</div><div class="cell-value"><div class="row-tags">' + tagsHtml(p.tags) + '</div></div></div>' +
      '</div>';
    const body = $('post-body');
    body.innerHTML = '<p class="loading">Kayıt yükleniyor…</p>';
    buildToc([]);
    loadBody(p.id).then(html => {
      if(token !== renderToken) return;
      body.innerHTML = html;
      $('read-time').textContent = '~' + readMinutes(html) + ' dk';
      buildToc(enhanceBody(body));
    }).catch(() => {
      if(token !== renderToken) return;
      body.innerHTML = '<p class="loading">Kayıt yüklenemedi. Sayfayı yenileyip tekrar dene.</p>';
      $('read-time').textContent = '-';
    });
    const prev = posts[i + 1];
    const next = posts[i - 1];
    $('pager').innerHTML =
      (prev ? '<a class="prev" href="#' + encodeURIComponent(prev.id) + '"><div class="pager-label">← ' + caseId(i + 1) + '</div><div class="pager-title">' + esc(prev.title) + '</div></a>' : '') +
      (next ? '<a class="next" href="#' + encodeURIComponent(next.id) + '"><div class="pager-label">' + caseId(i - 1) + ' →</div><div class="pager-title">' + esc(next.title) + '</div></a>'
            : '<a class="next" href="#"><div class="pager-label">CASE LOG →</div><div class="pager-title">Tüm kayıtlara dön</div></a>');
    document.title = p.title + ' · 0x52';
  }

  function show(name){
    if(current === 'list' && name !== 'list') listScroll = window.scrollY;
    current = name;
    $('top-back').hidden = name !== 'post';
    Object.entries(views).forEach(([k,v]) => { v.hidden = k !== name; });
    navList.classList.toggle('active', name === 'list' || name === 'post');
    navAbout.classList.toggle('active', name === 'about');
    if(name !== 'post'){ document.title = name === 'about' ? 'Hakkımda · 0x52' : '0x52 · Roman Zeb — SOC ve Incident Response notları'; if(spy){ spy.disconnect(); spy = null; } }
    if(typeof netStart === 'function') setTimeout(netStart, 0);
  }

  function route(){
    const h = decodeURIComponent(location.hash.replace(/^#/,''));
    if(h === 'iletisim'){
      $('iletisim').scrollIntoView({ block:'start' });
      return;
    }
    if(h === 'hakkimda'){ show('about'); window.scrollTo(0,0); return; }
    if(h === 'projeler'){
      show('about');
      requestAnimationFrame(() => $('projeler').scrollIntoView({ block:'start' }));
      return;
    }
    const i = posts.findIndex(p => p.id === h);
    if(i >= 0){ renderPost(i); show('post'); window.scrollTo(0,0); return; }
    const restore = current !== 'list' && listScroll !== null && !h;
    show('list');
    if(h === 'kayitlar'){ $('kayitlar').scrollIntoView({ block:'start' }); }
    else if(restore){ const y = listScroll; requestAnimationFrame(() => window.scrollTo(0, y)); }
    else window.scrollTo(0,0);
  }

  $('filters').addEventListener('click', e => {
    const b = e.target.closest('[data-sev]');
    if(!b) return;
    state.sev = b.dataset.sev;
    renderFilters();
    renderList();
  });
  $('tag-btn').addEventListener('click', () => { $('tag-list').hidden ? ddOpen() : ddClose(true); });
  $('tag-btn').addEventListener('keydown', e => {
    if(e.key === 'ArrowDown' || e.key === 'ArrowUp'){ e.preventDefault(); ddOpen(); }
  });
  $('tag-list').addEventListener('click', e => {
    const o = e.target.closest('.dd-opt');
    if(o) ddPick(o.dataset.v);
  });
  $('tag-list').addEventListener('mousemove', e => {
    const o = e.target.closest('.dd-opt');
    if(o && +o.dataset.i !== ddIndex) ddFocus(ddOpts().indexOf(o));
  });
  $('tag-list').addEventListener('keydown', e => {
    if(e.key === 'ArrowDown'){ e.preventDefault(); ddFocus(ddIndex + 1); }
    else if(e.key === 'ArrowUp'){ e.preventDefault(); ddFocus(ddIndex - 1); }
    else if(e.key === 'Home'){ e.preventDefault(); ddFocus(0); }
    else if(e.key === 'End'){ e.preventDefault(); ddFocus(-1); }
    else if(e.key === 'Enter' || e.key === ' '){ e.preventDefault(); const o = ddOpts()[ddIndex]; if(o) ddPick(o.dataset.v); }
    else if(e.key === 'Escape'){ e.preventDefault(); ddClose(true); }
    else if(e.key === 'Tab'){ ddClose(false); }
  });
  document.addEventListener('pointerdown', e => {
    if(!$('tag-list').hidden && !$('tag-dd').contains(e.target)) ddClose(false);
  });
  $('search').addEventListener('input', e => {
    state.q = e.target.value;
    renderList();
  });
  $('jump-log').addEventListener('click', e => {
    e.preventDefault();
    if(location.hash === '#kayitlar') $('kayitlar').scrollIntoView({ block:'start' });
    else location.hash = 'kayitlar';
  });
  document.querySelectorAll('[data-nav="contact"]').forEach(a => a.addEventListener('click', e => {
    e.preventDefault();
    $('iletisim').scrollIntoView({ block:'start' });
  }));
  document.querySelectorAll('[data-nav="list"]').forEach(a => a.addEventListener('click', e => {
    e.preventDefault();
    if(location.hash && location.hash !== '#') history.pushState(null, '', location.pathname + location.search);
    route();
  }));

  const mail = $('copy-mail');
  mail.addEventListener('click', () => {
    copyText(mail.dataset.mail).then(() => {
      const hint = mail.querySelector('.chip-hint');
      hint.textContent = 'kopyalandı ✓';
      mail.classList.add('done');
      clearTimeout(mail._t);
      mail._t = setTimeout(() => { hint.textContent = 'kopyala'; mail.classList.remove('done'); }, 1600);
    });
  });

  const top = $('to-top');
  window.addEventListener('scroll', () => { top.classList.toggle('show', window.scrollY > 500); }, { passive:true });
  top.addEventListener('click', () => window.scrollTo({ top:0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }));

  const intro = $('intro');
  let seen = true;
  try{ seen = !!sessionStorage.getItem('seen'); sessionStorage.setItem('seen','1'); }catch(e){}
  if(!location.hash && !seen && !matchMedia('(prefers-reduced-motion: reduce)').matches){
    intro.hidden = false;
    const close = () => { intro.hidden = true; };
    intro.addEventListener('click', close);
    setTimeout(close, 2000);
  }

  const net = $('net');
  const nctx = net.getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let nodes = [], nw = 0, nh = 0, nraf = null, mouse = null, netVisible = true;
  function netSize(){
    const r = net.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    nw = r.width; nh = r.height;
    net.width = nw * dpr; net.height = nh * dpr;
    nctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.max(18, Math.min(56, Math.floor(nw * nh / 22000)));
    nodes = Array.from({ length:count }, () => ({
      x: Math.random() * nw, y: Math.random() * nh,
      vx: (Math.random() - .5) * .22, vy: (Math.random() - .5) * .22,
      hot: Math.random() < .08
    }));
  }
  function netDraw(move){
    nctx.clearRect(0, 0, nw, nh);
    for(const n of nodes){
      if(move){
        n.x += n.vx; n.y += n.vy;
        if(n.x < 0 || n.x > nw) n.vx *= -1;
        if(n.y < 0 || n.y > nh) n.vy *= -1;
      }
    }
    for(let i = 0; i < nodes.length; i++){
      const a = nodes[i];
      for(let j = i + 1; j < nodes.length; j++){
        const b = nodes[j];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if(d < 140){
          nctx.strokeStyle = 'rgba(76,154,255,' + (0.16 * (1 - d / 140)) + ')';
          nctx.lineWidth = 1;
          nctx.beginPath(); nctx.moveTo(a.x, a.y); nctx.lineTo(b.x, b.y); nctx.stroke();
        }
      }
      if(mouse){
        const d = Math.hypot(a.x - mouse.x, a.y - mouse.y);
        if(d < 170){
          nctx.strokeStyle = 'rgba(108,182,255,' + (0.35 * (1 - d / 170)) + ')';
          nctx.beginPath(); nctx.moveTo(a.x, a.y); nctx.lineTo(mouse.x, mouse.y); nctx.stroke();
        }
      }
    }
    for(const n of nodes){
      nctx.fillStyle = n.hot ? 'rgba(255,107,107,.75)' : 'rgba(108,182,255,.55)';
      nctx.beginPath(); nctx.arc(n.x, n.y, n.hot ? 2.2 : 1.6, 0, Math.PI * 2); nctx.fill();
    }
  }
  function netLoop(){
    netDraw(true);
    nraf = requestAnimationFrame(netLoop);
  }
  function netStart(){
    if(nraf) cancelAnimationFrame(nraf);
    nraf = null;
    if(views.list.hidden || !netVisible || document.hidden) return;
    if(!nw || Math.abs(net.getBoundingClientRect().width - nw) > 1) netSize();
    if(reduce.matches) netDraw(false);
    else netLoop();
  }
  const heroWrap = net.parentElement;
  heroWrap.addEventListener('pointermove', e => {
    const r = net.getBoundingClientRect();
    mouse = { x:e.clientX - r.left, y:e.clientY - r.top };
    if(reduce.matches) netDraw(false);
  });
  heroWrap.addEventListener('pointerleave', () => { mouse = null; if(reduce.matches) netDraw(false); });
  if('IntersectionObserver' in window){
    const netObs = new IntersectionObserver(en => { netVisible = en[0].isIntersecting; netStart(); });
    netObs.observe(heroWrap);
  }
  document.addEventListener('visibilitychange', netStart);
  if(reduce.addEventListener) reduce.addEventListener('change', netStart);
  let rt = null;
  window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { netSize(); netStart(); }, 150); });
  netSize();

  window.addEventListener('hashchange', route);
  window.addEventListener('popstate', route);

  fetch('posts/index.json', { cache:'no-cache' }).then(r => {
    if(!r.ok) throw new Error(r.status);
    return r.json();
  }).then(list => {
    posts = list.slice().sort((a,b) => String(b.date).localeCompare(String(a.date)));
    renderFilters();
    renderTagFilter();
    renderList();
    route();
  }).catch(() => {
    $('log-count').textContent = 'Kayıtlar yüklenemedi';
    $('log-rows').innerHTML = '<div class="empty">Kayıt listesi yüklenemedi. Sayfayı yenileyip tekrar dene.</div>';
    route();
  });
})();
