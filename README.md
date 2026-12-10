# Al-Islam MD — Employee Portal

Internal portal for the Al-Islam MD team. Each department signs in with its
department email and password, keeps its own stock list (what's in stock /
out of stock), takes and manages customer orders (with the customer's extra
notes and exact website design), and can see the deals coming up (mirroring
our Google Business Profile posts), team announcements, customers, and the
team directory.

Plain HTML/CSS/JS — no build step. Deploy the folder as a static site
(e.g. Vercel) and it just works.

## Files

| File | What it is |
|---|---|
| `index.html` | The page (login + dashboard) |
| `styles.css` | Dark emerald theme matching the main site |
| `app.js` | All portal logic |
| `portal-config.js` | **The one file the owner edits** — departments, passwords, seed data |

## How login works

- Login name = the department email (pick your department from the dropdown).
- Password = whatever is set for that department in `portal-config.js`.
- The session lasts for the browser tab (`sessionStorage`); **Log out**
  ends it.

Department accounts:

| Email | Department | Role |
|---|---|---|
| `al-islam-md@agentmail.to` | Main & Owner Inquiries | **Owner / admin** |
| `jobs-al-islam-md@agentmail.to` | Careers & Job Applications | Department |
| `partnerships-al-islam-md@agentmail.to` | Partnerships & Collaborations | Department |
| `al-islam-md-apps@agentmail.to` | Apps & Google Play Store | Department |
| `support-al-islam-md@agentmail.to` | Client Support & Updates | Department |
| `al-islam-md-webskill-academy@agentmail.to` | D Webskill Academy Admissions | Department |

## Owner: set the passwords

Open **`portal-config.js`** and replace each `"CHANGE-ME"` with that
department's real password:

```js
{
  email: "al-islam-md@agentmail.to",
  label: "Main & Owner Inquiries",
  role: "owner",
  password: "CHANGE-ME", // ← put the real password here
  ...
}
```

Share each password only with that department. To change a password later,
edit the same line and redeploy.

You can also edit the **service catalog** (names, descriptions, and prices
employees choose from when taking an order — `"startingAt": true` shows a
price as "from $X"), the seed stock, seed deals, seed announcements, and
seed orders in the same file. Seeds are only the starting point — the first time
someone changes something in the portal, their browser saves their version.
(The seed orders are clearly marked examples — delete them in the portal
when real orders come in.)

## Features

- **Overview** — welcome, your in-stock / out-of-stock counts, order stats
  (new / in progress / delivered / deadlines within 7 days), recent orders,
  upcoming deals, latest announcements, quick links (main site, Al-Quran Al
  Ghani, MuslimCareer, Google Business Profile).
- **Website Preview** — see our live websites without leaving the portal.
  Switch between the **Business Website** (al-islam-md.netlify.app) and
  **Al-Quran Al Ghani** (al-quran-al-ghani.vercel.app), toggle Desktop /
  Phone size, refresh the preview, or open the live website in a new tab to
  click around and accept things there. The business website blocks
  embedding, so it is shown as a fresh screenshot preview (via thum.io);
  Al-Quran Al Ghani is embedded live in an iframe you can scroll and click.
- **My Stock** — your department's own inventory: add / edit / delete items,
  `+` / `−` quantity buttons, In Stock / Out of Stock status (quantity 0 is
  always out of stock), notes, search, and status filter. Each department's
  list is separate. The **owner** also sees an "All Departments" read-only
  summary of everyone's stock.
- **Orders (Take Orders — IRL orders, taken in real time)** — for in-person
  orders taken with the customer right there. Each order gets an auto ID
  (AMD-1001, AMD-1002, …) and holds:
  - **Customer** — name, email, phone, and a **signature pad** the customer
    signs with finger or mouse (stored on the order as an image).
  - **Services** — tick what the customer needs from the service catalog in
    `portal-config.js` (Custom Business Website, Quran Website, Islamic
    Digital Tool, Google Play Store App, D Webskill Academy Enrollment $50,
    Website Updates & Support, Google Business Profile Setup). Prices show
    on each service, the total auto-fills the Total/Budget field (still
    editable by hand), and the chosen services + prices are saved on the
    order.
  - Service type, package, deadline, status pipeline (New → In Progress →
    In Review → Delivered, or Cancelled), and the assigned department.
  - **Seller** — "Sold by" (the person who sold to the customer, prefilled
    with your department) and a **seller signature pad**.
  Add / edit / delete, quick status change, search, and filter by status or
  department (including "My department"). Editing an order shows the saved
  signatures — clear and re-sign if needed.
  - **🖨 Preview / Print deal** (on every order) — opens the whole deal as a
    clean **deal sheet**: Al-Islam MD header, order ID/date/status, customer
    name/email/phone, services with prices and total, deadline, design
    notes + exact design + checklist, an "AI preview — coming soon"
    placeholder (the AI-generated preview will land there later), and
    customer + seller signature blocks (saved signature image, or a blank
    line to sign on paper). **Print deal sheet** prints only the sheet,
    black-on-white, ready to hand to the customer.
  Open an order's **Details** for:
  - **Extra Notes — what the customer wants**, and
  - **Exact Website Design** — colors, pages, features, reference websites,
    logo/branding, layout wishes — plus a design checklist (Home page,
    About, Services, Contact form, Online payments, Booking, Arabic/RTL,
    Dark mode) saved per order.
- **Deals** — "Deals coming up" board mirroring Google Business Profile
  posts (Live / Coming soon / Ended, with link buttons). Owner can
  add/edit/delete; departments view.
- **Announcements** — team news with dates. Owner posts/deletes; departments
  view.
- **Customers** — everyone who has ordered, gathered automatically from
  the Orders list (name, email, phone, order count, last order) with email
  buttons.
- **Team Directory** — all 6 departments with email buttons; your own
  department is marked "You".

## Honest security note

This is a **team gate, not bank-grade security**:

- The login check happens in the browser against `portal-config.js`, so
  anyone who views the page source can see the passwords. It keeps casual
  visitors out; it does not protect secrets. Don't put anything sensitive
  in stock notes or announcements.
- Data (stock changes, orders — including customer/seller signature
  images — deals, announcements) is stored in each
  browser's `localStorage`. That means changes are **per browser/device** —
  if the Apps department updates stock or takes an order on their phone, the
  owner won't see it on a different computer yet. Orders contain customer
  names, emails, and phone numbers, so treat the portal link and passwords
  with care.
- The planned upgrade is wiring a real backend (Supabase) so accounts are
  properly secured and stock/deals/announcements sync across devices for
  the whole team.

---

© Al-Islam MD Developing Company — Internal use only
