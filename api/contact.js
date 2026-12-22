// Contact form → email to the studio, via Resend (https://resend.com).
// Env vars in Vercel: RESEND_API_KEY, CONTACT_TO (the inbox that receives the messages).
// Sends from Resend's shared sender, which only delivers to the Resend account's own email,
// so no DNS setup is needed. To send from @menda.agency instead: verify the domain in Resend
// and set CONTACT_FROM.
// Spam: a hidden honeypot field and a minimum fill time. Bots get a fake "ok" so they learn nothing.

const TO = process.env.CONTACT_TO;
const FROM = process.env.CONTACT_FROM || "Menda web <onboarding@resend.dev>";
const MIN_FILL_MS = 3000;
const ALLOWED_ORIGIN = /^https:\/\/((www\.)?menda\.agency|[a-z0-9-]+\.vercel\.app)$/;

const str = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");

module.exports = async (req, res) => {
  if (req.method !== "POST") { res.setHeader("Allow", "POST"); return res.status(405).json({ ok: false }); }
  const origin = req.headers.origin;
  if (origin && !ALLOWED_ORIGIN.test(origin)) return res.status(403).json({ ok: false });

  const b = req.body && typeof req.body === "object" ? req.body : {};
  if (str(b.company, 200) || !(Number(b.t) >= MIN_FILL_MS)) return res.status(200).json({ ok: true });

  const name = str(b.name, 200).replace(/\s+/g, " ");
  const email = str(b.email, 320);
  const message = str(b.message, 5000);
  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ ok: false });

  const key = process.env.RESEND_API_KEY;
  if (!key || !TO) { console.error("contact: RESEND_API_KEY or CONTACT_TO missing"); return res.status(500).json({ ok: false }); }

  try {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: FROM,
        to: [TO],
        reply_to: email,
        subject: `Nuevo mensaje web — ${name}`,
        text: `${message || "(sin mensaje)"}\n\n— ${name} <${email}>`,
      }),
    });
    if (!r.ok) { console.error("contact: resend", r.status, await r.text()); return res.status(502).json({ ok: false }); }
    return res.status(200).json({ ok: true });
  } catch (e) {
    console.error("contact:", e);
    return res.status(502).json({ ok: false });
  }
};
