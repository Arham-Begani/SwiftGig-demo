const lines = `
unavailable|Service temporarily unavailable. Please retry.|ಸೇವೆ ಸದ್ಯ ಲಭ್ಯವಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.|सेवा अभी उपलब्ध नहीं है। फिर कोशिश करें।
stale|This job has changed. Refresh to see the latest status.|ಕೆಲಸ ಬದಲಾಗಿದೆ. ಮತ್ತೆ ನೋಡಿ.|काम बदल गया है। रीफ़्रेश करें।
openJob|You already have a booking. Refresh to follow it.|ಬುಕಿಂಗ್ ಇದೆ. ಮತ್ತೆ ನೋಡಿ.|आपकी बुकिंग है। रीफ़्रेश करें।
invalid|Check your entry or choose a supported file.|ವಿವರ ಅಥವಾ ಫೈಲ್ ಪರಿಶೀಲಿಸಿ.|जानकारी या फ़ाइल जाँचें।
addressLength|Enter 5–130 characters, up to 18 words.|5–130 ಅಕ್ಷರ ಮತ್ತು 18 ಪದಗಳ ಒಳಗೆ ಬರೆಯಿರಿ.|5–130 अक्षर और अधिकतम 18 शब्द लिखें।
logout|Sign out|ಹೊರಬನ್ನಿ|साइन आउट
verified|verified jobs|ದೃಢೀಕೃತ ಕೆಲಸಗಳು|सत्यापित काम
noSaved|Save a worker after your next job.|ಮುಂದಿನ ಕೆಲಸದ ಬಳಿಕ ಕೆಲಸಗಾರರನ್ನು ಉಳಿಸಿ.|अगले काम के बाद कामगार को सहेजें।
reload|Try again|ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ|फिर कोशिश करें
limited|Please wait before trying again.|ಸ್ವಲ್ಪ ಸಮಯದ ನಂತರ ಪ್ರಯತ್ನಿಸಿ.|थोड़ी देर में फिर कोशिश करें।
home|Book help|ಸೇವೆ ಪಡೆಯಿರಿ|सेवा बुक करें
your|Your home|ನಿಮ್ಮ ಮನೆ|आपका घर
title|What’s the problem?|ಏನು ತೊಂದರೆ?|क्या समस्या है?
hint|Water dripping under the sink…|ಸಿಂಕ್ ಕೆಳಗೆ ನೀರು ಸೋರುತ್ತಿದೆ…|सिंक के नीचे पानी टपक रहा है…
again|Book again|ಮತ್ತೆ ಬುಕ್ ಮಾಡಿ|फिर से बुक करें
book|Book|ಬುಕ್|बुक करें
search|Find help|ಹುಡುಕಿ|ढूँढें
near|verified jobs in|ದೃಢೀಕೃತ ಕೆಲಸಗಳು ·|सत्यापित काम ·
Plumber|Plumber|ಪ್ಲಂಬರ್|प्लंबर
Carpenter|Carpenter|ಬಡಗಿ|बढ़ई
Electrician|Electrician|ಎಲೆಕ್ಟ್ರಿಷಿಯನ್|इलेक्ट्रीशियन
findPlumber|Find a plumber|ಪ್ಲಂಬರ್ ಹುಡುಕಿ|प्लंबर ढूँढें
findCarpenter|Find a carpenter|ಬಡಗಿ ಹುಡುಕಿ|बढ़ई ढूँढें
findElectrician|Find an electrician|ಎಲೆಕ್ಟ್ರಿಷಿಯನ್ ಹುಡುಕಿ|इलेक्ट्रीशियन ढूँढें
since|Joined|ಸೇರಿದ್ದು|जुड़े
matches|Nearby workers|ಹತ್ತಿರದ ಕೆಲಸಗಾರರು|आसपास के कामगार
best|Top match|ಮೊದಲ ಆಯ್ಕೆ|पहली पसंद
when|When do you need help?|ಸೇವೆ ಯಾವಾಗ ಬೇಕು?|कब चाहिए?
now|Now|ಈಗ|अभी
today|Today|ಇಂದು|आज
pick|Pick a time|ಸಮಯ ಆರಿಸಿ|समय चुनें
address|Home address|ಮನೆಯ ವಿಳಾಸ|घर का पता
confirm|Confirm booking|ಬುಕಿಂಗ್ ಖಚಿತಪಡಿಸಿ|बुकिंग पक्की करें
privacy|Only the worker who accepts gets your address. If they’re busy, we’ll ask the next match.|ಒಪ್ಪಿದವರಿಗೆ ಮಾತ್ರ ವಿಳಾಸ ಸಿಗುತ್ತದೆ. ಬಿಡುವಿಲ್ಲದಿದ್ದರೆ ಮುಂದಿನವರನ್ನು ಕೇಳುತ್ತೇವೆ.|पता सिर्फ़ काम स्वीकार करने वाले को मिलेगा। व्यस्त होने पर अगले से पूछेंगे।
direct|Pay your worker directly. No commission.|ನೇರವಾಗಿ ಪಾವತಿಸಿ. ಕಮಿಷನ್ ಇಲ್ಲ.|सीधे कामगार को दें। कोई कमीशन नहीं।
requested|Requested|ಕಳಿಸಲಾಗಿದೆ|अनुरोध भेजा
accepted|Accepted|ಒಪ್ಪಿದ್ದಾರೆ|स्वीकार किया
travelling|On the way|ದಾರಿಯಲ್ಲಿದ್ದಾರೆ|रास्ते में
reached|Reached|ತಲುಪಿದ್ದಾರೆ|पहुँच गए
submitted|Done|ಮುಗಿದಿದೆ|काम पूरा
confirmed|Confirmed|ದೃಢಪಟ್ಟಿದೆ|पुष्टि हुई
cancelled|Cancelled|ರದ್ದಾಗಿದೆ|रद्द
cancel|Cancel booking|ರದ್ದು ಮಾಡಿ|बुकिंग रद्द करें
cancelYes|Cancel this booking?|ರದ್ದು ಮಾಡಲೇ?|बुकिंग रद्द करें?
review|How was the work?|ಕೆಲಸ ಹೇಗಿತ್ತು?|काम कैसा था?
voice|Voice note|ಧ್ವನಿ ಸಂದೇಶ|आवाज़ संदेश
optional|Optional|ಐಚ್ಛಿಕ|वैकल्पिक
share|Allow this photo on the worker’s public profile|ಸಾರ್ವಜನಿಕ ಪರಿಚಯದಲ್ಲಿ ಈ ಫೋಟೋ ತೋರಿಸಬಹುದು|सार्वजनिक प्रोफ़ाइल पर फ़ोटो की अनुमति दें
rate|Confirm & rate|ದೃಢೀಕರಿಸಿ|पुष्टि और रेटिंग
save|Save this worker|ಉಳಿಸಿ|कामगार सहेजें
saved|Saved workers|ಉಳಿಸಿದವರು|सहेजे कामगार
past|Past jobs|ಹಿಂದಿನ ಕೆಲಸ|पिछले काम
empty|No jobs yet|ಇನ್ನೂ ಕೆಲಸ ಇಲ್ಲ|अभी कोई काम नहीं
none|No workers available nearby. Try another time.|ಹತ್ತಿರ ಯಾರೂ ಲಭ್ಯವಿಲ್ಲ. ನಂತರ ಪ್ರಯತ್ನಿಸಿ.|आसपास कोई उपलब्ध नहीं। बाद में कोशिश करें।
retry|Please describe the repair in a few words.|ದುರಸ್ತಿ ಬಗ್ಗೆ ಸ್ವಲ್ಪ ತಿಳಿಸಿ.|मरम्मत के बारे में थोड़ा बताएँ।
needAI|Media needs an AI connection. Please type instead.|ಮಾಧ್ಯಮಕ್ಕೆ AI ಸಂಪರ್ಕ ಬೇಕು. ದಯವಿಟ್ಟು ಬರೆಯಿರಿ.|मीडिया के लिए AI कनेक्शन चाहिए। कृपया लिखें।
mic|Check microphone permission or type instead.|ಮೈಕ್ ಅನುಮತಿ ಪರಿಶೀಲಿಸಿ ಅಥವಾ ಬರೆಯಿರಿ.|माइक की अनुमति जाँचें या लिखें।
camera|Add a photo|ಫೋಟೋ ಸೇರಿಸಿ|फ़ोटो जोड़ें
stop|Stop recording|ನಿಲ್ಲಿಸಿ|रोकें
photo|Photo attached|ಫೋಟೋ ಸೇರಿಸಲಾಗಿದೆ|फ़ोटो लगी
audio|Voice note attached|ಸಂದೇಶ ಸೇರಿಸಲಾಗಿದೆ|आवाज़ संदेश जुड़ा
back|Back|ಹಿಂದೆ|वापस
size|Please use a file under 5 MB.|5 MB ಒಳಗಿನ ಫೈಲ್ ಬಳಸಿ.|5 MB से छोटी फ़ाइल चुनें।
quote|Agree a price before work starts|ಮೊದಲು ದರ ನಿಗದಿಪಡಿಸಿ|पहले दाम तय करें
usual|Usually|ಸಾಮಾನ್ಯವಾಗಿ|आमतौर पर
schedule|Choose a future time in India.|ಮುಂದಿನ ಸಮಯ ಆರಿಸಿ.|आगे का समय चुनें।
active|Current booking|ಈಗಿನ ಬುಕಿಂಗ್|मौजूदा बुकिंग
call|Call|ಕರೆ|कॉल
start|Book through WhatsApp|WhatsApp ಮೂಲಕ ಬುಕ್ ಮಾಡಿ|WhatsApp पर बुक करें
login|Send “web” on WhatsApp to get a private sign-in link.|ಖಾಸಗಿ ಲಿಂಕ್‌ಗಾಗಿ WhatsApp ನಲ್ಲಿ “web” ಕಳಿಸಿ.|निजी लिंक के लिए WhatsApp पर “web” भेजें।
tank|Six months since tank cleaning. Book again?|ಟ್ಯಾಂಕ್ ಸ್ವಚ್ಛಗೊಳಿಸಿ ಆರು ತಿಂಗಳು. ಮತ್ತೆ ಬೇಕೇ?|टंकी सफ़ाई के छह महीने हुए। फिर बुक करें?
monsoon|Check for leaks before the rains|ಮಳೆಗೂ ಮುನ್ನ ಸೋರಿಕೆ ನೋಡಿ|बारिश से पहले रिसाव जाँचें
report|Report sent for review|ದೂರು ಕಳಿಸಲಾಗಿದೆ|शिकायत दर्ज हुई
flag|Report a problem|ದೂರು ನೀಡಿ|शिकायत करें
error|Couldn’t complete that. Try again.|ಆಗಲಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.|फिर कोशिश करें।
urgent|Urgent|ತುರ್ತು|ज़रूरी
area|Area|ಪ್ರದೇಶ|इलाक़ा
remove|Remove|ತೆಗೆದುಹಾಕಿ|हटाएँ
pay|Pay by UPI|UPI ಮೂಲಕ ಕೊಡಿ|UPI से दें
wait|Please wait…|ನಿರೀಕ್ಷಿಸಿ…|कृपया रुकें…
`
  .trim()
  .split("\n");
const words = Object.fromEntries(
  lines.map((l) => {
    const [k, en, kn, hi] = l.split("|");
    return [k, { en, kn, hi }];
  }),
);
export const translate = (lang) => (k) => words[k]?.[lang] || words[k]?.en || words.error[lang];
