/*
 * Rahiq Bio — TikTok Pixel
 * Pixel: RAHIQBIO PIXEL (D2397MRC77U1VILIC8L0)
 *
 * Mirrors the Meta events already on the site:
 *   PageView          -> ttq.page()
 *   ViewContent       -> openProduct()
 *   AddToCart         -> addToCart()
 *   InitiateCheckout  -> openCheckout()
 *   Purchase          -> CompletePayment (submitOrder / submitCartOrder)
 *   + Contact         -> any click on a WhatsApp (wa.me) link
 *
 * Load this file AFTER script.js and pixel-events.js, with `defer` like them
 * (a plain <script> would run before the deferred script.js and find nothing to wrap):
 *   <script defer src="tiktok-pixel.js"></script>
 */

/* ---------- 1. TikTok base code ---------- */
!function (w, d, t) {
  w.TiktokAnalyticsObject = t; var ttq = w[t] = w[t] || [];
  ttq.methods = ["page", "track", "identify", "instances", "debug", "on", "off", "once", "ready", "alias", "group", "enableCookie", "disableCookie", "holdConsent", "revokeConsent", "grantConsent"];
  ttq.setAndDefer = function (t, e) { t[e] = function () { t.push([e].concat(Array.prototype.slice.call(arguments, 0))) } };
  for (var i = 0; i < ttq.methods.length; i++) ttq.setAndDefer(ttq, ttq.methods[i]);
  ttq.instance = function (t) { for (var e = ttq._i[t] || [], n = 0; n < ttq.methods.length; n++) ttq.setAndDefer(e, ttq.methods[n]); return e };
  ttq.load = function (e, n) {
    var r = "https://analytics.tiktok.com/i18n/pixel/events.js", o = n && n.partner;
    ttq._i = ttq._i || {}, ttq._i[e] = [], ttq._i[e]._u = r, ttq._t = ttq._t || {}, ttq._t[e] = +new Date, ttq._o = ttq._o || {}, ttq._o[e] = n || {};
    n = document.createElement("script"); n.type = "text/javascript"; n.async = !0; n.src = r + "?sdkid=" + e + "&lib=" + t;
    e = document.getElementsByTagName("script")[0]; e.parentNode.insertBefore(n, e);
  };
  ttq.load('D2397MRC77U1VILIC8L0');
  ttq.page();
}(window, document, 'ttq');

