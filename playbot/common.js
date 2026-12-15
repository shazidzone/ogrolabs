/* PlayBot dashboard - shared helpers. No framework, no innerHTML: every string goes through textContent. */
(function () {
  'use strict';
  var CFG = window.PLAYBOT_CONFIG || {};
  var API = String(CFG.API_BASE || '').replace(/\/+$/, '');
  var csrf = '';
  var T = {};
  var lang = 'en';
  try {
    var saved = localStorage.getItem('pb_lang');
    lang = saved === 'bn' || saved === 'en' ? saved : (navigator.language || '').toLowerCase().indexOf('bn') === 0 ? 'bn' : 'en';
  } catch (e) { /* storage blocked */ }

  function t(key) {
    var e = T[key];
    var s = e ? e[lang === 'bn' ? 1 : 0] : key;
    for (var i = 1; i < arguments.length; i++) s = s.split('{' + (i - 1) + '}').join(String(arguments[i]));
    return s;
  }
  function setLang(l) {
    lang = l === 'bn' ? 'bn' : 'en';
    try { localStorage.setItem('pb_lang', lang); } catch (e) { /* ignore */ }
    document.documentElement.lang = lang;
    if (PB.onLang) PB.onLang();
  }

  function h(tag, props) {
    var el = document.createElement(tag);
    var p = props || {};
    Object.keys(p).forEach(function (k) {
      var v = p[k];
      if (v === null || v === undefined || v === false) return;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k.slice(0, 2) === 'on' && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else if (k === 'value') el.value = v;
      else if (k === 'checked') el.checked = true;
      else if (k === 'disabled') el.disabled = true;
      else el.setAttribute(k, v === true ? '' : String(v));
    });
    var kids = Array.prototype.slice.call(arguments, 2);
    (function add(list) {
      list.forEach(function (c) {
        if (c === null || c === undefined || c === false) return;
        if (Array.isArray(c)) return add(c);
        el.appendChild(c && c.nodeType ? c : document.createTextNode(String(c)));
      });
    })(kids);
    return el;
  }
  function mount(root, node) { root.textContent = ''; root.appendChild(node); }
  /** Real DOM append(null) inserts the text "null"; this version skips null/false. */
  function safeAppend(el) {
    el.append = function () {
      Array.prototype.forEach.call(arguments, function (n) {
        if (n === null || n === undefined || n === false) return;
        el.appendChild(n && n.nodeType ? n : document.createTextNode(String(n)));
      });
    };
    return el;
  }

  function toast(msg, isErr) {
    var box = document.getElementById('toast');
    var d = h('div', { class: isErr ? 'err' : '', text: msg });
    box.appendChild(d);
    setTimeout(function () { d.remove(); }, isErr ? 7000 : 3500);
  }

  function ApiError(status, code, message, retryAfter) {
    this.status = status; this.code = code; this.message = message; this.retryAfter = retryAfter;
  }
  /** All dashboard calls: cross-origin, cookie (HttpOnly) + CSRF header. */
  function api(method, path, body) {
    var opts = { method: method, credentials: 'include', headers: { 'Accept': 'application/json' } };
    if (body !== undefined) { opts.headers['Content-Type'] = 'application/json'; opts.body = JSON.stringify(body); }
    if (method !== 'GET' && csrf) opts.headers['X-CSRF-Token'] = csrf;
    return fetch(API + path, opts).then(function (res) {
      return res.text().then(function (txt) {
        var data = null;
        try { data = JSON.parse(txt); } catch (e) { /* non-JSON */ }
        if (res.ok && data) { if (data.csrfToken) csrf = data.csrfToken; return data; }
        var err = data && data.error ? data.error : {};
        throw new ApiError(res.status, err.code || 'network', err.message || 'Request failed', res.headers.get('Retry-After'));
      });
    }, function () { throw new ApiError(0, 'network', 'Cannot reach the API'); });
  }
  function errText(e) {
    if (!e) return '';
    var k = 'err.' + e.code;
    return T[k] ? t(k) : (e.message || t('err.network'));
  }
  function setCsrf(v) { csrf = v || ''; }

  var nf = function () { return new Intl.NumberFormat(lang === 'bn' ? 'bn-BD' : 'en-US'); };
  function num(n) { return nf().format(Number(n) || 0); }
  function dt(iso) {
    if (!iso) return '-';
    var d = new Date(iso);
    return isNaN(d) ? '-' : d.toLocaleString(lang === 'bn' ? 'bn-BD' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' });
  }
  function copy(text) {
    var done = function () { toast(t('copied')); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, function () { toast(t('copy_failed'), true); });
    else toast(t('copy_failed'), true);
  }
  function langButton() {
    return h('button', { class: 'lang', type: 'button', 'aria-label': 'Language', onclick: function () { setLang(lang === 'bn' ? 'en' : 'bn'); } }, lang === 'bn' ? 'English' : 'বাংলা');
  }
  function badge(status) { return h('span', { class: 'badge ' + String(status).replace(/[^a-z_]/g, '') }, T['st.' + status] ? t('st.' + status) : status); }
  function busy(btn, fn) {
    btn.disabled = true;
    return Promise.resolve().then(fn).then(function (r) { btn.disabled = false; return r; }, function (e) { btn.disabled = false; throw e; });
  }
  function secretBox(value, label) {
    return h('div', null, h('div', { class: 'alert warn small', text: label }), h('div', { class: 'secret', text: value }),
      h('div', { class: 'row', 'data-x': '1' }, h('button', { class: 'btn ghost sm', type: 'button', onclick: function () { copy(value); } }, t('copy'))));
  }

  // Cloudflare Turnstile widget (login/signup/forgot). No site key in config.js
  // = no widget and token() is '' (Worker skips verification without its secret).
  var tsScriptLoading = false;
  function turnstile(box) {
    var siteKey = String(CFG.TURNSTILE_SITE_KEY || '');
    var widgetId = null;
    if (!siteKey) return { token: function () { return ''; }, reset: function () {} };
    function render() {
      if (widgetId !== null || !window.turnstile) return;
      try { widgetId = window.turnstile.render(box, { sitekey: siteKey, theme: 'light', language: lang === 'bn' ? 'bn' : 'en' }); } catch (e) { /* widget failed; server will reject with captcha_failed */ }
    }
    if (window.turnstile) render();
    else if (!tsScriptLoading) {
      tsScriptLoading = true;
      window.__pbTurnstileReady = function () { document.querySelectorAll('.cf-turnstile-box').forEach(function (el) { if (el.__pbRender) el.__pbRender(); }); };
      var sc = document.createElement('script');
      sc.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=__pbTurnstileReady';
      sc.async = true; sc.defer = true;
      if (document.head) document.head.appendChild(sc);
    }
    box.className = (box.className ? box.className + ' ' : '') + 'cf-turnstile-box';
    box.__pbRender = render;
    return {
      token: function () { try { return widgetId !== null && window.turnstile ? window.turnstile.getResponse(widgetId) || '' : ''; } catch (e) { return ''; } },
      reset: function () { try { if (widgetId !== null && window.turnstile) window.turnstile.reset(widgetId); } catch (e) { /* ignore */ } },
    };
  }

  var PB = { safeAppend: safeAppend, API: API, t: t, T: T, h: h, mount: mount, toast: toast, api: api, errText: errText, setCsrf: setCsrf, num: num, dt: dt, copy: copy, langButton: langButton, badge: badge, busy: busy, secretBox: secretBox, turnstile: turnstile, setLang: setLang, getLang: function () { return lang; }, onLang: null };
  window.PB = PB;
  document.documentElement.lang = lang;
})();
