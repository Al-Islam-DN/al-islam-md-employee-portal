/* ============================================================
   Al-Islam MD — Employee Portal configuration
   ------------------------------------------------------------
   OWNER: this is the one file you edit.
   - Set each department's password below (replace "CHANGE-ME").
   - Edit the seed stock, deals, and announcements if you like.
     (Seeds are only the starting point — once someone changes
     something in the portal, their browser remembers it.)
   ============================================================ */

window.PORTAL_CONFIG = {

  /* ----------------------------------------------------------
     Department accounts.
     "email" is the login name. "role" is "owner" for the main
     admin account and "department" for everyone else.
     Owner: set each department's password here.
     ---------------------------------------------------------- */
  departments: [
    {
      email: "al-islam-md@agentmail.to",
      label: "Main & Owner Inquiries",
      role: "owner",
      // Owner password is set (stored as a SHA-256 hash, not plain text).
      passwordHash: "c964c52a3df6f9d12beba6434ce5536394c0d970da61b1a2218b1e5fd0a1cebd",
      description: "Main inbox and owner inquiries. Full portal access, including deals and announcements."
    },
    {
      email: "jobs-al-islam-md@agentmail.to",
      label: "Careers & Job Applications",
      role: "department",
      password: "CHANGE-ME", // Owner: set this department's password here
      description: "Job applications, open roles, and hiring."
    },
    {
      email: "partnerships-al-islam-md@agentmail.to",
      label: "Partnerships & Collaborations",
      role: "department",
      password: "CHANGE-ME", // Owner: set this department's password here
      description: "Partner onboarding, collaborations, and sponsorships."
    },
    {
      email: "al-islam-md-apps@agentmail.to",
      label: "Apps & Google Play Store",
      role: "department",
      password: "CHANGE-ME", // Owner: set this department's password here
      description: "ImanFitness, Al-Quran Al Ghani, and Google Play Store listings."
    },
    {
      email: "support-al-islam-md@agentmail.to",
      label: "Client Support & Updates",
      role: "department",
      password: "CHANGE-ME", // Owner: set this department's password here
      description: "Client support, website updates, and help requests."
    },
    {
      email: "al-islam-md-webskill-academy@agentmail.to",
      label: "D Webskill Academy Admissions",
      role: "department",
      // Password set by owner (stored as a SHA-256 hash, not plain text).
      passwordHash: "b60111c81a0007d5540e3cad16fc3cb1600f66e3ef6d92e85682167df0478644",
      description: "D Webskill Academy enrollment and student admissions."
    }
  ],

  /* ----------------------------------------------------------
     Service catalog — what employees can choose when taking
     an IRL order. OWNER: edit names, descriptions, and prices
     here. "price" is in US dollars. "startingAt: true" shows
     the price as "from $X" (a starting price); leave it off
     for a fixed price like the $50 Webskill Academy seat.
     ---------------------------------------------------------- */
  services: [
    {
      name: "Custom Business Website",
      description: "A custom website for a business, masjid, or organization.",
      price: 499,
      startingAt: true
    },
    {
      name: "Quran Website",
      description: "Quran reading/listening website with reciters, translations, and prayer times.",
      price: 499,
      startingAt: true
    },
    {
      name: "Islamic Digital Tool",
      description: "A custom Islamic web tool — prayer times, Hifz tracker, class portal, and more.",
      price: 399,
      startingAt: true
    },
    {
      name: "Google Play Store App",
      description: "Android app published on the Google Play Store.",
      price: 899,
      startingAt: true
    },
    {
      name: "D Webskill Academy Enrollment",
      description: "One seat in the D Webskill Academy web development course.",
      price: 50
    },
    {
      name: "Website Updates & Support",
      description: "Updates, fixes, and ongoing support for an existing website.",
      price: 49,
      startingAt: true
    },
    {
      name: "Google Business Profile Setup",
      description: "Set up or fix a Google Business Profile so customers find the business on Google.",
      price: 99,
      startingAt: true
    }
  ],

  /* ----------------------------------------------------------
     Seed stock, per department email.
     quantity = how many available (slots, seats, listings…).
     status: "in" = In Stock, "out" = Out of Stock.
     (Quantity 0 always shows as Out of Stock.)
     ---------------------------------------------------------- */
  seedStock: {
    "al-islam-md@agentmail.to": [
      { name: "Custom website projects", quantity: 5, status: "in", note: "Slots open for new client websites." },
      { name: "Quran website builds", quantity: 3, status: "in", note: "Quran sites and Islamic digital tools." },
      { name: "Google Business Profile posts", quantity: 1, status: "in", note: "Next post: Al-Quran Al Ghani launch." }
    ],
    "jobs-al-islam-md@agentmail.to": [
      { name: "Open roles", quantity: 0, status: "out", note: "No roles open right now — check back soon." },
      { name: "Internship slots", quantity: 2, status: "in", note: "For students learning web development." }
    ],
    "partnerships-al-islam-md@agentmail.to": [
      { name: "Partner onboarding slots", quantity: 4, status: "in", note: "New partners we can take on this month." },
      { name: "Sponsor placements (MuslimCareer)", quantity: 1, status: "in", note: "Profile live at muslimcareer.com/sponsors/al-islam-md." }
    ],
    "al-islam-md-apps@agentmail.to": [
      { name: "ImanFitness — Play Store listing", quantity: 1, status: "in", note: "Closed testing — recruiting the 12 testers needed for production." },
      { name: "Al-Quran Al Ghani — web app", quantity: 1, status: "in", note: "Live at al-quran-al-ghani.vercel.app." },
      { name: "Faizul Uloom app", quantity: 0, status: "out", note: "Paused for now." },
      { name: "Bayaan Academy website", quantity: 1, status: "in", note: "Live — awaiting academy adoption." }
    ],
    "support-al-islam-md@agentmail.to": [
      { name: "Client support slots", quantity: 10, status: "in", note: "Open support conversations we can handle." },
      { name: "Website update requests", quantity: 6, status: "in", note: "Small updates for existing client sites." }
    ],
    "al-islam-md-webskill-academy@agentmail.to": [
      { name: "Webskill Academy seats ($50)", quantity: 25, status: "in", note: "D Webskill Academy course enrollment — $50 per seat." },
      { name: "1-on-1 mentoring slots", quantity: 3, status: "in", note: "Personal mentoring for academy students." }
    ]
  },

  /* ----------------------------------------------------------
     Seed deals — these mirror our Google Business Profile
     posts. status: "Live", "Coming soon", or "Ended".
     ---------------------------------------------------------- */
  seedDeals: [
    {
      title: "Al-Quran Al Ghani is live 📖",
      description: "Alhamdulillah — we just launched Al-Quran Al Ghani. Read, listen, and reflect on the Noble Quran: all 114 surahs with audio from 12+ reciters, a true 15-line mushaf view, Mic mode that follows your recitation, Hifz mode, translations, and prayer times. Free to use.",
      status: "Live",
      date: "2026-12-10",
      link: "https://al-quran-al-ghani.vercel.app",
      buttonLabel: "Learn more"
    },
    {
      title: "D Webskill Academy — enroll for $50",
      description: "Learn web development with D Webskill Academy by Al-Islam MD. One course, $50, built for Muslim students who want real skills. Seats are limited — contact admissions to join.",
      status: "Live",
      date: "2026-12-10",
      link: "https://al-islam-md.netlify.app",
      buttonLabel: "Enroll now"
    },
    {
      title: "New deal coming soon",
      description: "Owner: edit this card in the portal to announce the next offer, then post the same deal on our Google Business Profile.",
      status: "Coming soon",
      date: "",
      link: "https://al-islam-md.netlify.app",
      buttonLabel: "Stay tuned"
    }
  ],

  /* ----------------------------------------------------------
     Seed announcements (newest first is fine — the portal
     sorts by date).
     ---------------------------------------------------------- */
  seedAnnouncements: [
    {
      date: "2026-12-10",
      text: "Assalamu alaikum team — welcome to the Al-Islam MD Employee Portal! Each department has its own stock list here. Keep your quantities updated so everyone knows what's available."
    },
    {
      date: "2026-12-10",
      text: "Reminder: the Deals board mirrors our Google Business Profile posts. When a new deal goes up here, it should also be posted on Google so customers see it."
    }
  ],

  /* ----------------------------------------------------------
     Seed orders — EXAMPLES so the team can see how orders
     look. Delete them in the portal when real orders come in.
     status: "New", "In Progress", "In Review", "Delivered",
     or "Cancelled". department = the assigned department's
     email. checklist keys match the design checklist in the
     order detail view.
     ---------------------------------------------------------- */
  seedOrders: [
    {
      code: "AMD-1001",
      customerName: "Example — Masjid Committee",
      customerEmail: "example-masjid@example.com",
      customerPhone: "",
      serviceType: "Quran Website",
      packageText: "Example: Masjid website order",
      amount: 499,
      deadline: "2026-12-20",
      status: "New",
      department: "al-islam-md@agentmail.to",
      createdDate: "2026-12-09",
      notes: "EXAMPLE ORDER — delete me when real orders come in. Customer wants a website for their masjid with prayer times on the home page and a donations page.",
      designBrief: "Colors: deep emerald green and gold, like our own site. Pages: Home, Prayer Times, About, Events, Donate, Contact. Reference: al-quran-al-ghani.vercel.app for the clean Quran look. Logo: they will send a gold crescent logo.",
      checklist: { home: true, about: true, services: false, contact: true, payments: true, booking: false, arabic: true, darkMode: true }
    },
    {
      code: "AMD-1002",
      customerName: "Example — Academy Student",
      customerEmail: "example-student@example.com",
      customerPhone: "",
      serviceType: "D Webskill Academy",
      packageText: "Example: Webskill Academy enrollment",
      amount: 50,
      deadline: "2026-12-15",
      status: "In Progress",
      department: "al-islam-md-webskill-academy@agentmail.to",
      createdDate: "2026-12-08",
      notes: "EXAMPLE ORDER — delete me when real orders come in. Student enrolled in D Webskill Academy, wants to start with HTML/CSS basics.",
      designBrief: "",
      checklist: { home: false, about: false, services: false, contact: false, payments: false, booking: false, arabic: false, darkMode: false }
    },
    {
      code: "AMD-1003",
      customerName: "Example — App Client",
      customerEmail: "example-app@example.com",
      customerPhone: "",
      serviceType: "Google Play App",
      packageText: "Example: ImanFitness-style prayer app",
      amount: 899,
      deadline: "2026-12-12",
      status: "In Review",
      department: "al-islam-md-apps@agentmail.to",
      createdDate: "2026-12-07",
      notes: "EXAMPLE ORDER — delete me when real orders come in. Customer wants a prayer-times app like ImanFitness for their community.",
      designBrief: "Dark theme, emerald accents. Screens: prayer times with Athan, Quran reader, tasbih counter. Arabic + English.",
      checklist: { home: true, about: false, services: true, contact: true, payments: false, booking: false, arabic: true, darkMode: true }
    }
  ]
};
