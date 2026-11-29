// Sends the sign-in code. Gmail (an app password) in production.
// Tests set OTP_DEV_MAILBOX to a folder and every email is written there instead.
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import nodemailer from "nodemailer";
import { HttpError } from "./http.js";

const COPY = {
  en: {
    subject: (c) => `${c} is your SwiftGig code`,
    signup: "Here's your code to finish creating your SwiftGig account.",
    login: "Here's your code to sign in to SwiftGig.",
    expires: "It works for 10 minutes. Don't share it with anyone — SwiftGig will never ask you for it.",
    ignore: "Didn't ask for this? You can ignore this email; nobody can sign in without the code.",
  },
  hi: {
    subject: (c) => `${c} आपका SwiftGig कोड है`,
    signup: "SwiftGig खाता बनाने के लिए यह रहा आपका कोड।",
    login: "SwiftGig में साइन इन करने के लिए यह रहा आपका कोड।",
    expires: "यह 10 मिनट तक काम करेगा। इसे किसी के साथ साझा न करें — SwiftGig कभी यह कोड नहीं माँगेगा।",
    ignore: "आपने यह नहीं माँगा? इस ईमेल को अनदेखा करें; कोड के बिना कोई साइन इन नहीं कर सकता।",
  },
  mr: {
    subject: (c) => `${c} हा तुमचा SwiftGig कोड आहे`,
    signup: "SwiftGig खाते तयार करण्यासाठी हा तुमचा कोड.",
    login: "SwiftGig मध्ये साइन इन करण्यासाठी हा तुमचा कोड.",
    expires: "हा 10 मिनिटे चालेल. तो कोणालाही सांगू नका — SwiftGig कधीही हा कोड मागणार नाही.",
    ignore: "तुम्ही हे मागितले नाही? हा ईमेल दुर्लक्षित करा; कोडशिवाय कोणीही साइन इन करू शकत नाही.",
  },
  bn: {
    subject: (c) => `${c} আপনার SwiftGig কোড`,
    signup: "SwiftGig অ্যাকাউন্ট তৈরি শেষ করতে এই আপনার কোড।",
    login: "SwiftGig-এ সাইন ইন করতে এই আপনার কোড।",
    expires: "এটি ১০ মিনিট কাজ করবে। কাউকে বলবেন না — SwiftGig কখনও এই কোড চাইবে না।",
    ignore: "আপনি এটি চাননি? এই ইমেলটি উপেক্ষা করুন; কোড ছাড়া কেউ সাইন ইন করতে পারবে না।",
  },
  ta: {
    subject: (c) => `${c} உங்கள் SwiftGig குறியீடு`,
    signup: "SwiftGig கணக்கை உருவாக்க உங்கள் குறியீடு இதோ.",
    login: "SwiftGig-இல் உள்நுழைய உங்கள் குறியீடு இதோ.",
    expires: "இது 10 நிமிடங்கள் வேலை செய்யும். யாருடனும் பகிர வேண்டாம் — SwiftGig ஒருபோதும் இதைக் கேட்காது.",
    ignore: "நீங்கள் இதைக் கேட்கவில்லையா? இந்த மின்னஞ்சலைப் புறக்கணிக்கவும்; குறியீடு இல்லாமல் யாரும் உள்நுழைய முடியாது.",
  },
  te: {
    subject: (c) => `${c} మీ SwiftGig కోడ్`,
    signup: "SwiftGig ఖాతాను సృష్టించడానికి ఇదిగో మీ కోడ్.",
    login: "SwiftGig లో సైన్ ఇన్ చేయడానికి ఇదిగో మీ కోడ్.",
    expires: "ఇది 10 నిమిషాలు పనిచేస్తుంది. ఎవరితోనూ పంచుకోవద్దు — SwiftGig ఎప్పుడూ ఈ కోడ్ అడగదు.",
    ignore: "మీరు దీన్ని అడగలేదా? ఈ ఈమెయిల్‌ను పట్టించుకోకండి; కోడ్ లేకుండా ఎవరూ సైన్ ఇన్ చేయలేరు.",
  },
};

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

function render({ code, purpose, lang }) {
  const L = COPY[lang] || COPY.en;
  const intro = purpose === "signup" ? L.signup : L.login;
  const spaced = `${code.slice(0, 3)} ${code.slice(3)}`;
  const text = `${intro}\n\n${spaced}\n\n${L.expires}\n\n${L.ignore}\n\n— SwiftGig`;
  const html = `<!doctype html><html><body style="margin:0;background:#f7f6f2;font-family:Arial,Helvetica,sans-serif;color:#1a1a17">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f7f6f2;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:460px;background:#ffffff;border:1px solid #e4e1d9;border-radius:20px">
<tr><td style="padding:28px 28px 8px;font-size:24px;font-weight:800;letter-spacing:-0.5px">swiftgig<span style="color:#d9480f">.</span></td></tr>
<tr><td style="padding:8px 28px 0;font-size:16px;line-height:1.5">${esc(intro)}</td></tr>
<tr><td style="padding:22px 28px"><div style="background:#f2f0ea;border-radius:14px;padding:18px 0;text-align:center;font-family:'Courier New',monospace;font-size:36px;font-weight:700;letter-spacing:8px">${esc(spaced)}</div></td></tr>
<tr><td style="padding:0 28px 8px;font-size:14px;line-height:1.5;color:#44433e">${esc(L.expires)}</td></tr>
<tr><td style="padding:8px 28px 28px;font-size:13px;line-height:1.5;color:#74726a">${esc(L.ignore)}</td></tr>
</table></td></tr></table></body></html>`;
  return { subject: L.subject(code), text, html };
}

let transport;
function gmail() {
  const user = process.env.GMAIL_USER;
  const pass = (process.env.GMAIL_APP_PASSWORD || "").replace(/\s+/g, "");
  if (!user || !pass) return null;
  transport ||= nodemailer.createTransport({
    service: "gmail",
    auth: { user, pass },
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 10000,
  });
  return transport;
}

export async function sendCode({ to, code, purpose, lang }) {
  const msg = render({ code, purpose, lang });
  const box = process.env.OTP_DEV_MAILBOX;
  if (box) {
    await mkdir(box, { recursive: true });
    await writeFile(join(box, `${to}.json`), JSON.stringify({ to, code, purpose, lang, ...msg, at: Date.now() }));
    return;
  }
  const t = gmail();
  if (!t) throw new HttpError(503, "not-configured");
  try {
    await t.sendMail({
      from: { name: process.env.MAIL_FROM_NAME || "SwiftGig", address: process.env.GMAIL_USER },
      to,
      subject: msg.subject,
      text: msg.text,
      html: msg.html,
    });
  } catch (e) {
    console.error("[otp] email failed", e?.code || "", e?.responseCode || "", e?.message);
    throw new HttpError(502, "email-failed");
  }
}
