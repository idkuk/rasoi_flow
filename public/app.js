/* RasoiFlow frontend logic */
(function () {
  'use strict';

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  let state = { kitchens: {}, activeKitchenId: null };
  let currentFilter = 'all';
  let editingDishId = null;
  let submitTimer = null;
  let currentLang = 'en';

  // ---------- i18n: instant UI translation ----------
  // Maps English UI keys to each supported language. Covers labels, status,
  // dietary tags, payment, source names, and the short spoken source alerts.
  const I18N = {
    en: {
      _name: 'English', _voicePrefix: 'One order from ',
      kitchenPrepBoard: 'Kitchen Prep Board', totalRaw: 'Total Raw Ingredients Needed',
      menuIngredients: 'Menu & Ingredients', simulate: 'Simulate Incoming Orders',
      shortAlerts: 'Short, non-disturbing source alerts', activeOrders: 'Across all active (new/preparing) orders',
      all: 'All', new: 'New', preparing: 'Preparing', packed: 'Packed',
      markPacked: 'Mark packed', togglePayment: 'Toggle payment', delete: 'Delete',
      whatsappReceipt: 'WhatsApp Receipt', addDish: '+ Add Dish', newKitchen: '+ Kitchen',
      payment: 'Payment', pending: 'Pending', paid: 'Paid', note: 'Note',
      customDishTag: 'Custom Dish — add ingredients to track raw materials',
      less_spicy: 'Less Spicy', extra_spicy: 'Extra Spicy', less_oil: 'Less Oil',
      extra_cheese: 'Extra Cheese', no_onion: 'No Onion', jain: 'Jain', less_salt: 'Less Salt', sweet: 'Sweet',
      no_onion_garlic: 'No Onion-Garlic',
      zomato: 'Zomato', swiggy: 'Swiggy', whatsapp: 'WhatsApp', phone: 'Phone',
      orderFrom: 'Order from', orderAdded: 'Order added from', incomingOrder: 'Incoming', order: 'order',
      noKitchen: 'No kitchen selected', noKitchenShort: 'No kitchen selected.', createOrLoad: 'Create or load a kitchen first.',
      noActiveOrders: 'No active orders yet.', noOrders: 'No orders here yet. Simulate one above or speak an order.',
      noDishes: 'No dishes yet. Add one with “+ Add Dish” or by voice.',
      dishAdded: 'Dish added', orderPacked: 'Order packed',
      translate: 'Translate:'
    },
    hi: {
      _name: 'हिन्दी', _voicePrefix: 'एक ऑर्डर ', _voiceSuffix: ' से',
      kitchenPrepBoard: 'किचन प्रिप बोर्ड', totalRaw: 'कुल कच्चा माल ज़रूरी',
      menuIngredients: 'मेनू और सामग्री', simulate: 'ऑर्डर सिम्युलेट करें',
      shortAlerts: 'छोटी, बिना परेशानी के स्रोत अलर्ट', activeOrders: 'सभी सक्रिय (नए/तैयार) ऑर्डर में',
      all: 'सभी', new: 'नया', preparing: 'तैयार हो रहा', packed: 'पैक हो गया',
      markPacked: 'पैक करें', togglePayment: 'भुगतान बदलें', delete: 'हटाएँ',
      whatsappReceipt: 'व्हाट्सएप रसीद', addDish: '+ डिश जोड़ें', newKitchen: '+ किचन',
      payment: 'भुगतान', pending: 'बाकी', paid: 'हो गया', note: 'टिप्पणी',
      customDishTag: 'नई डिश — कच्चा माल ट्रैक करने के लिए सामग्री जोड़ें',
      less_spicy: 'कम तीखा', extra_spicy: 'ज़्यादा तीखा', less_oil: 'कम तेल',
      extra_cheese: 'ज़्यादा चीज़', no_onion: 'बिना प्याज़', jain: 'जैन', less_salt: 'कम नमक', sweet: 'मीठा',
      no_onion_garlic: 'बिना प्याज-लहसुन',
      zomato: 'ज़ोमैटो', swiggy: 'स्विगी', whatsapp: 'व्हाट्सएप', phone: 'फ़ोन',
      orderFrom: 'ऑर्डर', orderAdded: 'ऑर्डर जोड़ा गया', incomingOrder: 'आने वाला', order: 'ऑर्डर',
      noKitchen: 'कोई किचन चुना नहीं', noKitchenShort: 'कोई किचन नहीं।', createOrLoad: 'पहले किचन बनाएँ या लोड करें।',
      noActiveOrders: 'अभी कोई सक्रिय ऑर्डर नहीं।', noOrders: 'अभी कोई ऑर्डर नहीं। ऊपर सिम्युलेट करें या बोलें।',
      noDishes: 'अभी कोई डिश नहीं। “+ डिश जोड़ें” या बोलकर जोड़ें।',
      dishAdded: 'डिश जोड़ी गई', orderPacked: 'ऑर्डर पैक हुआ',
      translate: 'अनुवाद:'
    },
    mr: {
      _name: 'मराठी', _voicePrefix: 'एक ऑर्डर ', _voiceSuffix: ' कडून',
      kitchenPrepBoard: 'किचन प्रेप बोर्ड', totalRaw: 'एकूण कच्चा माल हवा',
      menuIngredients: 'मेनू आणि सामग्री', simulate: 'ऑर्डर सिम्युलेट करा',
      shortAlerts: 'लहान, त्रास न देणारे स्रोत अलर्ट', activeOrders: 'सर्व सक्रिय (नवीन/तयार) ऑर्डरमध्ये',
      all: 'सर्व', new: 'नवीन', preparing: 'तयार होत आहे', packed: 'पॅक झाले',
      markPacked: 'पॅक करा', togglePayment: 'पेमेंट बदला', delete: 'काढा',
      whatsappReceipt: 'व्हॉट्सॲप पावती', addDish: '+ डिश जोडा', newKitchen: '+ किचन',
      payment: 'पेमेंट', pending: 'बाकी', paid: 'झाले', note: 'टीप',
      customDishTag: 'नवीन डिश — कच्चा माल ट्रॅक करण्यासाठी सामग्री जोडा',
      less_spicy: 'कमी तिखट', extra_spicy: 'जास्त तिखट', less_oil: 'कमी तेल',
      extra_cheese: 'जास्त चीज', no_onion: 'कांदा नाही', jain: 'जैन', less_salt: 'कमी मीठ', sweet: 'गोड',
      no_onion_garlic: 'कांदा-लसूण नाही',
      zomato: 'झोमाटो', swiggy: 'स्विगी', whatsapp: 'व्हॉट्सॲप', phone: 'फोन',
      orderFrom: 'ऑर्डर', orderAdded: 'ऑर्डर जोडला', incomingOrder: 'येणारा', order: 'ऑर्डर',
      noKitchen: 'किचन निवडले नाही', noKitchenShort: 'किचन नाही.', createOrLoad: 'आधी किचन बनवा किंवा लोड करा.',
      noActiveOrders: 'अजून कोणतेही सक्रिय ऑर्डर नाहीत.', noOrders: 'अजून ऑर्डर नाहीत. वर सिम्युलेट करा किंवा बोला.',
      noDishes: 'अजून डिश नाहीत. बोलून किंवा “+ डिश जोडा” ने जोडा.',
      dishAdded: 'डिश जोडली', orderPacked: 'ऑर्डर पॅक झाला',
      translate: 'भाषांतर:'
    },
    gu: {
      _name: 'ગુજરાતી', _voicePrefix: 'એક ઓર્ડર ', _voiceSuffix: ' થી',
      kitchenPrepBoard: 'કિચન પ્રેપ બોર્ડ', totalRaw: 'કુલ કાચો માલ જોઈએ',
      menuIngredients: 'મેનુ અને સામગ્રી', simulate: 'ઓર્ડર સિમ્યુલેટ કરો',
      shortAlerts: 'ટૂંકા, સહન કરી શકાય તેવા સ્ત્રોત અલર્ટ', activeOrders: 'બધા સક્રિય (નવા/તૈયાર) ઓર્ડરમાં',
      all: 'બધા', new: 'નવો', preparing: 'તૈયાર થઈ રહ્યો', packed: 'પેક થયો',
      markPacked: 'પેક કરો', togglePayment: 'ચુકવણી બદલો', delete: 'કાઢી નાખો',
      whatsappReceipt: 'વ્હોટ્સએપ રસીદ', addDish: '+ વાનગી ઉમેરો', newKitchen: '+ કિચન',
      payment: 'ચુકવણી', pending: 'બાકી', paid: 'થઈ ગયું', note: 'નોંધ',
      customDishTag: 'નવી વાનગી — કાચો માલ ટ્રેક કરવા સામગ્રી ઉમેરો',
      less_spicy: 'ઓછી મરચી', extra_spicy: 'વધુ મરચી', less_oil: 'ઓછું તેલ',
      extra_cheese: 'વધુ ચીઝ', no_onion: 'ડુંગળી નહીં', jain: 'જૈન', less_salt: 'ઓછું મીઠું', sweet: 'મીઠી',
      no_onion_garlic: 'ડુંગળી-લસણ નહીં',
      zomato: 'ઝોમાટો', swiggy: 'સ્વિગી', whatsapp: 'વ્હોટ્સએપ', phone: 'ફોન',
      orderFrom: 'ઓર્ડર', orderAdded: 'ઓર્ડર ઉમેરાયો', incomingOrder: 'આવતો', order: 'ઓર્ડર',
      noKitchen: 'કિચન પસંદ નથી', noKitchenShort: 'કિચન નથી.', createOrLoad: 'પહેલા કિચન બનાવો અથવા લોડ કરો.',
      noActiveOrders: 'હજુ કોઈ સક્રિય ઓર્ડર નથી.', noOrders: 'હજુ ઓર્ડર નથી. ઉપર સિમ્યુલેટ કરો અથવા બોલો.',
      noDishes: 'હજુ વાનગી નથી. બોલીને અથવા “+ વાનગી ઉમેરો” થી ઉમેરો.',
      dishAdded: 'વાનગી ઉમેરાઈ', orderPacked: 'ઓર્ડર પેક થયો',
      translate: 'અનુવાદ:'
    },
    ta: {
      _name: 'தமிழ்', _voicePrefix: 'ஒரு ஆர்டர் ', _voiceSuffix: ' இலிருந்து',
      kitchenPrepBoard: 'சமையலறை தயாரிப்பு பலகை', totalRaw: 'மொத்த மூலப்பொருள் தேவை',
      menuIngredients: 'மெனு மற்றும் பொருட்கள்', simulate: 'ஆர்டர்களை உருவாக்கு',
      shortAlerts: 'சிறிய, இடையூறாற்றாத மூல அறிவிப்புகள்', activeOrders: 'அனைத்து செயலில் உள்ள ஆர்டர்களில்',
      all: 'அனைத்தும்', new: 'புதிய', preparing: 'தயாரிக்கிறது', packed: 'பேக் செய்யப்பட்டது',
      markPacked: 'பேக் செய்', togglePayment: 'கட்டணம் மாற்று', delete: 'நீக்கு',
      whatsappReceipt: 'வாட்ஸ்அப் ரசீது', addDish: '+ உணவு சேர்', newKitchen: '+ சமையலறை',
      payment: 'கட்டணம்', pending: 'நிலுவை', paid: 'செலுத்தப்பட்டது', note: 'குறிப்பு',
      customDishTag: 'புதிய உணவு — மூலப்பொருள் கண்காணிக்க பொருட்கள் சேர்க்கவும்',
      less_spicy: 'குறைவான மசாலா', extra_spicy: 'அதிக மசாலா', less_oil: 'குறைவான எண்ணெய்',
      extra_cheese: 'அதிக சீஸ்', no_onion: 'வெங்காயம் இல்லை', jain: 'ஜைன்', less_salt: 'குறைவான உப்பு', sweet: 'இனிப்பு',
      no_onion_garlic: 'வெங்காயம்-பூண்டு இல்லை',
      zomato: 'சோமாட்டோ', swiggy: 'ஸ்விகி', whatsapp: 'வாட்ஸ்அப்', phone: 'போன்',
      orderFrom: 'ஆர்டர்', orderAdded: 'ஆர்டர் சேர்க்கப்பட்டது', incomingOrder: 'வரும்', order: 'ஆர்டர்',
      noKitchen: 'சமையலறை தேர்ந்தெடுக்கப்படவில்லை', noKitchenShort: 'சமையலறை இல்லை.', createOrLoad: 'முதலில் சமையலறை உருவாக்கு அல்லது ஏற்று.',
      noActiveOrders: 'இன்னும் செயலில் ஆர்டர்கள் இல்லை.', noOrders: 'இன்னும் ஆர்டர்கள் இல்லை. மேலே உருவாக்கு அல்லது பேசு.',
      noDishes: 'இன்னும் உணவுகள் இல்லை. பேசி அல்லது “+ உணவு சேர்” இல் சேர்க்கவும்.',
      dishAdded: 'உணவு சேர்க்கப்பட்டது', orderPacked: 'ஆர்டர் பேக் செய்யப்பட்டது',
      translate: 'மொழிபெயர்:'
    },
    bn: {
      _name: 'বাংলা', _voicePrefix: 'একটি অর্ডার ', _voiceSuffix: ' থেকে',
      kitchenPrepBoard: 'কিচেন প্রেপ বোর্ড', totalRaw: 'মোট কাঁচামাল দরকার',
      menuIngredients: 'মেনু এবং উপকরণ', simulate: 'অর্ডার সিমুলেট করুন',
      shortAlerts: 'ছোট, বিরক্তিকর নয় এমন সোর্স অ্যালার্ট', activeOrders: 'সব সক্রিয় (নতুন/প্রস্তুত) অর্ডারে',
      all: 'সব', new: 'নতুন', preparing: 'প্রস্তুত হচ্ছে', packed: 'প্যাক হয়েছে',
      markPacked: 'প্যাক করুন', togglePayment: 'পেমেন্ট বদলান', delete: 'মুছুন',
      whatsappReceipt: 'হোয়াটসঅ্যাপ রসিদ', addDish: '+ ডিশ যোগ করুন', newKitchen: '+ কিচেন',
      payment: 'পেমেন্ট', pending: 'বাকি', paid: 'হয়ে গেছে', note: 'নোট',
      customDishTag: 'নতুন ডিশ — কাঁচামাল ট্র্যাক করতে উপকরণ যোগ করুন',
      less_spicy: 'কম ঝাল', extra_spicy: 'বেশি ঝাল', less_oil: 'কম তেল',
      extra_cheese: 'বেশি চিজ', no_onion: 'পেঁয়াজ নেই', jain: 'জৈন', less_salt: 'কম নুন', sweet: 'মিষ্টি',
      no_onion_garlic: 'পেঁয়াজ-রসুন নেই',
      zomato: 'জোমাটো', swiggy: 'সুইগি', whatsapp: 'হোয়াটসঅ্যাপ', phone: 'ফোন',
      orderFrom: 'অর্ডার', orderAdded: 'অর্ডার যোগ হয়েছে', incomingOrder: 'আসা', order: 'অর্ডার',
      noKitchen: 'কিচেন নির্বাচিত নয়', noKitchenShort: 'কিচেন নেই।', createOrLoad: 'আগে কিচেন তৈরি বা লোড করুন।',
      noActiveOrders: 'এখনো কোনো সক্রিয় অর্ডার নেই।', noOrders: 'এখনো অর্ডার নেই। উপরে সিমুলেট করুন বা বলুন।',
      noDishes: 'এখনো ডিশ নেই। বলে বা “+ ডিশ যোগ করুন” এ যোগ করুন।',
      dishAdded: 'ডিশ যোগ হয়েছে', orderPacked: 'অর্ডার প্যাক হয়েছে',
      translate: 'অনুবাদ:'
    }
  };
  function t(key) {
    const lang = I18N[currentLang] || I18N.en;
    return lang[key] != null ? lang[key] : (I18N.en[key] != null ? I18N.en[key] : key);
  }
  // Translate a dietary tag like "less spicy" -> its localized form.
  function tNote(note) {
    if (!note) return '';
    const n = String(note).toLowerCase().trim();
    const map = { 'less spicy':'less_spicy','extra spicy':'extra_spicy','less oil':'less_oil','extra cheese':'extra_cheese','no onion':'no_onion','jain':'jain','less salt':'less_salt','sweet':'sweet','no onion-garlic':'no_onion_garlic' };
    const key = map[n];
    return key ? t(key) : note;
  }
  // Translate a source name (Zomato/Swiggy/WhatsApp/Phone) to the current lang.
  function tSource(src) {
    const s = String(src||'').toLowerCase();
    if (s === 'zomato') return t('zomato');
    if (s === 'swiggy') return t('swiggy');
    if (/whats?app/.test(s)) return t('whatsapp');
    if (s === 'phone') return t('phone');
    return src || 'Phone';
  }
  // Build the short spoken alert phrase in the current language.
  function tAlertPhrase(src) {
    const lang = I18N[currentLang] || I18N.en;
    const name = tSource(src);
    if (lang._voiceSuffix) return (lang._voicePrefix || '') + name + (lang._voiceSuffix || '');
    return (lang._voicePrefix || 'One order from ') + name;
  }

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
    // Short, non-disturbing: only the source, translated to the current language.
    const banner = $('#chimeBanner');
    banner.textContent = t('orderFrom') + ' ' + tSource(source);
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
      const phrase = tAlertPhrase(source);
      const u = new SpeechSynthesisUtterance(phrase);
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
  // Sends the spoken text to the server-side /api/voice-command endpoint which
  // handles fuzzy dish matching, custom-dish fallback, and persistence.
  async function applyCommand(parsed) {
    const k = activeKitchen();
    if (!k) { toast(t('createOrLoad')); return; }
    if (parsed.intent === 'unknown' || parsed.intent === 'empty') {
      toast(t('createOrLoad') ? 'Did not understand. Try “2 paneer tiffin, less spicy, Powai 1 pm, payment pending”.' : '');
      return;
    }
    try {
      const result = await api('/api/voice-command', {
        method: 'POST',
        body: JSON.stringify({ kitchenId: k.id, text: parsed.raw })
      });
      if (result.intent === 'order' && result.ok) {
        shortAnnounce(result.source || parsed.source || 'Phone');
        toast(t('orderAdded') + ' ' + tSource(result.source || parsed.source));
      } else if (result.intent === 'pack' && result.ok) {
        toast(t('orderPacked'));
      } else if (result.intent === 'add_dish' && result.ok) {
        toast(t('dishAdded') + ': ' + (result.dish ? result.dish.name : ''));
      } else if (result.intent === 'ingredients_query' && result.ok) {
        const lines = Object.entries(result.totals || {}).map(([n, v]) => v.name + ': ' + v.qty + v.unit).join(', ');
        toast(lines ? t('totalRaw') + ': ' + lines : t('noActiveOrders'));
      } else if (result.message) {
        toast(result.message);
      }
      await refreshState();
    } catch (e) {
      toast('Error: ' + (e && e.message ? e.message : 'request failed'));
    }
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
    renderLabels();
    renderKitchenSelect();
    renderKitchenName();
    renderTotals();
    renderOrders();
    renderDishes();
  }

  // Re-translate static labels that live directly in the HTML.
  function renderLabels() {
    $('#langBarLabel').textContent = t('translate');
    // Section headings
    $('h2').forEach(h => {
      const txt = h.textContent.trim();
      if (txt === 'Kitchen Prep Board') h.textContent = t('kitchenPrepBoard');
      else if (txt === 'Total Raw Ingredients Needed') h.textContent = t('totalRaw');
      else if (txt === 'Menu & Ingredients' || txt === 'Menu &amp; Ingredients') h.textContent = t('menuIngredients');
      else if (txt === 'Simulate Incoming Orders') h.textContent = t('simulate');
    });
    // Simulate buttons keep their brand source names but translated
    $('.sim-btn').forEach(b => {
      const src = b.dataset.source;
      b.textContent = tSource(src) + ' ' + t('order');
    });
    // Card sub-labels
    $('.card-head .muted').forEach(s => {
      const txt = s.textContent.trim();
      if (txt.startsWith('Short, non-disturbing')) s.textContent = t('shortAlerts');
      else if (txt.startsWith('Across all active')) s.textContent = t('activeOrders');
    });
    // Filter chips
    $('.chip').forEach(c => {
      const f = c.dataset.filter;
      if (f) c.textContent = t(f);
    });
    // Add dish button
    const addBtn = $('#addDishBtn');
    if (addBtn) addBtn.textContent = t('addDish');
    // New kitchen button
    const nk = $('#newKitchenBtn');
    if (nk) nk.textContent = t('newKitchen');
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
    if (!k) { box.innerHTML = '<div class="muted">' + t('noKitchenShort') + '</div>'; return; }
    const totals = computeTotals(k);
    const entries = Object.entries(totals);
    if (!entries.length) { box.innerHTML = '<div class="muted">' + t('noActiveOrders') + '</div>'; return; }
    box.innerHTML = entries.map(([key, v]) =>
      '<div class="total-pill"><div class="name">' + escapeHtml(v.name) + '</div><div class="qty">' + v.qty + ' ' + escapeHtml(v.unit) + '</div></div>'
    ).join('');
  }

  function renderOrders() {
    const k = activeKitchen();
    const box = $('#ordersList');
    if (!k) { box.innerHTML = '<div class="empty">' + t('noKitchen') + '. ' + t('createOrLoad') + '</div>'; return; }
    let orders = k.orders || [];
    if (currentFilter !== 'all') orders = orders.filter(o => o.status === currentFilter);
    if (!orders.length) { box.innerHTML = '<div class="empty">' + t('noOrders') + '</div>'; return; }
    box.innerHTML = orders.map(o => orderCardHtml(o, k)).join('');
  }

  function orderCardHtml(o, k) {
    const srcClass = 'src-' + (o.source || 'phone').toLowerCase();
    const badgeClass = 'badge-' + (o.source || 'phone').toLowerCase();
    const itemsHtml = (o.items || []).map(it =>
      '<div class="order-item-line"><span>' + escapeHtml(it.qty) + ' × ' + escapeHtml(it.dishName) + '</span>' +
      (it.dishId ? '' : '<span class="custom-dish-tag">' + t('customDishTag') + '</span>') + '</div>'
    ).join('');
    const payClass = (o.paymentStatus || '').toLowerCase() === 'paid' ? 'pay-paid' : 'pay-pending';
    const isWhatsApp = /whats?app/i.test(o.source || '');
    const noteText = o.note ? tNote(o.note) : '';
    return '<div class="order-card ' + srcClass + (o.status === 'packed' ? ' packed' : '') + '">' +
      '<div class="order-top"><div class="order-meta">' +
        '<span class="source-badge ' + badgeClass + '">' + escapeHtml(tSource(o.source || 'Phone')) + '</span>' +
        '<span class="order-customer">' + escapeHtml(o.customerName || 'Customer') + '</span>' +
        '<span class="status-tag status-' + escapeHtml(o.status) + '">' + escapeHtml(t(o.status)) + '</span>' +
      '</div></div>' +
      '<div class="order-items">' + (itemsHtml || '<span class="muted">No items</span>') + '</div>' +
      (noteText ? '<div class="order-note">' + escapeHtml(t('note')) + ': ' + escapeHtml(noteText) + '</div>' : '') +
      '<div class="order-extra">' +
        (o.address ? '<span>📍 ' + escapeHtml(o.address) + '</span>' : '') +
        (o.time ? '<span>🕒 ' + escapeHtml(o.time) + '</span>' : '') +
        '<span class="' + payClass + '">' + escapeHtml(t('payment')) + ': ' + escapeHtml(t((o.paymentStatus||'').toLowerCase()==='paid'?'paid':'pending')) + '</span>' +
      '</div>' +
      '<div class="order-actions">' +
        (o.status !== 'packed' ? '<button class="btn btn-ghost btn-sm" data-act="pack" data-id="' + o.id + '">' + t('markPacked') + '</button>' : '') +
        (isWhatsApp || /phone/i.test(o.source || '') ? '<button class="btn btn-secondary btn-sm" data-act="receipt" data-id="' + o.id + '">' + t('whatsappReceipt') + '</button>' : '') +
        '<button class="btn btn-ghost btn-sm" data-act="togglepay" data-id="' + o.id + '">' + t('togglePayment') + '</button>' +
        '<button class="btn btn-ghost btn-sm" data-act="delorder" data-id="' + o.id + '">' + t('delete') + '</button>' +
      '</div>' +
    '</div>';
  }

  function renderDishes() {
    const k = activeKitchen();
    const box = $('#dishesList');
    if (!k) { box.innerHTML = '<div class="empty">' + t('noKitchen') + '</div>'; return; }
    const dishes = k.dishes || [];
    if (!dishes.length) { box.innerHTML = '<div class="empty">' + t('noDishes') + '</div>'; return; }
    box.innerHTML = dishes.map(d =>
      '<div class="dish-card"><div class="dish-card-head"><span class="dish-name">' + escapeHtml(d.name) + '</span>' +
      '<div style="display:flex;gap:6px">' +
        '<button class="btn btn-ghost btn-sm" data-act="editdish" data-id="' + d.id + '">Edit</button>' +
        '<button class="btn btn-ghost btn-sm" data-act="deldish" data-id="' + d.id + '">' + t('delete') + '</button>' +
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

  // ---------- Voice input (Wispr Flow Live Stream) ----------
  // The broken Web Speech API mic button has been removed. Wispr Flow is an
  // external dictation engine that types directly into the auto-focused input
  // below — no in-browser mic permission is needed, so it works inside preview
  // iframes. We keep the input auto-focused and auto-submit 1.2s after text
  // stops changing.
  const voiceInput = $('#voiceInput');
  const voiceStatus = $('#voiceStatus');

  function refocusVoiceBar() {
    const anyModalOpen = $('.modal').some(m => !m.hidden);
    if (anyModalOpen) return;
    const ae = document.activeElement;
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
    // Parse locally only to determine intent; the server does the real work.
    const parsed = parseCommand(text);
    voiceInput.value = '';
    voiceStatus.textContent = '';
    applyCommand(parsed).finally(refocusVoiceBar);
  }

  voiceInput.addEventListener('input', scheduleAutoSubmit);
  voiceInput.addEventListener('change', scheduleAutoSubmit);
  voiceInput.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); submitVoiceText(); }
  });
  voiceInput.addEventListener('blur', () => {
    setTimeout(() => {
      const ae = document.activeElement;
      if (!ae || ae === document.body) refocusVoiceBar();
    }, 200);
  });
  $('#submitVoice').addEventListener('click', submitVoiceText);

  // ---------- Init ----------
  // Auto-focus the Wispr Flow Live Stream input on load and keep it focused.
  setTimeout(refocusVoiceBar, 300);
  window.addEventListener('focus', refocusVoiceBar);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(refocusVoiceBar, 150); });
  setInterval(refocusVoiceBar, 4000);
  // Unlock audio context on first user gesture (for the chime + speech).
  document.addEventListener('pointerdown', function unlock() {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === 'suspended') ctx.resume();
    } catch (_) {}
    document.removeEventListener('pointerdown', unlock);
  }, { once: true });

  // Language bar: one-tap translation
  $('.lang-chip').forEach(chip => chip.addEventListener('click', () => {
    $('.lang-chip').forEach(c => c.classList.remove('active'));
    chip.classList.add('active');
    currentLang = chip.dataset.lang;
    localStorage.setItem('rasoiflow_lang', currentLang);
    render();
  }));
  // Restore saved language
  const savedLang = localStorage.getItem('rasoiflow_lang');
  if (savedLang && I18N[savedLang]) {
    currentLang = savedLang;
    $('.lang-chip').forEach(c => c.classList.toggle('active', c.dataset.lang === savedLang));
  }

  refreshState().then(() => {
    if (!Object.keys(state.kitchens).length) openModal('kitchenModal');
  });
})();
