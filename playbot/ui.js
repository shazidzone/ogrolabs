/* PlayBot UI kit - icons, layout shell and small components shared by the dashboard and the admin panel.
   Plain DOM calls only: no innerHTML, no inline style attributes (CSP: style-src 'self'). */
(function () {
  'use strict';
  const { t, h } = PB;
  const NS = 'http://www.w3.org/2000/svg';

  // ---------------------------------------------------------------- icons (24x24 line icons, stroke = currentColor)
  const C = (cx, cy, r) => ({ t: 'circle', cx, cy, r });
  const R = (x, y, width, height, rx) => ({ t: 'rect', x, y, width, height, rx });
  const ICONS = {
    grid: [R(3, 3, 7, 9, 1), R(14, 3, 7, 5, 1), R(14, 12, 7, 9, 1), R(3, 16, 7, 5, 1)],
    list: ['m3 17 2 2 4-4', 'm3 7 2 2 4-4', 'M13 6h8', 'M13 12h8', 'M13 18h8'],
    key: [C(7.5, 15.5, 4.5), 'M10.7 12.3 20 3', 'm16 7 3 3', 'm14 9 2 2'],
    bell: ['M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9', 'M10.3 21a1.94 1.94 0 0 0 3.4 0'],
    receipt: ['M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z', 'M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8', 'M12 17.5v-11'],
    card: [R(2, 5, 20, 14, 2), 'M2 10h20'],
    shield: ['M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z', 'm9 12 2 2 4-4'],
    check: ['M20 6 9 17l-5-5'],
    copy: [R(8, 8, 14, 14, 2), 'M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2'],
    menu: ['M4 6h16', 'M4 12h16', 'M4 18h16'],
    x: ['M18 6 6 18', 'm6 6 12 12'],
    logout: ['M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4', 'm16 17 5-5-5-5', 'M21 12H9'],
    users: ['M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2', C(9, 7, 4), 'M22 21v-2a4 4 0 0 0-3-3.87', 'M16 3.13a4 4 0 0 1 0 7.75'],
    sliders: ['M4 21v-7', 'M4 10V3', 'M12 21v-9', 'M12 8V3', 'M20 21v-5', 'M20 12V3', 'M1 14h6', 'M9 8h6', 'M17 16h6'],
    wallet: ['M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1', 'M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4'],
    tag: ['M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z', C(7.5, 7.5, 0.5)],
    arrow: ['M5 12h14', 'm12 5 7 7-7 7'],
    back: ['m12 19-7-7 7-7', 'M19 12H5'],
    alert: ['m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3', 'M12 9v4', 'M12 17h.01'],
    info: [C(12, 12, 10), 'M12 16v-4', 'M12 8h.01'],
    ok: [C(12, 12, 10), 'm9 12 2 2 4-4'],
    upload: ['M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4', 'm17 8-5-5-5 5', 'M12 3v12'],
    file: ['M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7z', 'M14 2v4a2 2 0 0 0 2 2h4'],
    mail: [R(2, 4, 20, 16, 2), 'm22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7'],
    search: [C(11, 11, 8), 'm21 21-4.3-4.3'],
    trash: ['M3 6h18', 'M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6', 'M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2'],
    zap: ['M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z'],
    undo: ['M3 7v6h6', 'M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13'],
    lock: [R(3, 11, 18, 11, 2), 'M7 11V7a5 5 0 0 1 10 0v4'],
    send: ['m22 2-7 20-4-9-9-4z', 'M22 2 11 13'],
    chevron: ['m6 9 6 6 6-6'],
    terminal: ['m4 17 6-6-6-6', 'M12 19h8'],
    clock: [C(12, 12, 10), 'M12 6v6l4 2'],
    phone: [R(5, 2, 14, 20, 2), 'M12 18h.01'],
    chart: ['M3 3v16a2 2 0 0 0 2 2h16', 'M18 17V9', 'M13 17V5', 'M8 17v-3'],
    edit: ['M12 20h9', 'M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z'],
    plus: ['M5 12h14', 'M12 5v14'],
    external: ['M15 3h6v6', 'M10 14 21 3', 'M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6'],
    rocket: ['M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z', 'm12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z', 'M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0', 'M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5'],
  };

  function icon(name, size) {
    const svg = document.createElementNS(NS, 'svg');
    const set = (el, a) => { Object.keys(a).forEach((k) => el.setAttribute(k, String(a[k]))); return el; };
    set(svg, { viewBox: '0 0 24 24', width: size || 18, height: size || 18, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.75, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', focusable: 'false', class: 'ic' });
    (ICONS[name] || ICONS.info).forEach((p) => {
      if (typeof p === 'string') svg.appendChild(set(document.createElementNS(NS, 'path'), { d: p }));
      else { const a = Object.assign({}, p); const tag = a.t; delete a.t; svg.appendChild(set(document.createElementNS(NS, tag), a)); }
    });
    return svg;
  }

  // ---------------------------------------------------------------- small helpers
  const hasCls = (el, c) => (' ' + (el.className || '') + ' ').indexOf(' ' + c + ' ') >= 0;
  function setCls(el, c, on) {
    const list = String(el.className || '').split(/\s+/).filter(Boolean).filter((x) => x !== c);
    if (on) list.push(c);
    el.className = list.join(' ');
  }
  const focusEl = (el) => { if (el && typeof el.focus === 'function') el.focus(); };
  const scrollToEl = (el) => { if (el && typeof el.scrollIntoView === 'function') el.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  const scrollTop = () => { if (typeof window.scrollTo === 'function') window.scrollTo(0, 0); };

  function logo(opts) {
    const o = opts || {};
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 32 32'); svg.setAttribute('width', o.size || 28); svg.setAttribute('height', o.size || 28);
    svg.setAttribute('class', 'logo-mark'); svg.setAttribute('aria-hidden', 'true');
    const rect = document.createElementNS(NS, 'rect');
    ['x', 'y'].forEach((k) => rect.setAttribute(k, 0)); rect.setAttribute('width', 32); rect.setAttribute('height', 32); rect.setAttribute('rx', 8);
    const tri = document.createElementNS(NS, 'path'); tri.setAttribute('d', 'M11 8.5v15l12-7.5z');
    svg.appendChild(rect); svg.appendChild(tri);
    return h('span', { class: 'logo' + (o.cls ? ' ' + o.cls : '') }, svg, h('span', { class: 'logo-text' }, 'Play', h('b', null, 'Bot')));
  }

  // ---------------------------------------------------------------- components
  let uid = 0;
  function field(label, input, hint, cls, ctl) {
    const el = ctl || input;
    const tag = el && el.tagName ? String(el.tagName).toLowerCase() : '';
    const isCtl = tag === 'input' || tag === 'select' || tag === 'textarea';
    let id = null;
    if (isCtl) { id = el.id || 'f' + (++uid); el.setAttribute('id', id); }
    return h('div', { class: 'field' + (cls ? ' ' + cls : '') }, h('label', { for: id, text: label }), input, hint ? h('div', { class: 'hint', text: hint }) : null);
  }
  function check(input, text) { return h('label', { class: 'check' }, input, h('span', { text })); }

  const ALERT_IC = { ok: 'ok', warn: 'alert', err: 'alert', info: 'info' };
  function alert(kind, content, extra) {
    return h('div', { class: 'alert ' + kind + (extra ? ' ' + extra : ''), role: kind === 'err' ? 'alert' : null },
      icon(ALERT_IC[kind] || 'info', 18), h('div', { class: 'alert-body' }, content));
  }

  function head(title, sub, actions) {
    return h('div', { class: 'page-head' }, h('div', { class: 'grow' }, h('h1', { text: title }), sub ? h('p', { class: 'sub', text: sub }) : null), actions ? h('div', { class: 'page-actions' }, actions) : null);
  }

  function card(o, ...kids) {
    o = o || {};
    const hd = o.title || o.actions ? h('div', { class: 'card-head' },
      o.icon ? h('span', { class: 'card-ic' }, icon(o.icon, 18)) : null,
      h('div', { class: 'grow' }, o.title ? h('h2', { text: o.title }) : null, o.sub ? h('p', { class: 'sub', text: o.sub }) : null),
      o.actions || null) : null;
    return h('section', { class: 'card' + (o.cls ? ' ' + o.cls : ''), id: o.id || null }, hd, h('div', { class: 'card-body' }, kids));
  }

  function stat(label, value, sub, tone) {
    return h('div', { class: 'stat' + (tone ? ' ' + tone : '') }, h('div', { class: 'l', text: label }), h('div', { class: 'n', text: value }), sub ? h('div', { class: 'd', text: sub }) : null);
  }

  function empty(ic, title, text, action) {
    return h('div', { class: 'empty' }, h('span', { class: 'empty-ic' }, icon(ic || 'info', 22)), h('div', { class: 'empty-t', text: title }), text ? h('p', { class: 'empty-p', text }) : null, action || null);
  }

  function bar(pct, cls) {
    const i = h('i', { class: cls || '' });
    i.style.width = Math.max(0, Math.min(100, pct)) + '%';
    return h('div', { class: 'bar', role: 'progressbar', 'aria-valuenow': Math.round(pct), 'aria-valuemin': 0, 'aria-valuemax': 100 }, i);
  }

  /** cell wrapper: UI.td(content, 'mono') */
  const td = (content, cls) => ({ __td: true, cls: cls || '', content });
  function tr(headers, cells) {
    return h('tr', null, cells.map((c, i) => {
      const w = c && c.__td ? c : td(c);
      const lbl = headers[i] || '';
      return h('td', { 'data-label': lbl, class: (w.cls + (lbl ? '' : ' actions-cell')).trim() }, w.content);
    }));
  }
  /** Responsive table: a normal table on desktop, stacked cards on phones (td[data-label]). */
  function table(headers, rows, cls) {
    const tbody = h('tbody', null, rows.map((r) => tr(headers, r)));
    const wrap = h('div', { class: 'tbl-wrap' }, h('table', { class: 'tbl' + (cls ? ' ' + cls : '') },
      h('thead', null, h('tr', null, headers.map((x) => h('th', { scope: 'col', text: x })))), tbody));
    wrap.tbody = tbody;
    return wrap;
  }

  function code(text, label) {
    return h('div', { class: 'code' },
      h('div', { class: 'code-bar' }, h('span', { class: 'code-label', text: label || '' }),
        h('button', { class: 'code-copy', type: 'button', onclick: () => PB.copy(text) }, icon('copy', 14), t('copy'))),
      h('pre', { text }));
  }

  function steps(keys, cls) {
    return h('ol', { class: 'steps' + (cls ? ' ' + cls : '') }, keys.map((k) => h('li', null, h('span', { text: k }))));
  }

  function seg(items, value, onPick, label) {
    const btns = items.map((it) => h('button', {
      type: 'button', role: 'tab', class: 'seg-btn' + (it[0] === value ? ' on' : ''), 'aria-selected': it[0] === value ? 'true' : 'false',
      onclick: () => onPick(it[0]),
    }, it[1]));
    return h('div', { class: 'seg', role: 'tablist', 'aria-label': label || null }, btns);
  }

  // ---------------------------------------------------------------- app shell: sidebar (desktop) / drawer (mobile)
  let drawer = null;
  let lastKey = null;
  if (typeof document.addEventListener === 'function') {
    document.addEventListener('keydown', (ev) => {
      if (!drawer || !drawer.isOpen()) return;
      if (ev.key === 'Escape') { drawer.close(true); return; }
      if (ev.key === 'Tab' && drawer.items.length) {
        const list = drawer.items; const i = list.indexOf(document.activeElement);
        if (ev.shiftKey && i <= 0) { ev.preventDefault(); focusEl(list[list.length - 1]); }
        else if (!ev.shiftKey && (i === list.length - 1)) { ev.preventDefault(); focusEl(list[0]); }
      }
    });
  }

  /**
   * o = { groups:[{label, items:[{key,label,icon,href}]}], active, email, planBadge, logout (button), extra:[nodes], tag ('Admin' pill) }
   * Returns the empty content element for the current view.
   */
  function shell(o) {
    const view = PB.safeAppend(h('div', { class: 'view loading', id: 'view' }));
    const items = [];
    let isOpen = false;
    const menuBtn = h('button', { class: 'icon-btn menu-btn', type: 'button', 'aria-label': t('ui.menu'), 'aria-expanded': 'false', 'aria-controls': 'side' }, icon('menu', 20));
    const scrim = h('div', { class: 'scrim' });
    const closeBtn = h('button', { class: 'icon-btn side-close', type: 'button', 'aria-label': t('ui.close') }, icon('x', 18));
    const side = h('aside', { class: 'side', id: 'side' });
    function setOpen(v, restoreFocus) {
      isOpen = v;
      side.className = 'side' + (v ? ' open' : '');
      scrim.className = 'scrim' + (v ? ' show' : '');
      menuBtn.setAttribute('aria-expanded', v ? 'true' : 'false');
      if (document.body) setCls(document.body, 'noscroll', v);
      if (v) focusEl(items[0]); else if (restoreFocus) focusEl(menuBtn);
    }
    menuBtn.addEventListener('click', () => setOpen(!isOpen));
    scrim.addEventListener('click', () => setOpen(false));
    closeBtn.addEventListener('click', () => setOpen(false, true));
    items.push(closeBtn);

    const nav = h('nav', { class: 'side-nav', 'aria-label': t('ui.nav') }, o.groups.map((g) => h('div', { class: 'nav-group' },
      g.label ? h('div', { class: 'nav-label', text: g.label }) : null,
      g.items.map((it) => {
        const on = it.key === o.active;
        const a = h('a', { href: it.href, class: 'nav-item' + (on ? ' on' : ''), 'aria-current': on ? 'page' : null, onclick: () => setOpen(false) },
          icon(it.icon, 18), h('span', { text: it.label }), it.ext ? icon('external', 13) : null);
        items.push(a);
        return a;
      }))));

    const initial = (o.email || '?').charAt(0).toUpperCase();
    const lang = PB.langButton();
    items.push(lang);
    if (o.logout) items.push(o.logout);
    (o.extra || []).forEach((x) => items.push(x));
    const foot = h('div', { class: 'side-foot' },
      h('div', { class: 'user-card' }, h('span', { class: 'avatar', text: initial, 'aria-hidden': 'true' }),
        h('div', { class: 'user-meta' }, h('div', { class: 'user-mail', text: o.email, title: o.email }), o.planBadge || null)),
      o.extra && o.extra.length ? h('div', { class: 'side-extra' }, o.extra) : null,
      h('div', { class: 'side-actions' }, lang, o.logout || null));

    side.appendChild(h('div', { class: 'side-top' }, logo({ cls: 'on-dark' }), o.tag ? h('span', { class: 'tag-pill', text: o.tag }) : null, h('span', { class: 'grow' }), closeBtn));
    side.appendChild(nav);
    side.appendChild(foot);

    const topbar = h('header', { class: 'topbar' }, menuBtn, logo({ size: 24 }), o.tag ? h('span', { class: 'tag-pill dark', text: o.tag }) : null, h('span', { class: 'grow' }), PB.langButton());
    const main = h('div', { class: 'main' }, topbar,
      h('main', { class: 'content', id: 'main', tabindex: -1 }, view, h('footer', { class: 'foot' }, h('span', { text: t('land.foot') }))));

    drawer = { isOpen: () => isOpen, close: (r) => setOpen(false, r), items };
    if (document.body) setCls(document.body, 'noscroll', false);
    PB.mount(document.getElementById('app'), h('div', { class: 'app-shell' },
      h('a', { class: 'skip', href: '#main', onclick: (ev) => { ev.preventDefault(); focusEl(document.getElementById('main')); } }, t('ui.skip')),
      side, scrim, main));
    if (lastKey !== o.active) { scrollTop(); lastKey = o.active; }
    return view;
  }
  function resetShell() { drawer = null; lastKey = null; if (document.body) setCls(document.body, 'noscroll', false); }

  window.UI = { icon, logo, field, check, alert, head, card, stat, empty, bar, td, tr, table, code, steps, seg, shell, resetShell, setCls, hasCls, focusEl, scrollToEl, scrollTop };
})();
