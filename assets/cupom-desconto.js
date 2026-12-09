/* Cupom da escola no carrinho: bloco fixo (sem campo e sem botões).
   O código da escola usado para entrar na loja é o mesmo cupom do desconto: este script o mostra
   no bloco e o registra sozinho na sessão da loja (/discount/CODE). A validade e o valor do
   desconto são confirmados pelo checkout. */
(function () {
  'use strict';

  var storageKey = 'dogo-discount-coupon';
  var root = window.Shopify && window.Shopify.routes ? window.Shopify.routes.root : '/';
  var schoolCode = '';
  var registering = '';
  var failed = false;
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

  // Mostra (ou esconde) o bloco conforme o código da escola e o resultado do registro.
  function render() {
    document.querySelectorAll('[data-discount-coupon]').forEach(function (box) {
      if (!schoolCode && box.dataset.schoolCode) schoolCode = box.dataset.schoolCode;
      var codeNode = box.querySelector('[data-discount-coupon-code]');
      if (codeNode) codeNode.textContent = schoolCode;
      box.hidden = !schoolCode;
      box.dataset.state = failed ? 'error' : '';
      var status = box.querySelector('[data-discount-coupon-status]');
      if (status) status.textContent = failed ? box.dataset.errorLabel || '' : '';
    });
  }

  function register(code) {
    return fetch(root + 'discount/' + encodeURIComponent(code), { credentials: 'same-origin', redirect: 'follow', cache: 'no-store' })
      .then(function (response) { return response.ok; })
      .catch(function () { return false; });
  }

  // Registra o cupom da escola uma vez por sessão (e de novo se a escola mudar ou se falhar).
  function onCart(cart) {
    var code = String((cart.attributes || {}).dogo_school_code || '').trim();
    if (code) schoolCode = code;
    render();
    if (!schoolCode || !cart.item_count || registering === schoolCode) return;
    if (read(storageKey) === schoolCode && !failed) return;
    var target = schoolCode;
    registering = target;
    pending = register(target).then(function (ok) {
      registering = '';
      failed = !ok;
      write(storageKey, ok ? target : '');
      render();
    });
  }

  window.addEventListener('dogo:cart', function (event) { onCart(event.detail || {}); });
  // O checkout espera o registro do cupom (por no máximo alguns segundos) antes de abrir.
  window.dogoDiscountReady = function () { return pending; };

  // O drawer recria o HTML do carrinho a cada atualização: reaplica o estado do bloco.
  var drawerContent = document.querySelector('[data-cart-drawer-content]');
  if (drawerContent && window.MutationObserver) {
    new MutationObserver(render).observe(drawerContent, { childList: true });
  }
  document.addEventListener('DOMContentLoaded', render);
})();
