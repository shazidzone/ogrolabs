/* PlayBot client dashboard (static site at ogrolabs.dev/playbot). Talks to the API in PLAYBOT_CONFIG.API_BASE. */
(function () {
  'use strict';
  const { t, h, api, toast, errText, num, dt, mount, badge, busy, copy, langButton, secretBox } = PB;
  const root = document.getElementById('app');
  let me = null;
  const TABS = [['overview', 'nav.overview'], ['setup', 'nav.setup'], ['keys', 'nav.keys'], ['hooks', 'nav.hooks'], ['purchases', 'nav.purchases'], ['billing', 'nav.billing']];

  const field = (label, input, hint) => h('div', null, h('label', null, label), input, hint ? h('div', { class: 'mute small', text: hint }) : null);
  const alertBox = (cls, text) => h('div', { class: 'alert ' + cls, text });
  const errBox = (e) => alertBox('err', errText(e));

  // ------------------------------------------------------------------ auth
  function showAuth(mode) {
    mode = mode || 'login';
    const email = h('input', { type: 'email', autocomplete: 'email', required: true, maxlength: 254 });
    const pw = h('input', { type: 'password', autocomplete: mode === 'login' ? 'current-password' : 'new-password', required: true, maxlength: 128 });
    const msg = h('div');
    const btn = h('button', { class: 'btn', type: 'submit' }, t(mode === 'login' ? 'auth.login' : 'auth.signup'));
    const form = h('form', {
      onsubmit: (ev) => {
        ev.preventDefault();
        mount(msg, h('span'));
        busy(btn, () => api('POST', mode === 'login' ? '/api/auth/login' : '/api/auth/signup', { email: email.value.trim(), password: pw.value }))
          .then(() => boot(), (e) => mount(msg, errBox(e)));
      },
    },
    field(t('auth.email'), email), field(t('auth.password'), pw, mode === 'signup' ? t('auth.pw_hint') : null), msg, h('div', { class: 'row' }, btn));
    mount(root, h('div', { class: 'wrap' },
      h('div', { class: 'row' }, h('span', { class: 'logo' }, 'Play', h('b', null, 'Bot')), h('span', { class: 'sp' }), langButton()),
      h('div', { class: 'auth card' }, h('h1', { text: t(mode === 'login' ? 'auth.login_title' : 'auth.signup_title') }), h('p', { class: 'mute', text: t('auth.tag') }), form,
        h('p', { class: 'center small' }, h('a', { href: '#', onclick: (ev) => { ev.preventDefault(); showAuth(mode === 'login' ? 'signup' : 'login'); } }, t(mode === 'login' ? 'auth.to_signup' : 'auth.to_login'))))));
  }

  // ------------------------------------------------------------------ email verification
  let verifying = false;
  function showVerify() {
    verifying = true;
    const code = h('input', { type: 'text', inputmode: 'numeric', autocomplete: 'one-time-code', required: true, maxlength: 6, placeholder: '123456' });
    const msg = h('div');
    const btn = h('button', { class: 'btn', type: 'submit' }, t('verify.submit'));
    const resendBtn = h('button', { class: 'btn ghost', type: 'button', onclick: () => {
      mount(msg, h('span'));
      busy(resendBtn, () => api('POST', '/api/auth/resend-code', {}))
        .then((r) => { if (r.emailVerified) { verifying = false; boot(); } else mount(msg, alertBox('ok', t('verify.sent'))); },
              (e) => mount(msg, errBox(e)));
    } }, t('verify.resend'));
    const logoutBtn = h('button', { class: 'btn ghost', type: 'button', onclick: () => api('POST', '/api/auth/logout').then(() => { me = null; verifying = false; PB.setCsrf(''); showAuth(); }, (e) => toast(errText(e), true)) }, t('auth.logout'));
    const form = h('form', {
      onsubmit: (ev) => {
        ev.preventDefault();
        mount(msg, h('span'));
        busy(btn, () => api('POST', '/api/auth/verify-email', { code: code.value.trim() }))
          .then(() => { verifying = false; toast(t('verify.done')); boot(); }, (e) => mount(msg, errBox(e)));
      },
    }, field(t('verify.code'), code), msg, h('div', { class: 'row' }, btn, resendBtn, logoutBtn));
    mount(root, h('div', { class: 'wrap' },
      h('div', { class: 'row' }, h('span', { class: 'logo' }, 'Play', h('b', null, 'Bot')), h('span', { class: 'sp' }), langButton()),
      h('div', { class: 'auth card' }, h('h1', { text: t('verify.title') }),
        h('p', { class: 'mute', text: t('verify.body', me.client.email) }), form,
        h('p', { class: 'mute small', text: t('verify.spam') }))));
  }

  // ------------------------------------------------------------------ shell
  function shell(active) {
    const view = PB.safeAppend(h('div', { class: 'wrap', id: 'view' }));
    const logout = h('button', { class: 'btn ghost sm', type: 'button', onclick: () => api('POST', '/api/auth/logout').then(() => { me = null; PB.setCsrf(''); showAuth(); }, (e) => toast(errText(e), true)) }, t('auth.logout'));
    const nav = h('nav', { class: 'tabs' }, TABS.map((x) => h('a', { href: '#/' + x[0], class: x[0] === active ? 'on' : '' }, t(x[1]))),
      me.client.isAdmin ? h('a', { href: 'admin.html' }, t('nav.admin')) : null);
    mount(root, h('div', null,
      h('header', { class: 'top' }, h('div', { class: 'in' }, h('span', { class: 'logo' }, 'Play', h('b', null, 'Bot')), h('span', { class: 'sp' }),
        h('span', { class: 'mute small', text: me.client.email }), langButton(), logout), nav), view));
    return view;
  }

  // ------------------------------------------------------------------ overview
  function chart(days) {
    const NS = 'http://www.w3.org/2000/svg';
    const W = 300, H = 120, pad = 14;
    const max = Math.max(1, ...days.map((d) => d.total));
    const bw = W / days.length;
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + (H + pad));
    svg.setAttribute('class', 'chart');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', t('ov.chart'));
    svg.setAttribute('preserveAspectRatio', 'none');
    const mk = (n, a, txt) => { const e = document.createElementNS(NS, n); Object.keys(a).forEach((k) => e.setAttribute(k, a[k])); if (txt) e.textContent = txt; return e; };
    svg.appendChild(mk('line', { x1: 0, x2: W, y1: H, y2: H }));
    days.forEach((d, i) => {
      const x = i * bw + 1, w = Math.max(1, bw - 2);
      const hv = (d.valid / max) * (H - 4), hr = (d.rejected / max) * (H - 4);
      const g = document.createElementNS(NS, 'g');
      g.appendChild(mk('title', {}, d.day + ' - ' + t('ov.valid') + ': ' + d.valid + ', ' + t('ov.rejected') + ': ' + d.rejected));
      if (hv > 0) g.appendChild(mk('rect', { class: 'v', x, y: H - hv, width: w, height: hv }));
      if (hr > 0) g.appendChild(mk('rect', { class: 'r', x, y: H - hv - hr, width: w, height: hr }));
      if (hv + hr === 0) g.appendChild(mk('rect', { class: 'v', x, y: H - 1, width: w, height: 1 }));
      svg.appendChild(g);
    });
    [0, Math.floor(days.length / 2), days.length - 1].forEach((i) => svg.appendChild(mk('text', { x: Math.min(W - 28, Math.max(0, i * bw)), y: H + 11 }, days[i].day.slice(5))));
    return svg;
  }

  async function overview(box) {
    const [m, u] = await Promise.all([api('GET', '/api/me'), api('GET', '/api/usage?days=30')]);
    me = m;
    const L = m.limits, mo = m.usage.month, td = m.usage.today;
    const pct = L.monthly ? Math.min(100, Math.round((mo.total / L.monthly) * 100)) : 100;
    const bar = h('i', { class: pct >= 100 ? 'full' : pct >= 80 ? 'hi' : '' });
    bar.style.width = pct + '%';
    const stat = (n, l) => h('div', { class: 'stat' }, h('div', { class: 'n', text: num(n) }), h('div', { class: 'l', text: l }));
    box.append(
      m.mock ? alertBox('warn', t('ov.mock')) : null,
      m.counts.apps === 0 ? h('div', { class: 'alert warn' }, t('ov.no_app') + ' ', h('a', { href: '#/setup' }, t('ov.go_setup'))) : null,
      h('div', { class: 'card' },
        h('div', { class: 'row' }, h('h2', { text: t('ov.plan') }), badge(L.name), h('span', { class: 'sp' }), L.name === 'free' ? h('a', { class: 'btn sm', href: '#/billing' }, t('ov.upgrade')) : null),
        m.client.planExpiresAt ? h('p', { class: 'mute small', text: t('ov.expires', dt(m.client.planExpiresAt)) }) : null,
        h('p', { class: 'small', text: t('ov.quota', num(mo.total), num(L.monthly), num(m.remaining)) }),
        h('div', { class: 'bar', role: 'progressbar', 'aria-valuenow': pct, 'aria-valuemin': 0, 'aria-valuemax': 100 }, bar),
        h('p', { class: 'mute small', text: t('ov.limits', num(L.rpm), num(L.maxKeys), num(L.maxServiceAccounts), num(L.maxApps)) })),
      h('div', { class: 'grid c3' }, stat(td.total, t('ov.today')), stat(td.valid, t('ov.today') + ' - ' + t('ov.valid')), stat(td.rejected, t('ov.today') + ' - ' + t('ov.rejected'))),
      h('div', { class: 'grid c3' }, stat(mo.total, t('ov.month')), stat(mo.valid, t('ov.month') + ' - ' + t('ov.valid')), stat(mo.rejected, t('ov.month') + ' - ' + t('ov.rejected'))),
      h('div', { class: 'card' }, h('h2', { text: t('ov.chart') }), chart(u.days),
        h('div', { class: 'legend' }, h('span', null, h('i', { class: 'lg-v' }), t('ov.valid')), h('span', null, h('i', { class: 'lg-r' }), t('ov.rejected')))));
  }

  // ------------------------------------------------------------------ setup (service account + apps)
  async function setup(box) {
    const steps = h('ol', { class: 'steps' }, [1, 2, 3, 4, 5, 6].map((i) => h('li', null, h('b', { text: t('setup.s' + i + 't') }), h('div', { class: 'mute small', text: t('setup.s' + i) }))));
    box.append(
      h('div', { class: 'alert warn big', text: t('setup.warn') }),
      h('div', { class: 'card' }, h('h2', { text: t('setup.guide') }), steps));

    let jsonText = '';
    const label = h('input', { type: 'text', maxlength: 60, placeholder: 'My Play service account' });
    const pkg = h('input', { type: 'text', maxlength: 150, placeholder: 'com.company.app', autocapitalize: 'none', spellcheck: 'false' });
    const info = h('div', { class: 'small mute' });
    const paste = h('textarea', { placeholder: '{ "type": "service_account", ... }', spellcheck: 'false', autocomplete: 'off', oninput: () => { jsonText = paste.value; } });
    const file = h('input', {
      type: 'file', accept: '.json,application/json',
      onchange: () => {
        const f = file.files[0];
        if (!f) return;
        if (f.size > 16000) { toast(t('setup.too_big'), true); file.value = ''; return; }
        const fr = new FileReader();
        fr.onload = () => {
          jsonText = String(fr.result);
          let mail = '';
          try { mail = JSON.parse(jsonText).client_email || ''; } catch (e) { /* validated server-side */ }
          info.textContent = t('setup.loaded', mail || f.name);
        };
        fr.readAsText(f);
      },
    });
    const msg = h('div');
    const ready = h('input', { type: 'checkbox', id: 'rdy' });
    const submit = h('button', { class: 'btn', type: 'submit', disabled: true }, t('setup.upload'));
    ready.addEventListener('change', () => { submit.disabled = !ready.checked; });
    const form = h('form', {
      onsubmit: (ev) => {
        ev.preventDefault();
        mount(msg, h('span'));
        if (!jsonText) { mount(msg, alertBox('err', t('setup.need_json'))); return; }
        busy(submit, () => api('POST', '/api/service-accounts', { label: label.value.trim(), packageName: pkg.value.trim(), json: jsonText }))
          .then(() => { jsonText = ''; paste.value = ''; file.value = ''; info.textContent = ''; ready.checked = false; submit.disabled = true; toast(t('setup.done')); load(); },
            (e) => { mount(msg, errBox(e)); submit.disabled = !ready.checked; });
      },
    },
    field(t('setup.label'), label), field(t('setup.pkg'), pkg, t('setup.pkg_hint')),
    field(t('setup.json'), file), info, field(t('setup.paste'), paste),
    h('label', { class: 'check', for: 'rdy' }, ready, h('span', { text: t('setup.confirm') })), msg, h('div', { class: 'row' }, submit),
    h('p', { class: 'mute small', text: t('setup.secure') }));
    box.append(h('div', { class: 'card' }, h('h2', { text: t('setup.new') }), form));

    const list = h('div');
    box.append(list);
    function load() {
      api('GET', '/api/play').then((d) => {
        mount(list, h('div', null, d.serviceAccounts.length === 0 ? h('p', { class: 'mute center', text: t('setup.none') }) : d.serviceAccounts.map((sa) => {
          const addPkg = h('input', { type: 'text', maxlength: 150, placeholder: 'com.company.other', autocapitalize: 'none' });
          const addMsg = h('div');
          const addBtn = h('button', { class: 'btn ghost sm', type: 'submit' }, t('setup.add_app'));
          return h('div', { class: 'card' },
            h('div', { class: 'row' }, h('h3', { class: 'grow', text: sa.label }),
              h('button', { class: 'btn danger sm', type: 'button', onclick: () => { if (confirm(t('setup.del_sa_q'))) api('DELETE', '/api/service-accounts/' + sa.id).then(load, (e) => toast(errText(e), true)); } }, t('delete'))),
            h('p', { class: 'mono mute small', text: sa.clientEmail }),
            h('p', { class: 'mute small', text: t('setup.added', dt(sa.createdAt)) }),
            h('div', { class: 'scroll' }, h('table', { class: 'tbl' }, h('tbody', null, sa.apps.map((a) => h('tr', null, h('td', { class: 'mono', text: a.packageName }),
              h('td', null, h('button', { class: 'btn danger sm', type: 'button', onclick: () => { if (confirm(t('setup.del_app_q'))) api('DELETE', '/api/apps/' + a.id).then(load, (e) => toast(errText(e), true)); } }, t('delete')))))))),
            h('form', { onsubmit: (ev) => { ev.preventDefault(); mount(addMsg, h('span')); busy(addBtn, () => api('POST', '/api/apps', { packageName: addPkg.value.trim(), serviceAccountId: sa.id })).then(load, (e) => mount(addMsg, errBox(e))); } },
              h('div', { class: 'row' }, h('div', { class: 'grow' }, addPkg), addBtn), addMsg));
        })));
      }, (e) => mount(list, errBox(e)));
    }
    load();
  }

  // ------------------------------------------------------------------ API keys
  async function keys(box) {
    const d = await api('GET', '/api/keys');
    const name = h('input', { type: 'text', maxlength: 40, placeholder: 'production' });
    const out = h('div');
    const btn = h('button', { class: 'btn', type: 'submit' }, t('keys.create'));
    const list = h('div', { class: 'scroll' });
    const base = me.apiBase;
    function renderList(items) {
      mount(list, h('table', { class: 'tbl' }, h('thead', null, h('tr', null, [t('keys.name'), t('keys.key'), t('keys.status'), t('keys.last'), ''].map((x) => h('th', { text: x })))),
        h('tbody', null, items.map((k) => h('tr', null, h('td', { text: k.name }), h('td', { class: 'mono', text: k.preview }), h('td', null, badge(k.status)), h('td', { text: dt(k.lastUsedAt) }),
          h('td', null, k.status === 'active' ? h('button', { class: 'btn danger sm', type: 'button', onclick: () => { if (confirm(t('keys.revoke_q'))) api('DELETE', '/api/keys/' + k.id).then(() => api('GET', '/api/keys').then((r) => renderList(r.keys)), (e) => toast(errText(e), true)); } }, t('keys.revoke')) : null))))));
    }
    renderList(d.keys);
    const sample = ['cur' + 'l -X POST ' + base + '/v1/verify \\', '  -H "Authorization: Bearer pb_xxxxxxxxxxxxxxxx_..." \\', '  -H "Content-Type: application/json" \\',
      '  -d \'{"packageName":"com.company.app","productId":"coins_100","purchaseToken":"<token>","type":"product"}\''].join('\n');
    box.append(
      h('div', { class: 'card' }, h('h2', { text: t('keys.title') }), h('p', { class: 'mute small', text: t('keys.hint') }),
        h('form', { onsubmit: (ev) => { ev.preventDefault(); mount(out, h('span')); busy(btn, () => api('POST', '/api/keys', { name: name.value.trim() })).then((r) => { name.value = ''; mount(out, secretBox(r.key, t('keys.once'))); api('GET', '/api/keys').then((x) => renderList(x.keys)); }, (e) => mount(out, errBox(e))); } },
          h('div', { class: 'row' }, h('div', { class: 'grow' }, name), btn)), out),
      h('div', { class: 'card' }, list),
      h('div', { class: 'card' }, h('h2', { text: t('keys.quick') }), h('pre', { text: sample }), h('p', { class: 'mute small', text: t('keys.endpoints') }),
        h('pre', { text: 'POST ' + base + '/v1/verify\nPOST ' + base + '/v1/acknowledge\nPOST ' + base + '/v1/consume\nGET  ' + base + '/v1/status/:orderId' })));
  }

  // ------------------------------------------------------------------ webhook + RTDN
  async function hooks(box) {
    const [wh, rt] = await Promise.all([api('GET', '/api/webhook'), api('GET', '/api/rtdn')]);
    const url = h('input', { type: 'url', maxlength: 300, placeholder: 'https://example.com/playbot/webhook', value: wh.url || '' });
    const whOut = h('div');
    const saveBtn = h('button', { class: 'btn', type: 'submit' }, t('hooks.save'));
    const evBody = h('tbody', null, wh.events.map((e) => h('tr', null, h('td', { class: 'mono', text: e.type }), h('td', null, badge(e.status)), h('td', { text: e.httpStatus || '-' }), h('td', { text: dt(e.createdAt) }))));
    const rtOut = h('div');
    const oidc = h('input', { type: 'text', maxlength: 200, placeholder: 'pubsub-push@my-project.iam.gserviceaccount.com', value: rt.oidcEmail || '' });
    const oidcMsg = h('div');
    box.append(
      h('div', { class: 'card' }, h('h2', { text: t('hooks.wh_title') }), h('p', { class: 'mute small', text: t('hooks.wh_hint') }),
        h('form', { onsubmit: (ev) => { ev.preventDefault(); mount(whOut, h('span')); busy(saveBtn, () => api('PUT', '/api/webhook', { url: url.value.trim() })).then((r) => { toast(t('saved')); mount(whOut, r.secret ? secretBox(r.secret, t('hooks.secret_once')) : h('span')); }, (e) => mount(whOut, errBox(e))); } },
          field('URL (https)', url), h('div', { class: 'row' }, saveBtn,
            h('button', { class: 'btn ghost', type: 'button', onclick: () => api('POST', '/api/webhook/test').then((r) => toast(r.delivered ? t('hooks.test_ok') : t('hooks.test_fail', r.status), !r.delivered), (e) => toast(errText(e), true)) }, t('hooks.test')),
            h('button', { class: 'btn ghost', type: 'button', onclick: () => { if (confirm(t('hooks.rotate_q'))) api('POST', '/api/webhook/rotate').then((r) => mount(whOut, secretBox(r.secret, t('hooks.secret_once'))), (e) => toast(errText(e), true)); } }, t('hooks.rotate')))),
        whOut, h('p', { class: 'mute small', text: t('hooks.sig') }),
        h('pre', { text: 'X-PlayBot-Signature: t=<unix>,v1=<hex>\nv1 = HMAC_SHA256(secret, t + "." + rawBody)\nreject if |now - t| > 300s' }),
        h('div', { class: 'scroll' }, h('table', { class: 'tbl' }, h('thead', null, h('tr', null, [t('hooks.ev'), t('keys.status'), 'HTTP', t('hooks.time')].map((x) => h('th', { text: x })))), evBody))),
      h('div', { class: 'card' }, h('h2', { text: t('hooks.rtdn_title') }), h('p', { class: 'mute small', text: t('hooks.rtdn_hint') }),
        h('ol', { class: 'steps' }, [1, 2, 3, 4].map((i) => h('li', { text: t('hooks.rtdn_s' + i) }))),
        h('p', null, h('span', { class: 'mute small' }, t('hooks.status') + ': '), rt.configured ? badge('active') : badge('pending')),
        h('button', { class: 'btn', type: 'button', onclick: () => { if (!rt.configured || confirm(t('hooks.rtdn_rotate_q'))) api('POST', '/api/rtdn/rotate').then((r) => { rt.configured = true; mount(rtOut, secretBox(r.url, t('hooks.rtdn_once'))); }, (e) => toast(errText(e), true)); } }, t(rt.configured ? 'hooks.rtdn_rotate' : 'hooks.rtdn_gen')),
        rtOut,
        h('h3', { text: t('hooks.oidc_title') }), h('p', { class: 'mute small', text: t('hooks.oidc_hint') }),
        h('p', { class: 'small' }, t('hooks.audience') + ': ', h('code', { text: rt.audience })),
        h('form', { onsubmit: (ev) => { ev.preventDefault(); mount(oidcMsg, h('span')); api('PUT', '/api/rtdn', { oidcEmail: oidc.value.trim() || null }).then(() => toast(t('saved')), (e) => mount(oidcMsg, errBox(e))); } },
          field(t('hooks.oidc_email'), oidc), oidcMsg, h('button', { class: 'btn ghost', type: 'submit' }, t('hooks.save')))));
  }

  // ------------------------------------------------------------------ purchases
  async function purchases(box) {
    const body = h('tbody');
    const more = h('button', { class: 'btn ghost', type: 'button' }, t('pur.more'));
    let next = null;
    const empty = h('p', { class: 'mute center', text: t('pur.none') });
    async function load() {
      const r = await api('GET', '/api/purchases?limit=25' + (next ? '&before=' + next : ''));
      r.items.forEach((p) => body.appendChild(h('tr', null, h('td', { class: 'mono', text: p.orderId || '-' }), h('td', { class: 'mono', text: p.productId }), h('td', null, badge(p.status)), h('td', { text: dt(p.lastVerifiedAt) }))));
      next = r.next;
      more.style.display = next ? '' : 'none';
      empty.style.display = body.children.length ? 'none' : '';
    }
    more.addEventListener('click', () => busy(more, load).catch((e) => toast(errText(e), true)));
    box.append(h('div', { class: 'card' }, h('h2', { text: t('pur.title') }),
      h('div', { class: 'scroll' }, h('table', { class: 'tbl' }, h('thead', null, h('tr', null, [t('pur.order'), t('pur.product'), t('keys.status'), t('pur.time')].map((x) => h('th', { text: x })))), body)), empty, h('div', { class: 'center' }, more)));
    await load();
  }

  // ------------------------------------------------------------------ billing (Binance USDT)
  async function billing(box) {
    const d = await api('GET', '/api/billing');
    const B = d.billing;
    const price = B.pricePerMonth;
    const fmt = (n) => Number(n).toFixed(2);
    const months = h('select', null, B.months.map((m) => h('option', { value: m, text: t('bill.months', m) })));
    const network = h('select', null, B.wallets.map((w) => h('option', { value: w.network, text: w.network })));
    const txid = h('input', { type: 'text', maxlength: 140, autocomplete: 'off', spellcheck: 'false', placeholder: '64-char hash' });
    const confirmBox = h('input', { type: 'checkbox', id: 'netok' });
    const sum = h('p', { class: 'small' });
    const addrBox = h('div');
    const msg = h('div');
    const btn = h('button', { class: 'btn', type: 'submit', disabled: true }, t('bill.submit'));
    const refresh = () => {
      const w = B.wallets.find((x) => x.network === network.value);
      sum.textContent = t('bill.total', fmt(price * Number(months.value)), months.value);
      mount(addrBox, w ? h('div', { class: 'alert big warn' }, h('div', { text: t('bill.send_to', network.value) }), h('div', { class: 'secret', text: w.address }),
        h('div', { class: 'row' }, h('button', { class: 'btn ghost sm', type: 'button', onclick: () => copy(w.address) }, t('copy')))) : h('span'));
    };
    months.addEventListener('change', refresh);
    network.addEventListener('change', refresh);
    confirmBox.addEventListener('change', () => { btn.disabled = !confirmBox.checked; });
    refresh();
    const hist = d.payments.length === 0 ? h('p', { class: 'mute center', text: t('bill.none') }) :
      h('div', { class: 'scroll' }, h('table', { class: 'tbl' }, h('thead', null, h('tr', null, [t('bill.date'), t('bill.amount'), 'Network', 'TxID', t('keys.status')].map((x) => h('th', { text: x })))),
        h('tbody', null, d.payments.map((p) => h('tr', null, h('td', { text: dt(p.createdAt) }), h('td', { text: '$' + p.amount + ' / ' + t('bill.months', p.months) }), h('td', { text: p.network }), h('td', { class: 'mono', text: p.txid.slice(0, 10) + '…' }),
          h('td', null, badge(p.status), p.note ? h('div', { class: 'mute small', text: p.note }) : null))))));
    box.append(
      h('div', { class: 'grid c2' },
        h('div', { class: 'card' }, h('h2', null, 'Free ', badge('free')), h('p', { class: 'small', text: t('bill.lim', num(B.free.monthly), num(B.free.rpm), num(B.free.maxApps)) }), h('p', { class: 'mute small', text: '$0' })),
        h('div', { class: 'card' }, h('h2', null, 'Pro ', badge('pro')), h('p', { class: 'small', text: t('bill.lim', num(B.pro.monthly), num(B.pro.rpm), num(B.pro.maxApps)) }), h('p', { class: 'ok', text: '$' + fmt(price) + ' / ' + t('bill.month') }))),
      B.wallets.length === 0 || price <= 0 ? alertBox('warn', t('bill.unavailable')) : h('div', { class: 'card' },
        h('h2', { text: t('bill.pay_title') }),
        h('div', { class: 'alert err big' }, h('div', { text: t('bill.net_warn_title') }), h('div', { class: 'small', text: t('bill.net_warn', B.wallets.map((w) => w.network).join(' / ')) })),
        h('ol', { class: 'steps' }, [1, 2, 3, 4].map((i) => h('li', { text: t('bill.s' + i) }))),
        B.payId ? h('p', { class: 'small', text: 'Binance Pay ID: ' + B.payId }) : null,
        h('form', { onsubmit: (ev) => { ev.preventDefault(); mount(msg, h('span')); busy(btn, () => api('POST', '/api/billing/payments', { months: Number(months.value), network: network.value, txid: txid.value.trim(), confirmNetwork: confirmBox.checked })).then(() => { toast(t('bill.sent')); route(); }, (e) => { mount(msg, errBox(e)); btn.disabled = !confirmBox.checked; }); } },
          h('div', { class: 'grid c2' }, field(t('bill.period'), months), field(t('bill.network'), network)),
          sum, addrBox, field('TxID', txid, t('bill.txid_hint')),
          h('label', { class: 'check', for: 'netok' }, confirmBox, h('span', { text: t('bill.confirm') })), msg, h('div', { class: 'row' }, btn))),
      h('div', { class: 'card' }, h('h2', { text: t('bill.history') }), hist));
  }

  // ------------------------------------------------------------------ router
  const VIEWS = { overview, setup, keys, hooks, purchases, billing };
  async function route() {
    if (!me) return;
    if (me.client.verificationRequired) { showVerify(); return; }
    const want = location.hash.replace('#/', '');
    const name = VIEWS[want] ? want : 'overview';
    const box = shell(name);
    try { await VIEWS[name](box); } catch (e) {
      if (e.status === 401) { me = null; showAuth(); return; }
      box.append(errBox(e));
    }
  }
  window.addEventListener('hashchange', route);
  PB.onLang = () => (verifying && me ? showVerify() : me ? route() : showAuth());

  async function boot() {
    try {
      me = await api('GET', '/api/me');
      PB.setCsrf(me.csrfToken);
      route();
    } catch (e) {
      if (e.status === 401) showAuth();
      else mount(root, h('div', { class: 'wrap' }, h('div', { class: 'card' }, h('h2', { text: t('fatal') }), errBox(e))));
    }
  }
  boot();
})();
