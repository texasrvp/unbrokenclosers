/*
  Unbroken Closers — site settings.
  Edit the values below; every page reads from here.
*/
window.UC_CONFIG = {
  siteUrl: "https://unbrokenclosers.com",
  email: "hello@unbrokenclosers.com",
  phone: "",                       // e.g. "(254) 555-0100" — leave blank to hide

  // Your headshot. Save it as img/lj.jpg (portrait, about 800x1000) and it appears on the About page
  // and next to your name on the home page. If the file isn't there, the site shows nothing broken.
  photo: "img/lj.jpg",

  // Force the Videos menu link on (true) or leave it automatic (false = shows once 3 videos have an ID below).
  showVideos: false,

  // ===== YOUR VIDEOS: the only thing left to fill in =====
  // After you post a video on YouTube, paste its ID between the quotes. That one paste puts it on the
  // Videos page AND on its matching page (the fear on fears.html, the objection on its own page).
  // The ID is the part after "shorts/" or "v=":  youtube.com/shorts/AbC123xyz  ->  "AbC123xyz"
  // Numbers match the scripts doc (Script 1, F1-F7, Scripts 2-30). Blank = hidden, nothing looks broken.
  // The Videos menu link turns on by itself once 3 videos have an ID.
  videos: {
    "hello": "",                         // Script 1: the 90-second hello (also plays on Home and About)
    "fear-money": "",                    // F1. The Fear of Making Money
    "fear-success": "",                  // F2. The Fear of Being Successful
    "fear-cold-calling": "",             // F3. The Fear of Cold-Calling
    "fear-prospecting": "",              // F4. The Fear of Prospecting
    "fear-winning": "",                  // F5. The Fear of Winning
    "fear-referrals": "",                // F6. The Fear of Asking for Referrals
    "fear-closing": "",                  // F7. The Fear of Closing
    "price-too-high": "",                // 2. Your price is too high.
    "think-about-it": "",                // 3. I need to think about it.
    "talk-to-my-spouse": "",             // 4. I need to talk to my spouse first.
    "just-looking": "",                  // 5. I’m just looking.
    "cheaper-somewhere-else": "",        // 6. I can get it cheaper somewhere else.
    "trade-offer-too-low": "",           // 7. Your trade offer is way too low.
    "payment-too-high": "",              // 8. The monthly payment is too high.
    "not-ready-today": "",               // 9. I’m not ready to buy today.
    "send-me-information": "",           // 10. Just send me some information.
    "already-have-someone": "",          // 11. I already have someone for that.
    "happy-with-what-i-have": "",        // 12. I’m happy with what I have.
    "no-time-right-now": "",             // 13. I don’t have time right now.
    "been-burned-before": "",            // 14. I’ve been burned before.
    "shop-around": "",                   // 15. I want to shop around first.
    "cant-afford-it": "",                // 16. I can’t afford it right now.
    "dont-need-it": "",                  // 17. I don’t need it.
    "call-me-later": "",                 // 18. Call me back in a few months.
    "no-extended-warranty": "",          // 19. I don’t want an extended warranty.
    "whats-your-best-price": "",         // 20. Just give me your best price.
    "advertising-doesnt-work": "",       // 21. Advertising doesn’t work for my business.
    "wait-for-rates": "",                // 22. I'll wait for rates to come down.
    "upside-down": "",                   // 23. I owe more on my car than it's worth.
    "buy-online": "",                    // 24. I'll just buy it online and have it delivered.
    "rate-went-up": "",                  // 25. My rate went up again. I'm shopping around.
    "raise-deductible": "",              // 26. I'll just raise my deductible.
    "app-cheaper": "",                   // 27. An app quoted me cheaper.
    "own-facebook-ads": "",              // 28. I'll just run my own Facebook ads.
    "show-me-return": "",                // 29. Show me exactly what I'll get back.
    "print-is-dead": "",                // 30. Nobody reads print anymore.
    // The 2026 buyer: AI, crypto and invoice (scripts 31-36)
    "ai-says-cheaper": "",               // 31. ChatGPT says this car should be cheaper.
    "been-on-the-lot": "",               // 32. That car has been on your lot for 90 days. You’ll take less.
    "text-me-out-the-door": "",          // 33. Just text me your out-the-door price.
    "ai-says-skip-warranty": "",         // 34. My AI said not to buy the extended warranty.
    "after-i-sell-my-crypto": "",        // 35. I’ll come back once I sell my crypto.
    "i-know-your-invoice": ""           // 36. I know your invoice and your dealer cash. Sell it to me at invoice.
  },


  // Google Analytics 4 measurement ID, e.g. "G-XXXXXXX". Blank = no tracking scripts load.
  ga4Id: "G-E8PH05W2J0",

  // Top-of-page announcement bar. Blank text = hidden.
  announcement: {
    text: "Founding teams lock in their monthly rate for life.",
    linkText: "See the offer",
    href: "index.html#founding"
  },

  // Founding team offer: update "taken" as you sign teams. The site shows spots left.
  foundingSpots: { total: 5, taken: 0 },

  // Closer's Circle lives on Skool. joinUrl = the sales page with the Join button; communityUrl = members' home.
  skoolJoinUrl: "https://www.skool.com/unbroken-closers-7322/about",
  skoolCommunityUrl: "https://www.skool.com/unbroken-closers-7322",
  circlePrice: { regular: 79, founding: 49, foundingSpots: 10 },

  // Partner links
  softPitchUrl: "https://freshupleads.com/train.html",
  leadsUrl: "https://freshupleads.com",
  awardsUrl: "https://printwins.shop",
  memoirUrl: "https://a.co/d/0by2Ndh7", // Amazon link to "Stripped Bare, But Unbroken" — blank hides the button

  // Social profiles (blank = hidden)
  social: {
    youtube: "",
    tiktok: "",
    linkedin: "https://www.linkedin.com/in/larrydstephens/",
    facebook: "",
    instagram: ""
  },

  // Real testimonials only. The section stays hidden until you add one.
  // { quote: "...", name: "Jane Doe", role: "Sales Manager, Example Ford" }
  testimonials: [],

  // Open events (newest last). Empty = the Events page shows a "notify me" form.
  // { title: "Field Ready Bootcamp", date: "2026-11-14", time: "8:30 AM", city: "Killeen, TX", venue: "TBD", price: "$149 per seat", href: "book.html?session=bootcamp" }
  events: [],

  // Closer of the Month winners: shown on the Wall (wall.html) and the Awards page. Real winners only, with their OK.
  // { name: "Jane Doe", company: "Example Ford", month: "October 2026", award: "Closer of the Month",
  //   why: "14 units and a 100% CSI month", photo: "img/winners/jane.jpg" }   (why and photo are optional)
  hallOfFame: [],

  // 90-second hello video on the home and About pages. Easiest: paste its YouTube ID into videos.hello above.
  // Or fill ONE here instead: a Vimeo ID or an MP4 path (e.g. "img/hello.mp4"). vertical: true if you film it on a phone held upright.
  helloVideo: { youtubeId: "", vimeoId: "", mp4: "", poster: "img/lj.jpg", vertical: false },

  // Optional numbers for the credibility strip on the home page. Leave null to hide. Real numbers only.
  credentials: { yearsInSales: 30, repsTrained: 1000, statesLed: null },

  // Automatic follow-up emails after the assessment, quiz, scorecard and newsletter (needs RESEND_API_KEY in Netlify).
  emailFollowUp: true,

  // "Practice this objection" buttons open the Fresh Up trainer with that objection.
  practiceUrl: "https://freshupleads.com/train",

  // Soft Pitch demo video (YouTube ID) for the Tools page. Blank = hidden.
  softPitchDemoId: "",

  // Booking calendar: Cal.com
  // username = the part after cal.com/ in your booking link (cal.com/YOURNAME).
  // events = the event slug for each session type (the part after your name, e.g. cal.com/YOURNAME/free-team-workshop).
  // Any session without its own event uses "default". Blank username = the request form below is used instead.
  calcom: {
    username: "l.-stephens-738n6h",
    // Matched to the events on your Cal.com page today. Create the others in Cal.com, then put their slugs here.
    events: {
      "default": "30min",
      workshop: "45-minute-free-team-workshop-event",
      team: "consultation",            // your "Unbroken Closers Consultation" event
      circle: "15min",
      bootcamp: "30min",
      manager: "30min",
      fi: "consultation",
      speaking: "30min"
    }
  },
  calendlyUrl: "",
  booking: {
    daysAhead: 45,
    minNoticeDays: 1,
    timezone: "America/Chicago",
    // Times by weekday (0 = Sunday ... 6 = Saturday). Empty = closed.
    slots: {
      0: [],
      1: ["7:00 AM", "7:30 AM", "6:00 PM", "6:30 PM", "7:00 PM"],
      2: ["7:00 AM", "7:30 AM", "6:00 PM", "6:30 PM", "7:00 PM"],
      3: ["7:00 AM", "7:30 AM", "6:00 PM", "6:30 PM", "7:00 PM"],
      4: ["7:00 AM", "7:30 AM", "6:00 PM", "6:30 PM", "7:00 PM"],
      5: ["7:00 AM", "7:30 AM", "12:00 PM"],
      6: ["9:00 AM", "10:00 AM", "11:00 AM"]
    },
    // Length of each session in minutes, used for "Add to calendar"
    lengths: { workshop: 45, team: 30, circle: 15, bootcamp: 30, manager: 20, fi: 30, speaking: 30 },
    blockedDates: []               // e.g. ["2026-11-26", "2026-12-25"]
  }
};
