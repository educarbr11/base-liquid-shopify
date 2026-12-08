/* Cupom de desconto no carrinho: registra o código na sessão da loja (/discount/CODE).
   O código da escola usado para entrar na loja é o mesmo cupom do desconto: é preenchido e
   registrado automaticamente. A validade e o valor do desconto são confirmados pelo checkout. */
(function () {
  'use strict';

  var storageKey = 'dogo-discount-coupon';
  var optOutKey = 'dogo-discount-optout';
  var root = window.Shopify && window.Shopify.routes ? window.Shopify.routes.root : '/';
  var schoolCode = '';
  var pending = Promise.resolve();

  function read(key) {
    try { return window.sessionStorage.getItem(key) || ''; } catch (e) { return ''; }
  }

  function write(key, value) {
    try {
      if (value) window.sessionStorage.setItem(key, value);
      else window.sessionStorage.removeItem(key);
    } catch (e) {}
  }

  function stored() { return read(storageKey); }
  function store(code) { write(storageKey, code); }

  function appliedLabel(box, code) {
    return code && code === schoolCode && box.dataset.schoolLabel ? box.dataset.schoolLabel : box.dataset.appliedLabel;
  }

  function setStatus(box, state, message) {
    box.dataset.state = state;
    var node = box.querySelector('[data-discount-coupon-status]');
    if (node) node.textContent = message || '';
  }

  function hydrate() {
    var code = stored();
    document.querySelectorAll('[data-discount-coupon]').forEach(function (box) {
      if (!schoolCode && box.dataset.schoolCode) schoolCode = box.dataset.schoolCode;
      var input = box.querySelector('[data-discount-coupon-input]');
      var clear = box.querySelector('[data-discount-coupon-clear]');
      if (input && code && !input.value) input.value = code;
      if (clear) clear.hidden = !code;
      if (code && !box.dataset.state) setStatus(box, 'applied', appliedLabel(box, code));
      var details = box.closest('details');
      if (details && code) details.open = true;
    });
  }

  function register(code) {
    return fetch(root + 'discount/' + encodeURIComponent(code), { credentials: 'same-origin', redirect: 'follow', cache: 'no-store' })
      .then(function (response) { return response.ok; })
      .catch(function () { return false; });
  }

  function markApplied(code) {
    document.querySelectorAll('[data-discount-coupon]').forEach(function (other) {
      setStatus(other, 'applied', appliedLabel(other, code));
    });
  }

  function apply(box) {
    var input = box.querySelector('[data-discount-coupon-input]');
    var code = input ? input.value.trim() : '';
    if (!code) { setStatus(box, 'error', box.dataset.emptyLabel); return; }
    box.setAttribute('aria-busy', 'true');
    pending = register(code);
    pending.then(function (ok) {
      box.removeAttribute('aria-busy');
      if (!ok) { setStatus(box, 'error', box.dataset.errorLabel); return; }
      store(code);
      write(optOutKey, '');
      markApplied(code);
      hydrate();
    });
  }

  function clear() {
    pending = register('REMOVER-CUPOM');
    pending.then(function () {
      store('');
      // Quem remove o cupom da escola não o vê voltar sozinho nesta sessão.
      write(optOutKey, '1');
      document.querySelectorAll('[data-discount-coupon]').forEach(function (other) {
        var input = other.querySelector('[data-discount-coupon-input]');
        if (input) input.value = '';
        setStatus(other, '', '');
      });
      hydrate();
    });
  }

  // Preenche e registra sozinho o cupom da escola (o mesmo código usado para entrar na loja).
  var autoApplying = false;
  function autoApply(cart) {
    var code = String((cart.attributes || {}).dogo_school_code || '').trim();
    schoolCode = code;
    if (!code || !cart.item_count || stored() || read(optOutKey) || autoApplying) { hydrate(); return; }
    autoApplying = true;
    store(code);
    hydrate();
    pending = register(code);
    pending.then(function (ok) {
      autoApplying = false;
      if (!ok) {
        store('');
        document.querySelectorAll('[data-discount-coupon]').forEach(function (box) { setStatus(box, 'error', box.dataset.errorLabel); });
        return;
      }
      markApplied(code);
      hydrate();
    });
  }

  window.addEventListener('dogo:cart', function (event) { autoApply(event.detail || {}); });
  // O checkout espera o registro do cupom (por no máximo alguns segundos) antes de abrir.
  window.dogoDiscountReady = function () { return pending; };

  document.addEventListener('click', function (event) {
    var applyButton = event.target.closest('[data-discount-coupon-apply]');
    if (applyButton) { event.preventDefault(); apply(applyButton.closest('[data-discount-coupon]')); return; }
    var clearButton = event.target.closest('[data-discount-coupon-clear]');
    if (clearButton) { event.preventDefault(); clear(); }
  });

  document.addEventListener('keydown', function (event) {
    if (event.key !== 'Enter' || !event.target.matches('[data-discount-coupon-input]')) return;
    event.preventDefault();
    apply(event.target.closest('[data-discount-coupon]'));
  });

  // O drawer recria o HTML do carrinho a cada atualização: reaplica o estado salvo.
  var drawerContent = document.querySelector('[data-cart-drawer-content]');
  if (drawerContent && window.MutationObserver) {
    new MutationObserver(hydrate).observe(drawerContent, { childList: true });
  }
  document.addEventListener('DOMContentLoaded', hydrate);
})();
