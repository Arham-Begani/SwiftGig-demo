# Job Sense evaluation

Run: 2026-11-30 02:01 UTC, `node ml/eval.mjs`. Model trained 2026-11-30, file 123.5 KB.

Held-out set: 122 job descriptions in 7 languages (`ml/data/test.jsonl`), written separately from the training phrases. They are synthetic: written for this project with AI assistance, not collected from users. 0 of them appear word-for-word in the training data.

| | Keyword guesser (before) | Job Sense (after) |
|---|---|---|
| Type of work, top answer correct | 26.2% (32/122) | **82.8%** (101/122) |
| Type of work, right answer in top 3 | – | 92.6% |
| No guess at all | 72.1% | 0% |
| Macro F1, type of work | 0.36 | 0.82 |
| How soon (today / this week / flexible) | always "this week": 77.9% | **91.0%** |

When Job Sense is at least 55% sure (it pre-fills the form): 92/122 jobs, 91.3% correct. Below that it asks instead.

Median prediction time: 0.23 ms on the evaluation machine (Node v22.23.5, cloud VM). Not yet measured on a low-end phone.

## By language

| Language | Jobs | Keyword guesser | Job Sense: type of work | Job Sense: how soon |
|---|---|---|---|---|
| English | 36 | 66.7% | 80.6% | 75.0% |
| Hinglish (Latin script) | 23 | 34.8% | 87.0% | 100.0% |
| Hindi | 18 | 0.0% | 83.3% | 94.4% |
| Marathi | 9 | 0.0% | 77.8% | 88.9% |
| Bengali | 13 | 0.0% | 69.2% | 100.0% |
| Tamil | 13 | 0.0% | 84.6% | 100.0% |
| Telugu | 10 | 0.0% | 100.0% | 100.0% |

## Every miss

| Text | Expected | Job Sense said | Confidence |
|---|---|---|---|
| western toilet is overflowing pls come immediately | Plumber, urgent | Plumber, soon | 91% |
| want to replace the old shower head, no hurry | Plumber, flexible | Babysitter, flexible | 36% |
| बाथरूमचा नळ गळतोय, लवकर या | Plumber, urgent | Plumber, soon | 100% |
| fan making a grinding noise and running slow | Electrician, soon | Cleaner, soon | 27% |
| want two extra plug points in the study, whenever | Electrician, flexible | Electrician, soon | 49% |
| burning smell from the switchboard!! emergency | Electrician, urgent | Gardener, urgent | 29% |
| ghar ki light baar baar trip ho rahi hai | Electrician, soon | Cleaner, soon | 26% |
| घरातली वीज गेली आहे, तातडीने या | Electrician, urgent | Plumber, urgent | 39% |
| ঘরের পাখা ঘুরছে না | Electrician, soon | Plumber, soon | 37% |
| नए फ्लैट में शिफ्ट होने से पहले सफाई करवानी है | Cleaner, soon | Mover, soon | 72% |
| need a tv unit assembled, any time next week is fine | Carpenter, flexible | Carpenter, soon | 78% |
| peeling paint on the ceiling after the rains, no hurry | Painter, flexible | Painter, soon | 99% |
| வீட்டுக்கு வெள்ளை அடிக்க வேண்டும் | Painter, soon | Chef, soon | 60% |
| my activa has a flat tyre near the office, help now | Mechanic, urgent | Tutor, urgent | 46% |
| general service for my royal enfield whenever convenient | Mechanic, flexible | Mechanic, urgent | 44% |
| gaadi beech raste band ho gayi turant aao | Mechanic, urgent | Carpenter, urgent | 33% |
| bike ka clutch wire toot gaya | Mechanic, soon | Plumber, soon | 62% |
| कार का एसी ठंडा नहीं कर रहा | Mechanic, soon | Electrician, soon | 56% |
| বাইকের ব্রেক কাজ করছে না | Mechanic, soon | Plumber, soon | 55% |
| need food cooked for 30 guests on saturday | Chef, soon | Chef, urgent | 93% |
| lawn is overgrown, cut it whenever | Gardener, flexible | Gardener, soon | 47% |
| গাছের ডালপালা ছাঁটতে হবে | Gardener, soon | Plumber, soon | 31% |
| शादी में जाने के लिए गाड़ी चलाने वाला चाहिए | Driver, soon | DJ, soon | 49% |
| घर बदल रहे हैं, सामान उठाने वाले चाहिए | Mover, soon | Mover, urgent | 41% |
| ঘর বদলাচ্ছি, জিনিস তোলার লোক দরকার | Mover, soon | Carpenter, soon | 58% |
| someone to take care of my toddler tonight while we go out | Babysitter, urgent | Other, soon | 62% |
| set up cctv viewing on my phone and fix the wifi range | Tech, soon | Tech, urgent | 99% |
| कॉम्प्युटर सुरू होत नाही | Tech, soon | Mechanic, soon | 79% |
| இன்டர்நெட் வேலை செய்யவில்லை | Tech, soon | Plumber, soon | 75% |
| need two bouncers for a college fest | Security Guard, soon | Tutor, soon | 21% |
| need someone to walk my dog in the mornings | Other, soon | Babysitter, soon | 41% |

## Limits

- Both the training phrases and the test set are synthetic and small. Real customers will write things we did not imagine; accuracy on real posts is not measured yet.
- Indic-language phrases have not been reviewed by native speakers of each language yet.
- The model only suggests. The customer always sees the guess and can change it before posting.
