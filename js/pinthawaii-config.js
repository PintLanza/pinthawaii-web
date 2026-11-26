/* PintHawaii site config.
   Logo A (hibiscus) is FINAL. Variant B is archived and is not used.
   Paid listing CTAs stay hidden until a checkout is wired (paidListingsEnabled).
   Journey / My Hawaii Journey is hidden on the live site (journeyEnabled)
   until Hawaii quests exist; Lanzarote leftover quests must not be shown.
   Area chips: the first button is the current island's most popular tourist
   destination, and the list default is always that first chip (not hardcoded).
   Island buttons: Oahu (live), Maui / Big Island / Kauai (coming soon). */
window.PH = window.PintHawaii = {
  name: "PintHawaii",
  subtitle: "Hawaii drinks prices",
  place: "Oahu",
  region: "Hawaii",
  domain: "pinthawaii.com",
  currency: "USD",
  symbol: "$",
  tz: "Pacific/Honolulu",
  ageLimit: 21,
  logoVariant: "a",
  logoFinal: true,
  lang: "en",
  paidListingsEnabled: false,
  journeyEnabled: false,
  currentIslandId: "oahu",
  islands: [
    {
      id: "oahu",
      name: "Oahu",
      status: "live",
      featuredTownId: "waikiki",
      featuredTownName: "Waikiki",
      allId: "all",
      allLabel: "All of Oahu"
    },
    {
      id: "maui",
      name: "Maui",
      status: "coming-soon",
      featuredTownId: "kaanapali",
      featuredTownName: "Kāʻanapali",
      allId: "all",
      allLabel: "All of Maui"
    },
    {
      id: "big-island",
      name: "Big Island",
      status: "coming-soon",
      featuredTownId: "waikoloa",
      featuredTownName: "Waikoloa",
      allId: "all",
      allLabel: "All of the Big Island"
    },
    {
      id: "kauai",
      name: "Kauai",
      status: "coming-soon",
      featuredTownId: "poipu",
      featuredTownName: "Poʻipū",
      allId: "all",
      allLabel: "All of Kauai"
    }
  ]
};
