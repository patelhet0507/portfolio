/* ==========================================================================
   HET PATEL — INTERACTION ENGINE (vanilla JS, zero runtime dependencies)
   ========================================================================== */
(function () {
  'use strict';

  // Custom cursor (desktop only)
  const fine = window.matchMedia('(pointer: fine)').matches;
  const reduceMotionCursor = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (fine && !reduceMotionCursor) {
    const dot = document.createElement('div');
    const ring = document.createElement('div');
    dot.className = 'cursor-dot';
    ring.className = 'cursor-ring';
    document.body.append(dot, ring);
    let mx = 0, my = 0, rx = 0, ry = 0, raf = null;
    const render = () => {
      rx += (mx - rx) * 0.18;
      ry += (my - ry) * 0.18;
      ring.style.transform = `translate(${rx}px, ${ry}px)`;
      dot.style.transform = `translate(${mx}px, ${my}px)`;
      raf = requestAnimationFrame(render);
    };
    const stop = () => { if (raf) { cancelAnimationFrame(raf); raf = null; } document.body.classList.remove('cursor-active'); };
    window.addEventListener('mousemove', (e) => {
      mx = e.clientX; my = e.clientY;
      document.body.classList.add('cursor-active');
      if (!raf) raf = requestAnimationFrame(render);
    }, { passive: true });
    document.addEventListener('mouseleave', stop);
    document.addEventListener('mouseenter', () => { document.body.classList.add('cursor-active'); });
    window.addEventListener('blur', stop);
    const hoverSel = 'a, button, .btn, .preview-tab, .tech-group, .identity-node, input, textarea, .showcase, .archive-row, .next-project-link';
    document.querySelectorAll(hoverSel).forEach(el => {
      el.addEventListener('mouseenter', () => document.body.classList.add('cursor-hover'));
      el.addEventListener('mouseleave', () => document.body.classList.remove('cursor-hover'));
    });
  }

  // Preloader
  const preloader = document.getElementById('preloader');
  if (preloader) {
    const hide = () => preloader.classList.add('done');
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion) { hide(); }
    else if (document.readyState === 'complete') { setTimeout(hide, 450); }
    else { window.addEventListener('load', () => setTimeout(hide, 450), { once: true }); }
    setTimeout(hide, 1800);
  }


  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(pointer: fine)').matches;

  /* ---------- Scroll progress + header state ---------- */
  const bar = document.getElementById('scroll-bar');
  const header = document.querySelector('.site-header');
  let ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      const y = window.scrollY;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (bar) bar.style.transform = 'scaleX(' + (max > 0 ? (y / max) : 0) + ')';
      if (header) header.classList.toggle('scrolled', y > 24);
      ticking = false;
    });
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------- Active nav detection ---------- */
  const navLinks = Array.from(document.querySelectorAll('.nav-link[href^="#"]'));
  const sections = navLinks
    .map(l => document.querySelector(l.getAttribute('href')))
    .filter(Boolean);
  if ('IntersectionObserver' in window && sections.length) {
    const navObserver = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        const id = '#' + entry.target.id;
        navLinks.forEach(l => l.classList.toggle('active', l.getAttribute('href') === id));
      });
    }, { rootMargin: '-30% 0px -55% 0px' });
    sections.forEach(s => navObserver.observe(s));
  }

  /* ---------- Mobile menu ---------- */
  const toggle = document.getElementById('mobile-toggle');
  const menu = document.getElementById('nav-links');
  if (toggle && menu) {
    toggle.addEventListener('click', () => {
      const open = menu.classList.toggle('open');
      toggle.setAttribute('aria-expanded', String(open));
      toggle.textContent = open ? '×' : '☰';
    });
    menu.querySelectorAll('a').forEach(a => a.addEventListener('click', () => {
      menu.classList.remove('open');
      toggle.setAttribute('aria-expanded', 'false');
      toggle.textContent = '☰';
    }));
  }

  /* ---------- Reveal on scroll ---------- */
  const reveals = document.querySelectorAll('.reveal');
  if (reduceMotion || !('IntersectionObserver' in window)) {
    reveals.forEach(el => el.classList.add('visible'));
  } else {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(e => {
        if (e.isIntersecting) {
          e.target.classList.add('visible');
          observer.unobserve(e.target);
        }
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -40px 0px' });
    reveals.forEach(el => observer.observe(el));
  }

  /* ---------- Magnetic buttons ---------- */
  if (finePointer && !reduceMotion) {
    document.querySelectorAll('.btn').forEach(btn => {
      btn.addEventListener('mousemove', e => {
        const r = btn.getBoundingClientRect();
        const dx = (e.clientX - (r.left + r.width / 2)) * 0.16;
        const dy = (e.clientY - (r.top + r.height / 2)) * 0.22;
        btn.style.transform = `translate(${dx}px, ${dy}px)`;
      });
      btn.addEventListener('mouseleave', () => { btn.style.transform = ''; });
    });
  }

  /* ---------- Flagship dashboard preview tabs ---------- */
  const pTabs = document.querySelectorAll('.preview-tab');
  const pPanes = document.querySelectorAll('.preview-pane');
  pTabs.forEach(tab => tab.addEventListener('click', () => {
    const target = tab.dataset.pane;
    pTabs.forEach(t => {
      const on = t === tab;
      t.classList.toggle('active', on);
      t.setAttribute('aria-selected', String(on));
    });
    pPanes.forEach(p => p.classList.toggle('active', p.id === target));
  }));

  /* ---------- Identity orbit node highlight ---------- */
  document.querySelectorAll('.identity-node').forEach(node => {
    node.addEventListener('mouseenter', () => {
      document.querySelectorAll('.identity-node').forEach(n => n.classList.remove('active'));
      node.classList.add('active');
    });
  });

  /* ---------- Interactive Technical Universe (Canvas 2D) ---------- */
  const techCanvas = document.getElementById('tech-canvas');
  if (techCanvas && techCanvas.getContext) {
    const ctx = techCanvas.getContext('2d');
    const groups = [
      { id: 'languages', label: 'Languages', color: '#34d399', desc: 'Core programming languages used for systems, scripting, web and mobile engineering.',
        items: ['Python', 'C++', 'C', 'JavaScript', 'TypeScript', 'SQL'] },
      { id: 'frontend', label: 'Frontend', color: '#22d3ee', desc: 'Interface engineering across web and native Android.',
        items: ['React', 'Next.js', 'Jetpack Compose', 'Tailwind CSS'] },
      { id: 'backend', label: 'Backend & APIs', color: '#38bdf8', desc: 'Service architecture, REST contracts and authentication.',
        items: ['FastAPI', 'Django', 'REST APIs', 'JWT'] },
      { id: 'data', label: 'Data & Storage', color: '#f5b642', desc: 'Relational and document persistence for production workloads.',
        items: ['PostgreSQL', 'Firestore', 'Firebase RTDB', 'SQLite'] },
      { id: 'ai', label: 'AI / ML / RAG', color: '#a78bfa', desc: 'Machine learning experimentation, LLM inference and retrieval-oriented tooling.',
        items: ['Machine Learning', 'LLMs', 'RAG', 'llama.cpp'] },
      { id: 'cloud', label: 'Cloud & Tooling', color: '#fb923c', desc: 'Deployment, containers and collaborative version control.',
        items: ['Firebase', 'Cloud Computing', 'Docker', 'Git / GitHub'] },
    ];
    const readout = document.getElementById('tech-readout');
    const groupEls = document.querySelectorAll('.tech-group');
    let activeGroup = 'languages';
    let nodes = [], hovered = null, mouse = { x: -999, y: -999 };
    let w = 0, h = 0, dpr = Math.min(window.devicePixelRatio || 1, 2);
    let raf = null, visible = true;

    function renderReadout(id) {
      const g = groups.find(x => x.id === id) || groups[0];
      if (readout) {
        readout.innerHTML = `<span class="tag" style="color:${g.color}">${g.label}</span>
          <h4>${g.items.length} technologies</h4><p>${g.desc}</p>
          <div class="stack-row" style="margin-top:14px">${g.items.map(i => `<span class="stack-chip">${i}</span>`).join('')}</div>`;
      }
      groupEls.forEach(el => el.classList.toggle('active', el.dataset.group === id));
    }

    function layout() {
      const rect = techCanvas.parentElement.getBoundingClientRect();
      w = rect.width; h = rect.height;
      techCanvas.width = Math.round(w * dpr);
      techCanvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const cx = w / 2, cy = h / 2;
      const r1 = Math.min(w, h) * 0.20, r2 = Math.min(w, h) * 0.36;
      nodes = [];
      groups.forEach((g, gi) => {
        const a = (gi / groups.length) * Math.PI * 2 - Math.PI / 2;
        const gx = cx + Math.cos(a) * r1, gy = cy + Math.sin(a) * r1;
        nodes.push({ x: gx, y: gy, r: 9, label: g.label, color: g.color, group: g.id, kind: 'group' });
        g.items.forEach((item, ii) => {
          const spread = (ii - (g.items.length - 1) / 2) * 0.165;
          const ang = a + spread;
          const rad = r2 + (ii % 2 ? 18 : -6);
          nodes.push({ x: cx + Math.cos(ang) * rad, y: cy + Math.sin(ang) * rad,
            r: 3.8, label: item, color: g.color, group: g.id, kind: 'item',
            phase: gi * 1.3 + ii * 0.7 });
        });
      });
    }

    function draw(t) {
      ctx.clearRect(0, 0, w, h);
      const cx = w / 2, cy = h / 2;
      // Connecting edges between group hubs and their technologies
      nodes.forEach(n => {
        if (n.kind !== 'item') return;
        const hub = nodes.find(m => m.kind === 'group' && m.group === n.group);
        const fade = activeGroup === n.group ? 0.42 : 0.10;
        ctx.strokeStyle = n.color; ctx.globalAlpha = fade; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(hub.x, hub.y); ctx.lineTo(n.x, n.y); ctx.stroke();
      });
      // Cross-group web links
      const hubs = nodes.filter(n => n.kind === 'group');
      hubs.forEach((a, i) => hubs.slice(i + 1).forEach(b => {
        const emphasized = activeGroup === a.group || activeGroup === b.group;
        ctx.strokeStyle = '#34d399';
        ctx.globalAlpha = emphasized ? 0.22 : 0.07;
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }));
      // Inner orbital ring
      ctx.globalAlpha = 0.12; ctx.strokeStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(cx, cy, Math.min(w, h) * 0.115, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.font = '600 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(244,245,247,0.75)';
      ctx.fillText('HET PATEL', cx, cy - 7);
      ctx.font = '10px "JetBrains Mono", monospace';
      ctx.fillStyle = 'rgba(161,167,179,0.65)';
      ctx.fillText('TECH UNIVERSE', cx, cy + 9);

      // Nodes
      let found = null;
      nodes.forEach(n => {
        const drift = n.kind === 'item' ? Math.sin(t * 0.00055 + n.phase) * 2.4 : 0;
        const x = n.x, y = n.y + drift;
        const dist = Math.hypot(mouse.x - x, mouse.y - y);
        const near = dist < (n.kind === 'group' ? 34 : 20);
        if (near && !found) found = n;
        const active = activeGroup === n.group;
        ctx.globalAlpha = active || near ? 1 : 0.45;
        if (n.kind === 'group' || near) {
          ctx.fillStyle = n.color;
          ctx.globalAlpha = active || near ? 0.16 : 0.07;
          ctx.beginPath(); ctx.arc(x, y, n.r + 10, 0, Math.PI * 2); ctx.fill();
          ctx.globalAlpha = 1;
        }
        ctx.fillStyle = n.color;
        ctx.beginPath(); ctx.arc(x, y, near ? n.r + 2 : n.r, 0, Math.PI * 2); ctx.fill();
        if (n.kind === 'group' || near) {
          ctx.font = '500 10px "JetBrains Mono", monospace';
          ctx.fillStyle = near ? '#f4f5f7' : 'rgba(244,245,247,0.85)';
          ctx.fillText(n.label, x, y - (n.kind === 'group' ? 22 : 18));
        }
      });
      ctx.globalAlpha = 1;
      hovered = found;
      techCanvas.style.cursor = found ? 'pointer' : 'default';
      if (visible && !reduceMotion) raf = requestAnimationFrame(draw);
    }

    techCanvas.addEventListener('mousemove', e => {
      const r = techCanvas.getBoundingClientRect();
      mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top;
    });
    techCanvas.addEventListener('mouseleave', () => { mouse.x = -999; mouse.y = -999; });
    techCanvas.addEventListener('click', () => { if (hovered) { activeGroup = hovered.group; renderReadout(activeGroup); } });
    groupEls.forEach(el => el.addEventListener('click', () => {
      activeGroup = el.dataset.group; renderReadout(activeGroup);
    }));
    groupEls.forEach(el => el.addEventListener('mouseenter', () => {
      activeGroup = el.dataset.group; renderReadout(activeGroup);
    }));
    window.addEventListener('resize', layout);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(es => {
        visible = es[0].isIntersecting;
        if (visible && !raf && !reduceMotion) raf = requestAnimationFrame(draw);
        if (!visible && raf) { cancelAnimationFrame(raf); raf = null; }
      }).observe(techCanvas);
    }
    layout(); renderReadout(activeGroup); draw(0);
  }

  /* ---------- Terminal Emulator ---------- */
  const termInput = document.getElementById('term-input');
  const termOutput = document.getElementById('term-output');
  if (termInput && termOutput) {
    const cmdMap = {
      help: `Available commands:
  help       - List options
  about      - Profile background
  skills     - Technical stack
  projects   - Software builds
  experience - Career timeline
  education  - Degree & university
  github     - GitHub profile link
  linkedin   - LinkedIn profile link
  leetcode   - LeetCode profile link
  contact    - Email & messaging
  clear      - Clear terminal window`,
      about: 'Het Patel — Integrated B.Tech (CS & Applied Math) + M.Tech (Cloud Computing) student at Adani University. Full-stack, AI/ML and cloud systems builder.',
      skills: 'Languages: Python, C++, C, JS, TS, SQL\nFrontend: React, Next.js, Jetpack Compose, Tailwind\nBackend: FastAPI, Django, REST, JWT\nData: PostgreSQL, Firestore, Firebase RTDB, SQLite\nAI/Cloud: ML, LLMs, RAG, llama.cpp, Firebase AI Logic, Docker',
      projects: `1. MarketPulseAI    — AI financial market intelligence (FastAPI / PostgreSQL / React)
2. English Yatra    — Gamified Gujarati→English Android app (Kotlin / Compose / Firebase)
3. TRACE            — DOM-level browser workflow automation (Chrome MV3 / FastAPI)
4. DeedFlow         — Real estate document workflow (React / Express / PostgreSQL)
5. Rentalease       — Rental & property management SaaS (React / Firebase)
6. Kaccho Phool · TransitOps · ShopEase · Local AI Chatbot — prior builds`,
      experience: 'Full Stack Developer Intern @ RatnaBhumi / Ratna Group (Remote)\nBackend Developer Intern @ Technoville / Flamingo Group (Remote)',
      education: 'Integrated B.Tech CS & Applied Mathematics + M.Tech Cloud Computing @ Adani University',
      github: 'https://github.com/patelhet0507',
      linkedin: 'https://www.linkedin.com/in/het-patel-6b2514376',
      leetcode: 'https://leetcode.com/u/patelhet0507',
      contact: 'Email: patelhet.0507@gmail.com'
    };
    termInput.addEventListener('keydown', e => {
      if (e.key !== 'Enter') return;
      const raw = termInput.value.trim();
      const cmd = raw.toLowerCase();
      termInput.value = '';
      termOutput.textContent += `\n\nhetpatel:~$ ${raw}`;
      if (cmd === 'clear') {
        termOutput.textContent = 'Terminal cleared. Type "help" for commands.';
        return;
      }
      if (cmdMap[cmd]) termOutput.textContent += `\n${cmdMap[cmd]}`;
      else if (cmd !== '') termOutput.textContent += `\nCommand not found: ${raw}. Type "help" to see options.`;
      termOutput.parentElement.scrollTop = termOutput.parentElement.scrollHeight;
    });
  }

  /* ---------- Contact Form ---------- */
  const form = document.getElementById('contact-form');
  const formMsg = document.getElementById('form-msg');
  const submitBtn = document.getElementById('submit-btn');
  if (form) {
    form.addEventListener('submit', e => {
      e.preventDefault();
      submitBtn.disabled = true;
      submitBtn.textContent = 'Sending...';
      formMsg.style.display = 'block';
      formMsg.style.color = 'var(--text-dim)';
      formMsg.textContent = 'Transmitting message...';
      fetch('https://formspree.io/f/xeeyevyb', {
        method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' }
      }).then(res => {
        if (res.ok) {
          form.reset();
          formMsg.style.color = 'var(--accent)';
          formMsg.textContent = '✓ Message sent successfully.';
        } else {
          formMsg.style.color = '#ef4444';
          formMsg.textContent = '✕ Error sending message. Please email patelhet.0507@gmail.com directly.';
        }
      }).catch(() => {
        formMsg.style.color = '#ef4444';
        formMsg.textContent = '✕ Network issue. Please email patelhet.0507@gmail.com directly.';
      }).finally(() => {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Send Message →';
      });
    });
  }
})();
