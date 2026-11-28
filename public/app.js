/* RasoiFlow frontend logic */
(function () {
  'use strict';

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  let state = { kitchens: {}, activeKitchenId: null };
  let currentFilter = 'all';
  let editingDishId = null;
  let submitTimer = null;
  let continuous = false;
  let recognition = null;
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  // Detect whether we are embedded in a restricted preview iframe; if so the
  // browser mic (getUserMedia / SpeechRecognition) is frequently blocked, but
  // Wispr Flow dictation into the voice bar still works perfectly.
  const IN_IFRAME = (function () {
    try { return window.self !== window.top; } catch (_) { return true; }
  })();
  const IFRAME_MIC_HINT = 'Preview iframe blocks browser mic — use Wispr Flow directly in the voice bar above (auto-submits!) or open in a full browser tab.';

  // ---------- API ----------
  async function api(path, opts) {
    const res = await fetch(path, Object.assign({ headers: { 'Content-Type': 'application/json' } }, opts || {}));
    if (!res.ok) throw new Error((await res.json().catch(() => ({})).error) || 'Request failed');
    return res.json();
  }
  function refreshState() { return api('/api/state').then(s => { state = s; render(); }); }

  // ---------- Utils ----------
  const uid = p => p + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(t._t); t._t = setTimeout(() => { t.hidden = true; }, 2200);
  }
  function activeKitchen() { return state.activeKitchenId ? state.kitchens[state.activeKitchenId] : null; }
  // Fuzzy/partial dish match: returns the best saved dish for a spoken name,
  // or null if nothing is close. Scoring favours token overlap so "paneer"
  // matches "Paneer Bhurji Tiffin" and "paneer tiffin" matches it too.
  function findDish(name) {
    const k = activeKitchen(); if (!k || !k.dishes || !k.dishes.length) return null;
    const spoken = (name || '').toLowerCase().trim();
    if (!spoken) return null;
    const spokenTokens = spoken.split(/\s+/).filter(Boolean);
    let best = null; let bestScore = 0;
    k.dishes.forEach(d => {
      const dname = (d.name || '').toLowerCase().trim();
      if (!dname) return;
      const dTokens = dname.split(/\s+/).filter(Boolean);
      let score = 0;
      if (dname === spoken) score = 100;
      else if (dname.includes(spoken) || spoken.includes(dname)) score = 60;
      else {
        // token overlap: each spoken token that appears in the dish name counts
        spokenTokens.forEach(st => {
          if (dTokens.some(dt => dt === st || dt.includes(st) || st.includes(dt))) score += 15;
        });
      }
      if (score > bestScore) { bestScore = score; best = d; }
    });
    // Require at least one token match to avoid wild false positives.
    return bestScore >= 15 ? best : null;
  }
  function escapeHtml(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c])); }

  // ---------- Voice personas ----------
  function loadVoices() {
    const sel = $('#voiceSelect');
    const voices = speechSynthesis.getVoices();
    sel.innerHTML = '';
    if (!voices.length) {
      const opt = document.createElement('option'); opt.textContent = 'Default voice'; opt.value = ''; sel.appendChild(opt);
      return;
    }
    voices.forEach((v, i) => {
      const opt = document.createElement('option');
      opt.value = String(i);
      opt.textContent = v.name + (v.lang ? ' (' + v.lang + ')' : '');
      sel.appendChild(opt);
    });
    const saved = localStorage.getItem('rasoiflow_voice');
    if (saved != null) sel.value = saved;
  }
  if (speechSynthesis) {
    loadVoices();
    speechSynthesis.onvoiceschanged = loadVoices;
  }
  $('#voiceSelect').addEventListener('change', e => localStorage.setItem('rasoiflow_voice', e.target.value));

  function shortAnnounce(source) {
    // Short, non-disturbing: only the source
    const banner = $('#chimeBanner');
    banner.textContent = 'Order from ' + source;
    banner.hidden = false;
    clearTimeout(banner._t);
    banner._t = setTimeout(() => { banner.hidden = true; }, 2200);
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = 660;
      g.gain.setValueAtTime(0.0001, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.6);
      o.connect(g); g.connect(ctx.destination);
      o.start(); o.stop(ctx.currentTime + 0.65);
    } catch (_) {}
    if (speechSynthesis) {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance('One order from ' + source);
      const voices = speechSynthesis.getVoices();
      const sel = $('#voiceSelect').value;
      if (sel && voices[+sel]) u.voice = voices[+sel];
      u.rate = 1; u.pitch = 1; u.volume = 0.9;
      speechSynthesis.speak(u);
    }
  }

  // ---------- Language / script detection ----------
  function detectScript(text) {
    const t = text || '';
    if (/[\u0900-\u097F]/.test(t)) return 'devanagari';
    if (/[\u0B80-\u0BFF]/.test(t)) return 'tamil';
    if (/[\u0C00-\u0C7F]/.test(t)) return 'telugu';
    if (/[\u0A80-\u0AFF]/.test(t)) return 'gujarati';
    if (/[\u0980-\u09FF]/.test(t)) return 'bengali';
    if (/[\u0600-\u06FF]/.test(t)) return 'arabic';
    if (/[a-zA-Z]/.test(t)) return 'latin';
    return 'unknown';
  }

  // Number words (English + Hinglish) to digits
  const NUMBER_WORDS = {
    one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
    eleven: 11, twelve: 12, dozen: 12, half: 0.5,
    ek: 1, do: 2, teen: 3, char: 4, chaar: 4, paanch: 5, chh: 6, che: 6, saat: 7, aath: 8, nau: 9, das: 10
  };
  function wordToNumber(w) {
    w = w.toLowerCase();
    if (/^\d+(\.\d+)?$/.test(w)) return parseFloat(w);
    if (NUMBER_WORDS[w] != null) return NUMBER_WORDS[w];
    return null;
  }

  // ---------- Voice command parser ----------
  // Intent: 'add_dish' | 'order' | 'pack' | 'ingredients_query' | 'unknown'
  function parseCommand(rawText) {
    const text = (rawText || '').trim();
    if (!text) return { intent: 'unknown', raw: text };
    const lower = text.toLowerCase();
    const script = detectScript(text);

    // Mid-sentence correction: "3 paneer rolls... nahi actually 4 paneer rolls"
    // handled by re-parsing the final clause after "nahi actually"/"actually"
    const correctionMatch = lower.match(/(nahi actually|nahi|actually|wait)[,\s]+(.+)$/);
    const effective = correctionMatch ? correctionMatch[2] : lower;

    // Mark packed: "Priya ka order packed mark karo" / "mark packed" / "pack karo"
    if (/\b(packed|pack|packed mark|package done|done kar)\b/.test(lower) || /packed mark karo/.test(lower)) {
      // try to find a customer name
      const nameM = lower.match(/([a-z]+)\s+ka\s+order/) || lower.match(/([a-z]+)'s order/) || lower.match(/order\s+of\s+([a-z]+)/);
      return { intent: 'pack', raw: text, script, customerName: nameM ? capitalize(nameM[1]) : null };
    }

    // Ingredient total query: "Aaj total kitna paneer lagega?" / "total ingredients" / "kitna ... chahiye"
    if (/\b(total ingredients|total kitna|kitna .* lagega|kitna .* chahiye|ingredient total|total raw)\b/.test(lower)) {
      const ingM = lower.match(/(?:total kitna|kitna)\s+([a-z ]+?)(?:\s+lagega|\s+chahiye|\?|$)/);
      return { intent: 'ingredients_query', raw: text, script, ingredient: ingM ? ingM[1].trim() : null };
    }

    // Add dish: "Add dish: Dal Khichdi uses 100g rice, 50g moong dal"
    const addDishM = lower.match(/(?:add dish|naya dish|dish add|add new dish|add recipe)[:\s]+(.+)$/);
    if (addDishM) {
      const rest = addDishM[1];
      // "Dal Khichdi uses 100g rice, 50g moong dal"
      const usesM = rest.match(/^([^,]+?)\s+uses\s+(.+)$/);
      if (usesM) {
        const dishName = capitalize(usesM[1].trim());
        const ingredients = parseIngredients(usesM[2]);
        return { intent: 'add_dish', raw: text, script, dishName, ingredients };
      }
      const colonM = rest.match(/^([^,]+?)\s*[:\-]\s*(.+)$/);
      if (colonM) {
        return { intent: 'add_dish', raw: text, script, dishName: capitalize(colonM[1].trim()), ingredients: parseIngredients(colonM[2]) };
      }
      return { intent: 'add_dish', raw: text, script, dishName: capitalize(rest.split(/uses|with|ingredients/)[0].trim()), ingredients: [] };
    }

    // Order: capture qty + dish + optional note/address/time/payment
    // Patterns: "2 paneer tiffin", "priya ka phone order: 2 paneer tiffin, less spicy, powai 1 pm, payment pending"
    if (/\b(order|tiffin|roll|plate|combo|thali|ka order|place|bhejo|kar do|kar do|le lo)\b/.test(lower) || /\d+\s*[a-z]/.test(lower) || wordToNumberAny(lower)) {
      return parseOrder(text, effective, script);
    }

    return { intent: 'unknown', raw: text, script };
  }

  function wordToNumberAny(lower) {
    const words = lower.split(/\s+/);
    return words.some(w => NUMBER_WORDS[w] != null);
  }

  function parseIngredients(str) {
    // "100g rice, 50g moong dal, 3 roti"
    const parts = str.split(/,| aur | and /).map(s => s.trim()).filter(Boolean);
    const out = [];
    parts.forEach(p => {
      const m = p.match(/^(\d+(?:\.\d+)?)\s*([a-z]+)?\s+(.+)$/i);
      if (m) {
        out.push({ name: m[3].trim(), qty: parseFloat(m[1]), unit: (m[2] || 'g').toLowerCase() });
      } else {
        const m2 = p.match(/^(.+?)\s+(\d+(?:\.\d+)?)\s*([a-z]+)?$/i);
        if (m2) out.push({ name: m2[1].trim(), qty: parseFloat(m2[2]), unit: (m2[3] || 'g').toLowerCase() });
      }
    });
    return out;
  }

  function parseOrder(raw, lower, script) {
    // Extract customer name: "Priya ka phone order:" / "Priya's order" / "order from Priya"
    let customerName = '';
    const cm = lower.match(/([a-z]+)\s+ka\s+(?:phone\s+)?order/) || lower.match(/([a-z]+)'s\s+order/) || lower.match(/order\s+from\s+([a-z]+)/) || lower.match(/([a-z]+)\s+ka\s+order/);
    if (cm) customerName = capitalize(cm[1]);

    // Source detection
    let source = 'Phone';
    if (/zomato/.test(lower)) source = 'Zomato';
    else if (/swiggy/.test(lower)) source = 'Swiggy';
    else if (/whats?app|wa /.test(lower)) source = 'WhatsApp';
    else if (/phone|call/.test(lower)) source = 'Phone';

    // Items: find all "qty dishName" occurrences
    const items = [];
    const itemRegex = /(\d+|one|two|three|four|five|six|seven|eight|nine|ten|dozen|ek|do|teen|char|chaar|paanch|saat|aath|nau|das)\s+([a-z][a-z ]+?)(?=\s*,|\s+less|\s+extra|\s+spicy|\s+payment|\s+at\s+\d|\s+\d+\s*(?:am|pm)|\s+ powai|\s+address|$)/g;
    let m;
    while ((m = itemRegex.exec(lower)) !== null) {
      const qty = wordToNumber(m[1]);
      const dishName = capitalize(m[2].trim());
      if (qty && dishName) items.push({ dishName, qty, dishId: '' });
    }

    // note
    let note = '';
    const noteM = lower.match(/(less spicy|extra spicy|less oil|extra cheese|no onion|jain|less salt|sweet)/);
    if (noteM) note = noteM[1];

    // address
    let address = '';
    const addrM = lower.match(/(powai|andheri|bandra|dadar|worli|juhu|goregaon|malad|thane|navi mumbai|bkc|lower parel)/);
    if (addrM) address = capitalize(addrM[1]);

    // time
    let time = '';
    const timeM = lower.match(/(\d+\s*(?:am|pm))/);
    if (timeM) time = timeM[1].replace(/\s+/g, '');

    // payment
    let paymentStatus = 'Pending';
    if (/payment pending|cod|cash on delivery|pending/.test(lower)) paymentStatus = 'Pending';
    else if (/paid|online|upi|razorpay|prepaid/.test(lower)) paymentStatus = 'Paid';

    return { intent: 'order', raw, script, customerName, source, items, note, address, time, paymentStatus };
  }

  function capitalize(s) { return (s || '').trim().replace(/\b\w/g, c => c.toUpperCase()); }

  // ---------- Apply parsed command ----------
  async function applyCommand(parsed) {
    const k = activeKitchen();
    if (!k) { toast('Create or load a kitchen first.'); return; }

    if (parsed.intent === 'order') {
      if (!parsed.items.length) { toast('Could not detect any dishes in that order. Try “2 paneer tiffin”.'); return; }
      // Fuzzy-match each spoken dish to a saved menu item. Unmatched dishes
      // are STILL added to the order — they just carry no dishId so the order
      // card shows a friendly "new dish" tag instead of being rejected.
      parsed.items.forEach(it => {
        const d = findDish(it.dishName);
        if (d) { it.dishId = d.id; it.dishName = d.name; it.matched = true; }
        else { it.dishId = ''; it.matched = false; }
      });
      const order = {
        customerName: parsed.customerName || 'Customer',
        source: parsed.source,
        note: parsed.note,
        address: parsed.address,
        time: parsed.time,
        paymentStatus: parsed.paymentStatus,
        items: parsed.items,
        status: 'new'
      };
      await api('/api/kitchens/' + k.id + '/orders', { method: 'POST', body: JSON.stringify(order) });
      shortAnnounce(parsed.source);
      toast('Order added from ' + parsed.source);
      await refreshState();
      return;
    }

    if (parsed.intent === 'pack') {
      const order = k.orders.find(o => o.status !== 'packed' &&
        (parsed.customerName ? (o.customerName || '').toLowerCase().includes(parsed.customerName.toLowerCase()) : true));
      if (!order) { toast('No unpacked order found to mark packed.'); return; }
      await api('/api/kitchens/' + k.id + '/orders/' + order.id, { method: 'PUT', body: JSON.stringify({ status: 'packed' }) });
      toast('Order marked packed' + (parsed.customerName ? ' for ' + parsed.customerName : ''));
      await refreshState();
      return;
    }

    if (parsed.intent === 'add_dish') {
      if (!parsed.dishName) { toast('Could not detect a dish name.'); return; }
      await api('/api/kitchens/' + k.id + '/dishes', { method: 'POST', body: JSON.stringify({ name: parsed.dishName, ingredients: parsed.ingredients }) });
      toast('Dish added: ' + parsed.dishName);
      await refreshState();
      return;
    }

    if (parsed.intent === 'ingredients_query') {
      const totals = computeTotals(k);
      if (parsed.ingredient) {
        const key = parsed.ingredient.toLowerCase();
        const found = Object.keys(totals).find(n => n.toLowerCase().includes(key));
        if (found) toast('Total ' + capitalize(found) + ' needed: ' + totals[found].qty + ' ' + totals[found].unit);
        else toast('No active orders need ' + parsed.ingredient + ' right now.');
      } else {
        const lines = Object.entries(totals).map(([n, v]) => n + ': ' + v.qty + v.unit).join(', ');
        toast(lines ? 'Ingredients: ' + lines : 'No active orders.');
      }
      speakTotals(totals, parsed.ingredient);
      return;
    }

    toast('Did not understand. Try “2 paneer tiffin, less spicy, Powai 1 pm, payment pending”.');
  }

  function speakTotals(totals, ingredient) {
    if (!speechSynthesis) return;
    const entries = Object.entries(totals);
    if (!entries.length) return;
    let text;
    if (ingredient) {
      const key = ingredient.toLowerCase();
      const found = entries.find(([n]) => n.toLowerCase().includes(key));
      if (found) text = 'Total ' + found[0] + ' needed: ' + found[1].qty + ' ' + found[1].unit;
    } else {
      text = 'Total ingredients: ' + entries.map(([n, v]) => n + ' ' + v.qty + ' ' + v.unit).join(', ');
    }
    if (!text) return;
    const u = new SpeechSynthesisUtterance(text);
    const sel = $('#voiceSelect').value;
    const voices = speechSynthesis.getVoices();
    if (sel && voices[+sel]) u.voice = voices[+sel];
    speechSynthesis.speak(u);
  }

  // ---------- Ingredient totals ----------
  function computeTotals(k) {
    const totals = {};
    (k.orders || []).forEach(o => {
      if (o.status === 'packed') return;
      (o.items || []).forEach(it => {
        const dish = k.dishes.find(d => d.id === it.dishId) || k.dishes.find(d => d.name === it.dishName);
        if (!dish) return;
        (dish.ingredients || []).forEach(ing => {
          const key = (ing.name || '').toLowerCase();
          if (!totals[key]) totals[key] = { name: ing.name, qty: 0, unit: ing.unit || 'g' };
          totals[key].qty += (ing.qty || 0) * (it.qty || 1);
        });
      });
    });
    return totals;
  }

  // ---------- Render ----------
  function render() {
    renderKitchenSelect();
    renderKitchenName();
    renderTotals();
    renderOrders();
    renderDishes();
  }

  function renderKitchenSelect() {
    const sel = $('#kitchenSelect');
    const ks = Object.values(state.kitchens);
    sel.innerHTML = '';
    if (!ks.length) {
      const opt = document.createElement('option'); opt.textContent = 'No kitchen yet'; opt.value = ''; sel.appendChild(opt);
      return;
    }
    ks.forEach(k => {
      const opt = document.createElement('option'); opt.value = k.id; opt.textContent = k.name;
      if (k.id === state.activeKitchenId) opt.selected = true;
      sel.appendChild(opt);
    });
  }
  function renderKitchenName() {
    const k = activeKitchen();
    $('#activeKitchenName').textContent = k ? k.name : 'No kitchen selected';
  }

  function renderTotals() {
    const k = activeKitchen();
    const box = $('#totalsList');
    if (!k) { box.innerHTML = '<div class="muted">No kitchen selected.</div>'; return; }
    const totals = computeTotals(k);
    const entries = Object.entries(totals);
    if (!entries.length) { box.innerHTML = '<div class="muted">No active orders yet.</div>'; return; }
    box.innerHTML = entries.map(([key, v]) =>
      '<div class="total-pill"><div class="name">' + escapeHtml(v.name) + '</div><div class="qty">' + v.qty + ' ' + escapeHtml(v.unit) + '</div></div>'
    ).join('');
  }

  function renderOrders() {
    const k = activeKitchen();
    const box = $('#ordersList');
    if (!k) { box.innerHTML = '<div class="empty">No kitchen selected. Create or load one above.</div>'; return; }
    let orders = k.orders || [];
    if (currentFilter !== 'all') orders = orders.filter(o => o.status === currentFilter);
    if (!orders.length) { box.innerHTML = '<div class="empty">No orders here yet. Simulate one above or speak an order.</div>'; return; }
    box.innerHTML = orders.map(o => orderCardHtml(o, k)).join('');
  }

  function orderCardHtml(o, k) {
    const srcClass = 'src-' + (o.source || 'phone').toLowerCase();
    const badgeClass = 'badge-' + (o.source || 'phone').toLowerCase();
    const itemsHtml = (o.items || []).map(it =>
      '<div class="order-item-line"><span>' + escapeHtml(it.qty) + ' × ' + escapeHtml(it.dishName) + '</span>' +
      (it.dishId ? '' : '<span class="new-dish-tag" title="Not in your menu yet — add it under Menu & Ingredients to track raw materials">New dish — add ingredients to track raw materials</span>') + '</div>'
    ).join('');
    const payClass = (o.paymentStatus || '').toLowerCase() === 'paid' ? 'pay-paid' : 'pay-pending';
    const isWhatsApp = /whats?app/i.test(o.source || '');
    return '<div class="order-card ' + srcClass + (o.status === 'packed' ? ' packed' : '') + '">' +
      '<div class="order-top"><div class="order-meta">' +
        '<span class="source-badge ' + badgeClass + '">' + escapeHtml(o.source || 'Phone') + '</span>' +
        '<span class="order-customer">' + escapeHtml(o.customerName || 'Customer') + '</span>' +
        '<span class="status-tag status-' + escapeHtml(o.status) + '">' + escapeHtml(o.status) + '</span>' +
      '</div></div>' +
      '<div class="order-items">' + (itemsHtml || '<span class="muted">No items</span>') + '</div>' +
      (o.note ? '<div class="order-note">Note: ' + escapeHtml(o.note) + '</div>' : '') +
      '<div class="order-extra">' +
        (o.address ? '<span>📍 ' + escapeHtml(o.address) + '</span>' : '') +
        (o.time ? '<span>🕒 ' + escapeHtml(o.time) + '</span>' : '') +
        '<span class="' + payClass + '">Payment: ' + escapeHtml(o.paymentStatus || 'Pending') + '</span>' +
      '</div>' +
      '<div class="order-actions">' +
        (o.status !== 'packed' ? '<button class="btn btn-ghost btn-sm" data-act="pack" data-id="' + o.id + '">Mark packed</button>' : '') +
        (isWhatsApp || /phone/i.test(o.source || '') ? '<button class="btn btn-secondary btn-sm" data-act="receipt" data-id="' + o.id + '">WhatsApp Receipt</button>' : '') +
        '<button class="btn btn-ghost btn-sm" data-act="togglepay" data-id="' + o.id + '">Toggle payment</button>' +
        '<button class="btn btn-ghost btn-sm" data-act="delorder" data-id="' + o.id + '">Delete</button>' +
      '</div>' +
    '</div>';
  }

  function renderDishes() {
    const k = activeKitchen();
    const box = $('#dishesList');
    if (!k) { box.innerHTML = '<div class="empty">No kitchen selected.</div>'; return; }
    const dishes = k.dishes || [];
    if (!dishes.length) { box.innerHTML = '<div class="empty">No dishes yet. Add one with “+ Add Dish” or by voice: “Add dish: Dal Khichdi uses 100g rice, 50g moong dal”.</div>'; return; }
    box.innerHTML = dishes.map(d =>
      '<div class="dish-card"><div class="dish-card-head"><span class="dish-name">' + escapeHtml(d.name) + '</span>' +
      '<div style="display:flex;gap:6px">' +
        '<button class="btn btn-ghost btn-sm" data-act="editdish" data-id="' + d.id + '">Edit</button>' +
        '<button class="btn btn-ghost btn-sm" data-act="deldish" data-id="' + d.id + '">Delete</button>' +
      '</div></div>' +
      '<div class="dish-ingredients">' + (d.ingredients || []).map(i => '<span class="ing-chip">' + escapeHtml(i.qty) + escapeHtml(i.unit) + ' ' + escapeHtml(i.name) + '</span>').join('') + '</div>' +
      '</div>'
    ).join('');
  }

  // ---------- Events ----------
  $('#kitchenSelect').addEventListener('change', async e => {
    if (!e.target.value) return;
    await api('/api/kitchens/' + e.target.value + '/activate', { method: 'POST' });
    await refreshState();
  });

  $('#newKitchenBtn').addEventListener('click', () => openModal('kitchenModal'));
  $('#loadSampleBtn').addEventListener('click', async () => {
    await api('/api/kitchens/sample', { method: 'POST' });
    closeModal('kitchenModal');
    toast('Sample kitchen loaded.');
    await refreshState();
  });
  $('#createKitchenBtn').addEventListener('click', async () => {
    const name = $('#newKitchenName').value.trim();
    if (!name) { toast('Enter a kitchen name.'); return; }
    await api('/api/kitchens', { method: 'POST', body: JSON.stringify({ name }) });
    $('#newKitchenName').value = '';
    closeModal('kitchenModal');
    toast('Kitchen created.');
    await refreshState();
  });

  // Filter chips
  $$('.chip').forEach(c => c.addEventListener('click', () => {
    $$('.chip').forEach(x => x.classList.remove('active'));
    c.classList.add('active');
    currentFilter = c.dataset.filter;
    renderOrders();
  }));

  // Delegated clicks
  document.addEventListener('click', async (e) => {
    const t = e.target.closest('[data-act]');
    if (!t) return;
    const k = activeKitchen(); if (!k) return;
    const id = t.dataset.id;
    const act = t.dataset.act;

    if (act === 'pack') {
      await api('/api/kitchens/' + k.id + '/orders/' + id, { method: 'PUT', body: JSON.stringify({ status: 'packed' }) });
      toast('Order packed.'); await refreshState();
    } else if (act === 'togglepay') {
      const o = k.orders.find(x => x.id === id);
      const next = (o.paymentStatus || '').toLowerCase() === 'paid' ? 'Pending' : 'Paid';
      await api('/api/kitchens/' + k.id + '/orders/' + id, { method: 'PUT', body: JSON.stringify({ paymentStatus: next }) });
      toast('Payment: ' + next); await refreshState();
    } else if (act === 'delorder') {
      await api('/api/kitchens/' + k.id + '/orders/' + id, { method: 'DELETE' });
      await refreshState();
    } else if (act === 'receipt') {
      const o = k.orders.find(x => x.id === id);
      showReceipt(o, k);
    } else if (act === 'deldish') {
      await api('/api/kitchens/' + k.id + '/dishes/' + id, { method: 'DELETE' });
      await refreshState();
    } else if (act === 'editdish') {
      const d = k.dishes.find(x => x.id === id);
      openDishModal(d);
    }
  });

  // Modal close
  document.addEventListener('click', e => {
    const c = e.target.closest('[data-close]');
    if (c) closeModal(c.dataset.close);
  });

  function openModal(id) { $('#' + id).hidden = false; }
  function closeModal(id) { $('#' + id).hidden = true; }

  // ---------- Dish modal ----------
  $('#addDishBtn').addEventListener('click', () => openDishModal(null));
  $('#addIngredientRow').addEventListener('click', () => addIngredientRow());
  $('#saveDishBtn').addEventListener('click', async () => {
    const k = activeKitchen(); if (!k) { toast('No kitchen selected.'); return; }
    const name = $('#dishName').value.trim();
    if (!name) { toast('Enter a dish name.'); return; }
    const ingredients = $$('#ingredientRows .ingredient-row').map(r => ({
      name: r.querySelector('[name="ingName"]').value.trim(),
      qty: parseFloat(r.querySelector('[name="ingQty"]').value) || 0,
      unit: r.querySelector('[name="ingUnit"]').value.trim() || 'g'
    })).filter(i => i.name);
    const body = { name, ingredients };
    if (editingDishId) {
      await api('/api/kitchens/' + k.id + '/dishes/' + editingDishId, { method: 'PUT', body: JSON.stringify(body) });
      toast('Dish updated.');
    } else {
      await api('/api/kitchens/' + k.id + '/dishes', { method: 'POST', body: JSON.stringify(body) });
      toast('Dish added.');
    }
    closeModal('dishModal');
    await refreshState();
  });

  function openDishModal(dish) {
    editingDishId = dish ? dish.id : null;
    $('#dishModalTitle').textContent = dish ? 'Edit Dish' : 'Add Dish';
    $('#dishName').value = dish ? dish.name : '';
    const rows = $('#ingredientRows'); rows.innerHTML = '';
    if (dish && dish.ingredients.length) {
      dish.ingredients.forEach(i => addIngredientRow(i));
    } else {
      addIngredientRow();
    }
    openModal('dishModal');
  }
  function addIngredientRow(data) {
    const row = document.createElement('div'); row.className = 'ingredient-row';
    row.innerHTML = '<input name="ingName" type="text" placeholder="Ingredient" />' +
      '<input name="ingQty" type="number" placeholder="Qty" />' +
      '<input name="ingUnit" type="text" placeholder="unit" />' +
      '<button class="row-del" type="button">&times;</button>';
    if (data) {
      row.querySelector('[name="ingName"]').value = data.name || '';
      row.querySelector('[name="ingQty"]').value = data.qty || '';
      row.querySelector('[name="ingUnit"]').value = data.unit || 'g';
    }
    row.querySelector('.row-del').addEventListener('click', () => row.remove());
    $('#ingredientRows').appendChild(row);
  }

  // ---------- Simulate incoming orders ----------
  $$('.sim-btn').forEach(btn => btn.addEventListener('click', () => simulateOrder(btn.dataset.source)));

  async function simulateOrder(source) {
    const k = activeKitchen();
    if (!k) { toast('Create or load a kitchen first.'); return; }
    const dishes = k.dishes || [];
    const pick = dishes.length ? dishes[Math.floor(Math.random() * dishes.length)] : null;
    const qty = 1 + Math.floor(Math.random() * 3);
    const names = ['Priya', 'Rahul', 'Anjali', 'Vikram', 'Sunita', 'Arjun', 'Meera'];
    const customer = names[Math.floor(Math.random() * names.length)];
    const order = {
      customerName: customer,
      source: source,
      items: pick ? [{ dishId: pick.id, dishName: pick.name, qty }] : [{ dishId: '', dishName: 'Generic Tiffin', qty }],
      note: Math.random() > 0.6 ? 'less spicy' : '',
      address: Math.random() > 0.5 ? 'Powai' : '',
      time: (1 + Math.floor(Math.random() * 3)) + (Math.random() > 0.5 ? 'pm' : 'pm'),
      paymentStatus: Math.random() > 0.5 ? 'Pending' : 'Paid',
      status: 'new'
    };
    await api('/api/kitchens/' + k.id + '/orders', { method: 'POST', body: JSON.stringify(order) });
    shortAnnounce(source);
    toast('Incoming ' + source + ' order from ' + customer);
    await refreshState();
  }

  // ---------- WhatsApp receipt ----------
  function showReceipt(o, k) {
    const lines = [];
    lines.push('*' + (k ? k.name : 'Our Kitchen') + '*');
    lines.push('Order confirmation ✔');
    lines.push('');
    lines.push('Customer: ' + (o.customerName || 'Customer'));
    lines.push('Source: ' + (o.source || 'Phone'));
    lines.push('');
    lines.push('Items:');
    (o.items || []).forEach(it => lines.push('• ' + it.qty + ' × ' + it.dishName));
    lines.push('');
    if (o.note) lines.push('Note: ' + o.note);
    if (o.address) lines.push('Address: ' + o.address);
    if (o.time) lines.push('Delivery: ' + o.time);
    lines.push('Payment: ' + (o.paymentStatus || 'Pending'));
    lines.push('');
    lines.push('Thank you for your order! 🙏');
    const text = lines.join('\n');
    $('#receiptText').value = text;
    $('#waShareBtn').href = 'https://wa.me/?text=' + encodeURIComponent(text);
    openModal('receiptModal');
  }
  $('#copyReceiptBtn').addEventListener('click', () => {
    const t = $('#receiptText'); t.select();
    try { document.execCommand('copy'); toast('Receipt copied.'); }
    catch (_) { toast('Copy failed — select and copy manually.'); }
  });

  // ---------- Voice input ----------
  const voiceInput = $('#voiceInput');
  const micBtn = $('#micBtn');
  const voiceStatus = $('#voiceStatus');
  const audioLevel = $('#audioLevel');
  const levelBars = $('#audioLevel span');

  // Re-focus the voice bar so Wispr Flow can keep dictating hands-free.
  // Called after every order is added and on various focus-loss events.
  function refocusVoiceBar() {
    // Don't steal focus while a modal is open or a text field inside a modal is focused.
    const anyModalOpen = $('.modal').some(m => !m.hidden);
    if (anyModalOpen) return;
    const ae = document.activeElement;
    // Don't yank focus from another input the user is actively typing into.
    if (ae && ae !== voiceInput && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA') && ae.value) return;
    try { voiceInput.focus({ preventScroll: true }); } catch (_) { voiceInput.focus(); }
  }

  function scheduleAutoSubmit() {
    clearTimeout(submitTimer);
    voiceStatus.textContent = 'auto-send in 1.2s…';
    submitTimer = setTimeout(() => {
      voiceStatus.textContent = '';
      submitVoiceText();
    }, 1200);
  }

  function submitVoiceText() {
    clearTimeout(submitTimer);
    const text = voiceInput.value.trim();
    if (!text) { refocusVoiceBar(); return; }
    const parsed = parseCommand(text);
    voiceInput.value = '';
    voiceStatus.textContent = '';
    applyCommand(parsed).finally(refocusVoiceBar);
  }

  // Listen to input, change, AND keydown so dictation tools that fire
  // synthetic events (or only 'change' on blur) are all caught.
  voiceInput.addEventListener('input', scheduleAutoSubmit);
  voiceInput.addEventListener('change', scheduleAutoSubmit);
  voiceInput.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); submitVoiceText(); }
  });
  // Re-focus if the bar ever loses focus to the body (e.g. after a toast click).
  voiceInput.addEventListener('blur', () => {
    setTimeout(() => {
      const ae = document.activeElement;
      if (!ae || ae === document.body) refocusVoiceBar();
    }, 200);
  });
  $('#submitVoice').addEventListener('click', submitVoiceText);

  // ---------- Audio level visualizer ----------
  let audioCtx = null;
  let analyser = null;
  let mediaStream = null;
  let levelRAF = 0;

  function startLevelVisualizer(stream) {
    stopLevelVisualizer();
    mediaStream = stream;
    try {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const source = audioCtx.createMediaStreamSource(stream);
      analyser = audioCtx.createAnalyser();
      analyser.fftSize = 64;
      analyser.smoothingTimeConstant = 0.7;
      source.connect(analyser);
      audioLevel.classList.add('active');
      const data = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
        if (!analyser) return;
        analyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) sum += data[i];
        const avg = sum / data.length / 255; // 0..1
        const segs = levelBars.length;
        const lit = Math.round(avg * segs * 1.8);
        levelBars.forEach((bar, i) => {
          const on = i < lit;
          bar.style.transform = on ? 'scaleY(' + (0.5 + Math.min(1, (lit - i) / 3)) + ')' : 'scaleY(0.25)';
        });
        if (avg > 0.45) audioLevel.classList.add('peak'); else audioLevel.classList.remove('peak');
        levelRAF = requestAnimationFrame(tick);
      };
      tick();
    } catch (e) {
      // Visualizer is a nice-to-have; fall back to a CSS pulse only.
      audioLevel.classList.add('active');
    }
  }

  function stopLevelVisualizer() {
    cancelAnimationFrame(levelRAF);
    levelRAF = 0;
    audioLevel.classList.remove('active', 'peak');
    levelBars.forEach(bar => { bar.style.transform = 'scaleY(0.25)'; });
    if (mediaStream) { mediaStream.getTracks().forEach(t => t.stop()); mediaStream = null; }
    if (audioCtx) { try { audioCtx.close(); } catch (_) {} audioCtx = null; }
    analyser = null;
  }

  // ---------- Continuous mic via SpeechRecognition ----------
  // Keep a separate getUserMedia stream purely for the visualizer so the user
  // gets a live audio-level indicator even though SpeechRecognition owns the
  // actual transcription. We request the mic once on first toggle.
  async function ensureMicStream() {
    if (mediaStream) return mediaStream;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return null;
    try {
      mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      return mediaStream;
    } catch (e) {
      return null;
    }
  }

  micBtn.addEventListener('click', toggleMic);

  function setMicState(cls) {
    micBtn.classList.remove('listening', 'denied', 'idle-busy');
    if (cls) micBtn.classList.add(cls);
  }

  function micError(message) {
    setMicState('denied');
    voiceStatus.textContent = message;
    stopLevelVisualizer();
    toast(message);
    setTimeout(() => { if (!continuous) voiceStatus.textContent = ''; }, 3000);
  }

  async function toggleMic() {
    if (continuous) {
      stopMic();
      return;
    }
    if (!SR) {
      const msg = IN_IFRAME
        ? 'Preview iframe blocks browser mic — use Wispr Flow directly in the voice bar above (auto-submits!) or open in a full browser tab.'
        : 'Voice recognition not supported in this browser. Type into the bar instead — Wispr Flow dictation still works.';
      toast(msg);
      refocusVoiceBar();
      return;
    }
    // Start SpeechRecognition FIRST — it manages its own microphone permission
    // separately from getUserMedia. In sandboxed preview iframes getUserMedia is
    // often blocked, but SpeechRecognition can still work, so we must not gate it.
    setMicState('idle-busy');
    voiceStatus.textContent = 'Starting microphone…';

    let createdRecognition = null;
    try {
      createdRecognition = new SR();
    } catch (e) {
      micError('SpeechRecognition unavailable in this browser.');
      return;
    }
    createdRecognition.continuous = true;
    createdRecognition.interimResults = true;
    // Some browsers reject an empty lang; pick the user's locale as a neutral default.
    // Wispr Flow overrides the actual transcription language regardless.
    createdRecognition.lang = (navigator.language && navigator.language.length >= 2) ? navigator.language : 'en-IN';

    continuous = true;
    recognition = createdRecognition;
    setMicState('listening');
    voiceStatus.textContent = 'listening…';

    // Best-effort audio-level visualizer. If getUserMedia is blocked (common in
    // preview iframes), just skip it — the mic still works without the bars.
    ensureMicStream().then(stream => {
      if (stream && continuous) startLevelVisualizer(stream);
    }).catch(() => {});

    let baseText = '';
    createdRecognition.onresult = (ev) => {
      let interim = '';
      let finalChunk = '';
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const res = ev.results[i];
        if (!res) continue;
        const alt = res[0];
        const transcript = alt && typeof alt.transcript === 'string' ? alt.transcript : '';
        if (res.isFinal) finalChunk += transcript;
        else interim += transcript;
      }
      if (finalChunk) {
        const clean = finalChunk.trim();
        if (clean) {
          baseText += (baseText ? ' ' : '') + clean;
          voiceInput.value = baseText;
          scheduleAutoSubmit();
          // After auto-submit clears the box, reset the running base text.
          setTimeout(() => { baseText = voiceInput.value; }, 1300);
        }
      } else if (interim) {
        voiceInput.value = (baseText ? baseText + ' ' : '') + interim.trim();
      }
    };
    createdRecognition.onerror = (e) => {
      const err = e && e.error ? e.error : 'unknown';
      if (err === 'not-allowed' || err === 'service-not-allowed') {
        continuous = false;
        micError(IN_IFRAME ? IFRAME_MIC_HINT : 'Microphone permission denied. Allow access in your browser, then retry.');
      } else if (err === 'no-speech') {
        // benign in continuous mode — just keep listening
        voiceStatus.textContent = 'listening (no speech yet)…';
      } else if (err === 'audio-capture') {
        continuous = false;
        micError('No microphone found. Connect a mic and retry.');
      } else if (err === 'network') {
        voiceStatus.textContent = 'network error — will retry…';
      } else {
        voiceStatus.textContent = 'mic error: ' + err;
      }
    };
    createdRecognition.onend = () => {
      if (continuous && recognition === createdRecognition) {
        // Restart recognition automatically (Chrome stops it periodically).
        try { createdRecognition.start(); } catch (_) {}
      } else if (!continuous) {
        setMicState(null);
        voiceStatus.textContent = '';
        stopLevelVisualizer();
      }
    };
    try {
      createdRecognition.start();
    } catch (e) {
      // If it's already started, that's fine; otherwise surface the error.
      continuous = false;
      recognition = null;
      micError('Could not start microphone. Try again.');
    }
  }

  function stopMic() {
    continuous = false;
    setMicState(null);
    voiceStatus.textContent = '';
    if (recognition) {
      recognition.onend = null; // prevent auto-restart
      try { recognition.stop(); } catch (_) {}
      recognition = null;
    }
    stopLevelVisualizer();
    refocusVoiceBar();
  }

  // ---------- Init ----------
  // Auto-focus the voice bar for hands-free dictation on load and keep it
  // focused at all times so Wispr Flow can dictate with zero clicks. We re-focus
  // on window focus, when returning to the tab, and on a gentle interval.
  setTimeout(refocusVoiceBar, 300);
  window.addEventListener('focus', refocusVoiceBar);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(refocusVoiceBar, 150); });
  // Periodic safety net: re-focus the voice bar every few seconds unless the
  // user is actively in a modal or another text field with content.
  setInterval(refocusVoiceBar, 4000);
  // Some browsers pause SpeechSynthesis/AudioContext until a user gesture;
  // unlock the audio context on first interaction.
  document.addEventListener('pointerdown', function unlock() {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === 'suspended') ctx.resume();
    } catch (_) {}
    document.removeEventListener('pointerdown', unlock);
  }, { once: true });

  refreshState().then(() => {
    if (!Object.keys(state.kitchens).length) openModal('kitchenModal');
  });
})();
