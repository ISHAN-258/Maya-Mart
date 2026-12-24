# Maya Mart: setup (ek baar, lagbhag 10 minute)

| Kahan | Kya |
|---|---|
| `mayamartmau.in` | Grahak ki dukan. Saamaan, daam aur stock seedhe catalogue sheet se. |
| `mayamartmau.in/dukan.html` | Dukan ka panel: bolkar bikri, udhaar khata, orders, reviews. |

Setup se pehle bhi panel **demo** mein chalta hai: hisaab sirf usi phone mein rehta hai.

## 1. Dukan ki sheet jodna
1. Nayi khaali Google Sheet banaiye: **Maya Mart Dukan**. (Catalogue wali sheet mein kuch nahi badalna.)
2. Extensions → Apps Script → purana code hatakar `apps-script/Code.gs` ka poora code paste → Save.
3. ⚙ Project Settings → Script Properties → Add:
   - `ADMIN_PASSWORD` = panel ka password (kam se kam 6 akshar)
   - `GEMINI_API_KEY` = zaroori nahi. Daalne par ajeeb tarah se boli baat bhi AI samajhta hai.
4. Upar function mein `setup` chuniye → Run → permission. Saare tab apne aap ban jayenge.
5. Deploy → New deployment → Web app → Execute as **Me**, access **Anyone** → Deploy → `/exec` link copy.
6. Woh link `js/extras.js` mein `SCRIPT_URL: ''` ke beech daalna hai.

Password ya key kabhi code ya chat mein mat likhiye. Password badalna ho to Script Properties mein badal dijiye, purane login apne aap band ho jayenge.

## 2. Sheet ke tab
| Tab | Kaam |
|---|---|
| Bikri | bina parchi ki har bikri, Marg Code ke saath |
| Udhaar | kisne kitna liya, kitna lautaya |
| Hisaab | roz ka cash / UPI / udhaar, apne aap |
| Marg List | ek din ka jod. B1 mein tareekh badliye, list Marg mein chadha dijiye |
| Orders | website ke orders |
| Reviews | `approved` wale hi website par dikhte hain |
| Settings | offer, delivery charge, timing, UPI ID |

## 3. Panel kaise chalayein
Mic dabaiye aur boliye: "do kilo chini, ek Maggi paanch wali". Phir **नकद**, **UPI** ya **उधार** dabaiye. Bas.
- "Ramesh ke khaate mein" bolne par udhaar mein jata hai, "Ramesh ne paanch sau jama kiye" par khaate se ghat jata hai.
- Peele rang ki line ka matlab: ek baar dekh lijiye, sahi saamaan hai ya nahi.
- Internet na ho to likhkar jodiye. Entry phone mein rukegi aur baad mein sheet mein chali jayegi.
- Phone par Chrome → menu → "Add to Home screen", to app ki tarah khulega.

## 4. Wholesale
Catalogue ke `mayamartmau.in` tab mein `wholesale_price` aur `wholesale_min_qty` column jodiye.

## 5. QR posters
`mayamartmau.in/poster.html` → Review QR ya Order QR → Print.
