/* PintHawaii legal copy (EN+ES). No address or personal email is published. */
window.PLLegal = {
  "en": {
    "legalTitle": "Legal notice",
    "privacyTitle": "Privacy policy",
    "cookiesTitle": "Cookies",
    "termsTitle": "All-in — terms for bar owners",
    "priceCheck": "Prices can change, check with the venue",
    "reportBar": "Is this your business? Report a mistake or ask for removal",
    "drinkResp": "Drink responsibly",
    "ageNotice": "21+",
    "featuredPaid": "Sponsored",
    "privacyRead": "I have read the Privacy policy",
    "contributeConfirm": "By submitting, you confirm this information is accurate to your knowledge and agree we may publish it.",
    "legalOwner": "This website and app (pinthawaii.com) are owned and run by Liam Laffey, Ireland.",
    "legalContactLead": "To contact us, use the site’s feedback form. We do not publish a phone number or personal email address.",
    "footerLegal": "Legal notice",
    "legalParas": [
      "PintHawaii is a free, independent information service for visitors to Hawaii. All prices, happy hours, opening times, atmosphere tags and other details come from users, from bars themselves and from public menus and venue websites; bars with no listed price show an area average. They may be incomplete, out of date or wrong. Always check the price and terms with the venue before you order.",
      "PintHawaii is not affiliated with, endorsed by or acting for any bar, restaurant or business listed, unless a listing is clearly marked “Featured” (a paid placement). A listing is not a recommendation.",
      "User contributions (prices, votes, tags and event tips) are the views of the person who posted them, not PintHawaii. We may edit or remove any contribution. Please don’t post anything false, offensive or that you don’t have the right to share. We do not publish free-text reviews of named bars.",
      "PintHawaii is provided “as is”, without any warranty. To the fullest extent permitted by law, PintHawaii and its owner are not liable for any loss, cost or damage arising from use of, or reliance on, the information on this site or app, or from any dealings with a listed venue. Nothing here excludes liability that cannot be excluded by law.",
      "Please drink responsibly. You must be of legal drinking age (21+ in the United States). Never drink and drive.",
      "Bar owners: if anything about your venue is wrong, or you’d like it removed, use the site’s feedback form and we’ll aim to fix it within 48 hours."
    ],
    "privacySections": [
      {
        "h": "Who is responsible",
        "p": "The controller is Liam Laffey, Ireland. To exercise your rights or ask a question, use the site’s feedback form (https://pinthawaii.com/#/feedback). We do not publish a phone number or personal email address. This policy covers the PintHawaii website (intended domain pinthawaii.com). Official iPhone and Android apps have not been submitted yet. TODO: update this section when apps and a production backend go live. This local build does not send data to PintLanza or any third-party analytics."
      },
      {
        "h": "The iPhone and Android apps",
        "p": "The visitor apps do not have accounts, and they do not use tracking, advertising or analytics SDKs. You can use them without signing in. Favourites, pub crawls, reminder and language settings, and a cached copy of the price list stay on your phone. They are not sent to us. Location is optional. If you allow it, it is used live on the device only, to sort the Near me list and a pub crawl by walking distance. It is never stored on the phone and never sent to us. If you refuse, you can pick a town instead. Happy hour reminders and price-change alerts are local notifications scheduled on your phone. They are not push messages from a PintHawaii server. The apps download the public price list, community totals and events from pinthawaii.com so everyone sees the same prices. Opening “Open in Maps” or a page on pinthawaii.com uses your phone’s Maps or browser; we do not receive your location from that. What the apps send: when you tap a vote, an atmosphere tag, the wheelchair question or “I’m interested” on an event, the app sends that tap to our EU server with a random device ID. The app makes this ID itself on your phone; it is not your name, phone number or advertising ID. The server stores it only as a one-way hash, and uses it so each phone gets one vote per bar per day and can see its own votes. The app also sends the same random ID when it refreshes the shared counts and events, so it can show which ones are yours. The app also sends an anonymous install count once, described under “Install counts” below. It has no device ID. There are no ads and no tracking, and we do not sell or share this data. Your GPS location stays on your phone. Price corrections, “list your business”, feedback and payments are website features. When you tap “Add a price” or “Update a price” in an app, it opens the website's anonymous price form in an in-app browser, and that form is covered by the website sections of this policy."
      },
      {
        "h": "What we store on your device (website)",
        "p": "On the website, PintHawaii keeps a random device id, your language, prices you add, your votes, the atmosphere tags you tap, pending happy-hour edits, loyalty stamps and listing drafts in localStorage on this phone or browser. We also keep two small local flags so we can hide the install banner for a while and count the first opening of the installed app once. We do not use advertising or tracking cookies, and we do not sell data. Fonts are hosted on this site, so your browser does not request fonts from Google."
      },
      {
        "h": "What we store on our EU server",
        "p": "Shared votes, atmosphere tags, price updates, “still right?” confirmations and event interest taps are sent to our host, Hetzner Online GmbH, in Germany (EU), so everyone sees the same counts and live prices. For those shared counts the server stores only a one-way (HMAC) hash of the device id, never your name, email or location. Contact us messages are stored as described below. This includes the taps sent by the iPhone and Android apps. We also keep anonymous daily totals of app installs, as described below; those totals have no device id attached."
      },
      {
        "h": "Votes",
        "p": "We store the hashed device id, the bar, whether the vote was up or down, and the date. There is one vote per bar per device per day. Votes are kept for a rolling 30 days and then deleted. “This week” is the last 7 days; the longer total is the last 30 days. To stop fake votes, the server also signs each random device ID and keeps a list of the hashed IDs it has seen, deleted 30 days after their last use. The website keeps that signature next to the device ID on your device. Each internet connection can cast up to 5 votes an hour. If one bar suddenly gets lots of thumbs-up, the extra votes wait for a quick manual check before they count. A bar owner’s own votes on their bar are not counted for 24 hours after their claim is approved."
      },
      {
        "h": "Atmosphere tags",
        "p": "We store the hashed device id, the bar and the tag. A tag stays until you turn it off. We do not currently auto-delete old tags."
      },
      {
        "h": "Price updates and confirmations",
        "p": "We store the hashed device id, the bar, the drink, the size, the new price or a confirmation that the listed price is still right, and the date. Small updates go live for everyone straight away. If a new price swings too far from the current one (more than the smaller of 30% of the current price or €1.50), it is held pending until the operator approves or rejects it. Pending swings are not shown to the public. A one-way hash of the approval token is stored until the swing is decided. We do not automatically delete live price reports or confirmations while they remain the current figure."
      },
      {
        "h": "My Hawaii Journey (game, leagues and quests)",
        "p": "The game is optional. If you play, we keep only what runs the game, its leaderboards and leagues: a one-way hash of your random device ID and the hash of a secret game token that proves the data is yours; the nickname you choose (shown publicly on leaderboards, expires 30 days after you create it); a yes/no flag and time for your “I’m 21 or over” confirmation (no date of birth); a one-way hash of your recovery code; your character choices, items, shown badge and pins; and your points, quest claims, penalties, “Been here” ticks, private leagues and Founder member status. Points are free: no purchase, no cash-out, no prizes. The game does not store IP addresses. Game data with no activity for 12 months is deleted automatically. To delete it yourself, open My Hawaii Journey > Profile > “Delete my data” and confirm: this removes your nickname, device link, league entries, points, items, quest and badge history and recovery-code hash from our server and clears the game data on your phone. Prices you added stay as anonymous site data, no longer linked to your device. A Founder member spot that was used is not given back. Invite a bar: if you share your “Invite a bar” link, we store your player invite code with that bar’s claim. You get the points only if we approve the claim (one reward per bar, none for a claim sent from your own phone); the reward is reversed if the claim is later revoked or found to be fraud. We keep the code with the claim only if the claim is sent within 7 days of opening your link. Invite a friend: if a friend opens your “Invite a friend” link, their phone keeps your player invite code for up to 7 days. When they save a nickname (with the 21+ tick) on a new phone, we store a link between your two random device IDs and the result. You get the points only after their first real price action (an add, update or confirm that is not declined; at most 10 rewards in 30 days); the reward is reversed if that price is later declined, and cancelled if either player is banned. No names, emails or contacts are collected, and Delete my data unlinks it from your phone. Lifetime account: a free Shop item bought with points (no real money). If you unlock it, your nickname is kept with no 30-day reset and a “Lifetime” marker shows next to it on leaderboards, until you delete your data or the account is banned. Fair play, bans and moderation: a price you added counts as incorrect if it is declined by people on other phones or by an admin. 1st and 2nd: a warning and -10 points; 3rd: points reset to 0; 4th: a final warning; 5th: an automatic permanent ban. Admins can also rename or reset a nickname, reset points, ban a player for 1, 7 or 30 days or permanently (with an optional reason), unban, void an unfair decline and grant or remove a Lifetime account or Founder spot. A banned phone can still browse the site but cannot add prices, vote or use My Hawaii Journey, and is removed from leaderboards; a ban also cancels pending invite rewards, removes a Lifetime account and, for automatic bans, the Founder badge (that spot goes back to the pool). Every admin action, including automatic bans, is kept in an audit log (action, the device hash it applies to, reason and time; no IP addresses). To stop people getting around the rules, the record of declined prices and of a ban is kept even if you tap “Delete my data”; it is deleted after 12 months without activity unless a ban is still in force."
      },
      {
        "h": "Events",
        "p": "When you submit an event we store a hashed device id, the title, bar, date, start and end times if given, a short description, an optional category and an optional public source URL. Submissions stay pending until they are approved or rejected. Only approved upcoming events appear in the public list. After an event’s date it drops off that public list; we do not currently auto-delete past or rejected rows from the database. Event submissions do not ask for your name or email."
      },
      {
        "h": "“I’m interested” on events",
        "p": "A tap on an approved event is stored as a hashed device id plus the event id, once per device. Only the public count is shown (for example, “12 interested”). No name or email is collected for this."
      },
      {
        "h": "Install counts",
        "p": "If you install the app, or (on the website) open the “Get the app” instructions or open the installed web app, we add one to an anonymous daily counter on our EU server, by type (Android, iPhone, or standalone/web install). We do not store your IP address, a device id, or a cookie for this counter, and we cannot tell who installed it. A flag stays on your device only so the count is recorded once per install. The iPhone and Android apps send `{\"kind\":\"iphone\"}` or `{\"kind\":\"android\"}` once to https://pinthawaii.com/api/install.php. Nothing else is included. When you tap “Get the app (free)” on the website, we also add one to an anonymous daily counter of button taps (App Store or Android tester, and whether the page was in English or Spanish). A flag stays on your device so we count at most one tap per button per day. To stop abuse, the server may also rate-limit with a random token kept on your device (stored only as a one-way hash, and only for a short window) or a global cap. We do not store your IP address for this. The store apps can also send a first-open and a daily-active ping to https://pinthawaii.com/api/app-event.php, with an anonymous random install id the app creates, the platform, the app version, and a source label. The server stores that id only as a one-way hash, to count first opens and unique active installs per day. It is never tied to your name, an account, an advertising id, or a location. We never call these figures official downloads."
      },
      {
        "h": "Forms that are emailed, not saved in the app database",
        "p": "Feedback (a message, optional category, the page you were on and the language; no name or email is required) and “I’m interested” notes on listing plans (bar name, your name, an email and/or phone number, optional message and the plan — this is not a payment) are sent by email to the operator from our server. They are not written into the app’s database. The operator keeps those emails only as long as needed to deal with the request (we aim for up to 12 months, unless a paid listing goes ahead, in which case billing records are kept as required by law)."
      },
      {
        "h": "Outreach emails to businesses",
        "p": "Outreach emails we send to businesses contain a tracking image that records only that the email was opened, and when, against a per-email token. No IP address, device data or cookies are stored."
      },
      {
        "h": "Contact us",
        "p": "When you send a Contact us message we store the message, the topic you chose, the page you were on, the language, and the bar name if you sent it from a bar page. Your name and email are stored only if you type them, and only so the operator can reply; we do not send you an automatic email. The operator replies himself if you left an email. We also email a copy of the message to the operator. Messages are deleted automatically after 90 days. We rate-limit this form per device using a short-lived one-way hash of the device id (kept for at most one hour). We do not store your IP address for this form."
      },
      {
        "h": "List your business",
        "p": "When you send a “List your business” request we store it as pending until it is approved or rejected, and we also email the operator. If it is approved, the public bar details (name, address, type, happy hour and the prices you submitted, marked as set by the bar) appear on the site and in the app. Your contact name, email and phone stay private: they are used only for that listing, and for offers only if you opted in. You can unsubscribe from offers by replying to an email from us. We do not publish those contact details. Paid features are not turned on automatically."
      },
      {
        "h": "Paid listings for bar owners",
        "p": "Bar owners may optionally take the paid All-in plan on the website through Stripe Checkout (not in the iPhone or Android apps). It has a 7-day free trial, then costs €2.99 a month. You can cancel anytime, and we'll give 30 days' notice by email before any price change. Each payment covers exactly one bar. We ask for an owner or manager name and an email before checkout and do not publish them; we use them to run the plan, send the owner-page link, and contact the owner about the subscription. PintHawaii never sees or stores card numbers, CVCs or other full payment-card details, which are collected and processed by Stripe Payments Europe Limited (see https://stripe.com/privacy). On our EU server we store the owner name and email, the Stripe customer id and subscription id, the checkout session id, the plan name, its status, the bar the payment is for, and a short log of Stripe events needed to keep the plan in sync. We keep these records while the plan is active and afterwards as needed for the account and for tax and accounting law. You can ask us to delete what we can via the feedback form, though some billing records may have to be kept where the law requires it."
      },
      {
        "h": "Owner login",
        "p": "If you claim a bar or take a paid plan, we store your owner email, a one-way hash of your password (we never store the password itself) and the link to your business, so you can log in and manage the listing from any phone. We also store a short-lived login session cookie (HttpOnly) and, if you ask to reset a password, a one-use reset token for one hour. Login rate-limit records use a salted hash, not your IP address, and are kept only for a short time (up to 24 hours). We use this to perform the contract of providing the owner dashboard. We keep the account until you delete it (“Delete my account” in the dashboard) or we have to keep a record for legal reasons. Deleting the login does not remove the public bar listing or its prices. You can download a copy of your account data from the dashboard. Visitors do not have accounts, and the visitor apps do not include this login."
      },
      {
        "h": "Rate limiting",
        "p": "To stop abuse, the server keeps a one-way hash of your IP address for at most one hour, then deletes it. We do not put IP addresses in notification emails. The install counter is rate-limited with a global bucket only, not a hashed IP. Votes use their own hashed-IP counter (at most 5 votes per connection per hour), which is also deleted after one hour at most."
      },
      {
        "h": "Server logs",
        "p": "Our host, Hetzner Online GmbH (Germany, EU), may keep standard web-server access logs (IP address, time, page requested and browser) for security and operations. This can include visits to the website, requests from the apps (for example the public price list or the install count), and requests to the outreach email open-tracking image. We do not run our own analytics or advertising, and we do not control the host’s exact log retention period."
      },
      {
        "h": "Why we process this (legal basis)",
        "p": "Running the free price guide and keeping it reasonably accurate (legitimate interest); answering a form you sent us (your request, and consent where you tick a privacy box); a contract if you take a paid listing plan or create an owner login; and legal obligations such as accounting if a paid plan is invoiced. The anonymous install count is part of running and understanding the service (legitimate interest)."
      },
      {
        "h": "Who sees it and where it is hosted",
        "p": "Data is hosted in the EU by Hetzner Online GmbH, which also sends the notification emails from our server. Payments for optional bar listing plans are processed by Stripe Payments Europe Limited. PintHawaii never sees card numbers. Stripe’s use of payment details is described in Stripe’s privacy policy at https://stripe.com/privacy. We do not sell this data, and we do not transfer the app’s database ourselves outside the EU/EEA."
      },
      {
        "h": "Your rights",
        "p": "You can ask for access, correction, deletion, restriction, objection or portability, and you can withdraw consent at any time, using the site’s feedback form (https://pinthawaii.com/#/feedback). You can complain to the Irish Data Protection Commission (dataprotection.ie) or to Spain’s AEPD (aepd.es). To remove favourites, pub crawls and reminder settings stored only in the visitor apps, delete the app or clear the app’s data on your phone. Because the install count is anonymous, we cannot delete “your” increment from the daily total."
      },
      {
        "h": "Age",
        "p": "The service is for adults aged 21 or over."
      },
      {
        "h": "Maps and place names",
        "p": "Resort and hotel names and locations in the “Where I’m staying” picker come from OpenStreetMap. © OpenStreetMap contributors (ODbL). See https://www.openstreetmap.org/copyright."
      }
    ],
    "cookiesBody": "PintHawaii uses no advertising or tracking cookies. We only store small settings on your device that the app or site needs in order to work (language, saved preferences, your votes and a service-worker cache of the site files on the website; favourites, crawls and reminder settings in the visitor apps), so no cookie banner is required. If that ever changes, we will ask first.",
    "termsParas": [
      "All-in is a paid plan: a 7-day free trial, then €2.99 a month, until we agree anything else in writing. A card is required to start the trial. You can cancel anytime. The price may change with 30 days’ notice by email. In the app, public placement is still labelled “Featured” / “Destacado”. Payment is taken through Stripe Checkout and covers exactly one bar per subscription.",
      "All-in is meant to include everything in the free Basic listing, plus a price lock so only you set your prices, a digital stamp card, a place at the top of the list, a Featured badge and map star, your happy-hour deal highlighted, and owner dashboard stats. We do not guarantee visits, sales or any particular result.",
      "You are responsible for the prices and claims you ask us to show. You can cancel anytime through your Stripe receipt or by writing to us through the feedback form; we will confirm the end date. If we change the monthly price we will give you 30 days’ notice by email. If paid listings go live we will issue invoices and will check the VAT/IGIC position (the Hawaii use IGIC, not mainland VAT) with an accountant.",
      "Tapping “I’m interested” on a plan only sends us a short message. It is not a contract and not a payment.",
      "Prices are reported by visitors and bars, are estimates and can change. Spot a wrong price? Tell us."
    ]
  },
  "es": {
    "legalTitle": "Aviso legal",
    "privacyTitle": "Política de privacidad",
    "cookiesTitle": "Cookies",
    "termsTitle": "All-in — condiciones para propietarios",
    "priceCheck": "Los precios pueden cambiar, consulta con el bar",
    "reportBar": "¿Es tu negocio? Informa de un error o pide que lo retiremos",
    "drinkResp": "Bebe con responsabilidad",
    "ageNotice": "21+",
    "featuredPaid": "Destacado",
    "privacyRead": "He leído la Política de privacidad",
    "contributeConfirm": "Al enviar, confirmas que la información es exacta a tu saber y aceptas que podamos publicarla.",
    "legalOwner": "Este sitio web y esta app (pinthawaii.com) son titularidad de Liam Laffey, Irlanda.",
    "legalContactLead": "Para contactarnos, usa el formulario de comentarios del sitio. No publicamos teléfono ni un correo personal.",
    "footerLegal": "Aviso legal",
    "legalParas": [
      "PintHawaii es un servicio de información gratuito e independiente para visitantes de Hawái. Todos los precios, happy hours, horarios, etiquetas de ambiente y demás datos vienen de usuarios, de los propios bares y de cartas públicas y webs de los locales; los locales sin un precio publicado muestran “Sin precio todavía” — no inventamos precios ni rellenamos medias de zona como precio del local. Pueden estar incompletos, desactualizados o ser incorrectos. Confirma siempre el precio y las condiciones con el local antes de pedir.",
      "PintHawaii no está afiliado, respaldado ni actúa en nombre de ningún bar, restaurante o negocio listado, salvo que el anuncio esté marcado claramente como “Destacado” (espacio de pago). Aparecer en la lista no es una recomendación.",
      "Las aportaciones de los usuarios (precios, votos, etiquetas y avisos de eventos) reflejan la opinión de quien las publica, no de PintHawaii. Podemos editar o eliminar cualquier aportación. No publiques nada falso, ofensivo o que no tengas derecho a compartir. No publicamos reseñas en texto libre de bares concretos.",
      "PintHawaii se ofrece “tal cual”, sin garantía de ningún tipo. En la máxima medida permitida por la ley, PintHawaii y su titular no se hacen responsables de ninguna pérdida, coste o daño derivado del uso de la información de esta web o app, de la confianza depositada en ella, ni de cualquier trato con un local listado. Nada de lo aquí indicado excluye la responsabilidad que no pueda excluirse por ley.",
      "Bebe con responsabilidad. Debes tener la edad legal para beber (21+ en Estados Unidos). Si bebes, no conduzcas.",
      "Propietarios de bares: si algún dato de vuestro local es incorrecto o queréis que lo retiremos, usad el formulario de comentarios del sitio y procuraremos corregirlo en 48 horas."
    ],
    "privacySections": [
      {
        "h": "Quién es el responsable",
        "p": "El responsable del tratamiento es Liam Laffey, Irlanda. Para ejercer tus derechos o hacer una consulta, usa el formulario de comentarios (https://pinthawaii.com/#/feedback) del sitio. No publicamos un teléfono ni un correo personal. Esta política cubre el sitio pinthawaii.com y las apps oficiales de PintHawaii para iPhone y Android (identificador `com.pinthawaii.app`)."
      },
      {
        "h": "Las apps para iPhone y Android",
        "p": "Las apps para visitantes no tienen cuentas y no usan kits de seguimiento, publicidad ni analítica. Puedes usarlas sin iniciar sesión. Los favoritos, las rutas de bares, los ajustes de avisos e idioma y una copia de la lista de precios se quedan en tu móvil. No nos los envían. La ubicación es opcional. Si la permites, se usa en el momento, solo en el dispositivo, para ordenar la lista Cerca de mí y una ruta de bares por distancia a pie. Nunca se guarda en el móvil ni se nos envía. Si la rechazas, puedes elegir un pueblo. Los recordatorios de happy hour y los avisos de cambio de precio son notificaciones locales programadas en tu móvil. No son mensajes enviados desde un servidor de PintHawaii. Las apps descargan la lista pública de precios, los totales de la comunidad y los eventos de pinthawaii.com para que todo el mundo vea los mismos precios. Si abres Mapas o una página de pinthawaii.com, se usa la app de mapas o el navegador del móvil; no recibimos tu ubicación por ello. Lo que envían las apps: cuando tocas un voto, una etiqueta de ambiente, la pregunta de silla de ruedas o «Me interesa» en un evento, la app envía ese toque a nuestro servidor en la UE con un identificador aleatorio del dispositivo. La app crea ese identificador en tu móvil; no es tu nombre, tu número de teléfono ni un identificador de publicidad. El servidor lo guarda solo como un hash unidireccional y lo usa para que cada móvil tenga un voto por bar al día y pueda ver sus propios votos. La app también envía ese mismo identificador aleatorio al actualizar los recuentos compartidos y los eventos, para poder mostrar cuáles son tuyos. La app también envía una sola vez un recuento anónimo de instalación, descrito en «Recuento de instalaciones». No lleva ningún identificador de dispositivo. No hay anuncios ni seguimiento, y no vendemos ni compartimos estos datos. La ubicación GPS se queda en tu móvil. Las correcciones de precio, «añade tu negocio», los comentarios y los pagos son funciones de la web. Al tocar «Añadir un precio» o «Actualizar un precio» en una app, se abre el formulario anónimo de precios de la web en un navegador dentro de la app, y ese formulario se rige por los apartados de la web de esta política."
      },
      {
        "h": "Lo que guardamos en tu dispositivo (sitio web)",
        "p": "En el sitio web, PintHawaii guarda un identificador aleatorio del dispositivo, tu idioma, los precios que añades, tus votos, las etiquetas de ambiente que pulsas, las ediciones de happy hour pendientes, los sellos de fidelidad y los borradores de ficha en el localStorage de este móvil o navegador. También guardamos dos pequeñas marcas locales para ocultar un tiempo el aviso de instalación y contar la primera apertura de la app instalada. No usamos cookies de publicidad ni de seguimiento, y no vendemos datos. Las fuentes están alojadas en este sitio, así que el navegador no las pide a Google."
      },
      {
        "h": "Lo que guardamos en nuestro servidor en la UE",
        "p": "Los votos compartidos, las etiquetas de ambiente, las actualizaciones de precio, las confirmaciones de «¿sigue bien?» y las pulsaciones de «me interesa» en eventos se envían a nuestro alojamiento, Hetzner Online GmbH, en Alemania (UE), para que todo el mundo vea los mismos recuentos y los precios en vivo. Para esos recuentos compartidos, el servidor guarda solo un hash unidireccional (HMAC) del identificador del dispositivo, nunca tu nombre, correo ni ubicación. Los mensajes de contacto se guardan como se indica más abajo. Esto incluye los toques que envían las apps de iPhone y Android. También mantenemos totales diarios anónimos de instalaciones de la app, como se describe más abajo; esos totales no llevan ningún identificador de dispositivo."
      },
      {
        "h": "Votos",
        "p": "Guardamos el identificador de dispositivo cifrado (hash), el bar, si el voto fue positivo o negativo, y la fecha. Hay un voto por bar, por dispositivo y por día. Los votos se conservan 30 días y luego se borran. «Esta semana» son los últimos 7 días; el total más largo son los últimos 30 días. Para evitar votos falsos, el servidor también firma cada identificador aleatorio y guarda una lista de los identificadores cifrados (hash) que ha visto, que se borran 30 días después de su último uso. La web guarda esa firma junto al identificador en tu dispositivo. Cada conexión a internet puede emitir hasta 5 votos por hora. Si un bar recibe de golpe muchos votos positivos, los votos de más esperan una revisión manual rápida antes de contar. Los votos del dueño de un bar sobre su propio bar no cuentan durante 24 horas después de aprobarse su reclamación."
      },
      {
        "h": "Etiquetas de ambiente",
        "p": "Guardamos el identificador de dispositivo cifrado (hash), el bar y la etiqueta. La etiqueta permanece hasta que la quitas. De momento no borramos automáticamente las etiquetas antiguas."
      },
      {
        "h": "Actualizaciones y confirmaciones de precio",
        "p": "Guardamos el identificador de dispositivo cifrado (hash), el bar, la bebida, el tamaño, el nuevo precio o la confirmación de que el precio listado sigue siendo correcto, y la fecha. Las actualizaciones pequeñas se publican enseguida para todo el mundo. Si un precio nuevo se aleja demasiado del actual (más de lo menor entre el 30% del precio actual o 1,50 €), queda pendiente hasta que el operador lo apruebe o lo rechace. Los cambios pendientes no se muestran al público. Se guarda un hash unidireccional del token de aprobación hasta que se decide. No borramos automáticamente los reportes o confirmaciones en vigor mientras sigan siendo la cifra actual."
      },
      {
        "h": "Mi viaje Hawaii (juego, ligas y misiones)",
        "p": "El juego es opcional. Si juegas, guardamos solo lo necesario para el juego, las clasificaciones y las ligas: un hash irreversible de tu ID aleatorio de dispositivo y el hash de un token secreto del juego que demuestra que los datos son tuyos; el apodo que eliges (se muestra públicamente en las clasificaciones y caduca a los 30 días de crearlo); un sí/no y la hora de tu confirmación «Tengo 21 años o más» (sin fecha de nacimiento); un hash irreversible de tu código de recuperación; tus elecciones de personaje, objetos, insignia mostrada y pines; y tus puntos, misiones reclamadas, penalizaciones, marcas de «He estado», ligas privadas y si eres miembro fundador. Los puntos son gratis: sin compras, sin canjear por dinero, sin premios. El juego no guarda direcciones IP. Los datos del juego sin actividad durante 12 meses se borran automáticamente. Para borrarlos tú mismo, abre Mi viaje Hawaii > Perfil > «Borrar mis datos» y confirma: se borran de nuestro servidor tu apodo, el vínculo con el dispositivo, tus ligas, puntos, objetos, historial de misiones e insignias y el hash del código de recuperación, y se limpian los datos del juego en tu móvil. Los precios que añadiste se quedan como datos anónimos de la web, sin vínculo con tu dispositivo. Una plaza de miembro fundador ya usada no se devuelve. Invita a un bar: si compartes tu enlace «Invita a un bar», guardamos tu código de jugador junto con la reclamación de ese bar. Solo recibes los puntos si aprobamos la reclamación (una recompensa por bar, ninguna si la reclamación se envía desde tu propio móvil); la recompensa se anula si la reclamación se revoca o resulta ser fraude. Guardamos el código con la reclamación solo si se envía en los 7 días siguientes a abrir tu enlace. Invita a un amigo: si un amigo abre tu enlace «Invita a un amigo», su móvil guarda tu código de jugador hasta 7 días. Cuando guarda un apodo (con la casilla de 21+) en un móvil nuevo, guardamos un vínculo entre vuestros dos ID aleatorios de dispositivo y el resultado. Solo recibes los puntos tras su primera acción real de precio (añadir, actualizar o confirmar un precio que no se rechace; máximo 10 recompensas en 30 días); la recompensa se anula si ese precio se rechaza más tarde, y se cancela si alguno de los dos jugadores es suspendido. No recogemos nombres, correos ni contactos, y Borrar mis datos lo desvincula de tu móvil. Cuenta de por vida: un objeto gratuito de la Tienda que se consigue con puntos (sin dinero real). Si lo desbloqueas, tu apodo se conserva sin el reinicio de 30 días y aparece la marca «De por vida» junto a él en las clasificaciones, hasta que borres tus datos o la cuenta sea bloqueada. Juego limpio, bloqueos y moderación: un precio tuyo cuenta como incorrecto si lo rechazan personas desde otros móviles o un administrador. 1.º y 2.º: un aviso y -10 puntos; 3.º: los puntos vuelven a 0; 4.º: último aviso; 5.º: bloqueo permanente automático. Los administradores también pueden cambiar o reiniciar un apodo, poner los puntos a 0, bloquear a un jugador 1, 7 o 30 días o de forma permanente (con un motivo opcional), desbloquearlo, anular un rechazo injusto y dar o quitar una cuenta de por vida o una plaza de fundador. Un móvil bloqueado puede seguir viendo la web, pero no puede añadir precios, votar ni usar Mi viaje Hawaii, y desaparece de las clasificaciones; el bloqueo también cancela las recompensas de invitación pendientes, quita la cuenta de por vida y, en los bloqueos automáticos, la insignia de fundador (esa plaza vuelve a quedar libre). Cada acción de administración, incluidos los bloqueos automáticos, queda en un registro de auditoría (acción, el hash del dispositivo afectado, motivo y hora; sin direcciones IP). Para evitar que se esquiven las normas, el registro de precios rechazados y de un bloqueo se conserva aunque toques «Borrar mis datos»; se borra tras 12 meses sin actividad salvo que siga vigente un bloqueo."
      },
      {
        "h": "Eventos",
        "p": "Cuando envías un evento guardamos un identificador de dispositivo cifrado (hash), el título, el bar, la fecha, las horas de inicio y fin si se indican, una descripción breve, una categoría opcional y una URL pública de fuente opcional. Las propuestas quedan pendientes hasta que se aprueban o se rechazan. En la lista pública solo aparecen los eventos próximos aprobados. Después de su fecha salen de esa lista; de momento no borramos automáticamente del sistema las filas pasadas o rechazadas. El envío de eventos no pide tu nombre ni tu correo."
      },
      {
        "h": "«Me interesa» en eventos",
        "p": "Una pulsación en un evento aprobado se guarda como identificador de dispositivo cifrado (hash) más el identificador del evento, una vez por dispositivo. Solo se muestra el recuento público (por ejemplo, «12 interesados»). No se pide nombre ni correo."
      },
      {
        "h": "Recuento de instalaciones",
        "p": "Si instalas la app, o (en la web) abres las instrucciones de «obtener la app» o abres la app web instalada, sumamos uno a un contador diario anónimo en nuestro servidor en la UE, según el tipo (Android, iPhone o instalación web). No guardamos tu dirección IP, un identificador de dispositivo ni una cookie para este recuento, y no podemos saber quién la instaló. En tu dispositivo solo queda una marca para que el recuento se registre una vez por instalación. Las apps de iPhone y Android envían `{\"kind\":\"iphone\"}` o `{\"kind\":\"android\"}` una sola vez a https://pinthawaii.com/api/install.php. No se incluye nada más. Cuando pulsas «App gratis» en la web, también sumamos uno a un contador diario anónimo de pulsaciones (App Store o prueba de Android, y si la página estaba en inglés o en español). En tu dispositivo queda una marca para contar como máximo una pulsación por botón y día. Para evitar abusos, el servidor también puede limitar el ritmo con un token aleatorio guardado en tu dispositivo (solo como hash unidireccional, y solo durante un tiempo corto) o con un cupo global. No guardamos tu dirección IP para esto. Las apps de las tiendas también pueden enviar un aviso de primera apertura y uno de uso diario a https://pinthawaii.com/api/app-event.php, con un identificador de instalación anónimo y aleatorio que crea la app, la plataforma, la versión y una etiqueta de origen. El servidor guarda ese identificador solo como hash unidireccional, para contar primeras aperturas e instalaciones activas únicas por día. Nunca se vincula a tu nombre, a una cuenta, a un identificador publicitario ni a una ubicación. Nunca presentamos estas cifras como descargas oficiales."
      },
      {
        "h": "Formularios que se envían por correo y no se guardan en la base de la app",
        "p": "Los comentarios (un mensaje, una categoría opcional, la página en la que estabas y el idioma; no hace falta nombre ni correo) y las notas de «me interesa» sobre planes para bares (nombre del bar, tu nombre, un correo y/o teléfono, un mensaje opcional y el plan — esto no es un pago) las envía nuestro servidor por correo al operador. No se escriben en la base de datos de la app. El operador las conserva solo el tiempo necesario para atender la petición (el objetivo son hasta 12 meses, salvo que siga adelante un listado de pago, en cuyo caso los registros de facturación se conservan según exija la ley)."
      },
      {
        "h": "Correos de contacto a negocios",
        "p": "Los correos de contacto que enviamos a los negocios incluyen una imagen de seguimiento que registra únicamente que el correo se abrió, y cuándo, asociado a un identificador por correo. No se guarda la dirección IP, datos del dispositivo ni cookies."
      },
      {
        "h": "Contacto",
        "p": "Cuando envías un mensaje de contacto guardamos el mensaje, el tema que elegiste, la página en la que estabas, el idioma y el nombre del bar si lo enviaste desde la ficha de un bar. Tu nombre y correo se guardan solo si los escribes, y solo para que el operador pueda responder; no te enviamos un correo automático. El operador responde él mismo si dejaste un correo. También le enviamos una copia del mensaje. Los mensajes se borran automáticamente a los 90 días. Limitamos el uso de este formulario por dispositivo con un hash unidireccional de corta duración del identificador del dispositivo (como máximo una hora). No guardamos tu dirección IP para este formulario."
      },
      {
        "h": "Añade tu negocio",
        "p": "Cuando envías una solicitud de «Añade tu negocio» la guardamos como pendiente hasta que se aprueba o se rechaza, y también avisamos al operador por correo. Si se aprueba, los datos públicos del bar (nombre, dirección, tipo, happy hour y los precios que enviaste, marcados como fijados por el bar) aparecen en el sitio y en la app. Tu nombre de contacto, correo y teléfono se quedan privados: se usan solo para esa ficha y, si lo aceptaste, para ofertas. Puedes darte de baja de las ofertas respondiendo a un correo nuestro. No publicamos esos datos de contacto. Las funciones de pago no se activan solas."
      },
      {
        "h": "Listados de pago para dueños de bares",
        "p": "Los dueños pueden contratar opcionalmente el plan de pago All-in en el sitio web a través de Stripe Checkout, no dentro de las apps de iPhone o Android. Incluye 7 días de prueba gratis y después cuesta 2,99 € al mes. Puedes cancelar cuando quieras, y avisaremos por correo con 30 días de antelación antes de cualquier cambio de precio. Cada pago cubre un solo bar. PintHawaii no ve ni guarda números de tarjeta; esos datos los trata Stripe Payments Europe Limited (https://stripe.com/privacy). En nuestro servidor en la UE guardamos el nombre y el correo del dueño, los identificadores de Stripe, el plan, su estado y el bar al que corresponde el pago, para operar la suscripción y cumplir las obligaciones contables. Puedes pedirnos que borremos lo que podamos a través del formulario de comentarios; es posible que debamos conservar algunos registros de facturación cuando lo exija la ley."
      },
      {
        "h": "Acceso de dueños",
        "p": "Si reclamas un bar o contratas un plan de pago, guardamos tu correo de dueño, un hash unidireccional de tu contraseña (nunca la contraseña en claro) y el enlace a tu negocio, para que puedas entrar y gestionar la ficha desde cualquier móvil. También guardamos una cookie de sesión de corta duración (HttpOnly) y, si pides restablecer la contraseña, un token de un solo uso durante una hora. Los registros de límite de intentos de acceso usan un hash con sal, no tu dirección IP, y se conservan poco tiempo (hasta 24 horas). Usamos esto para cumplir el contrato de darte el panel de dueño. Conservamos la cuenta hasta que la borres («Eliminar mi cuenta» en el panel) o debamos conservar un registro por motivos legales. Borrar el acceso no elimina la ficha pública del bar ni sus precios. Puedes descargar una copia de los datos de tu cuenta desde el panel. Los visitantes no tienen cuenta, y las apps de visitante no incluyen este acceso."
      },
      {
        "h": "Límite de uso",
        "p": "Para evitar abusos, el servidor guarda un hash unidireccional de tu dirección IP como máximo durante una hora, y luego lo borra. No ponemos direcciones IP en los correos de aviso. El recuento de instalaciones se limita con un cupo global, no con un hash de IP. Los votos usan su propio contador con hash de IP (como máximo 5 votos por conexión y hora), que también se borra como máximo al cabo de una hora."
      },
      {
        "h": "Registros del servidor",
        "p": "Nuestro alojamiento, Hetzner Online GmbH (Alemania, UE), puede conservar registros estándar de acceso (dirección IP, hora, página solicitada y navegador) por seguridad y operación. Esto puede incluir visitas al sitio, peticiones de las apps (por ejemplo la lista pública de precios o el recuento de instalaciones) y peticiones a la imagen de seguimiento de los correos de contacto a negocios. No operamos nuestra propia analítica ni publicidad, y no controlamos el plazo exacto de conservación de esos registros."
      },
      {
        "h": "Por qué tratamos estos datos (base jurídica)",
        "p": "Prestar la guía gratuita de precios y mantenerla razonablemente exacta (interés legítimo); atender un formulario que nos has enviado (tu solicitud, y el consentimiento cuando marcas una casilla de privacidad); un contrato si contratas un plan de listado de pago o creas un acceso de dueño; y obligaciones legales, como las contables, si se factura un plan de pago. El recuento anónimo de instalaciones forma parte de operar y entender el servicio (interés legítimo)."
      },
      {
        "h": "Quién lo ve y dónde se aloja",
        "p": "Los datos se alojan en la UE en Hetzner Online GmbH, que también envía los correos de aviso desde nuestro servidor. Los pagos de los planes opcionales de listado los procesa Stripe Payments Europe Limited. PintHawaii no ve los números de tarjeta. El uso que hace Stripe de los datos de pago se describe en su política de privacidad: https://stripe.com/privacy. No vendemos estos datos y no transferimos nosotros la base de datos de la app fuera de la UE/EEE."
      },
      {
        "h": "Tus derechos",
        "p": "Puedes pedir acceso, rectificación, supresión, limitación, oposición o portabilidad, y puedes retirar el consentimiento en cualquier momento, a través del formulario de comentarios (https://pinthawaii.com/#/feedback). Puedes reclamar ante la Comisión de Protección de Datos de Irlanda (dataprotection.ie) o ante la AEPD de España (aepd.es). Para borrar favoritos, rutas y avisos que solo están en las apps de visitante, elimina la app o borra los datos de la app en el móvil. Como el recuento de instalaciones es anónimo, no podemos borrar «tu» suma del total diario."
      },
      {
        "h": "Edad",
        "p": "El servicio es para mayores de 21 años."
      },
      {
        "h": "Mapas y nombres de lugares",
        "p": "Los nombres y las ubicaciones de hoteles y resorts en «Dónde me alojo» proceden de OpenStreetMap. © OpenStreetMap contributors (ODbL). Consulta https://www.openstreetmap.org/copyright."
      }
    ],
    "cookiesBody": "PintHawaii no usa cookies de publicidad ni de seguimiento. Solo guardamos en tu dispositivo ajustes pequeños que el sitio o la app necesitan para funcionar (idioma, preferencias, tus votos y una caché del sitio en la web; favoritos, rutas y avisos en las apps de visitante), así que no hace falta un aviso de cookies. Si eso cambia, te lo pediremos antes.",
    "termsParas": [
      "All-in es un plan de pago: 7 días gratis y después 2,99 € al mes, salvo que acordemos otra cosa por escrito. Se necesita una tarjeta para empezar la prueba. Puedes cancelar cuando quieras. El precio puede cambiar con un preaviso de 30 días por correo. En la app, la colocación pública sigue etiquetándose como “Destacado” / “Featured”. El pago se hace a través de Stripe Checkout y cubre un solo bar por suscripción.",
      "All-in está pensado para incluir todo lo del listado Básico gratuito, más el bloqueo de precios para que solo tú fijes tus precios, una tarjeta de sellos digital, un lugar arriba de la lista, una etiqueta Destacado y una estrella en el mapa, tu oferta de happy hour resaltada y estadísticas en el panel del dueño. No garantizamos visitas, ventas ni un resultado concreto.",
      "Eres responsable de los precios y afirmaciones que nos pidas mostrar. Puedes cancelar cuando quieras desde tu recibo de Stripe o escribiéndonos por el formulario de comentarios; confirmaremos la fecha de fin. Si cambiamos el precio mensual te avisaremos con 30 días de antelación por correo. Si los listados de pago se activan, emitiremos facturas y consultaremos con un asesor la situación de IVA/IGIC (en Canarias se aplica el IGIC, no el IVA peninsular).",
      "Pulsar «Me interesa» en un plan solo nos envía un mensaje corto. No es un contrato ni un pago.",
      "Los precios los indican visitantes y bares, son estimados y pueden cambiar. ¿Ves un precio incorrecto? Dínoslo."
    ]
  }
};
