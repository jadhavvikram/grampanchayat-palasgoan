/* ग्रामपंचायत पळसगांव — संकेतस्थळ स्क्रिप्ट */
(() => {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const DEV_DIGITS = '०१२३४५६७८९';
  const toDev = value => String(value).replace(/\d/g, d => DEV_DIGITS[d]);
  const fmtInt = n => toDev(Math.round(n).toLocaleString('en-IN'));
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const storage = {
    get(key) { try { return localStorage.getItem(key); } catch { return null; } },
    set(key, value) { try { localStorage.setItem(key, value); } catch { /* ignore */ } }
  };

  /* ---------- आजची तारीख व वर्ष ---------- */
  const now = new Date();
  const marathiDate = (date, withWeekday = true) => toDev(date.toLocaleDateString('mr-IN', {
    ...(withWeekday ? { weekday: 'long' } : {}), day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata'
  }));
  const dateEl = $('#liveDate');
  if (dateEl) {
    dateEl.textContent = marathiDate(now);
    dateEl.setAttribute('datetime', now.toISOString().slice(0, 10));
  }
  const yearEl = $('#year');
  if (yearEl) yearEl.textContent = toDev(now.getFullYear());

  /* ---------- अक्षरांचा आकार ---------- */
  const root = document.documentElement;
  const FONT_KEY = 'palasgaon-font-scale';
  let fontScale = parseFloat(storage.get(FONT_KEY)) || 1;
  const applyScale = value => {
    fontScale = Math.min(1.2, Math.max(0.9, Math.round(value * 100) / 100));
    root.style.setProperty('--font-scale', fontScale);
    storage.set(FONT_KEY, String(fontScale));
  };
  applyScale(fontScale);
  $$('[data-font]').forEach(button => button.addEventListener('click', () => {
    const step = Number(button.dataset.font);
    applyScale(step === 0 ? 1 : fontScale + step * 0.1);
  }));

  /* ---------- sticky मेनू ---------- */
  const mainnav = $('#mainnav');
  if (mainnav && 'IntersectionObserver' in window) {
    const sentinel = document.createElement('div');
    sentinel.setAttribute('aria-hidden', 'true');
    mainnav.before(sentinel);
    new IntersectionObserver(([entry]) => {
      mainnav.classList.toggle('is-stuck', !entry.isIntersecting);
    }).observe(sentinel);
  }

  /* ---------- मोबाइल ड्रॉवर ---------- */
  const drawer = $('#drawer');
  const navToggle = $('#navToggle');
  if (drawer && navToggle && typeof drawer.showModal === 'function') {
    navToggle.addEventListener('click', () => {
      drawer.showModal();
      navToggle.setAttribute('aria-expanded', 'true');
    });
    drawer.addEventListener('close', () => navToggle.setAttribute('aria-expanded', 'false'));
    drawer.addEventListener('click', event => { if (event.target === drawer) drawer.close(); });
    $$('[data-drawer-close], .drawer__nav a', drawer).forEach(el => el.addEventListener('click', () => drawer.close()));
  } else if (drawer && navToggle) {
    // जुन्या ब्राउझरसाठी: <dialog> नसल्यास साधे उघड/बंद
    navToggle.addEventListener('click', () => {
      const open = !drawer.hasAttribute('open');
      drawer.toggleAttribute('open', open);
      navToggle.setAttribute('aria-expanded', String(open));
    });
    $$('[data-drawer-close], .drawer__nav a', drawer).forEach(el => el.addEventListener('click', () => {
      drawer.removeAttribute('open');
      navToggle.setAttribute('aria-expanded', 'false');
    }));
  }

  /* ---------- सध्याचा विभाग (scroll-spy) ---------- */
  const navGroups = [$$('.mainnav__list a'), $$('.bottomnav a'), $$('.drawer__nav a')].filter(group => group.length);
  const spyIds = [...new Set(navGroups.flat().map(link => link.hash.slice(1)))];
  const spySections = spyIds.map(id => document.getElementById(id)).filter(Boolean);
  const setActive = id => {
    navGroups.forEach(group => {
      if (!group.some(link => link.hash === `#${id}`)) return; // या गटात हा विभाग नाही — आधीचा कायम ठेवा
      group.forEach(link => {
        const isCurrent = link.hash === `#${id}`;
        link.classList.toggle('is-active', isCurrent);
        if (isCurrent) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      });
    });
  };
  if ('IntersectionObserver' in window) {
    const spy = new IntersectionObserver(entries => {
      entries.forEach(entry => { if (entry.isIntersecting) setActive(entry.target.id); });
    }, { rootMargin: '-42% 0px -52% 0px' });
    spySections.forEach(section => spy.observe(section));
  }

  /* ---------- reveal ॲनिमेशन ---------- */
  const revealEls = $$('.reveal');
  if (!reduceMotion && 'IntersectionObserver' in window) {
    const revealer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-in');
        revealer.unobserve(entry.target);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    revealEls.forEach(el => revealer.observe(el));
  } else {
    revealEls.forEach(el => el.classList.add('is-in'));
  }

  /* ---------- सूचना फलक ---------- */
  const noticeViewport = $('#noticeViewport');
  if (noticeViewport) {
    const items = $$('li', noticeViewport);
    const toggleBtn = $('[data-notice="toggle"]');
    let index = Math.max(0, items.findIndex(item => item.classList.contains('is-active')));
    let timer = null;
    let paused = reduceMotion;
    let hovering = false;

    const show = (next, manual = false) => {
      if (items.length < 2) return;
      const leaving = items[index];
      leaving.classList.remove('is-active');
      leaving.classList.add('is-leaving');
      window.setTimeout(() => leaving.classList.remove('is-leaving'), 520);
      index = (next + items.length) % items.length;
      items[index].classList.add('is-active');
      noticeViewport.setAttribute('aria-live', manual ? 'polite' : 'off');
    };
    const stop = () => { window.clearInterval(timer); timer = null; };
    const start = () => {
      stop();
      if (!paused && !hovering) timer = window.setInterval(() => show(index + 1), 5200);
    };
    const syncToggle = () => {
      if (!toggleBtn) return;
      toggleBtn.setAttribute('aria-pressed', String(paused));
      toggleBtn.setAttribute('aria-label', paused ? 'सूचना पुन्हा सुरू करा' : 'सूचना थांबवा');
    };

    $('[data-notice="prev"]')?.addEventListener('click', () => { show(index - 1, true); start(); });
    $('[data-notice="next"]')?.addEventListener('click', () => { show(index + 1, true); start(); });
    toggleBtn?.addEventListener('click', () => { paused = !paused; syncToggle(); start(); });
    noticeViewport.addEventListener('mouseenter', () => { hovering = true; stop(); });
    noticeViewport.addEventListener('mouseleave', () => { hovering = false; start(); });
    syncToggle();
    start();
  }

  /* ---------- महाशिवरात्री यात्रा — उलटगणना ---------- */
  // महाशिवरात्री (माघ कृष्ण चतुर्दशी) च्या तारखा — दरवर्षी आवश्यकतेनुसार यादी वाढवा.
  const SHIVRATRI_DATES = ['2027-03-06', '2028-02-23', '2029-02-11', '2030-03-02'];
  const countdownEl = $('#countdown');
  const nextDateEl = $('#nextShivratri');
  const shortEls = $$('[data-countdown-short]');
  const DAY = 864e5;
  const istMidnight = iso => new Date(`${iso}T00:00:00+05:30`);

  const tick = () => {
    const nowMs = Date.now();
    const next = SHIVRATRI_DATES.map(istMidnight).find(date => date.getTime() + DAY > nowMs);
    if (!next) {
      countdownEl?.closest('.ticket__stub')?.setAttribute('hidden', '');
      return;
    }
    if (nextDateEl) nextDateEl.textContent = marathiDate(next);
    const diff = next.getTime() - nowMs;

    if (diff <= 0) {
      if (countdownEl && !countdownEl.classList.contains('is-today')) {
        countdownEl.classList.add('is-today');
        countdownEl.innerHTML = '<div><strong>आज</strong><span>महाशिवरात्री — यात्रा</span></div>';
      }
      shortEls.forEach(el => { el.textContent = 'आज यात्रा!'; });
      return;
    }

    const days = Math.floor(diff / DAY);
    const hours = Math.floor((diff % DAY) / 36e5);
    const minutes = Math.floor((diff % 36e5) / 6e4);
    if (countdownEl) {
      const set = (key, value) => { const el = $(`[data-cd="${key}"]`, countdownEl); if (el) el.textContent = toDev(String(value).padStart(2, '0')); };
      set('d', days); set('h', hours); set('m', minutes);
      countdownEl.setAttribute('aria-label', `महाशिवरात्री यात्रेसाठी ${toDev(days)} दिवस, ${toDev(hours)} तास, ${toDev(minutes)} मिनिटे बाकी`);
    }
    shortEls.forEach(el => { el.textContent = days === 0 ? 'उद्या यात्रा!' : `${toDev(days)} दिवस बाकी`; });
  };
  tick();
  window.setInterval(tick, 30000);

  /* ---------- लोकसंख्या — आकडे व टूलटिप ---------- */
  const counters = $$('[data-count]');
  const runCounter = el => {
    const target = Number(el.dataset.count);
    if (!Number.isFinite(target) || reduceMotion) return;
    const duration = 1400;
    const start = performance.now();
    const step = t => {
      const p = Math.min(1, (t - start) / duration);
      el.textContent = fmtInt(target * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(step);
      else el.textContent = fmtInt(target);
    };
    requestAnimationFrame(step);
  };
  if ('IntersectionObserver' in window) {
    const counterObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        runCounter(entry.target);
        counterObserver.unobserve(entry.target);
      });
    }, { threshold: 0.6 });
    counters.forEach(el => counterObserver.observe(el));
  }

  const seg = $('.seg');
  if (seg) {
    const tip = $('.seg__tip', seg);
    const showTip = part => {
      tip.textContent = part.dataset.tip;
      tip.hidden = false;
      const partBox = part.getBoundingClientRect();
      const segBox = seg.getBoundingClientRect();
      const centre = partBox.left - segBox.left + partBox.width / 2;
      const half = tip.offsetWidth / 2;
      tip.style.left = `${Math.min(segBox.width - half, Math.max(half, centre))}px`;
    };
    const hideTip = () => { tip.hidden = true; };
    $$('.seg__part', seg).forEach(part => {
      part.addEventListener('mouseenter', () => showTip(part));
      part.addEventListener('focus', () => showTip(part));
      part.addEventListener('mouseleave', hideTip);
      part.addEventListener('blur', hideTip);
    });
  }

  /* ---------- गाळणी: पदाधिकारी (स्तर) व छायाचित्र गॅलरी (प्रकार) ---------- */
  const setupFilter = (buttons, items, wantedOf, kindOf, onChange) => buttons.forEach(button => button.addEventListener('click', () => {
    const wanted = wantedOf(button);
    buttons.forEach(b => b.setAttribute('aria-pressed', String(b === button)));
    items.forEach(item => { item.hidden = !(wanted === 'all' || kindOf(item) === wanted); });
    if (onChange) onChange(wanted);
  }));
  setupFilter($$('[data-tier-filter]'), $$('.tier[data-tier]'), b => b.dataset.tierFilter, tier => tier.dataset.tier);

  const galleryBar = $('.gallery-filter');
  const galleryList = $('.shots');
  const shots = $$('.shot[data-cat]');
  // फोनवरील २ स्तंभांच्या जाळीत शेवटचे छायाचित्र एकटे राहिल्यास ते पूर्ण रुंदीचे होते (.shot--wide) — रिकामी जागा राहत नाही
  const markLoneShot = () => {
    const visible = shots.filter(shot => !shot.hidden);
    const lone = visible.length % 2 ? visible[visible.length - 1] : null;
    shots.forEach(shot => shot.classList.toggle('shot--wide', shot === lone));
  };
  markLoneShot();
  setupFilter($$('[data-gallery-filter]', galleryBar || document), shots, b => b.dataset.galleryFilter, shot => shot.dataset.cat, () => {
    markLoneShot();
    // निवड बदलल्याचे स्पष्ट दिसावे — दिसणारी छायाचित्रे पुन्हा हलकेच उमटतात
    let n = 0;
    shots.forEach(shot => { if (!shot.hidden) shot.style.setProperty('--i', String(n++)); });
    if (galleryList) {
      galleryList.classList.remove('is-filtering');
      void galleryList.offsetWidth;   // reflow — ॲनिमेशन पुन्हा सुरू होण्यासाठी
      galleryList.classList.add('is-filtering');
    }
  });
  // गाळणी बटणे स्क्रिप्ट जोडल्यानंतरच दाखवा (स्क्रिप्ट न चालल्यास निष्क्रिय बटणे दिसू नयेत)
  if (galleryBar && shots.length) galleryBar.hidden = false;

  /* ---------- छायाचित्र लाइटबॉक्स ----------
     मागे/पुढे फक्त त्याच गटात ([data-lightbox-group]: देवस्थाने / छायाचित्र गॅलरी)
     आणि गाळणीत सध्या दिसणाऱ्या छायाचित्रांमध्येच फिरते. */
  const lightbox = $('#lightbox');
  const lbImg = $('#lightboxImg');
  const lbCap = $('#lightboxCap');
  const lbTriggers = $$('[data-lightbox]');
  let lbSet = [];
  let lbIndex = 0;
  const groupOf = trigger => trigger.closest('[data-lightbox-group]') || document.body;
  const showAt = n => {
    if (!lbSet.length) return;
    lbIndex = (n + lbSet.length) % lbSet.length;
    const trigger = lbSet[lbIndex];
    lbImg.src = trigger.dataset.lightbox;
    lbImg.alt = trigger.dataset.caption || '';
    lbCap.textContent = trigger.dataset.caption || '';
  };
  const openLightbox = trigger => {
    if (!lightbox) return;
    if (typeof lightbox.showModal !== 'function') { window.open(trigger.dataset.lightbox, '_blank', 'noopener'); return; }
    const group = groupOf(trigger);
    lbSet = lbTriggers.filter(t => groupOf(t) === group && !t.closest('[hidden]'));
    if (!lbSet.includes(trigger)) lbSet = [trigger];
    $$('.lb-prev, .lb-next', lightbox).forEach(btn => { btn.hidden = lbSet.length < 2; });
    showAt(lbSet.indexOf(trigger));
    if (!lightbox.open) lightbox.showModal();
  };
  lbTriggers.forEach(trigger => trigger.addEventListener('click', () => openLightbox(trigger)));
  if (lightbox) {
    $('.lb-prev', lightbox)?.addEventListener('click', () => showAt(lbIndex - 1));
    $('.lb-next', lightbox)?.addEventListener('click', () => showAt(lbIndex + 1));
    $('.lb-close', lightbox)?.addEventListener('click', () => lightbox.close());
    lightbox.addEventListener('click', event => { if (event.target === lightbox) lightbox.close(); });
    lightbox.addEventListener('keydown', event => {
      if (lbSet.length < 2) return;
      if (event.key === 'ArrowLeft') showAt(lbIndex - 1);
      if (event.key === 'ArrowRight') showAt(lbIndex + 1);
    });
  }

  /* ---------- योजना — आडवे स्क्रोल ---------- */
  const track = $('#schemeTrack');
  if (track) {
    const [prevBtn, nextBtn] = [$('[data-scroll="-1"]'), $('[data-scroll="1"]')];
    const updateButtons = () => {
      const max = track.scrollWidth - track.clientWidth - 2;
      if (prevBtn) prevBtn.disabled = track.scrollLeft <= 2;
      if (nextBtn) nextBtn.disabled = track.scrollLeft >= max;
    };
    $$('[data-scroll]').forEach(button => button.addEventListener('click', () => {
      const card = track.querySelector('li');
      const gap = parseFloat(getComputedStyle(track).columnGap) || 20;
      const width = card ? card.getBoundingClientRect().width + gap : track.clientWidth * 0.8;
      track.scrollBy({ left: Number(button.dataset.scroll) * width, behavior: reduceMotion ? 'auto' : 'smooth' });
    }));
    track.addEventListener('scroll', updateButtons, { passive: true });
    window.addEventListener('resize', updateButtons);
    updateButtons();
  }

  /* ---------- शेअर ---------- */
  const shareBtn = $('#shareBtn');
  shareBtn?.addEventListener('click', async () => {
    const status = $('#shareStatus');
    const data = {
      title: document.title,
      text: 'ग्रामपंचायत पळसगांव, ता. उमरगा, जि. धाराशिव — अधिकृत डिजिटल पोर्टल',
      url: location.href
    };
    try {
      if (navigator.share) {
        await navigator.share(data);
      } else {
        await navigator.clipboard.writeText(location.href);
        if (status) status.textContent = 'संकेतस्थळाची लिंक कॉपी झाली.';
      }
    } catch (error) {
      if (error && error.name !== 'AbortError' && status) status.textContent = 'लिंक कॉपी करता आली नाही.';
    }
  });

  /* ---------- वर जा (प्रगती वलयासह) ---------- */
  const toTop = $('#toTop');
  if (toTop) {
    let ticking = false;
    const update = () => {
      const doc = document.documentElement;
      const max = doc.scrollHeight - doc.clientHeight;
      const progress = max > 0 ? Math.min(1, doc.scrollTop / max) : 0;
      toTop.style.setProperty('--p', progress.toFixed(3));
      toTop.classList.toggle('is-visible', doc.scrollTop > 700);
      ticking = false;
    };
    window.addEventListener('scroll', () => {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });
    update();
    toTop.addEventListener('click', () => window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' }));
  }
})();
