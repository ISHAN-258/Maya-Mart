# Maya Mart — naye features ka setup (dukan ke liye)

Sab kuch Google Sheet se chalta hai. Coding ki zaroorat nahi.

## 1. Settings tab (offer, delivery, timing, UPI)
Catalog wali Google Sheet mein ek naya tab banaiye, naam: **settings**. Do column: `key` | `value`

| key | value (example) | kya karta hai |
|---|---|---|
| offer_banner | Aaj 500 se upar free delivery! | site ke upar laal patti |
| delivery_charge | 30 | home delivery ka charge (₹) |
| free_delivery_above | 500 | itne ke upar delivery free |
| min_order | 100 | kam se kam order (₹) |
| open_time | 08:00 | dukan kab khulti hai (24 ghante wala time) |
| close_time | 21:30 | dukan kab band hoti hai |
| upi_id | mayamart@okaxis | UPI payment yahan aayega |
| upi_name | Maya Mart | UPI app mein dikhne wala naam |
| google_review_url | https://g.page/r/…/review | Google review ka link (Google Business Profile → "Ask for reviews") |
| orders_url | (Apps Script ka /exec link) | orders aur reviews save karne ke liye (step 3) |

Value badlo → site par turant badal jata hai.

## 2. Wholesale rate
Product wale tab (`mayamartmau.in`) mein do naye column jodiye:
- `wholesale_price` — dukandaaron ka rate
- `wholesale_min_qty` — wholesale mein kam se kam kitne piece

Jis product mein wholesale_price khaali hai, wholesale mode mein bhi retail rate lagega.
Site par upar **Retail / Wholesale** button hai.

Search ke liye extra shabd chahiye to `keywords` column bhi jod sakte hain (jaise: "aata gehun").

## 3. Har order Google Sheet mein (Order ID + status)
1. Catalog sheet → Extensions → Apps Script → `apps-script/Code.gs` ka poora code paste → Save.
2. Deploy → New deployment → Web app → Execute as: **Me**, Who has access: **Anyone** → Deploy.
3. /exec link copy karke settings tab mein `orders_url` ke saamne daaliye.
4. Ab har order **Orders** tab mein aayega: Order ID, naam, phone, saamaan, total, payment, Status.
   Order pahunch jaye to Status cell mein **Delivered** likhiye. Customer ko "Mere orders" mein dikhega.
WhatsApp par order pehle ki tarah aata rahega.

Isi script se reviews turant website par aate hain (`AUTO_PUBLISH_REVIEWS = true`; false karoge to pehle approve karna hoga).

## 4. QR posters
- `https://mayamartmau.in/poster.html` kholiye → **Review QR** (counter ke liye) ya **Order QR** (gate ke liye) → **Print / PDF save**.
- Review QR scan → stars + review → review website par → Google review page khulta hai, review pehle se copy hota hai, bas Paste + Post.

## 5. Google Business Profile
Google Business Profile → Edit profile → Website: `https://mayamartmau.in` daaliye.
"Ask for reviews" se review link copy karke settings mein `google_review_url` mein daaliye.

## Customer ko kya naya mila
- Hindi + English search: "आटा", "aata", "atta", "chini", "dal" sab chalega
- Retail / Wholesale rate
- Order ID, mobile number, delivery charge, minimum order, dukan khuli/band
- UPI (PhonePe / GPay / Paytm) ya Cash on Delivery, koi gateway fees nahi
- "Mere orders": pichhla order ek click mein dobara, "Monthly rashan" list save
- Site update hote hi purane customers ko naya version (purana bug theek)