/* ---------- 2. Events ---------- */
(function () {
  var CURRENCY = 'MAD';

  function safe(fn) { try { fn(); } catch (e) { /* never break the site */ } }

  function getCart() {
    try { return (typeof cart !== 'undefined' && Array.isArray(cart)) ? cart : []; } catch (e) { return []; }
  }
  function getProducts() {
    try { return (typeof products !== 'undefined') ? products : {}; } catch (e) { return {}; }
  }

  function productPrice(productId) {
    try {
      if (typeof getCurrentPrice === 'function') {
        var cp = Number(getCurrentPrice(productId));
        if (cp > 0) return cp;
      }
    } catch (e) {}
    var p = getProducts()[productId] || {};
    if (Number(p.price) > 0) return Number(p.price);
    if (Array.isArray(p.sizes) && p.sizes.length) {
      var prices = p.sizes.map(function (s) { return Number(s.price); }).filter(function (n) { return n > 0; });
      if (prices.length) return Math.min.apply(null, prices);
    }
    return 0;
  }

  function productName(productId) {
    var p = getProducts()[productId] || {};
    return p.nameFr || p.nameAr || String(productId);
  }

  function cartContents() {
    return getCart().map(function (item) {
      return {
        content_id: String(item.id),
        content_type: 'product',
        content_name: productName(item.id),
        quantity: Number(item.qty) || 1,
        price: Number(item.price) || productPrice(item.id)
      };
    });
  }

  function cartTotal() {
    return cartContents().reduce(function (sum, c) { return sum + c.price * c.quantity; }, 0);
  }

  // Moroccan phone -> E.164 (+212...), then SHA-256 for advanced matching
  function normalizePhone(raw) {
    var d = String(raw || '').replace(/[^\d+]/g, '');
    if (d.indexOf('+') === 0) return d;
    if (d.indexOf('00') === 0) return '+' + d.slice(2);
    if (d.indexOf('212') === 0) return '+' + d;
    if (d.indexOf('0') === 0) return '+212' + d.slice(1);
    return d ? '+212' + d : '';
  }
  function sha256(str) {
    if (!str || !window.crypto || !crypto.subtle) return Promise.resolve('');
    return crypto.subtle.digest('SHA-256', new TextEncoder().encode(str)).then(function (buf) {
      return Array.prototype.map.call(new Uint8Array(buf), function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
    }).catch(function () { return ''; });
  }
  function identifyFromForm(form) {
    var el = form && form.querySelector('[name="phone"]');
    var phone = normalizePhone(el && el.value);
    if (!phone) return;
    sha256(phone).then(function (h) { if (h) ttq.identify({ phone_number: h }); });
  }

  function formFilled(form) {
    if (!form) return false;
    var req = ['name', 'phone', 'address'];
    for (var i = 0; i < req.length; i++) {
      var el = form.querySelector('[name="' + req[i] + '"]');
      if (el && !String(el.value || '').trim()) return false;
    }
    return true;
  }

  function wrap(fnName, before) {
    var orig = window[fnName];
    if (typeof orig !== 'function') return;
    window[fnName] = function () {
      var args = arguments;
      safe(function () { before.apply(null, args); });
      return orig.apply(this, args);
    };
  }

  // ViewContent
  wrap('openProduct', function (productId) {
    ttq.track('ViewContent', {
      contents: [{ content_id: String(productId), content_type: 'product', content_name: productName(productId) }],
      value: productPrice(productId),
      currency: CURRENCY
    });
  });

  // AddToCart (store card: price of the size selected on the card)
  wrap('addToCart', function (productId) {
    var card = document.querySelector('[data-product="' + productId + '"]');
    var v = card && card.querySelector('.variant-btn.active');
    if (v && v.dataset.soldout === 'true') return;
    var price = (v && Number(v.dataset.price)) || productPrice(productId);
    ttq.track('AddToCart', {
      contents: [{ content_id: String(productId), content_type: 'product', content_name: productName(productId), quantity: 1, price: price }],
      value: price,
      currency: CURRENCY
    });
  });

  // InitiateCheckout
  wrap('openCheckout', function () {
    ttq.track('InitiateCheckout', {
      contents: cartContents(),
      value: cartTotal(),
      currency: CURRENCY
    });
  });

  // Purchase — single product order form
  wrap('submitOrder', function (e, productId) {
    var form = e && e.target;
    if (!formFilled(form)) return;
    var qtyEl = document.getElementById('qty_' + productId);
    var qty = parseInt(qtyEl && qtyEl.value, 10) || 1;
    var price = productPrice(productId);
    identifyFromForm(form);
    ttq.track('CompletePayment', {
      contents: [{ content_id: String(productId), content_type: 'product', content_name: productName(productId), quantity: qty, price: price }],
      value: price * qty,
      currency: CURRENCY
    });
  });

  // Purchase — cart order form
  wrap('submitCartOrder', function (e) {
    var form = e && e.target;
    if (!formFilled(form)) return;
    identifyFromForm(form);
    ttq.track('CompletePayment', {
      contents: cartContents(),
      value: cartTotal(),
      currency: CURRENCY
    });
  });

  // Contact — any click on a WhatsApp link
  document.addEventListener('click', function (ev) {
    safe(function () {
      var a = ev.target && ev.target.closest && ev.target.closest('a[href*="wa.me"], a[href*="whatsapp"]');
      if (a) ttq.track('Contact');
    });
  }, true);
})();
