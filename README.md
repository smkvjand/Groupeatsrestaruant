# GroupEats — Restaurant App (Udupi Kitchen · IIITM Gwalior)

Restaurant-facing operations dashboard for GroupEats. Udupi Kitchen staff
sign in, watch student orders arrive in real time, manage order status, and
track progress toward the 10-order free-delivery target. Built with vanilla
JS + Vite + Firebase (Auth + Firestore) — no backend server required.

This app is one half of a two-project system. It shares a Firebase project
and Firestore database with the companion **student** app
(`iiitm-groupeats-student`), which students use to join the group order.

## 1. What it does

- Requires staff sign-in (Firebase Email/Password Auth) before showing any
  dashboard data — unauthenticated visitors are redirected to
  `restaurant-login.html`.
- Live KPIs: Total Orders, Target, Remaining, Delivery Status.
- Large progress card mirroring the student app's `X / 10` view.
- Full order-management table (student, hostel, room, order, phone, time,
  status, actions) with one-click status advancement
  (Pending → Accepted → Preparing → Ready → Delivered) and cancellation.
- Hostel-by-hostel breakdown with counts and percentages.
- **Manual Adjustment** log — a transparent way to note a discrepancy (e.g.
  a phone order taken outside the app). This never creates a fake order
  document and never overwrites the real, order-derived count; it's stored
  as a separate audit note in Firestore.
- Real-time via Firestore `onSnapshot()` — no refresh needed. Any change
  here (e.g. status update) is instantly visible to students.

## 2. Installation

```bash
npm install
```

## 3. Firebase setup

1. Use the **same Firebase project** as the student app (create it in the
   [Firebase Console](https://console.firebase.google.com) if you haven't
   already, and add a Web App to get your config values).
2. Enable **Authentication → Sign-in method → Email/Password**.
3. Create at least one staff account: **Authentication → Users → Add user**
   (email + password). There is no public sign-up flow in this app —
   accounts are provisioned by whoever administers the Firebase project.
4. Enable **Cloud Firestore** (see below).

## 4. Firestore setup

Create the database in **production mode**. Shared data model:

```
restaurants/
  udipi-kitchen/
    name, targetOrders, active, deliveryUnlocked, createdAt, updatedAt
    orders/
      {orderId}/
        studentName, hostel, roomNumber, phone, orderDetails,
        status, createdAt, updatedAt
    adjustments/
      {adjustmentId}/
        delta, reason, staffEmail, createdAt
```

On first sign-in, the dashboard automatically creates the
`restaurants/udipi-kitchen` document (with `targetOrders: 10`,
`active: true`, `deliveryUnlocked: false`) if it doesn't already exist.

Order counts are always computed from actual `orders` documents — there is
no separate manually-edited total that can drift from reality.

## 5. Authentication setup

This app uses **Firebase Email/Password Authentication**. Sign-in state is
managed entirely by the Firebase Auth SDK (`onAuthStateChanged`) — never by
`localStorage`, and no password is ever stored in the frontend. Visiting
`index.html` without a valid session redirects to `restaurant-login.html`;
signing in redirects back.

## 6. Environment variables

Copy `.env.example` to `.env` and fill in your Firebase web config (same
project/values as the student app):

```bash
cp .env.example .env
```

```
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=
```

**Note:** a Firebase web API key is not a secret — it identifies your
Firebase project, similar to a public client ID. `.env` is git-ignored for
convenience and per-environment config, not because the key is sensitive.
The real security boundary is **Firestore Security Rules** plus **Firebase
Authentication**, described next. Never commit `.env`, and never place a
Firebase service-account JSON or Admin SDK credentials anywhere in this
frontend project.

## 7. Firestore security rules

Deploy [`firestore.rules`](./firestore.rules) (same file as the student
repo — deploy once for the shared project):

```bash
firebase deploy --only firestore:rules
```

Summary:

- Public **read** access to restaurant info and orders (needed for the
  student app's live counts).
- Only **signed-in staff** (`request.auth != null`) can update or delete
  orders, change status, write restaurant settings, or read/write manual
  adjustment logs.
- Students can create orders but never touch status or restaurant data.
- No rule ever uses `allow read, write: if true;`.

## 8. Local development

```bash
npm run dev
```

Vite serves both `index.html` and `restaurant-login.html`; visit the login
page first (e.g. `http://localhost:5173/restaurant-login.html`).

## 9. Production build

```bash
npm run build
```

Builds both `index.html` and `restaurant-login.html` into `dist/`.

## 10. GitHub deployment

Push this folder as its own repository, e.g. `iiitm-groupeats-restaurant`.
**Do not commit** `.env`, any service-account JSON, private keys, passwords,
tokens, or API secrets — `.gitignore` already excludes `.env`, `dist/`, and
`node_modules/`.

## 11. Cloudflare Pages deployment

1. Create a new Cloudflare Pages project connected to the
   `iiitm-groupeats-restaurant` GitHub repository.
2. Build settings:
   - **Build command:** `npm run build`
   - **Output directory:** `dist`
3. Under **Settings → Environment variables**, add the same
   `VITE_FIREBASE_*` values — set them in Cloudflare Pages, **not** in the
   repository.
4. Deploy.

## 12. Custom domain setup

Once both Cloudflare Pages projects (student + restaurant) are live, attach
separate subdomains in **Cloudflare Pages → Custom domains**, e.g.:

```
students.example.com    → iiitm-groupeats-student
restaurant.example.com  → iiitm-groupeats-restaurant
```

Both continue to read/write the same Firebase project regardless of domain.
