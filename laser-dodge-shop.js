/* ============================================================================
 *  LASER DODGE & DASH — NEON SHIPYARD (TACTICAL ORANGE)
 *  The one vehicle shop: a DOM overlay with three tabs.
 *    MY FLEET  — one big ship on a holo stage, swipe to change, snap to the
 *                nearest ship, tier frame, SPEED/FIREPOWER/SHIELD bars,
 *                comparison with the equipped ship, EQUIP / BUY / ADD SUPPORT.
 *                Above it: the DAILY DEAL card (piece 37) — one dock ship on
 *                sale for the local day with a DEAL tag, the struck old price,
 *                the new price and a countdown to the next deal.
 *    UPGRADES  — SPEED / FIREPOWER / SHIELD cards, ten cells each, long press
 *                on the upgrade button buys again and again, UPGRADE ALL -20%.
 *    SHOWROOM  — the six special ships with their unlock stage and ad button.
 *  It uses the existing save keys and API from laser-dodge-save.js, so coins,
 *  ships and upgrades carry over with no migration. The old canvas dock and
 *  showroom layers stay hidden.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var GameScene = LDD.GameScene;
  if (!GameScene) return;

  var TIER_COL = {
    1: '#9fb4c7', 2: '#7dd3fc', 3: '#4ade80', 4: '#a78bfa',
    5: '#ffb700', 6: '#ff7b00', 7: '#ffd257'
  };
  var UP_IDS = ['speed', 'fire', 'shield'];
  var TABS = ['fleet', 'upgrades', 'showroom'];

  var root = null;
  var E = {};
  var state = { open: false, tab: 'fleet', idx: 0, ships: [], built: false };
  var drag = null;
  var hold = null;
  var toastTimer = 0;
  var dealTimer = 0;

  var SVG_BACK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>';
  var SVG_SOUND_ON = '<svg class="on" viewBox="0 0 24 24" fill="currentColor"><path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16 8.5a5 5 0 010 7M18.5 6a8.5 8.5 0 010 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>' +
    '<svg class="off" viewBox="0 0 24 24" fill="currentColor"><path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16 9l5 6M21 9l-5 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>';

  function t(s) { return LDD.t ? LDD.t(s) : s; }
  function fmt(n) { return LDD.fmt ? LDD.fmt(Math.round(n)) : String(Math.round(n)); }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  function scene() {
    var g = window.__lddGame;
    return g && g.scene && g.scene.scenes && g.scene.scenes[0];
  }

  /* ------------------------------------------------------------ ship data --- */

  function ships() {
    if (!state.ships.length) {
      var list = [];
      var i, sk;
      for (i = 0; i < LDD.SKINS.length; i++) {
        sk = LDD.SKINS[i];
        if (/^v[1-6][abc]$/.test(sk.id)) list.push(sk);
      }
      for (i = 0; i < LDD.SKINS.length; i++) {
        sk = LDD.SKINS[i];
        if (sk.showroom) list.push(sk);
      }
      state.ships = list;
    }
    return state.ships;
  }

  function tierOf(sk) { return sk.showroom ? 7 : (sk.tier || 1); }
  function tierCol(sk) { return TIER_COL[tierOf(sk)] || '#ff7b00'; }
  function stageOf(sk) {
    if (sk.showroom) return sk.unlockLevel || 1;
    var g = sk.galaxy || 1;
    return g <= 1 ? 1 : 21 + (g - 2) * 10;
  }
  function unlocked(sk) { return LDD.skinUnlocked ? LDD.skinUnlocked(sk) : true; }
  function owned(sk) { return LDD.skinOwned ? LDD.skinOwned(sk.id) : false; }
  function equippedId() { return LDD.profile ? LDD.profile.equipped : ''; }
  function priceOf(sk) { return Math.max(0, Math.round(sk.price || 0)); }

  function shipFile(sk) {
    var tables = LDD.SPRITE_FILES || {};
    var f = '';
    if (sk.showroom) f = tables.showroom && tables.showroom[sk.id];
    else f = tables.ship && tables.ship[sk.id];
    if (!f) return '';
    var path = 'assets/sprite/' + (sk.showroom ? 'showroom' : 'ships') + '/' + f + '.webp';
    return LDD.asset ? LDD.asset(path) : path;
  }

  function droneFile(lvl) {
    var n = Math.max(1, Math.min(3, lvl || 1));
    var path = 'assets/sprite/drone/drone_' + n + '.webp';
    return LDD.asset ? LDD.asset(path) : path;
  }

  function barsOf(sk) {
    var fire = clamp((sk.fire || 0) / 0.2, 0, 1) * 0.55 + clamp(((sk.shots || 1) - 1) / 2, 0, 1) * 0.45;
    var shield = clamp((sk.hull || 0) / 45, 0, 1);
    var speed = clamp(0.25 + (tierOf(sk) / 7) * 0.45 + (sk.fire || 0) * 0.8, 0, 1);
    return {
      speed: Math.round(speed * 100),
      fire: Math.round(Math.max(0.08, fire) * 100),
      shield: Math.round(shield * 100)
    };
  }

  function powerOf(sk) {
    return (sk.hull || 0) + (sk.fire || 0) * 220 + ((sk.shots || 1) - 1) * 30 + tierOf(sk) * 4;
  }

  /* ------------------------------------------------------------- building --- */

  function build() {
    if (state.built) return;
    state.built = true;
    root = document.createElement('div');
    root.id = 'shipyard';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-label', 'Neon Shipyard');
    root.innerHTML =
      '<div class="sy-frame">' +
        '<header class="sy-top">' +
          '<button class="sy-iconbtn sy-back" type="button" aria-label="Back">' + SVG_BACK + '</button>' +
          '<div class="sy-brand"><b data-t="NEON SHIPYARD">NEON SHIPYARD</b><span data-t="TACTICAL BAY">TACTICAL BAY</span></div>' +
          '<div class="sy-coins"><i class="sy-coin"></i><span class="sy-coins-num">0</span></div>' +
          '<button class="sy-iconbtn sy-sound" type="button" aria-label="Sound">' + SVG_SOUND_ON + '</button>' +
        '</header>' +
        '<nav class="sy-tabs" role="tablist">' +
          '<button class="sy-tab" type="button" role="tab" data-tab="fleet"><span data-t="MY FLEET">MY FLEET</span></button>' +
          '<button class="sy-tab" type="button" role="tab" data-tab="upgrades"><span data-t="UPGRADES">UPGRADES</span></button>' +
          '<button class="sy-tab" type="button" role="tab" data-tab="showroom"><span data-t="SHOWROOM">SHOWROOM</span></button>' +
        '</nav>' +
        '<main class="sy-panes">' +
          '<section class="sy-pane" data-pane="fleet">' +
            '<div class="sy-deal"></div>' +
            '<div class="sy-stage">' +
              '<div class="sy-track"></div>' +
              '<button class="sy-arrow prev" type="button" aria-label="Previous"></button>' +
              '<button class="sy-arrow next" type="button" aria-label="Next"></button>' +
              '<div class="sy-stage-num">01 / 24</div>' +
              '<div class="sy-xpmini"><b class="sy-xplv">LV 1</b><div class="sy-xptrack"><i class="sy-xpfill"></i></div><span class="sy-xptxt">0 / 1,500</span></div>' +
            '</div>' +
            '<div class="sy-info">' +
              '<div class="sy-name">ION</div>' +
              '<div class="sy-meta"><span class="sy-tier">TIER 1</span><span class="sy-num">01 / 24</span></div>' +
              '<div class="sy-bars">' +
                '<div class="sy-bar"><span data-t="SPEED">SPEED</span><div class="sy-btrack"><i class="sy-bfill" data-bar="speed"></i></div><b data-val="speed">0%</b></div>' +
                '<div class="sy-bar"><span data-t="FIREPOWER">FIREPOWER</span><div class="sy-btrack"><i class="sy-bfill" data-bar="fire"></i></div><b data-val="fire">0%</b></div>' +
                '<div class="sy-bar"><span data-t="SHIELD">SHIELD</span><div class="sy-btrack"><i class="sy-bfill" data-bar="shield"></i></div><b data-val="shield">0%</b></div>' +
              '</div>' +
              '<div class="sy-xpcard">' +
                '<div class="sy-xphead"><span class="sy-xplabel" data-t="SHIP XP">SHIP XP</span><span class="sy-xpnext"></span></div>' +
                '<div class="sy-xpbits">' +
                  '<span class="sy-chip" data-xp="2"></span>' +
                  '<span class="sy-chip" data-xp="3"></span>' +
                  '<span class="sy-chip" data-xp="4"></span>' +
                  '<span class="sy-chip" data-xp="5"></span>' +
                '</div>' +
              '</div>' +
              '<div class="sy-compare"></div>' +
              '<div class="sy-locknote" hidden></div>' +
              '<div class="sy-actions"><button class="sy-btn" type="button"></button><button class="sy-colbtn" type="button"></button></div>' +
            '</div>' +
          '</section>' +
          '<section class="sy-pane" data-pane="upgrades">' +
            '<div class="sy-boost"></div>' +
            '<div class="sy-up-list"></div>' +
            '<div class="sy-all-wrap"><button class="sy-all" type="button"></button></div>' +
          '</section>' +
          '<section class="sy-pane" data-pane="showroom">' +
            '<div class="sy-legend"></div>' +
            '<div class="sy-sr-list"></div>' +
          '</section>' +
        '</main>' +
        '<div class="sy-toast" role="status"></div>' +
      '</div>';
    document.body.appendChild(root);

    E.deal = root.querySelector('.sy-deal');
    E.stage = root.querySelector('.sy-stage');
    E.track = root.querySelector('.sy-track');
    E.prev = root.querySelector('.sy-arrow.prev');
    E.next = root.querySelector('.sy-arrow.next');
    E.stageNum = root.querySelector('.sy-stage-num');
    E.name = root.querySelector('.sy-name');
    E.tier = root.querySelector('.sy-tier');
    E.num = root.querySelector('.sy-num');
    E.compare = root.querySelector('.sy-compare');
    E.lock = root.querySelector('.sy-locknote');
    E.btn = root.querySelector('.sy-actions .sy-btn');
    E.colBtn = root.querySelector('.sy-colbtn');
    E.xpLv = root.querySelector('.sy-xplv');
    E.xpFill = root.querySelector('.sy-xpmini .sy-xpfill');
    E.xpTxt = root.querySelector('.sy-xptxt');
    E.xpNext = root.querySelector('.sy-xpnext');
    E.xpChips = Array.prototype.slice.call(root.querySelectorAll('.sy-chip'));
    E.boost = root.querySelector('.sy-boost');
    E.upList = root.querySelector('.sy-up-list');
    E.all = root.querySelector('.sy-all');
    E.srList = root.querySelector('.sy-sr-list');
    E.legend = root.querySelector('.sy-legend');
    E.coins = root.querySelector('.sy-coins-num');
    E.sound = root.querySelector('.sy-sound');
    E.toast = root.querySelector('.sy-toast');
    E.tabs = Array.prototype.slice.call(root.querySelectorAll('.sy-tab'));
    E.panes = Array.prototype.slice.call(root.querySelectorAll('.sy-pane'));

    buildFleet();
    buildUpgrades();
    buildShowroom();

    E.tabs.forEach(function (b) {
      b.addEventListener('click', function () {
        LDD.audio.ui();
        setTab(b.getAttribute('data-tab'));
      });
    });
    root.querySelector('.sy-back').addEventListener('click', function () {
      LDD.audio.ui();
      closeShop();
    });
    E.sound.addEventListener('click', function () {
      LDD.audio.unlock();
      toggleSound();
    });
    E.prev.addEventListener('click', function () { goFleet(state.idx - 1); });
    E.next.addEventListener('click', function () { goFleet(state.idx + 1); });
    E.btn.addEventListener('click', onFleetAction);
    E.colBtn.addEventListener('click', onColorBtn);
    E.all.addEventListener('click', onUpgradeAll);
    E.deal.addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('.sy-deal-buy') : null;
      if (b && !b.disabled) onDealClick();
    });
    E.boost.addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('.sy-boost-btn') : null;
      if (b && !b.disabled) onBoostClick();
    });

    window.addEventListener('resize', place);
    window.addEventListener('orientationchange', place);
    window.addEventListener('keydown', onKey, true);
  }

  function buildFleet() {
    var list = ships();
    var html = '';
    for (var i = 0; i < list.length; i++) {
      var sk = list[i];
      var col = tierCol(sk);
      var url = shipFile(sk);
      html += '<div class="sy-slide" data-idx="' + i + '" data-id="' + sk.id + '">' +
        '<div class="sy-shipbox" style="--tc:' + col + '">' +
          '<div class="sy-shipimg" style="background-image:url(\'' + url + '\')"></div>' +
          '<span class="sy-dealflag"></span>' +
        '</div>' +
        '<div class="sy-platform"></div>' +
      '</div>';
    }
    E.track.innerHTML = html;
    E.slides = Array.prototype.slice.call(E.track.querySelectorAll('.sy-slide'));

    E.stage.addEventListener('pointerdown', function (e) {
      if (e.target.closest && e.target.closest('button')) return;
      drag = {
        id: e.pointerId, x: e.clientX, t: Date.now(), dx: 0,
        width: E.stage.clientWidth || 1
      };
      E.track.style.transition = 'none';
      if (E.stage.setPointerCapture) { try { E.stage.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ } }
    });
    E.stage.addEventListener('pointermove', function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      var dx = e.clientX - drag.x;
      if ((state.idx === 0 && dx > 0) || (state.idx === E.slides.length - 1 && dx < 0)) dx *= 0.3;
      drag.dx = dx;
      E.track.style.transform = 'translateX(' + (-state.idx * drag.width + dx) + 'px)';
    });
    function endDrag(e) {
      if (!drag || (e.pointerId !== undefined && e.pointerId !== drag.id)) return;
      var d = drag;
      drag = null;
      var dt = Math.max(1, Date.now() - d.t);
      var far = Math.abs(d.dx) > d.width * 0.16;
      var fast = Math.abs(d.dx) > 16 && Math.abs(d.dx) / dt > 0.4;
      var dir = d.dx < 0 ? 1 : -1;
      if (far || fast) {
        var next = clamp(state.idx + dir, 0, E.slides.length - 1);
        if (next !== state.idx) {
          state.idx = next;
          LDD.audio.ui();
        }
      }
      E.track.style.transition = '';
      renderFleet();
    }
    E.stage.addEventListener('pointerup', endDrag);
    E.stage.addEventListener('pointercancel', endDrag);
  }

  function buildUpgrades() {
    var html = '';
    for (var i = 0; i < UP_IDS.length; i++) {
      var id = UP_IDS[i];
      var cells = '';
      for (var c = 0; c < 10; c++) cells += '<i></i>';
      html += '<div class="sy-up" data-up="' + id + '">' +
        '<div class="sy-up-head">' +
          '<div><div class="sy-up-title"></div><div class="sy-up-note"></div></div>' +
          '<div class="sy-up-lvl"><b>0</b><small>/10</small></div>' +
        '</div>' +
        '<div class="sy-cells">' + cells + '</div>' +
        '<div class="sy-up-row">' +
          '<div class="sy-up-price"></div>' +
          '<button class="sy-up-buy" type="button" data-up="' + id + '"></button>' +
        '</div>' +
      '</div>';
    }
    // Wingman drone card: picture + level + button (locked until galaxy 2 is cleared)
    var dcells = '';
    for (var d = 0; d < 3; d++) dcells += '<i></i>';
    html += '<div class="sy-up sy-drone" data-up="drone">' +
      '<div class="sy-drone-img"><img alt="" src="' + droneFile(1) + '"></div>' +
      '<div class="sy-drone-mid">' +
        '<div class="sy-up-head">' +
          '<div><div class="sy-up-title"></div><div class="sy-up-note"></div></div>' +
          '<div class="sy-up-lvl"><b>0</b><small>/3</small></div>' +
        '</div>' +
        '<div class="sy-cells">' + dcells + '</div>' +
        '<div class="sy-up-row">' +
          '<div class="sy-up-price"></div>' +
          '<button class="sy-up-buy" type="button" data-up="drone"></button>' +
        '</div>' +
      '</div>' +
    '</div>';
    E.upList.innerHTML = html;
    E.upCards = Array.prototype.slice.call(E.upList.querySelectorAll('.sy-up'));
    E.upCards.forEach(function (card) {
      var id = card.getAttribute('data-up');
      var b = card.querySelector('.sy-up-buy');
      bindHold(b, id);
    });
  }

  function buildShowroom() {
    var list = ships().filter(function (sk) { return sk.showroom; });
    var html = '';
    for (var i = 0; i < list.length; i++) {
      var sk = list[i];
      var url = shipFile(sk);
      html += '<div class="sy-sr" data-id="' + sk.id + '">' +
        '<div class="sy-srimg"><i style="background-image:url(\'' + url + '\')"></i></div>' +
        '<div class="sy-srmid">' +
          '<div class="sy-srname">' + sk.name + '</div>' +
          '<div class="sy-srstats">HP +' + (sk.hull || 0) + ' \u00B7 WPN x' + (sk.shots || 1) + ' \u00B7 FIRE +' + Math.round((sk.fire || 0) * 100) + '%</div>' +
          '<div class="sy-srcond"></div>' +
          '<div class="sy-srxp"><b class="sy-srlv">LV 1</b><i class="sy-srxbar"><i></i></i><span class="sy-srb"></span></div>' +
          '<span class="sy-badge"></span>' +
        '</div>' +
        '<button class="sy-srbtn" type="button"></button>' +
      '</div>';
    }
    E.srList.innerHTML = html;
    E.srCards = Array.prototype.slice.call(E.srList.querySelectorAll('.sy-sr'));
    E.srCards.forEach(function (card) {
      var id = card.getAttribute('data-id');
      card.querySelector('.sy-srbtn').addEventListener('click', function () { onShowroomAction(id); });
    });
  }

  /* ---------------------------------------------------------------- tabs --- */

  function setTab(tab) {
    if (TABS.indexOf(tab) < 0) tab = 'fleet';
    state.tab = tab;
    for (var i = 0; i < E.tabs.length; i++) {
      var on = E.tabs[i].getAttribute('data-tab') === tab;
      E.tabs[i].classList.toggle('on', on);
      E.tabs[i].setAttribute('aria-selected', on ? 'true' : 'false');
    }
    for (var j = 0; j < E.panes.length; j++) {
      E.panes[j].classList.toggle('on', E.panes[j].getAttribute('data-pane') === tab);
    }
    localize();
    renderAll();
    if (tab === 'fleet') requestAnimationFrame(function () { renderFleet(); });
  }

  function localize() {
    var els = root.querySelectorAll('[data-t]');
    for (var i = 0; i < els.length; i++) els[i].textContent = t(els[i].getAttribute('data-t'));
  }

  function renderAll() {
    if (!root) return;
    updateCoins();
    updateSound();
    if (state.tab === 'fleet') renderFleet();
    else if (state.tab === 'upgrades') renderUpgrades();
    else if (state.tab === 'showroom') renderShowroom();
  }

  function updateCoins() {
    E.coins.textContent = fmt(LDD.profile ? LDD.profile.coins : 0);
  }

  function updateSound() {
    var muted = LDD.audio && LDD.audio.isMuted && LDD.audio.isMuted();
    E.sound.classList.toggle('muted', !!muted);
    E.sound.setAttribute('aria-label', muted ? 'Sound off' : 'Sound on');
  }

  function toggleSound() {
    if (LDD.audio && LDD.audio.toggleMute) LDD.audio.toggleMute();
    updateSound();
  }

  function showToast(text) {
    E.toast.textContent = text;
    E.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { E.toast.classList.remove('show'); }, 1600);
  }

  /* --------------------------------------------------------------- fleet --- */

  function goFleet(i) {
    var n = ships().length;
    var next = clamp(i, 0, n - 1);
    if (next === state.idx) return;
    state.idx = next;
    LDD.audio.ui();
    E.track.style.transition = '';
    renderFleet();
  }

  function renderFleet() {
    var list = ships();
    var i, sk;
    if (!E.track) return;
    var width = E.stage.clientWidth || 1;
    E.track.style.transform = 'translateX(' + (-state.idx * width) + 'px)';
    var dl = dealNow();
    for (i = 0; i < E.slides.length; i++) {
      sk = list[i];
      var sel = i === state.idx;
      E.slides[i].classList.toggle('selected', sel);
      E.slides[i].classList.toggle('locked', !unlocked(sk));
      var isDeal = !!(dl && dl.id === sk.id);
      E.slides[i].classList.toggle('deal', isDeal);
      var flag = E.slides[i].querySelector('.sy-dealflag');
      if (flag) {
        flag.textContent = isDeal
          ? (dl.state === 'OWNED' ? t('OWNED') : t('DEAL') + ' -' + dl.disc + '%')
          : '';
      }
    }
    E.prev.style.opacity = state.idx <= 0 ? '0.35' : '1';
    E.next.style.opacity = state.idx >= list.length - 1 ? '0.35' : '1';

    sk = list[state.idx];
    var col = tierCol(sk);
    E.name.textContent = sk.name;
    E.tier.textContent = t('TIER') + ' ' + tierOf(sk);
    E.tier.style.setProperty('--tc', col);
    var pos = pad2(state.idx + 1) + ' / ' + pad2(list.length);
    E.num.textContent = pos;
    E.stageNum.textContent = pos;

    var b = barsOf(sk);
    ['speed', 'fire', 'shield'].forEach(function (k) {
      var fill = root.querySelector('[data-bar="' + k + '"]');
      var val = root.querySelector('[data-val="' + k + '"]');
      if (fill) fill.style.width = b[k] + '%';
      if (val) val.textContent = b[k] + '%';
    });

    // ship XP: level, bar under the ship, details and reward badges in the card
    var xpMod = LDD.shipxp;
    if (xpMod) {
      var xi = xpMod.info(sk.id);
      E.xpLv.textContent = t('LV') + ' ' + xi.lvl;
      E.xpFill.style.width = Math.round(xi.pct * 100) + '%';
      E.xpTxt.textContent = fmt(xi.xp) + ' / ' + (xi.next ? fmt(xi.next) : t('MAX'));
      E.xpNext.textContent = xi.nextKey ? t('NEXT') + ': ' + t(xi.nextKey) : t('MAX LEVEL');
      for (var ci = 0; ci < E.xpChips.length; ci++) {
        var chip = E.xpChips[ci];
        var cn = parseInt(chip.getAttribute('data-xp'), 10);
        chip.textContent = t(xpMod.REWARD_KEY[cn] || '');
        chip.classList.toggle('on', xi.lvl >= cn);
      }
      for (var si = 0; si < E.slides.length; si++) {
        var img = E.slides[si].querySelector('.sy-shipimg');
        if (!img) continue;
        img.classList.toggle('alt', xpMod.colorVariant(list[si].id) === 1);
      }
      if (xi.lvl >= 2) {
        E.colBtn.disabled = false;
        E.colBtn.textContent = xi.variant === 1 ? t('COLOR 2 \u00B7 ALT') : t('COLOR 1 \u00B7 DEFAULT');
        E.colBtn.classList.toggle('alt', xi.variant === 1);
      } else {
        E.colBtn.disabled = true;
        E.colBtn.textContent = t('COLOR \u00B7 LV2');
        E.colBtn.classList.remove('alt');
      }
    }

    var eq = LDD.equippedSkin ? LDD.equippedSkin() : null;
    E.compare.classList.remove('up', 'down');
    if (eq && eq.id === sk.id) {
      E.compare.textContent = t('EQUIPPED');
    } else if (eq) {
      var eqP = Math.max(1, powerOf(eq));
      var pct = Math.round((powerOf(sk) - eqP) / eqP * 100);
      var sign = pct > 0 ? '+ ' : '';
      var arrow = pct > 0 ? '\u25B2 ' : pct < 0 ? '\u25BC ' : '';
      E.compare.textContent = arrow + sign + pct + '%  ' + t('VS EQUIPPED');
      if (pct > 0) E.compare.classList.add('up');
      else if (pct < 0) E.compare.classList.add('down');
    } else {
      E.compare.textContent = '';
    }

    var lock = !unlocked(sk);
    E.lock.hidden = !lock;
    E.lock.textContent = lock ? t('UNLOCK AT STAGE') + ' ' + stageOf(sk) : '';

    var isOwned = owned(sk);
    var isEq = equippedId() === sk.id;
    var dlf = dealForShip(sk, dl);
    E.btn.classList.remove('equipped', 'deal');
    E.btn.disabled = false;
    if (isEq) {
      E.btn.textContent = t('EQUIPPED');
      E.btn.disabled = true;
      E.btn.classList.add('equipped');
    } else if (isOwned) {
      E.btn.textContent = t('EQUIP');
    } else if (lock) {
      E.btn.textContent = t('LOCKED');
      E.btn.disabled = true;
    } else if (sk.showroom) {
      E.btn.textContent = t('ADD SUPPORT');
    } else if (dlf) {
      E.btn.textContent = t('BUY') + ' \u00B7 ' + fmt(dlf.price) + ' ' + t('COINS') + '  -' + dlf.disc + '%';
      E.btn.classList.add('deal');
    } else {
      E.btn.textContent = t('BUY') + ' \u00B7 ' + fmt(priceOf(sk)) + ' ' + t('COINS');
    }
    renderDeal(dl);
  }

  /* ------------------------------------------------------------ daily deal --- */

  /** Bring the carousel to a ship (after a deal purchase it is the new one). */
  function selectShip(id) {
    var list = ships();
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) { state.idx = i; break; }
    }
    if (E.track) E.track.style.transition = '';
  }

  function dealNow() {
    return (LDD.dailydeal && LDD.dailydeal.info) ? LDD.dailydeal.info() : null;
  }

  /** Today's deal for this ship while it can still be bought (READY only). */
  function dealForShip(sk, dl) {
    if (!sk || !dl) return null;
    return (dl.id === sk.id && dl.state === 'READY') ? dl : null;
  }

  /** The DAILY DEAL card above the fleet stage. */
  function renderDeal(dl) {
    if (!E.deal) return;
    if (!LDD.dailydeal || !LDD.dailydeal.info) { E.deal.innerHTML = ''; return; }
    if (dl === undefined) dl = dealNow();
    if (!dl) { E.deal.innerHTML = ''; return; }
    var sk = LDD.getSkin(dl.id);
    if (!sk) { E.deal.innerHTML = ''; return; }
    var url = shipFile(sk);
    var col = tierCol(sk);
    var ready = dl.state === 'READY';
    var clock = (ready ? t('ENDS IN {t}') : t('NEXT DEAL IN {t}')).replace('{t}', dl.nextInText);
    var stateTxt = '';
    if (dl.state === 'BOUGHT') stateTxt = t('DEAL CLAIMED');
    else if (dl.state === 'OWNED') stateTxt = t('OWNED');
    else if (dl.state === 'LOCKED') stateTxt = t('UNLOCK AT STAGE') + ' ' + dl.stage;
    var btnTxt = ready ? (t('BUY') + ' \u00B7 ' + fmt(dl.price))
      : (dl.state === 'LOCKED' ? t('LOCKED') : (dl.state === 'BOUGHT' ? t('DEAL CLAIMED') : t('OWNED')));
    E.deal.setAttribute('data-state', dl.state);
    E.deal.setAttribute('data-id', dl.id);
    E.deal.innerHTML =
      '<div class="sy-deal-img" style="--tc:' + col + '"><i style="background-image:url(\'' + url + '\')"></i></div>' +
      '<div class="sy-deal-mid">' +
        '<div class="sy-deal-head">' +
          '<span class="sy-deal-badge">' + t('DAILY DEAL') + '</span>' +
          '<span class="sy-deal-off">-' + dl.disc + '%</span>' +
          '<span class="sy-deal-clock">' + clock + '</span>' +
        '</div>' +
        '<div class="sy-deal-name">' + sk.name + '</div>' +
        '<div class="sy-deal-prices">' +
          '<b class="sy-deal-new">' + fmt(dl.price) + '</b><span class="sy-deal-cur">' + t('COINS') + '</span>' +
          '<s class="sy-deal-old">' + fmt(dl.base) + '</s>' +
          (stateTxt ? '<span class="sy-deal-state">' + stateTxt + '</span>' : '') +
        '</div>' +
      '</div>' +
      '<button class="sy-deal-buy" type="button"' + (ready ? '' : ' disabled') + '>' + btnTxt + '</button>';
  }

  function onDealClick() {
    if (!LDD.dailydeal) return;
    var inf = dealNow();
    if (!inf) return;
    if (inf.state === 'READY') {
      var res = LDD.dailydeal.buy(inf.id);
      if (res && res.ok) {
        applyEquipped();
        selectShip(inf.id);
        LDD.audio.coin();
        showToast(inf.name + ' ' + t('UNLOCKED'));
      } else {
        LDD.audio.close();
        showToast(t('NOT ENOUGH COINS'));
      }
      renderAll();
      return;
    }
    LDD.audio.close();
    if (inf.state === 'LOCKED') showToast(t('LOCKED') + ' \u00B7 ' + t('UNLOCK AT STAGE') + ' ' + inf.stage);
    else if (inf.state === 'BOUGHT') showToast(t('DEAL CLAIMED') + ' \u00B7 ' + t('NEXT DEAL IN {t}').replace('{t}', inf.nextInText));
    else showToast(t('OWNED') + ' \u00B7 ' + t('NEXT DEAL IN {t}').replace('{t}', inf.nextInText));
  }

  /* ------------------------------------------------------- coin booster --- */

  /** The COIN BOOSTER ×2 (30 MIN) card at the top of the UPGRADES tab. */
  function renderBoost() {
    if (!E.boost) return;
    if (!LDD.booster || !LDD.booster.info) { E.boost.innerHTML = ''; return; }
    var inf = LDD.booster.info();
    var act = inf.active;
    E.boost.setAttribute('data-state', inf.state);
    E.boost.innerHTML =
      '<div class="sy-boost-x2">\u00D72</div>' +
      '<div class="sy-boost-mid">' +
        '<div class="sy-boost-title">' + t(act ? 'BOOSTER ACTIVE' : 'COIN BOOSTER') + '</div>' +
        '<div class="sy-boost-sub">' + (act ? t('\u00D72 COINS \u00B7 {t}').replace('{t}', inf.leftText) : t('\u00D72 COINS \u00B7 30 MIN')) + '</div>' +
      '</div>' +
      '<button class="sy-boost-btn" type="button"' + (act ? ' disabled' : '') + '>' +
        (act ? t('ACTIVE') + ' \u00B7 ' + inf.leftText : t('WATCH AD')) + '</button>';
  }

  function onBoostClick() {
    if (!LDD.booster) return;
    LDD.audio.unlock();
    var inf = LDD.booster.info();
    if (inf.active) {
      LDD.audio.ui();
      showToast(t('BOOSTER ACTIVE') + ' \u00B7 ' + inf.leftText);
      return;
    }
    LDD.audio.ui();
    LDD.booster.startAd().then(function (res) {
      if (res.ok) {
        LDD.audio.coin();
        showToast(t('BOOSTER ACTIVE') + ' \u00B7 ' + res.info.leftText);
      } else if (res.reason === 'unavailable') {
        LDD.audio.close();
        showToast(t('NO AD RIGHT NOW'));
      }
      renderBoost();
    });
  }

  function tickDeal() {
    if (!state.open) return;
    if (state.tab === 'fleet') renderDeal();
    else if (state.tab === 'upgrades') renderBoost();
  }

  function applyEquipped() {
    var sc = scene();
    if (sc) {
      if (sc.applySkin) sc.applySkin();
      if (sc.mode !== 'play') sc.shieldMax = LDD.shieldMax();
    }
  }

  function onColorBtn() {
    var sk = ships()[state.idx];
    if (!sk || !LDD.shipxp) return;
    if (LDD.shipxp.info(sk.id).lvl < 2) return;
    LDD.shipxp.toggleColor(sk.id);
    applyEquipped();
    LDD.audio.ui();
    renderFleet();
  }

  function onFleetAction() {
    var sk = ships()[state.idx];
    if (!sk) return;
    if (!unlocked(sk)) {
      LDD.audio.close();
      showToast(t('LOCKED') + ' \u00B7 ' + t('UNLOCK AT STAGE') + ' ' + stageOf(sk));
      renderFleet();
      return;
    }
    if (equippedId() === sk.id) return;
    if (owned(sk)) {
      if (LDD.equipSkin(sk.id)) {
        applyEquipped();
        LDD.audio.ui();
        showToast(sk.name + ' ' + t('READY'));
      }
      renderAll();
      return;
    }
    if (sk.showroom) {
      if (LDD.unlockSkin(sk.id) && LDD.equipSkin(sk.id)) {
        applyEquipped();
        LDD.audio.coin();
        showToast(sk.name + ' ' + t('UNLOCKED'));
      }
      renderAll();
      return;
    }
    var dlf = dealForShip(sk, dealNow());
    if (dlf) {
      var res = LDD.dailydeal.buy(sk.id);
      if (res && res.ok) {
        applyEquipped();
        selectShip(sk.id);
        LDD.audio.coin();
        showToast(sk.name + ' ' + t('UNLOCKED'));
        renderAll();
      } else {
        LDD.audio.close();
        showToast(t('NOT ENOUGH COINS'));
      }
      return;
    }
    var price = priceOf(sk);
    if (LDD.profile.coins < price) {
      LDD.audio.close();
      showToast(t('NOT ENOUGH COINS'));
      return;
    }
    if (LDD.buySkin(sk.id)) {
      applyEquipped();
      LDD.audio.coin();
      showToast(sk.name + ' ' + t('UNLOCKED'));
      renderAll();
    }
  }

  /* ------------------------------------------------------------ upgrades --- */

  function upDef(id) {
    for (var i = 0; i < LDD.UPGRADES.length; i++) if (LDD.UPGRADES[i].id === id) return LDD.UPGRADES[i];
    return null;
  }

  function renderUpgrades() {
    for (var i = 0; i < E.upCards.length; i++) {
      var card = E.upCards[i];
      var id = card.getAttribute('data-up');
      var def = upDef(id);
      var lvl = LDD.upgLevel(id);
      var price = LDD.upgPrice(id);
      if (id === 'drone') {
        var unlocked = LDD.droneUnlocked ? LDD.droneUnlocked() : false;
        var shown = unlocked ? Math.max(1, lvl) : 0;
        var img = card.querySelector('.sy-drone-img img');
        if (img) img.src = droneFile(shown || 1);
        card.classList.toggle('locked', !unlocked);
        card.querySelector('.sy-up-title').textContent = t('DRONE') + (unlocked ? ' LVL ' + shown : '');
        card.querySelector('.sy-up-note').textContent = unlocked ? t(def ? def.note : '') : t('UNLOCK AFTER GALAXY 2');
        card.querySelector('.sy-up-lvl b').textContent = shown;
        var dcells = card.querySelectorAll('.sy-cells i');
        for (var dc = 0; dc < dcells.length; dc++) dcells[dc].classList.toggle('on', dc < shown);
        var dpr = card.querySelector('.sy-up-price');
        var dbtn = card.querySelector('.sy-up-buy');
        if (!unlocked) {
          dpr.textContent = t('LOCKED');
          dpr.classList.add('max');
          dbtn.textContent = t('LOCKED');
          dbtn.disabled = true;
        } else {
          dpr.textContent = price ? fmt(price) + ' ' + t('COINS') : t('MAX');
          dpr.classList.toggle('max', !price);
          dbtn.textContent = price ? t('UPGRADE') + ' \u00B7 ' + fmt(price) : t('MAX');
          dbtn.disabled = !price;
        }
        continue;
      }
      card.querySelector('.sy-up-title').textContent = def ? t(def.name) : id.toUpperCase();
      card.querySelector('.sy-up-note').textContent = def ? t(def.note) : '';
      card.querySelector('.sy-up-lvl b').textContent = lvl;
      var cells = card.querySelectorAll('.sy-cells i');
      for (var c = 0; c < cells.length; c++) cells[c].classList.toggle('on', c < lvl);
      var pr = card.querySelector('.sy-up-price');
      pr.textContent = price ? fmt(price) + ' ' + t('COINS') : t('MAX');
      pr.classList.toggle('max', !price);
      var btn = card.querySelector('.sy-up-buy');
      btn.textContent = price ? t('UPGRADE') + ' \u00B7 ' + fmt(price) : t('MAX');
      btn.disabled = !price;
    }
    renderBoost();
    renderUpgradeAll();
    updateCoins();
  }

  function renderUpgradeAll() {
    var allPrice = LDD.dockAllPrice ? LDD.dockAllPrice() : 0;
    if (!allPrice) {
      E.all.innerHTML = '<span>' + t('ALL MAXED') + '</span>';
      E.all.disabled = true;
      return;
    }
    E.all.disabled = false;
    E.all.innerHTML = '<span>' + t('UPGRADE ALL') + ' \u00B7 <b>' + fmt(allPrice) + ' ' + t('COINS') + '</b></span>' +
      '<span class="sy-all-tag">-20%</span>';
  }

  function buyUpOnce(id, quiet) {
    var price = LDD.upgPrice(id);
    if (!price) {
      if (!quiet) { LDD.audio.close(); showToast(t('MAX')); }
      return false;
    }
    if (LDD.profile.coins < price) {
      if (!quiet) { LDD.audio.close(); showToast(t('NOT ENOUGH COINS')); }
      return false;
    }
    if (!LDD.buyUpgrade(id)) return false;
    LDD.audio.power();
    var sc = scene();
    if (sc && sc.mode !== 'play') sc.shieldMax = LDD.shieldMax();
    renderUpgrades();
    return true;
  }

  function stopHold() {
    if (!hold) return;
    clearTimeout(hold.timer);
    clearInterval(hold.interval);
    hold = null;
  }

  /** Press once, then keep buying while the button stays down. */
  function bindHold(btn, id) {
    btn.addEventListener('pointerdown', function (e) {
      if (e.button !== undefined && e.button !== 0) return;
      if (btn.disabled) return;
      e.preventDefault();
      stopHold();
      LDD.audio.unlock();
      if (id) {
        if (!buyUpOnce(id, false)) return;
      }
      var h = { timer: 0, interval: 0, btn: btn };
      hold = h;
      h.timer = setTimeout(function () {
        if (hold !== h) return;
        h.interval = setInterval(function () {
          if (hold !== h) return;
          if (id) {
            if (!buyUpOnce(id, true)) stopHold();
          }
        }, 170);
      }, 380);
      window.addEventListener('pointerup', stopHold, true);
      window.addEventListener('pointercancel', stopHold, true);
    });
    btn.addEventListener('pointerleave', function () { if (id) stopHold(); });
    btn.addEventListener('pointercancel', stopHold);
    btn.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      if (btn.disabled) return;
      if (id) buyUpOnce(id, false);
      else onUpgradeAll();
    });
  }

  function onUpgradeAll() {
    var allPrice = LDD.dockAllPrice ? LDD.dockAllPrice() : 0;
    if (!allPrice) {
      LDD.audio.close();
      showToast(t('ALL MAXED'));
      return;
    }
    if (LDD.profile.coins < allPrice) {
      LDD.audio.close();
      showToast(t('NOT ENOUGH COINS'));
      return;
    }
    if (LDD.buyDockAll()) {
      LDD.audio.power();
      var sc = scene();
      if (sc && sc.mode !== 'play') sc.shieldMax = LDD.shieldMax();
      renderUpgrades();
      showToast(t('UPGRADED'));
    }
  }

  /* ------------------------------------------------------------ showroom --- */

  /* ------------------------------------------------------ legendary ship --- */

  function legendaryFile(sk) {
    var tables = LDD.SPRITE_FILES || {};
    var f = tables.legendary && tables.legendary[sk.id];
    if (!f) return '';
    var path = 'assets/sprite/legendary/' + f + '.webp';
    return LDD.asset ? LDD.asset(path) : path;
  }

  function renderLegend() {
    var L = LDD.legendary;
    if (!E.legend || !L) return;
    var c = L.current();
    var sk = c.skin || LDD.getSkin(c.id);
    if (!sk) { E.legend.innerHTML = ''; return; }
    if (c.available || c.owned) L.markSeen();
    var url = legendaryFile(sk);
    var eqId = equippedId();
    var btn = '';
    if (c.owned) {
      if (eqId === sk.id) btn = '<button class="sy-leg-btn equipped" type="button" disabled>' + t('EQUIPPED') + '</button>';
      else btn = '<button class="sy-leg-btn" type="button" data-act="equip" data-id="' + sk.id + '">' + t('EQUIP') + '</button>';
    } else if (c.available) {
      btn = '<button class="sy-leg-btn" type="button" data-act="unlock" data-id="' + sk.id + '">' + t('UNLOCK') + '</button>';
    }

    var html = '<div class="sy-leg-card" data-leg="' + sk.id + '">' +
      '<div class="sy-leg-top">' +
        '<span class="sy-leg-kicker">' + t('LEGENDARY SHIP') + '</span>' +
        '<span class="sy-leg-only">' + t('THIS MONTH ONLY') + '</span>' +
      '</div>' +
      '<div class="sy-leg-body">' +
        '<div class="sy-leg-img"><i style="background-image:url(\'' + url + '\')"></i></div>' +
        '<div class="sy-leg-mid">' +
          '<div class="sy-leg-name">' + sk.name + '</div>' +
          '<div class="sy-leg-stats">HP +' + (sk.hull || 0) + ' \u00B7 WPN x' + (sk.shots || 1) + ' \u00B7 FIRE +' + Math.round((sk.fire || 0) * 100) + '%</div>' +
          '<div class="sy-leg-bonus">' + t('+10% COINS IN RUNS') + '</div>' +
          '<div class="sy-leg-days">' + c.daysLeft + ' ' + t('DAYS LEFT') + '</div>' +
        '</div>' +
        btn +
      '</div>' +
      (!c.owned && !c.available ? '<div class="sy-leg-note">' + t(L.NA_KEY) + '</div>' : '') +
      '<div class="sy-leg-mine"></div>' +
    '</div>';

    // last months' legendary ships stay owned and can still be equipped
    var mine = L.ownedList().filter(function (id) { return id !== sk.id; });
    E.legend.innerHTML = html;
    var mineEl = E.legend.querySelector('.sy-leg-mine');
    if (mineEl && mine.length) {
      for (var i = 0; i < mine.length; i++) {
        var msk = LDD.getSkin(mine[i]);
        if (!msk) continue;
        var on = eqId === msk.id;
        var chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'sy-leg-chip' + (on ? ' equipped' : '');
        chip.setAttribute('data-act', 'equip');
        chip.setAttribute('data-id', msk.id);
        chip.disabled = on;
        chip.textContent = msk.name + ' \u00B7 ' + t(on ? 'EQUIPPED' : 'EQUIP');
        mineEl.appendChild(chip);
      }
    }
    var btns = E.legend.querySelectorAll('button[data-act]');
    for (var b = 0; b < btns.length; b++) btns[b].addEventListener('click', onLegendClick);
  }

  function onLegendClick(e) {
    var b = e.currentTarget;
    var act = b.getAttribute('data-act');
    var id = b.getAttribute('data-id');
    var L = LDD.legendary;
    if (!L || b.disabled) return;
    if (act === 'equip') {
      if (L.equip(id)) {
        applyEquipped();
        LDD.audio.ui();
        showToast(LDD.getSkin(id).name + ' ' + t('READY'));
      }
      renderAll();
      return;
    }
    if (act === 'unlock') {
      b.disabled = true;
      LDD.audio.ui();
      L.requestUnlock().then(function (res) {
        if (res === 'unlocked') {
          applyEquipped();
          LDD.audio.coin();
          showToast(LDD.getSkin(id).name + ' ' + t('UNLOCKED'));
        }
        renderAll();
      });
    }
  }

  function renderShowroom() {
    renderLegend();
    for (var i = 0; i < E.srCards.length; i++) {
      var card = E.srCards[i];
      var sk = LDD.getSkin(card.getAttribute('data-id'));
      if (!sk) continue;
      var ok = unlocked(sk);
      var own = owned(sk);
      var eq = equippedId() === sk.id;
      card.classList.toggle('equipped', eq);
      card.classList.toggle('locked', !ok && !own);
      var cond = card.querySelector('.sy-srcond');
      cond.textContent = t('UNLOCK AT STAGE') + ' ' + (sk.unlockLevel || 1);
      cond.classList.toggle('ok', ok || own);
      var xm = LDD.shipxp;
      if (xm) {
        var xr = xm.info(sk.id);
        var lvEl = card.querySelector('.sy-srlv');
        var fillEl = card.querySelector('.sy-srxbar i');
        var bdEl = card.querySelector('.sy-srb');
        if (lvEl) lvEl.textContent = t('LV') + ' ' + xr.lvl;
        if (fillEl) fillEl.style.width = Math.round(xr.pct * 100) + '%';
        if (bdEl) bdEl.textContent = (xr.badgeA ? '\u26053 ' : '') + (xr.badgeB ? '\u26055' : '');
      }
      var badge = card.querySelector('.sy-badge');
      badge.classList.remove('eq', 'lock');
      if (eq) {
        badge.textContent = t('EQUIPPED');
        badge.classList.add('eq');
      } else if (own) {
        badge.textContent = t('UNLOCKED');
      } else if (!ok) {
        badge.textContent = t('LOCKED');
        badge.classList.add('lock');
      } else {
        badge.textContent = t('UNLOCKED');
      }
      var btn = card.querySelector('.sy-srbtn');
      btn.classList.remove('equipped');
      btn.disabled = false;
      if (eq) {
        btn.textContent = t('EQUIPPED');
        btn.disabled = true;
        btn.classList.add('equipped');
      } else if (own) {
        btn.textContent = t('EQUIP');
      } else if (ok) {
        btn.textContent = t('ADD SUPPORT');
      } else {
        btn.textContent = t('LOCKED');
        btn.disabled = true;
      }
    }
  }

  function onShowroomAction(id) {
    var sk = LDD.getSkin(id);
    if (!sk) return;
    if (!unlocked(sk)) {
      LDD.audio.close();
      showToast(t('LOCKED') + ' \u00B7 ' + t('UNLOCK AT STAGE') + ' ' + (sk.unlockLevel || 1));
      return;
    }
    if (equippedId() === id) return;
    if (owned(sk)) {
      if (LDD.equipSkin(id)) {
        applyEquipped();
        LDD.audio.ui();
        showToast(sk.name + ' ' + t('READY'));
      }
    } else if (LDD.unlockSkin(id) && LDD.equipSkin(id)) {
      applyEquipped();
      LDD.audio.coin();
      showToast(sk.name + ' ' + t('UNLOCKED'));
    }
    renderShowroom();
  }

  /* ------------------------------------------------------------- open/close */

  function place() {
    if (!root || !state.open) return;
    var c = document.querySelector('#game canvas');
    if (!c) return;
    var r = c.getBoundingClientRect();
    root.style.left = Math.round(r.left) + 'px';
    root.style.top = Math.round(r.top) + 'px';
    root.style.width = Math.round(r.width) + 'px';
    root.style.height = Math.round(r.height) + 'px';
  }

  function openShop(tab) {
    var sc = scene();
    if (!sc) return;
    build();
    state.open = true;
    root.classList.add('open');
    sc.skinsOpen = true;
    sc.showroomOpen = false;
    // the old canvas dock and showroom never show again
    if (sc.skinsLayer) sc.skinsLayer.setVisible(false);
    if (sc.showroomLayer) sc.showroomLayer.setVisible(false);
    if (sc.menuLayer) sc.menuLayer.setVisible(false);
    if (sc.setButtons) sc.setButtons(false);
    if (sc.topIcons) sc.topIcons.setVisible(false);
    if (sc.gTop) sc.gTop.clear();
    if (LDD.ensureSkinUnlocked) LDD.ensureSkinUnlocked();
    if (LDD.audio && LDD.audio.unlock) LDD.audio.unlock();
    var eqId = equippedId();
    var list = ships();
    for (var i = 0; i < list.length; i++) if (list[i].id === eqId) state.idx = i;
    place();
    setTab(tab || 'fleet');
    clearInterval(dealTimer);
    dealTimer = setInterval(tickDeal, 15000);
  }

  function closeShop() {
    if (!state.open) return;
    state.open = false;
    stopHold();
    drag = null;
    clearTimeout(toastTimer);
    clearInterval(dealTimer);
    dealTimer = 0;
    if (root) {
      root.classList.remove('open');
      if (E.toast) E.toast.classList.remove('show');
    }
    var sc = scene();
    if (sc) {
      sc.skinsOpen = false;
      if (sc.hideSkins) sc.hideSkins();
      sc.showMenu();
      if (sc.menuLayer) sc.menuLayer.setVisible(true);
      if (sc.setButtons) sc.setButtons(true);
      if (sc.refreshMenu) sc.refreshMenu();
      if (sc.drawTop) sc.drawTop();
    }
  }

  function onKey(e) {
    if (!state.open) return;
    var k = e.key;
    if (k === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      LDD.audio.ui();
      closeShop();
    } else if (k === 'm' || k === 'M') {
      e.preventDefault();
      e.stopPropagation();
      toggleSound();
    } else if (k === 'ArrowLeft' || k === 'ArrowRight') {
      if (state.tab === 'fleet') {
        e.preventDefault();
        e.stopPropagation();
        goFleet(state.idx + (k === 'ArrowRight' ? 1 : -1));
      }
    }
  }

  /* ---------------------------------------------------------------- hooks --- */

  GameScene.prototype.openSkins = function () { openShop('fleet'); };
  GameScene.prototype.closeSkins = function () { closeShop(); };
  GameScene.prototype.clickSkins = function () { return true; };
  GameScene.prototype.openShowroom = function () { openShop('showroom'); };
  GameScene.prototype.closeShowroom = function () { closeShop(); };
  GameScene.prototype.clickShowroom = function () { return true; };

  // leaving the menu for a run must never leave the overlay in front
  var baseStartGame = GameScene.prototype.startGame;
  if (baseStartGame) {
    GameScene.prototype.startGame = function () {
      if (state.open) {
        state.open = false;
        stopHold();
        drag = null;
        clearInterval(dealTimer);
        dealTimer = 0;
        if (root) root.classList.remove('open');
        this.skinsOpen = false;
      }
      return baseStartGame.apply(this, arguments);
    };
  }

  LDD.shipyard = {
    open: openShop,
    close: closeShop,
    setTab: setTab,
    go: function (i) { state.idx = clamp(i, 0, ships().length - 1); renderFleet(); },
    state: state,
    isOpen: function () { return state.open; },
    ships: ships,
    renderLegend: renderLegend,
    renderDeal: renderDeal
  };
})(window.LDD);
