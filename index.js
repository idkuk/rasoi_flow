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
// Fuzzy dish matching used by the voice-command endpoint.
function normalizeToken(w) {
  w = String(w || '').toLowerCase().trim();
  // crude plural / common suffix stripping so "tiffins" matches "tiffin"
  return w.replace(/(s|es)$/,'');
}
function fuzzyFindDish(dishes, spokenName) {
  const spoken = String(spokenName || '').toLowerCase().trim();
  if (!spoken || !dishes || !dishes.length) return null;
  const spokenTokens = spoken.split(/\s+/).map(normalizeToken).filter(Boolean);
  let best = null, bestScore = 0;
  dishes.forEach(d => {
    const dname = String(d.name || '').toLowerCase().trim();
    if (!dname) return;
    const dTokens = dname.split(/\s+/).map(normalizeToken).filter(Boolean);
    let score = 0;
    if (dname === spoken) score = 100;
    else if (dname.includes(spoken) || spoken.includes(dname)) score = 60;
    else {
      spokenTokens.forEach(st => {
        if (dTokens.some(dt => dt === st || dt.includes(st) || st.includes(dt))) score += 15;
      });
    }
    if (score > bestScore) { bestScore = score; best = d; }
  });
  return bestScore >= 15 ? best : null;
}

// POST /api/voice-command
// Body: { kitchenId, text } -> parses the spoken text server-side, applies the
// action (create order / add dish / mark packed / ingredient query), and returns
// a structured result. NEVER rejects an order because a dish is not on the menu.
app.post('/api/voice-command', (req, res) => {
  const body = req.body || {};
  const kitchenId = String(body.kitchenId || '');
  const data = loadData();
  const kitchen = data.kitchens[kitchenId];
  if (!kitchen) return res.status(404).json({ error: 'Kitchen not found' });

  const text = String(body.text || '').trim();
  if (!text) return res.json({ intent: 'empty' });
  const lower = text.toLowerCase();
  const script = (function () {
    if (/[\u0900-\u097F]/.test(text)) return 'devanagari';
    if (/[\u0B80-\u0BFF]/.test(text)) return 'tamil';
    if (/[\u0C00-\u0C7F]/.test(text)) return 'telugu';
    if (/[\u0A80-\u0AFF]/.test(text)) return 'gujarati';
    if (/[\u0980-\u09FF]/.test(text)) return 'bengali';
    if (/[\u0600-\u06FF]/.test(text)) return 'arabic';
    return 'latin';
  })();

  const NUMBER_WORDS = {
    one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,
    eleven:11,twelve:12,dozen:12,half:0.5,
    ek:1,do:2,teen:3,char:4,chaar:4,paanch:5,chh:6,che:6,saat:7,aath:8,nau:9,das:10
  };
  function wordToNumber(w){ w=String(w).toLowerCase(); if(/^\d+(\.\d+)?$/.test(w))return parseFloat(w); return NUMBER_WORDS[w]!=null?NUMBER_WORDS[w]:null; }
  function capitalize(s){ return String(s||'').trim().replace(/\b\w/g,c=>c.toUpperCase()); }
  function parseIngredients(str){
    return str.split(/,| aur | and /).map(s=>s.trim()).filter(Boolean).map(p=>{
      const m=p.match(/^(\d+(?:\.\d+)?)\s*([a-z]+)?\s+(.+)$/i);
      if(m) return { name:m[3].trim(), qty:parseFloat(m[1]), unit:(m[2]||'g').toLowerCase() };
      const m2=p.match(/^(.+?)\s+(\d+(?:\.\d+)?)\s*([a-z]+)?$/i);
      if(m2) return { name:m2[1].trim(), qty:parseFloat(m2[2]), unit:(m2[3]||'g').toLowerCase() };
      return null;
    }).filter(Boolean);
  }

  // Mid-sentence correction
  const correctionMatch = lower.match(/(nahi actually|nahi|actually|wait)[,\s]+(.+)$/);
  const effective = correctionMatch ? correctionMatch[2] : lower;

  // Mark packed
  if (/\b(packed|pack|packed mark|package done|done kar)\b/.test(lower) || /packed mark karo/.test(lower)) {
    const nameM = lower.match(/([a-z]+)\s+ka\s+order/) || lower.match(/([a-z]+)'s order/) || lower.match(/order\s+of\s+([a-z]+)/);
    const customer = nameM ? capitalize(nameM[1]) : null;
    const order = (kitchen.orders||[]).find(o => o.status !== 'packed' &&
      (customer ? (o.customerName||'').toLowerCase().includes(customer.toLowerCase()) : true));
    if (!order) return res.json({ intent:'pack', ok:false, message:'No unpacked order found' });
    order.status = 'packed';
    saveData(data);
    return res.json({ intent:'pack', ok:true, orderId:order.id, message:'Order marked packed' });
  }

  // Ingredient query
  if (/\b(total ingredients|total kitna|kitna .* lagega|kitna .* chahiye|ingredient total|total raw)\b/.test(lower)) {
    const totals = {};
    (kitchen.orders||[]).forEach(o=>{ if(o.status==='packed')return; (o.items||[]).forEach(it=>{
      const dish = (kitchen.dishes||[]).find(d=>d.id===it.dishId) || (kitchen.dishes||[]).find(d=>d.name===it.dishName);
      if(!dish)return; (dish.ingredients||[]).forEach(ing=>{
        const key=(ing.name||'').toLowerCase();
        if(!totals[key]) totals[key]={name:ing.name,qty:0,unit:ing.unit||'g'};
        totals[key].qty += (ing.qty||0)*(it.qty||1);
      });
    });});
    return res.json({ intent:'ingredients_query', ok:true, totals });
  }

  // Add dish
  const addDishM = lower.match(/(?:add dish|naya dish|dish add|add new dish|add recipe)[:\s]+(.+)$/);
  if (addDishM) {
    const rest = addDishM[1];
    const usesM = rest.match(/^([^,]+?)\s+uses\s+(.+)$/);
    const colonM = rest.match(/^([^,]+?)\s*[:\-]\s*(.+)$/);
    let dishName, ingredients;
    if (usesM) { dishName = capitalize(usesM[1].trim()); ingredients = parseIngredients(usesM[2]); }
    else if (colonM) { dishName = capitalize(colonM[1].trim()); ingredients = parseIngredients(colonM[2]); }
    else { dishName = capitalize(rest.split(/uses|with|ingredients/)[0].trim()); ingredients = []; }
    if (!dishName) return res.json({ intent:'add_dish', ok:false, message:'No dish name detected' });
    const dish = { id: uid('d'), name: dishName, ingredients };
    kitchen.dishes.push(dish);
    saveData(data);
    return res.json({ intent:'add_dish', ok:true, dish, message:'Dish added: '+dishName });
  }

  // Order
  if (/\b(order|tiffin|roll|plate|combo|thali|ka order|place|bhejo|kar do|le lo)\b/.test(lower) || /\d+\s*[a-z]/.test(lower) || lower.split(/\s+/).some(w=>NUMBER_WORDS[w]!=null)) {
    const cm = lower.match(/([a-z]+)\s+ka\s+(?:phone\s+)?order/) || lower.match(/([a-z]+)'s\s+order/) || lower.match(/order\s+from\s+([a-z]+)/) || lower.match(/([a-z]+)\s+ka\s+order/);
    const customerName = cm ? capitalize(cm[1]) : '';
    let source = 'Phone';
    if (/zomato/.test(lower)) source='Zomato';
    else if (/swiggy/.test(lower)) source='Swiggy';
    else if (/whats?app|wa /.test(lower)) source='WhatsApp';
    else if (/phone|call/.test(lower)) source='Phone';

    const items = [];
    const itemRegex = /(\d+|one|two|three|four|five|six|seven|eight|nine|ten|dozen|ek|do|teen|char|chaar|paanch|saat|aath|nau|das)\s+([a-z][a-z ]+?)(?=\s*,|\s+less|\s+extra|\s+spicy|\s+payment|\s+at\s+\d|\s+\d+\s*(?:am|pm)|\s+ powai|\s+address|$)/g;
    let m;
    while ((m = itemRegex.exec(effective)) !== null) {
      const qty = wordToNumber(m[1]);
      const dishName = capitalize(m[2].trim());
      if (qty && dishName) {
        // Fuzzy match against saved menu; unmatched dishes still go through.
        const matched = fuzzyFindDish(kitchen.dishes, dishName);
        items.push({
          dishId: matched ? matched.id : '',
          dishName: matched ? matched.name : dishName,
          qty,
          isCustom: !matched
        });
      }
    }
    if (!items.length) return res.json({ intent:'order', ok:false, message:'Could not detect any dishes' });

    const noteM = lower.match(/(less spicy|extra spicy|less oil|extra cheese|no onion|jain|less salt|sweet)/);
    const addrM = lower.match(/(powai|andheri|bandra|dadar|worli|juhu|goregaon|malad|thane|navi mumbai|bkc|lower parel)/);
    const timeM = lower.match(/(\d+\s*(?:am|pm))/);
    let paymentStatus = 'Pending';
    if (/paid|online|upi|razorpay|prepaid/.test(lower)) paymentStatus = 'Paid';

    const order = {
      id: uid('o'),
      customerName: customerName || 'Customer',
      source,
      note: noteM ? noteM[1] : '',
      address: addrM ? capitalize(addrM[1]) : '',
      time: timeM ? timeM[1].replace(/\s+/g,'') : '',
      paymentStatus,
      items,
      status: 'new',
      createdAt: Date.now()
    };
    kitchen.orders.unshift(order);
    saveData(data);
    return res.json({ intent:'order', ok:true, order, source, message:'Order added from '+source });
  }

  return res.json({ intent:'unknown', ok:false, message:'Did not understand' });
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`RasoiFlow running on port ${PORT}`);
});

module.exports = app;
