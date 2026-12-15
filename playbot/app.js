/* PlayBot client dashboard (static site at ogrolabs.dev/playbot). Talks to the API in PLAYBOT_CONFIG.API_BASE.
   UI = ui.js design kit. Every string reaches the DOM through textContent / createElement (no innerHTML). */
(function () {
  'use strict';
  const { t, h, api, toast, errText, num, dt, mount, badge, busy, copy, langButton, secretBox, turnstile } = PB;
  const U = UI;
  const root = document.getElementById('app');
  let me = null;
  let authMode = 'login';
  const NAV = [['overview', 'nav.overview', 'grid'], ['setup', 'nav.setup', 'list'], ['keys', 'nav.keys', 'key'], ['hooks', 'nav.hooks', 'bell'], ['purchases', 'nav.purchases', 'receipt'], ['billing', 'nav.billing', 'card']];

  const field = U.field;
  const alertBox = (cls, text) => U.alert(cls, text);
  const errBox = (e) => U.alert('err', errText(e));
  const clear = (el) => mount(el, h('span'));
  const goto = (id) => (ev) => { ev.preventDefault(); U.scrollToEl(document.getElementById(id)); };

  // ------------------------------------------------------------------ landing + login / signup
  const tk = (cls, s) => h('span', { class: 'tk-' + cls, text: s });
  const cl = (...parts) => h('div', { class: 'cl' }, parts);

  function codeWindow() {
    return h('div', { class: 'cw', role: 'img', 'aria-label': 'POST /v1/verify -> { "valid": true }' },
      h('div', { class: 'cw-bar' }, h('span', { class: 'cw-dots' }, h('i'), h('i'), h('i')), h('span', { class: 'cw-title', text: 'verify.json' })),
      h('div', { class: 'cw-body', 'aria-hidden': 'true' },
        cl(tk('m', 'POST'), ' ', tk('p', '/v1/verify')),
        cl(tk('d', 'Authorization: Bearer pb_live_xxxxxxxx')),
        cl(tk('d', '{')),
        cl('  ', tk('k', '"packageName"'), tk('d', ': '), tk('s', '"com.company.app"'), tk('d', ',')),
        cl('  ', tk('k', '"productId"'), tk('d', ': '), tk('s', '"coins_100"'), tk('d', ',')),
        cl('  ', tk('k', '"purchaseToken"'), tk('d', ': '), tk('s', '"<token>"')),
        cl(tk('d', '}'))),
      h('div', { class: 'cw-res', 'aria-hidden': 'true' },
        h('span', { class: 'cw-status', text: '200 OK' }),
        cl(tk('d', '{ '), tk('k', '"valid"'), tk('d', ': '), tk('ok', 'true'), tk('d', ' }'))));
  }

  function authForm(mode) {
    const email = h('input', { type: 'email', autocomplete: 'email', required: true, maxlength: 254, placeholder: 'you@company.com' });
    const pw = h('input', { type: 'password', autocomplete: mode === 'login' ? 'current-password' : 'new-password', required: true, maxlength: 128 });
    let shown = false;
    const toggle = h('button', { class: 'pw-toggle', type: 'button', 'aria-label': t('ui.show') + ' / ' + t('ui.hide'), onclick: () => { shown = !shown; pw.setAttribute('type', shown ? 'text' : 'password'); toggle.textContent = t(shown ? 'ui.hide' : 'ui.show'); } }, t('ui.show'));
    const msg = h('div', { class: 'form-msg', 'aria-live': 'polite' });
    const tsBox = h('div', { class: 'ts-box' });
    const ts = turnstile(tsBox);
    const btn = h('button', { class: 'btn lg block', type: 'submit' }, t(mode === 'login' ? 'auth.login' : 'auth.signup'));
    return h('form', {
      onsubmit: (ev) => {
        ev.preventDefault();
        clear(msg);
        busy(btn, () => api('POST', mode === 'login' ? '/api/auth/login' : '/api/auth/signup', { email: email.value.trim(), password: pw.value, turnstile_token: ts.token() }))
          .then(() => boot(), (e) => { ts.reset(); mount(msg, errBox(e)); });
      },
    },
    field(t('auth.email'), email), field(t('auth.password'), h('div', { class: 'pw' }, pw, toggle), mode === 'signup' ? t('auth.pw_hint') : null, null, pw),
    mode === 'login' ? h('p', { class: 'forgot-row' }, h('a', { href: '#', onclick: (ev) => { ev.preventDefault(); showForgot(email.value.trim()); } }, t('auth.forgot'))) : null,
    tsBox, msg, btn);
  }

  function showAuth(mode) {
    U.resetShell();
    authMode = mode || authMode || 'login';
    const slot = h('div', { class: 'auth-body' });
    function renderAuth(m) {
      authMode = m;
      mount(slot, h('div', null,
        U.seg([['login', t('auth.login')], ['signup', t('auth.signup')]], m, (v) => { renderAuth(v); }, t('auth.login') + ' / ' + t('auth.signup')),
        h('h2', { class: 'auth-t', text: t(m === 'login' ? 'auth.login_title' : 'auth.signup_title') }),
        h('p', { class: 'auth-s', text: t('auth.tag') }),
        authForm(m)));
    }
    renderAuth(authMode);
    const authCard = h('div', { class: 'auth-card', id: 'auth' }, slot);
    const jump = (m) => () => { renderAuth(m); U.scrollToEl(authCard); };
    const freeLimits = h('p', { class: 'plan-note' });
    const proLimits = h('p', { class: 'plan-note', text: t('land.see_price') });
    const proPrice = h('div', { class: 'plan-price small-price', text: t('land.pro_price') });
    api('GET', '/api/public/plans').then((r) => {
      const lim = (p) => num(p.monthly) + ' ' + t('land.limits').split(' · ')[0] + ' · ' + num(p.maxApps) + ' ' + t('land.limits').split(' · ')[1];
      if (r.plans && r.plans.free) freeLimits.textContent = lim(r.plans.free);
      if (r.plans && r.plans.pro) {
        proPrice.textContent = '$' + r.plans.pro.priceUsdt + ' ' + t('land.per_month');
        proPrice.className = 'plan-price';
        proLimits.textContent = lim(r.plans.pro);
      }
    }).catch(() => {});

    const feats = [['shield', 'f1'], ['bell', 'f2'], ['lock', 'f3'], ['send', 'f4']];
    const how = [1, 2, 3];
    const bullets = (keys) => h('ul', { class: 'ticks' }, keys.map((k) => h('li', null, U.icon('check', 16), h('span', { text: t(k) }))));

    mount(root, h('div', { class: 'land' },
      h('header', { class: 'land-nav' }, h('div', { class: 'in' },
        U.logo({ cls: 'on-dark' }),
        h('nav', { class: 'land-links', 'aria-label': t('ui.nav') },
          h('a', { href: '#features', onclick: goto('features') }, t('land.nav_features')),
          h('a', { href: '#pricing', onclick: goto('pricing') }, t('land.nav_pricing'))),
        h('span', { class: 'grow' }), langButton(),
        h('button', { class: 'btn ghost-dark sm', type: 'button', onclick: jump('login') }, t('auth.login')),
        h('button', { class: 'btn accent sm nav-signup', type: 'button', onclick: jump('signup') }, t('auth.signup')))),
      h('section', { class: 'hero' }, h('div', { class: 'in hero-grid' },
        h('div', { class: 'hero-copy' },
          h('span', { class: 'eyebrow' }, U.icon('shield', 14), t('land.eyebrow')),
          h('h1', null, t('land.h1a'), ' ', h('span', { class: 'accent', text: t('land.h1b') })),
          h('p', { class: 'lead', text: t('land.sub') }),
          codeWindow()),
        authCard)),
      h('section', { class: 'sec', id: 'features' }, h('div', { class: 'in' },
        h('div', { class: 'sec-head' }, h('h2', { text: t('land.feat_title') }), h('p', { text: t('land.feat_sub') })),
        h('div', { class: 'feat-grid' }, feats.map((f) => h('div', { class: 'feat' },
          h('span', { class: 'feat-ic' }, U.icon(f[0], 20)), h('h3', { text: t('land.' + f[1] + 't') }), h('p', { text: t('land.' + f[1]) })))))),
      h('section', { class: 'sec alt', id: 'how' }, h('div', { class: 'in' },
        h('div', { class: 'sec-head' }, h('h2', { text: t('land.how_title') }), h('p', { text: t('land.how_sub') })),
        h('ol', { class: 'how' }, how.map((i) => h('li', null, h('span', { class: 'how-n', text: String(i) }), h('h3', { text: t('land.how' + i + 't') }), h('p', { text: t('land.how' + i) })))))),
      h('section', { class: 'sec', id: 'pricing' }, h('div', { class: 'in' },
        h('div', { class: 'sec-head' }, h('h2', { text: t('land.pricing') }), h('p', { text: t('land.pricing_sub') })),
        h('div', { class: 'plans' },
          h('div', { class: 'plan' },
            h('div', { class: 'plan-name' }, t('land.free_t'), ' ', badge('free')),
            h('div', { class: 'plan-price' }, '$0'),
            freeLimits,
            h('p', { class: 'plan-d', text: t('land.free_d') }),
            bullets(['land.free_b1', 'land.free_b2', 'land.free_b3']),
            h('button', { class: 'btn ghost block', type: 'button', onclick: jump('signup') }, t('land.cta_free'))),
          h('div', { class: 'plan pro' },
            h('div', { class: 'plan-flag', text: t('land.popular') }),
            h('div', { class: 'plan-name' }, t('land.pro_t'), ' ', badge('pro')),
            proPrice,
            h('p', { class: 'plan-d', text: t('land.pro_d') }),
            bullets(['land.pro_b1', 'land.pro_b2', 'land.pro_b3']),
            proLimits,
            h('button', { class: 'btn accent block', type: 'button', onclick: jump('signup') }, t('land.cta_pro')))),
        h('div', { class: 'promo-band' }, h('span', { class: 'promo-ic' }, U.icon('tag', 20)), h('span', { text: t('land.promo') })))),
      h('footer', { class: 'land-foot' }, h('div', { class: 'in' }, U.logo({ cls: 'on-dark', size: 24 }), h('span', { class: 'grow' }), h('span', { text: t('land.foot') })))));
  }


  // ------------------------------------------------------------------ forgot / reset password
  function centerShell(card) {
    U.resetShell();
    mount(root, h('div', { class: 'center-page' },
      h('header', { class: 'center-top' }, U.logo(), h('span', { class: 'grow' }), langButton()),
      card));
  }
  function showForgot(prefill) {
    authMode = 'forgot';
    const email = h('input', { type: 'email', autocomplete: 'email', required: true, maxlength: 254, value: prefill || '', placeholder: 'you@company.com' });
    const msg = h('div', { class: 'form-msg', 'aria-live': 'polite' });
    const tsBox = h('div', { class: 'ts-box' });
    const ts = turnstile(tsBox);
    const btn = h('button', { class: 'btn lg block', type: 'submit' }, t('forgot.submit'));
    const form = h('form', {
      onsubmit: (ev) => {
        ev.preventDefault();
        clear(msg);
        busy(btn, () => api('POST', '/api/auth/forgot-password', { email: email.value.trim(), turnstile_token: ts.token() }))
          .then(() => showReset(email.value.trim()), (e) => { ts.reset(); mount(msg, errBox(e)); });
      },
    }, field(t('auth.email'), email), tsBox, msg, btn);
    centerShell(h('div', { class: 'auth-card solo' },
      h('span', { class: 'big-ic' }, U.icon('lock', 26)),
      h('h1', { class: 'auth-t', text: t('forgot.title') }),
      h('p', { class: 'auth-s', text: t('forgot.body') }), form,
      h('p', { class: 'hint center' }, h('a', { href: '#', onclick: (ev) => { ev.preventDefault(); showAuth('login'); } }, t('auth.to_login')))));
  }
  function showReset(emailAddr) {
    authMode = 'reset';
    const email = h('input', { type: 'email', autocomplete: 'email', required: true, maxlength: 254, value: emailAddr || '', placeholder: 'you@company.com' });
    const code = h('input', { type: 'text', inputmode: 'numeric', autocomplete: 'one-time-code', required: true, maxlength: 6, placeholder: '123456', class: 'otp-input' });
    const pw = h('input', { type: 'password', autocomplete: 'new-password', required: true, maxlength: 128 });
    const msg = h('div', { class: 'form-msg', 'aria-live': 'polite' });
    const btn = h('button', { class: 'btn lg block', type: 'submit' }, t('reset.submit'));
    const form = h('form', {
      onsubmit: (ev) => {
        ev.preventDefault();
        clear(msg);
        busy(btn, () => api('POST', '/api/auth/reset-password', { email: email.value.trim(), code: code.value.trim(), newPassword: pw.value }))
          .then(() => { toast(t('reset.done')); showAuth('login'); }, (e) => mount(msg, errBox(e)));
      },
    }, field(t('auth.email'), email), field(t('reset.code'), code),
    field(t('reset.new_password'), pw, t('auth.pw_hint')), msg, btn);
    centerShell(h('div', { class: 'auth-card solo' },
      h('span', { class: 'big-ic' }, U.icon('mail', 26)),
      h('h1', { class: 'auth-t', text: t('reset.title') }),
      h('p', { class: 'auth-s', text: t('reset.body') }), form,
      h('p', { class: 'hint center', text: t('verify.spam') }),
      h('p', { class: 'hint center' },
        h('a', { href: '#', onclick: (ev) => { ev.preventDefault(); showForgot(email.value.trim()); } }, t('reset.again')), ' · ',
        h('a', { href: '#', onclick: (ev) => { ev.preventDefault(); showAuth('login'); } }, t('auth.to_login')))));
  }

  // ------------------------------------------------------------------ email verification
  let verifying = false;
  function showVerify() {
    verifying = true;
    U.resetShell();
    const code = h('input', { type: 'text', inputmode: 'numeric', autocomplete: 'one-time-code', required: true, maxlength: 6, placeholder: '123456', class: 'otp-input' });
    const msg = h('div', { class: 'form-msg', 'aria-live': 'polite' });
    const btn = h('button', { class: 'btn lg block', type: 'submit' }, t('verify.submit'));
    const resendBtn = h('button', { class: 'btn ghost', type: 'button', onclick: () => {
      clear(msg);
      busy(resendBtn, () => api('POST', '/api/auth/resend-code', {}))
        .then((r) => { if (r.emailVerified) { verifying = false; boot(); } else mount(msg, alertBox('ok', t('verify.sent'))); },
          (e) => mount(msg, errBox(e)));
    } }, t('verify.resend'));
    const logoutBtn = h('button', { class: 'btn ghost', type: 'button', onclick: () => api('POST', '/api/auth/logout').then(() => { me = null; verifying = false; PB.setCsrf(''); showAuth(); }, (e) => toast(errText(e), true)) }, t('auth.logout'));
    const form = h('form', {
      onsubmit: (ev) => {
        ev.preventDefault();
        clear(msg);
        busy(btn, () => api('POST', '/api/auth/verify-email', { code: code.value.trim() }))
          .then(() => { verifying = false; toast(t('verify.done')); boot(); }, (e) => mount(msg, errBox(e)));
      },
    }, field(t('verify.code'), code), msg, btn, h('div', { class: 'row center-row' }, resendBtn, logoutBtn));
    mount(root, h('div', { class: 'center-page' },
      h('header', { class: 'center-top' }, U.logo(), h('span', { class: 'grow' }), langButton()),
      h('div', { class: 'auth-card solo' },
        h('span', { class: 'big-ic' }, U.icon('mail', 26)),
        h('h1', { class: 'auth-t', text: t('verify.title') }),
        h('p', { class: 'auth-s', text: t('verify.body', me.client.email) }), form,
        h('p', { class: 'hint center', text: t('verify.spam') }))));
  }

  // ------------------------------------------------------------------ shell
  function logout() { api('POST', '/api/auth/logout').then(() => { me = null; PB.setCsrf(''); showAuth(); }, (e) => toast(errText(e), true)); }
  function shell(active) {
    const out = h('button', { class: 'btn ghost sm', type: 'button', onclick: logout }, U.icon('logout', 15), t('auth.logout'));
    const item = (x) => ({ key: x[0], label: t(x[1]), icon: x[2], href: '#/' + x[0] });
    const account = [item(NAV[5])];
    if (me.client.isAdmin) account.push({ key: 'admin', label: t('nav.admin'), icon: 'shield', href: 'admin.html', ext: true });
    return U.shell({
      active, email: me.client.email, logout: out, planBadge: badge(me.limits ? me.limits.name : me.client.plan),
      groups: [{ label: t('nav.group_work'), items: NAV.slice(0, 5).map(item) }, { label: t('nav.group_account'), items: account }],
    });
  }

  // ------------------------------------------------------------------ overview
  function chart(days) {
    if (!days.length) return U.empty('chart', t('ov.no_data'));
    const max = Math.max(1, ...days.map((d) => d.total));
    const mag = Math.pow(10, Math.floor(Math.log10(max)));
    const top = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((v) => v >= max) || max;
    const readout = h('div', { class: 'chart-readout', text: t('ov.hover') });
    const say = (d) => { readout.textContent = d.day + ' · ' + t('ov.valid') + ': ' + num(d.valid) + ' · ' + t('ov.rejected') + ': ' + num(d.rejected); };
    const cols = days.map((d) => {
      const seg = (cls, v) => { const s = h('i', { class: cls }); s.style.height = (v / top * 100) + '%'; return s; };
      const stack = h('div', { class: 'stack' }, d.rejected > 0 ? seg('r', d.rejected) : null, d.valid > 0 ? seg('v', d.valid) : null, d.total === 0 ? h('i', { class: 'z' }) : null);
      return h('div', { class: 'col', title: d.day + ' - ' + t('ov.valid') + ': ' + d.valid + ', ' + t('ov.rejected') + ': ' + d.rejected, onmouseenter: () => say(d), onclick: () => say(d) }, stack);
    });
    const mk = (v) => h('div', { class: 'gl' }, h('span', { text: num(v) }));
    const mid = Math.floor(days.length / 2);
    return h('div', { class: 'chart', role: 'img', 'aria-label': t('ov.chart') },
      readout,
      h('div', { class: 'plot-wrap' },
        h('div', { class: 'grid-lines', 'aria-hidden': 'true' }, mk(top), mk(top / 2), mk(0)),
        h('div', { class: 'plot' }, cols)),
      h('div', { class: 'xaxis', 'aria-hidden': 'true' }, h('span', { text: days[0].day.slice(5) }), h('span', { text: days[mid].day.slice(5) }), h('span', { text: days[days.length - 1].day.slice(5) })));
  }

  async function overview(box) {
    box.append(U.head(t('nav.overview'), t('ov.sub')));
    const [m, u] = await Promise.all([api('GET', '/api/me'), api('GET', '/api/usage?days=30')]);
    me = m;
    const L = m.limits, mo = m.usage.month, td = m.usage.today;
    const pct = L.monthly ? Math.min(100, Math.round((mo.total / L.monthly) * 100)) : 100;
    const rate = mo.total ? Math.round((mo.valid / mo.total) * 100) : 0;
    const lim = (ic, label, v) => h('div', { class: 'lim' }, U.icon(ic, 16), h('span', { class: 'lim-v', text: num(v) }), h('span', { class: 'lim-l', text: label }));
    box.append(
      m.mock ? alertBox('warn', t('ov.mock')) : null,
      m.counts.apps === 0 ? h('div', { class: 'next-step' },
        h('span', { class: 'next-ic' }, U.icon('rocket', 22)),
        h('div', { class: 'grow' }, h('div', { class: 'next-k', text: t('ov.next') }), h('div', { class: 'next-t', text: t('ov.no_app') })),
        h('a', { class: 'btn accent', href: '#/setup' }, t('ov.go_setup'), U.icon('arrow', 16))) : null,
      U.card({ cls: 'plan-card', title: t('ov.plan'), actions: h('div', { class: 'row' }, badge(L.name), L.name === 'free' ? h('a', { class: 'btn sm', href: '#/billing' }, U.icon('zap', 14), t('ov.upgrade')) : null) },
        m.client.planExpiresAt ? h('p', { class: 'hint', text: t('ov.expires', dt(m.client.planExpiresAt)) }) : null,
        h('div', { class: 'quota' },
          h('div', null, h('span', { class: 'quota-n', text: num(mo.total) }), h('span', { class: 'quota-of', text: t('ov.of_month', num(L.monthly)) })),
          h('div', { class: 'quota-left', text: t('ov.left', num(m.remaining)) })),
        U.bar(pct, pct >= 100 ? 'full' : pct >= 80 ? 'hi' : ''),
        h('div', { class: 'lims' }, lim('zap', t('ov.lim_rpm'), L.rpm), lim('key', t('ov.lim_keys'), L.maxKeys), lim('lock', t('ov.lim_sas'), L.maxServiceAccounts), lim('phone', t('ov.lim_apps'), L.maxApps))),
      h('div', { class: 'grid c3' },
        U.stat(t('ov.today'), num(td.total), t('ov.vs', num(td.valid), num(td.rejected))),
        U.stat(t('ov.month'), num(mo.total), t('ov.vs', num(mo.valid), num(mo.rejected))),
        U.stat(t('ov.rate'), rate + '%', t('ov.rate_sub'), mo.total && rate < 90 ? 'warn' : '')),
      U.card({ title: t('ov.chart'), sub: t('ov.chart_sub'), icon: 'chart', actions: h('div', { class: 'legend' }, h('span', null, h('i', { class: 'lg-v' }), t('ov.valid')), h('span', null, h('i', { class: 'lg-r' }), t('ov.rejected'))) },
        chart(u.days)));
  }

  // ------------------------------------------------------------------ setup (wizard + service account + apps)
  async function setup(box) {
    box.append(U.head(t('nav.setup'), t('setup.sub')));
    const wizBox = h('div');
    const manual = (() => { try { return JSON.parse(localStorage.getItem('pb_wiz') || '{}'); } catch (e) { return {}; } })();
    const saveManual = () => { try { localStorage.setItem('pb_wiz', JSON.stringify(manual)); } catch (e) { /* ignore */ } };
    const curlSample = 'cur' + 'l -X POST ' + me.apiBase + '/v1/verify -H "Authorization: Bearer YOUR_API_KEY" -H "Content-Type: application/json" -d \'{"packageName":"com.company.app","productId":"coins_100","purchaseToken":"<token>","type":"product"}\'';
    const ref = { upload: null };
    let state = { sas: 0, apps: 0, keys: 0, purchases: 0, hooks: false };
    let openIdx = -1; // wizard step currently expanded (-1 = follow the first unfinished step)
    let touched = false;

    function renderWizard() {
      const st = state;
      const steps = [
        { n: 1, done: !!(manual.s1 || st.sas > 0), manual: 's1' },
        { n: 2, done: !!(manual.s2 || st.sas > 0), manual: 's2' },
        { n: 3, done: st.sas > 0 && st.apps > 0, action: h('button', { class: 'btn sm', type: 'button', onclick: () => U.scrollToEl(ref.upload) }, t('wiz.go_upload'), U.icon('arrow', 14)) },
        { n: 4, done: st.keys > 0, action: h('a', { class: 'btn sm', href: '#/keys' }, t('wiz.go_keys'), U.icon('arrow', 14)) },
        { n: 5, done: st.purchases > 0, action: h('button', { class: 'btn sm', type: 'button', onclick: () => copy(curlSample) }, U.icon('copy', 14), t('wiz.copy_curl')) },
        { n: 6, done: st.hooks, optional: true, action: h('a', { class: 'btn sm', href: '#/hooks' }, t('wiz.go_hooks'), U.icon('arrow', 14)) },
      ];
      const doneCount = steps.filter((s) => s.done).length;
      const firstTodo = steps.findIndex((s) => !s.done);
      let cur = touched ? openIdx : firstTodo;
      const pct = Math.round((doneCount / steps.length) * 100);
      const parts = [];
      // expand / collapse in place (keeps keyboard focus on the header button)
      const apply = () => parts.forEach((p, j) => { U.setCls(p.li, 'open', cur === j); p.btn.setAttribute('aria-expanded', cur === j ? 'true' : 'false'); });
      const toggle = (i) => { cur = cur === i ? -2 : i; touched = true; openIdx = cur; apply(); };
      mount(wizBox, U.card({ cls: 'wiz', title: t('wiz.title'), sub: t('wiz.sub'), icon: 'rocket' },
        h('div', { class: 'wiz-progress' }, U.bar(pct, doneCount === steps.length ? 'ok' : ''), h('span', { class: 'wiz-count', text: t('wiz.progress', doneCount, steps.length) })),
        doneCount === steps.length ? alertBox('ok', t('wiz.all_done')) : null,
        h('ol', { class: 'wz' }, steps.map((s, i) => {
          const isCur = i === firstTodo;
          const bodyId = 'wz-body-' + s.n;
          const btn = h('button', { class: 'wz-head', type: 'button', 'aria-expanded': cur === i ? 'true' : 'false', 'aria-controls': bodyId, onclick: () => toggle(i) },
            h('span', { class: 'wz-title', text: t('wiz.w' + s.n + 't') }),
            s.optional ? h('span', { class: 'pill', text: t('ui.optional') }) : null,
            s.done ? h('span', { class: 'pill ok', text: t('wiz.done') }) : isCur ? h('span', { class: 'pill now', text: t('wiz.next') }) : null,
            U.icon('chevron', 16));
          const li = h('li', { class: 'wz-step' + (s.done ? ' done' : '') + (isCur ? ' current' : '') + (cur === i ? ' open' : '') },
            h('span', { class: 'wz-dot', 'aria-hidden': 'true' }, s.done ? U.icon('check', 14) : String(s.n)),
            h('div', { class: 'wz-main' }, btn,
              h('div', { class: 'wz-body', id: bodyId },
                h('p', { class: 'wz-what', text: t('wiz.w' + s.n) }),
                h('p', { class: 'wz-why', text: t('wiz.w' + s.n + 'why') }),
                s.n === 5 ? h('pre', { class: 'pre', text: curlSample }) : null,
                h('div', { class: 'row' },
                  s.manual && !s.done ? h('button', { class: 'btn sm', type: 'button', onclick: () => { manual[s.manual] = true; saveManual(); touched = false; renderWizard(); } }, U.icon('check', 14), t('wiz.mark')) : null,
                  s.action || null))));
          parts.push({ li, btn });
          return li;
        }))));
    }
    renderWizard();
    Promise.all([
      api('GET', '/api/play').catch(() => ({ serviceAccounts: [] })),
      api('GET', '/api/keys').catch(() => ({ keys: [] })),
      api('GET', '/api/purchases?limit=1').catch(() => ({ items: [] })),
      api('GET', '/api/webhook').catch(() => ({})),
      api('GET', '/api/rtdn').catch(() => ({})),
    ]).then(([play, keys, pur, wh, rt]) => {
      state = {
        sas: play.serviceAccounts.length,
        apps: play.serviceAccounts.reduce((a, s) => a + (s.apps ? s.apps.length : 0), 0),
        keys: keys.keys.filter((k) => k.status === 'active').length,
        purchases: pur.items.length,
        hooks: !!(wh.url || rt.configured),
      };
      renderWizard();
    });
    box.append(wizBox);

    // ---- upload form
    let jsonText = '';
    const label = h('input', { type: 'text', maxlength: 60, placeholder: 'My Play service account' });
    const pkg = h('input', { type: 'text', maxlength: 150, placeholder: 'com.company.app', autocapitalize: 'none', spellcheck: 'false' });
    const info = h('div', { class: 'file-info', 'aria-live': 'polite' });
    const paste = h('textarea', { placeholder: '{ "type": "service_account", ... }', spellcheck: 'false', autocomplete: 'off', oninput: () => { jsonText = paste.value; } });
    const file = h('input', { type: 'file', accept: '.json,application/json', class: 'sr' });
    const takeFile = (f) => {
      if (!f) return;
      if (f.size > 16000) { toast(t('setup.too_big'), true); file.value = ''; return; }
      const fr = new FileReader();
      fr.onload = () => {
        jsonText = String(fr.result);
        let mail = '';
        try { mail = JSON.parse(jsonText).client_email || ''; } catch (e) { /* validated server-side */ }
        mount(info, h('span', { class: 'file-ok' }, U.icon('ok', 16), t('setup.loaded', mail || f.name)));
      };
      fr.readAsText(f);
    };
    file.addEventListener('change', () => takeFile(file.files[0]));
    const drop = h('label', { class: 'drop' }, file, U.icon('upload', 22), h('span', { class: 'drop-t', text: t('setup.drop') }), h('span', { class: 'drop-h', text: t('setup.drop_hint') }));
    drop.addEventListener('dragover', (ev) => { ev.preventDefault(); U.setCls(drop, 'over', true); });
    drop.addEventListener('dragleave', () => U.setCls(drop, 'over', false));
    drop.addEventListener('drop', (ev) => { ev.preventDefault(); U.setCls(drop, 'over', false); takeFile(ev.dataTransfer && ev.dataTransfer.files ? ev.dataTransfer.files[0] : null); });
    const msg = h('div', { class: 'form-msg' });
    const ready = h('input', { type: 'checkbox', id: 'rdy' });
    const submit = h('button', { class: 'btn', type: 'submit', disabled: true }, U.icon('shield', 16), t('setup.upload'));
    ready.addEventListener('change', () => { submit.disabled = !ready.checked; });
    const form = h('form', {
      onsubmit: (ev) => {
        ev.preventDefault();
        clear(msg);
        if (!jsonText) { mount(msg, alertBox('err', t('setup.need_json'))); return; }
        busy(submit, () => api('POST', '/api/service-accounts', { label: label.value.trim(), packageName: pkg.value.trim(), json: jsonText }))
          .then(() => { jsonText = ''; paste.value = ''; file.value = ''; clear(info); ready.checked = false; submit.disabled = true; toast(t('setup.done')); load(); },
            (e) => { mount(msg, errBox(e)); submit.disabled = !ready.checked; });
      },
    },
    h('div', { class: 'grid c2' }, field(t('setup.label'), label), field(t('setup.pkg'), pkg, t('setup.pkg_hint'))),
    h('div', { class: 'field' }, h('label', { text: t('setup.json') }), drop, info),
    h('details', { class: 'more' }, h('summary', { text: t('setup.paste') }), paste),
    U.check(ready, t('setup.confirm')), msg,
    h('div', { class: 'row' }, submit, h('span', { class: 'secure' }, U.icon('lock', 14), t('setup.secure'))));
    ref.upload = U.card({ id: 'upload', title: t('setup.new'), icon: 'upload' }, alertBox('warn', t('setup.warn')), form);
    box.append(ref.upload);

    // ---- connected service accounts + apps
    const list = h('div', { class: 'stack-gap' });
    box.append(list);
    function load() {
      api('GET', '/api/play').then((d) => {
        mount(list, h('div', { class: 'stack-gap' }, d.serviceAccounts.length === 0 ? U.card({}, U.empty('key', t('setup.none'), t('setup.none_p'))) : d.serviceAccounts.map((sa) => {
          const addPkg = h('input', { type: 'text', maxlength: 150, placeholder: 'com.company.other', autocapitalize: 'none', 'aria-label': t('setup.pkg') });
          const addMsg = h('div', { class: 'form-msg' });
          const addBtn = h('button', { class: 'btn ghost sm', type: 'submit' }, U.icon('plus', 14), t('setup.add_app'));
          const delSa = h('button', { class: 'btn danger sm', type: 'button', onclick: () => { if (confirm(t('setup.del_sa_q'))) api('DELETE', '/api/service-accounts/' + sa.id).then(load, (e) => toast(errText(e), true)); } }, U.icon('trash', 14), t('delete'));
          return U.card({ cls: 'sa', title: sa.label, sub: t('setup.added', dt(sa.createdAt)), icon: 'key', actions: delSa },
            h('div', { class: 'copy-row' }, h('span', { class: 'mono grow', text: sa.clientEmail }),
              h('button', { class: 'btn ghost sm', type: 'button', onclick: () => copy(sa.clientEmail) }, U.icon('copy', 14), t('copy'))),
            sa.apps.length === 0 ? h('p', { class: 'hint', text: t('setup.no_apps') }) :
              U.table([t('setup.pkg'), ''], sa.apps.map((a) => [U.td(a.packageName, 'mono'),
                h('button', { class: 'btn danger sm', type: 'button', onclick: () => { if (confirm(t('setup.del_app_q'))) api('DELETE', '/api/apps/' + a.id).then(load, (e) => toast(errText(e), true)); } }, t('delete'))])),
            h('form', { class: 'inline-form', onsubmit: (ev) => { ev.preventDefault(); clear(addMsg); busy(addBtn, () => api('POST', '/api/apps', { packageName: addPkg.value.trim(), serviceAccountId: sa.id })).then(load, (e) => mount(addMsg, errBox(e))); } },
              h('div', { class: 'row' }, h('div', { class: 'grow' }, addPkg), addBtn), addMsg));
        })));
      }, (e) => mount(list, errBox(e)));
    }
    load();

    // ---- full written guide (collapsed: the wizard above is the quick path)
    box.append(h('details', { class: 'card guide' }, h('summary', null, U.icon('file', 18), h('span', { text: t('setup.guide') }), U.icon('chevron', 16)),
      h('div', { class: 'card-body' }, h('ol', { class: 'steps big' }, [1, 2, 3, 4, 5, 6].map((i) => h('li', null, h('div', null, h('b', { text: t('setup.s' + i + 't') }), h('div', { class: 'hint', text: t('setup.s' + i) }))))))));
  }

  // ------------------------------------------------------------------ API keys
  async function keys(box) {
    box.append(U.head(t('nav.keys'), t('keys.sub')));
    const d = await api('GET', '/api/keys');
    const name = h('input', { type: 'text', maxlength: 40, placeholder: 'production', 'aria-label': t('keys.name') });
    const out = h('div', { class: 'form-msg' });
    const btn = h('button', { class: 'btn', type: 'submit' }, U.icon('plus', 16), t('keys.create'));
    const list = h('div');
    const base = me.apiBase;
    function renderList(items) {
      mount(list, items.length === 0 ? U.empty('key', t('keys.none'), t('keys.none_p')) :
        U.table([t('keys.name'), t('keys.key'), t('keys.status'), t('keys.last'), ''], items.map((k) => [
          U.td(k.name, 'strong'), U.td(k.preview, 'mono'), badge(k.status), dt(k.lastUsedAt),
          k.status === 'active' ? h('button', { class: 'btn danger sm', type: 'button', onclick: () => { if (confirm(t('keys.revoke_q'))) api('DELETE', '/api/keys/' + k.id).then(() => api('GET', '/api/keys').then((r) => renderList(r.keys)), (e) => toast(errText(e), true)); } }, t('keys.revoke')) : null])));
    }
    renderList(d.keys);
    const sample = ['cur' + 'l -X POST ' + base + '/v1/verify \\', '  -H "Authorization: Bearer pb_xxxxxxxxxxxxxxxx_..." \\', '  -H "Content-Type: application/json" \\',
      '  -d \'{"packageName":"com.company.app","productId":"coins_100","purchaseToken":"<token>","type":"product"}\''].join('\n');
    const ep = (m, p) => h('div', { class: 'ep' }, h('span', { class: 'ep-m ' + m.toLowerCase(), text: m }), h('span', { class: 'mono', text: base + p }));
    box.append(
      U.card({ title: t('keys.title'), sub: t('keys.hint'), icon: 'key' },
        h('form', { onsubmit: (ev) => { ev.preventDefault(); clear(out); busy(btn, () => api('POST', '/api/keys', { name: name.value.trim() })).then((r) => { name.value = ''; mount(out, secretBox(r.key, t('keys.once'))); api('GET', '/api/keys').then((x) => renderList(x.keys)); }, (e) => mount(out, errBox(e))); } },
          h('div', { class: 'row' }, h('div', { class: 'grow' }, name), btn)), out),
      U.card({ cls: 'flush' }, list),
      U.card({ title: t('keys.quick'), icon: 'terminal' }, U.code(sample, 'bash'), h('h3', { class: 'mini-t', text: t('keys.endpoints') }),
        h('div', { class: 'eps' }, ep('POST', '/v1/verify'), ep('POST', '/v1/acknowledge'), ep('POST', '/v1/consume'), ep('GET', '/v1/status/:orderId'))));
  }

  // ------------------------------------------------------------------ webhook + RTDN
  async function hooks(box) {
    box.append(U.head(t('nav.hooks'), t('hooks.sub')));
    const [wh, rt] = await Promise.all([api('GET', '/api/webhook'), api('GET', '/api/rtdn')]);
    const url = h('input', { type: 'url', maxlength: 300, placeholder: 'https://example.com/playbot/webhook', value: wh.url || '' });
    const whOut = h('div', { class: 'form-msg' });
    const saveBtn = h('button', { class: 'btn', type: 'submit' }, t('hooks.save'));
    const evTable = wh.events.length === 0 ? U.empty('bell', t('hooks.no_events')) :
      U.table([t('hooks.ev'), t('keys.status'), 'HTTP', t('hooks.time')], wh.events.map((e) => [U.td(e.type, 'mono'), badge(e.status), e.httpStatus || '-', dt(e.createdAt)]));
    const rtOut = h('div', { class: 'form-msg' });
    const statusNode = h('span');
    const setStatus = () => mount(statusNode, h('span', null, rt.configured ? badge('active') : badge('pending')));
    setStatus();
    const rtBtn = h('button', { class: 'btn', type: 'button', onclick: () => { if (!rt.configured || confirm(t('hooks.rtdn_rotate_q'))) api('POST', '/api/rtdn/rotate').then((r) => { rt.configured = true; setStatus(); rtBtn.textContent = t('hooks.rtdn_rotate'); mount(rtOut, secretBox(r.url, t('hooks.rtdn_once'))); }, (e) => toast(errText(e), true)); } }, t(rt.configured ? 'hooks.rtdn_rotate' : 'hooks.rtdn_gen'));
    const oidc = h('input', { type: 'text', maxlength: 200, placeholder: 'pubsub-push@my-project.iam.gserviceaccount.com', value: rt.oidcEmail || '' });
    const oidcMsg = h('div', { class: 'form-msg' });
    box.append(
      U.card({ title: t('hooks.wh_title'), sub: t('hooks.wh_hint'), icon: 'send' },
        h('form', { onsubmit: (ev) => { ev.preventDefault(); clear(whOut); busy(saveBtn, () => api('PUT', '/api/webhook', { url: url.value.trim() })).then((r) => { toast(t('saved')); mount(whOut, r.secret ? secretBox(r.secret, t('hooks.secret_once')) : h('span')); }, (e) => mount(whOut, errBox(e))); } },
          field('URL (https)', url), h('div', { class: 'row' }, saveBtn,
            h('button', { class: 'btn ghost', type: 'button', onclick: () => api('POST', '/api/webhook/test').then((r) => toast(r.delivered ? t('hooks.test_ok') : t('hooks.test_fail', r.status), !r.delivered), (e) => toast(errText(e), true)) }, t('hooks.test')),
            h('button', { class: 'btn ghost', type: 'button', onclick: () => { if (confirm(t('hooks.rotate_q'))) api('POST', '/api/webhook/rotate').then((r) => mount(whOut, secretBox(r.secret, t('hooks.secret_once'))), (e) => toast(errText(e), true)); } }, t('hooks.rotate')))),
        whOut,
        h('h3', { class: 'mini-t', text: t('hooks.sig') }),
        U.code('X-PlayBot-Signature: t=<unix>,v1=<hex>\nv1 = HMAC_SHA256(secret, t + "." + rawBody)\nreject if |now - t| > 300s', 'signature'),
        h('h3', { class: 'mini-t', text: t('hooks.ev') }), evTable),
      U.card({ title: t('hooks.rtdn_title'), sub: t('hooks.rtdn_hint'), icon: 'bell', actions: h('div', { class: 'row' }, h('span', { class: 'hint', text: t('hooks.status') }), statusNode) },
        U.steps([1, 2, 3, 4].map((i) => t('hooks.rtdn_s' + i)), 'big'),
        h('div', { class: 'row' }, rtBtn), rtOut,
        h('h3', { class: 'mini-t', text: t('hooks.oidc_title') }), h('p', { class: 'hint', text: t('hooks.oidc_hint') }),
        h('p', { class: 'small' }, t('hooks.audience') + ': ', h('code', { text: rt.audience })),
        h('form', { onsubmit: (ev) => { ev.preventDefault(); clear(oidcMsg); api('PUT', '/api/rtdn', { oidcEmail: oidc.value.trim() || null }).then(() => toast(t('saved')), (e) => mount(oidcMsg, errBox(e))); } },
          field(t('hooks.oidc_email'), oidc), oidcMsg, h('button', { class: 'btn ghost', type: 'submit' }, t('hooks.save')))));
  }

  // ------------------------------------------------------------------ purchases
  async function purchases(box) {
    box.append(U.head(t('nav.purchases'), t('pur.sub')));
    const heads = [t('pur.order'), t('pur.product'), t('keys.status'), t('pur.time')];
    const tbl = U.table(heads, []);
    const more = h('button', { class: 'btn ghost', type: 'button' }, t('pur.more'));
    let next = null;
    const empty = U.empty('receipt', t('pur.none'), t('pur.none_p'));
    async function load() {
      const r = await api('GET', '/api/purchases?limit=25' + (next ? '&before=' + next : ''));
      r.items.forEach((p) => tbl.tbody.appendChild(U.tr(heads, [U.td(p.orderId || '-', 'mono'), U.td(p.productId, 'mono'), badge(p.status), dt(p.lastVerifiedAt)])));
      next = r.next;
      more.style.display = next ? '' : 'none';
      const has = tbl.tbody.children.length > 0;
      tbl.style.display = has ? '' : 'none';
      empty.style.display = has ? 'none' : '';
    }
    more.addEventListener('click', () => busy(more, load).catch((e) => toast(errText(e), true)));
    box.append(U.card({ title: t('pur.title'), icon: 'receipt', cls: 'flush-body' }, tbl, empty, h('div', { class: 'center more-row' }, more)));
    await load();
  }

  // ------------------------------------------------------------------ billing (Binance USDT + promo codes)
  async function billing(box) {
    box.append(U.head(t('nav.billing'), t('bill.sub')));
    const d = await api('GET', '/api/billing');
    const B = d.billing;
    const price = B.pricePerMonth;
    const fmt = (n) => Number(n).toFixed(2);
    const months = h('select', null, B.months.map((m) => h('option', { value: m, text: t('bill.months', m) })));
    const network = h('select', null, B.wallets.map((w) => h('option', { value: w.network, text: w.network })));
    const txid = h('input', { type: 'text', maxlength: 140, autocomplete: 'off', spellcheck: 'false', placeholder: '64-char hash' });
    const confirmBox = h('input', { type: 'checkbox', id: 'netok' });
    const promoIn = h('input', { type: 'text', maxlength: 32, autocomplete: 'off', spellcheck: 'false', autocapitalize: 'characters', placeholder: t('promo.placeholder') });
    const promoMsg = h('div', { class: 'form-msg' });
    const sum = h('div');
    const addrBox = h('div');
    const msg = h('div', { class: 'form-msg' });
    const btn = h('button', { class: 'btn lg block', type: 'submit', disabled: true }, U.icon('send', 16), t('bill.submit'));
    const txField = field('TxID', txid, t('bill.txid_hint'));
    const confirmRow = U.check(confirmBox, t('bill.confirm'));
    let promo = null; // {code, original, discount, final} from server validation
    const isFree = () => promo && Number(promo.final) <= 0;
    const syncBtn = () => { btn.disabled = !(isFree() || confirmBox.checked); };
    const refresh = () => {
      const original = fmt(price * Number(months.value));
      const w = B.wallets.find((x) => x.network === network.value);
      if (promo) {
        mount(sum, h('div', { class: 'breakdown' },
          h('div', { class: 'brow' }, h('span', { class: 'mute', text: t('promo.original') }), h('span', { class: 'strike', text: '$' + promo.original })),
          h('div', { class: 'brow' }, h('span', { class: 'mute', text: t('promo.discount') + ' (' + promo.code + ')' }), h('span', { class: 'ok-t', text: '-$' + promo.discount })),
          h('div', { class: 'brow final' }, h('span', { text: t('promo.final') }), h('span', { class: 'amt', text: '$' + promo.final + ' USDT' })),
          h('p', { class: 'hint', text: t('bill.total', promo.final, months.value) })));
      } else {
        mount(sum, h('div', { class: 'breakdown' },
          h('div', { class: 'brow final' }, h('span', { text: t('promo.final') }), h('span', { class: 'amt', text: '$' + original + ' USDT' })),
          h('p', { class: 'hint', text: t('bill.total', original, months.value) })));
      }
      mount(addrBox, isFree() ? alertBox('ok', t('promo.free'))
        : w ? h('div', { class: 'addr' }, h('div', { class: 'addr-t', text: t('bill.send_to', network.value) }), h('div', { class: 'secret', text: w.address }),
          h('div', { class: 'row' }, h('button', { class: 'btn ghost sm', type: 'button', onclick: () => copy(w.address) }, U.icon('copy', 14), t('copy')))) : h('span'));
      U.setCls(txField, 'hide', !!isFree());
      U.setCls(confirmRow, 'hide', !!isFree());
      syncBtn();
    };
    const applyBtn = h('button', {
      class: 'btn ghost', type: 'button',
      onclick: () => {
        const code = promoIn.value.trim().toUpperCase();
        if (!code) return;
        clear(promoMsg);
        busy(applyBtn, () => api('POST', '/api/billing/promo/validate', { code, months: Number(months.value) }))
          .then((r) => {
            promo = r;
            mount(promoMsg, U.alert('ok', [t('promo.applied', r.code) + ' ',
              h('button', { class: 'btn ghost sm', type: 'button', onclick: () => { promo = null; promoIn.value = ''; clear(promoMsg); refresh(); } }, t('promo.remove'))], 'small'));
            refresh();
          }, (e) => { promo = null; mount(promoMsg, errBox(e)); refresh(); });
      },
    }, t('promo.apply'));
    months.addEventListener('change', () => { if (promo) { promo = null; clear(promoMsg); } refresh(); });
    network.addEventListener('change', refresh);
    confirmBox.addEventListener('change', syncBtn);
    refresh();

    const histHeads = [t('bill.date'), t('bill.amount'), t('promo.col'), 'Network', 'TxID', t('keys.status')];
    const hist = d.payments.length === 0 ? U.empty('wallet', t('bill.none')) :
      U.table(histHeads, d.payments.map((p) => [dt(p.createdAt),
        h('div', null, h('div', { text: '$' + p.amount + ' / ' + t('bill.months', p.months) }), p.originalAmount && p.originalAmount !== p.amount ? h('div', { class: 'hint strike', text: '$' + p.originalAmount }) : null),
        h('div', null, p.promoCode ? h('span', { class: 'badge pro', text: p.promoCode }) : h('span', { class: 'mute', text: '-' }), p.discount ? h('div', { class: 'ok-t small', text: '-$' + p.discount }) : null),
        p.network || '-', U.td(p.txid ? p.txid.slice(0, 10) + '…' : '-', 'mono'),
        h('div', null, badge(p.status), p.note ? h('div', { class: 'hint', text: p.note }) : null)]));

    const curName = me && me.limits ? me.limits.name : 'free';
    const LIM = [['adm.f_monthly', 'monthly'], ['adm.f_rpm', 'rpm'], ['adm.f_keys', 'maxKeys'], ['adm.f_sas', 'maxServiceAccounts'], ['adm.f_apps', 'maxApps']];
    const planCard = (name, lim, priceNode, featured) => h('div', { class: 'plan' + (featured ? ' pro' : '') },
      h('div', { class: 'plan-name' }, name + ' ', badge(name.toLowerCase()), curName === name.toLowerCase() ? h('span', { class: 'pill now', text: t('ui.current') }) : null),
      priceNode,
      h('dl', { class: 'spec' }, LIM.map((x) => h('div', null, h('dt', { text: t(x[0]) }), h('dd', { text: num(lim[x[1]]) })))));
    box.append(
      h('div', { class: 'plans' },
        planCard('Free', B.free, h('div', { class: 'plan-price', text: '$0' }), false),
        planCard('Pro', B.pro, h('div', { class: 'plan-price' }, '$' + fmt(price), h('small', { text: ' / ' + t('bill.month') })), true)),
      h('div', { class: 'promo-band' }, h('span', { class: 'promo-ic' }, U.icon('tag', 20)), h('span', { text: t('land.promo') })),
      B.wallets.length === 0 || price <= 0 ? alertBox('warn', t('bill.unavailable')) : U.card({ title: t('bill.pay_title'), icon: 'wallet' },
        U.alert('err', [h('b', { text: t('bill.net_warn_title') }), h('div', { text: t('bill.net_warn', B.wallets.map((w) => w.network).join(' / ')) })], 'big'),
        U.steps([1, 2, 3, 4].map((i) => t('bill.s' + i)), 'big h4'),
        h('form', { class: 'pay-grid', onsubmit: (ev) => { ev.preventDefault(); clear(msg); const body = { months: Number(months.value), network: network.value, txid: txid.value.trim(), confirmNetwork: confirmBox.checked }; if (promo) body.promoCode = promo.code; busy(btn, () => api('POST', '/api/billing/payments', body)).then(() => { toast(t('bill.sent')); route(); }, (e) => { mount(msg, errBox(e)); syncBtn(); }); } },
          h('div', { class: 'pay-fields' },
            h('div', { class: 'grid c2' }, field(t('bill.period'), months), field(t('bill.network'), network)),
            field(t('promo.label'), h('div', { class: 'row nowrap' }, h('div', { class: 'grow' }, promoIn), applyBtn), null, null, promoIn),
            promoMsg, txField, confirmRow),
          h('aside', { class: 'pay-side' },
            h('div', { class: 'side-t', text: t('bill.summary') }), sum, addrBox,
            B.payId ? h('div', { class: 'payid' }, h('span', { text: 'Binance Pay ID: ' }), h('b', { class: 'mono', text: B.payId }), h('button', { class: 'btn ghost sm', type: 'button', onclick: () => copy(B.payId) }, t('copy'))) : null,
            msg, btn))),
      U.card({ title: t('bill.history'), icon: 'receipt', cls: 'flush-body' }, hist));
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
    U.setCls(box, 'loading', false);
  }
  window.addEventListener('hashchange', route);
  PB.onLang = () => (verifying && me ? showVerify() : me ? route() : authMode === 'forgot' ? showForgot() : authMode === 'reset' ? showReset() : showAuth());

  async function boot() {
    try {
      me = await api('GET', '/api/me');
      PB.setCsrf(me.csrfToken);
      route();
    } catch (e) {
      if (e.status === 401) showAuth();
      else mount(root, h('div', { class: 'center-page' }, h('div', { class: 'auth-card solo' }, h('h2', { text: t('fatal') }), errBox(e))));
    }
  }
  boot();
})();
