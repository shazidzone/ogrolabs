/* PlayBot admin panel. Every action is enforced server-side (session + is_admin); this page is only a UI. */
(function () {
  'use strict';
  const { t, h, api, toast, errText, num, dt, mount, badge, busy, copy } = PB;
  const U = UI;
  const root = document.getElementById('app');
  let me = null;
  const TABS = [['overview', 'adm.overview', 'grid'], ['clients', 'adm.clients', 'users'], ['payments', 'adm.payments', 'receipt'], ['plans', 'adm.plans', 'sliders'], ['binance', 'adm.binance', 'wallet'], ['promos', 'adm.promos', 'tag']];
  const SUB = { overview: 'adm.sub_overview', clients: 'adm.sub_clients', payments: 'adm.sub_payments', plans: 'adm.sub_plans', binance: 'adm.sub_binance', promos: 'adm.sub_promos' };
  const alertBox = (cls, text, extra) => U.alert(cls, text, extra);
  const clear = (el) => mount(el, h('span'));
  const field = U.field;
  const fail = (e) => toast(errText(e), true);

  function shell(active) {
    const back = h('a', { class: 'btn ghost sm', href: 'index.html' }, U.icon('back', 15), t('adm.back'));
    return U.shell({
      active, email: me.client.email, tag: 'Admin', extra: [back],
      groups: [{ label: t('adm.group'), items: TABS.map((x) => ({ key: x[0], label: t(x[1]), icon: x[2], href: '#/' + x[0] })) }],
    });
  }
  const head = (key, title) => U.head(title, t(SUB[key]));

  async function overview(box) {
    box.append(head('overview', t('adm.overview')));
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
      { done: promosD.promos.some((x) => x.active), t: 'adm.check_promo', why: 'adm.check_promo_why', href: '#/promos', optional: true },
      { done: s.pendingPayments === 0, t: 'adm.check_payments', why: 'adm.check_payments_why', href: '#/payments' },
    ];
    const doneCount = checks.filter((c) => c.done).length;
    box.append(
      d.masterKey === 'mismatch' ? alertBox('err', t('adm.mk_bad'), 'big') : alertBox('ok', t('adm.mk_ok')),
      U.card({ cls: 'check-card', title: t('adm.check_title'), sub: t('adm.check_sub'), icon: 'list' },
        h('div', { class: 'wiz-progress' }, U.bar(Math.round((doneCount / checks.length) * 100), doneCount === checks.length ? 'ok' : ''), h('span', { class: 'wiz-count', text: t('adm.check_progress', doneCount, checks.length) })),
        h('div', { class: 'checks' }, checks.map((c, i) => h('div', { class: 'check-row' + (c.done ? ' done' : '') },
          h('span', { class: 'check-mark', 'aria-hidden': 'true' }, c.done ? U.icon('check', 15) : String(i + 1)),
          h('div', { class: 'grow' }, h('div', { class: 'check-t' }, t(c.t), c.optional ? h('span', { class: 'pill', text: t('ui.optional') }) : null), h('div', { class: 'hint', text: t(c.why) })),
          h('a', { class: 'btn ' + (c.done ? 'ghost' : '') + ' sm', href: c.href }, t('adm.check_open'), U.icon('arrow', 14)))))),
      h('h2', { class: 'sec-t', text: t('adm.stats') }),
      h('div', { class: 'grid c4' },
        U.stat(t('adm.clients'), num(s.clients)), U.stat(t('adm.pro_active'), num(s.pro)), U.stat(t('adm.suspended'), num(s.suspended), null, s.suspended ? 'warn' : ''),
        U.stat(t('adm.pending_pay'), num(s.pendingPayments), null, s.pendingPayments ? 'warn' : ''), U.stat(t('adm.verifies_today'), num(s.today)), U.stat(t('adm.verifies_month'), num(s.month)),
        U.stat(t('adm.email_verified'), num(s.emailVerified ?? 0)), U.stat(t('adm.email_unverified'), num(s.emailUnverified ?? 0))));
  }

  async function clients(box) {
    box.append(head('clients', t('adm.clients')));
    const q = h('input', { type: 'search', maxlength: 100, placeholder: t('adm.search'), 'aria-label': t('adm.search') });
    const days = h('select', { 'aria-label': t('adm.pro_days') }, [[30, '30d'], [90, '90d'], [365, '365d']].map((x) => h('option', { value: x[0], text: x[1] })));
    const holder = h('div');
    const heads = [t('adm.email'), t('adm.plan'), t('keys.status'), t('adm.usage'), t('adm.keys_apps'), ''];
    async function load() {
      const d = await api('GET', '/api/admin/clients?q=' + encodeURIComponent(q.value.trim()));
      mount(holder, d.clients.length === 0 ? U.empty('users', t('adm.no_clients')) : U.table(heads, d.clients.map((c) => [
        h('div', null, h('div', { class: 'strong', text: c.email }), h('div', { class: 'row tight' }, c.isAdmin ? h('span', { class: 'badge pro', text: 'admin' }) : null, c.emailVerified ? null : h('span', { class: 'badge pending', text: t('adm.email_unverified') }))),
        h('div', null, badge(c.plan), c.planExpiresAt ? h('div', { class: 'hint', text: dt(c.planExpiresAt) }) : null),
        badge(c.status),
        num(c.monthTotal) + ' / ' + num(c.monthValid),
        c.keys + ' / ' + c.apps,
        h('div', { class: 'row tight' },
          c.isAdmin ? null : h('button', { class: 'btn sm ' + (c.status === 'active' ? 'danger' : 'ghost'), type: 'button',
            onclick: () => api('POST', '/api/admin/clients/' + c.id + '/' + (c.status === 'active' ? 'suspend' : 'unsuspend')).then(() => { toast(t('saved')); load(); }, fail) }, t(c.status === 'active' ? 'adm.suspend' : 'adm.unsuspend')),
          h('button', { class: 'btn ghost sm', type: 'button', onclick: () => api('POST', '/api/admin/clients/' + c.id + '/plan', { plan: 'pro', days: Number(days.value) }).then(() => { toast(t('saved')); load(); }, fail) }, t('adm.set_pro')),
          h('button', { class: 'btn ghost sm', type: 'button', onclick: () => api('POST', '/api/admin/clients/' + c.id + '/plan', { plan: 'free' }).then(() => { toast(t('saved')); load(); }, fail) }, t('adm.set_free'))),
          c.isAdmin ? null : h('button', { class: 'btn ghost sm', type: 'button', onclick: () => {
            const pw = prompt(t('adm.reset_pw_q', c.email));
            if (pw === null) return;
            if (pw.length < 10) { toast(t('auth.pw_hint'), true); return; }
            api('POST', '/api/admin/clients/' + c.id + '/reset-password', { password: pw })
              .then(() => toast(t('adm.reset_pw_done', c.email)), fail);
          } }, t('adm.reset_pw')),
          c.isAdmin ? null : h('button', { class: 'btn danger sm', type: 'button', onclick: () => {
            const typed = prompt(t('adm.delete_q', c.email));
            if (typed === null) return;
            if (typed.trim().toLowerCase() !== c.email.toLowerCase()) { toast(t('adm.delete_mismatch'), true); return; }
            api('DELETE', '/api/admin/clients/' + c.id)
              .then(() => { toast(t('adm.delete_done', c.email)); load(); }, fail);
          } }, t('adm.delete_client')),
      ])));
    }
    let tmr = 0;
    q.addEventListener('input', () => { clearTimeout(tmr); tmr = setTimeout(() => load().catch(fail), 300); });
    box.append(U.card({ cls: 'flush-body' },
      h('div', { class: 'toolbar' }, h('div', { class: 'search grow' }, U.icon('search', 16), q), h('label', { class: 'inline-l' }, h('span', { text: t('adm.pro_days') }), days)),
      holder));
    await load();
  }

  async function payments(box) {
    box.append(head('payments', t('adm.payments')));
    const filter = h('select', { 'aria-label': t('adm.payments') }, [['pending', t('adm.f_pending')], ['', t('adm.f_all')]].map((x) => h('option', { value: x[0], text: x[1] })));
    const holder = h('div');
    const heads = [t('adm.email'), t('bill.amount'), t('bill.network'), 'TxID', t('keys.status'), ''];
    async function load() {
      const d = await api('GET', '/api/admin/payments' + (filter.value ? '?status=' + filter.value : ''));
      mount(holder, d.payments.length === 0 ? U.empty('receipt', t('pur.none')) : U.table(heads, d.payments.map((p) => [
        h('div', null, h('div', { class: 'strong', text: p.email }), h('div', { class: 'hint', text: dt(p.createdAt) })),
        h('div', null, h('div', { text: '$' + p.amount + ' (' + p.months + 'm)' }),
          p.promoCode ? h('div', { class: 'small' }, h('span', { class: 'badge pro', text: p.promoCode }), ' ', h('span', { class: 'ok-t', text: '-$' + (p.discount || '0') }), p.originalAmount ? h('span', { class: 'mute strike', text: ' $' + p.originalAmount }) : null) : null),
        h('div', null, h('div', { text: p.network }), p.networkConfirmed ? h('div', { class: 'ok-t small', text: t('adm.net_ok') }) : h('div', { class: 'bad-t small', text: t('adm.net_no') })),
        h('div', null, p.txid ? h('div', { class: 'mono wrap-any', text: p.txid }) : h('div', { class: 'mute', text: '-' }), p.txid ? h('button', { class: 'btn ghost sm', type: 'button', onclick: () => copy(p.txid) }, U.icon('copy', 14), t('copy')) : null),
        h('div', null, badge(p.status), p.note ? h('div', { class: 'hint', text: p.note }) : null),
        p.status === 'pending' ? h('div', { class: 'row tight' },
          h('button', { class: 'btn sm', type: 'button', onclick: () => { if (confirm(t('adm.approve_q', p.email, p.amount, p.network))) api('POST', '/api/admin/payments/' + p.id + '/approve').then(() => { toast(t('saved')); load(); }, fail); } }, U.icon('check', 14), t('adm.approve')),
          h('button', { class: 'btn danger sm', type: 'button', onclick: () => { const note = prompt(t('adm.reject_note')); if (note !== null) api('POST', '/api/admin/payments/' + p.id + '/reject', { note }).then(() => { toast(t('saved')); load(); }, fail); } }, t('adm.reject'))) : null,
      ])));
    }
    filter.addEventListener('change', () => load().catch(fail));
    box.append(U.card({ cls: 'flush-body' }, h('div', { class: 'toolbar' }, alertBox('info', t('adm.pay_hint'), 'small grow'), filter), holder));
    await load();
  }

  async function plans(box) {
    box.append(head('plans', t('adm.plans')));
    const d = await api('GET', '/api/admin/plans');
    box.append(alertBox('warn', t('adm.plans_hint')));
    d.plans.forEach((p) => {
      const F = [['rpm', 'adm.f_rpm', 1, 1], ['monthly', 'adm.f_monthly', 0, 1], ['maxKeys', 'adm.f_keys', 0, 1], ['maxServiceAccounts', 'adm.f_sas', 0, 1], ['maxApps', 'adm.f_apps', 0, 1], ['priceUsdt', 'adm.f_price', 0, 0.01]];
      const inputs = {};
      const msg = h('div', { class: 'form-msg' });
      const btn = h('button', { class: 'btn', type: 'submit' }, t('hooks.save'));
      const grid = h('div', { class: 'grid c3' }, F.map((f) => {
        inputs[f[0]] = h('input', { type: 'number', min: f[2], step: f[3], value: p[f[0]], required: true });
        return field(t(f[1]), inputs[f[0]]);
      }));
      box.append(U.card({ title: p.name.toUpperCase(), icon: 'sliders', actions: badge(p.name) },
        h('form', { onsubmit: (ev) => {
          ev.preventDefault(); clear(msg);
          const body = {}; F.forEach((f) => { body[f[0]] = Number(inputs[f[0]].value); });
          busy(btn, () => api('PUT', '/api/admin/plans/' + p.name, body)).then((r) => { toast(t('saved')); mount(msg, alertBox('ok', r.note)); }, (e) => mount(msg, alertBox('err', errText(e))));
        } }, grid, msg, h('div', { class: 'row' }, btn))));
    });
  }

  async function binance(box) {
    box.append(head('binance', t('adm.binance')));
    const d = await api('GET', '/api/admin/payment-settings');
    const rows = PB.safeAppend(h('div', { class: 'wallet-rows' }));
    const entries = [];
    const msg = h('div', { class: 'form-msg' });
    const payId = h('input', { type: 'text', inputmode: 'numeric', maxlength: 20, value: d.payId || '', placeholder: '123456789' });
    const btn = h('button', { class: 'btn', type: 'submit' }, t('hooks.save'));
    function addRow(w) {
      const net = h('input', { type: 'text', maxlength: 12, value: w ? w.network : '', placeholder: 'TRC20', 'aria-label': t('bill.network') });
      const addr = h('input', { type: 'text', maxlength: 120, value: w ? w.address : '', placeholder: t('adm.wallet_addr'), 'aria-label': t('adm.wallet_addr') });
      const entry = { net, addr, alive: true };
      const del = h('button', { class: 'btn danger sm', type: 'button', 'aria-label': t('delete'), onclick: () => { entry.alive = false; row.remove(); } }, U.icon('trash', 14), t('delete'));
      const row = h('div', { class: 'wallet-row' }, h('div', { class: 'w-net' }, h('label', { text: t('bill.network') }), net), h('div', { class: 'w-addr' }, h('label', { text: t('adm.wallet_addr') }), addr), del);
      entries.push(entry);
      rows.append(row);
    }
    (d.wallets.length ? d.wallets : [null]).forEach(addRow);
    const add = h('button', { class: 'btn ghost sm', type: 'button', onclick: () => addRow(null) }, U.icon('plus', 14), t('adm.wallet_add'));
    box.append(U.card({ title: t('adm.binance'), sub: t('adm.binance_hint'), icon: 'wallet' },
      d.walletsSource === 'env' ? alertBox('warn', t('adm.binance_env')) : null,
      h('form', { onsubmit: (ev) => {
        ev.preventDefault(); clear(msg);
        const wallets = entries.filter((e) => e.alive)
          .map((e) => ({ network: e.net.value.trim(), address: e.addr.value.trim() }))
          .filter((w) => w.network || w.address);
        busy(btn, () => api('PUT', '/api/admin/payment-settings', { wallets, payId: payId.value.trim() || null }))
          .then((r) => { toast(t('saved')); mount(msg, alertBox('ok', r.note)); }, (e) => mount(msg, alertBox('err', errText(e))));
      } }, rows, h('div', { class: 'row' }, add),
      field(t('adm.pay_id'), payId, t('adm.pay_id_hint'), 'narrow'),
      msg, h('div', { class: 'row' }, btn))));
  }

  async function promos(box) {
    box.append(head('promos', t('adm.promos')));
    const list = h('div');
    const msg = h('div', { class: 'form-msg' });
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
    const reset = () => {
      editing = null; code.value = ''; type.value = 'percent'; value.value = ''; plan.value = '';
      maxUses.value = ''; maxPer.value = ''; expires.value = ''; active.checked = true;
      submit.textContent = t('adm.promo_create');
    };
    const form = h('form', {
      onsubmit: (ev) => {
        ev.preventDefault(); clear(msg);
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
    h('div', { class: 'grid c3' }, field(t('adm.promo_code'), code), field(t('adm.promo_type'), type), field(t('adm.promo_value'), value)),
    h('div', { class: 'grid c3' }, field(t('adm.promo_plan'), plan), field(t('adm.promo_max_uses'), maxUses), field(t('adm.promo_max_per_client'), maxPer)),
    h('div', { class: 'grid c3' }, field(t('adm.promo_expires'), expires), h('div', { class: 'field' }, h('label', { text: t('keys.status') }), U.check(active, t('adm.promo_active')))),
    msg, h('div', { class: 'row' }, submit, h('button', { class: 'btn ghost', type: 'button', onclick: reset }, t('promo.remove'))));
    const formCard = U.card({ cls: 'accent-card', title: t('adm.promo_new'), sub: t('adm.promo_hint'), icon: 'tag' }, form);
    const disc = (p) => p.type === 'percent' ? p.value + '%' : '$' + Number(p.value).toFixed(2);
    const heads = [t('adm.promo_code'), t('adm.promo_discount'), t('adm.plan'), t('adm.promo_used'), t('adm.promo_limits'), t('adm.promo_exp'), t('keys.status'), ''];
    async function load() {
      const d = await api('GET', '/api/admin/promos');
      mount(list, d.promos.length === 0 ? U.empty('tag', t('adm.promo_none')) : U.table(heads, d.promos.map((p) => [
        h('span', { class: 'badge pro mono', text: p.code }),
        U.td('-' + disc(p), 'ok-t strong'),
        p.plan || t('adm.promo_any_plan'),
        num(p.usedCount) + (p.maxUses ? ' / ' + num(p.maxUses) : ''),
        U.td((p.maxUses ? num(p.maxUses) : t('adm.promo_unlimited')) + ' · ' + (p.maxUsesPerClient ? num(p.maxUsesPerClient) + '/client' : t('adm.promo_unlimited')), 'small mute'),
        p.expiresAt ? dt(p.expiresAt) : t('adm.promo_never'),
        badge(p.active ? 'active' : 'revoked'),
        h('div', { class: 'row tight' },
          h('button', { class: 'btn ghost sm', type: 'button', onclick: () => {
            editing = p.id; code.value = p.code; type.value = p.type; value.value = p.value; plan.value = p.plan || '';
            maxUses.value = p.maxUses ?? ''; maxPer.value = p.maxUsesPerClient ?? '';
            expires.value = p.expiresAt ? String(p.expiresAt).slice(0, 10) : ''; active.checked = !!p.active;
            submit.textContent = t('adm.promo_edit');
            U.scrollToEl(formCard);
          } }, U.icon('edit', 14), t('adm.promo_edit')),
          h('button', { class: 'btn sm ' + (p.active ? 'danger' : 'ghost'), type: 'button', onclick: () => api('PUT', '/api/admin/promos/' + p.id, { code: p.code, type: p.type, value: p.value, plan: p.plan, maxUses: p.maxUses, maxUsesPerClient: p.maxUsesPerClient, expiresAt: p.expiresAt, active: !p.active }).then(() => { toast(t('saved')); load(); }, fail) }, t(p.active ? 'adm.promo_disable' : 'adm.promo_enable'))),
      ])));
    }
    box.append(formCard, U.card({ title: t('adm.promos'), cls: 'flush-body' }, list));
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
    U.setCls(box, 'loading', false);
  }
  window.addEventListener('hashchange', route);
  PB.onLang = () => (me ? route() : boot());

  async function boot() {
    try {
      const d = await api('GET', '/api/me');
      PB.setCsrf(d.csrfToken);
      if (!d.client.isAdmin) { mount(root, h('div', { class: 'center-page' }, h('p', { class: 'center mute boot', text: '404 Not found' }))); return; }
      me = d;
      route();
    } catch (e) {
      mount(root, h('div', { class: 'center-page' }, h('div', { class: 'auth-card solo' }, h('span', { class: 'big-ic' }, U.icon('lock', 26)), h('h2', { class: 'auth-t', text: t('adm.signin') }), h('a', { class: 'btn lg block', href: 'index.html' }, t('auth.login')), e.status === 401 ? null : alertBox('err', errText(e)))));
    }
  }
  boot();
})();
