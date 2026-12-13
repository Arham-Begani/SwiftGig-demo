import { langs } from "./common.mjs";
// Message ID, English, Kannada, Hindi, optional reply IDs.
const rows = `
payment|Families pay workers directly in cash or by UPI. Saarthi takes no commission. Workers can send “upi name@bank” to set their payment address.|ಕುಟುಂಬಗಳು ನಗದು ಅಥವಾ UPI ಮೂಲಕ ನೇರವಾಗಿ ಪಾವತಿಸುತ್ತಾರೆ. ಕಮಿಷನ್ ಇಲ್ಲ. UPI ಉಳಿಸಲು “upi name@bank” ಕಳಿಸಿ.|परिवार सीधे नकद या UPI से भुगतान करते हैं। कोई कमीशन नहीं। अपना UPI पता जोड़ने के लिए “upi name@bank” भेजें।
privacy|We share phone numbers and the address only after acceptance. Public profiles never show payment details.|ಕೆಲಸ ಒಪ್ಪಿದ ನಂತರವೇ ಫೋನ್ ಸಂಖ್ಯೆ ಮತ್ತು ವಿಳಾಸ ಹಂಚುತ್ತೇವೆ. ಪಾವತಿ ವಿವರ ಸಾರ್ವಜನಿಕವಲ್ಲ.|स्वीकार करने के बाद ही नंबर और पता साझा होते हैं। भुगतान की जानकारी सार्वजनिक नहीं होती।
verification|A job counts after the family checks the photo and rates the work. Workers can’t edit ratings.|ಕುಟುಂಬವು ಫೋಟೋ ನೋಡಿ ರೇಟಿಂಗ್ ಕೊಟ್ಟಾಗ ಕೆಲಸ ದಾಖಲಾಗುತ್ತದೆ. ಕೆಲಸಗಾರರು ರೇಟಿಂಗ್ ಬದಲಿಸಲು ಸಾಧ್ಯವಿಲ್ಲ.|परिवार के फ़ोटो देखकर रेटिंग देने पर काम दर्ज होता है। कामगार रेटिंग नहीं बदल सकते।
welcome|Welcome to Saarthi. We save your details and media to match jobs and send WhatsApp updates. Workers get a public profile. Choose to agree, or stop. Send “delete my data” anytime.|ಸಾರಥಿಗೆ ಸ್ವಾಗತ. ಕೆಲಸ ಜೋಡಿಸಲು ಮತ್ತು WhatsApp ಮಾಹಿತಿ ಕಳಿಸಲು ನಿಮ್ಮ ವಿವರ, ಮಾಧ್ಯಮ ಉಳಿಸುತ್ತೇವೆ. ಕೆಲಸಗಾರರ ಪರಿಚಯ ಸಾರ್ವಜನಿಕ. ಒಪ್ಪಿದರೆ ಆಯ್ಕೆ ಮಾಡಿ. ಅಳಿಸಲು “ನನ್ನ ಮಾಹಿತಿ ಅಳಿಸಿ” ಕಳಿಸಿ.|सारथी में स्वागत है। काम मिलाने और WhatsApp अपडेट के लिए हम जानकारी और मीडिया सहेजते हैं। कामगार की प्रोफ़ाइल सार्वजनिक है। सहमत हों तो चुनें। मिटाने के लिए “मेरा डेटा हटाओ” भेजें।|work,hire,stop
work|I want work|ಕೆಲಸ ಬೇಕು|काम चाहिए
hire|Book help|ಸೇವೆ ಬೇಕು|सेवा चाहिए
stop|Stop|ನಿಲ್ಲಿಸಿ|रोकें
stopped|Updates paused. Send “start” to return.|ಮಾಹಿತಿ ನಿಲ್ಲಿಸಲಾಗಿದೆ. ಮರಳಲು “start” ಕಳಿಸಿ.|अपडेट बंद हैं। लौटने के लिए “start” भेजें।
intro|Send one voice note with your name, trade, area and years of experience. You can type too.|ಒಂದೇ ಧ್ವನಿ ಸಂದೇಶದಲ್ಲಿ ಹೆಸರು, ಕೆಲಸ, ಪ್ರದೇಶ ಮತ್ತು ಎಷ್ಟು ವರ್ಷದ ಅನುಭವ ಎಂದು ಹೇಳಿ. ಬರೆಯಲೂಬಹುದು.|एक आवाज़ संदेश में नाम, काम, इलाक़ा और अनुभव के साल बताएँ। लिख भी सकते हैं।
draft|{name} · {trades} · {area} · {years} years. Is this right?|{name} · {trades} · {area} · {years} ವರ್ಷ. ಸರಿಯೇ?|{name} · {trades} · {area} · {years} साल। सही है?|yes,fix
yes|Looks right|ಸರಿಯಾಗಿದೆ|सही है
fix|Fix something|ತಿದ್ದುಪಡಿ|सुधारें
portrait|Send a profile photo for families to see, or skip.|ಕುಟುಂಬಗಳಿಗೆ ತೋರಿಸಲು ನಿಮ್ಮ ಫೋಟೋ ಕಳಿಸಿ ಅಥವಾ ಬಿಡಿ.|परिवारों को दिखाने के लिए अपनी फ़ोटो भेजें या छोड़ें।|skip
portfolio|Send up to {left} more work photos for your public profile. Avoid faces, addresses and documents.|ಸಾರ್ವಜನಿಕ ಪರಿಚಯಕ್ಕೆ ಇನ್ನೂ {left} ಕೆಲಸದ ಫೋಟೋ ಕಳಿಸಬಹುದು. ಮುಖ, ವಿಳಾಸ, ದಾಖಲೆ ಬೇಡ.|सार्वजनिक प्रोफ़ाइल के लिए काम की {left} और फ़ोटो भेज सकते हैं। चेहरे, पते और दस्तावेज़ न दिखाएँ।|skip
skip|Skip|ಬಿಡಿ|छोड़ें
ready|You’re ready for jobs. Your profile is {url}. Send “busy today” to pause offers.|ಕೆಲಸಕ್ಕೆ ಸಿದ್ಧ. ನಿಮ್ಮ ಪರಿಚಯ {url}. ಇಂದು ಕೆಲಸ ಬೇಡವಾದರೆ “ಇಂದು ಬಿಡುವಿಲ್ಲ” ಕಳಿಸಿ.|काम के लिए तैयार। आपकी प्रोफ़ाइल {url}। काम रोकने के लिए “आज व्यस्त” भेजें।
offer|{issue} · {area} · {km} km · {price} · {when}. Reply in 10 minutes.|{issue} · {area} · {km} ಕಿ.ಮೀ. · {price} · {when}. 10 ನಿಮಿಷದಲ್ಲಿ ಉತ್ತರಿಸಿ.|{issue} · {area} · {km} किमी · {price} · {when}। 10 मिनट में जवाब दें।|accept,decline,call
accept|Accept|ಒಪ್ಪುತ್ತೇನೆ|स्वीकारें
decline|Decline|ಬೇಡ|मना करें
call|Call family|ಕರೆ ಮಾಡಿ|कॉल करें
private|You can call after accepting. Your number stays private until then.|ಒಪ್ಪಿದ ನಂತರ ಕರೆ ಮಾಡಬಹುದು. ಅಲ್ಲಿಯವರೆಗೆ ನಿಮ್ಮ ಸಂಖ್ಯೆ ಖಾಸಗಿ.|स्वीकार करने के बाद कॉल कर सकते हैं। तब तक आपका नंबर निजी रहेगा।|accept,decline
expired|We’ve moved on to the next match. Thanks for your time.|ಮುಂದಿನವರನ್ನು ಸಂಪರ್ಕಿಸುತ್ತೇವೆ. ಧನ್ಯವಾದಗಳು.|हम अगले कामगार से पूछ रहे हैं। शुक्रिया।
assigned|{name} · {address} · {phone} · {map}|{name} · {address} · {phone} · {map}|{name} · {address} · {phone} · {map}|trip
trip|Start trip|ಹೊರಡಿ|निकलें
depart|Leaving now? Let the family know.|ಹೊರಡುತ್ತಿದ್ದೀರಾ? ಮನೆಯವರಿಗೆ ತಿಳಿಸಿ.|निकल रहे हैं? परिवार को बताएँ।|travelling
travelling|On the way|ದಾರಿಯಲ್ಲಿದ್ದೇನೆ|रास्ते में हूँ
arrive|Tap when you arrive.|ತಲುಪಿದಾಗ ಒತ್ತಿ.|पहुँचकर दबाएँ।|reached
reached|Reached|ತಲುಪಿದೆ|पहुँच गया
finish|Tap after finishing the work.|ಕೆಲಸ ಮುಗಿದಾಗ ಒತ್ತಿ.|काम पूरा करके दबाएँ।|done
done|Job done|ಕೆಲಸ ಮುಗಿದಿದೆ|काम पूरा
proof|Send one clear photo of the finished work. Keep people and personal details out.|ಮುಗಿದ ಕೆಲಸದ ಸ್ಪಷ್ಟ ಫೋಟೋ ಕಳಿಸಿ. ಜನರು, ವೈಯಕ್ತಿಕ ವಿವರ ಬೇಡ.|पूरे हुए काम की साफ़ फ़ोटो भेजें। लोग और निजी जानकारी न दिखाएँ।
amount|How many rupees in total? Say or type the number.|ಒಟ್ಟು ಎಷ್ಟು ರೂಪಾಯಿ? ಹೇಳಿ ಅಥವಾ ಬರೆಯಿರಿ.|कुल कितने रुपये? बोलें या लिखें।
pending|Sent for confirmation. Collect ₹{amount} directly from the family.|ದೃಢೀಕರಣಕ್ಕೆ ಕಳಿಸಲಾಗಿದೆ. ಕುಟುಂಬದಿಂದ ನೇರವಾಗಿ ₹{amount} ಪಡೆಯಿರಿ.|पुष्टि के लिए भेज दिया। परिवार से सीधे ₹{amount} लें।
record|Job added to your record. You now have {n} verified jobs. · {level}|ಕೆಲಸ ದಾಖಲಾಗಿದೆ. ಈಗ {n} ದೃಢೀಕೃತ ಕೆಲಸಗಳು. · {level}|काम दर्ज हुआ। अब आपके {n} सत्यापित काम हैं। · {level}
weekly|This week · {n} jobs · ₹{sum} · ★ {avg}. {weeks} active weeks in a row. {comment} Tip: Add a clear work photo.|ಈ ವಾರ · {n} ಕೆಲಸ · ₹{sum} · ★ {avg}. ಸತತ {weeks} ವಾರ ಕೆಲಸ. {comment} ಸಲಹೆ: ಸ್ಪಷ್ಟ ಕೆಲಸದ ಫೋಟೋ ಸೇರಿಸಿ.|इस हफ़्ते · {n} काम · ₹{sum} · ★ {avg}। लगातार {weeks} हफ़्ते काम। {comment} सुझाव: काम की साफ़ फ़ोटो जोड़ें।
top|Top workers this month in {area} · {names}. Send “rank off” to leave.|ಈ ತಿಂಗಳು {area} ಪ್ರದೇಶದ ಉತ್ತಮ ಕೆಲಸಗಾರರು · {names}. ಹೊರಬರಲು “rank off” ಕಳಿಸಿ.|इस महीने {area} के शीर्ष कामगार · {names}। हटने के लिए “rank off” भेजें।
rank|Include your name in monthly local highlights and receive the list?|ತಿಂಗಳ ಸ್ಥಳೀಯ ಪಟ್ಟಿಯಲ್ಲಿ ನಿಮ್ಮ ಹೆಸರು ಸೇರಿಸಿ ಪಟ್ಟಿ ಕಳಿಸಲೇ?|स्थानीय मासिक सूची में नाम जोड़ें और सूची भेजें?|join,leave
join|Join|ಸೇರಿ|जुड़ें
leave|Leave|ಬಿಡುತ್ತೇನೆ|हटें
link|Share your verified work · {url}|ನಿಮ್ಮ ಕೆಲಸ ಹಂಚಿಕೊಳ್ಳಿ · {url}|अपना सत्यापित काम साझा करें · {url}
busy|Offers paused until 6 am tomorrow. Send “free today” to resume.|ನಾಳೆ ಬೆಳಿಗ್ಗೆ 6ರವರೆಗೆ ಕೆಲಸದ ಸೂಚನೆ ಇಲ್ಲ. ಮತ್ತೆ ಪಡೆಯಲು “ಇಂದು ಬಿಡುವಿದೆ” ಕಳಿಸಿ.|कल सुबह 6 तक नए काम बंद। फिर शुरू करने के लिए “आज खाली” भेजें।
free|You can receive offers now.|ಈಗ ಕೆಲಸದ ಸೂಚನೆ ಬರುತ್ತದೆ.|अब नए काम मिल सकते हैं।
area|Choose your service area in Bengaluru.|ಬೆಂಗಳೂರಿನಲ್ಲಿ ನಿಮ್ಮ ಪ್ರದೇಶ ಆರಿಸಿ.|बेंगलुरु में अपना इलाक़ा चुनें।
jobs|This week · {n} confirmed. {current}|ಈ ವಾರ · {n} ದೃಢೀಕೃತ. {current}|इस हफ़्ते · {n} पूरे। {current}
help|Say “my jobs”, “my link”, “busy today”, “free today”, “change area”, “photos”, “rank”, “language”, “report”, “stop” or “delete my data”. Families can say “book”, “web” or “cancel”.|“ನನ್ನ ಕೆಲಸ”, “ನನ್ನ ಲಿಂಕ್”, “ಇಂದು ಬಿಡುವಿಲ್ಲ”, “ಇಂದು ಬಿಡುವಿದೆ”, “ಪ್ರದೇಶ ಬದಲಿಸಿ”, “photos”, “rank”, “ಭಾಷೆ”, “ದೂರು”, “ನಿಲ್ಲಿಸಿ” ಅಥವಾ “ನನ್ನ ಮಾಹಿತಿ ಅಳಿಸಿ” ಕಳಿಸಿ. ಕುಟುಂಬಗಳು “ಸೇವೆ”, “web” ಅಥವಾ “ರದ್ದು” ಕಳಿಸಬಹುದು.|“मेरे काम”, “मेरा लिंक”, “आज व्यस्त”, “आज खाली”, “इलाका बदलें”, “photos”, “rank”, “भाषा”, “शिकायत”, “रोकें” या “मेरा डेटा हटाओ” भेजें। परिवार “बुक”, “web” या “रद्द” भेज सकते हैं।
language|Choose a language.|ಭಾಷೆ ಆರಿಸಿ.|भाषा चुनें।|en,kn,hi
problem|What’s the problem? Send a voice note, photo or short message.|ಏನು ತೊಂದರೆ? ಧ್ವನಿ ಸಂದೇಶ, ಫೋಟೋ ಅಥವಾ ಚಿಕ್ಕ ಸಂದೇಶ ಕಳಿಸಿ.|क्या समस्या है? आवाज़, फ़ोटो या छोटा संदेश भेजें।|web
web|Open web app|ವೆಬ್ ತೆರೆಯಿರಿ|वेब खोलें
login|Open your private link within 10 minutes. Don’t forward it. {url}|10 ನಿಮಿಷದಲ್ಲಿ ಖಾಸಗಿ ಲಿಂಕ್ ತೆರೆಯಿರಿ. ಹಂಚಬೇಡಿ. {url}|10 मिनट में निजी लिंक खोलें। साझा न करें। {url}
diagnosis|{issue} · {price}. Find nearby help?|{issue} · {price}. ಹತ್ತಿರ ಹುಡುಕಲೇ?|{issue} · {price}। आसपास ढूँढें?|find,fix
find|Find help|ಹುಡುಕಿ|ढूँढें
quote|Agree price first|ಮೊದಲು ದರ ನಿಗದಿಪಡಿಸಿ|पहले दाम तय करें
choose|Choose a worker. {name} · {level} · {n} local jobs · {km} km.|ಕೆಲಸಗಾರರನ್ನು ಆರಿಸಿ. {name} · {level} · {n} ಸ್ಥಳೀಯ ಕೆಲಸ · {km} ಕಿ.ಮೀ.|कामगार चुनें। {name} · {level} · {n} स्थानीय काम · {km} किमी।
none|No one is available nearby. Try again later or change area.|ಹತ್ತಿರ ಯಾರೂ ಲಭ್ಯವಿಲ್ಲ. ನಂತರ ಪ್ರಯತ್ನಿಸಿ ಅಥವಾ ಪ್ರದೇಶ ಬದಲಿಸಿ.|आसपास कोई उपलब्ध नहीं है। बाद में कोशिश करें या इलाक़ा बदलें।
when|When should they come?|ಯಾವಾಗ ಬರಬೇಕು?|कब आएँ?|now,today,pick
now|Now|ಈಗ|अभी
today|Today|ಇಂದು|आज
pick|Pick a time|ಸಮಯ ಆರಿಸಿ|समय चुनें
schedule|Send a future date and time, like 2027-01-22 17:00 (IST).|ಮುಂದಿನ ದಿನಾಂಕ, ಸಮಯ ಕಳಿಸಿ. ಉದಾ. 2027-01-22 17:00 (IST).|आगे की तारीख़ और समय भेजें। जैसे 2027-01-22 17:00 (IST)।
address|Send your home address. We save it and share it only with the worker who accepts.|ಮನೆಯ ವಿಳಾಸ ಕಳಿಸಿ. ಉಳಿಸಿ, ಒಪ್ಪಿದ ಕೆಲಸಗಾರರಿಗೆ ಮಾತ್ರ ತಿಳಿಸುತ್ತೇವೆ.|घर का पता भेजें। हम इसे सहेजेंगे और सिर्फ़ काम स्वीकार करने वाले को देंगे।
check|{name} · {when} · {address}. If busy, we’ll try another. Pay them directly.|{name} · {when} · {address}. ಬಿಡುವಿಲ್ಲದಿದ್ದರೆ ಮುಂದಿನವರನ್ನು ಕೇಳುತ್ತೇವೆ. ನೇರವಾಗಿ ಪಾವತಿಸಿ.|{name} · {when} · {address}। व्यस्त हुए तो अगले से पूछेंगे। सीधे भुगतान करें।|confirm,edit
confirm|Confirm booking|ಖಚಿತಪಡಿಸಿ|बुक करें
edit|Edit address|ವಿಳಾಸ ಬದಲಿಸಿ|पता बदलें
requested|Requested · {name}. We’ll let you know when accepted.|{name} ಅವರಿಗೆ ಕಳಿಸಲಾಗಿದೆ. ಒಪ್ಪಿದಾಗ ತಿಳಿಸುತ್ತೇವೆ.|{name} को भेजा। स्वीकार करने पर बताएँगे।
accepted|{name} accepted · {phone}|{name} ಒಪ್ಪಿದ್ದಾರೆ · {phone}|{name} ने स्वीकार किया · {phone}
moving|{name} is on the way.|{name} ದಾರಿಯಲ್ಲಿದ್ದಾರೆ.|{name} रास्ते में हैं।
here|{name} has arrived.|{name} ತಲುಪಿದ್ದಾರೆ.|{name} पहुँच गए हैं।
rate|Check the photo. Pay ₹{amount} directly. Send an optional voice review, then choose 1–5 to confirm. Photo stays private unless shared on the web.|ಫೋಟೋ ನೋಡಿ. ನೇರವಾಗಿ ₹{amount} ಕೊಡಿ. ಬೇಕಾದರೆ ಧ್ವನಿ ಅಭಿಪ್ರಾಯ ಕಳಿಸಿ. ಖಚಿತಪಡಿಸಲು 1–5 ಆರಿಸಿ. ವೆಬ್‌ನಲ್ಲಿ ಹಂಚದಿದ್ದರೆ ಫೋಟೋ ಖಾಸಗಿ.|फ़ोटो देखें। सीधे ₹{amount} दें। चाहें तो आवाज़ में राय दें। पुष्टि के लिए 1–5 चुनें। वेब पर साझा करने तक फ़ोटो निजी है।|1,2,3,4,5
thanks|Work confirmed. Save {name} for next time?|ಕೆಲಸ ದೃಢಪಟ್ಟಿದೆ. ಮುಂದಿನ ಸಲಕ್ಕೆ {name} ಉಳಿಸಲೇ?|काम की पुष्टि हुई। अगली बार के लिए {name} को सहेजें?|save
save|Save worker|ಉಳಿಸಿ|सहेजें
saved|Saved.|ಉಳಿಸಲಾಗಿದೆ.|सहेजा गया।
cancel|Cancel {issue} · {when}?|{issue} · {when} ರದ್ದು ಮಾಡಲೇ?|{issue} · {when} रद्द करें?|cancelYes,keep
cancelYes|Cancel job|ರದ್ದು ಮಾಡಿ|रद्द करें
keep|Keep booking|ಇರಲಿ|बुकिंग रखें
cancelled|This request was cancelled.|ವಿನಂತಿ ರದ್ದಾಗಿದೆ.|अनुरोध रद्द हुआ।
report|Report logged for Saarthi to review.|ಪರಿಶೀಲನೆಗೆ ದೂರು ದಾಖಲಾಗಿದೆ.|शिकायत समीक्षा के लिए दर्ज हुई।
delete|Delete your profile, history and media? This cannot be undone.|ಪರಿಚಯ, ಇತಿಹಾಸ ಮತ್ತು ಮಾಧ್ಯಮ ಅಳಿಸಲೇ? ಮರಳಿ ಪಡೆಯಲಾಗದು.|प्रोफ़ाइल, इतिहास और मीडिया मिटाएँ? वापस नहीं मिलेगा।|erase,keepData
erase|Delete my data|ನನ್ನ ಮಾಹಿತಿ ಅಳಿಸಿ|मेरा डेटा हटाओ
keepData|Keep data|ಉಳಿಸಿಕೊಳ್ಳಿ|डेटा रखें
deleted|Your data has been deleted.|ಮಾಹಿತಿ ಅಳಿಸಲಾಗಿದೆ.|डेटा मिटा दिया गया।
retry|I couldn’t understand. Please try again or type “help”.|ಅರ್ಥವಾಗಲಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ ಅಥವಾ “ಸಹಾಯ” ಕಳಿಸಿ.|समझ नहीं आया। फिर कोशिश करें या “मदद” लिखें।
list|Choose|ಆರಿಸಿ|चुनें
resume|You have a Saarthi update. Reply “my jobs” for details.|ಸಾರಥಿ ಮಾಹಿತಿ ಇದೆ. “ನನ್ನ ಕೆಲಸ” ಕಳಿಸಿ.|सारथी का अपडेट है। “मेरे काम” भेजें।
`
  .trim()
  .split("\n");
export const messages = Object.fromEntries(
  rows.map((line) => {
    const [id, en, kn, hi, buttons] = line.split("|");
    return [id, { en, kn, hi, buttons: buttons?.split(",") || [] }];
  }),
);
export function msg(id, lang = "en", params = {}, choices = messages[id]?.buttons || []) {
  const body = (messages[id]?.[lang] || langs[id] || id).replace(/\{(\w+)\}/g, (_, k) =>
    String(params[k] ?? "—"),
  );
  return {
    id,
    lang,
    body,
    buttons: choices.map((k) =>
      typeof k === "string" ? { id: k, title: messages[k]?.[lang] || langs[k] || k } : k,
    ),
  };
}
