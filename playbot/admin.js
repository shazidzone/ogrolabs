/* PlayBot admin panel. Every action is enforced server-side (session + is_admin); this page is only a UI. */
(function () {
  'use strict';
  const { t, h, api, toast, errText, num, dt, mount, badge, busy, copy, langButton } = PB;
  const root = document.getElementById('app');
  let me = null;
  const TABS = [['overview', 'adm.overview'], ['clients', 'adm.clients'], ['payments', 'adm.payments'], ['plans', 'adm.plans'], ['binance', 'adm.binance'], ['promos', 'adm.promos']];
  const alertBox = (cls, text) => h('div', { class: 'alert ' + cls, text });
  const mountBody = (tb, node) => { tb.textContent = ''; Array.from(node.childNodes).forEach((n) => tb.appendChild(n)); };
  const th = (arr) => h('thead', null, h('tr', null, arr.map((x) => h('th', { text: x }))));

  function shell(active) {
    const view = PB.safeAppend(h('div', { class: 'wrap' }));
    mount(root, h('div', null,
      h('header', { class: 'top' }, h('div', { class: 'in' }, h('span', { class: 'logo' }, 'Play', h('b', null, 'Bot'), ' ', h('span', { class: 'badge pro', text: 'admin' })), h('span', { class: 'sp' }),
        h('span', { class: 'user-chip', text: me.client.email }), langButton(), h('a', { class: 'btn ghost sm', href: 'index.html' }, t('adm.back')))),
      h('div', { class: 'shell' }, h('nav', { class: 'tabs' }, TABS.map((x) => h('a', { href: '#/' + x[0], class: x[0] === active ? 'on' : '' }, t(x[1])))), view),
      h('footer', { class: 'foot' }, h('span', { text: t('land.foot') }))));
    return view;
  }

  async function overview(box) {
    const [d, paySet, plansD, promosD] = await Promise.all([
      api('GET', '/api/admin/overview'),
      api('GET', '/api/admin/payment-settings').catch(() => ({ wallets: [], payId: null })),
      api('GET', '/api/admin/plans').catch(() => ({ plans: [] })),
      api('GET', '/api/admin/promos').catch(() => ({ promos: [] })),
    ]);
    const s = d.stats;
    const proPlan = plansD.plans.find((x) => x.name === 'pro');
    const checks = [
      { done: paySet.wallets.length > 0, t: 'adm.check_binance', why: 'adm.check_binance_why', href: '#/binance' },
      { done: !!(proPlan && proPlan.priceUsdt > 0), t: 'adm.check_price', why: 'adm.check_price_why', href: '#/plans' },
      { done: promosD.promos.some((x) => x.active), t: 'adm.check_promo', why: 'adm.check_promo_why', href: '#/promos' },
      { done: s.pendingPayments === 0, t: 'adm.check_payments', why: 'adm.check_payments_why', href: '#/payments' },
    ];
    box.append(h('div', { class: 'card featured' }, h('h2', { text: t('adm.check_title') }), h('p', { class: 'mute small', text: t('adm.check_sub') }),
      checks.map((c) => h('div', { class: 'check-row' + (c.done ? ' done' : '') },
        h('div', { class: 'check-mark', text: c.done ? '✓' : '!' }),
        h('div', { class: 'grow' }, h('div', { class: 'wiz-t', text: t(c.t) }), h('div', { class: 'mute small', text: t(c.why) })),
        h('a', { class: 'btn ghost sm', href: c.href }, t('adm.check_open'))))));
    const stat = (n, l) => h('div', { class: 'stat' }, h('div', { class: 'n', text: num(n) }), h('div', { class: 'l', text: l }));
    box.append(
      d.masterKey === 'mismatch' ? h('div', { class: 'alert err big', text: t('adm.mk_bad') }) : h('div', { class: 'alert ok', text: t('adm.mk_ok') }),
      h('div', { class: 'grid c3' }, stat(s.clients, t('adm.clients')), stat(s.pro, t('adm.pro_active')), stat(s.suspended, t('adm.suspended')),
        stat(s.pendingPayments, t('adm.pending_pay')), stat(s.today, t('adm.verifies_today')), stat(s.month, t('adm.verifies_month')),
        stat(s.emailVerified ?? 0, t('adm.email_verified')), stat(s.emailUnverified ?? 0, t('adm.email_unverified'))));
  }

  async function clients(box) {
    const q = h('input', { type: 'text', maxlength: 100, placeholder: t('adm.search') });
    const body = h('tbody');
    const days = h('select', null, [[30, '30d'], [90, '90d'], [365, '365d']].map((x) => h('option', { value: x[0], text: x[1] })));
    async function load() {
      const d = await api('GET', '/api/admin/clients?q=' + encodeURIComponent(q.value.trim()));
      mountBody(body, h('tbody', null, d.clients.map((c) => h('tr', null,
        h('td', null, h('div', { text: c.email }), c.isAdmin ? h('span', { class: 'badge pro', text: 'admin' }) : null, c.emailVerified ? null : h('span', { class: 'badge pending', text: t('adm.email_unverified') })),
        h('td', null, badge(c.plan), c.planExpiresAt ? h('div', { class: 'mute small', text: dt(c.planExpiresAt) }) : null),
        h('td', null, badge(c.status)),
        h('td', { text: num(c.monthTotal) + ' / ' + num(c.monthValid) }),
        h('td', { text: c.keys + ' / ' + c.apps }),
        h('td', null, h('div', { class: 'row' },
          c.isAdmin ? null : h('button', { class: 'btn sm ' + (c.status === 'active' ? 'danger' : 'ghost'), type: 'button',
            onclick: () => api('POST', '/api/admin/clients/' + c.id + '/' + (c.status === 'active' ? 'suspend' : 'unsuspend')).then(() => { toast(t('saved')); load(); }, (e) => toast(errText(e), true)) }, t(c.status === 'active' ? 'adm.suspend' : 'adm.unsuspend')),
          h('button', { class: 'btn ghost sm', type: 'button', onclick: () => api('POST', '/api/admin/clients/' + c.id + '/plan', { plan: 'pro', days: Number(days.value) }).then(() => { toast(t('saved')); load(); }, (e) => toast(errText(e), true)) }, t('adm.set_pro')),
          h('button', { class: 'btn ghost sm', type: 'button', onclick: () => api('POST', '/api/admin/clients/' + c.id + '/plan', { plan: 'free' }).then(() => { toast(t('saved')); load(); }, (e) => toast(errText(e), true)) }, t('adm.set_free')),
          c.isAdmin ? null : h('button', { class: 'btn ghost sm', type: 'button', onclick: () => {
            const pw = prompt(t('adm.reset_pw_q', c.email));
            if (pw === null) return;
            if (pw.length < 10) { toast(t('auth.pw_hint'), true); return; }
            api('POST', '/api/admin/clients/' + c.id + '/reset-password', { password: pw })
              .then(() => toast(t('adm.reset_pw_done', c.email)), (e) => toast(errText(e), true));
          } }, t('adm.reset_pw')),
          c.isAdmin ? null : h('button', { class: 'btn danger sm', type: 'button', onclick: () => {
            const typed = prompt(t('adm.delete_q', c.email));
            if (typed === null) return;
            if (typed.trim().toLowerCase() !== c.email.toLowerCase()) { toast(t('adm.delete_mismatch'), true); return; }
            api('DELETE', '/api/admin/clients/' + c.id)
              .then(() => { toast(t('adm.delete_done', c.email)); load(); }, (e) => toast(errText(e), true));
          } }, t('adm.delete_client'))))))));
    }
    let tmr = 0;
    q.addEventListener('input', () => { clearTimeout(tmr); tmr = setTimeout(() => load().catch((e) => toast(errText(e), true)), 300); });
    box.append(h('div', { class: 'card' }, h('div', { class: 'row' }, h('div', { class: 'grow' }, q), h('span', { class: 'mute small', text: t('adm.pro_days') }), days),
      h('div', { class: 'scroll' }, h('table', { class: 'tbl' }, th([t('adm.email'), t('adm.plan'), t('keys.status'), t('adm.usage'), t('adm.keys_apps'), '']), body))));
    await load();
  }

  async function payments(box) {
    const filter = h('select', null, [['pending', t('adm.f_pending')], ['', t('adm.f_all')]].map((x) => h('option', { value: x[0], text: x[1] })));
    const body = h('tbody');
    async function load() {
      const d = await api('GET', '/api/admin/payments' + (filter.value ? '?status=' + filter.value : ''));
      mountBody(body, h('tbody', null, d.payments.length === 0 ? h('tr', null, h('td', { class: 'mute', colspan: 6, text: t('pur.none') })) : d.payments.map((p) => h('tr', null,
        h('td', null, h('div', { text: p.email }), h('div', { class: 'mute small', text: dt(p.createdAt) })),
        h('td', null, h('div', { text: '$' + p.amount + ' (' + p.months + 'm)' }),
          p.promoCode ? h('div', { class: 'small' }, h('span', { class: 'badge pro', text: p.promoCode }), ' ', h('span', { class: 'ok', text: '-$' + (p.discount || '0') }), p.originalAmount ? h('span', { class: 'mute strike', text: ' $' + p.originalAmount }) : null) : null),
        h('td', null, h('div', { text: p.network }), p.networkConfirmed ? h('div', { class: 'ok small', text: t('adm.net_ok') }) : h('div', { class: 'bad small', text: t('adm.net_no') })),
        h('td', null, p.txid ? h('div', { class: 'mono', text: p.txid }) : h('div', { class: 'mute', text: '-' }), p.txid ? h('button', { class: 'btn ghost sm', type: 'button', onclick: () => copy(p.txid) }, t('copy')) : null),
        h('td', null, badge(p.status), p.note ? h('div', { class: 'mute small', text: p.note }) : null),
        h('td', null, p.status === 'pending' ? h('div', { class: 'row' },
          h('button', { class: 'btn sm', type: 'button', onclick: () => { if (confirm(t('adm.approve_q', p.email, p.amount, p.network))) api('POST', '/api/admin/payments/' + p.id + '/approve').then(() => { toast(t('saved')); load(); }, (e) => toast(errText(e), true)); } }, t('adm.approve')),
          h('button', { class: 'btn danger sm', type: 'button', onclick: () => { const note = prompt(t('adm.reject_note')); if (note !== null) api('POST', '/api/admin/payments/' + p.id + '/reject', { note }).then(() => { toast(t('saved')); load(); }, (e) => toast(errText(e), true)); } }, t('adm.reject'))) : null)))));
    }
    filter.addEventListener('change', () => load().catch((e) => toast(errText(e), true)));
    box.append(h('div', { class: 'card' }, h('div', { class: 'row' }, h('h2', { class: 'grow', text: t('adm.payments') }), filter),
      h('p', { class: 'mute small', text: t('adm.pay_hint') }),
      h('div', { class: 'scroll' }, h('table', { class: 'tbl' }, th([t('adm.email'), t('bill.amount'), t('bill.network'), 'TxID', t('keys.status'), '']), body))));
    await load();
  }

  async function plans(box) {
    const d = await api('GET', '/api/admin/plans');
    box.append(alertBox('warn', t('adm.plans_hint')));
    d.plans.forEach((p) => {
      const F = [['rpm', 'adm.f_rpm', 1, 1], ['monthly', 'adm.f_monthly', 0, 1], ['maxKeys', 'adm.f_keys', 0, 1], ['maxServiceAccounts', 'adm.f_sas', 0, 1], ['maxApps', 'adm.f_apps', 0, 1], ['priceUsdt', 'adm.f_price', 0, 0.01]];
      const inputs = {};
      const msg = h('div');
      const btn = h('button', { class: 'btn', type: 'submit' }, t('hooks.save'));
      const grid = h('div', { class: 'grid c3' }, F.map((f) => {
        inputs[f[0]] = h('input', { type: 'number', min: f[2], step: f[3], value: p[f[0]], required: true });
        return h('div', null, h('label', { text: t(f[1]) }), inputs[f[0]]);
      }));
      box.append(h('div', { class: 'card' }, h('h2', null, p.name.toUpperCase() + ' ', badge(p.name)),
        h('form', { onsubmit: (ev) => {
          ev.preventDefault(); mount(msg, h('span'));
          const body = {}; F.forEach((f) => { body[f[0]] = Number(inputs[f[0]].value); });
          busy(btn, () => api('PUT', '/api/admin/plans/' + p.name, body)).then((r) => { toast(t('saved')); mount(msg, alertBox('ok', r.note)); }, (e) => mount(msg, alertBox('err', errText(e))));
        } }, grid, msg, h('div', { class: 'row' }, btn))));
    });
  }


  async function binance(box) {
    const d = await api('GET', '/api/admin/payment-settings');
    const rows = h('div');
    const entries = [];
    const msg = h('div');
    const payId = h('input', { type: 'text', inputmode: 'numeric', maxlength: 20, value: d.payId || '', placeholder: '123456789' });
    const btn = h('button', { class: 'btn', type: 'submit' }, t('hooks.save'));
    function addRow(w) {
      const net = h('input', { type: 'text', maxlength: 12, value: w ? w.network : '', placeholder: 'TRC20' });
      const addr = h('input', { type: 'text', maxlength: 120, value: w ? w.address : '', placeholder: t('adm.wallet_addr') });
      const entry = { net: null, addr: null, alive: true };
      const del = h('button', { class: 'btn danger sm', type: 'button', onclick: () => { entry.alive = false; row.remove(); } }, t('delete'));
      const row = h('div', { class: 'row wallet-row' }, h('div', { class: 'grow' }, h('label', { text: t('bill.network') }), net),
        h('div', { class: 'grow' }, h('label', { text: t('adm.wallet_addr') }), addr), del);
      entry.net = net; entry.addr = addr; entries.push(entry);
      rows.append(row);
    }
    (d.wallets.length ? d.wallets : [null]).forEach(addRow);
    const add = h('button', { class: 'btn ghost sm', type: 'button', onclick: () => addRow(null) }, t('adm.wallet_add'));
    box.append(h('div', { class: 'card' }, h('h2', { text: t('adm.binance') }),
      h('p', { class: 'mute small', text: t('adm.binance_hint') }),
      d.walletsSource === 'env' ? alertBox('warn', t('adm.binance_env')) : null,
      h('form', { onsubmit: (ev) => {
        ev.preventDefault(); mount(msg, h('span'));
        const wallets = entries.filter((e) => e.alive)
          .map((e) => ({ network: e.net.value.trim(), address: e.addr.value.trim() }))
          .filter((w) => w.network || w.address);
        busy(btn, () => api('PUT', '/api/admin/payment-settings', { wallets, payId: payId.value.trim() || null }))
          .then((r) => { toast(t('saved')); mount(msg, alertBox('ok', r.note)); }, (e) => mount(msg, alertBox('err', errText(e))));
      } }, rows, h('div', { class: 'row' }, add),
        h('div', null, h('label', { text: t('adm.pay_id') }), payId, h('p', { class: 'mute small', text: t('adm.pay_id_hint') })),
        msg, h('div', { class: 'row' }, btn))));
  }

  async function promos(box) {
    const list = h('div');
    const msg = h('div');
    let editing = null;
    const code = h('input', { type: 'text', maxlength: 32, placeholder: 'WELCOME50', autocapitalize: 'characters', spellcheck: 'false' });
    const type = h('select', null, [['percent', t('adm.promo_percent')], ['fixed', t('adm.promo_fixed')]].map((x) => h('option', { value: x[0], text: x[1] })));
    const value = h('input', { type: 'number', min: 0, step: '0.01', required: true, placeholder: '50' });
    const plan = h('select', null, [['', t('adm.promo_any_plan')], ['pro', 'Pro']].map((x) => h('option', { value: x[0], text: x[1] })));
    const maxUses = h('input', { type: 'number', min: 1, step: 1, placeholder: t('adm.promo_unlimited') });
    const maxPer = h('input', { type: 'number', min: 1, step: 1, placeholder: t('adm.promo_unlimited') });
    const expires = h('input', { type: 'date' });
    const active = h('input', { type: 'checkbox', id: 'promo-active', checked: true });
    const submit = h('button', { class: 'btn', type: 'submit' }, t('adm.promo_create'));
    const fld = (label, input) => h('div', null, h('label', { text: label }), input);
    const reset = () => {
      editing = null; code.value = ''; type.value = 'percent'; value.value = ''; plan.value = '';
      maxUses.value = ''; maxPer.value = ''; expires.value = ''; active.checked = true;
      submit.textContent = t('adm.promo_create');
    };
    const form = h('form', {
      onsubmit: (ev) => {
        ev.preventDefault(); mount(msg, h('span'));
        const body = {
          code: code.value.trim().toUpperCase(), type: type.value, value: Number(value.value),
          plan: plan.value || null,
          maxUses: maxUses.value === '' ? null : Number(maxUses.value),
          maxUsesPerClient: maxPer.value === '' ? null : Number(maxPer.value),
          expiresAt: expires.value ? new Date(expires.value + 'T23:59:59').toISOString() : null,
          active: active.checked,
        };
        busy(submit, () => editing ? api('PUT', '/api/admin/promos/' + editing, body) : api('POST', '/api/admin/promos', body))
          .then(() => { toast(t('saved')); reset(); load(); }, (e) => mount(msg, alertBox('err', errText(e))));
      },
    },
    h('div', { class: 'grid c3' }, fld(t('adm.promo_code'), code), fld(t('adm.promo_type'), type), fld(t('adm.promo_value'), value)),
    h('div', { class: 'grid c3' }, fld(t('adm.promo_plan'), plan), fld(t('adm.promo_max_uses'), maxUses), fld(t('adm.promo_max_per_client'), maxPer)),
    h('div', { class: 'grid c2' }, fld(t('adm.promo_expires'), expires),
      h('label', { class: 'check', for: 'promo-active' }, active, h('span', { text: t('adm.promo_active') }))),
    msg, h('div', { class: 'row' }, submit,
      h('button', { class: 'btn ghost', type: 'button', onclick: reset }, t('promo.remove'))));
    const disc = (p) => p.type === 'percent' ? p.value + '%' : '$' + Number(p.value).toFixed(2);
    async function load() {
      const d = await api('GET', '/api/admin/promos');
      mount(list, d.promos.length === 0 ? h('p', { class: 'mute center', text: t('adm.promo_none') }) :
        h('div', { class: 'scroll' }, h('table', { class: 'tbl' },
          th([t('adm.promo_code'), t('adm.promo_discount'), t('adm.plan'), t('adm.promo_used'), t('adm.promo_limits'), t('adm.promo_exp'), t('keys.status'), '']),
          h('tbody', null, d.promos.map((p) => h('tr', null,
            h('td', null, h('span', { class: 'badge pro mono', text: p.code })),
            h('td', { class: 'ok', text: '-' + disc(p) }),
            h('td', { text: p.plan || t('adm.promo_any_plan') }),
            h('td', { text: num(p.usedCount) + (p.maxUses ? ' / ' + num(p.maxUses) : '') }),
            h('td', { class: 'small mute', text: (p.maxUses ? num(p.maxUses) : t('adm.promo_unlimited')) + ' · ' + (p.maxUsesPerClient ? num(p.maxUsesPerClient) + '/client' : t('adm.promo_unlimited')) }),
            h('td', { text: p.expiresAt ? dt(p.expiresAt) : t('adm.promo_never') }),
            h('td', null, badge(p.active ? 'active' : 'revoked')),
            h('td', null, h('div', { class: 'row' },
              h('button', { class: 'btn ghost sm', type: 'button', onclick: () => {
                editing = p.id; code.value = p.code; type.value = p.type; value.value = p.value; plan.value = p.plan || '';
                maxUses.value = p.maxUses ?? ''; maxPer.value = p.maxUsesPerClient ?? '';
                expires.value = p.expiresAt ? String(p.expiresAt).slice(0, 10) : ''; active.checked = !!p.active;
                submit.textContent = t('adm.promo_edit');
              } }, t('adm.promo_edit')),
              h('button', { class: 'btn sm ' + (p.active ? 'danger' : 'ghost'), type: 'button', onclick: () => api('PUT', '/api/admin/promos/' + p.id, { code: p.code, type: p.type, value: p.value, plan: p.plan, maxUses: p.maxUses, maxUsesPerClient: p.maxUsesPerClient, expiresAt: p.expiresAt, active: !p.active }).then(() => { toast(t('saved')); load(); }, (e) => toast(errText(e), true)) }, t(p.active ? 'adm.promo_disable' : 'adm.promo_enable'))))))))));
    }
    box.append(
      h('div', { class: 'card featured' }, h('h2', { text: t('adm.promo_new') }), h('p', { class: 'mute small', text: t('adm.promo_hint') }), form),
      h('div', { class: 'card' }, h('h2', { text: t('adm.promos') }), list));
    await load();
  }

  const VIEWS = { overview, clients, payments, plans, binance, promos };
  async function route() {
    if (!me) return;
    const want = location.hash.replace('#/', '');
    const name = VIEWS[want] ? want : 'overview';
    const box = shell(name);
    try { await VIEWS[name](box); } catch (e) {
      if (e.status === 401) { boot(); return; }
      box.append(alertBox('err', errText(e)));
    }
  }
  window.addEventListener('hashchange', route);
  PB.onLang = () => (me ? route() : boot());

  async function boot() {
    try {
      const d = await api('GET', '/api/me');
      PB.setCsrf(d.csrfToken);
      if (!d.client.isAdmin) { mount(root, h('div', { class: 'wrap' }, h('p', { class: 'center mute boot', text: '404 Not found' }))); return; }
      me = d;
      route();
    } catch (e) {
      mount(root, h('div', { class: 'wrap' }, h('div', { class: 'auth card' }, h('h2', { text: t('adm.signin') }), h('a', { class: 'btn', href: 'index.html' }, t('auth.login')), e.status === 401 ? null : alertBox('err', errText(e)))));
    }
  }
  boot();
})();
