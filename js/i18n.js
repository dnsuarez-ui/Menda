/* ==========================================================================
   Menda — language switch (EN / ES)
   Copy source of truth: textos.md. Keep both languages in step with it.

   Markup hooks:
     data-i18n="key"          → element's HTML is replaced by the copy for key
     data-i18n-alt="key"      → alt attribute
     data-i18n-ph="key"       → placeholder attribute
     data-lettering="name"    → hand-lettered SVG, swapped to assets/lettering/name-{lang}.svg
     .hand picture            → hero lettering, desktop/mobile files per language

   The chosen language is set on <html lang> by the inline script in <head>
   (saved choice, else the browser's language), so this file only applies it.
   Other scripts listen for the "menda:lang" event to repaint.
   ========================================================================== */
(() => {
  const STORE = "menda-lang";

  // native size of each lettering export (Figma, 1440 frame); used to keep the letters the same size
  const LETTERING = {
    "obsessed-details": { en: [721, 31], es: [830, 25] },
    "no-pitch-deck":    { en: [323, 40], es: [640, 27] },
    "speak-human":      { en: [274, 24], es: [624, 27] },
  };
  const HERO = {
    en: { desktop: [1203, 123], mobile: [326, 259] },
    es: { desktop: [1192, 94],  mobile: [319, 202] },
  };

  const DEFN = {
    en: `<b>menda</b> /men’dha/ · noun · Andalusian colloquial<ol><li>One’s own person.</li><li>Yours truly.</li><li>The one doing the work.</li></ol><span class="defn__end"><b>...</b> <b><i>That’s us.</i></b></span>`,
    es: `<b>menda</b> /men’dha/ · sustantivo · coloquial andaluz<ol><li>Uno mismo.</li><li>Servidor, el que suscribe.</li><li>El que hace el trabajo.</li></ol><span class="defn__end"><b>...</b> <b><i>Esos somos nosotros.</i></b></span>`,
  };

  const COPY = {
    en: {
      "meta.title": "Menda, Independent Branding & Digital Design Studio",
      "meta.description": "Menda is an independent design studio creating distinctive brands, websites and digital experiences. Human creativity, thoughtful design and technology, with a little bit of grit.",
      "nav.contact": "Contact",
      "lang.label": "Cambiar a español",
      "hero.sr": "Menda, independent branding &amp; web design studio. Thought &amp; Design by humans",
      "hero.tag": "<span>The world is already full of</span> <span>generic things made by prompts.</span> <span>We’d rather craft something</span> <span>worth looking at.</span>",
      "defn": DEFN.en,
      "intro.lead": "Menda creates culturally relevant brands and digital experiences with brains, craft, and a little bit of grit.",
      "intro.hand": "…and we’re a little obsessed with the details.",
      "svc.branding": "Branding",
      "svc.websites": "Websites",
      "svc.experiences": "Experiences",
      "brands.title": "They trust us",
      "works.title": "Selected work: branding, websites and experiences",
      "works.alt1": "Suárez Eventos website, weddings page, on a desktop screen",
      "works.alt2": "Autoservicio Acuario storefront sign",
      "works.alt3": "Music streaming app screens",
      "works.alt4": "Rock al Mar festival poster and social media pieces",
      "works.alt5": "Cannabis education website on a laptop",
      "works.alt6": "Rock al Mar festival stage branding",
      "works.alt7": "Ogham beer glass with its logo",
      "works.alt8": "Rock al Mar festival stage during a show",
      "works.alt9": "A&R Producciones website on desktop and phone",
      "studio.title": "Meet the studio",
      "studio.p1": "<b>Menda</b> is an independent design studio creating <b>brands, websites and experiences</b>. Our team has an average of <b>15+ years of experience</b> in design, advertising and web development. We work with <b>small businesses, global brands and tech companies</b>.",
      "studio.p2": "We don’t just throw prompts at a screen and call it a day. We get involved, understand the business and get our hands dirty. Our AI agents handle repetitive tasks, helping us <b>move from idea to execution faster</b>. Less busywork, more brainwork.",
      "studio.claim": "Big brands or small businesses. Same appetite for great design.",
      "studio.hand": "No pitch deck needed!",
      "talk.title": "Talk to Menda",
      "talk.forms": "Not a fan of forms?",
      "talk.based": "Based in Argentina",
      "talk.born": "Born in Andalusia",
      "talk.world": "Working worldwide",
      "talk.human": "Speak with a human",
      "form.name": "What’s your name?*",
      "form.email": "What’s your email?*",
      "form.msg": "What do you have in mind?",
      "form.name.ph": "Your name",
      "form.email.ph": "Your email",
      "form.msg.ph": "Branding, a website, something else...",
      "form.send": "Send",
      "form.ok": "Thanks! We’ll be in touch in the next few hours.",
      "form.err": "Something went wrong. Email us at {mail}",
      "foot.sign": "Designed by Menda",
    },
    es: {
      "meta.title": "Menda, estudio independiente de branding y diseño digital",
      "meta.description": "Menda es un estudio de diseño independiente que crea marcas, sitios web y experiencias digitales con personalidad. Creatividad humana, diseño pensado y tecnología, con carácter.",
      "nav.contact": "Contacto",
      "lang.label": "Switch to English",
      "hero.sr": "Menda, estudio independiente de branding y diseño web. Pensado y diseñado por humanos",
      "hero.tag": "<span>El mundo ya está lleno de</span> <span>cosas genéricas hechas con prompts.</span> <span>Nosotros preferimos crear algo</span> <span>que valga la pena mirar.</span>",
      "defn": DEFN.es,
      "intro.lead": "Menda crea marcas y experiencias digitales culturalmente relevantes, con cabeza, oficio y carácter.",
      "intro.hand": "…y estamos un poco obsesionados con los detalles.",
      "svc.branding": "Branding",
      "svc.websites": "Diseño web",
      "svc.experiences": "Experiencias",
      "brands.title": "Confían en nosotros",
      "works.title": "Trabajos seleccionados: branding, diseño web y experiencias",
      "works.alt1": "Web de Suárez Eventos, página de bodas, en una pantalla de escritorio",
      "works.alt2": "Cartel del Autoservicio Acuario",
      "works.alt3": "Pantallas de una app de música",
      "works.alt4": "Cartel y piezas para redes del festival Rock al Mar",
      "works.alt5": "Web de formación sobre cannabis en un portátil",
      "works.alt6": "Escenario del festival Rock al Mar con su identidad",
      "works.alt7": "Vaso de cerveza Ogham con su logo",
      "works.alt8": "Escenario del festival Rock al Mar durante un concierto",
      "works.alt9": "Web de A&R Producciones en escritorio y móvil",
      "studio.title": "Quién es Menda?",
      "studio.p1": "<b>Menda</b> es un estudio de diseño independiente que crea <b>marcas, sitios web y experiencias</b>. Nuestro equipo tiene una media de <b>más de 15 años de experiencia</b> en diseño, publicidad y desarrollo web. Trabajamos con <b>pequeños negocios, grandes marcas y empresas tecnológicas</b>.",
      "studio.p2": "No nos limitamos a lanzar prompts a una pantalla y cruzar los dedos. Nos implicamos y entendemos cada negocio a fondo. Nuestros agentes de IA se encargan de las tareas repetitivas y nos ayudan a <b>pasar de la idea a la ejecución</b>. Menos tareas repetitivas, más tiempo para pensar.",
      "studio.claim": "Grandes marcas o pequeños negocios. Las mismas ganas de hacer buen diseño.",
      "studio.hand": "No hace falta preparar un PowerPoint!",
      "talk.title": "Habla con Menda",
      "talk.forms": "No te van los formularios?",
      "talk.based": "Con base en Argentina",
      "talk.born": "Nacidos en Andalucía",
      "talk.world": "Trabajamos en todo el mundo",
      "talk.human": "Habla con un humano",
      "form.name": "Cómo te llamamos?*",
      "form.email": "Dónde podemos encontrarte?*",
      "form.msg": "Qué tienes en mente?",
      "form.name.ph": "Tu nombre",
      "form.email.ph": "Tu email",
      "form.msg.ph": "Branding, un sitio web, otra cosa...",
      "form.send": "Enviar",
      "form.ok": "Gracias! Nos pondremos en contacto contigo en las próximas horas.",
      "form.err": "Algo ha fallado. Escríbenos a {mail}",
      "foot.sign": "Designed by Menda",
    },
  };

  const root = document.documentElement;
  const t = (lang, key) => COPY[lang][key] ?? COPY.en[key] ?? "";

  function apply(lang) {
    root.lang = lang;
    document.title = t(lang, "meta.title");
    document.querySelector('meta[name="description"]')?.setAttribute("content", t(lang, "meta.description"));

    document.querySelectorAll("[data-i18n]").forEach(el => { el.innerHTML = t(lang, el.dataset.i18n); });
    document.querySelectorAll("[data-i18n-alt]").forEach(el => { el.alt = t(lang, el.dataset.i18nAlt); });
    document.querySelectorAll("[data-i18n-ph]").forEach(el => { el.placeholder = t(lang, el.dataset.i18nPh); });

    document.querySelectorAll("img[data-lettering]").forEach(img => {
      const name = img.dataset.lettering, [w, h] = LETTERING[name][lang];
      img.src = `assets/lettering/${name}-${lang}.svg`;
      img.width = w; img.height = h;
      img.style.setProperty("--w", w);
    });

    const pic = document.querySelector(".hand picture");
    if (pic) {
      const src = pic.querySelector("source"), img = pic.querySelector("img"), size = HERO[lang];
      src.srcset = `assets/lettering/hero-by-humans-${lang}-mobile.svg`;
      src.width = size.mobile[0]; src.height = size.mobile[1];
      img.src = `assets/lettering/hero-by-humans-${lang}-desktop.svg`;
      img.width = size.desktop[0]; img.height = size.desktop[1];
    }

    document.querySelectorAll(".lang").forEach(sw => {
      sw.setAttribute("aria-label", t(lang, "lang.label"));
      sw.querySelectorAll("[data-lang]").forEach(s => s.classList.toggle("on", s.dataset.lang === lang));
    });

    root.classList.remove("i18n-wait");
    document.dispatchEvent(new CustomEvent("menda:lang", { detail: { lang } }));
  }

  // clicking a label picks it; clicking the slash or the gap toggles
  document.querySelectorAll(".lang").forEach(sw => sw.addEventListener("click", e => {
    e.preventDefault();
    const picked = e.target.closest("[data-lang]")?.dataset.lang;
    const next = picked || (root.lang === "es" ? "en" : "es");
    if (next === root.lang) return;
    try { localStorage.setItem(STORE, next); } catch (_) {}
    apply(next);
  }));

  window.mendaI18n = { t: key => t(root.lang, key) };
  apply(root.lang === "es" ? "es" : "en");
})();
