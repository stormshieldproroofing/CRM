/* StormShield CRM redesign — job screen (Overview clean-up).
   Loaded for everyone by the loader in index.html.

   It does not re-create anything: after the CRM draws a job, this file moves
   the existing pieces (checklist, contact card, deposits, expenses, contract
   calculator...) into a cleaner order and adds shortcuts that simply press the
   CRM's own buttons or read its own numbers. Every form, save and button keeps
   its original code. The pipeline / stage tags in the header are left as is. */
(function () {
  const ICON = n => '<i class="ti ' + n + '" aria-hidden="true"></i>';
  const CHEVRON = '<svg aria-hidden="true" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"></path></svg>';
  let toolsOpen = false;     // "More tools" starts closed for every job
  let calcOpen = false;      // min. contract calculator starts closed
  let docsOpen = false, linksOpen = false, infoOpen = false;   // lower sections start closed
  let lastJobId = null;

  function currentJob() {
    try { return jobs.find(x => x.id === openJobId) || null; } catch (e) { return null; }
  }
  function currentTab() {
    try { return activeTab; } catch (e) { return ''; }
  }
  const later = fn => setTimeout(fn, 0);   // let the current tap finish before pressing another button
  const $id = id => document.getElementById(id);
  function num(text) {
    const m = String(text || '').replace(/,/g, '').match(/-?\d+(\.\d+)?/);
    return m ? parseFloat(m[0]) : null;
  }
  function usd(n, sign) {
    if (n == null || isNaN(n)) return '—';
    const cents = Math.round(Math.abs(n) * 100) % 100 !== 0;
    const s = '$' + Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: 2 });
    if (sign === '-') return '−' + s;
    if (sign === '+') return '+' + s;
    return (n < 0 ? '−' : '') + s;
  }
  function cleanUsd(text) { const v = num(text); return v == null ? '—' : usd(v); }

  // ── Header: address under the name, pipeline + stage centered under it,
  //    a soft tint in the stage's color, ⋯ menu ─────────────────────────
  function decorateHeader(panel, j) {
    const name = panel.querySelector('.dp-name');
    const addr = (j.address && j.address !== '—') ? j.address : '';
    if (name && addr && !panel.querySelector('.rd-sub')) {
      const sub = document.createElement('div');
      sub.className = 'rd-sub';
      sub.textContent = addr;
      name.insertAdjacentElement('afterend', sub);
    }
    const status = panel.querySelector('.dp-status-group');
    const row = panel.querySelector('.dp-name-row');
    if (status && row && status.parentElement !== row.parentElement) {
      status.classList.add('rd-status-center');
      row.insertAdjacentElement('afterend', status);
    }
    const head = panel.querySelector('.dp-header-area');
    const dot = panel.querySelector('#stageSelector .dp-stage-dot');
    if (head && dot) {
      const m = (getComputedStyle(dot).backgroundColor || '').match(/\d+(\.\d+)?/g);
      if (m && m.length >= 3) {
        head.classList.add('rd-tint');
        head.style.setProperty('--rd-stage', 'rgb(' + m[0] + ',' + m[1] + ',' + m[2] + ')');
        head.style.setProperty('--rd-stage-soft', 'rgba(' + m[0] + ',' + m[1] + ',' + m[2] + ',0.16)');
        head.style.setProperty('--rd-stage-none', 'rgba(' + m[0] + ',' + m[1] + ',' + m[2] + ',0)');
      }
    }
    const close = panel.querySelector('#dpClose');
    if (close && !panel.querySelector('.rd-more-btn')) {
      close.setAttribute('aria-label', 'Close');
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'rd-more-btn';
      b.setAttribute('aria-label', 'More actions');
      b.setAttribute('aria-haspopup', 'true');
      b.innerHTML = ICON('ti-dots');
      close.parentElement.insertBefore(b, close);
      b.addEventListener('click', e => { e.stopPropagation(); openMenu(j); });
    }
  }

  // ── Bottom sheets (⋯ menu, Upload) ───────────────────────────────────
  function closeMenu() {
    document.querySelectorAll('.rd-menu-wrap').forEach(m => m.remove());
  }
  function sheet(label, title, sub) {
    closeMenu();
    const overlay = $id('detailOverlay');
    if (!overlay) return null;
    const wrap = document.createElement('div');
    wrap.className = 'rd-menu-wrap';
    wrap.innerHTML = '<div class="rd-menu-bg"></div><div class="rd-menu" role="dialog"><div class="rd-menu-handle" aria-hidden="true"></div></div>';
    const menu = wrap.querySelector('.rd-menu');
    menu.setAttribute('aria-label', label);
    if (title) {
      const h = document.createElement('div'); h.className = 'rd-menu-title'; h.textContent = title; menu.appendChild(h);
      if (sub) { const s = document.createElement('div'); s.className = 'rd-menu-sub'; s.textContent = sub; menu.appendChild(s); }
    }
    wrap.querySelector('.rd-menu-bg').addEventListener('click', e => { e.stopPropagation(); closeMenu(); });
    overlay.appendChild(wrap);
    return menu;
  }
  function sheetItem(menu, icon, label, fn, opts) {
    opts = opts || {};
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'rd-menu-item' + (opts.cls ? ' ' + opts.cls : '');
    b.innerHTML = '<span class="rd-menu-ic">' + ICON(icon) + '</span><span class="rd-menu-l"></span>';
    b.querySelector('.rd-menu-l').textContent = label;
    if (opts.note) {
      const n = document.createElement('span');
      n.className = 'rd-menu-note' + (opts.noteCls ? ' ' + opts.noteCls : '');
      n.textContent = opts.note;
      b.appendChild(n);
    }
    // opts.now: run inside the tap itself (needed to open the phone's file picker)
    b.addEventListener('click', e => { e.stopPropagation(); closeMenu(); if (opts.now) fn(); else later(fn); });
    menu.appendChild(b);
    return b;
  }
  function sheetCancel(menu) {
    const c = document.createElement('button');
    c.type = 'button';
    c.className = 'rd-menu-cancel';
    c.textContent = 'Cancel';
    c.addEventListener('click', e => { e.stopPropagation(); closeMenu(); });
    menu.appendChild(c);
    const first = menu.querySelector('button');
    if (first) first.focus();
  }

  function openMenu(j) {
    const menu = sheet('Job actions');
    if (!menu) return;
    const click = id => () => { const el = $id(id); if (el) el.click(); };
    sheetItem(menu, 'ti-pencil', 'Edit job', click('dpEdit'));
    sheetItem(menu, 'ti-git-branch', 'Change pipeline', click('jobPipelineSelector'));
    sheetItem(menu, 'ti-progress', 'Change stage', click('stageSelector'));
    if (typeof saveJobContactToPhone === 'function') sheetItem(menu, 'ti-address-book', 'Save to phone contacts', () => saveJobContactToPhone(j.id));
    if ($id('dpDelete')) {
      const sep = document.createElement('div'); sep.className = 'rd-menu-sep'; menu.appendChild(sep);
      sheetItem(menu, 'ti-trash', 'Delete job', click('dpDelete'), { cls: 'danger' });
    }
    sheetCancel(menu);
  }

  // Upload: switch to the right tab and open its file picker in the same tap
  function uploadTo(tab, photoKey, handler) {
    const btn = document.querySelector('#detailPanel .dp-tab[data-dptab="' + tab + '"]');
    if (!btn) return;
    btn.click();   // the CRM redraws the job on that tab
    const body = $id('dpBody');
    if (!body) return;
    let input = null;
    if (handler) input = body.querySelector('input[type="file"]:not([capture])[onchange*="' + handler + '("]');
    if (!input && photoKey) input = body.querySelector('input[type="file"][multiple][onchange*="\'' + photoKey + '\'"]');
    if (!input) input = body.querySelector('input[type="file"][multiple]') || body.querySelector('input[type="file"]:not([capture])');
    if (input) input.click();
  }
  function openUpload(j) {
    const menu = sheet('Upload to this job', 'Upload to this job', 'Take a photo or pick a file. It is saved to the right tab.');
    if (!menu) return;
    let counts = {};
    try { counts = jobDocCounts(j) || {}; } catch (e) {}
    const photos = (j.photos && typeof j.photos === 'object') ? j.photos : {};
    const head = t => { const h = document.createElement('div'); h.className = 'rd-menu-head'; h.textContent = t; menu.appendChild(h); };
    head('Photos');
    const grid = document.createElement('div');
    grid.className = 'rd-up-photos';
    [['before', 'Before', '#F59E0B'], ['during', 'During', '#4D9DE0'], ['after', 'After', '#34D399']].forEach(([key, label, color]) => {
      const n = Array.isArray(photos[key]) ? photos[key].length : 0;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'rd-up-photo';
      b.innerHTML = '<span class="rd-up-dot"></span><span class="rd-up-l"></span><span class="rd-up-n"></span>';
      b.querySelector('.rd-up-dot').style.background = color;
      b.querySelector('.rd-up-l').textContent = label;
      b.querySelector('.rd-up-n').textContent = n ? n + (n === 1 ? ' photo' : ' photos') : 'none yet';
      b.addEventListener('click', e => { e.stopPropagation(); closeMenu(); uploadTo('photos', key); });
      grid.appendChild(b);
    });
    menu.appendChild(grid);
    head('Documents');
    const len = a => Array.isArray(a) ? a.length : 0;
    // Insurance docs tab holds two uploads, so each item opens its own picker.
    [['contract', 'ti-writing', 'Contract'], ['checks', 'ti-receipt', 'Check'],
     ['loss', 'ti-file-alert', 'Loss statement', 'lossAddFiles', len(j.lossFiles)],
     ['loss', 'ti-file-certificate', 'Declaration page', 'decAddFiles', len(j.decFiles)],
     ['roof', 'ti-ruler-measure', 'Roof measurement'], ['other', 'ti-file', 'Other document']].forEach(([tab, icon, label, handler, cnt]) => {
      const n = cnt != null ? cnt : (counts[tab] || 0);
      sheetItem(menu, icon, label, () => uploadTo(tab, null, handler), { now: true, note: n ? n + ' uploaded' : 'none yet', noteCls: n ? 'ok' : '' });
    });
    head('Money');
    const withRcpt = (Array.isArray(j.expenses) ? j.expenses : []).filter(x => x && x.invoiceFile).length;
    sheetItem(menu, 'ti-receipt-2', 'Expense receipt or invoice', uploadExpenseReceipt, { now: true, note: withRcpt ? withRcpt + ' uploaded' : 'none yet', noteCls: withRcpt ? 'ok' : '' });
    sheetCancel(menu);
  }

  // Expense receipt: open Overview → Money → Expenses → Add expense, and its file
  // picker, all in the same tap. The CRM's own form reads the receipt and saves it.
  function uploadExpenseReceipt() {
    const tabBtn = document.querySelector('#detailPanel .dp-tab[data-dptab="overview"]');
    if (tabBtn && !tabBtn.classList.contains('active')) tabBtn.click();
    const head = $id('expAccHeader'), body = $id('expBody'), toggle = $id('expAddToggle'), form = $id('expAddForm'), file = $id('expRcptFile');
    if (!toggle || !form || !file) { try { toast('Expenses can’t be added on this job from your login'); } catch (e) {} return; }
    if (head && body && body.style.display !== 'block') head.click();
    if (form.style.display === 'none' || !form.style.display) toggle.click();
    file.click();
    later(() => { try { form.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) {} });
  }

  // ── Call: homeowner, adjuster or the carrier's claims line ──────────
  function carrierFor(j) {
    const norm = String(j.carrier || '').toLowerCase().trim();
    if (!norm || !Array.isArray(window.insCarriers)) return null;
    return window.insCarriers.find(c => {
      const cn = String(c.name || '').toLowerCase().trim();
      return cn && (cn === norm || norm.includes(cn) || cn.includes(norm));
    }) || null;
  }
  function callTargets(j) {
    const out = [];
    const home = String(j.phone || '').replace(/[^\d+]/g, '');
    if (home) out.push({ icon: 'ti-home', label: 'Homeowner' + (j.name ? ' · ' + j.name : ''), note: (typeof formatPhone === 'function' && formatPhone(j.phone)) || j.phone, href: 'tel:' + home });
    if (j.adjPhone && typeof adjusterTelHref === 'function' && adjusterTelHref(j.adjPhone) !== '#') {
      out.push({ icon: 'ti-user', label: 'Adjuster' + (j.adjName ? ' · ' + j.adjName : ''), note: typeof formatAdjusterPhone === 'function' ? formatAdjusterPhone(j.adjPhone) : j.adjPhone, href: adjusterTelHref(j.adjPhone) });
    }
    const c = carrierFor(j);
    if (c && c.phone && typeof fmtPhoneTel === 'function') {
      out.push({ icon: 'ti-shield-check', label: c.name + ' claims', note: (typeof fmtPhoneDisplay === 'function' ? fmtPhoneDisplay(c.phone) : c.phone) + (j.claimNum ? ' · copies claim #' : ''), href: fmtPhoneTel(c.phone), claimNum: j.claimNum || '' });
    }
    return out;
  }
  function dial(t) {
    if (t.claimNum && navigator.clipboard) { try { navigator.clipboard.writeText(String(t.claimNum)).catch(() => {}); } catch (e) {} }
    window.location.href = t.href;
  }
  function openCallMenu(j) {
    const targets = callTargets(j);
    if (targets.length === 1) { dial(targets[0]); return; }
    const menu = sheet('Call', 'Call', targets.length ? (j.name || '') : 'No phone numbers on this job yet');
    if (!menu) return;
    targets.forEach(t => sheetItem(menu, t.icon, t.label, () => dial(t), { now: true, note: t.note }));
    sheetCancel(menu);
  }

  // Message: everything that sends something to the homeowner, in one place.
  function stageNameOf(j) {
    try { return (columnsForPipeline(pipelineForJob(j)?.id).find(c => c.id === j.col) || {}).name || ''; }
    catch (e) { return ''; }
  }
  function openMessageMenu(j) {
    const has = v => !!v && v !== '—';
    const phone = has(j.phone) ? String(j.phone).replace(/[^\d+]/g, '') : '';
    const email = has(j.email) ? String(j.email).trim() : '';
    const first = String(j.name || '').trim().split(/\s+/)[0];
    const menu = sheet('Message', first && has(j.name) ? 'Message ' + first : 'Message', phone || email ? '' : 'No phone number or email on this job yet');
    if (!menu) return;
    const off = b => { b.disabled = true; b.classList.add('off'); };
    const t = sheetItem(menu, 'ti-message-2', 'Text', () => { window.location.href = 'sms:' + phone; }, { now: true, note: phone ? '' : 'No phone' });
    if (!phone) off(t);
    if (typeof textLeadWithCard === 'function') {
      const st = sheetItem(menu, 'ti-message-dots', 'Text for this stage', () => textLeadWithCard(j.id), { now: true, note: phone ? stageNameOf(j) : 'No phone' });
      if (!phone) off(st);
    }
    // Google review request: available once the build is complete
    if (window.crmReview) {
      const built = crmReview.isBuildComplete(j), st = crmReview.statusOf(j);
      const rv = sheetItem(menu, 'ti-star', 'Review request', () => crmReview.openSheet(j),
        { note: !built ? 'After the build' : st === 'posted' ? 'Posted' : st === 'sent' ? 'Sent' : 'Not sent yet', noteCls: st === 'posted' ? 'ok' : '' });
      if (!built) off(rv);
    }
    if (typeof textLeadCardPhoto === 'function') {
      sheetItem(menu, 'ti-id', 'Send business card', () => textLeadCardPhoto(j.id), { now: true });
    }
    const em = sheetItem(menu, 'ti-mail', 'Email', () => { window.location.href = 'mailto:' + encodeURIComponent(email); }, { now: true, note: email || 'No email' });
    if (!email) off(em);
    sheetCancel(menu);
  }

  // Schedule: pick what to book for this job; the stage decides which one is suggested.
  function openScheduleMenu(j) {
    const hasAppt = typeof openApptSheet === 'function' && typeof apptLabel === 'function' && typeof apptGet === 'function';
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const isPast = d => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d || ''); return !!m && new Date(+m[1], +m[2] - 1, +m[3]) < today; };
    // Every row: [kind, group, icon, label]
    const ROWS = [
      ['initial', 'Inspections', 'ti-home-search', 'Initial inspection'],
      ['inspection', 'Inspections', 'ti-search', 'Adjuster inspection'],
      ['reinspection', 'Inspections', 'ti-zoom-check', 'Re-inspection'],
      ['closing', 'Homeowner', 'ti-writing-sign', 'Closing'],
      ['build', 'Production', 'ti-home-bolt', 'Build'],
      ['collection', 'Money', 'ti-cash', 'Collection']
    ].filter(r => r[0] === 'build' || hasAppt);
    const info = kind => {
      if (kind === 'build') {
        const d = j.buildDate || '';
        return { date: d, label: d && typeof schedPillLabel === 'function' ? schedPillLabel(String(d).slice(0, 10)) : '' };
      }
      return { date: apptGet(j, kind).date, label: apptLabel(j, kind) };
    };
    const menu = sheet('Schedule', 'Schedule for this job', [j.name && j.name !== '—' ? j.name : '', stageNameOf(j)].filter(Boolean).join(' · '));
    if (!menu) return;
    menu.classList.add('rd-sched-menu');
    const head = t => { const h = document.createElement('div'); h.className = 'rd-menu-group'; h.textContent = t; menu.appendChild(h); };
    let group = '';
    ROWS.forEach(r => {
      if (r[1] !== group) { group = r[1]; head(group); }
      const i = info(r[0]);
      sheetItem(menu, r[2], r[3], () => (r[0] === 'build' ? openScheduleSheet(j.id) : openApptSheet(j.id, r[0])),
        { note: i.label ? (isPast(i.date) ? 'Done · ' : '') + i.label : 'Not set', noteCls: i.label ? 'ok' : '', cls: 'rd-sched-' + r[0] });
    });
    sheetCancel(menu);
  }

  // ── Overview pieces ──────────────────────────────────────────────────
  function quickActions(j) {
    if (j.carrier && !Array.isArray(window.insCarriers) && typeof loadInsuranceCarriers === 'function') {
      try { loadInsuranceCarriers(); } catch (e) {}
    }
    const addr = (j.address && j.address !== '—') ? j.address : '';
    const acts = [
      { label: 'Call', icon: 'ti-phone', tone: 'green', fn: (callTargets(j).length || j.carrier) ? () => openCallMenu(j) : null },
      { label: 'Message', icon: 'ti-message-2', tone: 'blue', fn: () => openMessageMenu(j) },
      { label: 'Schedule', icon: 'ti-calendar-plus', tone: 'primary', fn: typeof openScheduleSheet === 'function' ? () => openScheduleMenu(j) : null },
      { label: 'Directions', icon: 'ti-navigation', href: addr ? 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(addr) : '', newTab: true },
      { label: 'Upload', icon: 'ti-upload', fn: () => openUpload(j) }
    ];
    const row = document.createElement('div');
    row.className = 'rd-qa';
    acts.forEach(a => {
      const isLink = 'href' in a;
      const usable = isLink ? !!a.href : !!a.fn;
      const el = document.createElement(isLink && usable ? 'a' : 'button');
      el.className = 'rd-qa-btn' + (a.tone ? ' ' + a.tone : '') + (usable ? '' : ' off');
      if (isLink && usable) {
        el.href = a.href;
        if (a.newTab) { el.target = '_blank'; el.rel = 'noopener'; }
      } else {
        el.type = 'button';
        if (!usable) el.disabled = true;
        else el.addEventListener('click', e => { e.stopPropagation(); a.fn(); });
      }
      el.innerHTML = '<span class="rd-qa-ic">' + ICON(a.icon) + '</span><span class="rd-qa-l"></span>';
      el.querySelector('.rd-qa-l').textContent = a.label;
      row.appendChild(el);
    });
    return row;
  }

  // Keep a small piece of the new layout in step with numbers the CRM updates
  function watch(sources, fn) {
    fn();
    let queued = false;
    const run = () => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; fn(); }); };
    sources.filter(Boolean).forEach(s => new MutationObserver(run).observe(s, { childList: true, characterData: true, subtree: true }));
  }

  function moneyTiles(j) {
    const wrap = document.createElement('div');
    wrap.className = 'rd-tiles';
    const tile = (label, cls) => {
      const t = document.createElement('div');
      t.className = 'rd-tile' + (cls ? ' ' + cls : '');
      t.innerHTML = '<div class="rd-tile-l"></div><div class="rd-tile-v"></div>';
      t.firstChild.textContent = label;
      wrap.appendChild(t);
      return t.lastChild;
    };
    const vContract = tile('Contract'), vCollected = tile('Collected', 'pos'), vBalance = tile('Balance', 'due');
    // Collected opens the list of payments (and Add payment)
    const colTile = vCollected.parentElement;
    colTile.classList.add('tap');
    colTile.setAttribute('role', 'button');
    colTile.setAttribute('tabindex', '0');
    colTile.setAttribute('aria-label', 'Collected. Show payments');
    colTile.firstChild.insertAdjacentHTML('beforeend', '<span class="rd-tile-go" aria-hidden="true">›</span>');
    const openPay = e => { e.stopPropagation(); openPaymentsSheet(currentJob() || j); };
    colTile.addEventListener('click', openPay);
    colTile.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openPay(e); } });
    const dep = $id('summaryDeposits'), bal = $id('summaryBalance');
    watch([dep, bal], () => {
      const d = num(dep && dep.textContent), b = num(bal && bal.textContent);
      // Contract = contract price + approved supplements (the CRM's balance already uses this total)
      let total = (d != null && b != null) ? d + b : null;
      if (total == null) { try { total = jobCommissionRevenue(j); } catch (e) {} }
      vContract.textContent = usd(total);
      vCollected.textContent = d == null ? '—' : usd(d);
      vBalance.textContent = b == null ? '—' : usd(b);
    });
    return wrap;
  }

  // ── Money rows: one ⋯ menu per row instead of loose edit / delete buttons ──
  // Each entry: which CRM button (by its onclick) goes into the menu, and how it is labelled.
  const ROW_ACTIONS = [
    { re: /^depEditOpen\(/, label: 'Edit', icon: 'ti-pencil' },
    { re: /^openDepositCheck\(/, label: 'View check photo', icon: 'ti-photo' },
    { re: /^depDelete\(/, label: 'Delete', icon: 'ti-trash', danger: true },
    { re: /^openExpenseInvoice\(/, label: 'View receipt / invoice', icon: 'ti-paperclip' },
    { re: /^openPmPaidModal\(/, label: 'Add / change check #', icon: 'ti-hash' },
    { re: /^printPmFeeReceipt\(/, label: 'Print PM fee receipt', icon: 'ti-printer' },
    { re: /^expDelete\(/, label: 'Delete', icon: 'ti-trash', danger: true },
    { re: /^suppEditOpen\(/, label: 'Edit', icon: 'ti-pencil' },
    { re: /^suppDelete\(/, label: 'Delete', icon: 'ti-trash', danger: true },
    { re: /^commDeleteSplit\(/, label: 'Delete split', icon: 'ti-trash', danger: true }
  ];
  const actionFor = el => ROW_ACTIONS.find(a => a.re.test((el.getAttribute('onclick') || '').trim()));
  function rowMenus(root) {
    const groups = new Map();
    root.querySelectorAll('button[onclick]').forEach(b => {
      if (b.classList.contains('rd-in-menu')) return;
      const a = actionFor(b);
      if (!a) return;
      const parent = b.parentElement;
      if (!groups.has(parent)) groups.set(parent, []);
      groups.get(parent).push({ el: b, a });
    });
    groups.forEach((items, parent) => {
      items.forEach(it => it.el.classList.add('rd-in-menu'));
      // put the ⋯ where the buttons were; keep it if the row already has one
      let more = parent.querySelector(':scope > .rd-row-more');
      if (!more) {
        more = document.createElement('button');
        more.type = 'button';
        more.className = 'rd-row-more';
        more.setAttribute('aria-label', 'More options');
        more.innerHTML = ICON('ti-dots');
        parent.appendChild(more);
        more.addEventListener('click', e => {
          e.stopPropagation();
          const menu = sheet('Options');
          if (!menu) return;
          // expense rows edit by tapping their description; offer it here too
          const view = parent.closest('[id^="exp-view-"]');
          const editSpan = view && view.querySelector('[onclick^="expEditOpen"]');
          if (editSpan) sheetItem(menu, 'ti-pencil', 'Edit', () => editSpan.click());
          // read the row's buttons fresh each time (the CRM may redraw them)
          Array.from(parent.querySelectorAll(':scope > button.rd-in-menu')).forEach(btn => {
            const act = actionFor(btn);
            if (!act) return;
            if (act.danger && menu.querySelector('.rd-menu-item') && !menu.querySelector('.rd-menu-sep')) {
              const sep = document.createElement('div'); sep.className = 'rd-menu-sep'; menu.appendChild(sep);
            }
            sheetItem(menu, act.icon, act.label, () => btn.click(), { cls: act.danger ? 'danger' : '' });
          });
          sheetCancel(menu);
        });
      }
    });
    // deposits: a small money icon tile at the start of each row
    root.querySelectorAll('[id^="dep-view-"] > div:first-child').forEach(row => {
      if (row.querySelector(':scope > .rd-row-ic')) return;
      const ic = document.createElement('span');
      ic.className = 'rd-row-ic';
      ic.setAttribute('aria-hidden', 'true');
      ic.innerHTML = ICON('ti-cash');
      row.insertBefore(ic, row.firstChild);
    });
  }

  // One math hint per form instead of "(try 800+1200)" in every box
  function amountHints(root) {
    root.querySelectorAll('input[placeholder*="try"]').forEach(inp => {
      inp.placeholder = inp.placeholder.replace(/\s*\(try[^)]*\)/i, '').trim() || '0.00';
    });
    ['cpNetClaim', 'depAmtInput', 'expAmtInput', 'suppAddAmt'].forEach(id => {
      const inp = $id(id);
      if (!inp || !root.contains(inp)) return;
      let box = inp.closest('[style*="background:#1E253A"]') || inp;
      // if the field sits in a row with other controls, put the tip under the whole row
      const row = box.parentElement;
      if (row && row.children.length > 1) {
        const cs = getComputedStyle(row);
        if (cs.display.indexOf('flex') >= 0 && cs.flexDirection.indexOf('row') === 0) box = row;
      }
      if (box.nextElementSibling && box.nextElementSibling.classList.contains('rd-hint')) return;
      const h = document.createElement('div');
      h.className = 'rd-hint';
      h.textContent = 'Tip: you can type math, like 800+1200';
      box.insertAdjacentElement('afterend', h);
    });
  }

  // Overhead: a Percent / Flat amount switch showing one field at a time.
  // Typing still saves through the CRM's own ovSetPct / ovSetFlat.
  function overheadSwitch(root, j) {
    const body = $id('ovBody'), pctBox = $id('ovPctBox'), flat = $id('ovFlatInput');
    if (!body || !root.contains(body) || !pctBox || !flat || body.querySelector('.rd-ov-switch')) return;
    const flatBox = flat.closest('div');
    const orText = Array.from(pctBox.parentElement.children).find(el => el.tagName === 'SPAN' && /^\s*or\s*$/i.test(el.textContent));
    let flatMode = false;
    try { flatMode = jobOverheadFlat(currentJob() || j) != null; } catch (e) { flatMode = !!flat.value; }
    const sw = document.createElement('div');
    sw.className = 'rd-ov-switch';
    sw.setAttribute('role', 'group');
    sw.setAttribute('aria-label', 'Overhead type');
    sw.innerHTML = '<button type="button" data-m="pct">Percent</button><button type="button" data-m="flat">Flat amount</button>';
    const show = () => {
      sw.querySelectorAll('button').forEach(b => {
        const on = (b.dataset.m === 'flat') === flatMode;
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', String(on));
      });
      // toggle a class (not inline display) so the field keeps its own styling
      pctBox.classList.toggle('rd-hidden', flatMode);
      if (flatBox) flatBox.classList.toggle('rd-hidden', !flatMode);
      if (orText) orText.classList.add('rd-hidden');
    };
    sw.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      e.stopPropagation();
      const toFlat = b.dataset.m === 'flat';
      if (toFlat === flatMode) return;
      flatMode = toFlat;
      // back to percent: clear the flat amount the CRM's own way
      if (!flatMode && flat.value !== '' && typeof ovSetPct === 'function') ovSetPct(($id('ovPctInput') || {}).value || '');
      show();
      const f = flatMode ? flat : $id('ovPctInput');
      if (f) f.focus();
    });
    body.insertBefore(sw, body.firstChild);
    const reset = body.querySelector('button[onclick^="ovReset"]');
    if (reset) { reset.classList.add('rd-ov-reset'); reset.setAttribute('aria-label', reset.title || 'Reset'); }
    show();
  }

  // Contract price opens to a short statement; "Edit breakdown" opens the CRM's form
  function contractStatement(j) {
    const wrap = document.createElement('div');
    wrap.className = 'rd-stmt';
    wrap.style.display = 'none';
    const rows = document.createElement('div');
    wrap.appendChild(rows);
    const edit = document.createElement('button');
    edit.type = 'button';
    edit.className = 'rd-stmt-edit';
    wrap.appendChild(edit);
    edit.addEventListener('click', e => {
      e.stopPropagation();
      const h = $id('cpAccHeader'), row = $id('cpEditRow');
      if (h && row && row.style.display === 'none') h.click();
      edit.style.display = 'none';
    });
    const draw = () => {
      const job = currentJob() || j;
      // "Edit breakdown" shows whenever the CRM's edit form is closed
      const row = $id('cpEditRow');
      const editing = !!(row && row.style.display !== 'none');
      edit.style.display = editing ? 'none' : '';
      // Editing happens in place: the form's own rows replace the read-only list
      rows.style.display = editing ? 'none' : '';
      if (row && !row.dataset.rdWatched) {
        row.dataset.rdWatched = '1';
        new MutationObserver(() => draw()).observe(row, { attributes: true, attributeFilter: ['style'] });
      }
      const parts = [['Net claim', job.cpNetClaim], ['Deductible', job.cpDeductible], ['Depreciation', job.cpDepreciation]]
        .filter(p => p[1] != null && p[1] !== '' && !isNaN(parseFloat(p[1])));
      const key = parts.map(p => p.join(':')).join('|') + '|' + job.potVal;
      if (rows.dataset.key === key) return;
      rows.dataset.key = key;
      rows.innerHTML = '';
      const add = (label, val, cls) => {
        const r = document.createElement('div');
        r.className = 'rd-stmt-row' + (cls ? ' ' + cls : '');
        r.innerHTML = '<span></span><span></span>';
        r.firstChild.textContent = label;
        r.lastChild.textContent = val;
        rows.appendChild(r);
      };
      if (parts.length) {
        parts.forEach(p => add(p[0], usd(parseFloat(p[1]))));
        add('Total', usd(parseFloat(job.potVal) || 0), 'total');
      } else {
        const n = document.createElement('div');
        n.className = 'rd-stmt-empty';
        n.textContent = 'No breakdown yet: net claim, deductible and depreciation.';
        rows.appendChild(n);
      }
      edit.textContent = parts.length ? 'Edit breakdown' : 'Add breakdown';
    };
    // opening the line shows the statement; closing also closes the edit form
    const fakeHeader = {
      click() {
        const open = wrap.style.display !== 'none';
        wrap.style.display = open ? 'none' : 'block';
        if (!open) draw();
        const row = $id('cpEditRow'), h = $id('cpAccHeader');
        if (open && row && row.style.display !== 'none' && h) h.click();
      }
    };
    return { wrap, draw, fakeHeader };
  }

  // ── Payments: tap Collected → every payment, tagged by how it was paid ──
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const cap = s => { s = String(s || ''); return s.charAt(0).toUpperCase() + s.slice(1); };
  function payDate(v) {
    const t = String(v || '').trim();
    if (!t) return 0;
    const d = /^\d{4}-\d{2}-\d{2}$/.test(t) ? new Date(t + 'T12:00:00') : new Date(t);
    return isNaN(d.getTime()) ? 0 : d.getTime();
  }
  function paySheet(label, title, sub) {
    const menu = sheet(label, title, sub);
    if (menu) menu.classList.add('rd-pay');
    return menu;
  }
  function payFoot(menu, buttons) {
    const f = document.createElement('div');
    f.className = 'rd-pay-foot';
    buttons.forEach(([text, cls, fn]) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'rd-pay-btn ' + cls; b.textContent = text;
      b.addEventListener('click', e => { e.stopPropagation(); fn(b); });
      f.appendChild(b);
    });
    menu.appendChild(f);
    return f;
  }
  // The photo saved with a payment (check photo, Zelle screenshot, receipt), if it is still on the job
  function payPhoto(j, idx) {
    try { return (depositAttachments(j).find(it => it.depIdx === idx) || {}).rec || null; } catch (e) { return null; }
  }
  const payPhotoIsPdf = rec => !!(rec && (rec.isPdf || rec.type === 'application/pdf' || /\.pdf$/i.test(rec.name || '')));
  function viewPayPhoto(j, idx) {
    try { openDepositCheck(j.id, idx); } catch (e) { console.error('[payment] photo did not open', e); }
  }
  // Fill a holder with the real picture (PDFs keep the file icon)
  function loadPayPhoto(holder, rec) {
    if (payPhotoIsPdf(rec)) return;
    Promise.resolve().then(() => jobFileUrl(rec)).then(url => {
      if (!url || !holder.isConnected) return;
      const img = new Image();
      img.alt = '';
      img.onload = () => { if (holder.isConnected) { holder.textContent = ''; holder.appendChild(img); } };
      img.src = url;
    }).catch(() => {});
  }
  function openPaymentsSheet(j) {
    if (!j) return;
    const deps = (j.deposits || []).map((d, i) => ({ d, i })).sort((a, b) => (payDate(b.d.date) - payDate(a.d.date)) || (b.i - a.i));
    let got = 0, owed = 0;
    try { got = jobDepositTotal(j); owed = jobAmountOwed(j); } catch (e) {}
    const left = Math.max(0, owed - got), pct = owed > 0 ? Math.min(100, Math.round(got / owed * 100)) : 0;
    const rej = (j.rejectedPays || []).slice().sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')));
    const open = rej.filter(r => !r.replacedBy);
    const menu = paySheet('Payments', 'Collected · ' + usd(got), deps.length + (rej.length ? ' good' : '') + ' payment' + (deps.length === 1 ? '' : 's') + (rej.length ? ' · ' + rej.length + ' rejected' : '') + (owed > 0 ? ' · of ' + usd(owed) : ''));
    if (!menu) return;
    if (owed > 0) {
      const bar = document.createElement('div');
      bar.className = 'rd-pay-bar';
      bar.innerHTML = '<div class="rd-pay-track"><div style="width:' + pct + '%"></div></div><div class="rd-pay-barrow"><span>' + pct + '% collected</span><span>' + (left > 0.5 ? usd(left) + ' still owed' : 'Paid in full') + '</span></div>';
      menu.appendChild(bar);
    }
    if (open.length) {
      const sum = open.reduce((t, r) => t + (parseFloat(r.amount) || 0), 0), r0 = open[0];
      const ban = document.createElement('div');
      ban.className = 'rd-pay-banner';
      ban.innerHTML = '<b>' + open.length + ' payment' + (open.length === 1 ? '' : 's') + ' rejected · ' + usd(sum) + ' not counted</b>'
        + '<span>' + esc(open.length === 1 ? r0.reason + ' · returned ' + shortDay(r0.returned) : 'Tap a rejected payment below for details') + '</span>';
      menu.appendChild(ban);
    }
    const list = document.createElement('div');
    list.className = 'rd-pay-list';
    if (!deps.length && !rej.length) list.innerHTML = '<div class="rd-pay-empty">No payments yet.</div>';
    deps.forEach(({ d, i }) => {
      const meta = payMeta(j, d), m = meta.method || '';
      const bits = [d.date, m === 'Check' && meta.ref ? 'check #' + meta.ref : (m === 'Cash' && meta.ref ? 'received by ' + meta.ref : meta.ref), d.checkFile ? 'photo' : ''].filter(Boolean);
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'rd-pay-row';
      b.innerHTML = '<span class="pay-tag ' + (m ? 'pay-' + esc(m.toLowerCase()) : 'pay-none') + '">' + esc(m || 'Not set') + '</span>'
        + '<span class="rd-pay-main"><span class="rd-pay-what">' + esc(cap(d.desc) || 'Payment') + '</span><span class="rd-pay-sub">' + esc(bits.join(' · ')) + '</span></span>'
        + '<span class="rd-pay-amt">' + usd(parseFloat(d.amount) || 0) + '</span>';
      const rec = d.checkFile ? payPhoto(j, i) : null;
      if (rec) {
        const t = document.createElement('span');
        t.className = 'rd-pay-thumb';
        t.title = m === 'Check' || !m ? 'View check' : 'View photo';
        t.innerHTML = '<i class="ti ' + (payPhotoIsPdf(rec) ? 'ti-file-type-pdf' : 'ti-photo') + '" aria-hidden="true"></i>';
        b.appendChild(t);
        loadPayPhoto(t, rec);
      }
      b.addEventListener('click', e => {
        e.stopPropagation();
        if (rec && e.target.closest('.rd-pay-thumb')) viewPayPhoto(j, i); else openPaymentRow(j, i);
      });
      list.appendChild(b);
    });
    rej.forEach(r => {
      const bits = [r.method === 'Check' && r.ref ? 'Check #' + r.ref : (r.method || ''), r.replacedBy ? 'replaced ' + shortDay(r.replacedOn) : 'returned ' + shortDay(r.returned)].filter(Boolean);
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'rd-pay-row rej' + (r.replacedBy ? ' done' : '');
      b.innerHTML = '<span class="pay-tag pay-rejected">Rejected</span>'
        + '<span class="rd-pay-main"><span class="rd-pay-what">' + esc(cap(r.desc) || 'Payment') + '</span><span class="rd-pay-sub">' + esc(bits.join(' · ')) + '</span></span>'
        + '<span class="rd-pay-amt">' + usd(parseFloat(r.amount) || 0) + '</span>';
      b.addEventListener('click', e => { e.stopPropagation(); openRejectedRow(j, r.id); });
      list.appendChild(b);
    });
    menu.appendChild(list);
    payFoot(menu, open.length
      ? [['Record replacement', 'ghost wide', () => openPaymentForm(j, open[0])], ['+ Add payment', 'go', () => openPaymentForm(j)]]
      : [['Close', 'ghost', closeMenu], ['+ Add payment', 'go', () => openPaymentForm(j)]]);
  }
  const shortDay = v => { const t = payDate(v); return t ? new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : String(v || ''); };
  // A rejected payment: what happened, record its replacement, or undo
  function openRejectedRow(j, rid) {
    const r = (j.rejectedPays || []).find(x => x.id === rid);
    if (!r) return;
    const menu = paySheet('Rejected payment', usd(parseFloat(r.amount) || 0) + ' · ' + (cap(r.desc) || 'Payment'), [r.method === 'Check' && r.ref ? 'Check #' + r.ref : r.method, r.date ? 'deposited ' + shortDay(r.date) : ''].filter(Boolean).join(' · '));
    if (!menu) return;
    const info = document.createElement('div');
    info.className = 'rd-pay-banner';
    info.innerHTML = '<b>' + esc(r.reason) + '</b><span>Returned ' + esc(shortDay(r.returned)) + (r.notice ? ' · return notice saved in Checks' : '') + '</span>'
      + (r.note ? '<span>' + esc(r.note) + '</span>' : '')
      + (r.replacedBy ? '<span class="ok">Replaced ' + esc(shortDay(r.replacedOn)) + '</span>' : '');
    menu.appendChild(info);
    if (!r.replacedBy) payFoot(menu, [['Record replacement', 'go', () => openPaymentForm(j, r)]]);
    // Once a replacement is recorded, putting the original back would count it twice.
    payFoot(menu, r.replacedBy ? [['Back', 'ghost', () => openPaymentsSheet(j)]] : [['Back', 'ghost', () => openPaymentsSheet(j)], ['Not rejected, put it back', 'plain', () => {
      try { restoreRejectedPayment(j.id, r.id); toast('Payment put back'); } catch (e) {}
      later(() => openPaymentsSheet(currentJob() || j));
    }]]);
  }
  // The Payments collected list (index.html) opens a rejected payment through this.
  window.rdOpenRejected = rid => { const j = currentJob(); if (j) openRejectedRow(j, rid); };
  // Mark a collected payment as rejected (check came back from the bank)
  function openRejectForm(j, idx) {
    const d = (j.deposits || [])[idx];
    if (!d) return;
    const meta = payMeta(j, d), isCheck = !meta.method || meta.method === 'Check';
    const menu = paySheet('Rejected', isCheck ? 'Check came back' : 'Payment was rejected', [usd(parseFloat(d.amount) || 0), cap(d.desc), meta.ref && isCheck ? 'check #' + meta.ref : '', d.date ? 'deposited ' + shortDay(d.date) : ''].filter(Boolean).join(' · '));
    if (!menu) return;
    const now = new Date(), today = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    const st = { reason: '', file: null };
    const form = document.createElement('div');
    form.className = 'rd-pay-form';
    form.innerHTML = '<div class="rd-pay-lbl">Why was it rejected</div><div class="rd-pay-chips wrap" data-k="reason"></div>'
      + '<label><span class="rd-pay-lbl">Date returned</span><input class="rd-pay-in" data-k="date" type="date" value="' + today + '" max="' + today + '"></label>'
      + '<label><span class="rd-pay-lbl">Note (optional)</span><input class="rd-pay-in" data-k="note" type="text" autocomplete="off" placeholder="e.g. sent to mortgage company"></label>'
      + '<button type="button" class="rd-pay-photo" data-k="photo"><span data-k="photoT"></span><span class="rd-pay-photo-s" data-k="photoS"></span></button>'
      + '<input type="file" accept="image/*,application/pdf" data-k="file" hidden>'
      + '<div class="rd-pay-err" data-k="err" role="alert"></div>';
    menu.appendChild(form);
    const el = k => form.querySelector('[data-k="' + k + '"]');
    const draw = () => {
      el('reason').querySelectorAll('button').forEach(b => { const on = b.textContent === st.reason; b.classList.toggle('on', on); b.classList.toggle('red', on); b.setAttribute('aria-pressed', String(on)); });
      el('photoT').textContent = st.file ? st.file.name : 'Add photo of the bank’s return notice';
      el('photoS').textContent = st.file ? 'Tap to change' : 'Optional';
      el('photo').classList.toggle('has', !!st.file);
    };
    PAY_REJECT_REASONS.forEach(r => {
      const c = document.createElement('button');
      c.type = 'button'; c.className = 'rd-pay-chip'; c.textContent = r;
      c.addEventListener('click', e => { e.stopPropagation(); st.reason = r; el('err').textContent = ''; draw(); });
      el('reason').appendChild(c);
    });
    el('photo').addEventListener('click', e => { e.stopPropagation(); el('file').click(); });
    el('file').addEventListener('change', () => { st.file = el('file').files[0] || null; draw(); });
    form.addEventListener('click', e => e.stopPropagation());
    const label = 'Mark rejected · −' + usd(parseFloat(d.amount) || 0);
    payFoot(menu, [['Cancel', 'ghost', () => openPaymentRow(j, idx)], [label, 'red', async btn => {
      if (!st.reason) { el('err').textContent = 'Pick why it was rejected.'; return; }
      btn.disabled = true; btn.textContent = st.file ? 'Uploading photo…' : 'Saving…';
      try {
        await rejectJobPayment(j.id, idx, { reason: st.reason, date: el('date').value, note: el('note').value, file: st.file });
        try { toast('Marked rejected · ' + usd(parseFloat(d.amount) || 0) + ' taken off Collected'); } catch (e) {}
        later(() => openPaymentsSheet(currentJob() || j));
      } catch (err) {
        console.error('[payment] reject failed', err);
        btn.disabled = false; btn.textContent = label;
        el('err').textContent = 'The photo did not upload, so nothing was changed. Try again, or remove the photo.';
      }
    }]]);
    draw();
  }
  // One payment: change how it was paid, or jump to the full edit form
  function openPaymentRow(j, idx) {
    const d = (j.deposits || [])[idx];
    if (!d) return;
    const menu = paySheet('Payment', usd(parseFloat(d.amount) || 0) + ' · ' + (cap(d.desc) || 'Payment'), d.date || '');
    if (!menu) return;
    const cur = payMeta(j, d).method || '';
    const rec = d.checkFile ? payPhoto(j, idx) : null;
    if (rec) {
      const what = !cur || cur === 'Check' ? 'check' : 'photo';
      const v = document.createElement('button');
      v.type = 'button'; v.className = 'rd-pay-view';
      v.setAttribute('aria-label', 'View ' + what + ' full size');
      v.innerHTML = '<span class="rd-pay-view-img"><i class="ti ' + (payPhotoIsPdf(rec) ? 'ti-file-type-pdf' : 'ti-photo') + '" aria-hidden="true"></i></span>'
        + '<span class="rd-pay-view-cap">Tap to view ' + what + ' full size</span>';
      v.addEventListener('click', e => { e.stopPropagation(); viewPayPhoto(j, idx); });
      menu.appendChild(v);
      loadPayPhoto(v.querySelector('.rd-pay-view-img'), rec);
    }
    menu.insertAdjacentHTML('beforeend', '<div class="rd-pay-lbl">Paid by</div>');
    const chips = document.createElement('div');
    chips.className = 'rd-pay-chips';
    PAY_METHODS.forEach(m => {
      const c = document.createElement('button');
      c.type = 'button'; c.className = 'rd-pay-chip' + (m === cur ? ' on' : ''); c.textContent = m;
      c.setAttribute('aria-pressed', String(m === cur));
      c.addEventListener('click', e => {
        e.stopPropagation();
        payMetaSet(j, d, { method: m });
        try { saveToStorage(); } catch (err) {}
        try { renderDetailPanel(); } catch (err) {}
        later(() => openPaymentsSheet(currentJob() || j));
      });
      chips.appendChild(c);
    });
    menu.appendChild(chips);
    payFoot(menu, [[(!cur || cur === 'Check') ? 'Check came back (rejected)' : 'Payment was rejected', 'warn', () => openRejectForm(j, idx)]]);
    payFoot(menu, [['Back', 'ghost', () => openPaymentsSheet(j)], ['Edit amount, date or photo', 'plain', () => {
      closeMenu();
      const body = $id('depBody'), head = $id('depAccHeader');
      if (head && body && (body.style.display === 'none' || !body.style.display && getComputedStyle(body).display === 'none')) head.click();
      const item = body && body.closest('.rd-fin-item');
      if (item) later(() => item.scrollIntoView({ block: 'center', behavior: 'smooth' }));
    }]]);
  }
  function openPaymentForm(j, replaces) {
    let left = 0;
    try { left = Math.max(0, jobAmountOwed(j) - jobDepositTotal(j)); } catch (e) {}
    const menu = replaces
      ? paySheet('Replacement', 'Record replacement', 'Replaces the ' + usd(parseFloat(replaces.amount) || 0) + ' ' + String(replaces.desc || 'payment') + ' returned ' + shortDay(replaces.returned))
      : paySheet('Add payment', 'Add payment', (j.name || 'Job') + (left > 0.5 ? ' · ' + usd(left) + ' still owed' : ''));
    if (!menu) return;
    const now = new Date(), today = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    const st = { method: (replaces && PAY_METHODS.includes(replaces.method)) ? replaces.method : 'Check', file: null };
    const form = document.createElement('div');
    form.className = 'rd-pay-form';
    form.innerHTML = '<div class="rd-pay-lbl">Paid by</div><div class="rd-pay-chips" data-k="method"></div>'
      + '<div class="rd-pay-grid"><label><span class="rd-pay-lbl">Amount</span><input class="rd-pay-in amt" data-k="amount" type="text" inputmode="decimal" placeholder="$0.00" autocomplete="off"></label>'
      + '<label><span class="rd-pay-lbl">Date</span><input class="rd-pay-in" data-k="date" type="date" value="' + today + '" max="' + today + '"></label></div>'
      + '<label><span class="rd-pay-lbl">What it’s for</span><select class="rd-pay-in" data-k="desc">' + PAY_DESCS.map(o => '<option value="' + o + '">' + cap(o) + '</option>').join('') + '</select></label>'
      + '<label><span class="rd-pay-lbl" data-k="refLbl"></span><input class="rd-pay-in" data-k="ref" type="text" autocomplete="off"></label>'
      + '<button type="button" class="rd-pay-photo" data-k="photo"><span data-k="photoT"></span><span class="rd-pay-photo-s" data-k="photoS"></span></button>'
      + '<input type="file" accept="image/*,application/pdf" data-k="file" hidden>'
      + '<div class="rd-pay-err" data-k="err" role="alert"></div>';
    menu.appendChild(form);
    const el = k => form.querySelector('[data-k="' + k + '"]');
    if (replaces && PAY_DESCS.includes(replaces.desc)) el('desc').value = replaces.desc;
    const REF = { Check: ['Check # (optional)', 'check photo'], Zelle: ['Confirmation # (optional)', 'Zelle screenshot'], Cash: ['Received by (optional)', 'receipt photo'], Card: ['Note (optional)', 'receipt photo'], Other: ['Note (optional)', 'photo'] };
    let saveBtn = null;
    const amount = () => Math.round((parseFloat(String(el('amount').value).replace(/[^0-9.]/g, '')) || 0) * 100) / 100;
    const draw = () => {
      el('method').querySelectorAll('button').forEach(b => { const on = b.textContent === st.method; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
      el('refLbl').textContent = REF[st.method][0];
      el('photoT').textContent = st.file ? st.file.name : 'Add ' + REF[st.method][1];
      el('photoS').textContent = st.file ? 'Tap to change' : 'Optional';
      el('photo').classList.toggle('has', !!st.file);
      if (saveBtn) saveBtn.textContent = amount() ? 'Save ' + st.method + ' · ' + usd(amount()) : 'Save payment';
    };
    PAY_METHODS.forEach(m => {
      const c = document.createElement('button');
      c.type = 'button'; c.className = 'rd-pay-chip'; c.textContent = m;
      c.addEventListener('click', e => { e.stopPropagation(); st.method = m; draw(); });
      el('method').appendChild(c);
    });
    el('amount').addEventListener('input', draw);
    el('photo').addEventListener('click', e => { e.stopPropagation(); el('file').click(); });
    el('file').addEventListener('change', () => { st.file = el('file').files[0] || null; draw(); });
    form.addEventListener('click', e => e.stopPropagation());
    payFoot(menu, [['Cancel', 'ghost', () => openPaymentsSheet(j)], ['Save payment', 'go', async btn => {
      if (!amount()) { el('err').textContent = 'Enter the amount received.'; el('amount').focus(); return; }
      el('err').textContent = '';
      btn.disabled = true; btn.textContent = st.file ? 'Uploading photo…' : 'Saving…';
      try {
        await addJobPayment(j.id, { amount: amount(), desc: el('desc').value, method: st.method, ref: el('ref').value, date: el('date').value, file: st.file, replaces: replaces ? replaces.id : undefined });
        closeMenu();
        try { toast(st.method + ' payment added · ' + usd(amount())); } catch (e) {}
      } catch (err) {
        console.error('[payment] save failed', err);
        btn.disabled = false; draw();
        el('err').textContent = 'The photo did not upload, so the payment was not saved. Try again, or remove the photo.';
      }
    }]]);
    saveBtn = menu.querySelector('.rd-pay-btn.go');
    draw();
  }

  // Money list: short lines, everything minimized. Tapping a line opens its
  // breakdown and the CRM's own form right underneath; tapping again closes it. The original cards stay
  // in the page, hidden, so every form, save and total runs exactly as before.
  function moneyList(j, holder) {
    const box = document.createElement('div');
    box.className = 'rd-fin';
    // open = the CRM has shown that part (it toggles inline display); fall back to the computed style
    const isOpen = el => {
      if (!el) return false;
      if (el.style.display) return el.style.display !== 'none';
      return el.isConnected ? getComputedStyle(el).display !== 'none' : false;
    };

    function line(opts, parent) {
      const wrap = document.createElement('div');
      wrap.className = 'rd-fin-item' + (opts.cls ? ' ' + opts.cls : '');
      const head = document.createElement(opts.header ? 'button' : 'div');
      head.className = 'rd-fin-row';
      if (opts.header) head.type = 'button';
      head.innerHTML = '<span class="rd-fin-name"></span><span class="rd-fin-r"><span class="rd-fin-v"></span></span>';
      head.querySelector('.rd-fin-name').textContent = opts.label;
      if (opts.header) {
        head.querySelector('.rd-fin-r').insertAdjacentHTML('beforeend', CHEVRON);
        head.setAttribute('aria-expanded', 'false');
      }
      wrap.appendChild(head);
      const slot = document.createElement('div');
      slot.className = 'rd-fin-slot';
      wrap.appendChild(slot);
      (opts.parts || []).forEach(p => { if (p) slot.appendChild(p); });
      const sync = () => {
        const open = isOpen(opts.body);
        wrap.classList.toggle('open', open);
        if (opts.header) head.setAttribute('aria-expanded', String(open));
      };
      if (opts.header) {
        head.addEventListener('click', e => {
          e.stopPropagation();
          opts.header.click();               // the CRM's own open/close (fills the form as before)
          requestAnimationFrame(sync);
        });
      }
      sync();
      (parent || box).appendChild(wrap);
      return { value: head.querySelector('.rd-fin-v'), name: head.querySelector('.rd-fin-name'), slot, sync };
    }

    const L = {};
    const stmt = contractStatement(j);
    if ($id('cpBreakdownSummary')) $id('cpBreakdownSummary').classList.add('rd-hidden');   // the statement replaces it
    L.contract = line({ label: 'Contract price', header: stmt.fakeHeader, body: stmt.wrap, parts: [stmt.wrap, $id('cpEditRow')] });
    L.supp = line({ label: 'Supplements', header: $id('suppHeader'), body: $id('suppBody'), parts: [$id('suppBody')] });
    L.checks = line({ label: 'Payments collected', header: $id('depAccHeader'), body: $id('depBody'), parts: [$id('depBody')] });
    // Expenses: the per-type breakdown only shows once the line is opened
    L.exp = line({ label: 'Expenses', header: $id('expAccHeader'), body: $id('expBody'), parts: [$id('expBody')], cls: 'cost' });
    // Net profit, Overhead and Commission are regular lines like the rest
    L.net = line({ label: 'Net profit', header: $id('profitHeader'), body: $id('profitPrintBtn'), parts: [$id('profitPrintBtn')], cls: 'net' });
    const ovEditable = !!$id('ovChev');
    L.over = line({ label: 'Overhead', header: ovEditable ? $id('ovHeader') : null, body: $id('ovBody'), parts: [$id('ovBody')] });
    L.comm = line({ label: 'Commission', header: $id('commAccHeader'), body: $id('jobCommBody'), parts: [$id('jobCommBody')], cls: 'comm' });

    const set = (el, text) => { if (el.textContent !== text) el.textContent = text; };
    const draw = () => {
      const job = currentJob() || j;
      set(L.contract.value, cleanUsd($id('cpDisplay') && $id('cpDisplay').textContent));
      let supp = 0;
      try { supp = supplementsApprovedTotal(job) || 0; } catch (e) {}
      set(L.supp.value, supp ? usd(supp, '+') : '$0');
      L.supp.value.classList.toggle('zero', !supp);
      set(L.checks.value, cleanUsd($id('summaryDeposits') && $id('summaryDeposits').textContent));
      const byCat = {};
      let total = 0;
      (job.expenses || []).forEach(e => {
        let v = 0;
        try { v = moneyValue(e.amount); } catch (err) { v = parseFloat(e.amount) || 0; }
        if (!v) return;
        const c = e.cat || 'Other';
        byCat[c] = (byCat[c] || 0) + v;
        total += c === 'Returns' ? -Math.abs(v) : Math.abs(v);
      });
      set(L.exp.value, total ? usd(total, '-') : '$0');
      const n = num($id('profitNet') && $id('profitNet').textContent);
      set(L.net.value, n == null ? '—' : usd(n));
      L.net.value.classList.toggle('neg', n != null && n < 0);
      const pct = $id('overheadPctLabel');
      set(L.over.value, cleanUsd($id('overheadAmt') && $id('overheadAmt').textContent));
      set(L.over.name, 'Overhead' + (pct && pct.textContent ? ' (' + pct.textContent.trim() + ')' : ''));
      set(L.comm.value, cleanUsd($id('commAccTotal') && $id('commAccTotal').textContent));
      Object.values(L).forEach(l => l.sync());
      if (stmt.wrap.style.display !== 'none') stmt.draw();   // also brings back "Edit breakdown" after a save
      rowMenus(box);
      amountHints(box);
      overheadSwitch(box, job);
    };
    watch([holder, box], draw);
    requestAnimationFrame(draw);   // once more after the list is on screen
    return box;
  }

  function roofTiles(j, calc) {
    const wrap = document.createElement('div');
    wrap.className = 'rd-roof';
    const est = j.roofEstimate && j.roofEstimate.totalSqFt > 0 ? j.roofEstimate : null;
    const qm = document.createElement('button');
    qm.type = 'button';
    qm.className = 'rd-roof-tile accent';
    qm.innerHTML = '<span class="rd-roof-l">Quick Measure</span><span class="rd-roof-v"></span><span class="rd-roof-s"></span>';
    qm.querySelector('.rd-roof-v').textContent = est ? (Number(est.totalSquares) || 0).toFixed(1) + ' sqs' : 'Not measured';
    qm.querySelector('.rd-roof-s').textContent = est ? Math.round(est.totalSqFt).toLocaleString() + ' sq ft · tap to redo' : 'Tap to measure the roof';
    qm.addEventListener('click', e => {
      e.stopPropagation();
      const b = $id('quickMeasureBtn');
      if (b) b.click(); else if (typeof openQuickMeasure === 'function') openQuickMeasure();
    });
    wrap.appendChild(qm);

    const mc = document.createElement('button');
    mc.type = 'button';
    mc.className = 'rd-roof-tile';
    mc.setAttribute('aria-expanded', String(calcOpen));
    mc.innerHTML = '<span class="rd-roof-l">Min. contract</span><span class="rd-roof-v"></span><span class="rd-roof-s"></span>';
    const src = $id('ccContract');
    watch([src], () => {
      const v = num(src && src.textContent);
      mc.querySelector('.rd-roof-v').textContent = v ? usd(v) : (est ? 'Open' : 'Needs measure');
      mc.querySelector('.rd-roof-s').textContent = calcOpen ? 'Hide calculator' : 'Open calculator';
    });
    if (calc) {
      calc.classList.toggle('rd-hidden', !calcOpen);
      mc.addEventListener('click', e => {
        e.stopPropagation();
        calcOpen = !calcOpen;
        calc.classList.toggle('rd-hidden', !calcOpen);
        mc.setAttribute('aria-expanded', String(calcOpen));
        mc.querySelector('.rd-roof-s').textContent = calcOpen ? 'Hide calculator' : 'Open calculator';
      });
    }
    wrap.appendChild(mc);
    return wrap;
  }

  function section(parent, title, cls) {
    const s = document.createElement('section');
    s.className = 'rd-sec' + (cls ? ' ' + cls : '');
    if (title) {
      const h = document.createElement('h3');
      h.className = 'rd-sec-title';
      h.textContent = title;
      s.appendChild(h);
    }
    parent.appendChild(s);
    return s;
  }
  function collapsible(parent, title, sub, isOpen, onToggle) {
    const s = section(parent, '', 'rd-tools' + (isOpen ? ' open' : ''));
    const head = document.createElement('button');
    head.type = 'button';
    head.className = 'rd-tools-head';
    head.setAttribute('aria-expanded', String(isOpen));
    head.innerHTML = '<span class="rd-tools-t"><span class="rd-sec-title"></span><span class="rd-tools-sub"></span></span>' + CHEVRON;
    head.querySelector('.rd-sec-title').textContent = title;
    head.querySelector('.rd-tools-sub').textContent = sub;
    const body = document.createElement('div');
    body.className = 'rd-tools-body';
    const set = open => { s.classList.toggle('open', open); head.setAttribute('aria-expanded', String(open)); onToggle(open); };
    head.addEventListener('click', e => { e.stopPropagation(); set(!s.classList.contains('open')); });
    s.appendChild(head);
    s.appendChild(body);
    return { body, set };
  }

  function nextStageName(j) {
    try {
      const cols = columnsForPipeline(pipelineForJob(j)?.id);
      const i = cols.findIndex(c => c.id === j.col);
      return cols[i + 1] ? cols[i + 1].name : '';
    } catch (e) { return ''; }
  }

  function rebuildOverview(panel, j) {
    const body = panel.querySelector('#dpBody');
    if (!body || body.querySelector('.rd-ov')) return;
    const q = s => body.querySelector(s);
    const twoCol = q('.two-col');
    if (!twoCol || twoCol.children.length < 2) return;   // unexpected layout: leave the original as is
    const leftCol = twoCol.children[0];

    const jobBar = q('.job-bar');
    const checklist = q('.checklist-box');
    const contact = leftCol.querySelector(':scope > .dp-card');
    const textBtn = q('button[onclick^="textLeadWithCard"]');
    const btnRow = textBtn ? textBtn.parentElement : null;
    const logBtn = q('button[onclick^="openLogContact"]');
    const lastContact = logBtn ? logBtn.closest('.dp-card') : null;
    const zoho = q('#zohoSyncBtn') ? q('#zohoSyncBtn').closest('.dp-card') : null;
    const wx = q('#jobWxBox');
    const measure = q('#quickMeasureBtn') ? q('#quickMeasureBtn').closest('.dp-card') : null;
    const calc = q('#contractCalcCard');
    const moneyCards = ['#contractSummaryCard', '#expAcc', '#profitCard', '#overheadCard', '#commAcc'].map(q).filter(Boolean);
    const meta = Array.from(body.querySelectorAll('.meta-table')).map(t => t.closest('.dp-card')).find(c => c && /Created By/i.test(c.textContent)) || null;
    const actions = q('#dpMove') ? q('#dpMove').parentElement : null;

    const ov = document.createElement('div');
    ov.className = 'rd-ov';
    body.insertBefore(ov, body.firstChild);   // in the page from the start, so lookups by id keep working


    // Lost lead: why, when to try again, Reopen (crm-lost.js). First, so it can't be missed.
    const lostCard = window.crmLost ? crmLost.card(j) : null;
    if (lostCard) section(ov, 'Lost').appendChild(lostCard);

    // 2. Customer & claim (Save to phone contacts is the green icon on the name row)
    const cust = section(ov, 'Customer & claim');
    // "Save to contacts" sits on the title line, right-aligned
    if (typeof saveJobContactToPhone === 'function') {
      const t = cust.querySelector('.rd-sec-title');
      const head = document.createElement('div');
      head.className = 'rd-sec-head';
      cust.insertBefore(head, t);
      head.appendChild(t);
      const sv = document.createElement('button');
      sv.type = 'button';
      sv.className = 'rd-sec-save';
      sv.innerHTML = ICON('ti-user-plus') + '<span>Save to contacts</span>';
      sv.addEventListener('click', e => { e.stopPropagation(); saveJobContactToPhone(j.id); });
      head.appendChild(sv);
    }
    if (contact) cust.appendChild(contact);

    // Google review request (shows once the build is complete)
    const reviewCard = window.crmReview ? crmReview.card(j) : null;
    if (reviewCard) section(ov, 'Review').appendChild(reviewCard);

    // 3. Next step
    const next = section(ov, 'Next step');
    [checklist, lastContact].forEach(el => el && next.appendChild(el));

    // 4. Money: tiles + one list where each line opens its own form
    const mon = section(ov, 'Money');
    mon.appendChild(moneyTiles(j));
    const holder = document.createElement('div');      // the CRM's own money cards, kept but hidden
    holder.className = 'rd-hidden rd-money-src';
    moneyCards.forEach(el => holder.appendChild(el));
    mon.appendChild(holder);                            // in the page first, so the list can find the forms
    mon.insertBefore(moneyList(j, holder), holder);
    if (zoho) mon.insertBefore(zoho, holder);

    // 5. Roof & min. contract (always visible)
    const roof = section(ov, 'Roof & min. contract');
    roof.appendChild(roofTiles(j, calc));
    if (calc) roof.appendChild(calc);

    // 5b. Estimates, orders & invoices: these buttons live inside the calculator
    // card in the CRM; pull them out so they stay one tap away.
    const DOC_BTN = /openInsuranceEstimator|activeTab='quote'|activeTab='contract'|openAbcMaterialCalc|openSubVoucher|openCommVoucher|openFinalInvoice/;
    const docBtns = calc ? Array.from(calc.querySelectorAll('button[onclick]')).filter(b => DOC_BTN.test(b.getAttribute('onclick') || '')) : [];
    if (docBtns.length) {
      const docs = collapsible(ov, 'Estimates, orders & invoices', 'Quote · Contract · Material order · Final invoice', docsOpen, open => { docsOpen = open; });
      const dgrid = document.createElement('div');
      dgrid.className = 'rd-links rd-docs';
      docBtns.forEach(b => dgrid.appendChild(b));
      docs.body.appendChild(dgrid);
    }

    // 6. Quick links
    const links = collapsible(ov, 'Quick links', 'Customer portal · Inspection · COC · Weather DOL · Schedule', linksOpen, open => { linksOpen = open; });
    const grid = document.createElement('div');
    grid.className = 'rd-links';
    if (jobBar) jobBar.querySelectorAll('.ap-pill').forEach(p => grid.appendChild(p));
    links.body.appendChild(grid);

    // 7. More tools (closed)
    const tools = collapsible(ov, 'More tools', 'Roofr import · Demand Estimate · Weather', toolsOpen, open => { toolsOpen = open; });
    [measure, wx].forEach(el => el && tools.body.appendChild(el));

    // 8. Job info
    if (meta) {
      const info = collapsible(ov, 'Job info', 'Created by · Assigned to · Date · Source', infoOpen, open => { infoOpen = open; });
      info.body.appendChild(meta);
    }

    // Anything not placed above (e.g. a card added to the CRM later) still shows
    const leftovers = Array.from(twoCol.children).flatMap(c => Array.from(c.children)).filter(el => el !== btnRow && el !== actions);
    if (leftovers.length) {
      const more = section(ov, 'More');
      leftovers.forEach(el => more.appendChild(el));
    }

    // The old Text Lead / Send Card row is replaced by the quick actions;
    // kept (hidden) so nothing that looks for it breaks.
    if (btnRow) { btnRow.classList.add('rd-hidden'); ov.appendChild(btnRow); }

    if (actions) {
      actions.classList.add('rd-actionbar');
      const mv = actions.querySelector('#dpMove');
      const nm = nextStageName(j);
      if (mv && nm) {
        mv.innerHTML = '<span></span>' + ICON('ti-arrow-right');
        mv.firstChild.textContent = 'Move to ' + nm;
      }
      ov.appendChild(actions);
    }

    // Quick actions stay pinned at the bottom of the screen while scrolling
    const qa = quickActions(j);
    qa.classList.add('rd-qa-bar');
    ov.appendChild(qa);

    // Shorter label so Add Expense and Upload invoice fit side by side on a phone
    const abc = $id('abcImportBtn');
    if (abc) {
      const t = Array.from(abc.childNodes).find(n => n.nodeType === 3 && /Upload Invoice/i.test(n.textContent));
      if (t) t.textContent = 'Upload invoice';
      abc.title = 'Upload a supplier invoice (PDF)';
    }

    twoCol.remove();
    if (jobBar && !jobBar.querySelector('.ap-pill')) jobBar.remove();
  }

  function decorate() {
    if (!document.documentElement.classList.contains('ui-new')) return;
    const panel = $id('detailPanel');
    const j = currentJob();
    if (!panel || !j) return;
    closeMenu();
    panel.classList.add('rd-job');
    decorateHeader(panel, j);
    if (currentTab() === 'overview') rebuildOverview(panel, j);
  }

  // Expense groups (Materials, Labor...) start closed; the CRM opens a group
  // unless it is marked false, so unknown groups read as closed here.
  function closedGroups() {
    return new Proxy({}, { get: (t, k) => (k in t ? t[k] : false) });
  }
  function resetForNewJob() {
    const j = currentJob();
    if (!j || j.id === lastJobId) return;
    lastJobId = j.id;
    toolsOpen = calcOpen = docsOpen = linksOpen = infoOpen = false;
    window._expCatOpen = closedGroups();
  }

  function init() {
    if (typeof window.renderDetailPanel !== 'function' || window.renderDetailPanel.__rd) return;
    const original = window.renderDetailPanel;
    const wrapped = function () {
      try { resetForNewJob(); } catch (e) {}
      const r = original.apply(this, arguments);
      try { decorate(); } catch (e) { console.warn('job screen redesign skipped', e); }
      return r;
    };
    wrapped.__rd = true;
    window.renderDetailPanel = wrapped;
    const ov = $id('detailOverlay');
    if (ov && ov.classList.contains('open')) { try { decorate(); } catch (e) {} }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

/* ── Edit Job / New Job form (new look): folded sections, labels on every field ──
   Re-arranges the CRM's own form fields into sections, so saving, the address
   suggestions, the claim-amount math and the drafts all keep working as before. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  let built = false;
  const S = {};          // section id -> {wrap, head, sub, body}

  const money = v => {
    const n = parseFloat(String(v || '').replace(/[^0-9.\-]/g, ''));
    return isFinite(n) && n ? '$' + Math.round(n).toLocaleString('en-US') : '';
  };
  const val = id => { const e = $(id); return e ? String(e.value || '').trim() : ''; };
  const selText = id => { const e = $(id); if (!e || !e.value) return ''; const o = e.options[e.selectedIndex]; return o ? o.textContent.trim() : ''; };

  function field(label, el, opts) {
    opts = opts || {};
    if (!el) return null;
    const f = document.createElement('div');
    f.className = 'rf-f' + (opts.cls ? ' ' + opts.cls : '');
    const l = document.createElement('label');
    l.textContent = label;
    if (el.id) l.htmlFor = el.id;
    f.appendChild(l);
    if (opts.extra) l.appendChild(opts.extra);
    f.appendChild(opts.box || el);
    if (el.placeholder) el.placeholder = el.placeholder.replace(/\s*\(try[^)]*\)/i, '').replace(/\s*\(e\.g\.[^)]*\)/i, '');
    return f;
  }
  function row(cls, items) {
    const r = document.createElement('div');
    r.className = 'rf-row ' + cls;
    items.filter(Boolean).forEach(i => r.appendChild(i));
    return r;
  }
  function section(id, icon, title, parent) {
    const wrap = document.createElement('div');
    wrap.className = 'rf-sec';
    wrap.dataset.sec = id;
    wrap.innerHTML = '<button type="button" class="rf-head"><span class="rf-ic"><i class="ti ' + icon + '"></i></span>' +
      '<span class="rf-tt"><b></b><span class="rf-sub"></span></span><i class="ti ti-chevron-down rf-chev"></i></button><div class="rf-body"></div>';
    wrap.querySelector('b').textContent = title;
    wrap.querySelector('.rf-head').addEventListener('click', () => wrap.classList.toggle('open'));
    parent.appendChild(wrap);
    S[id] = { wrap, sub: wrap.querySelector('.rf-sub'), body: wrap.querySelector('.rf-body') };
    return S[id].body;
  }
  const dollarBox = id => { const i = $(id); if (!i) return null; i.classList.add('rf-inbox'); i.parentElement.classList.add('rf-box'); return i.parentElement; };

  function build() {
    const modal = document.querySelector('#addJobModal .modal');
    if (!modal || built) return;
    const head = modal.children[0], body = modal.children[1], foot = modal.children[2];
    if (!head || !body || !$('f-firstname')) return;
    built = true;
    modal.classList.add('rf-modal'); head.classList.add('rf-top'); body.classList.add('rf-scroll'); if (foot) foot.classList.add('rf-foot');
    const old = Array.from(body.children);
    const host = document.createElement('div');
    host.className = 'rf-secs';
    body.appendChild(host);

    // Customer
    let b = section('cust', 'ti-user', 'Customer', host);
    b.appendChild(row('g1', [field('First name', $('f-firstname'))]));
    b.appendChild(row('g1', [field('Last name', $('f-lastname'))]));
    b.appendChild(row('g-ext', [field('Phone', $('f-phone')), field('Ext.', $('f-ext'))]));
    b.appendChild(row('g1', [field('Email', $('f-email'))]));
    b.appendChild(row('g1', [field('Lead source', $('f-source'))]));

    // Property
    b = section('prop', 'ti-map-pin', 'Property', host);
    const gps = $('aj-gpsBtn');
    if (gps) gps.classList.add('rf-gps');
    const streetWrap = $('f-street') && $('f-street').closest('.addr-autocomplete-wrap');
    b.appendChild(row('g1', [field('Street', $('f-street'), { box: streetWrap || $('f-street'), extra: gps })]));
    b.appendChild(row('g1', [field('Apt / suite', $('f-apt'))]));
    b.appendChild(row('g-csz', [field('City', $('f-city')), field('State', $('f-state')), field('ZIP', $('f-zip'))]));

    // Team & stage
    b = section('team', 'ti-users', 'Team & stage', host);
    const assign = $('aj-dropTrigger') && $('aj-dropTrigger').parentElement;
    b.appendChild(row('g1', [field('Assigned to', $('aj-dropTrigger'), { box: assign })]));
    b.appendChild(row('g1', [field('Stage', $('f-stage'))]));
    b.appendChild(row('g-pm', [field('Project manager', $('f-pm')), field('PM fee', $('f-pmFee'))]));

    // Insurance claim (with the on/off switch)
    b = section('ins', 'ti-shield-check', 'Insurance claim', host);
    const tog = $('aj-insToggle');
    const togRow = document.createElement('div');
    togRow.className = 'rf-toggle';
    togRow.innerHTML = '<span>This is an insurance claim</span>';
    if (tog) togRow.appendChild(tog);
    b.appendChild(togRow);
    const insBox = document.createElement('div');
    insBox.className = 'rf-insonly';
    insBox.appendChild(row('g2', [field('Carrier', $('f-carrier')), field('Claim type', $('f-claimtype'))]));
    insBox.appendChild(row('g2', [field('Claim #', $('f-claimnum')), field('Policy #', $('f-policynum'))]));
    const dol = $('f-dol');
    insBox.appendChild(row('g2', [field('Date of loss', dol, { box: dollarBox('f-dol') }), field('Claim status', $('f-claimstatus'))]));
    b.appendChild(insBox);

    // Claim amounts
    b = section('amt', 'ti-currency-dollar', 'Claim amounts', host);
    b.appendChild(row('g2', [field('RCV (claim amount)', $('f-rcv'), { box: dollarBox('f-rcv') }), field('Deductible', $('f-deductible'), { box: dollarBox('f-deductible') })]));
    b.appendChild(row('g2', [field('Recoverable dep.', $('f-recovdep'), { box: dollarBox('f-recovdep') }), field('Non-recov. dep.', $('f-nonrecovdep'), { box: dollarBox('f-nonrecovdep') })]));
    const acv = field('ACV (RCV − depreciation)', $('f-acv'), { box: dollarBox('f-acv'), cls: 'rf-result', extra: $('f-acv-status') });
    const net = field('Net claim (ACV − deductible)', $('f-netclaim'), { box: dollarBox('f-netclaim'), cls: 'rf-result', extra: $('f-netclaim-status') });
    b.appendChild(row('g1', [acv]));
    b.appendChild(row('g1', [net]));
    const tip = document.createElement('div');
    tip.className = 'rf-hint';
    tip.textContent = 'Fill in any 4 and the 5th works itself out. ACV syncs with the Loss Statement. Tip: you can type math, like 800+1200.';
    b.appendChild(tip);

    // Adjuster
    b = section('adj', 'ti-user-search', 'Adjuster', host);
    b.appendChild(row('g2', [field('Adjuster name', $('f-adjname')), field('Adjuster phone', $('f-adjphone'))]));
    b.appendChild(row('g1', [field('Insurance email (for depreciation release)', $('f-insemail'))]));
    b.appendChild(row('g1', [field('Adjuster inspection date', $('f-inspdate'))]));

    // Notes
    b = section('notes', 'ti-notes', 'Claim notes', host);
    b.appendChild(row('g1', [field('Notes', $('f-claimnotes'))]));

    // The old containers are now empty shells; keep search + draft banner.
    old.forEach(el => { if (el.id !== 'aj-searchWrap' && el.id !== 'aj-draftBanner' && !host.contains(el)) el.classList.add('rf-emptied'); });

    body.addEventListener('input', summarize);
    body.addEventListener('change', summarize);
    const insFields = $('aj-insFields');
    if (insFields) new MutationObserver(syncIns).observe(insFields, { attributes: true, attributeFilter: ['style'] });
    const dd = $('aj-dropDisplay');
    if (dd) new MutationObserver(summarize).observe(dd, { childList: true, subtree: true, characterData: true });
  }

  function insOn() { const f = $('aj-insFields'); return !!(f && f.style.display !== 'none'); }
  function syncIns() {
    const on = insOn();
    ['amt', 'adj', 'notes'].forEach(k => { if (S[k]) S[k].wrap.classList.toggle('rf-off', !on); });
    const box = document.querySelector('#addJobModal .rf-insonly');
    if (box) box.style.display = on ? '' : 'none';
    summarize();
  }
  function summarize() {
    if (!built) return;
    const set = (k, t) => { if (S[k]) S[k].sub.textContent = t; };
    const name = [val('f-firstname'), val('f-lastname')].filter(Boolean).join(' ');
    set('cust', [name, val('f-phone')].filter(Boolean).join(' · ') || 'Name, phone, email');
    set('prop', [val('f-street'), val('f-city')].filter(Boolean).join(', ') || 'No address yet');
    const who = ($('aj-dropDisplay') ? $('aj-dropDisplay').textContent.trim() : '').replace(/^[—–\-\s]+/, '').replace(/^Select team member…$/, 'Unassigned');
    const stg = selText('f-stage'); const stage = stg === stg.toUpperCase() ? stg.toLowerCase().replace(/\b\w/g, c => c.toUpperCase()) : stg;
    set('team', [stage, who || 'Unassigned', val('f-pm') ? selText('f-pm') : 'No PM'].filter(Boolean).join(' · '));
    set('ins', insOn() ? ([val('f-carrier'), val('f-claimnum') ? '#' + val('f-claimnum') : '', selText('f-claimstatus')].filter(Boolean).join(' · ') || 'Insurance claim — details not added') : 'Not an insurance claim');
    set('amt', [money(val('f-rcv')) ? 'RCV ' + money(val('f-rcv')) : '', money(val('f-netclaim')) ? 'Net claim ' + money(val('f-netclaim')) : ''].filter(Boolean).join(' · ') || 'No amounts yet');
    set('adj', val('f-adjname') || 'Not added yet');
    const n = val('f-claimnotes');
    set('notes', n ? (n.length > 48 ? n.slice(0, 48) + '…' : n) : 'No notes');
    const top = document.querySelector('#addJobModal .rf-top');
    if (top) top.dataset.who = name;
  }
  function onOpen() {
    build();
    if (!built) return;
    const editing = /edit/i.test(($('aj-modalTitle') || {}).textContent || '');
    const openNow = editing ? [] : ['cust', 'prop', 'team'];
    Object.keys(S).forEach(k => S[k].wrap.classList.toggle('open', openNow.includes(k)));
    syncIns();
    setTimeout(() => {   // after the CRM finishes filling the fields
      summarize();
      const sub = $('aj-modalSubtitle'), nm = [val('f-firstname'), val('f-lastname')].filter(Boolean).join(' ');
      if (editing && sub && nm) sub.textContent = nm;
    }, 60);
    const sc = document.querySelector('#addJobModal .rf-scroll'); if (sc) sc.scrollTop = 0;
    // "Add email" / "Add insurance info" etc.: open that section and put the cursor in the field
    const focus = window.__ajFocus; window.__ajFocus = null;
    const FOCUS = { phone: ['cust', 'f-phone'], email: ['cust', 'f-email'], carrier: ['ins', 'f-carrier'] };
    if (focus && FOCUS[focus]) {
      const [sec, fid] = FOCUS[focus];
      if (S[sec]) S[sec].wrap.classList.add('open');
      setTimeout(() => {
        const el = $(fid); if (!el) return;
        el.scrollIntoView({ block: 'center', behavior: 'smooth' });
        try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); }
      }, 120);
    }
  }
  // If Save stops on a missing name, open Customer so the reason is visible.
  document.addEventListener('click', e => {
    if (!e.target.closest || !e.target.closest('#saveJob') || !built) return;
    if (!val('f-firstname') && !val('f-lastname') && S.cust) S.cust.wrap.classList.add('open');
  }, true);

  function init() {
    const m = $('addJobModal');
    if (!m) return;
    let was = m.classList.contains('open');
    new MutationObserver(() => { const now = m.classList.contains('open'); if (now && !was) onOpen(); was = now; }).observe(m, { attributes: true, attributeFilter: ['class'] });
    if (m.classList.contains('open')) onOpen();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
