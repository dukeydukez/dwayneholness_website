import { type Enquiry, FORMAT_LABEL, OFFER_LABEL } from "./schema"

const INK = "#0B0B0C"
const PAPER = "#F2EEE6"
const SIGNAL = "#F37920"
const MUTED = "#6B6760"
const FONT = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif"
const REPLY_SUBJECT = "Re: Your enquiry to Dwayne Holness"

const ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ESCAPES[c])
}

const multiline = (value: string): string => escapeHtml(value).replace(/\r?\n/g, "<br>")

// RFC 6068: keep the separating "@" literal so strict mail apps can find the domain.
function replyHref(email: string): string {
  const at = email.lastIndexOf("@")
  const address = `${encodeURIComponent(email.slice(0, at))}@${encodeURIComponent(email.slice(at + 1))}`
  return `mailto:${address}?subject=${encodeURIComponent(REPLY_SUBJECT)}`
}

export function enquiryText(i: Enquiry): string {
  return [
    `When: ${i.when}`,
    `Format: ${FORMAT_LABEL[i.format]}`,
    `Offer: ${i.offer ? OFFER_LABEL[i.offer] : "none picked"}`,
    `Name: ${i.name}`,
    `Email: ${i.email}`,
    `Organization: ${i.org || "none given"}`,
    "",
    "Notes:",
    i.notes || "no notes",
  ].join("\n")
}

export function enquiryHtml(i: Enquiry): string {
  const name = escapeHtml(i.name)
  const email = escapeHtml(i.email)
  const org = i.org ? escapeHtml(i.org) : "no organization given"
  const topic = escapeHtml([FORMAT_LABEL[i.format], ...(i.offer ? [OFFER_LABEL[i.offer]] : [])].join(" · "))
  const notes = i.notes ? multiline(i.notes) : "no notes"

  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>New enquiry</title></head>
<body style="margin:0;padding:0;background:#ffffff;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ffffff;">
<tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" bgcolor="${PAPER}" style="width:100%;max-width:600px;background:${PAPER};border-radius:4px;font-family:${FONT};color:${INK};">
<tr><td style="padding:32px 32px 0;">
<table role="presentation" cellpadding="0" cellspacing="0"><tr><td bgcolor="${SIGNAL}" style="background:${SIGNAL};color:${INK};font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;padding:6px 10px;border-radius:2px;">${escapeHtml(i.when)}</td></tr></table>
</td></tr>
<tr><td style="padding:20px 32px 0;font-size:28px;line-height:1.2;font-weight:700;">${name}</td></tr>
<tr><td style="padding:8px 32px 0;font-size:15px;line-height:1.5;color:${MUTED};">${email} &middot; ${org}</td></tr>
<tr><td style="padding:16px 32px 0;font-size:15px;line-height:1.5;font-weight:700;">${topic}</td></tr>
<tr><td style="padding:16px 32px 0;">
<div style="border-left:3px solid ${SIGNAL};padding:4px 0 4px 16px;font-size:17px;line-height:1.6;">${notes}</div>
</td></tr>
<tr><td style="padding:28px 32px 0;">
<table role="presentation" cellpadding="0" cellspacing="0"><tr><td bgcolor="${SIGNAL}" style="background:${SIGNAL};border-radius:2px;padding:14px 24px;"><a href="${replyHref(i.email)}" style="color:${INK};font-size:16px;font-weight:700;text-decoration:none;">Reply to ${name}</a></td></tr></table>
</td></tr>
<tr><td style="padding:28px 32px 32px;font-size:12px;line-height:1.5;color:${MUTED};border-top:1px solid #DCD8D0;">Sent from the enquiry form on dwayneholness.com</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`
}
