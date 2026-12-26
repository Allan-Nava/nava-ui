/*! nava-ui v0.11.1 | Apache-2.0 | https://github.com/Allan-Nava/nava-ui */
/*
 * nava-ui — optional behaviour. The CSS works without this file.
 *
 *   1. Theme toggle   any element with [data-nv-theme-toggle]
 *   2. Card spotlight any container with [data-nv-spotlight]
 *   3. Dismiss        a button with [data-nv-dismiss] inside an alert or a toast
 *   4. Toasts         navaUI.toast(message, { tone, title, timeout })
 *   5. Dialogs        a button with [data-nv-dialog="<id>"] opens that <dialog> as a
 *                     modal; closedby="any" where the browser does not know it
 *   6. Tabs           [role="tablist"] inside .nv-tabs: click, arrow keys, Home, End
 *   7. Menus          .nv-menu: arrow keys, Home, End; closes after a choice
 *   8. Copy code      a <pre data-nv-copy>, or every <pre> inside an element with
 *                     [data-nv-copy]: a button that copies the code
 *
 * Load it with `defer`. To avoid a flash of the wrong theme, also put the
 * three-line snippet from the README in <head>: it must run before first paint.
 */
(function () {
  'use strict';

  var root = document.documentElement;
  var KEY = 'nv-theme';

  function current() {
    var chosen = root.getAttribute('data-theme');
    if (chosen === 'light' || chosen === 'dark') return chosen;
    return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  }

  function label(button) {
    var next = current() === 'dark' ? 'light' : 'dark';
    button.setAttribute('aria-label', 'Switch to ' + next + ' theme');
  }

  function setTheme(theme) {
    root.setAttribute('data-theme', theme);
    try {
      localStorage.setItem(KEY, theme);
    } catch (e) {
      /* storage denied (private mode, blocked cookies): the choice lasts for this page */
    }
    document.dispatchEvent(new CustomEvent('nv:theme', { detail: { theme: theme } }));
  }

  var toggles = document.querySelectorAll('[data-nv-theme-toggle]');
  Array.prototype.forEach.call(toggles, function (button) {
    label(button);
    button.addEventListener('click', function () {
      setTheme(current() === 'dark' ? 'light' : 'dark');
      Array.prototype.forEach.call(toggles, label);
    });
  });

  var fine = window.matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)');
  var areas = document.querySelectorAll('[data-nv-spotlight]');
  Array.prototype.forEach.call(areas, function (area) {
    area.addEventListener('pointermove', function (event) {
      if (!fine.matches) return;
      var card = event.target.closest('.nv-card');
      if (!card) return;
      var box = card.getBoundingClientRect();
      card.style.setProperty('--nv-mx', event.clientX - box.left + 'px');
      card.style.setProperty('--nv-my', event.clientY - box.top + 'px');
    });
  });

  /* Dismiss: a button with [data-nv-dismiss] removes the alert or toast it is in. */
  function leave(el) {
    if (!el || el.classList.contains('is-leaving')) return;
    el.classList.add('is-leaving');
    var gone = function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    };
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) gone();
    else setTimeout(gone, 220);
  }

  document.addEventListener('click', function (event) {
    var button = event.target.closest && event.target.closest('[data-nv-dismiss]');
    if (button) leave(button.closest('.nv-toast, .nv-alert'));
  });

  /* Toasts. The region is the live region: a region added together with its
     first message is often not announced, so it is created when this script
     loads and kept, empty, until a toast needs it. Text goes in with
     textContent, never as HTML. */
  var MARKS = { info: 'i', success: '\u2713', warning: '!', danger: '\u00d7' };

  function region() {
    var el = document.querySelector('.nv-toasts');
    if (el) return el;
    el = document.createElement('div');
    el.className = 'nv-toasts';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    document.body.appendChild(el);
    return el;
  }

  region();

  function toast(message, options) {
    options = options || {};
    var tone = MARKS[options.tone] ? options.tone : 'info';
    var timeout = options.timeout === undefined ? 5000 : options.timeout;

    var el = document.createElement('div');
    el.className = 'nv-toast nv-toast--' + tone;
    /* An error interrupts; everything else waits its turn in the polite region. */
    if (tone === 'danger') el.setAttribute('role', 'alert');

    var icon = document.createElement('span');
    icon.className = 'nv-alert__icon';
    icon.setAttribute('aria-hidden', 'true');
    icon.textContent = MARKS[tone];

    var body = document.createElement('div');
    body.className = 'nv-alert__body';
    if (options.title) {
      var title = document.createElement('p');
      title.className = 'nv-alert__title';
      title.textContent = options.title;
      body.appendChild(title);
    }
    var text = document.createElement('p');
    text.className = 'nv-alert__text';
    text.textContent = message;
    body.appendChild(text);

    var close = document.createElement('button');
    close.type = 'button';
    close.className = 'nv-alert__close';
    close.setAttribute('data-nv-dismiss', '');
    close.setAttribute('aria-label', options.dismissLabel || 'Dismiss');
    close.textContent = '\u00d7';

    el.appendChild(icon);
    el.appendChild(body);
    el.appendChild(close);
    region().appendChild(el);

    /* The timer stops while the pointer or the focus is on the toast, so
       nobody loses a message they are reading. timeout 0 keeps it until dismissed. */
    var timer = null;
    function start() {
      if (timeout > 0) timer = setTimeout(function () { leave(el); }, timeout);
    }
    function stop() {
      clearTimeout(timer);
    }
    el.addEventListener('pointerenter', stop);
    el.addEventListener('pointerleave', start);
    el.addEventListener('focusin', stop);
    el.addEventListener('focusout', start);
    start();

    return el;
  }

  /* Dialogs. The browser does the rest: focus, Escape, inert page, focus back to
     the opener. closedby="any" (a click outside closes) is native in recent
     browsers; elsewhere a click on the dialog box itself, outside its content,
     is a click on the backdrop. */
  var nativeClosedBy = 'closedBy' in (window.HTMLDialogElement ? HTMLDialogElement.prototype : {});

  document.addEventListener('click', function (event) {
    var opener = event.target.closest && event.target.closest('[data-nv-dialog]');
    if (opener) {
      var dialog = document.getElementById(opener.getAttribute('data-nv-dialog'));
      if (dialog && typeof dialog.showModal === 'function' && !dialog.open) dialog.showModal();
      return;
    }
    var target = event.target;
    if (!nativeClosedBy && target.tagName === 'DIALOG' && target.open &&
        target.getAttribute('closedby') === 'any') {
      var box = target.getBoundingClientRect();
      var outside = event.clientX < box.left || event.clientX > box.right ||
        event.clientY < box.top || event.clientY > box.bottom;
      if (outside) target.close();
    }
  });

  /* Tabs: the ARIA tab pattern with automatic activation. One tab in the list
     is focusable (roving tabindex); the arrows move and select, wrapping at the
     ends; Home and End go to the first and the last. */
  function selectTab(tab, focus) {
    var list = tab.closest('[role="tablist"]');
    var tabs = list.querySelectorAll('[role="tab"]');
    Array.prototype.forEach.call(tabs, function (other) {
      var on = other === tab;
      other.setAttribute('aria-selected', on ? 'true' : 'false');
      other.setAttribute('tabindex', on ? '0' : '-1');
      var panel = document.getElementById(other.getAttribute('aria-controls'));
      if (panel) panel.hidden = !on;
    });
    if (focus) tab.focus();
  }

  document.addEventListener('click', function (event) {
    var tab = event.target.closest && event.target.closest('.nv-tabs [role="tab"]');
    if (tab) selectTab(tab, false);
  });

  document.addEventListener('keydown', function (event) {
    var tab = event.target.closest && event.target.closest('.nv-tabs [role="tab"]');
    if (!tab) return;
    var tabs = Array.prototype.slice.call(tab.closest('[role="tablist"]').querySelectorAll('[role="tab"]'));
    var i = tabs.indexOf(tab);
    var next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    selectTab(tabs[(next + tabs.length) % tabs.length], true);
  });

  /* Menus. The popover opens and closes by itself; the script adds the arrow
     keys, on top of Tab, and closes the list once something is chosen or the
     focus moves on. Closing gives the focus back to the button if it was in
     the list: the browser remembers where the focus was, and Safari does not
     focus a button on click, so it is focused here, before the list opens. */
  function menuOf(target) {
    var menu = target.closest && target.closest('.nv-menu');
    var list = menu && menu.querySelector('.nv-menu__list');
    if (!list || typeof list.showPopover !== 'function') return null;
    return { root: menu, button: menu.querySelector('.nv-menu__button'), list: list, open: list.matches(':popover-open') };
  }

  document.addEventListener('click', function (event) {
    var menu = menuOf(event.target);
    if (!menu) return;
    if (event.target.closest('.nv-menu__button')) menu.button.focus();
    else if (menu.open && event.target.closest('.nv-menu__item')) menu.list.hidePopover();
  });

  document.addEventListener('focusout', function (event) {
    var menu = menuOf(event.target);
    if (menu && menu.open && event.relatedTarget && !menu.root.contains(event.relatedTarget)) menu.list.hidePopover();
  });

  document.addEventListener('keydown', function (event) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    var menu = menuOf(event.target);
    if (!menu) return;
    var onButton = event.target === menu.button;
    if (onButton && event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    var items = Array.prototype.slice.call(menu.list.querySelectorAll('.nv-menu__item:not(:disabled)'));
    if (!items.length) return;
    var i = items.indexOf(event.target);
    var last = items.length - 1;
    var next = onButton
      ? (event.key === 'ArrowDown' ? 0 : last)
      : { ArrowDown: i === last ? 0 : i + 1, ArrowUp: i <= 0 ? last : i - 1, Home: 0, End: last }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    if (!menu.open) menu.list.showPopover();
    items[next].focus();
  });

  /* Copy code: each <pre> gets a wrapper (.nv-code) and a button after it, so
     the button stays put when the code scrolls sideways. Added here and not in
     the markup: without the Clipboard API (or without JS) there is no button
     that would copy nothing. The button's text says what happened; a hidden
     status next to it says it to screen readers. */
  var COPY = 'Copy';

  var canCopy = !!navigator.clipboard && window.isSecureContext !== false;

  function copyButton(pre) {
    if (!canCopy || !pre.parentNode || (pre.parentNode.classList && pre.parentNode.classList.contains('nv-code'))) return;
    var wrap = document.createElement('div');
    wrap.className = 'nv-code';
    pre.parentNode.insertBefore(wrap, pre);
    wrap.appendChild(pre);

    var button = document.createElement('button');
    button.type = 'button';
    button.className = 'nv-code__copy';
    button.textContent = COPY;

    var status = document.createElement('span');
    status.className = 'nv-sr-only';
    status.setAttribute('role', 'status');

    var timer = null;
    function show(text, done, said) {
      clearTimeout(timer);
      button.textContent = text;
      button.classList.toggle('is-done', done);
      status.textContent = said;
      timer = setTimeout(function () {
        button.textContent = COPY;
        button.classList.remove('is-done');
        status.textContent = '';
      }, 1600);
    }

    button.addEventListener('click', function () {
      navigator.clipboard.writeText(pre.textContent.replace(/\n$/, '')).then(function () {
        show('Copied', true, 'Copied to the clipboard');
      }, function () {
        /* Denied: select the code, so Ctrl+C (or Cmd+C) copies it. */
        var range = document.createRange();
        range.selectNodeContents(pre);
        var selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        show('Press Ctrl+C', false, 'Could not copy: the code is selected, press Ctrl+C');
      });
    });

    wrap.appendChild(button);
    wrap.appendChild(status);
  }

  Array.prototype.forEach.call(document.querySelectorAll('pre[data-nv-copy], [data-nv-copy] pre'), copyButton);

  window.navaUI = { setTheme: setTheme, theme: current, toast: toast, dismiss: leave, copyButton: copyButton };
})();
