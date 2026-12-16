  const canvas = document.getElementById('bg-canvas');
  const ctx = canvas.getContext('2d');
  let particles = [];
  let animId = null;

  function resizeCanvas(){
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  window.addEventListener('resize', resizeCanvas);
  resizeCanvas();

  function initParticles(){
    particles = [];
    const count = Math.min(70, Math.floor((canvas.width * canvas.height) / 18000));
    for(let i = 0; i < count; i++){
      particles.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        vx: (Math.random() - 0.5) * 0.4,
        vy: (Math.random() - 0.5) * 0.4
      });
    }
  }
  initParticles();

  function drawParticles(){
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for(const p of particles){
      p.x += p.vx;
      p.y += p.vy;
      if(p.x < 0 || p.x > canvas.width) p.vx *= -1;
      if(p.y < 0 || p.y > canvas.height) p.vy *= -1;
    }
    for(let i = 0; i < particles.length; i++){
      for(let j = i + 1; j < particles.length; j++){
        const dx = particles[i].x - particles[j].x;
        const dy = particles[i].y - particles[j].y;
        const dist = Math.sqrt(dx*dx + dy*dy);
        if(dist < 130){
          ctx.strokeStyle = `rgba(61, 139, 212, ${1 - dist/130})`;
          ctx.lineWidth = 0.6;
          ctx.beginPath();
          ctx.moveTo(particles[i].x, particles[i].y);
          ctx.lineTo(particles[j].x, particles[j].y);
          ctx.stroke();
        }
      }
      ctx.fillStyle = 'rgba(61, 139, 212, 0.8)';
      ctx.beginPath();
      ctx.arc(particles[i].x, particles[i].y, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
    animId = requestAnimationFrame(drawParticles);
  }

  const tagPalette = ['#3d8bd4', '#e2483c', '#2dd4bf', '#f0a020', '#a78bfa', '#4ade80', '#e05a9c', '#eab308'];
  const tagColorOverrides = {
    'crowdstrike': '#e2483c',
    'mitre att&ck': '#a78bfa',
    'siem': '#2dd4bf',
    'yara': '#f0a020',
    'kerberos': '#eab308',
    'active directory': '#e05a9c',
    'red team': '#e2483c',
    'red team operations': '#e2483c',
    'adversary simulation': '#e2483c',
    'penetration testing': '#e2483c',
    'blue team': '#3d8bd4',
    'detection engineering': '#4ade80',
    'network security': '#3d8bd4',
    'threat detection': '#4ade80',
    'incident response': '#f0a020',
    'soc operations': '#3d8bd4',
    'network forensics': '#2dd4bf'
  };
  function tagColor(tag){
    const key = tag.toLowerCase();
    if(tagColorOverrides[key]) return tagColorOverrides[key];
    let hash = 0;
    for(let i = 0; i < key.length; i++) hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
    return tagPalette[hash % tagPalette.length];
  }

  function tagsHtml(tags){
    if(!tags || !tags.length) return '';
    return `<div class="tags">${tags.map(t => `<span class="tag-badge" style="color:${tagColor(t)}; border-color:${tagColor(t)};">${t}</span>`).join('')}</div>`;
  }

  const $ = s => document.querySelector(s);
  const views = ['list', 'detail', 'about', 'contact'];
  const caseNo = p => `<div class="case-no">CASE-${String(posts.length - posts.indexOf(p)).padStart(3,'0')}<span class="sev sev-${p.severity}">${p.severity}</span></div>`;
  let activeTag = '';

  function renderPosts(){
    const q = $('#search').value.toLocaleLowerCase('tr');
    const found = posts.filter(p => (!activeTag || p.tags.includes(activeTag)) && `${p.title} ${p.excerpt} ${p.tags.join(' ')}`.toLocaleLowerCase('tr').includes(q));
    $('#posts').innerHTML = found.map(p => `<article class="post">${caseNo(p)}<div class="post-meta">${p.date}</div><h2><a href="#${p.id}">${p.title}</a></h2><p class="excerpt">${p.excerpt}</p>${tagsHtml(p.tags)}</article>`).join('') || '<p>Eşleşen yazı yok. Aramayı veya etiketi değiştir.</p>';
  }

  function renderFilters(){
    const all = ['', ...new Set(posts.flatMap(p => p.tags))];
    $('#filters').innerHTML = all.map(t => `<button data-tag="${t}" class="${t === activeTag ? 'on' : ''}">${t || 'Tümü'}</button>`).join('');
  }

  function copy(text, button){
    navigator.clipboard.writeText(text).then(() => {
      button.textContent = 'Kopyalandı';
      setTimeout(() => button.textContent = 'Kopyala', 1500);
    });
  }

  function route(){
    const hash = decodeURIComponent(location.hash.slice(1));
    const post = posts.find(p => p.id === hash);
    const view = post ? 'detail' : hash === 'hakkimda' ? 'about' : hash === 'iletisim' ? 'contact' : 'list';
    views.forEach(v => $('#' + v).style.display = v === view ? 'block' : 'none');
    $('#detail').classList.toggle('open', !!post);
    document.querySelectorAll('nav a').forEach(a => a.classList.toggle('active', a.dataset.v === (post ? 'list' : view)));
    if(post){
      $('#detail').innerHTML = `<a class="back-link" href="#">← Tüm yazılar</a>${caseNo(post)}<h1>${post.title}</h1><div class="post-meta">${post.date}</div>${tagsHtml(post.tags)}${post.body}`;
      document.querySelectorAll('#detail pre').forEach(pre => {
        const code = pre.innerText;
        const b = document.createElement('button');
        b.className = 'copy';
        b.textContent = 'Kopyala';
        b.onclick = () => copy(code, b);
        pre.appendChild(b);
      });
    }
    canvas.style.opacity = post ? '0.12' : '0.3';
    window.scrollTo(0, 0);
  }

  $('#search').oninput = renderPosts;
  $('#filters').onclick = e => {
    if(e.target.dataset.tag === undefined) return;
    activeTag = e.target.dataset.tag;
    renderFilters();
    renderPosts();
  };
  $('#copy-mail').onclick = e => copy('romanzeb113@gmail.com', e.target);
  $('#back-to-top').onclick = () => window.scrollTo({top:0, behavior:'smooth'});
  window.addEventListener('scroll', () => $('#back-to-top').style.display = window.scrollY > 400 ? 'flex' : 'none');
  window.addEventListener('hashchange', route);

  const intro = $('#intro');
  if(!location.hash && !sessionStorage.getItem('seen') && !matchMedia('(prefers-reduced-motion: reduce)').matches){
    sessionStorage.setItem('seen', '1');
    intro.hidden = false;
    intro.onclick = () => intro.hidden = true;
    setTimeout(intro.onclick, 2000);
  }

  renderFilters();
  renderPosts();
  route();
  drawParticles();
