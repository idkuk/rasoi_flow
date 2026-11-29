const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'rasoiflow.json');

app.use(express.json({ limit: '2mb' }));
app.use(express.static(path.join(__dirname, 'public')));

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

function defaultData() {
  return { kitchens: {}, activeKitchenId: null };
}

function loadData() {
  try {
    if (!fs.existsSync(DATA_FILE)) {
      fs.writeFileSync(DATA_FILE, JSON.stringify(defaultData(), null, 2));
      return defaultData();
    }
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return defaultData();
    if (!parsed.kitchens) parsed.kitchens = {};
    if (!parsed.activeKitchenId) parsed.activeKitchenId = null;
    return parsed;
  } catch (e) {
    console.error('Failed to load data, resetting:', e.message);
    const fresh = defaultData();
    try { fs.writeFileSync(DATA_FILE, JSON.stringify(fresh, null, 2)); } catch (_) {}
    return fresh;
  }
}

function saveData(data) {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
  } catch (e) {
    console.error('Failed to save data:', e.message);
  }
}

function uid(prefix) {
  return (prefix || 'id') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function sampleKitchen() {
  const kid = uid('k');
  return {
    id: kid,
    name: 'Maa\u2019s Tiffin Kitchen',
    createdAt: Date.now(),
    dishes: [
      {
        id: uid('d'),
        name: 'Paneer Tiffin',
        ingredients: [
          { name: 'Paneer', qty: 150, unit: 'g' },
          { name: 'Roti', qty: 3, unit: 'pcs' },
          { name: 'Dal', qty: 100, unit: 'g' }
        ]
      },
      {
        id: uid('d'),
        name: 'Dal Khichdi',
        ingredients: [
          { name: 'Rice', qty: 100, unit: 'g' },
          { name: 'Moong Dal', qty: 50, unit: 'g' },
          { name: 'Ghee', qty: 10, unit: 'g' }
        ]
      },
      {
        id: uid('d'),
        name: 'Paneer Roll',
        ingredients: [
          { name: 'Paneer', qty: 80, unit: 'g' },
          { name: 'Roti', qty: 1, unit: 'pcs' },
          { name: 'Onion', qty: 30, unit: 'g' }
        ]
      }
    ],
    orders: []
  };
}

// ---- Routes ----

app.get('/api/state', (req, res) => {
  res.json(loadData());
});

app.post('/api/kitchens', (req, res) => {
  const data = loadData();
  const name = (req.body && req.body.name ? String(req.body.name).trim() : '') || 'New Cloud Kitchen';
  const kid = uid('k');
  const kitchen = { id: kid, name, createdAt: Date.now(), dishes: [], orders: [] };
  data.kitchens[kid] = kitchen;
  if (!data.activeKitchenId) data.activeKitchenId = kid;
  saveData(data);
  res.json(kitchen);
});

app.post('/api/kitchens/sample', (req, res) => {
  const data = loadData();
  const kitchen = sampleKitchen();
  data.kitchens[kitchen.id] = kitchen;
  data.activeKitchenId = kitchen.id;
  saveData(data);
  res.json(kitchen);
});

app.post('/api/kitchens/:id/activate', (req, res) => {
  const data = loadData();
  if (!data.kitchens[req.params.id]) return res.status(404).json({ error: 'Kitchen not found' });
  data.activeKitchenId = req.params.id;
  saveData(data);
  res.json({ ok: true });
});

app.delete('/api/kitchens/:id', (req, res) => {
  const data = loadData();
  delete data.kitchens[req.params.id];
  if (data.activeKitchenId === req.params.id) {
    data.activeKitchenId = Object.keys(data.kitchens)[0] || null;
  }
  saveData(data);
  res.json({ ok: true });
});

app.put('/api/kitchens/:id', (req, res) => {
  const data = loadData();
  const k = data.kitchens[req.params.id];
  if (!k) return res.status(404).json({ error: 'Kitchen not found' });
  if (req.body && req.body.name) k.name = String(req.body.name).trim() || k.name;
  saveData(data);
  res.json(k);
});

// Dishes
app.post('/api/kitchens/:id/dishes', (req, res) => {
  const data = loadData();
  const k = data.kitchens[req.params.id];
  if (!k) return res.status(404).json({ error: 'Kitchen not found' });
  const name = (req.body && req.body.name ? String(req.body.name).trim() : '') || 'Untitled Dish';
  const ingredients = Array.isArray(req.body && req.body.ingredients) ? req.body.ingredients : [];
  const dish = { id: uid('d'), name, ingredients: ingredients.map(i => ({
    name: String(i.name || '').trim(),
    qty: Number(i.qty) || 0,
    unit: String(i.unit || 'g').trim()
  })).filter(i => i.name) };
  k.dishes.push(dish);
  saveData(data);
  res.json(dish);
});

app.put('/api/kitchens/:id/dishes/:dishId', (req, res) => {
  const data = loadData();
  const k = data.kitchens[req.params.id];
  if (!k) return res.status(404).json({ error: 'Kitchen not found' });
  const dish = k.dishes.find(d => d.id === req.params.dishId);
  if (!dish) return res.status(404).json({ error: 'Dish not found' });
  if (req.body && req.body.name) dish.name = String(req.body.name).trim();
  if (req.body && Array.isArray(req.body.ingredients)) {
    dish.ingredients = req.body.ingredients.map(i => ({
      name: String(i.name || '').trim(),
      qty: Number(i.qty) || 0,
      unit: String(i.unit || 'g').trim()
    })).filter(i => i.name);
  }
  saveData(data);
  res.json(dish);
});

app.delete('/api/kitchens/:id/dishes/:dishId', (req, res) => {
  const data = loadData();
  const k = data.kitchens[req.params.id];
  if (!k) return res.status(404).json({ error: 'Kitchen not found' });
  k.dishes = k.dishes.filter(d => d.id !== req.params.dishId);
  saveData(data);
  res.json({ ok: true });
});

// Orders
app.post('/api/kitchens/:id/orders', (req, res) => {
  const data = loadData();
  const k = data.kitchens[req.params.id];
  if (!k) return res.status(404).json({ error: 'Kitchen not found' });
  const body = req.body || {};
  const items = Array.isArray(body.items) ? body.items : [];
  const order = {
    id: uid('o'),
    customerName: String(body.customerName || '').trim(),
    source: String(body.source || 'Phone').trim(),
    note: String(body.note || '').trim(),
    address: String(body.address || '').trim(),
    time: String(body.time || '').trim(),
    paymentStatus: String(body.paymentStatus || 'Pending').trim(),
    items: items.map(it => ({
      dishId: String(it.dishId || ''),
      dishName: String(it.dishName || '').trim(),
      qty: Number(it.qty) || 1
    })),
    status: String(body.status || 'new').trim(),
    createdAt: Date.now()
  };
  k.orders.unshift(order);
  saveData(data);
  res.json(order);
});

app.put('/api/kitchens/:id/orders/:orderId', (req, res) => {
  const data = loadData();
  const k = data.kitchens[req.params.id];
  if (!k) return res.status(404).json({ error: 'Kitchen not found' });
  const order = k.orders.find(o => o.id === req.params.orderId);
  if (!order) return res.status(404).json({ error: 'Order not found' });
  const b = req.body || {};
  if (b.status) order.status = String(b.status);
  if (b.paymentStatus) order.paymentStatus = String(b.paymentStatus);
  if (typeof b.note === 'string') order.note = b.note;
  if (typeof b.customerName === 'string') order.customerName = b.customerName;
  if (typeof b.address === 'string') order.address = b.address;
  if (typeof b.time === 'string') order.time = b.time;
  if (Array.isArray(b.items)) {
    order.items = b.items.map(it => ({
      dishId: String(it.dishId || ''),
      dishName: String(it.dishName || '').trim(),
      qty: Number(it.qty) || 1
    }));
  }
  saveData(data);
  res.json(order);
});

app.delete('/api/kitchens/:id/orders/:orderId', (req, res) => {
  const data = loadData();
  const k = data.kitchens[req.params.id];
  if (!k) return res.status(404).json({ error: 'Kitchen not found' });
  k.orders = k.orders.filter(o => o.id !== req.params.orderId);
  saveData(data);
  res.json({ ok: true });
});

// Save entire state (used by bulk voice-parsed operations)
app.post('/api/state', (req, res) => {
  const incoming = req.body;
  if (!incoming || typeof incoming !== 'object') return res.status(400).json({ error: 'Invalid state' });
  const data = loadData();
  if (incoming.activeKitchenId) data.activeKitchenId = String(incoming.activeKitchenId);
  if (incoming.kitchens && typeof incoming.kitchens === 'object') {
    data.kitchens = incoming.kitchens;
  }
  saveData(data);
  res.json({ ok: true });
});

// ---------- Server-side voice command parsing ----------
// Normalize Indic numerals (Devanagari, Gujarati, Bengali, Tamil) to ASCII digits.
function normalizeDigits(str) {
  return String(str || '')
    .replace(/[\u0966-\u096F]/g, c => String(c.charCodeAt(0) - 0x0966))
    .replace(/[\u0AE6-\u0AEF]/g, c => String(c.charCodeAt(0) - 0x0AE6))
    .replace(/[\u09E6-\u09EF]/g, c => String(c.charCodeAt(0) - 0x09E6))
    .replace(/[\u0BE6-\u0BEF]/g, c => String(c.charCodeAt(0) - 0x0BE6));
}

// Singular/plural normalization so "tiffins" -> "tiffin", "dishes" -> "dish", "curries" -> "curry".
function normalizeToken(w) {
  w = String(w || '').toLowerCase().trim().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
  if (!w) return '';
  if (w.length > 4 && w.endsWith('ies')) return w.slice(0, -3) + 'y';
  if (w.length > 3 && !/(ss|us|is)$/.test(w)) {
    if (w.endsWith('es') && /(sh|ch|x|z|s|o)es$/.test(w)) return w.slice(0, -2);
    if (w.endsWith('s')) return w.slice(0, -1);
  }
  return w;
}

// Case-insensitive fuzzy/partial dish matching against the active kitchen's saved menu.
// Speaking "2 paneer tiffin" or "2 paneer tiffins" matches "Paneer Bhurji Tiffin".
function fuzzyFindDish(dishes, spokenName) {
  const spoken = String(spokenName || '').toLowerCase().trim();
  if (!spoken || !dishes || !dishes.length) return null;
  const spokenTokens = spoken.split(/\s+/).map(normalizeToken).filter(Boolean);
  if (!spokenTokens.length) return null;
  const normSpoken = spokenTokens.join(' ');
  let best = null;
  let bestScore = 0;

  dishes.forEach(d => {
    const dname = String(d.name || '').toLowerCase().trim();
    if (!dname) return;
    const dTokens = dname.split(/\s+/).map(normalizeToken).filter(Boolean);
    const normDname = dTokens.join(' ');
    let score = 0;

    if (dname === spoken || normDname === normSpoken) {
      score = 100;
    } else if (normDname.includes(normSpoken) || normSpoken.includes(normDname)) {
      score = 80 - Math.abs(dTokens.length - spokenTokens.length) * 3;
    } else {
      let matched = 0;
      spokenTokens.forEach(st => {
        if (dTokens.some(dt => dt === st || (st.length >= 4 && dt.startsWith(st)) || (dt.length >= 4 && st.startsWith(dt)))) {
          matched += 1;
        }
      });
      const minMatched = spokenTokens.length <= 2 ? spokenTokens.length : Math.ceil(spokenTokens.length * 0.6);
      if (matched >= minMatched && matched > 0) {
        score = Math.round((matched / spokenTokens.length) * 50) + matched * 10 - Math.abs(dTokens.length - spokenTokens.length) * 2;
      }
    }

    if (score > bestScore) {
      bestScore = score;
      best = d;
    }
  });

  return bestScore >= 30 ? best : null;
}

// POST /api/voice-command
// Body: { kitchenId, text } -> parses the spoken text server-side, applies the
// action (create order / add dish / mark packed / ingredient query), and returns
// a structured result. NEVER rejects an order because a dish is not on the menu.
app.post('/api/voice-command', (req, res) => {
  const body = req.body || {};
  const data = loadData();
  const kitchenId = String(body.kitchenId || data.activeKitchenId || '');
  const kitchen = data.kitchens[kitchenId];
  if (!kitchen) return res.status(404).json({ error: 'Kitchen not found' });

  const text = normalizeDigits(String(body.text || '').trim());
  if (!text) return res.json({ intent: 'empty' });
  const lower = text.toLowerCase();

  const NUMBER_WORDS = {
    one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,
    eleven:11,twelve:12,dozen:12,half:0.5,
    ek:1,do:2,teen:3,char:4,chaar:4,paanch:5,panch:5,chh:6,che:6,cheh:6,chhah:6,saat:7,sat:7,aath:8,ath:8,nau:9,das:10,
    'एक':1,'दो':2,'दोन':2,'तीन':3,'चार':4,'पांच':5,'पाँच':5,'छह':6,'छ':6,'सहा':6,'सात':7,'आठ':8,'नौ':9,'नऊ':9,'दस':10,'दहा':10,
    'એક':1,'બે':2,'ત્રણ':3,'ચાર':4,'પાંચ':5,
    'এক':1,'দুই':2,'তিন':3,'চার':4,'পাঁচ':5,
    'ஒன்று':1,'இரண்டு':2,'மூன்று':3,'நான்கு':4,'ஐந்து':5
  };
  const NUMBER_WORD_KEYS = Object.keys(NUMBER_WORDS).sort((a, b) => b.length - a.length);
  const NUM_PATTERN = '(?:\\d+(?:\\.\\d+)?|' + NUMBER_WORD_KEYS.map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')';

  function wordToNumber(w) {
    w = String(w || '').toLowerCase().trim();
    if (/^\d+(\.\d+)?$/.test(w)) return parseFloat(w);
    return NUMBER_WORDS[w] != null ? NUMBER_WORDS[w] : null;
  }
  function formatDishName(s) {
    const clean = String(s || '').trim().replace(/\s+/g, ' ');
    if (!clean) return '';
    return /[a-zA-Z]/.test(clean) ? clean.replace(/\b[a-z]/g, c => c.toUpperCase()) : clean;
  }
  function parseIngredients(str) {
    return str.split(/,| aur | and /).map(s => s.trim()).filter(Boolean).map(p => {
      const m = p.match(/^(\d+(?:\.\d+)?)\s*([a-z]+)?\s+(.+)$/i);
      if (m) return { name: m[3].trim(), qty: parseFloat(m[1]), unit: (m[2] || 'g').toLowerCase() };
      const m2 = p.match(/^(.+?)\s+(\d+(?:\.\d+)?)\s*([a-z]+)?$/i);
      if (m2) return { name: m2[1].trim(), qty: parseFloat(m2[2]), unit: (m2[3] || 'g').toLowerCase() };
      return null;
    }).filter(Boolean);
  }

  // Mid-sentence correction ("3 paneer rolls... nahi actually 4 paneer rolls")
  const correctionMatch = lower.match(new RegExp('(?:nahi\\s+actually|actually|wait|nahi\\s*,\\s*(?=' + NUM_PATTERN + '|order))[\\s,.…]+(.+)$', 'i'));
  const effective = correctionMatch ? correctionMatch[1].trim() : lower;

  const CUST_POSTPOSITIONS = '(?:ka|ke|ki|का|के|की|cha|chi|che|चा|ची|चे)';
  const CUST_ORDER_NOUNS = '(?:order|ऑर्डर|liye|लिए|में)';
  const CUST_FULL_RE = new RegExp(
    '([a-z\\u0900-\\u0DFF]+)\\s+' + CUST_POSTPOSITIONS + '\\s+(?:(?:phone|zomato|swiggy|whatsapp|wa)\\s+)?' + CUST_ORDER_NOUNS + '(?:\\s+(?:में|mein|me))?',
    'i'
  );
  const CUST_NUM_RE = new RegExp(
    '([a-z\\u0900-\\u0DFF]+)\\s+' + CUST_POSTPOSITIONS + '(?=\\s+' + NUM_PATTERN + '(?![\\p{L}\\p{N}]))',
    'iu'
  );

  // Mark packed
  if (/\b(packed|pack karo|packed mark|package done|done kar|mark packed)\b/.test(effective)) {
    const nameM = effective.match(CUST_FULL_RE) || effective.match(/([a-z\u0900-\u0DFF]+)'s\s+(?:order|ऑर्डर)/) || effective.match(/(?:order|ऑर्डर)\s+(?:of|from|for)\s+([a-z\u0900-\u0DFF]+)/);
    const customer = nameM ? formatDishName(nameM[1]) : null;
    const order = (kitchen.orders || []).find(o => o.status !== 'packed' &&
      (customer ? (o.customerName || '').toLowerCase().includes(customer.toLowerCase()) : true));
    if (!order) return res.json({ intent: 'pack', ok: false, message: 'No unpacked order found' });
    order.status = 'packed';
    saveData(data);
    return res.json({ intent: 'pack', ok: true, orderId: order.id, message: 'Order marked packed' });
  }

  // Ingredient query
  if (/\b(total ingredients|total kitna|kitna .* lagega|kitna .* chahiye|ingredient total|total raw)\b/.test(effective)) {
    const totals = {};
    (kitchen.orders || []).forEach(o => {
      if (o.status === 'packed') return;
      (o.items || []).forEach(it => {
        const dish = (kitchen.dishes || []).find(d => d.id === it.dishId) ||
          (kitchen.dishes || []).find(d => (d.name || '').toLowerCase() === (it.dishName || '').toLowerCase());
        if (!dish) return;
        (dish.ingredients || []).forEach(ing => {
          const key = (ing.name || '').toLowerCase();
          if (!totals[key]) totals[key] = { name: ing.name, qty: 0, unit: ing.unit || 'g' };
          totals[key].qty += (ing.qty || 0) * (it.qty || 1);
        });
      });
    });
    return res.json({ intent: 'ingredients_query', ok: true, totals });
  }

  // Add dish
  const addDishM = effective.match(/(?:add dish|naya dish|dish add|add new dish|add recipe)[:\s]+(.+)$/);
  if (addDishM) {
    const rest = addDishM[1].replace(/[.।!?]+$/, '').trim();
    const usesM = rest.match(/^([^,]+?)\s+uses\s+(.+)$/);
    const colonM = rest.match(/^([^,]+?)\s*[:\-]\s*(.+)$/);
    let dishName, ingredients;
    if (usesM) { dishName = formatDishName(usesM[1].trim()); ingredients = parseIngredients(usesM[2]); }
    else if (colonM) { dishName = formatDishName(colonM[1].trim()); ingredients = parseIngredients(colonM[2]); }
    else { dishName = formatDishName(rest.split(/uses|with|ingredients/)[0].trim()); ingredients = []; }
    if (!dishName) return res.json({ intent: 'add_dish', ok: false, message: 'No dish name detected' });
    const dish = { id: uid('d'), name: dishName, ingredients };
    kitchen.dishes.push(dish);
    saveData(data);
    return res.json({ intent: 'add_dish', ok: true, dish, message: 'Dish added: ' + dishName });
  }

  // Order extraction (never rejects valid dish speech even if not on saved menu)
  const NON_CUSTOMER_WORDS = new Set(['zomato', 'swiggy', 'whatsapp', 'wa', 'phone', 'call', 'new', 'add', 'deliver', 'delivery', 'please', 'order', 'ऑर्डर']);
  let customerName = '';
  const cm = effective.match(CUST_FULL_RE) ||
    effective.match(CUST_NUM_RE) ||
    effective.match(/([a-z\u0900-\u0DFF]+)'s\s+(?:(?:phone|zomato|swiggy|whatsapp|wa)\s+)?(?:order|ऑर्डर)/) ||
    effective.match(/(?:order|ऑर्डर)\s+(?:from|for)\s+([a-z\u0900-\u0DFF]+)/);
  if (cm && cm[1] && !NON_CUSTOMER_WORDS.has(cm[1].toLowerCase())) {
    customerName = formatDishName(cm[1]);
  }

  let source = 'Phone';
  if (/zomato/.test(effective)) source = 'Zomato';
  else if (/swiggy/.test(effective)) source = 'Swiggy';
  else if (/whats?app|\bwa\b/.test(effective)) source = 'WhatsApp';
  else if (/phone|call/.test(effective)) source = 'Phone';

  // Extract dietary notes (longer phrases first so "no onion-garlic" precedes "no onion")
  const NOTE_PATTERNS = [
    { re: /\bno\s+onion[\s\-]+(?:and\s+|&\s+)?garlic\b|बिना\s+प्याज[\s\-]+लहसुन/gi, tag: 'no onion-garlic' },
    { re: /\bless\s+spicy\b|कम\s+तीखा/gi, tag: 'less spicy' },
    { re: /\bextra\s+spicy\b|ज़्यादा\s+तीखा/gi, tag: 'extra spicy' },
    { re: /\bless\s+oil\b|कम\s+तेल/gi, tag: 'less oil' },
    { re: /\bextra\s+cheese\b/gi, tag: 'extra cheese' },
    { re: /\bno\s+onion\b|बिना\s+प्या[ज़ज]/gi, tag: 'no onion' },
    { re: /\bjain\b|जैन/gi, tag: 'jain' },
    { re: /\bless\s+salt\b|कम\s+नमक/gi, tag: 'less salt' },
    { re: /\bsweet\b/gi, tag: 'sweet' }
  ];
  const foundNotes = [];
  let working = effective;
  NOTE_PATTERNS.forEach(p => {
    if (p.re.test(working)) {
      if (!foundNotes.includes(p.tag)) foundNotes.push(p.tag);
      working = working.replace(p.re, ',');
    }
  });

  const addrRe = /\b(powai|andheri|bandra|dadar|worli|juhu|goregaon|malad|thane|navi mumbai|bkc|lower parel|kurla|chembur|ghatkopar|borivali|kandivali|vashi)\b/i;
  const addrM = working.match(addrRe);
  const address = addrM && addrM[1] ? formatDishName(addrM[1]) : '';
  if (addrM) working = working.replace(new RegExp(addrRe.source, 'gi'), ',');

  const timeRe = /\b(?:at\s+|by\s+)?(\d{1,2}(?::\d{2})?\s*(?:am|pm))\b/i;
  const timeM = working.match(timeRe);
  const time = timeM && timeM[1] ? timeM[1].replace(/\s+/g, '') : '';
  if (timeM) working = working.replace(new RegExp(timeRe.source, 'gi'), ',');

  let paymentStatus = 'Pending';
  const payPaidRe = /\b(?:payment\s+paid|paid|online|upi|razorpay|prepaid)\b/gi;
  const payPendingRe = /\b(?:payment\s+pending|cash\s+on\s+delivery|pending|cod)\b/gi;
  if (payPendingRe.test(working)) {
    paymentStatus = 'Pending';
    working = working.replace(payPendingRe, ',');
  } else if (payPaidRe.test(working)) {
    paymentStatus = 'Paid';
    working = working.replace(payPaidRe, ',');
  }

  // Strip customer/source order prefixes and conversational/command fillers (Unicode-safe boundaries)
  const CUST_STRIP_FULL_RE = new RegExp(
    '(?:(?:to|for|in)\\s+)?[a-z\\u0900-\\u0DFF]+\\s+' + CUST_POSTPOSITIONS + '\\s+(?:(?:phone|zomato|swiggy|whatsapp|wa)\\s+)?' + CUST_ORDER_NOUNS + '(?:\\s+(?:में|mein|me))?\\s*[:\\-]*',
    'gi'
  );
  const CUST_STRIP_NUM_RE = new RegExp(
    '(?:(?:to|for|in)\\s+)?[a-z\\u0900-\\u0DFF]+\\s+' + CUST_POSTPOSITIONS + '(?=\\s+' + NUM_PATTERN + '(?![\\p{L}\\p{N}]))\\s*[:\\-]*',
    'giu'
  );
  const FILLER_RE = /(?<![\p{L}\p{N}])(?:add|karo|करो|deliver|delivery|में|mein|bhejna|भेजना|please|plz|order|ऑर्डर|place|kar\s+do|kardo|कर\s+दो|bhejo|भेजो|le\s+lo|ले\s+लो|de\s+do|दे\s+दो|chahiye|चाहिए|payment|address|liye|लिए)(?![\p{L}\p{N}])/giu;

  working = working
    .replace(/(?:(?:to|for|in)\s+)?[a-z\u0900-\u0DFF]+'s\s+(?:(?:phone|zomato|swiggy|whatsapp|wa)\s+)?(?:order|ऑर्डर)\s*[:\-]*/gi, ',')
    .replace(CUST_STRIP_FULL_RE, ',')
    .replace(CUST_STRIP_NUM_RE, ',')
    .replace(/\b(?:new\s+)?(?:zomato|swiggy|whats?app|phone|call)\s+(?:order|ऑर्डर)\s*[:\-]*/gi, ',')
    .replace(/(?:order|ऑर्डर)\s+(?:from|for)\s+[a-z\u0900-\u0DFF]+\s*[:\-]*/gi, ',')
    .replace(/\b(?:from|on)\s+(?:zomato|swiggy|whats?app|phone)\b/gi, ',')
    .replace(FILLER_RE, ',')
    .replace(/[.।!?…]+/g, ',');

  // Split adjacent items when a second quantity follows a dish name (e.g. "2 paneer tiffin 1 dal khichdi")
  working = working.replace(new RegExp('([\\p{L}])\\s+(?=' + NUM_PATTERN + '(?:\\s+|\\s*[x×]\\s*)[\\p{L}])', 'giu'), '$1, ');

  const clauses = working.split(/[,;+&]+|\s+(?:and|aur|और|तथा)\s+/i).map(s => s.trim()).filter(Boolean);
  const items = [];
  const leadQtyRe = new RegExp('^(' + NUM_PATTERN + ')\\s*(?:[x×]\\s*)?(.+)$', 'iu');
  const trailQtyRe = new RegExp('^(.+?)\\s*(?:[x×]\\s*)?(' + NUM_PATTERN + ')$', 'iu');

  clauses.forEach(clause => {
    const cleaned = clause.replace(/^[\s:\-]+|[\s:\-]+$/g, '').trim();
    if (!cleaned || !/\p{L}/u.test(cleaned)) return;

    let qty = 1;
    let rawDish = cleaned;
    const lm = cleaned.match(leadQtyRe);
    const tm = !lm ? cleaned.match(trailQtyRe) : null;

    if (lm && lm[1] && lm[2] && /\p{L}/u.test(lm[2])) {
      const parsedQty = wordToNumber(lm[1]);
      if (parsedQty != null) {
        qty = parsedQty;
        rawDish = lm[2].trim();
      }
    } else if (tm && tm[1] && tm[2] && /\p{L}/u.test(tm[1])) {
      const parsedQty = wordToNumber(tm[2]);
      if (parsedQty != null) {
        qty = parsedQty;
        rawDish = tm[1].trim();
      }
    }

    rawDish = rawDish.replace(/^[\s:\-]+|[\s:\-]+$/g, '').trim();
    if (!rawDish || !/\p{L}/u.test(rawDish)) return;

    const matched = fuzzyFindDish(kitchen.dishes, rawDish);
    items.push({
      dishId: matched ? matched.id : '',
      dishName: matched ? matched.name : formatDishName(rawDish),
      qty,
      isCustom: !matched
    });
  });

  if (!items.length) {
    return res.json({ intent: 'unknown', ok: false, message: 'No dish name detected. Try "2 paneer tiffin" or "2 masala dosa".' });
  }

  const order = {
    id: uid('o'),
    customerName: customerName || 'Customer',
    source,
    note: foundNotes.join(', '),
    address,
    time,
    paymentStatus,
    items,
    status: 'new',
    createdAt: Date.now()
  };
  kitchen.orders.unshift(order);
  saveData(data);
  return res.json({ intent: 'order', ok: true, order, source, message: 'Order added from ' + source });
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`RasoiFlow running on port ${PORT}`);
});

module.exports = app;
