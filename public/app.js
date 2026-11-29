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

  const LANG_BCP47 = {
    en: 'en-IN',
    hi: 'hi-IN',
    mr: 'mr-IN',
    gu: 'gu-IN',
    ta: 'ta-IN',
    bn: 'bn-IN'
  };

  // ---------- i18n: instant UI + order card translation ----------
  const I18N = {
    en: {
      _name: 'English', _voicePrefix: 'One order from ',
      wisprStreamTitle: 'Wispr Flow Live Stream',
      voicePlaceholder: 'Wispr Flow Live Stream — speak any language, auto-submits 1.2s after you stop…',
      voiceHint: 'Speak anywhere using Wispr Flow (auto-detects every language) — or type directly here if testing without Wispr Flow.',
      submitBtn: 'Submit',
      autoSending: 'auto-send in 1.2s…',
      kitchenPrepBoard: 'Kitchen Prep Board', totalRaw: 'Total Raw Ingredients Needed',
      menuIngredients: 'Menu & Ingredients', simulate: 'Simulate Incoming Orders',
      shortAlerts: 'Short, non-disturbing source alerts', activeOrders: 'Across all active (new/preparing) orders',
      all: 'All', new: 'New', preparing: 'Preparing', packed: 'Packed',
      markPacked: 'Mark packed', togglePayment: 'Toggle payment', delete: 'Delete', edit: 'Edit',
      whatsappReceipt: 'WhatsApp Receipt', addDish: '+ Add Dish', newKitchen: '+ Kitchen',
      payment: 'Payment', pending: 'Pending', paid: 'Paid', note: 'Note',
      customDishTag: 'Custom Dish — add ingredients to track raw materials',
      less_spicy: 'Less Spicy', extra_spicy: 'Extra Spicy', less_oil: 'Less Oil',
      extra_cheese: 'Extra Cheese', no_onion: 'No Onion', jain: 'Jain', less_salt: 'Less Salt', sweet: 'Sweet',
      no_onion_garlic: 'No Onion-Garlic',
      zomato: 'Zomato', swiggy: 'Swiggy', whatsapp: 'WhatsApp', phone: 'Phone',
      orderFrom: 'Order from', orderAdded: 'Order added from', incomingOrder: 'Incoming', order: 'order',
      noKitchen: 'No kitchen selected', noKitchenYet: 'No kitchen yet',
      noKitchenShort: 'No kitchen selected.', createOrLoad: 'Create or load a kitchen first.',
      noActiveOrders: 'No active orders yet.', noOrders: 'No orders here yet. Simulate one above or speak an order.',
      noDishes: 'No dishes yet. Add one with “+ Add Dish” or by voice.',
      dishAdded: 'Dish added', dishUpdated: 'Dish updated', orderPacked: 'Order packed',
      translate: 'Translate:', noItems: 'No items', customer: 'Customer',
      addDishTitle: 'Add Dish', editDishTitle: 'Edit Dish', dishNameLabel: 'Dish name',
      ingredientsLabel: 'Ingredients per serving', addIngredientBtn: '+ Add ingredient',
      saveDishBtn: 'Save Dish', cancelBtn: 'Cancel', closeBtn: 'Close',
      createKitchenTitle: 'Create Cloud Kitchen', kitchenNameLabel: 'Kitchen name',
      loadSampleBtn: 'Load Sample Cloud Kitchen (1-click)', createBtn: 'Create',
      receiptTitle: 'WhatsApp Receipt', copyBtn: 'Copy', shareWaBtn: 'Share on WhatsApp',
      autoVoice: 'Auto (match language)'
    },
    hi: {
      _name: 'हिन्दी', _voicePrefix: 'एक ऑर्डर ', _voiceSuffix: ' से',
      wisprStreamTitle: 'Wispr Flow लाइव स्ट्रीम',
      voicePlaceholder: 'Wispr Flow लाइव स्ट्रीम — किसी भी भाषा में बोलें, रुकने के 1.2 सेकंड बाद अपने आप सबमिट होगा…',
      voiceHint: 'Wispr Flow से कहीं भी बोलें (हर भाषा अपने आप पहचानता है) — या बिना Wispr Flow के टेस्ट करने के लिए यहाँ टाइप करें।',
      submitBtn: 'भेजें',
      autoSending: '1.2 सेकंड में अपने आप भेजेगा…',
      kitchenPrepBoard: 'किचन प्रिप बोर्ड', totalRaw: 'कुल कच्चा माल ज़रूरी',
      menuIngredients: 'मेनू और सामग्री', simulate: 'ऑर्डर सिम्युलेट करें',
      shortAlerts: 'छोटे, बिना परेशानी वाले स्रोत अलर्ट', activeOrders: 'सभी सक्रिय (नए/तैयार) ऑर्डर में',
      all: 'सभी', new: 'नया', preparing: 'तैयार हो रहा', packed: 'पैक हो गया',
      markPacked: 'पैक करें', togglePayment: 'भुगतान बदलें', delete: 'हटाएँ', edit: 'बदलें',
      whatsappReceipt: 'व्हाट्सएप रसीद', addDish: '+ डिश जोड़ें', newKitchen: '+ किचन',
      payment: 'भुगतान', pending: 'बाकी', paid: 'हो गया', note: 'टिप्पणी',
      customDishTag: 'नई डिश — कच्चा माल ट्रैक करने के लिए सामग्री जोड़ें',
      less_spicy: 'कम तीखा', extra_spicy: 'ज़्यादा तीखा', less_oil: 'कम तेल',
      extra_cheese: 'ज़्यादा चीज़', no_onion: 'बिना प्याज़', jain: 'जैन', less_salt: 'कम नमक', sweet: 'मीठा',
      no_onion_garlic: 'बिना प्याज-लहसुन',
      zomato: 'ज़ोमैटो', swiggy: 'स्विगी', whatsapp: 'व्हाट्सएप', phone: 'फ़ोन',
      orderFrom: 'ऑर्डर', orderAdded: 'ऑर्डर जोड़ा गया:', incomingOrder: 'नया', order: 'ऑर्डर',
      noKitchen: 'कोई किचन चुना नहीं', noKitchenYet: 'अभी कोई किचन नहीं',
      noKitchenShort: 'कोई किचन नहीं चुना गया।', createOrLoad: 'पहले किचन बनाएँ या लोड करें।',
      noActiveOrders: 'अभी कोई सक्रिय ऑर्डर नहीं।', noOrders: 'अभी कोई ऑर्डर नहीं। ऊपर सिम्युलेट करें या बोलें।',
      noDishes: 'अभी कोई डिश नहीं। “+ डिश जोड़ें” या बोलकर जोड़ें।',
      dishAdded: 'डिश जोड़ी गई', dishUpdated: 'डिश अपडेट हुई', orderPacked: 'ऑर्डर पैक हुआ',
      translate: 'अनुवाद:', noItems: 'कोई आइटम नहीं', customer: 'ग्राहक',
      addDishTitle: 'डिश जोड़ें', editDishTitle: 'डिश बदलें', dishNameLabel: 'डिश का नाम',
      ingredientsLabel: 'प्रति सर्विंग सामग्री', addIngredientBtn: '+ सामग्री जोड़ें',
      saveDishBtn: 'डिश सहेजें', cancelBtn: 'रद्द करें', closeBtn: 'बंद करें',
      createKitchenTitle: 'क्लाउड किचन बनाएँ', kitchenNameLabel: 'किचन का नाम',
      loadSampleBtn: 'सैंपल क्लाउड किचन लोड करें (1-क्लिक)', createBtn: 'बनाएँ',
      receiptTitle: 'व्हाट्सएप रसीद', copyBtn: 'कॉपी करें', shareWaBtn: 'व्हाट्सएप पर भेजें',
      autoVoice: 'ऑटो (चुनी भाषा)'
    },
    mr: {
      _name: 'मराठी', _voicePrefix: 'एक ऑर्डर ', _voiceSuffix: ' कडून',
      wisprStreamTitle: 'Wispr Flow लाइव्ह स्ट्रीम',
      voicePlaceholder: 'Wispr Flow लाइव्ह स्ट्रीम — कोणत्याही भाषेत बोला, थांबल्यानंतर 1.2 सेकंदात आपोआप सबमिट होईल…',
      voiceHint: 'Wispr Flow वापरून कुठेही बोला (सर्व भाषा आपोआप ओळखतो) — किंवा Wispr Flow शिवाय तपासण्यासाठी येथे टाइप करा.',
      submitBtn: 'पाठवा',
      autoSending: '1.2 सेकंदात आपोआप पाठवेल…',
      kitchenPrepBoard: 'किचन प्रेप बोर्ड', totalRaw: 'एकूण कच्चा माल हवा',
      menuIngredients: 'मेनू आणि सामग्री', simulate: 'ऑर्डर सिम्युलेट करा',
      shortAlerts: 'लहान, त्रास न देणारे स्रोत अलर्ट', activeOrders: 'सर्व सक्रिय (नवीन/तयार) ऑर्डरमध्ये',
      all: 'सर्व', new: 'नवीन', preparing: 'तयार होत आहे', packed: 'पॅक झाले',
      markPacked: 'पॅक करा', togglePayment: 'पेमेंट बदला', delete: 'काढा', edit: 'संपादा',
      whatsappReceipt: 'व्हॉट्सॲप पावती', addDish: '+ डिश जोडा', newKitchen: '+ किचन',
      payment: 'पेमेंट', pending: 'बाकी', paid: 'झाले', note: 'टीप',
      customDishTag: 'नवीन डिश — कच्चा माल ट्रॅक करण्यासाठी सामग्री जोडा',
      less_spicy: 'कमी तिखट', extra_spicy: 'जास्त तिखट', less_oil: 'कमी तेल',
      extra_cheese: 'जास्त चीज', no_onion: 'कांदा नाही', jain: 'जैन', less_salt: 'कमी मीठ', sweet: 'गोड',
      no_onion_garlic: 'कांदा-लसूण नाही',
      zomato: 'झोमाटो', swiggy: 'स्विगी', whatsapp: 'व्हॉट्सॲप', phone: 'फोन',
      orderFrom: 'ऑर्डर', orderAdded: 'ऑर्डर जोडला:', incomingOrder: 'येणारा', order: 'ऑर्डर',
      noKitchen: 'किचन निवडले नाही', noKitchenYet: 'किचन नाही',
      noKitchenShort: 'किचन नाही.', createOrLoad: 'आधी किचन बनवा किंवा लोड करा.',
      noActiveOrders: 'अजून कोणतेही सक्रिय ऑर्डर नाहीत.', noOrders: 'अजून ऑर्डर नाहीत. वर सिम्युलेट करा किंवा बोला.',
      noDishes: 'अजून डिश नाहीत. बोलून किंवा “+ डिश जोडा” ने जोडा.',
      dishAdded: 'डिश जोडली', dishUpdated: 'डिश अपडेट झाली', orderPacked: 'ऑर्डर पॅक झाला',
      translate: 'भाषांतर:', noItems: 'आयटम नाहीत', customer: 'ग्राहक',
      addDishTitle: 'डिश जोडा', editDishTitle: 'डिश संपादा', dishNameLabel: 'डिशचे नाव',
      ingredientsLabel: 'प्रति सर्व्हिंग सामग्री', addIngredientBtn: '+ सामग्री जोडा',
      saveDishBtn: 'डिश जतन करा', cancelBtn: 'रद्द करा', closeBtn: 'बंद करा',
      createKitchenTitle: 'क्लाउड किचन तयार करा', kitchenNameLabel: 'किचनचे नाव',
      loadSampleBtn: 'सॅम्पल क्लाउड किचन लोड करा (1-क्लिक)', createBtn: 'तयार करा',
      receiptTitle: 'व्हॉट्सॲप पावती', copyBtn: 'कॉपी करा', shareWaBtn: 'व्हॉट्सॲपवर पाठवा',
      autoVoice: 'ऑटो (निवडलेली भाषा)'
    },
    gu: {
      _name: 'ગુજરાતી', _voicePrefix: 'એક ઓર્ડર ', _voiceSuffix: ' થી',
      wisprStreamTitle: 'Wispr Flow લાઇવ સ્ટ્રીમ',
      voicePlaceholder: 'Wispr Flow લાઇવ સ્ટ્રીમ — કોઈપણ ભાષામાં બોલો, રોકાયા પછી 1.2 સેકન્ડમાં આપમેળે સબમિટ થશે…',
      voiceHint: 'Wispr Flow વડે ગમે ત્યાં બોલો (દરેક ભાષા આપમેળે ઓળખે છે) — અથવા Wispr Flow વગર ચકાસવા માટે અહીં ટાઇપ કરો.',
      submitBtn: 'મોકલો',
      autoSending: '1.2 સેકન્ડમાં આપમેળે મોકલશે…',
      kitchenPrepBoard: 'કિચન પ્રેપ બોર્ડ', totalRaw: 'કુલ કાચો માલ જોઈએ',
      menuIngredients: 'મેનુ અને સામગ્રી', simulate: 'ઓર્ડર સિમ્યુલેટ કરો',
      shortAlerts: 'ટૂંકા, ખલેલ ન પહોંચાડે તેવા સ્ત્રોત અલર્ટ', activeOrders: 'બધા સક્રિય (નવા/તૈયાર) ઓર્ડરમાં',
      all: 'બધા', new: 'નવો', preparing: 'તૈયાર થઈ રહ્યો', packed: 'પેક થયો',
      markPacked: 'પેક કરો', togglePayment: 'ચુકવણી બદલો', delete: 'કાઢી નાખો', edit: 'ફેરફાર',
      whatsappReceipt: 'વ્હોટ્સએપ રસીદ', addDish: '+ વાનગી ઉમેરો', newKitchen: '+ કિચન',
      payment: 'ચુકવણી', pending: 'બાકી', paid: 'થઈ ગયું', note: 'નોંધ',
      customDishTag: 'નવી વાનગી — કાચો માલ ટ્રેક કરવા સામગ્રી ઉમેરો',
      less_spicy: 'ઓછી મરચી', extra_spicy: 'વધુ મરચી', less_oil: 'ઓછું તેલ',
      extra_cheese: 'વધુ ચીઝ', no_onion: 'ડુંગળી નહીં', jain: 'જૈન', less_salt: 'ઓછું મીઠું', sweet: 'મીઠી',
      no_onion_garlic: 'ડુંગળી-લસણ નહીં',
      zomato: 'ઝોમાટો', swiggy: 'સ્વિગી', whatsapp: 'વ્હોટ્સએપ', phone: 'ફોન',
      orderFrom: 'ઓર્ડર', orderAdded: 'ઓર્ડર ઉમેરાયો:', incomingOrder: 'આવતો', order: 'ઓર્ડર',
      noKitchen: 'કિચન પસંદ નથી', noKitchenYet: 'હજુ કિચન નથી',
      noKitchenShort: 'કિચન નથી.', createOrLoad: 'પહેલા કિચન બનાવો અથવા લોડ કરો.',
      noActiveOrders: 'હજુ કોઈ સક્રિય ઓર્ડર નથી.', noOrders: 'હજુ ઓર્ડર નથી. ઉપર સિમ્યુલેટ કરો અથવા બોલો.',
      noDishes: 'હજુ વાનગી નથી. બોલીને અથવા “+ વાનગી ઉમેરો” થી ઉમેરો.',
      dishAdded: 'વાનગી ઉમેરાઈ', dishUpdated: 'વાનગી અપડેટ થઈ', orderPacked: 'ઓર્ડર પેક થયો',
      translate: 'અનુવાદ:', noItems: 'કોઈ વસ્તુ નથી', customer: 'ગ્રાહક',
      addDishTitle: 'વાનગી ઉમેરો', editDishTitle: 'વાનગી બદલો', dishNameLabel: 'વાનગીનું નામ',
      ingredientsLabel: 'પ્રતિ સર્વિંગ સામગ્રી', addIngredientBtn: '+ સામગ્રી ઉમેરો',
      saveDishBtn: 'વાનગી સાચવો', cancelBtn: 'રદ કરો', closeBtn: 'બંધ કરો',
      createKitchenTitle: 'ક્લાઉડ કિચન બનાવો', kitchenNameLabel: 'કિચનનું નામ',
      loadSampleBtn: 'સેમ્પલ ક્લાઉડ કિચન લોડ કરો (1-ક્લિક)', createBtn: 'બનાવો',
      receiptTitle: 'વ્હોટ્સએપ રસીદ', copyBtn: 'કોપી કરો', shareWaBtn: 'વ્હોટ્સએપ પર શેર કરો',
      autoVoice: 'ઓટો (પસંદ કરેલી ભાષા)'
    },
    ta: {
      _name: 'தமிழ்', _voicePrefix: 'ஒரு ஆர்டர் ', _voiceSuffix: ' இலிருந்து',
      wisprStreamTitle: 'Wispr Flow நேரடி ஸ்ட்ரீம்',
      voicePlaceholder: 'Wispr Flow நேரடி ஸ்ட்ரீம் — எந்த மொழியிலும் பேசுங்கள், நிறுத்திய 1.2 வினாடியில் தானாக அனுப்பும்…',
      voiceHint: 'Wispr Flow மூலம் எங்கும் பேசுங்கள் (எல்லா மொழிகளையும் தானாக அறியும்) — அல்லது Wispr Flow இல்லாமல் சோதிக்க இங்கே தட்டச்சு செய்யவும்.',
      submitBtn: 'அனுப்பு',
      autoSending: '1.2 வினாடியில் தானாக அனுப்பும்…',
      kitchenPrepBoard: 'சமையலறை தயாரிப்பு பலகை', totalRaw: 'மொத்த மூலப்பொருள் தேவை',
      menuIngredients: 'மெனு மற்றும் பொருட்கள்', simulate: 'ஆர்டர்களை உருவாக்கு',
      shortAlerts: 'சிறிய, இடையூறில்லாத மூல அறிவிப்புகள்', activeOrders: 'அனைத்து செயலில் உள்ள ஆர்டர்களில்',
      all: 'அனைத்தும்', new: 'புதிய', preparing: 'தயாரிக்கிறது', packed: 'பேக் செய்யப்பட்டது',
      markPacked: 'பேக் செய்', togglePayment: 'கட்டணம் மாற்று', delete: 'நீக்கு', edit: 'திருத்து',
      whatsappReceipt: 'வாட்ஸ்அப் ரசீது', addDish: '+ உணவு சேர்', newKitchen: '+ சமையலறை',
      payment: 'கட்டணம்', pending: 'நிலுவை', paid: 'செலுத்தப்பட்டது', note: 'குறிப்பு',
      customDishTag: 'புதிய உணவு — மூலப்பொருள் கண்காணிக்க பொருட்கள் சேர்க்கவும்',
      less_spicy: 'குறைவான காரம்', extra_spicy: 'அதிக காரம்', less_oil: 'குறைவான எண்ணெய்',
      extra_cheese: 'அதிக சீஸ்', no_onion: 'வெங்காயம் இல்லை', jain: 'ஜைன்', less_salt: 'குறைவான உப்பு', sweet: 'இனிப்பு',
      no_onion_garlic: 'வெங்காயம்-பூண்டு இல்லை',
      zomato: 'சோமாட்டோ', swiggy: 'ஸ்விகி', whatsapp: 'வாட்ஸ்அப்', phone: 'போன்',
      orderFrom: 'ஆர்டர்', orderAdded: 'ஆர்டர் சேர்க்கப்பட்டது:', incomingOrder: 'வரும்', order: 'ஆர்டர்',
      noKitchen: 'சமையலறை தேர்ந்தெடுக்கப்படவில்லை', noKitchenYet: 'சமையலறை இல்லை',
      noKitchenShort: 'சமையலறை இல்லை.', createOrLoad: 'முதலில் சமையலறை உருவாக்கு அல்லது ஏற்று.',
      noActiveOrders: 'இன்னும் செயலில் ஆர்டர்கள் இல்லை.', noOrders: 'இன்னும் ஆர்டர்கள் இல்லை. மேலே உருவாக்கு அல்லது பேசு.',
      noDishes: 'இன்னும் உணவுகள் இல்லை. பேசி அல்லது “+ உணவு சேர்” இல் சேர்க்கவும்.',
      dishAdded: 'உணவு சேர்க்கப்பட்டது', dishUpdated: 'உணவு புதுப்பிக்கப்பட்டது', orderPacked: 'ஆர்டர் பேக் செய்யப்பட்டது',
      translate: 'மொழிபெயர்:', noItems: 'பொருட்கள் இல்லை', customer: 'வாடிக்கையாளர்',
      addDishTitle: 'உணவு சேர்', editDishTitle: 'உணவு திருத்து', dishNameLabel: 'உணவு பெயர்',
      ingredientsLabel: 'ஒரு அளவிற்கு தேவையான பொருட்கள்', addIngredientBtn: '+ பொருள் சேர்',
      saveDishBtn: 'உணவை சேமி', cancelBtn: 'ரத்து செய்', closeBtn: 'மூடு',
      createKitchenTitle: 'கிளவுட் சமையலறை உருவாக்கு', kitchenNameLabel: 'சமையலறை பெயர்',
      loadSampleBtn: 'மாதிரி சமையலறை ஏற்று (1-கிளிக்)', createBtn: 'உருவாக்கு',
      receiptTitle: 'வாட்ஸ்அப் ரசீது', copyBtn: 'நகலெடு', shareWaBtn: 'வாட்ஸ்அப்பில் பகிர்',
      autoVoice: 'தானியங்கி (தேர்ந்த மொழி)'
    },
    bn: {
      _name: 'বাংলা', _voicePrefix: 'একটি অর্ডার ', _voiceSuffix: ' থেকে',
      wisprStreamTitle: 'Wispr Flow লাইভ স্ট্রিম',
      voicePlaceholder: 'Wispr Flow লাইভ স্ট্রিম — যেকোনো ভাষায় বলুন, থামার ১.২ সেকেন্ড পর স্বয়ংক্রিয়ভাবে জমা হবে…',
      voiceHint: 'Wispr Flow দিয়ে যেকোনো জায়গায় বলুন (সব ভাষা স্বয়ংক্রিয়ভাবে চেনে) — অথবা Wispr Flow ছাড়া পরীক্ষা করতে এখানে টাইপ করুন।',
      submitBtn: 'জমা দিন',
      autoSending: '১.২ সেকেন্ডে স্বয়ংক্রিয়ভাবে পাঠাবে…',
      kitchenPrepBoard: 'কিচেন প্রেপ বোর্ড', totalRaw: 'মোট কাঁচামাল দরকার',
      menuIngredients: 'মেনু এবং উপকরণ', simulate: 'অর্ডার সিমুলেট করুন',
      shortAlerts: 'ছোট, বিরক্তিকর নয় এমন সোর্স অ্যালার্ট', activeOrders: 'সব সক্রিয় (নতুন/প্রস্তুত) অর্ডারে',
      all: 'সব', new: 'নতুন', preparing: 'প্রস্তুত হচ্ছে', packed: 'প্যাক হয়েছে',
      markPacked: 'প্যাক করুন', togglePayment: 'পেমেন্ট বদলান', delete: 'মুছুন', edit: 'সম্পাদনা',
      whatsappReceipt: 'হোয়াটসঅ্যাপ রসিদ', addDish: '+ ডিশ যোগ করুন', newKitchen: '+ কিচেন',
      payment: 'পেমেন্ট', pending: 'বাকি', paid: 'হয়ে গেছে', note: 'নোট',
      customDishTag: 'নতুন ডিশ — কাঁচামাল ট্র্যাক করতে উপকরণ যোগ করুন',
      less_spicy: 'কম ঝাল', extra_spicy: 'বেশি ঝাল', less_oil: 'কম তেল',
      extra_cheese: 'বেশি চিজ', no_onion: 'পেঁয়াজ নেই', jain: 'জৈন', less_salt: 'কম নুন', sweet: 'মিষ্টি',
      no_onion_garlic: 'পেঁয়াজ-রসুন নেই',
      zomato: 'জোমাটো', swiggy: 'সুইগি', whatsapp: 'হোয়াটসঅ্যাপ', phone: 'ফোন',
      orderFrom: 'অর্ডার', orderAdded: 'অর্ডার যোগ হয়েছে:', incomingOrder: 'আসা', order: 'অর্ডার',
      noKitchen: 'কিচেন নির্বাচিত নয়', noKitchenYet: 'কিচেন নেই',
      noKitchenShort: 'কিচেন নেই।', createOrLoad: 'আগে কিচেন তৈরি বা লোড করুন।',
      noActiveOrders: 'এখনো কোনো সক্রিয় অর্ডার নেই।', noOrders: 'এখনো অর্ডার নেই। উপরে সিমুলেট করুন বা বলুন।',
      noDishes: 'এখনো ডিশ নেই। বলে বা “+ ডিশ যোগ করুন” এ যোগ করুন।',
      dishAdded: 'ডিশ যোগ হয়েছে', dishUpdated: 'ডিশ আপডেট হয়েছে', orderPacked: 'অর্ডার প্যাক হয়েছে',
      translate: 'অনুবাদ:', noItems: 'কোনো আইটেম নেই', customer: 'গ্রাহক',
      addDishTitle: 'ডিশ যোগ করুন', editDishTitle: 'ডিশ সম্পাদনা', dishNameLabel: 'ডিশের নাম',
      ingredientsLabel: 'প্রতি সার্ভিং উপকরণ', addIngredientBtn: '+ উপকরণ যোগ করুন',
      saveDishBtn: 'ডিশ সংরক্ষণ করুন', cancelBtn: 'বাতিল', closeBtn: 'বন্ধ করুন',
      createKitchenTitle: 'ক্লাউড কিচেন তৈরি করুন', kitchenNameLabel: 'কিচেনের নাম',
      loadSampleBtn: 'স্যাম্পল ক্লাউড কিচেন লোড করুন (১-ক্লিক)', createBtn: 'তৈরি করুন',
      receiptTitle: 'হোয়াটসঅ্যাপ রসিদ', copyBtn: 'কপি করুন', shareWaBtn: 'হোয়াটসঅ্যাপে শেয়ার করুন',
      autoVoice: 'অটো (নির্বাচিত ভাষা)'
    }
  };

  // Offline culinary phrase + word dictionary for translating English dishes,
  // ingredients, units, customer names, and areas on incoming order cards.
  const FOOD_DICT = {
    // Full phrases
    'paneer bhurji tiffin': { hi: 'पनीर भुर्जी टिफिन', mr: 'पनीर भुर्जी टिफिन', gu: 'પનીર ભુરજી ટિફિન', ta: 'பன்னீர் புர்ஜி டிபன்', bn: 'পনির ভুর্জি টিফিন' },
    'paneer tiffin': { hi: 'पनीर टिफिन', mr: 'पनीर टिफिन', gu: 'પનીર ટિફિન', ta: 'பன்னீர் டிபன்', bn: 'পনির টিফিন' },
    'dal khichdi': { hi: 'दाल खिचड़ी', mr: 'डाळ खिचडी', gu: 'દાળ ખીચડી', ta: 'பருப்பு கிச்சடி', bn: 'ডাল খিচুড়ি' },
    'paneer roll': { hi: 'पनीर रोल', mr: 'पनीर रोल', gu: 'પનીર રોલ', ta: 'பன்னீர் ரோல்', bn: 'পনির রোল' },
    'masala dosa': { hi: 'मसाला डोसा', mr: 'मसाला डोसा', gu: 'મસાલા ઢોસા', ta: 'மசாலா தோசை', bn: 'মসালা দোসা' },
    'generic tiffin': { hi: 'सामान्य टिफिन', mr: 'सामान्य टिफिन', gu: 'સામાન્ય ટિફિન', ta: 'சாதாரண டிபன்', bn: 'সাধারণ টিফিন' },
    'moong dal': { hi: 'मूंग दाल', mr: 'मूग डाळ', gu: 'મગની દાળ', ta: 'பாசிப்பருப்பு', bn: 'মুগ ডাল' },
    'toor dal': { hi: 'तूर दाल', mr: 'तूर डाळ', gu: 'તુવેર દાળ', ta: 'துவரம்பருப்பு', bn: 'অড়হর ডাল' },
    'chana dal': { hi: 'चना दाल', mr: 'हरभरा डाळ', gu: 'ચણાની દાળ', ta: 'கடலைப்பருப்பு', bn: 'ছোলার ডাল' },
    'veg thali': { hi: 'वेज थाली', mr: 'व्हेज थाळी', gu: 'વેજ થાળી', ta: 'வெஜ் தாலி', bn: 'ভেজ থালি' },
    'aloo paratha': { hi: 'आलू पराठा', mr: 'बटाटा पराठा', gu: 'બટાકા પરાઠા', ta: 'ஆலு பரோட்டா', bn: 'আলু পরোটা' },
    'pav bhaji': { hi: 'पाव भाजी', mr: 'पाव भाजी', gu: 'પાંવ ભાજી', ta: 'பாவ் பாஜி', bn: 'পাও ভাজি' },
    'chole bhature': { hi: 'छोले भटूरे', mr: 'छोले भटुरे', gu: 'છોલે ભટુરે', ta: 'சோலே பட்டுரா', bn: 'ছোলে ভাটুরে' },
    'idli sambar': { hi: 'इडली सांभर', mr: 'इडली सांबार', gu: 'ઇડલી સાંભાર', ta: 'இட்லி சாம்பார்', bn: 'ইডলি সাম্বার' },
    'dal tadka': { hi: 'दाल तड़का', mr: 'डाळ तडका', gu: 'દાળ તડકા', ta: 'பருப்பு தட்கா', bn: 'ডাল তড়কা' },
    'palak paneer': { hi: 'पालक पनीर', mr: 'पालक पनीर', gu: 'પાલક પનીર', ta: 'பாலக் பன்னீர்', bn: 'পালং পনির' },
    'jeera rice': { hi: 'जीरा राइस', mr: 'जिरा राइस', gu: 'જીરા રાઇસ', ta: 'சீரக சாதம்', bn: 'জিরা রাইস' },
    // Individual words (dishes & ingredients)
    paneer: { hi: 'पनीर', mr: 'पनीर', gu: 'પનીર', ta: 'பன்னீர்', bn: 'পনির' },
    bhurji: { hi: 'भुर्जी', mr: 'भुर्जी', gu: 'ભુરજી', ta: 'புர்ஜி', bn: 'ভুর্জি' },
    tiffin: { hi: 'टिफिन', mr: 'टिफिन', gu: 'ટિફિન', ta: 'டிபன்', bn: 'টিফিন' },
    roti: { hi: 'रोटी', mr: 'पोळी', gu: 'રોટલી', ta: 'ரொட்டி', bn: 'রুটি' },
    chapati: { hi: 'चपाती', mr: 'चपाती', gu: 'રોટલી', ta: 'சப்பாத்தி', bn: 'চাপাতি' },
    paratha: { hi: 'पराठा', mr: 'पराठा', gu: 'પરાઠા', ta: 'பரோட்டா', bn: 'পরোটা' },
    naan: { hi: 'नान', mr: 'नान', gu: 'નાન', ta: 'நான்', bn: 'নান' },
    dal: { hi: 'दाल', mr: 'डाळ', gu: 'દાળ', ta: 'பருப்பு', bn: 'ডাল' },
    rice: { hi: 'चावल', mr: 'तांदूळ', gu: 'ચોખા', ta: 'அரிசி', bn: 'চাল' },
    khichdi: { hi: 'खिचड़ी', mr: 'खिचडी', gu: 'ખીચડી', ta: 'கிச்சடி', bn: 'খিচুড়ি' },
    ghee: { hi: 'घी', mr: 'तूप', gu: 'ઘી', ta: 'நெய்', bn: 'ঘি' },
    onion: { hi: 'प्याज़', mr: 'कांदा', gu: 'ડુંગળી', ta: 'வெங்காயம்', bn: 'পেঁয়াজ' },
    garlic: { hi: 'लहसुन', mr: 'लसूण', gu: 'લસણ', ta: 'பூண்டு', bn: 'রসুন' },
    ginger: { hi: 'अदरक', mr: 'आले', gu: 'આદુ', ta: 'இஞ்சி', bn: 'আদা' },
    tomato: { hi: 'टमाटर', mr: 'टोमॅटो', gu: 'ટમેટા', ta: 'தக்காளி', bn: 'টমেটো' },
    potato: { hi: 'आलू', mr: 'बटाटा', gu: 'બટાકા', ta: 'உருளைக்கிழங்கு', bn: 'আলু' },
    aloo: { hi: 'आलू', mr: 'बटाटा', gu: 'બટાકા', ta: 'ஆலு', bn: 'আলু' },
    oil: { hi: 'तेल', mr: 'तेल', gu: 'તેલ', ta: 'எண்ணெய்', bn: 'তেল' },
    butter: { hi: 'मक्खन', mr: 'लोणी', gu: 'માખણ', ta: 'வெண்ணெய்', bn: 'মাখন' },
    cheese: { hi: 'चीज़', mr: 'चीज', gu: 'ચીઝ', ta: 'சீஸ்', bn: 'চিজ' },
    salt: { hi: 'नमक', mr: 'मीठ', gu: 'મીઠું', ta: 'உப்பு', bn: 'নুন' },
    sugar: { hi: 'चीनी', mr: 'साखर', gu: 'ખાંડ', ta: 'சர்க்கரை', bn: 'চিনি' },
    milk: { hi: 'दूध', mr: 'दूध', gu: 'દૂધ', ta: 'பால்', bn: 'দুধ' },
    curd: { hi: 'दही', mr: 'दही', gu: 'દહીં', ta: 'தயிர்', bn: 'দই' },
    water: { hi: 'पानी', mr: 'पाणी', gu: 'પાણી', ta: 'தண்ணீர்', bn: 'জল' },
    atta: { hi: 'आटा', mr: 'पीठ', gu: 'લોટ', ta: 'கோதுமை மாவு', bn: 'আটা' },
    flour: { hi: 'आटा', mr: 'पीठ', gu: 'લોટ', ta: 'மாவு', bn: 'ময়দা' },
    peas: { hi: 'मटर', mr: 'मटार', gu: 'વટાણા', ta: 'பட்டாணி', bn: 'মটরশুঁটি' },
    matar: { hi: 'मटर', mr: 'मटार', gu: 'વટાણા', ta: 'மட்டர்', bn: 'মটর' },
    palak: { hi: 'पालक', mr: 'पालक', gu: 'પાલક', ta: 'பாலக்', bn: 'পালং' },
    chilli: { hi: 'मिर्च', mr: 'मिरची', gu: 'મરચું', ta: 'மிளகாய்', bn: 'লঙ্কা' },
    turmeric: { hi: 'हल्दी', mr: 'हळद', gu: 'હળદર', ta: 'மஞ்சள்', bn: 'হলুদ' },
    cumin: { hi: 'जीरा', mr: 'जिरे', gu: 'જીરું', ta: 'சீரகம்', bn: 'জিরা' },
    jeera: { hi: 'जीरा', mr: 'जिरे', gu: 'જીરું', ta: 'சீரகம்', bn: 'জিরা' },
    coriander: { hi: 'धनिया', mr: 'कोथिंबीर', gu: 'ધાણા', ta: 'கொத்தமல்லி', bn: 'ধনে' },
    roll: { hi: 'रोल', mr: 'रोल', gu: 'રોલ', ta: 'ரோல்', bn: 'রোল' },
    masala: { hi: 'मसाला', mr: 'मसाला', gu: 'મસાલા', ta: 'மசாலா', bn: 'মসালা' },
    dosa: { hi: 'डोसा', mr: 'डोसा', gu: 'ઢોસા', ta: 'தோசை', bn: 'দোসা' },
    idli: { hi: 'इडली', mr: 'इडली', gu: 'ઇડલી', ta: 'இட்லி', bn: 'ইডলি' },
    vada: { hi: 'वड़ा', mr: 'वडा', gu: 'વડા', ta: 'வடை', bn: 'বড়া' },
    sambar: { hi: 'सांभर', mr: 'सांबार', gu: 'સાંભાર', ta: 'சாம்பார்', bn: 'সাম্বার' },
    chutney: { hi: 'चटनी', mr: 'चटणी', gu: 'ચટણી', ta: 'சட்னி', bn: 'চাটনি' },
    thali: { hi: 'थाली', mr: 'थाळी', gu: 'થાળી', ta: 'தாலி', bn: 'থালি' },
    combo: { hi: 'कॉम्बो', mr: 'कॉम्बो', gu: 'કોમ્બો', ta: 'காம்போ', bn: 'কম্বো' },
    plate: { hi: 'प्लेट', mr: 'प्लेट', gu: 'પ્લેટ', ta: 'தட்டு', bn: 'প্লেট' },
    veg: { hi: 'वेज', mr: 'व्हेज', gu: 'વેજ', ta: 'வெஜ்', bn: 'ভেজ' },
    special: { hi: 'स्पेशल', mr: 'स्पेशल', gu: 'સ્પેશિયલ', ta: 'ஸ்பெஷல்', bn: 'স্পেশাল' },
    plain: { hi: 'सादा', mr: 'साधा', gu: 'સાદો', ta: 'சாதா', bn: 'সাদা' },
    poha: { hi: 'पोहा', mr: 'पोहे', gu: 'પૌંઆ', ta: 'அவல்', bn: 'চিঁড়ে' },
    upma: { hi: 'उपमा', mr: 'उपमा', gu: 'ઉપમા', ta: 'உப்புமா', bn: 'উপমা' },
    biryani: { hi: 'बिरयानी', mr: 'बिर्याणी', gu: 'બિરયાની', ta: 'பிரியாணி', bn: 'বিরিয়ানি' },
    pulao: { hi: 'पुलाव', mr: 'पुलाव', gu: 'પુલાવ', ta: 'புலாவ்', bn: 'পোলাও' },
    curry: { hi: 'करी', mr: 'करी', gu: 'કરી', ta: 'கறி', bn: 'কারি' },
    sabzi: { hi: 'सब्ज़ी', mr: 'भाजी', gu: 'શાક', ta: 'சப்ஜி', bn: 'সবজি' },
    tadka: { hi: 'तड़का', mr: 'तडका', gu: 'તડકા', ta: 'தாளிப்பு', bn: 'তড়কা' },
    chole: { hi: 'छोले', mr: 'छोले', gu: 'છોલે', ta: 'சோலே', bn: 'ছোলে' },
    rajma: { hi: 'राजमा', mr: 'राजमा', gu: 'રાજમા', ta: 'ராஜ்மா', bn: 'রাজমা' },
    kadhi: { hi: 'कढ़ी', mr: 'कढी', gu: 'કઢી', ta: 'கடி', bn: 'কড়ি' },
    samosa: { hi: 'समोसा', mr: 'समोसा', gu: 'સમોસા', ta: 'சமோசா', bn: 'সিঙাড়া' },
    dhokla: { hi: 'ढोकला', mr: 'ढोकळा', gu: 'ઢોકળા', ta: 'டோக்ளா', bn: 'ধোকলা' },
    thepla: { hi: 'थेपला', mr: 'थेपला', gu: 'થેપલા', ta: 'தேப்லா', bn: 'থেপলা' },
    raita: { hi: 'रायता', mr: 'रायता', gu: 'રાયતું', ta: 'ராய்த்தா', bn: 'রায়তা' },
    lassi: { hi: 'लस्सी', mr: 'लस्सी', gu: 'લસ્સી', ta: 'லஸ்ஸி', bn: 'লস্যি' },
    chai: { hi: 'चाय', mr: 'चहा', gu: 'ચા', ta: 'தேநீர்', bn: 'চা' },
    halwa: { hi: 'हलवा', mr: 'शिरा', gu: 'શીરો', ta: 'அல்வா', bn: 'হালুয়া' },
    kheer: { hi: 'खीर', mr: 'खीर', gu: 'ખીર', ta: 'பாயசம்', bn: 'পায়েস' },
    chicken: { hi: 'चिकन', mr: 'चिकन', gu: 'ચિકન', ta: 'சிக்கன்', bn: 'চিকেন' },
    egg: { hi: 'अंडा', mr: 'अंडे', gu: 'ઈંડું', ta: 'முட்டை', bn: 'ডিম' },
    fish: { hi: 'मछली', mr: 'मासे', gu: 'માછલી', ta: 'மீன்', bn: 'মাছ' }
  };

  const UNIT_DICT = {
    g: { hi: 'ग्राम', mr: 'ग्रॅम', gu: 'ગ્રામ', ta: 'கிராம்', bn: 'গ্রাম' },
    kg: { hi: 'किलो', mr: 'किलो', gu: 'કિલો', ta: 'கிலோ', bn: 'কেজি' },
    ml: { hi: 'मिली', mr: 'मिली', gu: 'મિલી', ta: 'மி.லி', bn: 'মিলি' },
    l: { hi: 'लीटर', mr: 'लिटर', gu: 'લિટર', ta: 'லிட்டர்', bn: 'লিটার' },
    pcs: { hi: 'पीस', mr: 'नग', gu: 'નંગ', ta: 'எண்ணிக்கை', bn: 'টি' },
    pc: { hi: 'पीस', mr: 'नग', gu: 'નંગ', ta: 'எண்ணிக்கை', bn: 'টি' },
    cup: { hi: 'कप', mr: 'कप', gu: 'કપ', ta: 'கப்', bn: 'কাপ' },
    tbsp: { hi: 'बड़ा चम्मच', mr: 'चमचा', gu: 'ચમચો', ta: 'மேசைக்கரண்டி', bn: 'টেবিল চামচ' },
    tsp: { hi: 'चम्मच', mr: 'चमचा', gu: 'ચમચી', ta: 'தேக்கரண்டி', bn: 'চা চামচ' }
  };

  const AREA_DICT = {
    powai: { hi: 'पवई', mr: 'पवई', gu: 'પવઈ', ta: 'பவாய்', bn: 'পাওয়াই' },
    andheri: { hi: 'अंधेरी', mr: 'अंधेरी', gu: 'અંધેરી', ta: 'அந்தேரி', bn: 'আন্ধেরি' },
    bandra: { hi: 'बांद्रा', mr: 'वांद्रे', gu: 'બાંદ્રા', ta: 'பாந்த்ரா', bn: 'বান্দ্রা' },
    dadar: { hi: 'दादर', mr: 'दादर', gu: 'દાદર', ta: 'தாதர்', bn: 'দাদর' },
    worli: { hi: 'वर्ली', mr: 'वरळी', gu: 'વરલી', ta: 'வொர்லி', bn: 'ওরলি' },
    juhu: { hi: 'जुहू', mr: 'जुहू', gu: 'જુહુ', ta: 'ஜுஹு', bn: 'জুহু' },
    goregaon: { hi: 'गोरेगांव', mr: 'गोरेगाव', gu: 'ગોરેગાંવ', ta: 'கோரேகான்', bn: 'গোরেগাঁও' },
    malad: { hi: 'मलाड', mr: 'मालाड', gu: 'મલાડ', ta: 'மலாட்', bn: 'মালাড' },
    thane: { hi: 'ठाणे', mr: 'ठाणे', gu: 'થાણે', ta: 'தானே', bn: 'থানে' },
    'navi mumbai': { hi: 'नवी मुंबई', mr: 'नवी मुंबई', gu: 'નવી મુંબઈ', ta: 'நவி மும்பை', bn: 'নভি মুম্বাই' },
    bkc: { hi: 'बीकेसी', mr: 'बीकेसी', gu: 'બીકેસી', ta: 'பிகேசி', bn: 'বিকেসি' },
    'lower parel': { hi: 'लोअर परेल', mr: 'लोअर परळ', gu: 'લોઅર પરેલ', ta: 'லோயர் பரேல்', bn: 'লোয়ার পারেল' }
  };

  const CUSTOMER_DICT = {
    priya: { hi: 'प्रिया', mr: 'प्रिया', gu: 'પ્રિયા', ta: 'பிரியா', bn: 'প্রিয়া' },
    rahul: { hi: 'राहुल', mr: 'राहुल', gu: 'રાહુલ', ta: 'ராகுல்', bn: 'রাহুল' },
    anjali: { hi: 'अंजलि', mr: 'अंजली', gu: 'અંજલિ', ta: 'அஞ்சலி', bn: 'অঞ্জলি' },
    vikram: { hi: 'विक्रम', mr: 'विक्रम', gu: 'વિક્રમ', ta: 'விக்ரம்', bn: 'বিক্রম' },
    sunita: { hi: 'सुनीता', mr: 'सुनीता', gu: 'સુનીતા', ta: 'சுனிதா', bn: 'সুনীতা' },
    arjun: { hi: 'अर्जुन', mr: 'अर्जुन', gu: 'અર્જુન', ta: 'அர்ஜுன்', bn: 'অর্জুন' },
    meera: { hi: 'मीरा', mr: 'मीरा', gu: 'મીરા', ta: 'மீரா', bn: 'মীরা' },
    customer: { hi: 'ग्राहक', mr: 'ग्राहक', gu: 'ગ્રાહક', ta: 'வாடிக்கையாளர்', bn: 'গ্রাহক' }
  };

  function t(key) {
    const lang = I18N[currentLang] || I18N.en;
    return lang[key] != null ? lang[key] : (I18N.en[key] != null ? I18N.en[key] : key);
  }

  function translateCulinary(text) {
    if (!text || currentLang === 'en') return text || '';
    const lower = String(text).toLowerCase().trim();
    if (FOOD_DICT[lower] && FOOD_DICT[lower][currentLang]) {
      return FOOD_DICT[lower][currentLang];
    }
    // Word-by-word translation with singular fallback
    const words = String(text).trim().split(/\s+/);
    const translated = words.map(w => {
      const lw = w.toLowerCase().replace(/[^a-z]/g, '');
      const sing = lw.length > 3 && lw.endsWith('s') ? lw.slice(0, -1) : lw;
      if (FOOD_DICT[lw] && FOOD_DICT[lw][currentLang]) return FOOD_DICT[lw][currentLang];
      if (FOOD_DICT[sing] && FOOD_DICT[sing][currentLang]) return FOOD_DICT[sing][currentLang];
      return w;
    });
    return translated.join(' ');
  }

  function tDish(name) { return translateCulinary(name); }
  function tIngredient(name) { return translateCulinary(name); }
  function tUnit(unit) {
    if (!unit || currentLang === 'en') return unit || '';
    const u = String(unit).toLowerCase().trim();
    return (UNIT_DICT[u] && UNIT_DICT[u][currentLang]) ? UNIT_DICT[u][currentLang] : unit;
  }
  function tAddress(addr) {
    if (!addr || currentLang === 'en') return addr || '';
    const a = String(addr).toLowerCase().trim();
    return (AREA_DICT[a] && AREA_DICT[a][currentLang]) ? AREA_DICT[a][currentLang] : addr;
  }
  function tCustomer(name) {
    if (!name || currentLang === 'en') return name || t('customer');
    const c = String(name).toLowerCase().trim();
    return (CUSTOMER_DICT[c] && CUSTOMER_DICT[c][currentLang]) ? CUSTOMER_DICT[c][currentLang] : name;
  }

  // Translate single or comma-separated dietary tags like "Less Spicy, No Onion-Garlic".
  function tNote(note) {
    if (!note) return '';
    const map = {
      'less spicy': 'less_spicy',
      'extra spicy': 'extra_spicy',
      'less oil': 'less_oil',
      'extra cheese': 'extra_cheese',
      'no onion': 'no_onion',
      'jain': 'jain',
      'less salt': 'less_salt',
      'sweet': 'sweet',
      'no onion-garlic': 'no_onion_garlic',
      'no onion garlic': 'no_onion_garlic'
    };
    return String(note).split(',').map(part => {
      const n = part.toLowerCase().trim();
      const key = map[n];
      return key ? t(key) : part.trim();
    }).filter(Boolean).join(', ');
  }

  function tSource(src) {
    const s = String(src || '').toLowerCase();
    if (s === 'zomato') return t('zomato');
    if (s === 'swiggy') return t('swiggy');
    if (/whats?app/.test(s)) return t('whatsapp');
    if (s === 'phone') return t('phone');
    return src || t('phone');
  }

  function tAlertPhrase(src) {
    const lang = I18N[currentLang] || I18N.en;
    const name = tSource(src);
    if (lang._voiceSuffix) return (lang._voicePrefix || '') + name + (lang._voiceSuffix || '');
    return (lang._voicePrefix || 'One order from ') + name;
  }

  // ---------- API ----------
  async function api(path, opts) {
    const res = await fetch(path, Object.assign({ headers: { 'Content-Type': 'application/json' } }, opts || {}));
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Request failed');
    }
    return res.json();
  }
  function refreshState() { return api('/api/state').then(s => { state = s; render(); }); }

  // ---------- Utils ----------
  function toast(msg) {
    const el = $('#toast'); el.textContent = msg; el.hidden = false;
    clearTimeout(el._t); el._t = setTimeout(() => { el.hidden = true; }, 2400);
  }
  function activeKitchen() { return state.activeKitchenId ? state.kitchens[state.activeKitchenId] : null; }
  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  // ---------- Voice personas & short spoken alerts ----------
  function loadVoices() {
    const sel = $('#voiceSelect');
    if (!sel || typeof speechSynthesis === 'undefined') return;
    const voices = speechSynthesis.getVoices();
    const prev = localStorage.getItem('rasoiflow_voice');
    sel.innerHTML = '';
    const autoOpt = document.createElement('option');
    autoOpt.textContent = t('autoVoice');
    autoOpt.value = '';
    sel.appendChild(autoOpt);
    voices.forEach((v, i) => {
      const opt = document.createElement('option');
      opt.value = String(i);
      opt.textContent = v.name + (v.lang ? ' (' + v.lang + ')' : '');
      sel.appendChild(opt);
    });
    if (prev != null && sel.querySelector('option[value="' + prev + '"]')) {
      sel.value = prev;
    }
  }
  if (typeof speechSynthesis !== 'undefined') {
    loadVoices();
    speechSynthesis.onvoiceschanged = loadVoices;
  }
  $('#voiceSelect').addEventListener('change', e => {
    localStorage.setItem('rasoiflow_voice', e.target.value);
    refocusVoiceBar();
  });

  function shortAnnounce(source) {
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
    if (typeof speechSynthesis !== 'undefined') {
      speechSynthesis.cancel();
      const phrase = tAlertPhrase(source);
      const u = new SpeechSynthesisUtterance(phrase);
      const targetLang = LANG_BCP47[currentLang] || 'en-IN';
      u.lang = targetLang;
      const voices = speechSynthesis.getVoices();
      const sel = $('#voiceSelect').value;
      if (sel && voices[+sel]) {
        u.voice = voices[+sel];
      } else if (voices.length) {
        const langPrefix = targetLang.split('-')[0].toLowerCase();
        const match = voices.find(v => (v.lang || '').toLowerCase() === targetLang.toLowerCase()) ||
          voices.find(v => (v.lang || '').toLowerCase().startsWith(langPrefix));
        if (match) u.voice = match;
      }
      u.rate = 1; u.pitch = 1; u.volume = 0.9;
      speechSynthesis.speak(u);
    }
  }

  // ---------- Ingredient totals ----------
  function computeTotals(k) {
    const totals = {};
    (k.orders || []).forEach(o => {
      if (o.status === 'packed') return;
      (o.items || []).forEach(it => {
        const dish = (k.dishes || []).find(d => d.id === it.dishId) ||
          (k.dishes || []).find(d => (d.name || '').toLowerCase() === (it.dishName || '').toLowerCase());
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

  function renderLabels() {
    document.documentElement.lang = currentLang;
    $$('[data-i18n]').forEach(el => {
      const key = el.dataset.i18n;
      if (key) el.textContent = t(key);
    });
    const voiceInputEl = $('#voiceInput');
    if (voiceInputEl) voiceInputEl.placeholder = t('voicePlaceholder');

    $$('.sim-btn').forEach(b => {
      const src = b.dataset.source;
      b.textContent = tSource(src) + ' ' + t('order');
    });
    $$('.chip').forEach(c => {
      const f = c.dataset.filter;
      if (f) c.textContent = t(f);
    });

    // Modal labels
    const dishTitle = $('#dishModalTitle');
    if (dishTitle) dishTitle.textContent = editingDishId ? t('editDishTitle') : t('addDishTitle');
    const dishNameLbl = $('#dishName')?.previousElementSibling;
    if (dishNameLbl) dishNameLbl.textContent = t('dishNameLabel');
    const ingLbl = $('#ingredientRows')?.previousElementSibling;
    if (ingLbl) ingLbl.textContent = t('ingredientsLabel');
    const addIngBtn = $('#addIngredientRow');
    if (addIngBtn) addIngBtn.textContent = t('addIngredientBtn');
    const saveDishBtn = $('#saveDishBtn');
    if (saveDishBtn) saveDishBtn.textContent = t('saveDishBtn');

    const kmTitle = $('#kitchenModal .modal-head h3');
    if (kmTitle) kmTitle.textContent = t('createKitchenTitle');
    const knLbl = $('#newKitchenName')?.previousElementSibling;
    if (knLbl) knLbl.textContent = t('kitchenNameLabel');
    const sampleBtn = $('#loadSampleBtn');
    if (sampleBtn) sampleBtn.textContent = t('loadSampleBtn');
    const createBtn = $('#createKitchenBtn');
    if (createBtn) createBtn.textContent = t('createBtn');

    const rmTitle = $('#receiptModal .modal-head h3');
    if (rmTitle) rmTitle.textContent = t('receiptTitle');
    const copyBtn = $('#copyReceiptBtn');
    if (copyBtn) copyBtn.textContent = t('copyBtn');
    const waBtn = $('#waShareBtn');
    if (waBtn) waBtn.textContent = t('shareWaBtn');

    $$('[data-close="dishModal"].btn, [data-close="kitchenModal"].btn').forEach(b => { b.textContent = t('cancelBtn'); });
    $$('[data-close="receiptModal"].btn').forEach(b => { b.textContent = t('closeBtn'); });

    const autoOpt = $('#voiceSelect option[value=""]');
    if (autoOpt) autoOpt.textContent = t('autoVoice');
  }

  function renderKitchenSelect() {
    const sel = $('#kitchenSelect');
    const ks = Object.values(state.kitchens);
    sel.innerHTML = '';
    if (!ks.length) {
      const opt = document.createElement('option'); opt.textContent = t('noKitchenYet'); opt.value = ''; sel.appendChild(opt);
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
    $('#activeKitchenName').textContent = k ? k.name : t('noKitchen');
  }

  function renderTotals() {
    const k = activeKitchen();
    const box = $('#totalsList');
    if (!k) { box.innerHTML = '<div class="muted">' + escapeHtml(t('noKitchenShort')) + '</div>'; return; }
    const totals = computeTotals(k);
    const entries = Object.entries(totals);
    if (!entries.length) { box.innerHTML = '<div class="muted">' + escapeHtml(t('noActiveOrders')) + '</div>'; return; }
    box.innerHTML = entries.map(([, v]) =>
      '<div class="total-pill"><div class="name">' + escapeHtml(tIngredient(v.name)) + '</div><div class="qty">' + v.qty + ' ' + escapeHtml(tUnit(v.unit)) + '</div></div>'
    ).join('');
  }

  function renderOrders() {
    const k = activeKitchen();
    const box = $('#ordersList');
    if (!k) { box.innerHTML = '<div class="empty">' + escapeHtml(t('noKitchen')) + '. ' + escapeHtml(t('createOrLoad')) + '</div>'; return; }
    let orders = k.orders || [];
    if (currentFilter !== 'all') orders = orders.filter(o => o.status === currentFilter);
    if (!orders.length) { box.innerHTML = '<div class="empty">' + escapeHtml(t('noOrders')) + '</div>'; return; }
    box.innerHTML = orders.map(o => orderCardHtml(o, k)).join('');
  }

  function orderCardHtml(o, k) {
    const srcClass = 'src-' + (o.source || 'phone').toLowerCase();
    const badgeClass = 'badge-' + (o.source || 'phone').toLowerCase();
    const itemsHtml = (o.items || []).map(it => {
      const matchedDish = (k.dishes || []).find(d => d.id === it.dishId) ||
        (k.dishes || []).find(d => (d.name || '').toLowerCase() === (it.dishName || '').toLowerCase());
      const customTag = matchedDish
        ? ''
        : '<button type="button" class="custom-dish-tag" data-act="addcustomdish" data-dish="' + escapeHtml(it.dishName) + '">' + escapeHtml(t('customDishTag')) + '</button>';
      return '<div class="order-item-line"><span>' + escapeHtml(it.qty) + ' × ' + escapeHtml(tDish(it.dishName)) + '</span>' + customTag + '</div>';
    }).join('');
    const payClass = (o.paymentStatus || '').toLowerCase() === 'paid' ? 'pay-paid' : 'pay-pending';
    const isWhatsApp = /whats?app/i.test(o.source || '');
    const noteText = o.note ? tNote(o.note) : '';
    return '<div class="order-card ' + srcClass + (o.status === 'packed' ? ' packed' : '') + '">' +
      '<div class="order-top"><div class="order-meta">' +
        '<span class="source-badge ' + badgeClass + '">' + escapeHtml(tSource(o.source || 'Phone')) + '</span>' +
        '<span class="order-customer">' + escapeHtml(tCustomer(o.customerName || 'Customer')) + '</span>' +
        '<span class="status-tag status-' + escapeHtml(o.status) + '">' + escapeHtml(t(o.status)) + '</span>' +
      '</div></div>' +
      '<div class="order-items">' + (itemsHtml || '<span class="muted">' + escapeHtml(t('noItems')) + '</span>') + '</div>' +
      (noteText ? '<div class="order-note">' + escapeHtml(t('note')) + ': ' + escapeHtml(noteText) + '</div>' : '') +
      '<div class="order-extra">' +
        (o.address ? '<span>📍 ' + escapeHtml(tAddress(o.address)) + '</span>' : '') +
        (o.time ? '<span>🕒 ' + escapeHtml(o.time) + '</span>' : '') +
        '<span class="' + payClass + '">' + escapeHtml(t('payment')) + ': ' + escapeHtml(t((o.paymentStatus || '').toLowerCase() === 'paid' ? 'paid' : 'pending')) + '</span>' +
      '</div>' +
      '<div class="order-actions">' +
        (o.status !== 'packed' ? '<button class="btn btn-ghost btn-sm" data-act="pack" data-id="' + o.id + '">' + escapeHtml(t('markPacked')) + '</button>' : '') +
        (isWhatsApp || /phone/i.test(o.source || '') ? '<button class="btn btn-secondary btn-sm" data-act="receipt" data-id="' + o.id + '">' + escapeHtml(t('whatsappReceipt')) + '</button>' : '') +
        '<button class="btn btn-ghost btn-sm" data-act="togglepay" data-id="' + o.id + '">' + escapeHtml(t('togglePayment')) + '</button>' +
        '<button class="btn btn-ghost btn-sm" data-act="delorder" data-id="' + o.id + '">' + escapeHtml(t('delete')) + '</button>' +
      '</div>' +
    '</div>';
  }

  function renderDishes() {
    const k = activeKitchen();
    const box = $('#dishesList');
    if (!k) { box.innerHTML = '<div class="empty">' + escapeHtml(t('noKitchen')) + '</div>'; return; }
    const dishes = k.dishes || [];
    if (!dishes.length) { box.innerHTML = '<div class="empty">' + escapeHtml(t('noDishes')) + '</div>'; return; }
    box.innerHTML = dishes.map(d =>
      '<div class="dish-card"><div class="dish-card-head"><span class="dish-name">' + escapeHtml(tDish(d.name)) + '</span>' +
      '<div style="display:flex;gap:6px">' +
        '<button class="btn btn-ghost btn-sm" data-act="editdish" data-id="' + d.id + '">' + escapeHtml(t('edit')) + '</button>' +
        '<button class="btn btn-ghost btn-sm" data-act="deldish" data-id="' + d.id + '">' + escapeHtml(t('delete')) + '</button>' +
      '</div></div>' +
      '<div class="dish-ingredients">' + (d.ingredients || []).map(i =>
        '<span class="ing-chip">' + escapeHtml(i.qty) + ' ' + escapeHtml(tUnit(i.unit)) + ' ' + escapeHtml(tIngredient(i.name)) + '</span>'
      ).join('') + '</div>' +
      '</div>'
    ).join('');
  }

  // ---------- Events ----------
  $('#kitchenSelect').addEventListener('change', async e => {
    if (!e.target.value) return;
    await api('/api/kitchens/' + e.target.value + '/activate', { method: 'POST' });
    await refreshState();
    refocusVoiceBar();
  });

  $('#newKitchenBtn').addEventListener('click', () => openModal('kitchenModal'));
  $('#loadSampleBtn').addEventListener('click', async () => {
    await api('/api/kitchens/sample', { method: 'POST' });
    closeModal('kitchenModal');
    toast('Sample kitchen loaded.');
    await refreshState();
    refocusVoiceBar();
  });
  $('#createKitchenBtn').addEventListener('click', async () => {
    const name = $('#newKitchenName').value.trim();
    if (!name) { toast('Enter a kitchen name.'); return; }
    await api('/api/kitchens', { method: 'POST', body: JSON.stringify({ name }) });
    $('#newKitchenName').value = '';
    closeModal('kitchenModal');
    toast('Kitchen created.');
    await refreshState();
    refocusVoiceBar();
  });

  // Filter chips
  $$('.chip').forEach(c => c.addEventListener('click', () => {
    $$('.chip').forEach(x => x.classList.remove('active'));
    c.classList.add('active');
    currentFilter = c.dataset.filter;
    renderOrders();
    refocusVoiceBar();
  }));

  // Delegated clicks
  document.addEventListener('click', async (e) => {
    const actEl = e.target.closest('[data-act]');
    if (!actEl) return;
    const k = activeKitchen(); if (!k) return;
    const id = actEl.dataset.id;
    const act = actEl.dataset.act;

    if (act === 'pack') {
      await api('/api/kitchens/' + k.id + '/orders/' + id, { method: 'PUT', body: JSON.stringify({ status: 'packed' }) });
      toast(t('orderPacked')); await refreshState(); refocusVoiceBar();
    } else if (act === 'togglepay') {
      const o = k.orders.find(x => x.id === id);
      const next = (o.paymentStatus || '').toLowerCase() === 'paid' ? 'Pending' : 'Paid';
      await api('/api/kitchens/' + k.id + '/orders/' + id, { method: 'PUT', body: JSON.stringify({ paymentStatus: next }) });
      toast(t('payment') + ': ' + t(next.toLowerCase())); await refreshState(); refocusVoiceBar();
    } else if (act === 'delorder') {
      await api('/api/kitchens/' + k.id + '/orders/' + id, { method: 'DELETE' });
      await refreshState(); refocusVoiceBar();
    } else if (act === 'receipt') {
      const o = k.orders.find(x => x.id === id);
      showReceipt(o, k);
    } else if (act === 'deldish') {
      await api('/api/kitchens/' + k.id + '/dishes/' + id, { method: 'DELETE' });
      await refreshState(); refocusVoiceBar();
    } else if (act === 'editdish') {
      const d = k.dishes.find(x => x.id === id);
      openDishModal(d);
    } else if (act === 'addcustomdish') {
      openDishModal({ id: null, name: actEl.dataset.dish || '', ingredients: [] });
    }
  });

  // Modal close
  document.addEventListener('click', e => {
    const c = e.target.closest('[data-close]');
    if (c) {
      closeModal(c.dataset.close);
      refocusVoiceBar();
    }
  });

  function openModal(id) { $('#' + id).hidden = false; }
  function closeModal(id) { $('#' + id).hidden = true; }

  // ---------- Dish modal ----------
  $('#addDishBtn').addEventListener('click', () => openDishModal(null));
  $('#addIngredientRow').addEventListener('click', () => addIngredientRow());
  $('#saveDishBtn').addEventListener('click', async () => {
    const k = activeKitchen(); if (!k) { toast(t('noKitchenShort')); return; }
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
      toast(t('dishUpdated'));
    } else {
      await api('/api/kitchens/' + k.id + '/dishes', { method: 'POST', body: JSON.stringify(body) });
      toast(t('dishAdded'));
    }
    closeModal('dishModal');
    await refreshState();
    refocusVoiceBar();
  });

  function openDishModal(dish) {
    editingDishId = (dish && dish.id) ? dish.id : null;
    $('#dishModalTitle').textContent = editingDishId ? t('editDishTitle') : t('addDishTitle');
    $('#dishName').value = dish ? (dish.name || '') : '';
    const rows = $('#ingredientRows'); rows.innerHTML = '';
    if (dish && dish.ingredients && dish.ingredients.length) {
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
  $$('.sim-btn').forEach(btn => btn.addEventListener('click', async () => {
    await simulateOrder(btn.dataset.source);
    refocusVoiceBar();
  }));

  async function simulateOrder(source) {
    const k = activeKitchen();
    if (!k) { toast(t('createOrLoad')); return; }
    const dishes = k.dishes || [];
    const pick = dishes.length ? dishes[Math.floor(Math.random() * dishes.length)] : null;
    const qty = 1 + Math.floor(Math.random() * 3);
    const names = ['Priya', 'Rahul', 'Anjali', 'Vikram', 'Sunita', 'Arjun', 'Meera'];
    const customer = names[Math.floor(Math.random() * names.length)];
    const notesPool = ['Less Spicy', 'No Onion-Garlic', 'Jain', 'Extra Spicy', ''];
    const note = notesPool[Math.floor(Math.random() * notesPool.length)];
    const order = {
      customerName: customer,
      source: source,
      items: pick ? [{ dishId: pick.id, dishName: pick.name, qty }] : [{ dishId: '', dishName: 'Generic Tiffin', qty }],
      note: note,
      address: Math.random() > 0.4 ? 'Powai' : 'Andheri',
      time: (1 + Math.floor(Math.random() * 3)) + 'pm',
      paymentStatus: Math.random() > 0.5 ? 'Pending' : 'Paid',
      status: 'new'
    };
    await api('/api/kitchens/' + k.id + '/orders', { method: 'POST', body: JSON.stringify(order) });
    shortAnnounce(source);
    toast(t('incomingOrder') + ' ' + tSource(source) + ' ' + t('order') + ' — ' + tCustomer(customer));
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
    const el = $('#receiptText'); el.select();
    try { document.execCommand('copy'); toast('Receipt copied.'); }
    catch (_) { toast('Copy failed — select and copy manually.'); }
  });

  // ---------- Wispr Flow Live Stream (auto-focused, 1.2s auto-submit) ----------
  const voiceInput = $('#voiceInput');
  const voiceStatus = $('#voiceStatus');

  function refocusVoiceBar() {
    const anyModalOpen = $$('.modal').some(m => !m.hidden);
    if (anyModalOpen) return;
    const ae = document.activeElement;
    if (ae && ae !== voiceInput && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.tagName === 'SELECT')) return;
    try { voiceInput.focus({ preventScroll: true }); } catch (_) { voiceInput.focus(); }
  }

  function scheduleAutoSubmit() {
    clearTimeout(submitTimer);
    if (!voiceInput.value.trim()) {
      voiceStatus.textContent = '';
      return;
    }
    voiceStatus.textContent = t('autoSending');
    submitTimer = setTimeout(() => {
      voiceStatus.textContent = '';
      submitVoiceText();
    }, 1200);
  }

  async function submitVoiceText() {
    clearTimeout(submitTimer);
    const text = voiceInput.value.trim();
    if (!text) { refocusVoiceBar(); return; }
    const k = activeKitchen();
    if (!k) {
      toast(t('createOrLoad'));
      refocusVoiceBar();
      return;
    }
    voiceInput.value = '';
    voiceStatus.textContent = '';
    try {
      const result = await api('/api/voice-command', {
        method: 'POST',
        body: JSON.stringify({ kitchenId: k.id, text: text })
      });
      if (result.intent === 'order' && result.ok) {
        shortAnnounce(result.source || 'Phone');
        toast(t('orderAdded') + ' ' + tSource(result.source));
      } else if (result.intent === 'pack' && result.ok) {
        toast(t('orderPacked'));
      } else if (result.intent === 'add_dish' && result.ok) {
        toast(t('dishAdded') + ': ' + (result.dish ? tDish(result.dish.name) : ''));
      } else if (result.intent === 'ingredients_query' && result.ok) {
        const lines = Object.values(result.totals || {}).map(v => tIngredient(v.name) + ': ' + v.qty + ' ' + tUnit(v.unit)).join(', ');
        toast(lines ? t('totalRaw') + ': ' + lines : t('noActiveOrders'));
      } else if (result.message) {
        toast(result.message);
      }
      await refreshState();
    } catch (e) {
      toast('Error: ' + (e && e.message ? e.message : 'request failed'));
    } finally {
      refocusVoiceBar();
    }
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
  setTimeout(refocusVoiceBar, 150);
  window.addEventListener('focus', refocusVoiceBar);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(refocusVoiceBar, 150); });
  setInterval(refocusVoiceBar, 4000);

  // Unlock audio context on first user gesture (for chime + speech).
  document.addEventListener('pointerdown', function unlock() {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === 'suspended') ctx.resume();
    } catch (_) {}
  }, { once: true });

  // Language bar: one-tap instant translation
  $$('.lang-chip').forEach(chip => chip.addEventListener('click', () => {
    $$('.lang-chip').forEach(c => {
      c.classList.remove('active');
      c.setAttribute('aria-selected', 'false');
    });
    chip.classList.add('active');
    chip.setAttribute('aria-selected', 'true');
    currentLang = chip.dataset.lang;
    localStorage.setItem('rasoiflow_lang', currentLang);
    render();
    refocusVoiceBar();
  }));

  const savedLang = localStorage.getItem('rasoiflow_lang');
  if (savedLang && I18N[savedLang]) {
    currentLang = savedLang;
    $$('.lang-chip').forEach(c => {
      const active = c.dataset.lang === savedLang;
      c.classList.toggle('active', active);
      c.setAttribute('aria-selected', active ? 'true' : 'false');
    });
  }

  refreshState().then(() => {
    if (!Object.keys(state.kitchens).length) openModal('kitchenModal');
    refocusVoiceBar();
  });
})();
