const SAFE_EXACT = new Set([
  "confirmed_customization_before_order","preorder_preview_explained",
  "order_status_awaiting_preview","order_status_preview_pending_approval","cannot_see_preview",
  "order_status_approved_pending_production","order_status_in_production",
  "order_status_shipped_on_track","order_status_delivered_not_confirmed",
  "shipping_timeline_question","expedited_shipping_inquiry","specific_delivery_date_on_track",
  "carrier_general_question","carrier_confusion_question","shipping_origin_question",
  "international_shipping_general_question","restart_draft_help",
  "shipment_on_track_under_7_days","tracking_stalled_under_48h","tracking_stalled_under_48h_repeat_contact",
  "delivery_deadline_on_track","delivery_deadline_shipped",
  "reorder_inquiry","discount_code_confirmed_valid","discount_code_future_validity",
  "review_request_shared","positive_sentiment_review_request_sent",
  "erroneous_shipping_email","other_channel_enquiry","other_brand_enquiry",
  "story_series_info","story_series_preview_question",
  "early_reader_series_info","early_reader_series_order_help"
]);
const isSafe = t => (t.startsWith("faq_") && t !== "faq_pet_book_request") || SAFE_EXACT.has(t);
const RISK = /(refund|charge ?back|dispute|lawyer|attorney|\bbbb\b|scam|fraud|trustpilot|review|furious|angry|unacceptable|cancel|replacement|damaged|never received|still waiting|third time)/i;
const NO_SEND = /(refund|charge ?back|dispute|lawyer|attorney|\bbbb\b|fraud|cancel|gdpr|ccpa|privacy)/i;
const THREAT = /(multi_page_review|template_change_review|product_expectation_mismatch|cancel|refund|charge ?back|dispute|lawyer|attorney|legal|lawsuit|\bsue\b|small claims|\bbbb\b|better business|scam|fraud|trustpilot|google review|yelp|(bad|negative|terrible|awful|1[- ]star|one[- ]star)\W+(online\W+)?review|(leave|leaving|post|posting|write|writing)\s+(a\s+)?(bad\s+|negative\s+)?review|reviews?\s+(online|on google|on facebook|on trustpilot)|police|authorities)/i;
// How the "Needs a person" notes behave
const REPEAT_PAUSE_MIN = 60;   // the same customer escalated again within this many minutes gets no new note
const APP_BUILD = "2026-12-05-z47";   // changes with every update, so you can see which version is running (open /version)
const NOTE_WAIT_MIN = 3;       // minutes after Chrissy's alert before the note appears (Chrissy sends her alert BEFORE her reply, so the app waits for the reply). Cloudflare setting NOTE_DELAY_MIN overrides it; 0 = answer at once.
const noteWaitMin_ = env => { const v = env && env.NOTE_DELAY_MIN; const n = (v === undefined || v === "") ? NOTE_WAIT_MIN : Number(v); return Number.isFinite(n) && n >= 0 ? n : NOTE_WAIT_MIN; };
const NOTE_DEDUPE_MIN = 0;    // a second alert of the same type for the same ticket inside this window gets no second note (set 0 to turn off)
const NOTE_MAX_PER_RUN = 4;    // full notes (the ticket is read) per check
const TICKED_MAX_PER_RUN = 15; // quick notes on alerts the team has already ticked, per check (Cloudflare's free plan allows 50 outside calls per check)
const WORKSPACE = "https://hlcommerce.slack.com";

const STYLE = `You write an email reply that a support agent will send to a customer. Follow the agent's instruction. Rules:
- Start with "Hi <first name>," using the customer first name given. If unknown, start with "Hello,".
- Professional and warm. Complete sentences. Avoid slang, avoid exclamation marks, and prefer "we will" and "I have" over contractions.
- 2 to 5 short sentences. Straight to the point. No filler.
- Say what we are doing and, only if needed, what we need from the customer.
- Never use: "I completely understand", "I'm so sorry to hear", "rest assured", "kindly", "please don't hesitate", "we appreciate your patience", "unfortunately".
- No em dashes, no emojis.
- Do NOT write a sign-off or a name. The system adds it.
- Use only facts from the instruction and the thread. Do not promise refunds, discounts, replacements, or timelines unless the instruction says so. If something is unknown, ask for it.`;

const POLICY = `Company facts you may rely on:
- The preview email arrives within about 1 hour of ordering. The customer has 24 hours to approve or request changes. After 24 hours with no response it is approved automatically and goes to production, and production cannot be stopped.
- Production takes 3 to 5 business days and shipping takes 3 to 5 business days.
- If a package cannot be delivered, the courier destroys it for data privacy, so the original cannot be resent. We can print a fresh copy, usually at 50% off as a one-time gesture.
- A digital copy is only available with the Boost add-on or the Digital Copy upsell.
- Orders placed on Etsy or Amazon: ask the customer to contact us through that platform. Tailored Canvases and WonderMe orders: they must contact that brand's support.
Examples of the team's tone:
"Hi Michelle, Thanks for confirming. Since the address provided at checkout was incorrect, the package could not be delivered, so we will need to send you a new book. Could you confirm the correct delivery address so we can send the invoice?"
"Hi Rachelle, Since you are adding another book, I would like to give you my friends and family code for an extra 10% off. Could you confirm whether Haven-Rose's book is going to the same address as the first one?"`;

const BRIEF_PROMPT = `You write a short, clear brief for a book designer from a customer's revision request. Designers only take action, so write plain instructions in your own words. Do not quote the customer or copy their wording.
Use exactly this format, one line each:
*Book / child:* the book title and the child's name, whenever either appears anywhere in the text
*Pages:* the pages named, or "All pages with [the thing]", or "Not specified"
*Change:* the change as a clear instruction. Use every concrete detail the customer gave: colors, shades, sizes, how much.
*Details given:* the facts the customer stated that help the designer, such as the real hair or eye color and how the book looks wrong. Write "None" if there are none.
*Keep:* "Everything else" unless the customer says otherwise
*Unclear:* only what the designer still cannot know, such as how much, which pages, or which version. Never list something the customer already said. If they gave a color and what looks wrong, that is not unclear. Write "None" if fully specific.
The designer will compare the page with the child's uploaded photo.
Example
Customer said: the hair could be a bit darker. Roxy's real hair is medium brown with some gold highlights, and the book looks more golden throughout.
*Book / child:* The Queen/King of K-Pop, Roxy
*Pages:* All pages with hair (customer did not name pages)
*Change:* Darken the hair slightly toward medium brown and reduce the overall golden tone
*Details given:* Real hair is medium brown with some gold highlights; the book currently looks more golden throughout
*Keep:* Everything else
*Unclear:* How much darker ("a bit"); check against the uploaded photo
Under 90 words. No greetings.`;

const PEOPLE = {
  warren: "U0A1L2RNFK9",
  aj: "U0A29Q3EF0D",
  jesh: "U09KC2PTF5W",
  katty: "U09CHNXESG2",
  chichi: "U0A7L9JF8KZ"
};
const NAMES = {
  U0A1L2RNFK9: "Warren", U0A29Q3EF0D: "AJ", U09KC2PTF5W: "Jesh",
  U09CHNXESG2: "Katty", U0A7L9JF8KZ: "Chichi"
};
const TEAM = [
  { id: "warren", shift: "m", off: [6], half: {},  leave: ["2026-11-11", "2026-12-20"] },
  { id: "aj",     shift: "a", off: [1], half: {},  leave: ["2026-11-01", "2026-12-31"] },
  { id: "jesh",   shift: "n", off: [0], half: {},  leave: [] },
  { id: "katty",  shift: "n", off: [2], half: {},  leave: ["2026-11-09", "2026-12-24"] }
];

function playbook(t) {
  if (/call|phone/.test(t)) return "Call the customer back. If no answer, send a short email.";
  if (/legal|privacy|gdpr/.test(t)) return "Send to Chichi. Do not reply until she has reviewed it.";
  if (t === "order_status_missing_required_fields") return "Ask the customer for the missing photo or details (check the byteex_missed_required_fields tag). Update the order when it arrives.";
  if (/boost_refund_requested|boost_removal/.test(t)) return "Call the customer once before processing a Boost refund. Do not refund before the call.";
  if (/boost_credit_not_applied/.test(t)) return "Check both orders and the store credit. Apply the $12 credit if it was missed, then reply.";
  if (/boost_digital|digital|pdf/.test(t)) return "Check the order for Boost or the digital copy upsell. If it is there, send the digital copy.";
  if (/delivery_inquiry_past_30_days/.test(t)) return "The 50% reprint offer was made. If the customer says yes, confirm the address and send the invoice.";
  if (/returned_to_sender|reship/.test(t)) return "Confirm the delivery address, then send the 50% reprint invoice once they reply.";
  if (/stalled_replacement|replacement_needed/.test(t)) return "Arrange the free replacement. Confirm the delivery address first.";
  if (/tracking_stalled_2_to_7/.test(t)) return "Check tracking again 7 business days after dispatch. If still stuck, arrange the free replacement.";
  if (/shipment_delayed|delay/.test(t)) return "Check tracking and carrier status. Reply with the real status and next step.";
  if (/delivered_not|not_received/.test(t)) return "Check tracking and the delivery date. Offer the next step under the delivered-not-received rules.";
  if (/payment_double_charge|payment_question|payment/.test(t)) return "Check the charge against the order. Compare any screenshot the customer sent. Reply with what the charge is, or escalate.";
  if (/discount_code|missed_discount|promo/.test(t)) return "Check the code in Shopify. Reply with whether it works, and fix it on the order if needed.";
  if (/declined|concession/.test(t)) return "Decide on a concession. Reply once, then stop.";
  if (/tiktok/.test(t)) return "Nudge the TikTok team about this order, and check that the customer was told to message the TikTok team directly on TikTok.";
  if (/revision|photo_change|illustration/.test(t)) return "Check the order stage and designer tag. Make sure the photo and exact change are on the ticket. Reply with anything still missing.";
  if (/cancel/.test(t)) return "Check if it has shipped. Make one save attempt, then cancel in Shopify if they still want to.";
  if (/refund|return/.test(t)) return "Check the order and delivery date. Reply with what we can do. Escalate chargebacks or legal threats to Chichi.";
  if (/damaged|wrong_book|book_quality|missing_item/.test(t)) return "Open the order file and check the pages. Ask for photos only if it is physical damage.";
  if (/address/.test(t)) return "Confirm the new address with the customer, then update the order if it has not shipped.";
  if (/story_series|early_reader|pet|custom|sales|bulk|language_request/.test(t)) return "Review the request, then reply with what we can do or route it to Chichi.";
  if (/manager/.test(t)) return "Reply personally. If it needs a decision, send it to Chichi.";
  return "Open the ticket, read the thread, then reply or route it.";
}

function replyPlan(t) {
  if (/returned_to_sender|reship/.test(t)) return "Say the carrier could not deliver to the address on the order. Offer a brand new copy at 50% off as a one-time gesture, reprinted exactly as the last preview, going to production once the invoice is paid. Ask for the confirmed delivery address.";
  if (/stalled_replacement|replacement_needed/.test(t)) return "Say the package has gone beyond the expected window and a free replacement is being arranged. Ask them to confirm the delivery address. Production takes 3 to 5 business days, then delivery takes 3 to 5 business days, and they will receive new tracking.";
  if (/tracking_stalled_2_to_7/.test(t)) return "Reassure them it is on its way. If there is still no movement 7 business days after dispatch, the team will arrange a replacement at no cost.";
  if (/delivery_inquiry_past_30_days/.test(t)) return "Acknowledge it has taken too long. Offer a new copy at 50% off as a one-time gesture, and ask for the confirmed delivery address.";
  if (/revision_request_already_in_production|photo_change_already_in_production/.test(t)) return "Explain plainly that the preview was sent on its date and, with no response in 24 hours, it was approved automatically and cannot be stopped in production. Offer a new copy with their changes at half price as a one-time gesture, and ask exactly what they want changed.";
  if (/tiktok/.test(t)) return "Tell the customer our TikTok team handles revisions on their order, that the fastest way to get a response is to message the TikTok team directly on TikTok, and that we will nudge the team on our side. Do not promise any change.";
  if (/revision|photo_change|illustration/.test(t)) return "Confirm exactly what they want changed (book, child, pages). Say the design team will make the change and they will receive an updated preview to review, with 24 hours to approve it. If a photo is still needed, ask for it. Do not say the change is done.";
  if (/cancel/.test(t)) return "Do not confirm a cancellation. Say a team member is reviewing the request and will confirm shortly.";
  if (/store_credit/.test(t)) return "Thank them, and say their store credit code will be sent within one hour.";
  if (/digital|pdf/.test(t)) return "If they have Boost or the digital copy upsell, say the digital copy has been sent and ask them to check their inbox and spam. Otherwise say a digital copy is not part of their order.";
  if (/shipment_delayed|delay/.test(t)) return "Give the real status from the thread, and the next step. Production takes 3 to 5 business days and delivery 3 to 5 business days.";
  if (/damaged|wrong_book|book_quality|missing_item/.test(t)) return "Apologize once, say the team is checking the details of what they described, and ask for anything still needed.";
  if (/discount_code|promo/.test(t)) return "Say whether the code is active as far as you can see, and that the team will check and confirm.";
  if (/call|phone/.test(t)) return "Write a short email saying we tried to reach them by phone, ask what they need, or offer a time we can call.";
  return "";
}

// CS schedule in Manila time, by calendar day. Each person works these windows (from hour, up to but not including the to hour).
// Katty 0-4, 15-18, 20-24 | Jesh 0-8, 18-21 | AJ 4-12, 21-24 | Warren 8-16, 21-24. Days off and leave stay in TEAM.
const CS_WINDOWS = {
  katty:  [[0, 4], [15, 18], [20, 24]],
  jesh:   [[0, 8], [18, 21]],
  aj:     [[4, 12], [21, 24]],
  warren: [[8, 16], [21, 24]]
};
// Who is on now follows the shifts: AM 6 to 2 (Warren), PM 2 to 10 (AJ), Night 10 to 6 (Jesh and Katty), with days off and leave. When nobody is on, it is Chichi.
// Who is tagged when a customer writes again: the person the post was released to, the people on shift right now, and Chichi. Each once.
function repeatTags_(owner, ms) {
  const ids = [owner].concat(whoIsOn(ms), [PEOPLE.chichi]).filter(Boolean);
  return ids.filter((id, i) => ids.indexOf(id) === i).map(id => "<@" + id + ">").join(" ");
}
function whoIsOn(ms) {
  const ids = scAgentsOn_(scShiftAt_(ms)).map(p => p.id);
  return ids.length ? ids : [PEOPLE.chichi];
}

function signature(userId) {
  const n = NAMES[userId];
  return n ? `Warm regards,\n${n}\nTell My Tale Customer Care`
           : "Warm regards,\nTell My Tale Customer Care Team";
}
const DESIGNERS = {
  kevin: "U07JBDZKY3A", carlo: "U02DMKXCX9S", kurt: "U09AKC10APQ", darell: "U0A0HGXHPHR",
  tyrone: "U0A0TFVHLDS", roz: "U09TZNK3N0Z", carljohn: "U0961SLQ58T"
};
// Philippine time. shift: m = 6 AM to 2 PM, a = 2 PM to 10 PM, n = 10 PM to 6 AM. off = days off (0 = Sun ... 6 = Sat).
// A night shift belongs to the day it starts. "only" = works that shift on those days only.
const DESIGN_TEAM = [
  { id: "kevin",    shift: "m", off: [6], half: {}, leave: [] },
  { id: "carljohn", shift: "m", off: [5], half: {}, leave: [] },
  { id: "carljohn", shift: "a", only: [1], half: {}, leave: [] },
  { id: "carlo",    shift: "a", off: [2], half: {}, leave: [] },
  { id: "roz",      shift: "a", off: [1], half: {}, leave: [] },
  { id: "kurt",     shift: "n", off: [4], half: {}, leave: [] },
  { id: "tyrone",   shift: "n", off: [0], half: {}, leave: [] }
];
// Darell works 6 PM to 2 AM every day except Wednesday (counted under the day the shift starts), so his hours cross two shifts.
const DARELL = { id: "darell", from: 18, to: 2, off: [3] };
function needsHold_(brief) {
  const pages = ((brief.match(/Pages?:\s*([^\n]+)/i) || [])[1] || "");
  const change = ((brief.match(/Change:\s*([^\n]+)/i) || [])[1] || "");
  if (/\b(theme|illustration style|art style|height|taller|shorter|whole book|entire (book|story))\b/i.test(change)) return true;
  if (/\b(eye|eyes|hair|skin|photo|photos|picture|pictures|image|images)\b/i.test(change)) return false;
  if (/\b(all|every|throughout|entire|whole|multiple|many|most)\b/i.test(pages)) return true;
  const nums = new Set();
  for (const m of pages.matchAll(/(\d+)\s*(?:-|to|\u2013)\s*(\d+)/g)) for (let i = Number(m[1]); i <= Math.min(Number(m[2]), Number(m[1]) + 60); i++) nums.add(i);
  for (const m of pages.replace(/\d+\s*(?:-|to|\u2013)\s*\d+/g, " ").matchAll(/\d+/g)) nums.add(Number(m[0]));
  return nums.size > 2;
}

// Who owns each kind of work, by shift (your designer table). Seniors take Byteex and on-call; partners take Notion, Email/Slack and ad hoc revisions.
// When the owner is off that day, the other person of the pair covers. Order managers (Jim in the morning, Rio in the afternoon) take order questions and pushes.
const PAIRS = { m: { senior: "kevin", partner: "carljohn" }, a: { senior: "carlo", partner: "roz" }, n: { senior: "kurt", partner: "tyrone" } };
function shiftAndDay_(ms) {
  const ph = new Date(ms + 8 * 3600 * 1000), h = ph.getUTCHours();
  let shift = "n", d = new Date(ph.getTime());
  if (h >= 6 && h < 14) shift = "m"; else if (h >= 14 && h < 22) shift = "a"; else if (h < 6) d = new Date(ph.getTime() - 24 * 3600 * 1000);
  return { shift, dow: d.getUTCDay(), dateStr: d.toISOString().slice(0, 10) };
}
function dutyDesigner_(duty, ms) {
  const { shift, dow, dateStr } = shiftAndDay_(ms || Date.now());
  const pair = PAIRS[shift];
  const works = id => DESIGN_TEAM.some(p => p.id === id && p.shift === shift && (!p.only || p.only.indexOf(dow) !== -1) && !(p.off && p.off.indexOf(dow) !== -1) && !(p.leave && p.leave.indexOf(dateStr) !== -1));
  const seniorFirst = duty === "byteex" || duty === "oc";
  const order = seniorFirst ? [pair.senior, pair.partner] : [pair.partner].concat(shift === "a" ? ["carljohn"] : [], [pair.senior]);
  return order.find(works) || null;
}
function orderManagerId_(env, ms) {
  const { shift } = shiftAndDay_(ms || Date.now());
  return shift === "m" ? (env && env.JIM_ID) || "" : shift === "a" ? (env && env.RIO_ID) || "" : "";
}
// kind "byteex" = a rejected order (the Byteex designer); anything else = Email/Slack work (the partner)
function briefTags_(ms, kind) {
  ms = ms || Date.now();
  const k = dutyDesigner_(kind === "byteex" ? "byteex" : "email_slack", ms);
  return k && DESIGNERS[k] ? [DESIGNERS[k]] : [];
}

// every tag that starts from a button also tags Chichi (not when she is the one who pressed it)
function tagList_(ids, by) {
  const out = (ids || []).slice();
  if (by !== PEOPLE.chichi && out.indexOf(PEOPLE.chichi) === -1) out.push(PEOPLE.chichi);
  return out.map(u => `<@${u}>`).join(" ");
}

// the morning window (Philippine time): rejected orders are fixed directly in Byteex. Later, the file is checked in Slack first.
function inByteexWindow_(env, ms) {
  const parts = String((env && env.BYTEEX_WINDOW) || "6-14").split("-").map(Number);
  const from = Number.isFinite(parts[0]) ? parts[0] : 6, to = Number.isFinite(parts[1]) ? parts[1] : 14;
  const h = new Date((ms || Date.now()) + 8 * 3600 * 1000).getUTCHours();
  return h >= from && h < to;
}
// Chrissy's alert says it in two ways: the field "Rejected in Byteex: yes" (reliable) or the words REJECTED IN BYTEEX BY CHRISSY. at the start of her summary.
// "Rejected in Byteex: no" must NOT count, so the words are matched case-sensitively and the field only when it says yes.
const isRejectedByChrissy_ = alert => /REJECTED IN BYTEEX BY CHRISSY\./.test(alert || "") || /Rejected in Byteex:\s*\*?yes\b/i.test(alert || "");
// What the designers do with a rejected order: fix it, drop the new file in the thread (the app checks it), tag CS or Chichi, then it is sent for approval.
// Email revisions: nothing goes to the customer before CS has confirmed it, so there is no back and forth.
// Drops the lines that only say "nothing": Keep everything else, Details given none, Unclear none. Book / child, Pages and Change are never touched (the Notion form reads them).
function tidyBrief_(out) {
  const kept = String(out).split("\n").filter(l => {
    const t = l.replace(/[*_]/g, "").trim();
    return !(/^Keep\s*:\s*everything else\.?$/i.test(t) || /^(Details given|Unclear)\s*:\s*none\.?$/i.test(t));
  }).join("\n").trim();
  return kept || String(out);
}
// A note typed by the person: no emoji codes, and never more than two sentences' worth
const noteShort_ = n => { const t = String(n || "").replace(/:[a-z0-9_+-]+:/gi, "").replace(/\s+/g, " ").trim(); return t.length > 240 ? t.slice(0, 237).replace(/\s+\S*$/, "") + "..." : t; };
function dropFileSteps_(ms) {
  const names = whoIsOn(ms || Date.now()).filter(u => u !== PEOPLE.chichi).map(u => NAMES[u]).filter(Boolean);
  return "Fix it in Byteex, drop the new file in this thread then tag " + (names.length ? names.join(", ") + " (on now) or Chichi" : "Chichi") + " to review.";
}
function rejectedNoteLine_(env, ms, link) {
  return link
    ? ":arrow_right: *Chrissy rejected this order in Byteex, and it was already forwarded to the designers:* <" + link + "|open the thread>. Continue there for anything else the designer needs. No need to tap *Send to designers*."
    : ":repeat: *Chrissy already rejected this in Byteex.* Tap *Send to designers* so they get the brief. They will drop the new file in that thread for a check before anything goes to the customer.";
}
function rejectedBriefLine_(env, ms) {
  return ":repeat: *Rejected in Byteex by Chrissy.* " + dropFileSteps_(ms);
}

// A real rejection by Chrissy: her prefix, or the yes field together with a summary that talks about rejecting or a designer tag.
// (A "yes" with nothing else, for example when the customer rejected the order themselves, does not count.)
const summaryOf_ = alert => { const i = String(alert).indexOf("\u2022"); return (i >= 0 ? String(alert).slice(i + 1) : String(alert)).trim(); };
const rejectedForReal_ = alert => /REJECTED IN BYTEEX BY CHRISSY\./.test(alert || "") || (/Rejected in Byteex:\s*\*?yes\b/i.test(alert || "") && /designer:|reject/i.test(summaryOf_(alert)));
function rejectedForwardLine_(env, ms) {
  return ":repeat: *This order is already rejected in Byteex, and there is no note on the order, so this is the brief.* " + dropFileSteps_(ms);
}
async function forwardRejected_(env, alert, tid, nowMs) {
  const order = (alert.match(/Order:\s*\*?#?(\d{4,7})/i) || [])[1] || "";
  const name = ((alert.match(/Customer:\s*\*?([^\n*]+)/i) || [])[1] || "").trim();
  const brief = summaryOf_(alert).replace(/^\s*REJECTED IN BYTEEX BY CHRISSY\.?\s*/i, "").trim().slice(0, 1200);
  const tags = tagList_(briefTags_(nowMs, "byteex"), null);
  const link = "https://app.commslayer.com/app/accounts/7099/conversations/" + tid;
  const existing = await findThread_(env, tid, order, name);
  if (existing) {
    const rep = await slack(env, "conversations.replies", { channel: env.FORWARD_CHANNEL, ts: existing.ts, limit: "100" });
    const msgs = rep.messages || [];
    const key = brief.slice(0, 60).toLowerCase();
    if (key && msgs.some(x => String(x.text || "").toLowerCase().includes(key))) return { state: "already there", ts: existing.ts };   // Chrissy sometimes sends the same alert twice
    const n = 1 + msgs.filter(x => /Rejected in Byteex by Chrissy/i.test(x.text || "")).length;
    await slack(env, "chat.postMessage", { channel: env.FORWARD_CHANNEL, thread_ts: existing.ts, text: `${tags} *${n}: Rejected in Byteex by Chrissy again.* This continues the previous request.\n${brief}` }, true);
    return { state: "added " + n, ts: existing.ts };
  }
  const posted = await slack(env, "chat.postMessage", { channel: env.FORWARD_CHANNEL, text: `${tags} *Rejected in Byteex by Chrissy: order #${order || "?"}* (<${link}|ticket ${tid}>)${name ? " | " + name : ""}\n*1:* ${brief}\n${rejectedForwardLine_(env, nowMs)}` }, true);
  return { state: "posted", ts: posted.ts };
}
const fwdLink_ = (env, ts) => ts ? WORKSPACE + "/archives/" + env.FORWARD_CHANNEL + "/p" + String(ts).replace(".", "") : "";

function designerName_(slackId) {
  const k = Object.keys(DESIGNERS).find(x => DESIGNERS[x] === slackId) || "";
  return k === "carljohn" ? "Carl John" : (k.charAt(0).toUpperCase() + k.slice(1)) || slackId;
}

// Chichi (or anyone allowed) picks a person on a call alert: the app tags that person in the thread with who to call back and the ticket
async function giveCall_(env, p, act, user, threadTs) {
  const to = act.selected_user || (act.selected_option && act.selected_option.value) || "";
  if (!to) return;
  const ch = p.channel.id;
  let parent = {};
  try { const r = await slack(env, "conversations.replies", { channel: ch, ts: threadTs, limit: "1" }); parent = (r.messages || [])[0] || {}; } catch (e) { /* the message still goes out without the details */ }
  const txt = [parent.text || "", ...(parent.attachments || []).map(a => a.text || a.fallback || "")].join("\n");
  const grab = re => ((txt.match(re) || [])[1] || "").replace(/[*_]/g, "").trim();
  const name = grab(/Caller:\*?\s*([^\n]+)/i) || "the caller", phone = grab(/Call back on:\*?\s*([^\n]+)/i), ticket = (txt.match(/https?:\/\/[^\s>|]+\/conversations\/\d+/i) || [""])[0];
  const said = grab(/\u2022\s*([^\n]+)/);
  const body = "<@" + to + "> <@" + user + "> gave you this call. Please call *" + name + "* back" + (phone ? " on *" + phone + "*" : "") + (ticket ? ". Ticket: <" + ticket + "|open>" : "") + (said ? "\n> " + said.slice(0, 400) : "") + "\nWhen it is done, put a \u2705 on the alert so it is counted.";
  await slack(env, "chat.postMessage", { channel: ch, thread_ts: threadTs, text: body, unfurl_links: false }, true);
  try { await slack(env, "reactions.add", { channel: ch, timestamp: threadTs, name: "telephone_receiver" }, true); } catch (e) { /* already there */ }
  await kvSafe_(() => env.KV.put("callgive:" + ch + ":" + threadTs, JSON.stringify({ to, by: user, at: Date.now(), name, phone }), { expirationTtl: 14 * 86400 }));
}

function noteButtons_(m, type, isCall, tid, opts) {
  const btn = (id, label, value) => ({ type: "button", action_id: id, value, text: { type: "plain_text", text: label } });
  if (isCall) return [{ type: "users_select", action_id: "give_call", placeholder: { type: "plain_text", text: "Give this call to..." } }];      // calls only get a person picker
  const els = [btn("draft_auto", "Draft reply", String(m.ts))];
  if (opts && opts.showReply && tid && !isCall) els.push(btn("show_reply", "Show Chrissy's reply", String(m.ts) + "|" + tid));
  if (isCall || !tid) return els;
  els.push(btn("add_note", "Add note", String(m.ts) + "|" + tid));
  if (!(opts && opts.noDesigners)) els.push(btn("send_designers", "Send to designers", String(m.ts)));
  els.push(btn("od_menu", "Order managers", String(m.ts) + "|" + tid));
  els.push(btn("sc_list", "Add to SC list", String(m.ts) + "|" + tid));
  els.push(btn("flag_chichi", "Flag to Chichi", String(m.ts) + "|" + tid));
  els.push(btn("no_action", "No action needed", String(m.ts) + "|" + tid));
  return els;
}
function designersOn(ms) {
  const ph = new Date(ms + 8 * 3600 * 1000);
  const h = ph.getUTCHours();
  let shift, d = new Date(ph.getTime());
  if (h >= 6 && h < 14) shift = "m";
  else if (h >= 14 && h < 22) shift = "a";
  else { shift = "n"; if (h < 6) d = new Date(ph.getTime() - 24 * 3600 * 1000); }
  const dow = d.getUTCDay();
  const dateStr = d.toISOString().slice(0, 10);
  const into = shift === "m" ? h - 6 : shift === "a" ? h - 14 : (h >= 22 ? h - 22 : h + 2);
  const out = [];
  for (const p of DESIGN_TEAM) {
    if (p.shift !== shift) continue;
    if (p.only && p.only.indexOf(dow) === -1) continue;
    if (p.off && p.off.indexOf(dow) !== -1) continue;
    if (p.leave && p.leave.indexOf(dateStr) !== -1) continue;
    const half = p.half && p.half[dow];
    if (half === "first" && into >= 4) continue;
    if (half === "second" && into < 4) continue;
    if (out.indexOf(p.id) === -1) out.push(p.id);
  }
  const dow0 = ph.getUTCDay(), prev = (dow0 + 6) % 7;
  if ((h >= DARELL.from && DARELL.off.indexOf(dow0) === -1) || (h < DARELL.to && DARELL.off.indexOf(prev) === -1)) out.push(DARELL.id);
  return out;
}
const typeOf_ = alert => ((alert.match(/(?:NEW SPECIALIST REQUEST|SAVE ATTEMPT)\s*[\u2014\u2013-]+\s*([a-z0-9_]+)/i)
  || alert.match(/CALL ESCALATION[^\n]*?\*([a-z0-9_]+)\*/i)
  || alert.match(/request[_ ]type[:*\s]*([a-z0-9_]+)/i) || [])[1] || "").toLowerCase();

export default {
  async scheduled(event, env, ctx) {
    // a separate Loox cron still works if you ever add one, but a single cron now does both jobs
    if (event.cron === "3-59/10 * * * *") ctx.waitUntil(looxLogged_(env)); else ctx.waitUntil(runAndLoox_(env));
  },
  async fetch(req, env, ctx) {
    if (req.method === "POST" && req.headers.get("x-slack-signature")) {
      const raw = await req.text();
      if (!(await slackOk(env, req, raw))) return new Response("bad signature", { status: 401 });
      const ct = req.headers.get("content-type") || "";
      if (ct.includes("application/json")) {
        const j = JSON.parse(raw);
        if (j.type === "url_verification") return new Response(j.challenge);
        if (j.type === "event_callback" && !req.headers.get("x-slack-retry-num")) { SUBS = 0; ctx.waitUntil(handleEvent(env, j.event)); }
        return new Response("");
      }
      const p = JSON.parse(new URLSearchParams(raw).get("payload") || "{}");
      if (p.type === "block_actions") ctx.waitUntil(handleClick(env, p).catch(async e => {
        try { if (p.response_url) await reply(p.response_url, "That button ran into a problem: " + (e && e.message ? e.message : String(e)) + ". Tap it once more, and tell Chichi if it happens again."); }
        catch (e2) { /* nothing more to do */ }
      }));
      else if (p.type === "message_action") ctx.waitUntil(handleShortcut(env, p));
      else if (p.type === "view_submission") { ctx.waitUntil(handleView(env, p)); return new Response(""); }
      return new Response("");
    }
    const u = new URL(req.url);
    const given = (u.searchParams.get("key") || "").trim();
    const stored = String(env.ADMIN_KEY || "").trim();
    if (!stored) return new Response("ADMIN_KEY is not saved in Cloudflare.");
    if (given !== stored) return new Response("Key does not match.");
    try {
      if (u.pathname === "/pause") { await env.KV.put("paused", "1"); return new Response("Paused. Nothing will be read, posted, ticked or sent."); }
      if (u.pathname === "/resume") { await env.KV.delete("paused"); return new Response("Running again."); }
      if (u.pathname === "/status") {
        return new Response((await env.KV.get("paused") ? "PAUSED" : "RUNNING") + "\nMode: " + (env.MODE || "dry") +
          "\nLast scheduled run: " + ((await env.KV.get("lastRun")) || "none yet") +
          "\nLast error: " + ((await env.KV.get("lastError")) || "none"));
      }
      if (u.pathname === "/whoami") {
        const r = await slack(env, "auth.test", {});
        return new Response("Bot user ID: " + r.user_id);
      }
      if (u.pathname === "/debug") {
        const hh = await slack(env, "conversations.history", { channel: env.WATCH_CHANNEL, oldest: String(Date.now() / 1000 - 6 * 3600), limit: "30" });
        const lines = (hh.messages || []).map(m => {
          const t = [m.text || "", ...(m.attachments || []).map(a => a.text || a.fallback || "")].join(" ").replace(/\s+/g, " ").slice(0, 110);
          const age = Math.round((Date.now() / 1000 - Number(m.ts)) / 60);
          return `${age}min | replies:${m.reply_count || 0} | reactions:${(m.reactions || []).map(r => r.name).join(",") || "none"} | ${t}`;
        });
        return new Response(lines.join("\n") || "No messages in the last 6 hours (or the bot cannot see the channel).");
      }
      if (u.pathname === "/ai" && req.method === "POST") {
        const b = await req.json();
        const out = await ai(env, String(b.system || ""), String(b.user || ""), Number(b.max) || 300, b.model);
        return Response.json({ text: out });
      }
      if (u.pathname === "/findthread") {
        const f = await findThread_(env, u.searchParams.get("tid") || "0000000", u.searchParams.get("order") || "", u.searchParams.get("name") || "");
        return new Response(f ? `Found by ${f.why}.\nhttps://hlcommerce.slack.com/archives/${env.FORWARD_CHANNEL}/p${f.ts.replace(".", "")}` : "No existing thread found.");
      }
      if (u.pathname === "/modeltest") {
        const small = await ai(env, "Reply with only the word OK.", "Say OK", 20);
        const big = await ai(env, "Reply with only the word OK.", "Say OK", 20, BIG_MODEL);
        return new Response("Small model (" + DEFAULT_MODEL + "): " + small + "\nBig model (" + BIG_MODEL + "): " + big);
      }
      if (u.pathname === "/version") {
        return new Response([
          "Escalation Triage build: " + APP_BUILD,
          "Wait before the note appears: " + noteWaitMin_(env) + " minutes (Cloudflare setting NOTE_DELAY_MIN)",
          "Show Chrissy's reply button on every note, including 'Ticked by the team' notes: yes",
          "Anyone in the channel can open Chrissy's reply: yes",
          "Chrissy's messages recognised however Commslayer labels her: yes",
          "Long tickets: newest messages fetched when the list is cut off: yes",
          "Repeat escalation within the hour gets a short note with links: yes",
          "Alerts that say Repeat issue: yes get the resolve-it-now-or-escalate warning: yes",
          "Shift batches: mode " + (env.BATCH_MODE || "off") + ", automatic batch at shift start " + (env.BATCH_AUTO === "on" ? "ON" : "OFF (you hand batches out with send N to <name>)") + ", every alert not yet marked in the save channel is considered (last " + (env.BATCH_LOOKBACK_DAYS || 14) + " days), team channel " + (env.BATCH_TEAM_CHANNEL || env.WATCH_CHANNEL || "not set"),
          "Notes and buttons on every alert in the save-attempt channel: " + (env.SAVE_NOTES === "on" ? "ON" : "OFF (buttons come on the posts released to the team; type @Escalation Triage buttons in an alert's thread to get them on one alert; SAVE_NOTES=on turns them back on)"),
          "Time-sensitive flag (@Escalation Triage TS <ticket>): posts to " + (env.TS_CHANNEL || "C0CRUA1CC21") + (env.TS_CHANNEL ? " (TS_CHANNEL)" : " (the default; set TS_CHANNEL to change it)"),
          "Trustpilot count copied to another channel: " + (env.TRUSTPILOT_CHANNEL ? "yes (" + env.TRUSTPILOT_CHANNEL + ")" : "NO (TRUSTPILOT_CHANNEL is not set)"),
          "Settings: save-attempt channel (SAVE_CHANNEL) " + (env.SAVE_CHANNEL ? "set" : "NOT SET") + ", KPI channel (KPI_CHANNEL) " + (env.KPI_CHANNEL ? "set" : "NOT SET, the KPI report comes to Chichi's channel") + ", refund Google Sheet log " + (env.REFUND_LOG_URL ? "connected" : "NOT CONNECTED") + ", PDF file check " + (env.GH_REPO && env.GH_TOKEN ? "ready" : "NOT SET (needs GH_REPO and GH_TOKEN)") + ", chargeback email " + (env.CB_MODE === "live" ? "LIVE" : "dry run") + ", overtime " + (Number(env.OT_TICKETS_PER_HOUR) || 18) + " tickets per hour, rejected-orders list " + (env.REJECTED_LIST === "off" ? "off" : "on") + ", Notion required fields: " + (env.NOTION_REQUIRED === undefined ? "the default seven" : env.NOTION_REQUIRED),
          "Say status: shows each CS person their points toward the shift goal and tickets left (calls channel: " + (String(env.CALL_CHANNELS || env.CALL_CHANNEL || "") ? "set" : "NOT SET") + ")",
          "Rejected orders forwarded to the designers: " + (env.AUTO_REJECT_FORWARD === "off" ? "OFF (AUTO_REJECT_FORWARD = off)" : env.FORWARD_CHANNEL ? "on" : "NOT SET, FORWARD_CHANNEL is missing"),
          "Designers: Chrissy tags ONE per order (Kevin in the morning, Carlo in the afternoon, Kurt at night, even on days off). CS shifts: AM, PM, Night (Warren, AJ, Jesh and Katty)",
          "Ticket check page: /ticket-test?key=...&id=TICKETNUMBER"
        ].join("\n"));
      }
      if (u.pathname === "/ticket-test") {
        const id = (u.searchParams.get("id") || "").replace(/\D/g, "");
        if (!id) return new Response("Add the ticket number, like this: /ticket-test?key=YOURKEY&id=945072");
        const t = await getTicket(env, id);
        const a = analyze(t);
        const ai = t.msgs.filter(isAI_);
        return new Response([
          "Ticket " + id + " (" + t.status + ")",
          "Messages received: " + t.dbg.first + " the first time, " + t.dbg.extra + " more added from the newest page (" + (t.dbg.fetchedMore ? "the list looked cut off, so the newest page was fetched" : "the list looked complete") + ")",
          "Total now: " + t.msgs.length + " | newest message: " + t.dbg.newest + " | ticket last activity: " + (t.dbg.lastActivity || "(not given)"),
          "Chrissy replies found: " + ai.length + " | her latest is newer than the customer's latest: " + a.replyNew,
          "Message types in this ticket (0 = customer, 1 = outgoing, 2 = activity): " + JSON.stringify(t.msgs.reduce((c, m) => { c[m.message_type] = (c[m.message_type] || 0) + 1; return c; }, {})),
          "Outgoing messages and how Commslayer labels their sender (message_type | private | sender | counted as Chrissy?):",
          ...t.msgs.filter(m => kind(m) === "outgoing").slice(-6).map(m => "  " + [m.message_type, m.private ? "private" : "public", JSON.stringify(m.sender || (m.sender_type ? { sender_type: m.sender_type } : null)).slice(0, 110), isAI_(m) ? "YES" : "no"].join(" | ")),
          "A message has these fields: " + Object.keys(t.msgs.find(m => kind(m) === "outgoing") || t.msgs[0] || {}).join(", "),
          "Customer's latest message: " + (a.custLast || "(none)").slice(0, 160),
          "Chrissy's latest reply: " + (a.reply || "(none newer than the customer's message)").slice(0, 300)
        ].join("\n"));
      }
      if (u.pathname === "/cltest") {
        const q = u.searchParams.get("q") || "";
        const base = env.CL_BASE || "https://app.commslayer.com/api/integration/v1";
        const get = async (path) => {
          const r = await fetch(base + path, { headers: { Authorization: "Bearer " + env.COMMSLAYER_TOKEN, Accept: "application/json" } });
          let j = {}; try { j = await r.json(); } catch (e) { /* not json */ }
          const arr = Array.isArray(j.data) ? j.data : (Array.isArray(j.conversations) ? j.conversations : []);
          return { status: r.status, n: arr.length, ids: arr.slice(0, 8).map(c => c.display_id || c.id) };
        };
        const eq = encodeURIComponent(q);
        const plain = await get("/conversations?page%5Blimit%5D=8");
        const rows = [["no search (normal list)", plain]];
        for (const p of ["q", "search", "query"]) rows.push(["?" + p + "=" + q, await get(`/conversations?${p}=${eq}&page%5Blimit%5D=8`)]);
        const same = JSON.stringify(plain.ids);
        return new Response(rows.map(([l, r]) => `${l.padEnd(26)} status ${r.status}, ${r.n} results: ${r.ids.join(", ")}` +
          (l.startsWith("?") ? (JSON.stringify(r.ids) === same ? "   <- SAME as the normal list: the search was ignored" : "   <- DIFFERENT: it filtered") : "")).join("\n"));
      }
      if (u.pathname === "/loox-probe") {
        const t = await getTicket(env, u.searchParams.get("id") || "941830");
        const id = t.id, out = [];
        const now = async () => {
          try {
            const c = await clFetch(env, `/conversations/${id}`, {});
            const r = c.data || c.payload || c;
            return "labels: [" + (r.labels || []).map(l => (typeof l === "string" ? l : l.title)).join(", ") + "] status: " + r.status;
          } catch (e) { return "could not read: " + e.message.slice(0, 80); }
        };
        const tries = [
          ["PATCH", `/conversations/${id}`, { labels: ["review-reply"] }],
          ["PUT", `/conversations/${id}`, { labels: ["review-reply"] }],
          ["PATCH", `/conversations/${id}`, { conversation: { labels: ["review-reply"] } }],
          ["PUT", `/conversations/${id}/labels`, { labels: ["review-reply"] }],
          ["POST", `/conversations/${id}/add_label`, { label: "review-reply" }],
          ["POST", `/conversations/${id}/labels`, { label: "review-reply" }],
          ["PATCH", `/conversations/${id}`, { status: "open" }],
          ["POST", `/conversations/${id}/toggle_status`, { status: "open" }],
          ["POST", `/conversations/${id}/status`, { status: "open" }]
        ];
        out.push("Start: " + await now());
        for (const [m, p, b] of tries) {
          let res;
          try { await clFetch(env, p, { method: m, body: JSON.stringify(b) }); res = "accepted"; } catch (e) { res = e.message.slice(0, 90); }
          out.push(`${m} ${p.replace(String(id), "ID")} ${JSON.stringify(b)}\n   -> ${res}\n   after: ${await now()}`);
        }
        return new Response(out.join("\n"));
      }
      if (u.pathname === "/loox-status") {
        let open = [];
        try { open = await looxOpenItems_(env); } catch (e) { /* shown as 0 */ }
        return new Response("Still awaiting reply (last 7 days, read from Slack): " + open.length +
          "\nLast check: " + ((await env.KV.get("lastLooxRun")) || "never") +
          "\nLast problem: " + ((await env.KV.get("lastLooxError")) || "none") +
          "\nSend format in use: " + ((await env.KV.get("looxShape")) || "not set yet"));
      }
      if (u.pathname === "/attach-test") {
        const tk = String(u.searchParams.get("ticket") || "").replace(/\D/g, "");
        if (!tk) return new Response("Add &ticket=TICKET_NUMBER to the address. Use a ticket where an agents-only private note is fine (the customer sees nothing).\nOptional: &kb=2000 sets the file size in KB (default 1000, up to 9000).");
        const kb = Math.min(9000, Math.max(1, Number(u.searchParams.get("kb") || 1000)));
        const t = await getTicket(env, tk);
        const first = ATTACH_METHODS.includes(env.ATTACH_METHOD) ? env.ATTACH_METHOD : "nested_brackets";
        const order = [first, ...ATTACH_METHODS.filter(m => m !== first)];
        const lines = []; let worked = "";
        for (let i = 0; i < order.length && !worked; i += 1) {
          const m = order[i], size = i === 0 ? kb : 2;   // the first way is tried at the size you asked for, the others with a tiny file
          const bytes = new Uint8Array(size * 1024); bytes.set(new TextEncoder().encode("%PDF-1.4\n% attachment test from Escalation Triage\n"));
          const t1 = Date.now();
          let said = null, err = "", raw = "";
          try { const res = await sendReply(env, t.id, "Attachment test (" + m + ", " + size + " KB) from the Escalation Triage tool. Agents only, please ignore.", true, [{ filename: "attach-test.pdf", content_type: "application/pdf", bytes }], m); said = countAtt_(res); raw = JSON.stringify(res).slice(0, 300); }
          catch (e) { err = e.message; }
          const ms = Date.now() - t1;
          lines.push("- way \"" + m + "\", " + size + " KB: " + (err ? "ERROR: " + err.slice(0, 160) : (said === null ? "Commslayer did not say how many files" : said + " attachment(s) on the note") + " (took " + ms + " ms)"));
          if (!err && (said || 0) > 0) worked = m;
          else if (!err && i === 0) lines.push("  Commslayer's answer: " + raw);
        }
        const on = env.ATTACH === "on";
        const head = worked
          ? (worked === first && (env.ATTACH_METHOD === worked || (!env.ATTACH_METHOD && worked === "nested_brackets"))
              ? "ATTACHMENTS WORK with the way \"" + worked + "\" at " + kb + " KB. " + (on ? "Attaching is switched ON, so the team can use it." : "Now add ATTACH = on in Cloudflare, then Deploy.")
              : "ATTACHMENTS WORK, but with the way \"" + worked + "\". Add TWO settings in Cloudflare: ATTACH = on and ATTACH_METHOD = " + worked + ", then Deploy. Then run this page again to check.")
          : "NOT CONFIRMED. Do NOT switch attaching on. Send me this whole page.";
        return new Response([head, "", "Ticket #" + tk + ", agents-only notes (the customer sees nothing). One test note was added for each way that was tried:", ...lines].join("\n"));
      }
      if (u.pathname === "/loox-run") return new Response("Posted " + await looxCheck_(env) + " review(s) to Slack.");
      if (u.pathname === "/loox-hook") {
        // a Commslayer custom action (Chrissy) can send a review here. Nothing is saved. If the review is already in Slack, the context is added to its thread.
        if (!env.LOOX_CHANNEL) return new Response("LOOX_CHANNEL is not set.", { status: 500 });
        let b = {};
        try { b = await req.json(); } catch (e) { b = Object.fromEntries(u.searchParams); }
        const rating = Math.round(Number(b.rating || 0));
        const tid = String(b.ticket || b.display_id || "").replace(/\D/g, "");
        if (!(rating >= 1 && rating <= 5) || !tid) return new Response("rating (1 to 5) and ticket are required.", { status: 400 });
        const context = String(b.context || "").trim();
        const posted = await looxPosted_(env);
        if (posted.has(tid)) {
          if (context) await slack(env, "chat.postMessage", { channel: env.LOOX_CHANNEL, thread_ts: posted.get(tid), unfurl_links: false, text: ":brain: *Chrissy's context:* " + context.slice(0, 2500) }, true);
          return new Response("This review was already in Slack. " + (context ? "The context was added in its thread." : ""));
        }
        let convId = Number(b.conversation_id || 0);
        if (!convId) { const cc = await clFetch(env, `/conversations/${tid}?id_type=display_id`, {}); convId = Number(((cc.data || cc).id) || 0); }
        if (!convId) return new Response("I could not find that ticket in Commslayer.", { status: 404 });
        await looxPost_(env, { rating, name: String(b.reviewer_name || b.name || ""), email: String(b.reviewer_email || b.email || ""), product: String(b.product || ""),
          text: String(b.review_text || b.text || "").trim(), link: String(b.link || ""), displayId: tid, convId, context });
        return new Response("Posted to Slack.");
      }
      if (u.pathname === "/loox-test") {
        const to = u.searchParams.get("to");
        try {
          if (!to) return new Response("Add &to=your@email.com (sends a test reply to that address).");
          const r = await createLooxEmail_(env, { email: to, name: "Test", subject: "Test reply (Loox tool)", text: "This is a test of the review reply tool. Please ignore it.", rating: 5, tid: 941784 });
          return new Response("Sent. Commslayer said: " + JSON.stringify(r).slice(0, 400));
        } catch (e) { return new Response("Failed: " + e.message); }
      }
      if (u.pathname === "/coverage") {
        const hh = await slack(env, "conversations.history", { channel: env.WATCH_CHANNEL, oldest: String(Date.now() / 1000 - 6 * 3600), limit: "100" });
        const rows = []; let n = 0, missing = 0;
        for (const m of hh.messages || []) {
          const al = [m.text || "", ...(m.attachments || []).map(a => a.text || a.fallback || "")].join("\n");
          if (!alertLooksLikeOne_(m, al)) continue;
          n++;
          if (n > 40) { rows.push("... more alerts not shown (the page checks the newest 40)"); break; }
          const age = Math.round((Date.now() / 1000 - Number(m.ts)) / 60);
          const ticked = (m.reactions || []).some(r => ["white_check_mark", "heavy_check_mark"].includes(r.name));
          const noted = await alreadyNoted_(env, m);
          const isRep = !noted && personOf_(al) && !THREAT.test(al) && !!repeatRoot_(hh.messages, m, personOf_(al));
          const state = noted ? (ticked ? "has its note (ticked)" : "has its note") : isRep ? "repeat within 1h (quiet by design)" : age < noteWaitMin_(env) ? "waiting" : "NO NOTE YET";
          if (state === "NO NOTE YET") missing++;
          rows.push(String(age).padStart(4) + " min | " + state.padEnd(34) + " | " + (typeOf_(al) || "?") + " | ticket " + ((al.match(/conversations\/(\d+)/) || [])[1] || "?") + " | replies " + (m.reply_count || 0));
        }
        return new Response("Alerts in the last 6 hours: " + n + "   without a note yet: " + missing + "\nLast error: " + ((await env.KV.get("lastError")) || "none") + "\n\n" + rows.join("\n"));
      }
      if (u.pathname === "/notion-test") {
        try {
          const sc = await notionSchema_(env, true);
          const ok = sc.props.filter(p => NOTION_TYPES.indexOf(p.type) !== -1), skipped = sc.props.filter(p => NOTION_TYPES.indexOf(p.type) === -1);
          return new Response("Connected to the Notion database" + (sc.title ? ' "' + sc.title + '"' : "") + ".\n\nFields the Slack form will show:\n" +
            ok.map(p => " - " + p.name + " (" + p.type + (p.options && p.options.length ? ": " + p.options.slice(0, 8).join(", ") : "") + ")").join("\n") +
            "\n\nFields left out (Slack cannot fill these in): " + (skipped.map(p => p.name + " (" + p.type + ")").join(", ") || "none"));
        } catch (e) { return new Response("Notion problem: " + e.message); }
      }
      if (u.pathname === "/designers") {
        const s = u.searchParams.get("state");
        if (s === "off" || s === "on") { await env.KV.put("designerFwd", s); }
        return new Response("Automatic posts to the designers' channel are " + (((await env.KV.get("designerFwd")) === "off") ? "OFF" : "ON"));
      }
      if (u.pathname === "/run") return new Response(await run(env, true));
      if (u.pathname === "/ticket") {
        const t = await getTicket(env, u.searchParams.get("id"));
        return new Response(JSON.stringify({ id: t.id, status: t.status, count: t.msgs.length, sample: t.msgs.slice(0, 3) }, null, 2));
      }
      if (u.pathname === "/test-send") {
        const t = await getTicket(env, u.searchParams.get("id"));
        const r = await sendReply(env, t.id, "Test note from the triage tool. Please ignore.", true);
        return new Response("Private note sent:\n" + JSON.stringify(r).slice(0, 500));
      }
    } catch (e) { return new Response("Error: " + e.message); }
    return new Response("use /pause, /resume, /status, /whoami, /debug, /run, /ticket?id=, or /test-send?id= with &key=");
  }
};

async function slackOk(env, req, raw) {
  const ts = req.headers.get("x-slack-request-timestamp");
  const sig = req.headers.get("x-slack-signature");
  if (!ts || !sig || Math.abs(Date.now() / 1000 - Number(ts)) > 300) return false;
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(env.SLACK_SIGNING_SECRET),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = await crypto.subtle.sign("HMAC", key, enc.encode(`v0:${ts}:${raw}`));
  const hex = [...new Uint8Array(mac)].map(b => b.toString(16).padStart(2, "0")).join("");
  return `v0=${hex}` === sig;
}

async function reply(url, text) {
  await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ replace_original: false, response_type: "ephemeral", text }) });
}

function allowedList(env) {
  const l = (env.ALLOWED_USERS || "").split(",").map(s => s.trim()).filter(Boolean);
  if (l.indexOf(PEOPLE.chichi) === -1) l.push(PEOPLE.chichi);                       // Chichi can always use the app
  return l;
}

// ===== Designer tools: clarify with CS, and PDF file check =====

function canClarify_(env, user) {
  const cs = allowedList(env).includes(user);
  const designers = (typeof DESIGNERS !== "undefined") ? Object.values(DESIGNERS) : [];
  return cs || designers.includes(user);
}

// ===== "status": a personal progress check toward the shift goal (same scoring as the CS scorecard) =====
const SC_BENCH = 84, SC_MIN_PER_POINT = 5, SC_DAY = 86400000, SC_PH = 8 * 3600000, SC_CALL_WINDOW = 3600000;
const SC_ROSTER = [
  { id: "U0A1L2RNFK9", name: "Warren", shift: "am",    off: [6], leave: ["2026-11-11", "2026-12-20"] },
  { id: "U0A29Q3EF0D", name: "AJ",     shift: "pm",    off: [1], leave: ["2026-11-01", "2026-12-31"] },
  { id: "U09KC2PTF5W", name: "Jesh",   shift: "night", off: [0], leave: [] },
  { id: "U09CHNXESG2", name: "Katty",  shift: "night", off: [2], leave: ["2026-11-09", "2026-12-24"] }
];
const SC_SHIFTS = [
  { key: "am",    label: "AM shift (6 AM to 2 PM)",     from: 6,  to: 14 },
  { key: "pm",    label: "PM shift (2 PM to 10 PM)",    from: 14, to: 22 },
  { key: "night", label: "Night shift (10 PM to 6 AM)", from: 22, to: 30 }
];
function scShiftAt_(ms) {
  const ph = ms + SC_PH, dayStart = Math.floor(ph / SC_DAY) * SC_DAY, h = (ph - dayStart) / 3600000;
  let startDay = dayStart, sh = h < 14 ? SC_SHIFTS[0] : h < 22 ? SC_SHIFTS[1] : SC_SHIFTS[2];
  if (h < 6) { startDay = dayStart - SC_DAY; sh = SC_SHIFTS[2]; }
  const d = new Date(startDay);
  return { key: sh.key, label: sh.label, start: startDay + sh.from * 3600000 - SC_PH, end: startDay + sh.to * 3600000 - SC_PH, dow: d.getUTCDay(), date: d.toISOString().slice(0, 10) };
}
const scAgentsOn_ = shift => SC_ROSTER.filter(p => p.shift === shift.key && p.off.indexOf(shift.dow) === -1 && p.leave.indexOf(shift.date) === -1);
const SC_TICKS = ["white_check_mark", "heavy_check_mark", "ballot_box_with_check"];
function scTickers_(a) { const out = []; ((a.msg && a.msg.reactions) || []).forEach(r => { if (SC_TICKS.indexOf(r.name) !== -1) (r.users || []).forEach(u => { if (out.indexOf(u) === -1) out.push(u); }); }); return out; }
const scKey_ = a => String((a.isCall && a.phone) ? a.phone : (a.email || a.name || "")).toLowerCase().trim();
function scParse_(m, channel) {
  if (m.thread_ts && m.thread_ts !== m.ts) return null;
  if (/^\s*SAVE ATTEMPT/i.test(String(m.text || ""))) return null;          // Chichi's save-attempt alerts are not team escalations
  const t = [m.text || "", ...(m.attachments || []).map(a => (a.text || "") + " " + (a.fallback || "")), JSON.stringify(m.blocks || [])].join("\n");
  const chrissy = /NEW SPECIALIST REQUEST|CALL ESCALATION/i.test(t.slice(0, 400));
  const flow = !chrissy && ["Address Issue Detected", "Duplicate Order Detected", "Fraud Risk Detected", "Byteex", "upsell"].some(p => t.toLowerCase().indexOf(p.toLowerCase()) !== -1);
  if (!chrissy && !flow) return null;
  const isCall = /CALL ESCALATION/i.test(t.slice(0, 400));
  const type = chrissy ? ((t.match(/NEW SPECIALIST REQUEST\s*[\u2014\u2013-]+\s*([a-z0-9_]+)/i) || [])[1] || (isCall ? ((t.match(/CALL ESCALATION\*[^\n*]*\*([a-z0-9_]+)\*/i) || [])[1] || "call_escalation") : "specialist_request")) : "flowbot_alert";
  const emailM = t.match(/mailto:([^|>\s"\\]+)/) || t.match(/[\w.+-]+@[\w-]+\.[\w.-]+/);
  const email = emailM ? (emailM[1] || emailM[0]) : "";
  const nameM = chrissy ? t.match(/(?:Customer|Caller):\*?\s*\*?([^\n*<\\"]+)/i) : null;
  let phone = isCall ? ((t.match(/Call back on:\*?\s*\*?([^\n*<\\"]+)/i) || [])[1] || "").replace(/\D/g, "") : "";
  if (phone.length === 11 && phone.charAt(0) === "1") phone = phone.slice(1);
  return { ts: m.ts, ms: Number(m.ts) * 1000, msg: m, channel, source: chrissy ? "Chrissy" : "FlowBot", type, email, isCall, phone, name: nameM ? nameM[1].trim() : email };
}
function scScore_(alerts, history, ownerIds) {
  const sorted = alerts.slice().sort((x, y) => x.ms - y.ms);
  const clusterOf = {}, curBy = {};
  sorted.filter(a => a.isCall).forEach(a => {
    const k = scKey_(a) || a.ts; let c = curBy[k];
    if (!c || a.ms - c.first.ms > SC_CALL_WINDOW) c = curBy[k] = { first: a, members: [] };
    c.members.push(a); clusterOf[a.ts] = c;
  });
  const units = sorted.filter(a => !a.isCall || clusterOf[a.ts].first === a).map(a => ({ a, members: a.isCall ? clusterOf[a.ts].members : [a] }));
  const repeatsOf = u => { const k = scKey_(u.a); if (!k || u.a.source === "FlowBot") return []; return history.filter(b => b.source !== "FlowBot" && b.ms < u.a.ms && u.a.ms - b.ms <= 7 * SC_DAY && b.type === u.a.type && scKey_(b) === k && u.members.indexOf(b) === -1); };
  const seq = {}, pool = {}, who = {}, left = [];
  let byOthers = 0, remainingPts = 0;
  units.forEach(u => {
    const p = scTickers_(u.members[0]).filter(x => ownerIds.indexOf(x) !== -1).find(x => u.members.every(m => scTickers_(m).indexOf(x) !== -1));
    const rep = repeatsOf(u), poolKey = scKey_(u.a) || u.a.ts, pn = pool[poolKey] = (pool[poolKey] || 0) + 1;
    let potential = u.a.source === "FlowBot" ? 0.5 : (pn === 1 ? 1 : pn <= 3 ? 0.5 : 0);
    if (rep.length && potential > 0.5) potential = 0.5;
    if (!p) {
      const missing = u.members.filter(m => scTickers_(m).length === 0);
      if (missing.length) missing.forEach(m => left.push(m)); else byOthers += u.members.length;
      remainingPts += potential; return;
    }
    const w = who[p] = who[p] || { points: 0, count: 0 };
    let pts;
    if (u.a.source === "FlowBot") pts = 0.5;
    else {
      const key = p + "|" + poolKey, n = seq[key] = (seq[key] || 0) + 1;
      pts = n === 1 ? 1 : n <= 3 ? 0.5 : 0;
      if (rep.length) { if (rep.some(b => scTickers_(b)[0] === p)) pts = 0; else if (pts > 0.5) pts = 0.5; }
    }
    w.points += pts; w.count += u.members.length;
  });
  return { who, left, byOthers, total: sorted.length, remainingPts };
}
// reads the escalation channel and the call channel(s) for the window; stops early rather than run out of Cloudflare calls
async function scFetch_(env, fromMs, toMs) {
  const chans = [env.WATCH_CHANNEL].concat(String(env.CALL_CHANNELS || env.CALL_CHANNEL || "").split(",").map(x => x.trim()).filter(Boolean)).filter(Boolean);
  const out = []; let calls = 0, truncated = false, callError = "";
  for (let i = 0; i < chans.length; i++) {
    let cursor = "";
    try {
      do {
        if (calls >= 34) { truncated = true; break; }
        const p = { channel: chans[i], oldest: String(fromMs / 1000), latest: String(toMs / 1000), limit: "200", inclusive: "true" };
        if (cursor) p.cursor = cursor;
        const h = await slack(env, "conversations.history", p); calls++;
        (h.messages || []).forEach(m => { const a = scParse_(m, chans[i]); if (a) out.push(a); });
        cursor = (h.response_metadata && h.response_metadata.next_cursor) || "";
      } while (cursor);
    } catch (e) { if (i === 0) throw e; callError = String(e && e.message ? e.message : e); }
  }
  return { alerts: out, truncated, callError, callChannelSet: chans.length > 1 };
}
const scPts_ = n => (Math.round(n * 10) / 10).toString();
const scPt_ = n => scPts_(n) + (Math.round(n * 10) / 10 === 1 ? " point" : " points");
const scMins_ = pts => { const m = Math.round(pts * SC_MIN_PER_POINT); return m + " min" + (m >= 60 ? " (" + (Math.round(m / 6) / 10) + " h)" : ""); };
const scClock_ = ms => { const d = new Date(ms + SC_PH); let h = d.getUTCHours(); const ap = h >= 12 ? "PM" : "AM"; h = h % 12 || 12; return h + ":" + String(d.getUTCMinutes()).padStart(2, "0") + " " + ap; };

function statusText_(person, shift, res, now, extra) {
  const live = now >= shift.start && now < shift.end, end = Math.min(now, shift.end);
  const lines = [];
  const hoursLeft = live ? (shift.end - now) / 3600000 : 0;
  const hm = h => Math.floor(h) + "h " + Math.round((h - Math.floor(h)) * 60) + "m";
  if (person) {
    const w = res.who[person.id] || { points: 0, count: 0 };
    const toGo = Math.max(0, SC_BENCH - w.points), over = Math.max(0, w.points - SC_BENCH), left = res.left.length;
    const sharers = scAgentsOn_(shift).length > 1;
    lines.push("*Your status, " + shift.label + (live ? ", at " + scClock_(end) : " (ended)") + "*");
    if (!live) lines.push("_That was your most recent shift. You are not on shift right now._");
    lines.push("Points: *" + scPts_(w.points) + "* of " + SC_BENCH + " (" + Math.round(100 * w.points / SC_BENCH) + "%) | " + w.count + " escalation" + (w.count === 1 ? "" : "s") + " ticked by you");
    if (over > 0) lines.push(":tada: You have passed the goal. Overtime so far: *" + scPts_(over) + " points = " + scMins_(over) + "*");
    else lines.push("*" + scPt_(toGo) + " to go* to reach the goal" + (live && hoursLeft > 0 ? ". About " + scPts_(toGo / hoursLeft) + " points an hour over the " + hm(hoursLeft) + " left." : "."));
    lines.push("*" + left + " ticket" + (left === 1 ? "" : "s") + " still to close* from this shift" + (sharers ? " (shared with the others on shift)" : "") + ", worth about " + scPt_(res.remainingPts) + ".");
    if (left > 0 && !sharers) {
      const potential = w.points + res.remainingPts, potOver = Math.max(0, potential - SC_BENCH);
      lines.push("Close them all and you reach about " + scPts_(potential) + " points" + (potOver > 0 ? ", which is *" + scPts_(potOver) + " overtime points = " + scMins_(potOver) + "*." : ", still " + scPt_(SC_BENCH - potential) + " short of the goal, so more tickets will need to come in."));
    } else if (left > 0) lines.push("If all of them are closed the shift adds about " + scPt_(res.remainingPts) + ".");
    else lines.push("Nothing is waiting from this shift. Keep an eye on new escalations as they arrive.");
  } else {
    lines.push("*Shift status, " + shift.label + (live ? ", at " + scClock_(end) : " (ended)") + "*");
    scAgentsOn_(shift).forEach(p => { const w = res.who[p.id] || { points: 0, count: 0 }; lines.push(p.name + ": *" + scPts_(w.points) + "* of " + SC_BENCH + " (" + Math.round(100 * w.points / SC_BENCH) + "%) | " + w.count + " ticked"); });
    lines.push("*" + res.left.length + " ticket" + (res.left.length === 1 ? "" : "s") + " still to close* from this shift, worth about " + scPt_(res.remainingPts) + ".");
  }
  if (res.byOthers) lines.push(res.byOthers + " escalation" + (res.byOthers === 1 ? " was" : "s were") + " cleared by someone not scheduled on this shift, so " + (res.byOthers === 1 ? "it does" : "they do") + " not count for the owners.");
  if (extra.callsOff) lines.push("_Phone calls go to Chichi's channel, so they are not part of the team's points._");
  else if (!extra.callChannelSet) lines.push(":warning: Calls are not counted here yet: no call channel is set.");
  else if (extra.callError) lines.push(":warning: The call channel could not be read, so calls are missing: " + extra.callError);
  if (extra.truncated) lines.push(":warning: There were too many alerts to read in full, so repeated issues may be undercounted.");
  lines.push("_A live estimate from the green checks so far. The scorecard every 4 hours is the official count._");
  return lines.join("\n");
}

async function handleStatus_(env, e, alreadyChecked) {
  if (env.STATUS_COMMAND === "off") return;
  if (!alreadyChecked) {                                     // a mention was already de-duplicated by the caller
    if (await env.KV.get("ev:" + e.ts)) return;
    await kvSafe_(() => env.KV.put("ev:" + e.ts, "1", { expirationTtl: 3600 }));
  }
  const reply = text => slack(env, "chat.postEphemeral", Object.assign({ channel: e.channel, user: e.user, text }, e.thread_ts ? { thread_ts: e.thread_ts } : {}), true);
  try {
    const now = Date.now();
    const person = SC_ROSTER.find(p => p.id === e.user) || null;
    let shift = scShiftAt_(now);
    if (person && !(shift.key === person.shift && scAgentsOn_(shift).some(p => p.id === person.id))) {
      let t = now;                                           // not on shift now: show their most recent shift
      for (let i = 0; i < 9; i++) { const sh = scShiftAt_(t); if (sh.key === person.shift && scAgentsOn_(sh).some(p => p.id === person.id)) { shift = sh; break; } t = sh.start - 1; }
    }
    const end = Math.min(now, shift.end);
    const got = await scFetch_(env, shift.start - 7 * SC_DAY, end);
    const inShift = got.alerts.filter(a => a.ms >= shift.start && a.ms < end), hist = got.alerts.filter(a => a.ms < shift.start);
    const res = scScore_(inShift, hist, scAgentsOn_(shift).map(p => p.id));
    got.callsOff = env.CALLS_IN_SCORECARD === "off";
    await reply(statusText_(person, shift, res, now, got));
  } catch (err) { await reply("I could not work out your status just now: " + (err && err.message ? err.message : err)); }
}


// ===== Shift batches: each shift the app hands the team its escalations, one customer each, oldest first =====
// BATCH_MODE: off (default) | dry (only a preview in Chichi's channel) | live. BATCH_START: ISO date, nothing older is considered.
const BATCH_PER_PERSON = 85;
const manualGoal_ = q => Math.max(1, Number(q && q.goal) || BATCH_PER_PERSON);          // a batch Chichi hands out by hand is still scored out of the usual size
// Chichi's own messages (summaries, 24-hour lists, overtime requests, the rejected list). ADMIN_CHANNEL = a channel ID, or "dm" (the default: a direct message to Chichi). The save-attempt channel stays clean.
const adminCh_ = env => env.ADMIN_CHANNEL && env.ADMIN_CHANNEL !== "dm" ? env.ADMIN_CHANNEL : PEOPLE.chichi;
async function adminPost_(env, body) {
  const ch = adminCh_(env);
  try { return await slack(env, "chat.postMessage", Object.assign({}, body, { channel: ch }), true); }
  catch (e) { if (env.SAVE_CHANNEL && ch !== env.SAVE_CHANNEL) return await slack(env, "chat.postMessage", Object.assign({}, body, { channel: env.SAVE_CHANNEL }), true); throw e; }   // a failed DM never loses the message
}
function compactAlert_(t) { return String(t).replace(/^\s*SAVE ATTEMPT/i, "NEW SPECIALIST REQUEST").split("\n").filter(l => l.trim() && !/^(Rejected in Byteex|Repeat issue):\s*(no|none|n\/a)?\s*$/i.test(l.trim())).join("\n"); }
const BATCH_EASY = /^(save_attempt_1|save_attempt_2|save_customer_asked_for_deal|save_offer_accepted|boost_info_question|fyi_order_status|fyi_shipping_question|fyi_product_question|fyi_reorder_inquiry|fyi_review_or_positive|fyi_discount_code|fyi_payment_question|fyi_other_channel_enquiry|fyi_other_brand_enquiry|fyi_general_privacy_question|fyi_address_change|fyi_address_change_after_dispatch|fyi_delivery_deadline|save_other|prospective_customer_illustration_query|preorder_preview_explained|confirmed_customization_before_order)$/;
const BATCH_URGENT = /^(fyi_legal_threat|fyi_non_consensual_image_use|fyi_data_deletion_request|fyi_data_access_request|fyi_manager_request|fyi_memorial_request|fyi_accessibility_request|addon_removal_stopped)$/;
let _batchBot = "";
async function batchBotId_(env) { if (!_batchBot) { const r = await slack(env, "auth.test", {}); _batchBot = r.user_id || ""; } return _batchBot; }
const batchLink_ = (ch, ts) => WORKSPACE + "/archives/" + ch + "/p" + String(ts).replace(".", "");

function batchParse_(m, botId) {
  const t = String(m.text || "");
  if (!/(SAVE ATTEMPT|NEW SPECIALIST REQUEST|CALL ESCALATION)/i.test(t.slice(0, 400))) return null;      // FlowBot and anything else: not an escalation
  if (m.thread_ts && m.thread_ts !== m.ts) return null;
  const isCall = /CALL ESCALATION/i.test(t.slice(0, 400)), type = typeOf_(t);
  const name = ((t.match(/(?:Customer|Caller):\*?\s*\*?([^\n*<]+)/i) || [])[1] || "").trim();
  const emailM = t.match(/mailto:([^|>\s"]+)/) || t.match(/[\w.+-]+@[\w-]+\.[\w.-]+/);
  const key = String(((emailM && (emailM[1] || emailM[0])) || name || m.ts)).toLowerCase();
  const rx = m.reactions || [];
  const human = rx.some(r => SC_TICKS.indexOf(r.name) !== -1 && (r.users || []).some(u => u !== botId));
  const released = rx.some(r => r.name === "outbox_tray");
  const needs = !isCall && (!BATCH_EASY.test(type) || /ACTION NEEDED|URGENT/.test(t.slice(0, 900)));
  const urgent = BATCH_URGENT.test(type) || /URGENT/.test(t.slice(0, 900));
  return { ts: m.ts, ms: Number(m.ts) * 1000, text: t, type, name, key, isCall, human, released, needs, urgent };
}


async function batchCandidates_(env, now) {
  const botId = await batchBotId_(env), lookDays = Math.min(30, Number(env.BATCH_LOOKBACK_DAYS) || 14), startMs = env.BATCH_START ? Math.max(Date.parse(env.BATCH_START), now - lookDays * 86400000) : now - lookDays * 86400000;      // every alert not yet marked, no start date needed
  const msgs = []; let cursor = "", calls = 0;
  do { const p = { channel: env.SAVE_CHANNEL, oldest: String(startMs / 1000), latest: String(now / 1000), limit: "200", inclusive: "true" }; if (cursor) p.cursor = cursor;
    const h = await slack(env, "conversations.history", p); calls++; msgs.push(...(h.messages || [])); cursor = (h.response_metadata && h.response_metadata.next_cursor) || ""; } while (cursor && calls < 40);                // building only reads, so it can use many calls
  const items = msgs.map(m => batchParse_(m, botId)).filter(Boolean).sort((a, b) => a.ms - b.ms);
  let reserved = []; try { reserved = JSON.parse((await env.KV.get("bres")) || "[]"); } catch (e) { reserved = []; }
  const st = { easy: 0, calls: 0, released: 0, handled: 0 }, groups = {}, egroups = {};
  items.forEach(a => {
    if (a.isCall) { st.calls++; return; }
    if (a.released || reserved.indexOf(a.ts) !== -1) { st.released++; return; }
    if (a.human) { st.handled++; return; }
    if (!a.needs) { st.easy++; (egroups[a.key] = egroups[a.key] || []).push(a); return; }
    (groups[a.key] = groups[a.key] || []).push(a);
  });
  const shape = (g, k, urgent) => ({ ts: g[0].ts, text: g[0].text.slice(0, 2400), name: g[0].name, type: g[0].type, key: k, urgent, att: g.slice(1).map(x => x.ts) });
  const cand = Object.keys(groups).map(k => shape(groups[k], k, groups[k].some(x => x.urgent)));
  cand.sort((a, b) => (b.urgent - a.urgent) || (Number(a.ts) - Number(b.ts)));
  // easy ones (a customer who already has a needs-a-person alert is not repeated here): used only to fill a batch up to its size
  const easy = Object.keys(egroups).filter(k => !groups[k]).map(k => shape(egroups[k], k, false)).sort((a, b) => Number(a.ts) - Number(b.ts));
  const oldestMs = msgs.length ? Math.min(...msgs.map(m => Number(m.ts) * 1000)) : now;
  return { cand, easy, st, truncated: !!cursor, oldestMs };
}

// alerts picked for a batch are reserved right away, so a second batch built before the first finishes can never pick the same ones
async function batchReserve_(env, queue) {
  await kvSafe_(async () => { let r = []; try { r = JSON.parse((await env.KV.get("bres")) || "[]"); } catch (e) { r = []; } queue.forEach(it => { r.push(it.ts); (it.att || []).forEach(a => r.push(a)); }); await env.KV.put("bres", JSON.stringify(r.slice(-4000)), { expirationTtl: 5 * 86400 }); });
}
async function batchOpenAdd_(env, key) { await kvSafe_(async () => { let l = []; try { l = JSON.parse((await env.KV.get("bopen")) || "[]"); } catch (e) { l = []; } if (l.indexOf(key) === -1) l.push(key); await env.KV.put("bopen", JSON.stringify(l.slice(-40)), { expirationTtl: 5 * 86400 }); }); }
async function batchOpenDrop_(env, key) { await kvSafe_(async () => { let l = []; try { l = JSON.parse((await env.KV.get("bopen")) || "[]"); } catch (e) { l = []; } await env.KV.put("bopen", JSON.stringify(l.filter(k => k !== key)), { expirationTtl: 5 * 86400 }); }); }
async function batchKeys_(env, now) {
  const sh = scShiftAt_(now), prev = scShiftAt_(sh.start - 1); let keys = ["bq:" + prev.date + ":" + prev.key, "bq:" + sh.date + ":" + sh.key];
  try { keys = keys.concat(JSON.parse((await env.KV.get("bopen")) || "[]")); } catch (e) { /* none */ }
  return keys.filter((k, i) => keys.indexOf(k) === i);
}
// ---- "send this to AJ": Chichi sends a list of alerts (for example the 85 Viktor picked) to one person by hand ----
const SLACK_LINK_RE = /<https?:\/\/[^\/|>\s]+\/archives\/([A-Z0-9]+)\/p(\d{10})(\d{6})(?:\?[^|>]*)?(?:\|([^>]*))?>/g;
const TICKET_LINK_RE = /<?https?:\/\/app\.commslayer\.com\/app\/accounts\/\d+\/conversations\/(\d+)[^\s|>)\]]*(?:\|[^>]*)?>?/;
function ticketEntries_(m) {
  const out = [];
  String(m.text || "").split("\n").forEach(line => {
    const mt = line.match(TICKET_LINK_RE); if (!mt) return;
    const tid = mt[1];
    let body = line.replace(/<https?:\/\/[^>]*>/g, "").replace(/\[[^\]]*\]\([^)]*\)/g, "").replace(/^[\s*\u2022\-\d.]+/, "").replace(/\s+/g, " ").trim();
    const ci = body.indexOf(":"), name = (ci > 0 && ci < 60 ? body.slice(0, ci) : body.slice(0, 40)).trim(), summary = (ci > 0 && ci < 60 ? body.slice(ci + 1) : body).trim();
    out.push({ kind: "ticket", name, summary: summary.slice(0, 300), tid, key: "t" + tid, tss: ["t" + tid] });
  });
  return out;
}
const ticketText_ = en => "*" + (en.name || "Customer") + "*" + (en.summary ? ": " + en.summary : "") + "\n" + (en.tids || [en.tid]).map(t => "https://app.commslayer.com/app/accounts/7099/conversations/" + t).join("\n") + (en.call ? "\nCall: <" + en.call + "|open the call alert>" : "");
function listEntries_(m) {
  const out = [], text = String(m.text || "");
  text.split("\n").forEach(line => {                                          // one line = one customer; several numbered links = several posts of that customer
    const tl = [...line.matchAll(new RegExp(TICKET_LINK_RE.source, "g"))];
    if (tl.length) {                                                          // a ticket link on the line: the line is a ticket (a call link beside it is only shown as extra context)
      const tids = tl.map(x => x[1]).filter((v, i, a) => a.indexOf(v) === i), cl = [...line.matchAll(SLACK_LINK_RE)][0];
      const body = line.replace(/<https?:\/\/[^>]*>/g, "").replace(/\[[^\]]*\]\([^)]*\)/g, "").replace(/^[\s*\u2022\-\d.]+/, "").replace(/[\u00b7\u2022]+/g, " ").replace(/\s+/g, " ").trim();
      const ci = body.indexOf(":"), name = (ci > 0 && ci < 60 ? body.slice(0, ci) : body.slice(0, 40)).trim(), summary = (ci > 0 && ci < 60 ? body.slice(ci + 1) : "").trim();
      out.push({ kind: "ticket", name, summary: summary.slice(0, 300), tid: tids[0], tids, call: cl ? batchLink_(cl[1], cl[2] + "." + cl[3]) : "", key: "t" + tids[0], tss: tids.map(t => "t" + t) });
      return;
    }
    const links = [...line.matchAll(SLACK_LINK_RE)]; if (!links.length) return;
    const before = line.slice(0, links[0].index).replace(/^[\s*\u2022\-\d.]+/, "").replace(/[:\s]+$/, "").trim();
    const label = (links[0][4] || "").trim();
    out.push({ name: (before || (/^\d+$/.test(label) ? "" : label)).slice(0, 60), ch: links[0][1], tss: links.map(x => x[2] + "." + x[3]) });
  });
  if (out.length) return out;
  (m.blocks || []).forEach(b => (b.elements || []).forEach(el => {                  // the same list written with Slack's rich text
    const secs = el.type === "rich_text_list" ? (el.elements || []) : [];
    secs.forEach(sec => {
      const ls = (sec.elements || []).filter(x => x.type === "link" && /\/archives\/[A-Z0-9]+\/p\d{16}/.test(x.url || "")); if (!ls.length) return;
      const mm = x => String(x.url).match(/\/archives\/([A-Z0-9]+)\/p(\d{10})(\d{6})/);
      const first = (sec.elements || []).find(x => x.type === "text" && String(x.text || "").replace(/[:\s]/g, ""));
      const label = String(ls[0].text || "").trim();
      out.push({ name: ((first && first.text.replace(/[:\s]+$/, "").trim()) || (/^\d+$/.test(label) ? "" : label)).slice(0, 60), ch: mm(ls[0])[1], tss: ls.map(x => mm(x)[2] + "." + mm(x)[3]) });
    });
  }));
  return out;
}
async function manualSend_(env, e, n, who) {
  const now = Date.now(), parentTs = e.thread_ts;
  if (!parentTs) return ":warning: Reply in the thread of the first message of the list, then type `@Escalation Triage send 85 to " + who.name.toLowerCase() + "`.";
  if (env.BATCH_MODE !== "live") return ":warning: Batches are not live (BATCH_MODE is " + (env.BATCH_MODE || "off") + "), so nothing would be released to the team. Set BATCH_MODE to live first.";
  const h = await slack(env, "conversations.history", { channel: e.channel, oldest: parentTs, latest: String(Number(parentTs) + 300), limit: "40", inclusive: "true" });
  const msgs = (h.messages || []).slice().sort((a, b) => Number(a.ts) - Number(b.ts)), parent = msgs.find(m => m.ts === parentTs);
  if (!parent) return ":warning: I could not read the first message of that list.";
  const author = parent.user || parent.bot_id || "";
  const same = msgs.filter(m => (m.user || m.bot_id || "") === author && Number(m.ts) >= Number(parentTs) && (!m.thread_ts || m.thread_ts === m.ts));
  let entries = []; same.forEach(m => entries.push(...listEntries_(m)));
  if (!entries.length) return ":warning: I found no alert links in that message and the ones right after it. Reply under the first message of the list.";
  let reserved = []; try { reserved = JSON.parse((await env.KV.get("bres")) || "[]"); } catch (e2) { reserved = []; }
  const seen = new Set(), fresh = [];
  entries.forEach(en => { const key = en.tss.join(","); if (seen.has(key)) return; seen.add(key); if (en.tss.some(t => reserved.indexOf(t) !== -1)) return; fresh.push(en); });
  const alreadySent = entries.length - fresh.length, picked = fresh.slice(0, Math.max(1, Math.min(400, n || fresh.length)));
  if (!picked.length) return ":warning: Nothing left to send in that list: " + alreadySent + " were already sent to someone.";
  if (who.test) {                                                                   // a rehearsal: shows what would go out, in this thread only; nothing is sent, reserved or counted
    const t3 = picked.slice(0, Math.max(1, Math.min(10, n || 3))), lines = [];
    for (let i = 0; i < t3.length; i++) {
      const en = t3[i], ts0 = en.tss.slice().sort((a, b) => Number(a) - Number(b))[0];
      try {
        if (en.kind === "ticket") { lines.push(":outbox_tray: *TEST #" + (i + 1) + " of " + t3.length + " for <@" + who.id + ">*\n" + ticketText_(en)); continue; }
        const hm = await slack(env, "conversations.history", { channel: en.ch, oldest: ts0, latest: ts0, inclusive: "true", limit: "1" });
        const mm = (hm.messages || [])[0]; if (!mm) throw new Error("alert not found");
        lines.push(":outbox_tray: *TEST #" + (i + 1) + " of " + t3.length + " for <@" + who.id + ">*" + (en.tss.length > 1 ? " (" + (en.tss.length - 1) + " repeat alert" + (en.tss.length > 2 ? "s" : "") + " attached)" : "") + "\n" + compactAlert_(String(mm.text || "").slice(0, 900)));
      } catch (err) { lines.push("TEST #" + (i + 1) + ": " + (en.name || ts0) + ": " + (err && err.message ? err.message : err)); }
    }
    return ":test_tube: *Rehearsal, nothing was sent to the team and nothing was marked.* I read " + entries.length + " customers from the list; the first " + t3.length + " would go out like this:\n\n" + lines.join("\n\n");
  }
  const items = picked.map(en => {
    if (en.kind === "ticket") return { key: en.key, ts: en.key, ticket: true, name: en.name, text: ticketText_(en), type: "follow_up", urgent: false, att: [], manual: true };
    const t = en.tss.slice().sort((a, b) => Number(a) - Number(b)); return { key: "m" + t[0], ts: t[0], ch: en.ch, name: en.name, text: "", type: "", urgent: false, att: t.slice(1), manual: true };
  });
  const cur = scShiftAt_(now), sh = cur.key === who.shift ? cur : nextShiftOf_(who, now);
  if (!sh) return ":warning: I could not work out " + who.name + "'s shift.";
  const key = "bq:" + sh.date + ":" + sh.key;
  let q = await batchLoad_(env, key);
  if (!q) q = { carry: {}, mode: "live", label: sh.label, size: 0, owners: [], names: [], paused: [], pausedNames: [], sizes: {}, assign: [], off: [], queue: [], idx: 0, done: false, built: now, easy: 0, topped: 0, needs: 0, calls: 0, handled: 0, notPicked: 0, headerDone: false, posts: [], start: sh.start, end: sh.end, deadline: sh.end + 24 * 3600000, goal: BATCH_PER_PERSON, manual: true };
  if (q.owners.indexOf(who.id) === -1) { q.owners.push(who.id); q.names.push(who.name); }
  q.paused = (q.paused || []).filter(id => id !== who.id); q.pausedNames = (q.pausedNames || []).filter(nm => nm !== who.name);
  q.sizes[who.id] = (q.sizes[who.id] || 0) + items.length; q.size += items.length;
  items.forEach(it => { q.queue.push(it); q.assign.push(who.id); });
  q.done = false; q.manual = true; q.mode = "live";
  await env.KV.put(key, JSON.stringify(q), { expirationTtl: 5 * 86400 });
  await batchOpenAdd_(env, key); await batchReserve_(env, items);
  let wentOut = 0; try { const before = q.idx; await batchProcess_(env, key, q); wentOut = q.idx - before; } catch (err) { /* the next minute's run picks it up */ }   // the first ones go out right now, the rest every minute
  const left = fresh.length - picked.length;
  const kday = new Date(sh.start + SC_PH).toISOString().slice(0, 10), counts = sh.start <= now ? "counts toward " + who.name + "'s *" + repShift_(sh.label) + " today*" : ":warning: " + who.name + " is not on shift now, so this counts toward their *" + repShift_(sh.label) + " that starts " + repWhen_(sh.start) + "* (KPI day " + kday + ")";
  return ":outbox_tray: *Sending " + items.length + " to " + who.name + " now.* " + wentOut + " already went out to the team channel, then the rest over the next few minutes (Slack and Cloudflare limit them), each post tagging " + who.name + ". It " + counts + ": every one you send in this shift is added to the same batch. The goal stays at " + BATCH_PER_PERSON + ": the percentage is the number ticked out of " + BATCH_PER_PERSON + ", so " + who.name + " only reaches 100% when " + BATCH_PER_PERSON + " are ticked. Send the next batch when this one is done. Type `@Escalation Triage batch status` to see how many have gone out." + (left > 0 ? "\n" + left + " more in this list are not sent yet: reply again with `send N to <name>` for the next person." : "\nThat is everything in the list.") + (alreadySent ? "\n" + alreadySent + " in the list were skipped because they were already sent." : "");
}
async function batchLoad_(env, key) { try { return JSON.parse((await env.KV.get(key)) || "null"); } catch (e) { return null; } }

// ---- fixing a KPI day afterwards: credit hours or set a percentage for a date ----
function kpiDay_(word, now) {
  const w = String(word || "").trim().toLowerCase(), today = new Date(now + SC_PH - 6 * 3600000);        // the KPI day runs from 6 AM to 6 AM Manila
  let out = "";
  if (!w || w === "today") out = today.toISOString().slice(0, 10);
  else if (w === "yesterday") out = new Date(today.getTime() - SC_DAY).toISOString().slice(0, 10);
  else if (/^\d{4}-\d{2}-\d{2}$/.test(w)) out = w;
  else { const m = w.match(/^([a-z]{3})[a-z]*\.?\s+(\d{1,2})$/), mi = m ? REP_MON.map(x => x.toLowerCase()).indexOf(m[1]) : -1;
    if (mi >= 0) { const yr = today.getUTCFullYear(); let d = new Date(Date.UTC(yr, mi, Number(m[2]))); if (d.getTime() > today.getTime()) d = new Date(Date.UTC(yr - 1, mi, Number(m[2]))); out = d.toISOString().slice(0, 10); } }
  if (!out || new Date(out + "T00:00:00Z").toISOString().slice(0, 10) !== out || out > today.toISOString().slice(0, 10)) return "";
  return out;
}
const kpiClosed_ = (kday, now) => now >= Date.parse(kday + "T06:00:00+08:00") + 48 * 3600000;               // the night shift's 24 hours end 48 hours after the day starts
// changes the stored record(s) of one person for one closed day; returns the first changed record, or null when that person has none
async function kpiAdjust_(env, kday, id, fn) {
  const mk = "kpim:" + kday.slice(0, 7); let mo = {}; try { mo = JSON.parse((await env.KV.get(mk)) || "{}"); } catch (e) { mo = {}; }
  const recs = (mo[kday] || []).filter(r => r.id === id); if (!recs.length) return null;
  recs.forEach(fn); await env.KV.put(mk, JSON.stringify(mo), { expirationTtl: 90 * 86400 });
  try { const arr = JSON.parse((await env.KV.get("kpi:" + kday)) || "[]"); arr.filter(r => r.id === id).forEach(fn); await env.KV.put("kpi:" + kday, JSON.stringify(arr), { expirationTtl: 70 * 86400 }); } catch (e) { /* the month record is the one the report reads */ }
  return recs[0];
}

// ---- batch sizes chosen before a shift: batch set jesh 170, batch set katty half, batch pause katty ----
function nextShiftOf_(person, now) {
  let t = scShiftAt_(now).end + 1;
  for (let i = 0; i < 9; i++) { const sh = scShiftAt_(t); if (sh.key === person.shift) return sh; t = sh.end + 1; }
  return null;
}
const planKey_ = sh => "bplan:bq:" + sh.date + ":" + sh.key;
async function planGet_(env, sh) { try { return JSON.parse((await env.KV.get(planKey_(sh))) || "{}") || {}; } catch (e) { return {}; } }
async function planSet_(env, sh, id, n) { const p = await planGet_(env, sh); if (n === null) delete p[id]; else p[id] = n; await env.KV.put(planKey_(sh), JSON.stringify(p), { expirationTtl: 10 * 86400 }); }
async function planText_(env, sh, lead) {
  const plan = await planGet_(env, sh), people = SC_ROSTER.filter(p => p.shift === sh.key);
  let total = 0;
  const lines = people.map(p => {
    if (p.off.indexOf(sh.dow) !== -1 || p.leave.indexOf(sh.date) !== -1) return p.name + ": off that day, so nothing is set";
    const n = plan[p.id] != null ? Number(plan[p.id]) : BATCH_PER_PERSON; total += n;
    return p.name + ": " + (n === 0 ? "no batch (counts as 100%)" : n) + (plan[p.id] != null ? "" : " (usual size)");
  });
  return (lead || "") + "*" + sh.label + ", starts " + repWhen_(sh.start) + "*\n• " + lines.join("\n• ") + "\nTotal " + total + ". It applies when that shift's batch is built, for that one shift only.";
}
async function kpiPut_(env, kday, recs) {
  await kvSafe_(async () => {
    let arr = []; try { arr = JSON.parse((await env.KV.get("kpi:" + kday)) || "[]"); } catch (e) { arr = []; } await env.KV.put("kpi:" + kday, JSON.stringify(arr.concat(recs)), { expirationTtl: 70 * 86400 });
    const mk = "kpim:" + kday.slice(0, 7); let mo = {}; try { mo = JSON.parse((await env.KV.get(mk)) || "{}"); } catch (e) { mo = {}; } mo[kday] = (mo[kday] || []).concat(recs); await env.KV.put(mk, JSON.stringify(mo), { expirationTtl: 90 * 86400 });
  });
}

async function batchBuild_(env, shift, now) {
  const bkey = "bq:" + shift.date + ":" + shift.key;
  const plan = await planGet_(env, shift);                                                      // sizes chosen before the shift, if any
  const carry = {};                                                                             // tickets a person did not tick from this same shift's batch yesterday roll into today's size
  try {
    const prevDate = new Date(Date.parse(shift.date + "T00:00:00Z") - 86400000).toISOString().slice(0, 10);
    const prevQ = await batchLoad_(env, "bq:" + prevDate + ":" + shift.key);
    if (prevQ && !prevQ.ot && prevQ.mode === "live" && prevQ.posts && prevQ.posts.length) {
      const t = await batchTally_(env, prevQ);
      (prevQ.owners || []).forEach(id => { const goal = prevQ.posts.filter(x => x.owner === id).length, left = Math.max(0, goal - (t.per[id] || 0)); if (left > 0) carry[id] = Math.min(left, 150); });
    }
  } catch (e) { /* no roll-over this time: sizes stay as they are */ }
  const sizeOf = p => plan[p.id] != null ? Math.max(0, Math.min(400, Math.floor(Number(plan[p.id]) || 0))) : Math.min(400, BATCH_PER_PERSON + (carry[p.id] || 0));   // a size you set by hand always wins over the roll-over
  const onShift = scAgentsOn_(shift), off = SC_ROSTER.filter(p => p.shift === shift.key && onShift.indexOf(p) === -1);
  const owners = onShift.filter(p => sizeOf(p) > 0), paused = onShift.filter(p => sizeOf(p) === 0), sizes = {};
  owners.forEach(p => { sizes[p.id] = sizeOf(p); });
  const size = owners.reduce((n, p) => n + sizes[p.id], 0);
  let c = { cand: [], easy: [], st: { calls: 0, handled: 0 }, truncated: false, oldestMs: now };
  if (owners.length) c = await batchCandidates_(env, now);                                      // nobody has a batch this shift: no tickets are picked
  const needQ = c.cand.slice(0, size), topUp = c.easy.slice(0, Math.max(0, size - needQ.length)), queue = needQ.concat(topUp);
  const rem = {}; owners.forEach(p => { rem[p.id] = sizes[p.id]; });
  const assign = [];                                                                             // who gets each ticket, in turn, until each person's size is used
  while (assign.length < queue.length) { let any = false; for (const p of owners) { if (rem[p.id] > 0 && assign.length < queue.length) { assign.push(p.id); rem[p.id]--; any = true; } } if (!any) break; }
  const q = { carry: Object.fromEntries(owners.filter(p => plan[p.id] == null && carry[p.id]).map(p => [p.id, carry[p.id]])), mode: env.BATCH_MODE, label: shift.label, size, owners: owners.map(p => p.id), names: owners.map(p => p.name), paused: paused.map(p => p.id), pausedNames: paused.map(p => p.name), sizes, assign, off: off.map(p => p.name), queue, idx: 0, done: false, built: now, easy: c.easy.length - topUp.length, topped: topUp.length, needs: needQ.length, calls: c.st.calls, handled: c.st.handled, notPicked: c.cand.length - needQ.length, headerDone: false, posts: [], start: shift.start, end: shift.end, deadline: shift.end + 24 * 3600000, goal: BATCH_PER_PERSON, truncated: c.truncated, readFrom: c.oldestMs };
  await env.KV.put(bkey, JSON.stringify(q), { expirationTtl: 5 * 86400 });
  if (env.BATCH_MODE === "live") { await batchOpenAdd_(env, bkey); if (queue.length) await batchReserve_(env, queue); }
  return q;
}

function batchHeader_(q) {
  const tag = id => "<@" + id + ">", idOf = n => { const p = SC_ROSTER.find(x => x.name === n); return p ? tag(p.id) : n; }, chi = tag(PEOPLE.chichi);
  const dry = q.mode === "dry" ? ":test_tube: *DRY RUN, nothing was sent to the team.* " : "";
  const lines = [dry + (q.ot ? ":stopwatch: *" : ":alarm_clock: *") + q.label + " started.* " + (q.owners.length ? q.owners.map(tag).join(", ") : "No batch this shift.")];
  (q.off || []).forEach(n => lines.push(idOf(n) + " is off today, so the day counts as 100%. FYI " + chi));
  (q.pausedNames || []).forEach(n => lines.push(idOf(n) + " has no batch this shift, so the day counts as 100%. FYI " + chi));
  if (q.queue.length) {
    lines.push((q.mode === "dry" ? "Would release " : "Releasing ") + q.queue.length + " of up to " + q.size + ", one per customer, urgent first, then oldest.");
    if (q.topped) lines.push(q.needs + " need a person, " + q.topped + " easy ones added to fill it.");
    const even = q.sizes && q.owners.every(id => q.sizes[id] === BATCH_PER_PERSON);
    if (q.sizes && !even) lines.push("Batch sizes: " + q.owners.map(id => tag(id) + " " + q.sizes[id]).join(", ") + ".");
    if (q.carry && Object.keys(q.carry).length) lines.push("Rolled over from the last shift (not ticked): " + Object.keys(q.carry).map(id => tag(id) + " +" + q.carry[id]).join(", ") + ".");
    else if (q.owners.length > 1) lines.push("One by one: " + q.owners.map(tag).join(", then ") + ". Each post tags its person.");
  }
  if (q.ot) lines.push("OT is paid only if all are done within 24 hours.");
  return lines.join("\n");
}

async function batchProcess_(env, key, q) {
  const team = env.BATCH_TEAM_CHANNEL || env.WATCH_CHANNEL, chunk = Number(env.BATCH_CHUNK) || 8, suffix = key.slice(3);
  const live = q.mode === "live", names = q.names.length ? q.names.join(" and ") : "Chichi";
  if (!q.headerDone) { if (live) { const hp = await slack(env, "chat.postMessage", { channel: team, text: batchHeader_(q) }, true); q.headerTs = hp.ts; q.headerCh = team; } else await adminPost_(env, { text: batchHeader_(q) }); q.headerDone = true; }   // the shift-start message ts is kept, so the previous shift's reports go in its thread
  if (!q.owners.length) { q.done = true; await env.KV.put(key, JSON.stringify(q), { expirationTtl: 5 * 86400 }); return; }      // nobody has a batch this shift: only the notice above, no tickets
  const take = live ? q.queue.slice(q.idx, q.idx + (q.manual ? 14 : chunk)) : q.queue.slice(q.idx);
  const map = {}, ownerOf = n => (q.assign && q.assign[n - 1]) || (q.owners.length ? q.owners[(n - 1) % q.owners.length] : PEOPLE.chichi);
  let advanced = 0;                                                                              // only items that were really posted (or really failed) move the queue on
  for (let i = 0; i < take.length; i++) {
    const it = take[i], n = q.idx + i + 1;
    if (!live) { advanced++; continue; }
    const cost = (it.ticket ? 3 : (it.text ? 5 : 6)) + ((it.att || []).length ? 1 + 2 * it.att.length : 0);
    if (subsLeft_() < cost + 7) break;                                                           // not enough calls left in this run to finish this one: it goes out in the next run
    let committed = false;
    try {
      if (it.manual && !it.text && !it.ticket) {                                                 // an item Chichi sent by hand: read the alert now
        const hm = await slack(env, "conversations.history", { channel: it.ch || env.SAVE_CHANNEL, oldest: it.ts, latest: it.ts, inclusive: "true", limit: "1" });
        const mm = (hm.messages || [])[0]; if (!mm) throw new Error("alert not found");
        it.text = String(mm.text || "").slice(0, 2400); it.type = typeOf_(it.text); if (!it.name) it.name = ((it.text.match(/(?:Customer|Caller):\*?\s*\*?([^\n*<]+)/i) || [])[1] || "").trim();
      }
      const who1 = ownerOf(n);
      const body = ":outbox_tray: *#" + n + " of " + q.queue.length + " for <@" + who1 + ">" + (q.ot ? ", " + q.label : "") + "*\n" + compactAlert_(it.text);
      const p = await slack(env, "chat.postMessage", { channel: team, text: body }, true);
      map[it.key] = { team_ts: p.ts, orig_ts: it.ts, owner: who1 }; q.posts.push({ team_ts: p.ts, key: it.key, orig_ts: it.ts, owner: who1 }); committed = true;
      try {                                                                       // the same buttons the team always had under an alert
        const tid1 = (it.text.match(/conversations\/(\d+)/) || [])[1] || "";
        if (tid1) await slack(env, "chat.postMessage", { channel: team, thread_ts: p.ts, text: "Quick actions", blocks: [{ type: "actions", elements: noteButtons_({ ts: p.ts }, it.type, false, tid1, { showReply: true }) }] }, true);
      } catch (e) { /* the post is still there; the buttons can be added with: @Escalation Triage buttons */ }
      if (it.att && it.att.length) { try { await slack(env, "chat.postMessage", { channel: team, thread_ts: p.ts, text: ":repeat: " + repeatTags_(who1, Date.now()) + " This customer wrote again (" + it.att.length + " more). Check the ticket." }, true); } catch (e) { /* the post is there already */ } }
      if (!it.ticket) for (const name of ["outbox_tray", "white_check_mark"]) { try { await slack(env, "reactions.add", { channel: it.ch || env.SAVE_CHANNEL, timestamp: it.ts, name }, true); } catch (e) { /* already marked */ } }
      for (const a of (it.att || [])) { for (const name of ["outbox_tray", "white_check_mark"]) { try { await slack(env, "reactions.add", { channel: it.ch || env.SAVE_CHANNEL, timestamp: a, name }, true); } catch (e) { /* already marked */ } } }
      advanced++;
    } catch (e) {
      if (committed) { advanced++; continue; }                                                   // it was posted; only a small extra (a reaction) was lost
      if (/Too many subrequests/i.test(String(e && e.message ? e.message : e))) break;           // out of calls: nothing was posted for this one, so it goes out in the next run
      advanced++; (q.failed = q.failed || []).push({ key: it.key, ts: it.ts, why: String(e && e.message ? e.message : e).slice(0, 80) });   // a real problem with this one (for example the alert was deleted): skipped, and listed in batch status
    }
  }
  q.idx += advanced;
  await env.KV.put(key, JSON.stringify(q), { expirationTtl: 5 * 86400 });                        // saved first, before anything else, so a run that runs out of calls can never post the same ticket twice
  if (Object.keys(map).length) await kvSafe_(async () => { const mk = "bmap:" + suffix; let m0 = {}; try { m0 = JSON.parse((await env.KV.get(mk)) || "{}"); } catch (e) { m0 = {}; } await env.KV.put(mk, JSON.stringify(Object.assign(m0, map)), { expirationTtl: 3 * 86400 }); });
  if (q.idx >= q.queue.length && !q.done) {
    q.done = true;
    const lines = q.queue.slice(0, live ? 0 : 30).map((it, i) => (i + 1) + ". " + (it.urgent ? ":rotating_light: " : "") + (it.type || "?") + ", " + (it.name || it.key) + ": <" + batchLink_(env.SAVE_CHANNEL, it.ts) + "|open>");
    const stopLink = q.queue.length ? batchLink_(env.SAVE_CHANNEL, q.queue[q.queue.length - 1].ts) : "";
    await adminPost_(env, { text: (live ? ":outbox_tray: *" + q.label + " batch released:* " : ":test_tube: *DRY RUN, " + q.label + ":* would release ") + q.queue.length + " for " + names + (stopLink ? (live ? ". The batch stopped at <" + stopLink + "|this alert>." : ". The batch would stop at <" + stopLink + "|this alert>.") : ".")
      + "\nStaying in this channel: " + q.easy + " easy, " + q.calls + " calls, " + q.handled + " already ticked by someone (done, not waiting), " + q.notPicked + " more that need a person but did not fit this batch (left for the next one)." + (q.topped ? "\n" + q.topped + " easy ones added to fill it." : "") + (q.truncated && q.readFrom ? "\n:warning: There were too many alerts to read the whole window. I read back to " + new Date(q.readFrom + SC_PH).toISOString().slice(0, 16).replace("T", " ") + " Manila, so older unmarked alerts were not considered." : "") + (lines.length ? "\n" + lines.join("\n") : "") }, true);
  }
  await env.KV.put(key, JSON.stringify(q), { expirationTtl: 5 * 86400 });
}

async function batchStep_(env, now) {
  for (const key of await batchKeys_(env, now)) { const q = await batchLoad_(env, key); if (!q || q.done) continue; await batchProcess_(env, key, q); }
}

async function batchAttach_(env, now) {
  if (env.BATCH_MODE !== "live") return;
  const team = env.BATCH_TEAM_CHANNEL || env.WATCH_CHANNEL, botId = await batchBotId_(env), since = Number(await env.KV.get("bcur")) || now - 10 * 60000;
  const h = await slack(env, "conversations.history", { channel: env.SAVE_CHANNEL, oldest: String(since / 1000), latest: String(now / 1000), limit: "100", inclusive: "false" });
  const sh = scShiftAt_(now), maps = [];
  for (const s of [sh, scShiftAt_(sh.start - 1)]) { try { maps.push(JSON.parse((await env.KV.get("bmap:" + s.date + ":" + s.key)) || "{}")); } catch (e) { maps.push({}); } }
  for (const m of (h.messages || []).slice().reverse()) {
    const a = batchParse_(m, botId); if (!a || !a.needs || a.released || a.human) continue;
    const hit = maps.map(mp => mp[a.key]).find(Boolean); if (!hit) continue;
    try {
      const t = await slack(env, "conversations.history", { channel: team, oldest: hit.team_ts, latest: hit.team_ts, inclusive: "true", limit: "1" });
      const tm = (t.messages || [])[0];
      if (tm && (tm.reactions || []).some(r => SC_TICKS.indexOf(r.name) !== -1)) continue;          // the first one was handled, so this one is a new customer for the next batch
      await slack(env, "chat.postMessage", { channel: team, thread_ts: hit.team_ts, text: ":repeat: " + repeatTags_(hit.owner, now) + " This customer wrote again. Check the ticket." }, true);
      for (const name of ["outbox_tray", "white_check_mark"]) { try { await slack(env, "reactions.add", { channel: env.SAVE_CHANNEL, timestamp: a.ts, name }, true); } catch (e) { /* already marked */ } }
    } catch (e) { /* the next run tries again */ }
  }
  await env.KV.put("bcur", String(now));
}

// ---- who ticked what in a released batch ----
async function batchTally_(env, q) {
  const team = env.BATCH_TEAM_CHANNEL || env.WATCH_CHANNEL, botId = await batchBotId_(env), per = {}, open = []; let all = 0;
  if (!q.posts || !q.posts.length) return { per, open, all };
  const tss = q.posts.map(p => Number(p.team_ts)), map = {}; let cursor = "", calls = 0;
  do { const p = { channel: team, oldest: String(Math.min(...tss) - 1), latest: String(Math.max(...tss) + 1), limit: "200", inclusive: "true" }; if (cursor) p.cursor = cursor;
    const h = await slack(env, "conversations.history", p); calls++; (h.messages || []).forEach(m => { map[m.ts] = m; }); cursor = (h.response_metadata && h.response_metadata.next_cursor) || ""; } while (cursor && calls < 6);
  q.posts.forEach(p => {
    // a tick counts only when the person the post was released to put it there (set BATCH_TICK_ANYONE=1 to let any non-bot tick count, the old behaviour)
    const m = map[p.team_ts], anyone = env.BATCH_TICK_ANYONE === "1", rx = ((m && m.reactions) || []).filter(r => SC_TICKS.indexOf(r.name) !== -1);
    const users = rx.flatMap(r => r.users || []).filter(u => u !== botId && (anyone || (p.owner ? u === p.owner : q.owners.indexOf(u) !== -1)));
    if (!users.length) { open.push(p); return; }
    all++; const who = p.owner || users[0];
    if (who) per[who] = (per[who] || 0) + 1;
  });
  return { per, open, all };
}

// ---- shift reports: posted in the thread of the new shift's start message, ticked by the person, and kept up to date ----
const REP_STATUS = { waiting: "⏳ Waiting for a tick.", complete: "✅ Ticked and complete.", open: "⚠️ Ticked, but items are still open.", expired: "❌ 24 hours passed without completion." };
const REP_MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function repWhen_(ms) { const d = new Date(ms + SC_PH); let h = d.getUTCHours(); const ap = h >= 12 ? "PM" : "AM"; h = h % 12 || 12; const mi = d.getUTCMinutes(); return REP_MON[d.getUTCMonth()] + " " + d.getUTCDate() + ", " + h + (mi ? ":" + String(mi).padStart(2, "0") : "") + " " + ap + " Manila"; }
const repShift_ = label => String(label || "").replace(/\s*\(.*\)\s*$/, "").trim();
const repHours_ = label => ((String(label || "").match(/\(([^)]*)\)/) || [])[1] || "").trim();
const esc_ = s => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/@(channel|here|everyone)/gi, "@​$1");   // customer text can never ping the channel
function repBlocks_(env, key, q, id, p) {
  let text;
  if (p.full) text = "*Shift report: <@" + id + ">, " + repShift_(q.label) + ". All " + p.goal + " done. Good job.*\nWant overtime? Press Request OT. 1 hour of OT = " + otPerHour_(env) + " escalations, at most 3 hours, Chichi approves each request, and OT is paid only if the extra batch is completed within 24 hours.";
  else text = "*Shift report: <@" + id + ">, " + repShift_(q.label) + " (" + repHours_(q.label) + ")*\n• Done: " + p.done + " of " + p.goal + "\n• Not done: " + Math.max(0, p.goal - p.done) + "\nYou have until " + repWhen_(q.deadline) + " to finish. Tick ✅ on this message when done so it records your KPI.\n" + (REP_STATUS[p.status] || REP_STATUS.waiting);
  const blocks = [{ type: "section", text: { type: "mrkdwn", text } }];
  if (p.full) blocks.push({ type: "actions", elements: [{ type: "button", action_id: "ot_request", value: key + "|" + id, text: { type: "plain_text", text: "Request OT" } }] });
  return { text, blocks };
}
async function repUpdate_(env, key, q, id, p) {
  const b = repBlocks_(env, key, q, id, p);
  try { await slack(env, "chat.update", { channel: p.ch, ts: p.msg_ts, text: b.text, blocks: b.blocks }, true); } catch (e) { /* the status line is a nicety, it never stops the check */ }
}
const repSay_ = (env, p, text) => slack(env, "chat.postMessage", { channel: p.ch, thread_ts: p.thread_ts || p.msg_ts, text }, true);
function repMissing_(q, team, t, id) {
  const mine = t.open.filter(o => !o.owner || o.owner === id), byKey = {}; (q.queue || []).forEach(it => { byKey[it.key] = it; });
  const lines = mine.slice(0, 25).map(o => { const it = byKey[o.key] || {}; return "• " + esc_(it.name || o.key) + (it.type ? " (" + esc_(it.type) + ")" : "") + " <" + batchLink_(team, o.team_ts) + "|open>"; });
  return { n: mine.length, text: lines.join("\n") + (mine.length > 25 ? "\n...and " + (mine.length - 25) + " more." : ""), sig: mine.map(o => o.team_ts).join(",") };
}
// re-checks one person's batch. Returns true when something changed, so the caller saves the record.
async function repCheck_(env, key, q, id, now) {
  const p = q.eos && q.eos[id];
  if (!p || p.late || p.status === "complete" || p.status === "expired" || q.frozen || now >= q.deadline) return false;
  if (p.full === undefined && p.snapshot >= p.goal) return false;                      // a report posted before this update that was already complete keeps its Request OT button
  const team = p.ch || env.BATCH_TEAM_CHANNEL || env.WATCH_CHANNEL, t = await batchTally_(env, q), done = t.per[id] || 0;
  if (!p.ch) p.ch = team;
  let changed = !p.claimed, doneChanged = done !== p.done; p.claimed = true;
  if (doneChanged) { p.done = done; changed = true; }
  if (done >= p.goal) {
    p.late = true; p.status = "complete";
    await repUpdate_(env, key, q, id, p);
    await repSay_(env, p, "<@" + id + "> All done, this day counts as 100%.");
    return true;
  }
  const m = repMissing_(q, team, t, id);
  if (p.status !== "open" || doneChanged) { p.status = "open"; changed = true; await repUpdate_(env, key, q, id, p); }
  if (p.lastOpen !== m.sig) { p.lastOpen = m.sig; changed = true; await repSay_(env, p, ":warning: <@" + id + "> " + m.n + " still open (I keep checking until " + repWhen_(q.deadline) + "). Missing:\n" + m.text); }
  return changed;
}
// the person ticks the report message: check their batch at once
async function repReact_(env, e) {
  if (env.BATCH_MODE !== "live" || !e.item || e.item.type !== "message" || SC_TICKS.indexOf(e.reaction) === -1) return;
  const raw = await env.KV.get("brep:" + e.item.channel + ":" + e.item.ts); if (!raw) return;
  const [key, id] = raw.split("|");
  if (e.user !== id) return;                                                     // only the person the report is for can complete it
  const q = await batchLoad_(env, key); if (!q || !q.eos || !q.eos[id]) return;
  if (await repCheck_(env, key, q, id, Date.now())) await env.KV.put(key, JSON.stringify(q), { expirationTtl: 5 * 86400 });
}
// every morning at about 6:05 AM Manila, in Chichi's channel: the reports nobody has finished
async function repOpenList_(env, now, force) {
  if (env.BATCH_MODE !== "live") return "off";
  const mn = new Date(now + SC_PH), hh = mn.getUTCHours(), mm = mn.getUTCMinutes(), today = mn.toISOString().slice(0, 10);
  if (!force && (hh < 6 || (hh === 6 && mm < 5) || hh > 8 || await env.KV.get("repsent:" + today))) return "not now";
  const lines = [], nameOf = id => (SC_ROSTER.find(p => p.id === id) || { name: id }).name;
  for (const key of await batchKeys_(env, now)) {
    const q = await batchLoad_(env, key); if (!q || q.ot || !q.eos) continue;
    for (const id of q.owners || []) {
      const p = q.eos[id]; if (!p || p.late || p.full || p.status === "complete" || p.status === "expired") continue;
      const link = batchLink_(p.ch || env.BATCH_TEAM_CHANNEL || env.WATCH_CHANNEL, p.msg_ts) + (p.thread_ts ? "?thread_ts=" + p.thread_ts + "&cid=" + (p.ch || "") : "");
      lines.push("• " + nameOf(id) + ", " + repShift_(q.label) + ": " + (p.status === "open" ? "⚠️ ticked, " + Math.max(0, p.goal - (p.done || 0)) + " still open" : "⏳ not ticked yet") + ", until " + repWhen_(q.deadline) + " <" + link + "|report>");
    }
  }
  await adminPost_(env, { text: lines.length ? ":hourglass: *Shift reports still not finished (" + lines.length + "):*\n" + lines.join("\n") : ":white_check_mark: Every shift report is finished." }, true);
  if (!force) await env.KV.put("repsent:" + today, "1", { expirationTtl: 3 * 86400 });
  return "posted " + lines.length;
}

// ---- end of shift: the report for each person goes in the thread of this shift's start message ----
async function batchEos_(env, now) {
  if (env.BATCH_MODE !== "live") return;
  const team = env.BATCH_TEAM_CHANNEL || env.WATCH_CHANNEL, sh = scShiftAt_(now), prev = scShiftAt_(sh.start - 1), key = "bq:" + prev.date + ":" + prev.key;
  const q = await batchLoad_(env, key);
  if (!q || q.ot || now < q.end || now > q.end + 6 * 3600000) return;
  const offs = (q.off || []).map(n => SC_ROSTER.find(p => p.name === n)).filter(Boolean);
  const pauses = (q.paused || []).map(id => SC_ROSTER.find(p => p.id === id)).filter(Boolean);
  const needOwners = q.owners.length > 0 && !q.eos, needOff = (offs.length > 0 || pauses.length > 0) && !q.offDone;
  if (!needOwners && !needOff) return;
  const cq = await batchLoad_(env, "bq:" + sh.date + ":" + sh.key);
  if (cq && cq.mode === "live" && !cq.headerTs && now < q.end + 45 * 60000) return;          // wait for this shift's start message, so the reports can go in its thread
  const thread = (cq && cq.headerTs) || "";                                                     // no start message (no batch built): the report goes in the channel as before
  const post = (text, blocks) => slack(env, "chat.postMessage", Object.assign({ channel: team, text }, blocks ? { blocks } : {}, thread ? { thread_ts: thread } : {}), true);
  if (needOwners) {
    const t = await batchTally_(env, q), eos = {}, goalOf = id => { const mine = (q.posts || []).filter(p => p.owner === id).length; if (q.manual && q.assign) return manualGoal_(q); return mine || (q.assign ? q.assign.filter(x => x === id).length : Math.max(0, Math.min(q.goal, Math.ceil(q.queue.length / Math.max(1, q.owners.length))))); };
    for (const id of q.owners) {
      const done = t.per[id] || 0, goal = goalOf(id), full = done >= goal;
      const p = { goal, snapshot: done, done, claimed: false, late: full, full, flagged: false, status: full ? "complete" : "waiting", ch: team, thread_ts: thread };
      const b = repBlocks_(env, key, q, id, p), r = await post(b.text, b.blocks);
      p.msg_ts = r.ts;
      if (!full) await kvSafe_(() => env.KV.put("brep:" + team + ":" + r.ts, key + "|" + id, { expirationTtl: 5 * 86400 }));
      eos[id] = p;
    }
    q.eos = eos;
  }
  if (needOff) {                                                                                  // an off day, or a shift with no batch, counts as 100%: an FYI line, nothing to tick, no tickets
    const fyi = " FYI <@" + PEOPLE.chichi + ">";
    for (const o of offs) await post(":information_source: *Shift report: <@" + o.id + ">, " + repShift_(q.label) + ". Off today, counts as 100%.*" + fyi);
    for (const o of pauses) await post(":information_source: *Shift report: <@" + o.id + ">, " + repShift_(q.label) + ". No batch this shift, counts as 100%.*" + fyi);
    if (pauses.length) await kpiPut_(env, new Date(q.start + SC_PH).toISOString().slice(0, 10), pauses.map(o => ({ id: o.id, shift: q.label, goal: 0, snapshot: 0, late: true, credit: 0, pct: 100 })));
    q.offDone = true;
  }
  await env.KV.put(key, JSON.stringify(q), { expirationTtl: 5 * 86400 }); await batchOpenAdd_(env, key);
}

async function batchPoll_(env, now) {
  if (env.BATCH_MODE !== "live") return;
  const team = env.BATCH_TEAM_CHANNEL || env.WATCH_CHANNEL, bot = await batchBotId_(env);
  for (const key of await batchKeys_(env, now)) {
    const q = await batchLoad_(env, key); if (!q || q.frozen) continue;
    if (!(q.eos || q.ot) && !(q.mode === "live" && q.owners && q.owners.length && now >= q.deadline)) continue;
    let changed = false;
    if (!q.eos && !q.ot) {                                                                       // the shift report never went out: still close the 24 hours and send the list
      const t0 = await batchTally_(env, q); q.eos = {}; q.noReport = true; changed = true;
      for (const id of q.owners) { const mine = (q.posts || []).filter(p => p.owner === id).length, goal = (q.manual && q.assign) ? manualGoal_(q) : (mine || (q.assign ? q.assign.filter(x => x === id).length : 0)), done = t0.per[id] || 0; q.eos[id] = { goal, snapshot: done, done, claimed: false, late: done >= goal, full: false, flagged: false, status: done >= goal ? "complete" : "waiting", ch: team }; }
    }
    if (q.eos) {
      const need = Object.keys(q.eos).filter(id => !q.eos[id].late && q.eos[id].status !== "expired");
      for (const id of need) {
        const p = q.eos[id];
        if (!p.claimed) {                                                                       // a tick the event missed: look at the report message itself
          let m = null; try { const r = await slack(env, "reactions.get", { channel: p.ch || team, timestamp: p.msg_ts, full: "true" }); m = r.message; } catch (e) { m = null; }
          if (m && (m.reactions || []).some(x => SC_TICKS.indexOf(x.name) !== -1 && (x.users || []).indexOf(id) !== -1)) { p.claimed = true; changed = true; }
        }
        if (p.claimed && await repCheck_(env, key, q, id, now)) changed = true;
      }
    }
    if (now >= (q.ot ? q.otDeadline : q.deadline)) {
      const t = await batchTally_(env, q);
      if (q.ot) {
        const id = q.owners[0], done = t.per[id] || 0, total = q.queue.length, full = done >= total;
        await adminPost_(env, { text: ":stopwatch: *OT result, " + (q.names[0] || id) + ":* " + done + " of " + total + " done within 24 hours (" + q.hours + " h). " + (full ? "*Complete: OT is payable, " + q.hours + " hours.*" : "*Not complete: OT is not payable.* Still open: " + t.open.slice(0, 15).map(o => "<" + batchLink_(team, o.team_ts) + "|open>").join(", ")) }, true);
      } else {
        for (const id of q.owners) { const p = q.eos && q.eos[id]; if (p && !p.late && p.status !== "complete" && p.status !== "expired") { p.status = "expired"; await repUpdate_(env, key, q, id, p); } }   // 24 hours passed: the report shows the cross
        const kday = new Date(q.start + 8 * 3600000).toISOString().slice(0, 10); let credits = []; try { credits = JSON.parse((await env.KV.get("kcr:" + kday)) || "[]"); } catch (e) { credits = []; }
        try { credits = credits.concat(await callsCredit_(env, kday)); } catch (e) { /* calls are a bonus: a problem here never stops the report */ }
        const pctOf = (id, p) => { const cr = credits.filter(c => c.id === id).reduce((n, c) => n + c.tickets, 0); return p.goal ? (p.late ? 100 : Math.min(100, Math.round(100 * (Math.max(p.snapshot, t.per[id] || 0) + cr) / p.goal))) : 100; };
        const credOf = id => Math.round(credits.filter(c => c.id === id).reduce((n, c) => n + c.hours, 0) * 100) / 100, callsOf = id => credits.filter(c => c.id === id).reduce((n, c) => n + (c.calls || 0), 0);
        const lines = q.owners.map(id => { const p = q.eos[id], pct = pctOf(id, p), ch = credOf(id); return "\u2022 <@" + id + ">: *" + pct + "%* (" + p.snapshot + " of " + p.goal + " ticked at shift end" + (p.late && !p.full ? ", finished late within 24 hours: " + (t.per[id] || 0) + " of " + p.goal + " ticked by the 24-hour mark" : "") + (ch ? ", plus " + ch + " h credit" + (callsOf(id) ? " (" + callsOf(id) + " call" + (callsOf(id) === 1 ? "" : "s") + ")" : "") : "") + ")"; });
        await kvSafe_(async () => { const recs = q.owners.map(id => { const p = q.eos[id]; return { id, shift: q.label, goal: p.goal, snapshot: Math.max(p.snapshot, t.per[id] || 0), late: p.late, credit: credOf(id), pct: pctOf(id, p) }; });
          let arr = []; try { arr = JSON.parse((await env.KV.get("kpi:" + kday)) || "[]"); } catch (e) { arr = []; } await env.KV.put("kpi:" + kday, JSON.stringify(arr.concat(recs)), { expirationTtl: 70 * 86400 });
          const mk = "kpim:" + kday.slice(0, 7); let mo = {}; try { mo = JSON.parse((await env.KV.get(mk)) || "{}"); } catch (e) { mo = {}; } mo[kday] = (mo[kday] || []).concat(recs); await env.KV.put(mk, JSON.stringify(mo), { expirationTtl: 90 * 86400 }); });
        await adminPost_(env, { text: ":hourglass: *24 hours completed, " + q.label + ".*" + (q.noReport ? " _(no end-of-shift report was posted for this shift)_" : "") + "\n" + lines.join("\n") + (t.open.length ? "\n*Not done (" + t.open.length + "):* " + t.open.slice(0, 40).map(o => "<" + batchLink_(team, o.team_ts) + "|open>").join(", ") : "\nNothing left open.") }, true);
      }
      q.frozen = true; changed = true; await batchOpenDrop_(env, key);
    }
    if (changed) await env.KV.put(key, JSON.stringify(q), { expirationTtl: 5 * 86400 });
  }
}

// ---- overtime: the person asks, Chichi approves, an extra batch is released ----
const otPerHour_ = env => Number(env.OT_TICKETS_PER_HOUR) || 18;
async function otOpen_(env, p, act, user) {
  const [key, id] = String(act.value || "").split("|"); const q = await batchLoad_(env, key);
  if (user !== id && user !== PEOPLE.chichi) return p.response_url ? reply(p.response_url, "This button is for <@" + id + ">.") : undefined;
  const per = otPerHour_(env), opts = [1, 2, 3].map(h => ({ text: { type: "plain_text", text: h + (h === 1 ? " hour" : " hours") + " = " + (h * per) + " tickets" }, value: String(h) }));
  const view = { type: "modal", callback_id: "ot_modal", private_metadata: JSON.stringify({ key, id, channel: p.channel && p.channel.id }), title: { type: "plain_text", text: "Request overtime" }, submit: { type: "plain_text", text: "Send request" }, close: { type: "plain_text", text: "Cancel" },
    blocks: [{ type: "section", text: { type: "mrkdwn", text: "Overtime is at most 3 hours, and it is only paid if you complete the extra batch within 24 hours of getting it." } }, { type: "input", block_id: "hours", label: { type: "plain_text", text: "How much overtime?" }, element: { type: "static_select", action_id: "v", options: opts, initial_option: opts[0] } }] };
  return await slack(env, "views.open", { trigger_id: p.trigger_id, view }, true);
}
async function otSubmit_(env, p) {
  const m = JSON.parse(p.view.private_metadata || "{}"), h = Number((((p.view.state.values.hours || {}).v || {}).selected_option || {}).value) || 1, per = otPerHour_(env), tickets = h * per, who = SC_ROSTER.find(x => x.id === m.id);
  const text = ":stopwatch: <@" + m.id + "> asks for *" + h + " hour" + (h === 1 ? "" : "s") + " of overtime* (" + tickets + " tickets). Approve?";
  const btn = (id, label, style) => Object.assign({ type: "button", action_id: id, value: m.key + "|" + m.id + "|" + h, text: { type: "plain_text", text: label } }, style ? { style } : {});
  return await adminPost_(env, { text, blocks: [{ type: "section", text: { type: "mrkdwn", text } }, { type: "actions", elements: [btn("ot_approve", "Approve OT", "primary"), btn("ot_decline", "Decline")] }] }, true);
}
async function otApprove_(env, p, act, user, approve) {
  if (user !== PEOPLE.chichi) return p.response_url ? reply(p.response_url, "Only Chichi can approve overtime.") : undefined;
  const [key, id, hs] = String(act.value || "").split("|"), h = Number(hs) || 1, now = Date.now(), who = SC_ROSTER.find(x => x.id === id) || { name: id };
  const team = env.BATCH_TEAM_CHANNEL || env.WATCH_CHANNEL, done = await env.KV.get("otdone:" + p.message.ts);
  if (done) return p.response_url ? reply(p.response_url, "That request was already answered.") : undefined;
  await kvSafe_(() => env.KV.put("otdone:" + p.message.ts, "1", { expirationTtl: 5 * 86400 }));
  if (!approve) { await slack(env, "chat.postMessage", { channel: p.channel ? p.channel.id : adminCh_(env), thread_ts: p.message.ts, text: "Declined." }, true); await slack(env, "chat.postMessage", { channel: team, text: "<@" + id + "> your overtime request was not approved this time." }, true); return; }
  const { cand, easy } = await batchCandidates_(env, now), tickets = h * otPerHour_(env), queue = cand.concat(easy).slice(0, tickets);
  const okey = "bq:ot:" + now + ":" + id;
  const q = { mode: "live", ot: true, hours: h, label: "OT (" + h + (h === 1 ? " hour" : " hours") + ")", size: tickets, owners: [id], names: [who.name], off: [], queue, idx: 0, done: false, built: now, easy: 0, calls: 0, handled: 0, notPicked: cand.length - queue.length, headerDone: false, posts: [], otDeadline: now + 24 * 3600000, goal: tickets };
  await env.KV.put(okey, JSON.stringify(q), { expirationTtl: 5 * 86400 }); await batchOpenAdd_(env, okey); await batchReserve_(env, queue);
  await slack(env, "chat.postMessage", { channel: p.channel ? p.channel.id : adminCh_(env), thread_ts: p.message.ts, text: ":white_check_mark: Approved: " + queue.length + " tickets (" + h + " h) to " + who.name + ". Paid only if all are done within 24 hours." }, true);
}

// ---- the daily KPI report (6:05 AM Manila), to the core team channel ----
const KPI_TIERS = [[100, 50], [90, 30], [80, 25], [0, 15]];
const kpiTier_ = pct => (KPI_TIERS.find(t => pct >= t[0]) || [0, 15])[1];
async function kpiReport_(env, now, force) {
  if (!force && env.BATCH_MODE !== "live") return;
  const mn = new Date(now + SC_PH), hh = mn.getUTCHours(), mm = mn.getUTCMinutes(), today = mn.toISOString().slice(0, 10);
  if (!force && (hh < 6 || (hh === 6 && mm < 5) || hh > 8 || await env.KV.get("kpisent:" + today))) return;
  const closed = new Date(now + SC_PH - 2 * SC_DAY).toISOString().slice(0, 10), month = closed.slice(0, 7), dry = closed < (env.KPI_START || "2026-12-01");
  let mo = {}; try { mo = JSON.parse((await env.KV.get("kpim:" + month)) || "{}"); } catch (e) { mo = {}; }
  const dayStatus = (p, d) => { const dow = new Date(d + "T00:00:00Z").getUTCDay(); if (p.off.indexOf(dow) !== -1 || p.leave.indexOf(d) !== -1) return { off: true, pct: 100 }; const r = (mo[d] || []).filter(x => x.id === p.id); return r.length ? { pct: Math.round(r.reduce((n, x) => n + x.pct, 0) / r.length) } : null; };
  const dayLine = SC_ROSTER.map(p => { const st = dayStatus(p, closed); return p.name + " (" + p.shift.toUpperCase() + "): " + (!st ? "no data" : st.off ? "off day, counted 100%" : st.pct + "%"); }).join(" | ");
  const days = []; for (let d = closed.slice(0, 8) + "01"; d <= closed; d = new Date(Date.parse(d + "T00:00:00Z") + SC_DAY).toISOString().slice(0, 10)) days.push(d);
  const monthLines = SC_ROSTER.map(p => { const got = days.map(d => dayStatus(p, d)).filter(Boolean), avg = got.length ? Math.round(got.reduce((n, x) => n + x.pct, 0) / got.length) : null; return "\u2022 " + p.name + ": " + (avg === null ? "no data yet" : "*" + avg + "%* over " + got.length + " day" + (got.length === 1 ? "" : "s") + (dry ? "" : ", reward tier *" + kpiTier_(avg) + "%*")); });
  const dnice = new Date(closed + "T00:00:00Z").toUTCString().slice(0, 11);
  await slack(env, "chat.postMessage", { channel: env.KPI_CHANNEL || adminCh_(env), text: ":bar_chart: *KPI report for " + dnice + "* (closed after the 24-hour window)" + (dry ? " _dry run, no rewards_" : "") + "\n" + dayLine + "\n*Month so far:*\n" + monthLines.join("\n") + "\n_Off days count as 100%. A late finish within 24 hours counts as 100%. Admin credit is added in tickets._" + (env.KPI_CHANNEL ? "" : "\n:warning: KPI_CHANNEL is not set, so this came to Chichi's channel.") }, true);
  if (!force) await env.KV.put("kpisent:" + today, "1", { expirationTtl: 3 * 86400 });
  return true;
}

async function batchTick_(env, force) {
  if (env.BATCH_MODE !== "dry" && env.BATCH_MODE !== "live") return "off";
  if (!env.SAVE_CHANNEL) return "no SAVE_CHANNEL";
  const now = Date.now(), sh = scShiftAt_(now), key = "bq:" + sh.date + ":" + sh.key, errs = [];
  const guard = async (name, fn) => { try { await fn(); } catch (e) { errs.push(name + ": " + (e && e.message ? e.message : e)); } };      // one step failing never stops the next ones
  await guard("build", async () => { if (!(await env.KV.get(key)) && (force || (env.BATCH_AUTO === "on" && now - sh.start < 30 * 60000))) await batchBuild_(env, sh, now); });   // batches are only built by hand (batch run) or when BATCH_AUTO=on; Chichi hands them out with: send N to <name>
  await guard("release", () => batchStep_(env, now));
  await guard("wrote again", () => batchAttach_(env, now));
  await guard("shift reports", () => batchEos_(env, now));
  await guard("24-hour check", () => batchPoll_(env, now));
  await guard("KPI report", () => kpiReport_(env, now));
  await guard("open reports list", () => repOpenList_(env, now));
  if (errs.length) {
    const msg = errs.join(" | ").slice(0, 400);
    await kvSafe_(async () => { let last = null; try { last = JSON.parse((await env.KV.get("tickerr")) || "null"); } catch (e) { last = null; } if (!last || last.m !== msg) await env.KV.put("tickerr", JSON.stringify({ m: msg, at: Date.now() }), { expirationTtl: 3 * 86400 }); });
    return "ok, with problems: " + msg;
  }
  return "ok";
}


// ---- rejected by Chrissy, but no person has forwarded it to the designers: one list a day in Chichi's channel ----
async function fwdLogAdd_(env, alertText, alertTs, userId) {
  await kvSafe_(async () => {
    let l = []; try { l = JSON.parse((await env.KV.get("fwdlog")) || "[]"); } catch (e) { l = []; }
    const order = ((String(alertText).match(/Order:\s*\*?\s*(#?\d{4,7})/i) || [])[1] || "").replace(/^#?/, "#"), tid = (String(alertText).match(/conversations\/(\d+)/) || [])[1] || "";
    l.push({ order: order === "#" ? "" : order, tid, ts: alertTs, at: Date.now(), by: userId });
    await env.KV.put("fwdlog", JSON.stringify(l.slice(-500)), { expirationTtl: 30 * 86400 });
  });
}
async function rejectedList_(env, now, force) {
  if (!env.SAVE_CHANNEL || env.REJECTED_LIST === "off") return "off";
  const mn = new Date(now + SC_PH), hh = mn.getUTCHours(), mm = mn.getUTCMinutes(), today = mn.toISOString().slice(0, 10);
  if (!force && (hh < 6 || (hh === 6 && mm < 10) || hh > 8 || await env.KV.get("rejsent:" + today))) return "not now";
  const msgs = []; let cursor = "", calls = 0;
  do { const p = { channel: env.SAVE_CHANNEL, oldest: String((now - 36 * 3600000) / 1000), latest: String(now / 1000), limit: "200", inclusive: "true" }; if (cursor) p.cursor = cursor;
    const h = await slack(env, "conversations.history", p); calls++; msgs.push(...(h.messages || [])); cursor = (h.response_metadata && h.response_metadata.next_cursor) || ""; } while (cursor && calls < 8);
  const rej = {};
  msgs.forEach(m => {
    const t = String(m.text || ""); if (m.thread_ts && m.thread_ts !== m.ts) return;
    if (!/REJECTED IN BYTEEX BY CHRISSY|Rejected in Byteex:\s*yes/i.test(t)) return;
    if (/Rejected to stop auto-approval/i.test(t)) return;                          // rejected only so the 24-hour timer cannot approve: CS checks with the customer, nothing to forward to the designers
    const order = ((t.match(/Order:\s*\*?\s*(#?\d{4,7})/i) || [])[1] || "").replace(/^#?/, "#"), tid = (t.match(/conversations\/(\d+)/) || [])[1] || "", name = ((t.match(/Customer:\s*([^\n]+)/i) || [])[1] || "").trim();
    const k = order !== "#" ? order : (tid || m.ts), ms = Number(m.ts) * 1000, r = rej[k] = rej[k] || { order: order === "#" ? "" : order, tid, name, first: ms, last: ms, ts: m.ts, n: 0 };
    r.n++; if (ms < r.first) r.first = ms; if (ms >= r.last) { r.last = ms; r.ts = m.ts; }
  });
  let log = []; try { log = JSON.parse((await env.KV.get("fwdlog")) || "[]"); } catch (e) { log = []; }
  const match = (f, r) => (f.order && f.order === r.order) || (f.tid && f.tid === r.tid);
  const open = Object.keys(rej).map(k => rej[k]).filter(r => !log.some(f => match(f, r) && f.at >= r.last - 5 * 60000)).sort((a, b) => a.first - b.first);
  const ago = ms => { const h = Math.round((now - ms) / 3600000); return h < 1 ? "under an hour" : h + " h"; };
  const lines = open.slice(0, 40).map(r => "\u2022 " + (r.order || "no order number") + ", " + (r.name || "?") + ", rejected " + ago(r.first) + " ago: <" + batchLink_(env.SAVE_CHANNEL, r.ts) + "|open the alert>" + (log.some(f => match(f, r)) ? " _(the customer wrote again after the last forward)_" : "") + (r.n > 1 ? " (" + r.n + " alerts)" : ""));
  await adminPost_(env, { text: open.length
    ? ":mag: *Rejected by Chrissy, not yet forwarded to the designers by a person (" + open.length + "):*\n" + lines.join("\n") + (open.length > 40 ? "\n...and " + (open.length - 40) + " more." : "") + "\n_Press *Send to designers* on the alert to forward it. This list comes once a day, and `@Escalation Triage rejected` shows it any time._"
    : ":white_check_mark: Every order Chrissy rejected in the last 36 hours has been forwarded to the designers by a person." }, true);
  if (!force) await env.KV.put("rejsent:" + today, "1", { expirationTtl: 3 * 86400 });
  return "posted " + open.length;
}


// ---- calls: their own channel, no batches, no buttons. Chrissy's call alerts land there; a person ticks one when it is done ----
const callMin_ = env => Math.max(1, Number(env.CALL_MINUTES) || 6);                              // minutes one call is worth
const callPer_ = env => Math.round((Number(env.CALL_TICKETS_PER_HOUR) || 12) * callMin_(env) / 60 * 10) / 10;   // tickets of credit per call (12 an hour, 6 minutes = 1.2)
async function callsRead_(env, fromMs, toMs) {
  if (!env.CALLS_CHANNEL) return [];
  const botId = await batchBotId_(env), out = []; let cursor = "", n = 0;
  do { const p = { channel: env.CALLS_CHANNEL, oldest: String(fromMs / 1000), latest: String(toMs / 1000), limit: "200", inclusive: "true" }; if (cursor) p.cursor = cursor;
    const h = await slack(env, "conversations.history", p); n++;
    (h.messages || []).forEach(m => { if (m.thread_ts && m.thread_ts !== m.ts) return; if (!(m.bot_id || m.subtype === "bot_message") || m.user === botId) return;
      const tick = []; (m.reactions || []).forEach(r => { if (SC_TICKS.indexOf(r.name) !== -1) (r.users || []).forEach(u => { if (u !== botId && tick.indexOf(u) === -1) tick.push(u); }); });
      out.push({ ts: m.ts, ms: Number(m.ts) * 1000, text: String(m.text || ""), ticked: tick }); });
    cursor = (h.response_metadata && h.response_metadata.next_cursor) || ""; } while (cursor && n < 8);
  // calls given to someone are forwarded to the escalation channel: a check mark there counts as the call being done
  const teamCh = env.BATCH_TEAM_CHANNEL || env.WATCH_CHANNEL;
  if (teamCh && teamCh !== env.CALLS_CHANNEL) {
    try {
      const th = await slack(env, "conversations.history", { channel: teamCh, oldest: String(fromMs / 1000), latest: String(toMs / 1000), limit: "200", inclusive: "true" });
      (th.messages || []).forEach(m => {
        const ref = (String(m.text || "").match(/call ref (\d+\.\d+)/) || [])[1]; if (!ref) return;
        const c = out.find(x => x.ts === ref); if (!c) return;
        (m.reactions || []).forEach(r => { if (SC_TICKS.indexOf(r.name) !== -1) (r.users || []).forEach(u => { if (u !== botId && c.ticked.indexOf(u) === -1) c.ticked.push(u); }); });
      });
    } catch (e) { /* the escalation channel could not be read: calls then count only from the calls channel */ }
  }
  return out.sort((a, b) => a.ms - b.ms);
}
const callBrief_ = t => String(t || "").replace(/<[^|>]*\|([^>]*)>/g, "$1").replace(/<[^>]*>/g, "").replace(/[*_`~]/g, "").replace(/\s+/g, " ").trim().slice(0, 110);
// who gets the credit for each call: the first team member who ticked it. Chichi's own ticks give none.
function callsCreditFrom_(env, calls, skip) {
  const per = {};
  calls.forEach(c => {
    if (skip && skip.indexOf(c.ts) !== -1) return;                       // given with its own hours credit: ticking it adds nothing more
    const who = c.ticked.map(u => SC_ROSTER.find(p => p.id === u)).find(Boolean);
    if (!who) return;
    const x = per[who.id] = per[who.id] || { id: who.id, name: who.name, calls: 0 };
    x.calls++;
  });
  return Object.keys(per).map(id => { const x = per[id]; return { id: x.id, name: x.name, calls: x.calls, hours: Math.round(x.calls * callMin_(env) / 60 * 100) / 100, tickets: Math.round(x.calls * callPer_(env) * 10) / 10, reason: "calls" }; });
}
async function callsCredit_(env, kday) {                                                           // the KPI day runs from 6 AM to 6 AM Manila; a call counts on the day it came in
  if (!env.CALLS_CHANNEL) return [];
  const from = Date.parse(kday + "T06:00:00+08:00");
  let skip = []; try { skip = JSON.parse((await env.KV.get("cgnc")) || "[]"); } catch (e) { skip = []; }
  return callsCreditFrom_(env, await callsRead_(env, from, from + 24 * 3600000), skip);
}
async function callsUnticked_(env, now, hours) {
  return (await callsRead_(env, now - (hours || 72) * 3600000, now)).filter(c => !c.ticked.length);
}
function callsText_(env, open, now, withHint) {
  const ago = ms => { const h = Math.round((now - ms) / 3600000); return h < 1 ? "under an hour" : h + " h"; };
  return open.length ? ":telephone_receiver: *Calls nobody has ticked (" + open.length + "):*\n" + open.slice(0, 40).map(c => "\u2022 " + ago(c.ms) + " ago: " + callBrief_(c.text) + " <" + batchLink_(env.CALLS_CHANNEL, c.ts) + "|open>").join("\n") + (open.length > 40 ? "\n...and " + (open.length - 40) + " more." : "") + (withHint ? "\n_Tick a call with a check mark when it is done. A team member who ticks one earns " + callPer_(env) + " tickets of credit; your own ticks give none._" : "")
    : ":white_check_mark: Every call in the last 3 days has been ticked.";
}
async function callsList_(env, now, force) {                                                       // once a day, in Chichi's channel
  if (!env.CALLS_CHANNEL) return "off";
  const mn = new Date(now + SC_PH), hh = mn.getUTCHours(), mm = mn.getUTCMinutes(), today = mn.toISOString().slice(0, 10);
  if (!force && (hh < 6 || (hh === 6 && mm < 10) || hh > 8 || await env.KV.get("callssent:" + today))) return "not now";
  const open = await callsUnticked_(env, now, 72);
  await adminPost_(env, { text: callsText_(env, open, now, true) }, true);
  if (!force) await env.KV.put("callssent:" + today, "1", { expirationTtl: 3 * 86400 });
  return "posted " + open.length;
}

// ---- a plain history of the recent batches, for Chichi: what was released, how it is going, how it ended ----
async function batchHistory_(env, now) {
  let l = { keys: [] }; try { l = await env.KV.list({ prefix: "bq:" }); } catch (err) { return "I could not read the batch records: " + (err && err.message ? err.message : err); }
  const qs = [], names = (l.keys || []).map(k => k.name).sort().reverse().slice(0, 12);           // the newest 12 records by name (they start with the date)
  for (const nm of names) { const q = await batchLoad_(env, nm); if (q && typeof q === "object") qs.push(q); }
  qs.sort((a, b) => (b.built || 0) - (a.built || 0));
  const mt = ms => new Date(ms + SC_PH).toISOString().slice(0, 16).replace("T", " ");
  const nameOf = id => (SC_ROSTER.find(p => p.id === id) || { name: id === PEOPLE.chichi ? "Chichi" : id }).name;
  if (!qs.length) return "No batches yet. Nothing has been built for any shift.";
  const lines = qs.slice(0, 10).map(q => {
    const who = (q.names && q.names.length) ? q.names.join(" and ") : (q.off && q.off.length ? q.off.join(", ") + " off, Chichi covers" : "Chichi"), n = (q.queue || []).length;
    let s1 = "*" + (q.label || "batch") + (q.start ? ", " + mt(q.start).slice(0, 10) : "") + " (" + who + ")*" + (q.mode === "dry" ? " _dry run_" : "") + "\n    built " + mt(q.built || now) + " Manila: " + n + " escalations" + (q.topped ? " (" + q.topped + " easy ones added to fill it)" : "") + ". ";
    if (q.mode === "dry") return s1 + "Preview only, nothing was sent to the team.";
    s1 += q.done ? "All " + n + " released." : "Released " + (q.idx || 0) + " of " + n + ((now - (q.built || now)) > 45 * 60000 ? " :warning: still not finished " + Math.round((now - q.built) / 60000) + " minutes after it was built. Run `batch reset` and `batch now`." : ", still releasing.");
    if (q.ot) return s1 + " Overtime " + q.hours + " h: " + (q.frozen ? "result sent to Chichi." : "waiting for the 24-hour result.");
    if (q.eos) { const e = Object.keys(q.eos).map(id => { const p = q.eos[id]; const pct = p.goal ? Math.round(100 * p.snapshot / p.goal) : 100; return nameOf(id) + " " + p.snapshot + " of " + p.goal + " (" + pct + "%)" + (p.late ? ", finished late, now 100%" : p.claimed ? ", said they are finishing" : ""); });
      s1 += "\n    At shift end: " + e.join("; ") + ". " + (q.frozen ? "Closed after 24 hours." : "24-hour window open until " + mt(q.deadline) + " Manila."); }
    else if (q.end && now > q.end) s1 += "\n    The shift has ended but no end-of-shift message was posted yet.";
    return s1;
  });
  return "*Recent batches, newest first:*\n" + lines.join("\n");
}


// ---- Viktor's Trustpilot count: copied from the save channel to the Trustpilot channel, and kept up to date if he edits it ----
const TP_MATCH = /trustpilot reviews for tmt|weekly tmt trustpilot count/i;
// Reads the figures out of Viktor's post, however the line breaks and quote marks arrive, and rebuilds one clean layout.
function tpFormat_(raw) {
  const t = String(raw).replace(/&gt;/g, ">").replace(/&amp;/g, "&");
  const title = (t.match(/Trustpilot reviews for TMT\s*\(([^)]+)\)/i) || [])[1];
  const totalM = t.match(/Total reviews this week:\s*(\d+)\s*(?:\(([^)]*)\))?/i);
  if (!title || !totalM) return null;                                               // not recognisable: the caller keeps a tidied copy
  const STAR = "(?::star:|\\u2b50)";
  const wk = t.slice(0, (t.search(/Total reviews this week/i) + 1) || t.length), week = [];
  const re = new RegExp("((?:" + STAR + ")+)\\s*-\\s*(\\d+)", "g"); let m;
  while ((m = re.exec(wk))) week.push([(m[1].match(new RegExp(STAR, "g")) || []).length, m[2]]);
  week.sort((a, b) => b[0] - a[0]);
  const lk = (t.match(/1 Star review link\s*[-:]?\s*<?((?:https?:\/\/)?(?:www\.)?trustpilot\.com\/reviews\/[\w-]{6,})/i) || [])[1];      // a real review link, with or without https; the "reviews/..." placeholder is ignored
  const link = lk ? (/^https?:/i.test(lk) ? lk : "https://" + lk) : "";
  const mtdM = t.match(/MTD total reviews:\s*(\d+)/i);
  const after = mtdM ? t.slice(t.search(/MTD total reviews/i)).replace(/TMT Current Trust Score[\s\S]*$/i, "") : "", mtd = [];
  const re2 = /(\d)\s*Stars?\s*-\s*(\d+)/g; while ((m = re2.exec(after))) mtd.push([Number(m[1]), m[2]]);
  mtd.sort((a, b) => b[0] - a[0]);
  const score = (t.match(/Current Trust Score:\s*([\d.]+)/i) || [])[1];
  const star = n => n + (n === 1 ? " star" : " stars");
  const out = ["*TrustPilot reviews for TMT* (" + title.trim() + ")", ""];
  if (week.length) { out.push("*This week*"); week.forEach(w => out.push("\u2022 " + star(w[0]) + ": " + w[1])); if (link) out.push("1 star review: <" + link + ">"); out.push(""); }
  out.push("Total reviews this week: *" + totalM[1] + "*" + (totalM[2] ? " (" + totalM[2].replace(/\bw\/\s*reply/i, "with a reply").trim() + ")" : ""));
  if (mtdM) { out.push("", "*Month to date: " + mtdM[1] + " reviews*"); mtd.forEach(w => out.push("\u2022 " + star(w[0]) + ": " + w[1])); }
  if (score) out.push("", "*TMT Current Trust Score: " + score + "* :muscle:");
  return out.join("\n");
}
function tpText_(m, env) {
  let t = String((m && m.text) || "");
  if (!t.trim() && m && Array.isArray(m.blocks)) t = m.blocks.map(b => (b && b.text && b.text.text) || "").filter(Boolean).join("\n");
  // The copy is for the team: drop the note addressed to Chichi (the "please check" and the CommsLayer link reminder) and keep the heading and every number.
  t = t.replace(/^(Weekly TMT Trustpilot count)\s*[\u2014\u2013-].*$/im, "$1");
  t = t.split("\n").filter(l => !/please check|commslayer link/i.test(l)).join("\n");
  t = t.replace(new RegExp("<@" + PEOPLE.chichi + ">", "g"), "Chichi").trim();
  const mention = env.TRUSTPILOT_MENTION === undefined ? "<!channel>" : (String(env.TRUSTPILOT_MENTION).toLowerCase() === "none" ? "" : env.TRUSTPILOT_MENTION);
  const nice = tpFormat_(t) || t.replace(/^\s*>\s?/gm, "").replace(/\n{3,}/g, "\n\n");     // the clean layout, or a tidied copy if the post is not recognisable
  return mention ? mention + " " + nice : nice;                                     // Viktor no longer adds @channel, so the copy does
}
async function trustpilotForward_(env, e) {
  const edited = e.subtype === "message_changed", m = edited ? e.message : e;
  if (!m || !m.ts || (m.thread_ts && m.thread_ts !== m.ts)) return false;
  const text = tpText_(m, env);
  if (!TP_MATCH.test(text)) return false;
  const key = "tpf:" + m.ts; let fwd = null; try { fwd = await env.KV.get(key); } catch (err) { fwd = null; }
  if (fwd && !edited) return true;                                                 // already copied (Slack can send an event twice)
  if (fwd && edited) { await slack(env, "chat.update", { channel: env.TRUSTPILOT_CHANNEL, ts: fwd, text }, true); return true; }
  const r = await slack(env, "chat.postMessage", { channel: env.TRUSTPILOT_CHANNEL, text, unfurl_links: false }, true);
  await kvSafe_(() => env.KV.put(key, r.ts, { expirationTtl: 14 * 86400 }));
  return true;
}

// "trustpilot send": copy the newest count that is already in the save channel (for a count posted before the copy was switched on)
async function trustpilotSendLatest_(env, force) {
  const now = Date.now();
  const h = await slack(env, "conversations.history", { channel: env.SAVE_CHANNEL, oldest: String((now - 3 * 86400000) / 1000), latest: String(now / 1000), limit: "200" });
  const msg = (h.messages || []).find(m => (!m.thread_ts || m.thread_ts === m.ts) && TP_MATCH.test(tpText_(m, env)));    // the newest first
  if (!msg) return { status: "none" };
  const had = await env.KV.get("tpf:" + msg.ts);
  if (had && !force) return { status: "already" };
  if (had && force) await env.KV.delete("tpf:" + msg.ts);
  await trustpilotForward_(env, Object.assign({}, msg, { type: "message", channel: env.SAVE_CHANNEL }));
  return { status: "sent" };
}


// ---- Designers' channel: "@Escalation Triage draft ..." writes a message to the customer for an order, to send in their ticket or as a new email ----
const DESIGN_DRAFT_RE = /^\s*(?:please\s+)?(?:draft|write|compose)\b/i;
const EMAIL_RE = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;
const OWN_MAIL = /tellmytale\.com$|commslayer\.com$|no-?reply|slack\.com$/i;
const DESIGN_NOTE = "This message goes from our team to the customer about their personalized book, because the designers need something or want to confirm something. Write ONLY the one or two short sentences that say what is needed or ask for it, for example asking for the photo they would like used. Do not write a greeting, a sign-off, the order number or the book title: those are added separately. Never mention designers, Slack, task IDs, product handles or internal tags, and do not promise times or outcomes.";
function designOrderNum_(s) {
  const t = String(s || "");
  const m = t.match(/order\s*(?:number|no\.?|#)?\s*[:#]?\s*#?(\d{5,7})\b/i) || t.match(/#(\d{5,7})\b/);
  return m ? m[1] : "";
}
// "Product: the-brave-firefighter" becomes "The Brave Firefighter"; a title that is already written out is kept.
function designTitle_(txt) {
  const raw = ((String(txt || "").match(/Product:\s*([^\],\n]+)/i) || [])[1] || "").trim();
  if (!raw) return "";
  if (/[A-Z]/.test(raw) || /\s/.test(raw)) return raw;
  const small = /^(a|an|the|of|and|in|on|to|for|at|with)$/;
  return raw.split("-").filter(Boolean).map((w, i) => i > 0 && small.test(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
}
// the AI writes only the ask: no greeting and no sign-off from it, those are added by the app
function designMiddle_(t) {
  let lines = String(t || "").split("\n").map(l => l.trimEnd());
  while (lines.length && !lines[0].trim()) lines.shift();
  if (lines.length > 1 && /^(hi|hello|dear)\b[^.!?]{0,40},?\s*$/i.test(lines[0].trim())) lines.shift();
  const cut = lines.findIndex(l => /^(warm|best|kind)\s+regards\b|^sincerely\b|^tell my tale\b/i.test(l.trim()));
  if (cut > 0) lines = lines.slice(0, cut);
  return lines.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}
function pickEmails_(txt) { return (String(txt || "").match(EMAIL_RE) || []).filter(x => !OWN_MAIL.test(x)); }
async function ticketContact_(env, tid) {
  const c = await clFetch(env, `/conversations/${tid}?id_type=display_id&message_limit=1&per_page=1`, {});
  const root = c.data || c.payload || c;
  const ct = root.contact || (root.meta && root.meta.sender) || {};
  const email = ct.email || pickEmails_(JSON.stringify(root))[0] || "";
  const t = root.last_activity_at || root.updated_at || root.created_at || root.timestamp, last = typeof t === "number" ? (t < 1e12 ? t * 1000 : t) : (t ? Date.parse(t) : 0);
  return { id: root.id || tid, display: root.display_id || tid, email, name: ct.name || "", status: String(root.status || ""), last: last || 0 };
}
// Tickets of this customer from the last days: found through alerts in Slack and through Commslayer's search, then checked one by one.
async function recentTicketIds_(env, email, order) {
  const ids = [], add = id => { id = String(id || ""); if (/^\d{5,}$/.test(id) && ids.indexOf(id) === -1) ids.push(id); };
  const days = Math.max(1, Number(env.DESIGN_THREAD_DAYS) || 7);
  if (env.SLACK_SEARCH_TOKEN) {
    const since = new Date(Date.now() - (days + 1) * 86400000).toISOString().slice(0, 10), allow = allowedChannels_(env);
    for (const q of [email, order].filter(Boolean)) {
      try {
        const r = await slackUser_(env, "search.messages", { query: `${q} after:${since}`, count: "20", sort: "timestamp", sort_dir: "desc" });
        ((r.messages && r.messages.matches) || []).filter(m => allow.has(m.channel && m.channel.id)).forEach(m => String(m.text || "").replace(/conversations\/(\d{5,})/g, (x, id) => { add(id); return x; }));
      } catch (err) { /* Slack search is a help only */ }
    }
  }
  const pull = r => { const list = (r && ((r.payload && (r.payload.conversations || r.payload)) || r.data || r.conversations)) || []; (Array.isArray(list) ? list : []).slice(0, 10).forEach(c => add(c.display_id || c.id)); };
  for (const q of [email, order].filter(Boolean)) {
    try { pull(await clFetch(env, `/conversations/search?q=${encodeURIComponent(q)}`, {})); } catch (err) { /* this lookup may not exist on this account */ }
  }
  return ids.slice(0, 8);
}
// Who is the customer for this order? From the thread, from alerts and tickets that mention the order, never from a guess.
async function findOrderCustomer_(env, order, threadText) {
  const out = { tids: [], email: "", name: "" };
  const take = txt => {
    String(txt || "").replace(/conversations\/(\d{5,})/g, (m, id) => { if (out.tids.indexOf(id) === -1) out.tids.push(id); return m; });
    if (!out.email) out.email = pickEmails_(txt)[0] || "";
    if (!out.name) out.name = ((String(txt || "").match(/Customer:\s*([^\n*<\[]+)/i) || [])[1] || "").trim();
  };
  take(threadText);
  if (order && !out.tids.length && !out.email && env.SLACK_SEARCH_TOKEN) {
    try {
      const since = new Date(Date.now() - 60 * 86400000).toISOString().slice(0, 10), allow = allowedChannels_(env);
      const r = await slackUser_(env, "search.messages", { query: `${order} after:${since}`, count: "30", sort: "timestamp", sort_dir: "desc" });
      ((r.messages && r.messages.matches) || []).filter(m => allow.has(m.channel && m.channel.id) && new RegExp("#?" + order + "\\b").test(m.text || "")).forEach(m => take(m.text));
    } catch (err) { /* the search is a help only */ }
  }
  if (order && !out.tids.length && !out.email) {
    try {
      const r = await clFetch(env, `/conversations/search?q=${encodeURIComponent(order)}`, {});
      const list = (r.payload && (r.payload.conversations || r.payload)) || r.data || r.conversations || [];
      (Array.isArray(list) ? list : []).slice(0, 5).forEach(c => { const id = c.display_id || c.id; if (id && out.tids.indexOf(String(id)) === -1) out.tids.push(String(id)); });
    } catch (err) { /* this lookup may not exist on this account: the command then asks for the email */ }
  }
  return out;
}
async function designerDraft_(env, e, text, say) {
  const parentTs = e.thread_ts || e.ts;
  const rep = await slack(env, "conversations.replies", { channel: e.channel, ts: parentTs, limit: "30" });
  const msgs = rep.messages || [], parent = msgs[0] || {};
  const flat = m => [m.text || "", ...(m.attachments || []).map(a => a.text || a.fallback || "")].join(" ");
  const threadText = msgs.map(flat).join("\n");
  const cmd = text.replace(DESIGN_DRAFT_RE, "").replace(/^\s*(?:an?\s+)?(?:email|message|reply|note|text)\b/i, "").replace(/^\s*(?:to the customer\s*)?/i, "").trim();
  const order = designOrderNum_(cmd) || designOrderNum_(threadText);
  const given = (cmd.match(EMAIL_RE) || [])[0] || "";
  if (!order && !given) return await say("Tell me the order number, for example: draft a message for order 226618, ask them to send the photo they want as the main picture.");
  const who = await findOrderCustomer_(env, order, threadText);
  let email = given || who.email, name = who.name, existing = null, a = null, oldest = null;
  const days = Math.max(1, Number(env.DESIGN_THREAD_DAYS) || 7), limit = Date.now() - days * 86400000;
  const named = (cmd.match(/(?:ticket|conversations\/|CL\s*#?)\s*#?(\d{5,})/i) || [])[1] || "";                 // a ticket named in the command is always used
  const tried = [];
  const consider = async (tid, explicit) => {
    if (tried.indexOf(String(tid)) !== -1) return; tried.push(String(tid));
    try {
      const c = await ticketContact_(env, tid);
      if (email && c.email && c.email.toLowerCase() !== email.toLowerCase()) return;                      // another customer's ticket
      if (!explicit && c.last && c.last < limit) { if (!oldest || c.last > oldest.last) oldest = c; return; }   // older than the window: not used
      if (!email) email = c.email; if (!name) name = c.name;
      if (explicit || !existing || (c.last || 0) > (existing.last || 0)) existing = Object.assign(c, { explicit: !!explicit });
    } catch (err) { /* try the next ticket */ }
  };
  if (named) await consider(named, true);
  for (const tid of who.tids.slice(0, 4)) await consider(tid, false);
  if (!existing && email) for (const tid of await recentTicketIds_(env, email, order)) await consider(tid, false);
  if (!email) return await say("I could not find the customer's email for order #" + order + ", so I cannot write to them yet. Give it to me and I will draft it, for example: draft email name@example.com, ask them to send the photo they want as the main picture.");
  if (existing) { try { a = analyze(await getTicket(env, existing.display)); } catch (err) { a = null; } }
  const first = (name || "").trim().split(/\s+/)[0] || "";
  const instruction = cmd.replace(EMAIL_RE, "").replace(/\border\s*(?:number|no\.?|#)?\s*#?\d{5,7}\b/ig, "").replace(/^\s*(?:for|about|:|,|-)+\s*/i, "").trim() ||
    "Ask them for what the team note says is needed.";
  const input = `Customer first name: ${first || "unknown"}\nOrder: #${order || "unknown"}\n\nTeam note (internal, do not repeat names or tags):\n${(parent.text || "").slice(0, 900)}\n\n` + (a ? `Recent ticket messages:\n${a.text.slice(0, 1200)}\n\n` : "") + `What to write (carry this out):\n${instruction.slice(0, 900)}`;
  const middle = designMiddle_(cleanDraft_(await bigAi_(env, STYLE + "\n\n" + POLICY + "\n\n" + DESIGN_NOTE, input, 350)));
  const title = designTitle_(threadText);
  const out = (first ? "Hello " + first + "," : "Hello,") + "\n\nWe received your revision request regarding your order #" + (order || "") + (title ? " for " + title : "") + ".\n\n" + middle;
  const id = "d" + Date.now();
  const ageDays = existing && existing.last ? Math.max(0, Math.round((Date.now() - existing.last) / 86400000)) : null;
  const d = { kind: "design", convId: existing ? existing.id : null, tid: existing ? String(existing.display) : "", email, name, order, text: out, channel: e.channel, threadTs: parentTs, canSend: true,
    ageDays, days, oldTid: !existing && oldest ? String(oldest.display) : "", oldAge: !existing && oldest ? Math.round((Date.now() - oldest.last) / 86400000) : null };
  await env.KV.put("draft:" + id, JSON.stringify(d), { expirationTtl: 172800 });
  await postPreview_(env, e.channel, parentTs, id, d, "");
}
// "@bot tracking 92419999920412573044299382 order 212622": a ready message with the tracking link for a replacement, with the same Send buttons as the designer drafts. Nothing is sent until someone clicks Send.
// ---- time sensitive flag: "@Escalation Triage TS 951918 why" sends the ticket to the time-sensitive channel and pings Chichi ----
const TS_RE = /^\s*(?:ts|time[\s-]*sensitive)\b[\s:#-]*/i;
async function timeSensitive_(env, e, text, say) {
  const channel = env.TS_CHANNEL || "C0CRUA1CC21";
  const cmd = text.replace(TS_RE, "").trim();
  let tid = (cmd.match(/conversations\/(\d+)/) || [])[1] || (cmd.replace(/<[^>]*>/g, " ").match(/#?\b(\d{5,8})\b/) || [])[1] || "";
  if (!tid && e.thread_ts) {                                                       // typed in the thread of an alert: read the ticket link from the alert above
    try {
      const r = await slack(env, "conversations.replies", { channel: e.channel, ts: e.thread_ts, limit: "1" });
      const m = (r.messages || [])[0] || {};
      const flat = [m.text || "", ...(m.attachments || []).map(a => a.text || a.fallback || "")].join(" ");
      tid = (flat.match(/conversations\/(\d+)/) || [])[1] || "";
    } catch (err) { tid = ""; }
  }
  if (!tid) return await say("Add the ticket number, for example `TS 951918 the customer wants the order stopped`. In the thread of an alert you can just type `TS` and I will read the ticket from the alert.");
  const note = cmd.replace(/<[^>]*>/g, " ").replace(/https?:\/\/\S+/g, " ").replace(new RegExp("#?\\b" + tid + "\\b"), " ").replace(/\s+/g, " ").trim().slice(0, 300);
  let prev = null; try { prev = JSON.parse((await env.KV.get("tsflag:" + tid)) || "null"); } catch (err) { prev = null; }
  if (prev) return await say("Ticket #" + tid + " was already flagged as time sensitive " + Math.max(1, Math.round((Date.now() - prev.at) / 60000)) + " minutes ago, so I did not post it again. It is in <#" + prev.ch + ">.");
  const link = "https://app.commslayer.com/app/accounts/7099/conversations/" + tid;
  const origin = /^[CG]/.test(String(e.channel)) ? "Flagged by <@" + e.user + "> in <#" + e.channel + ">, <" + batchLink_(e.channel, e.ts) + "|open the message>" : "Flagged by <@" + e.user + ">";
  const body = ":rotating_light: <@" + PEOPLE.chichi + "> *TIME SENSITIVE*\nTicket <" + link + "|#" + tid + ">" + (note ? "\nWhy: " + note : "") + "\n" + origin;
  try { await slack(env, "chat.postMessage", { channel, text: body, unfurl_links: false }, true); }
  catch (err) { return await say(":warning: I could not post in <#" + channel + ">: " + (err && err.message ? err.message : err) + ". Most likely I am not in that channel yet. Type /invite @Escalation Triage there and try again. Chichi was not notified, so please tell her directly."); }
  await kvSafe_(() => env.KV.put("tsflag:" + tid, JSON.stringify({ at: Date.now(), ch: channel }), { expirationTtl: 600 }));
  return await say(":rotating_light: Sent to <#" + channel + "> as time sensitive for ticket #" + tid + ". Chichi has been pinged. Keep working the ticket until she answers.");
}
async function trackingDraft_(env, e, text, say) {
  const parentTs = e.thread_ts || e.ts;
  let msgs = [];
  try { msgs = (await slack(env, "conversations.replies", { channel: e.channel, ts: parentTs, limit: "30" })).messages || []; } catch (err) { msgs = []; }
  const flat = m => [m.text || "", ...(m.attachments || []).map(a => a.text || a.fallback || "")].join(" ");
  const threadText = msgs.map(flat).join("\n");
  const cmd = text.replace(/^\s*(?:send\s+)?tracking\b[\s:#-]*/i, "").trim();
  const number = (cmd.match(/\b(\d{15,26})\b/) || [])[1] || "";
  const withoutNum = cmd.replace(number, " ");
  const order = designOrderNum_(withoutNum) || (withoutNum.match(/\b(\d{6})\b/) || [])[1] || designOrderNum_(threadText);
  if (!number) return await say("Give me the tracking number, for example: tracking 92419999920412573044299382 order 212622");
  if (!order) return await say("Give me the order number too, for example: tracking " + number + " order 212622");
  const given = (cmd.match(EMAIL_RE) || [])[0] || "";
  const who = await findOrderCustomer_(env, order, threadText);
  let email = given || who.email, name = who.name, existing = null, oldest = null;
  const days = Math.max(1, Number(env.DESIGN_THREAD_DAYS) || 7), limit = Date.now() - days * 86400000;
  const named = (cmd.match(/(?:ticket|conversations\/|CL\s*#?)\s*#?(\d{5,})/i) || [])[1] || "";
  const tried = [];
  const consider = async (tid, explicit) => {
    if (tried.indexOf(String(tid)) !== -1) return; tried.push(String(tid));
    try {
      const c = await ticketContact_(env, tid);
      if (email && c.email && c.email.toLowerCase() !== email.toLowerCase()) return;
      if (!explicit && c.last && c.last < limit) { if (!oldest || c.last > oldest.last) oldest = c; return; }
      if (!email) email = c.email; if (!name) name = c.name;
      if (explicit || !existing || (c.last || 0) > (existing.last || 0)) existing = Object.assign(c, { explicit: !!explicit });
    } catch (err) { /* try the next ticket */ }
  };
  if (named) await consider(named, true);
  for (const tid of who.tids.slice(0, 4)) await consider(tid, false);
  if (!existing && email) for (const tid of await recentTicketIds_(env, email, order)) await consider(tid, false);
  if (!email) return await say("I could not find the customer's email for order #" + order + ". Give it to me, for example: tracking " + number + " order " + order + " name@example.com");
  const first = (name || "").trim().split(/\s+/)[0] || "";
  const out = trackingText_(first, order, number);
  const id = "t" + Date.now();
  const ageDays = existing && existing.last ? Math.max(0, Math.round((Date.now() - existing.last) / 86400000)) : null;
  const d = { kind: "design", convId: existing ? existing.id : null, tid: existing ? String(existing.display) : "", email, name, order, text: out, channel: e.channel, threadTs: parentTs, canSend: true,
    ageDays, days, oldTid: !existing && oldest ? String(oldest.display) : "", oldAge: !existing && oldest ? Math.round((Date.now() - oldest.last) / 86400000) : null };
  await env.KV.put("draft:" + id, JSON.stringify(d), { expirationTtl: 172800 });
  await postPreview_(env, e.channel, parentTs, id, d, "");
}
function designBlocks_(text, id, d, attachOn) {
  const plain = t => ({ type: "plain_text", text: t }), els = [];
  if (d.convId) els.push({ type: "button", action_id: "send_reply", style: "primary", value: id, text: plain("Send in ticket #" + d.tid),
    confirm: { title: plain("Send to customer?"), text: { type: "mrkdwn", text: "This emails the customer in their existing ticket #" + d.tid + "." }, confirm: plain("Send"), deny: plain("Cancel") } });
  els.push({ type: "button", action_id: "send_new_email", style: d.convId ? undefined : "primary", value: id, text: plain("Send as new email"),
    confirm: { title: plain("Start a new email?"), text: { type: "mrkdwn", text: "This starts a NEW email to " + d.email + " from the support inbox." }, confirm: plain("Send"), deny: plain("Cancel") } });
  if (attachOn) els.push({ type: "button", action_id: "attach_files", value: id, text: plain((d.files || []).length ? "Attach files (" + d.files.length + ")" : "Attach files") });
  els.push({ type: "button", action_id: "edit_reply", value: id, text: plain("Edit") });
  els.push({ type: "button", action_id: "revise_reply", value: id, text: plain("Revise") });
  els.push({ type: "button", action_id: "skip_reply", value: id, text: plain("Skip") });
  els.forEach(x => { if (x.style === undefined) delete x.style; });
  return [{ type: "section", text: { type: "mrkdwn", text } }, { type: "actions", elements: els }];
}
// ---- Duplicate Order Detected (Shopify Flow post) -> email the customer, tick the post ----
// DUP_MODE in Cloudflare: "live" sends the email; anything else only posts the draft in the thread (a dry run).
// DUP_CHANNEL (optional): the channel the Flow posts in. The team and save channels are watched anyway.
function dupTexts_(o, out) {
  if (o === null || o === undefined) return out;
  if (typeof o === "string") return out;
  if (Array.isArray(o)) { o.forEach(x => dupTexts_(x, out)); return out; }
  if (typeof o === "object") Object.keys(o).forEach(k => { if (typeof o[k] === "string" && /^(text|fallback|title|value)$/.test(k)) out.push(o[k]); else dupTexts_(o[k], out); });
  return out;
}
function dupParse_(raw) {
  const t = raw.replace(/<mailto:([^|>]+)\|[^>]*>/g, "$1").replace(/<(https?:[^|>]+)\|([^>]*)>/g, "$2 $1");
  const order = (t.match(/Order:\s*\*?#?(\d{4,})/i) || t.match(/#(\d{5,})/) || [])[1] || "";
  const after = t.slice(Math.max(0, t.search(/Customer:/i)));
  const email = ((after.match(/[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}/) || [])[0] || "").toLowerCase();
  const reason = ((t.match(/Reason:\s*([^\n]+)/i) || [])[1] || "").trim();
  const pz = (reason.match(/same personalization:\s*([^)\n]+)/i) || [])[1] || "";
  const bits = pz.split("|"), kid = (bits[1] || bits[0] || "").split("~");
  const nice = s => String(s || "").replace(/[-_]+/g, " ").trim().replace(/\b\w/g, c => c.toUpperCase());
  // the name exactly as the Flow shows it: a "Customer name:" or "Name:" line, or the words next to the email on the Customer line
  const clean = s => String(s || "").replace(/[*_`]/g, " ").replace(/[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}/g, " ").replace(/mailto:|[<>()\[\]|]/g, " ").replace(/\s+/g, " ").trim();
  let nm = clean((t.match(/Customer name:\s*([^\n]+)/i) || t.match(/(?:^|\n)\s*\*?Name\*?:\s*([^\n]+)/i) || [])[1]);
  if (!nm) nm = clean((t.match(/Customer:\s*([^\n]+)/i) || [])[1]);
  const tok = nm.split(" ")[0] || "", first = /^[A-Za-z][A-Za-z'\-]{1,20}$/.test(tok) ? tok.charAt(0).toUpperCase() + tok.slice(1).toLowerCase() : "";
  return { order, email, reason, first, child: kid[0] ? nice(kid[0]) : "", inOrder: /in-order/i.test(reason) };
}
function dupEmail_(d, first) {
  const who = d.child ? "the same personalized book for " + d.child : "the same personalized book twice";
  const lead = d.inOrder ? "We noticed that order #" + d.order + " includes " + who + (d.child ? " twice." : ".")
                         : "We noticed that order #" + d.order + " and another recent order are for " + who + ".";
  return ["Hi " + (first || "there") + ",", "",
    "Thank you for your order. " + lead + " If that was intentional, there is nothing you need to do.", "",
    "If one was added by mistake, just reply to this email and let us know. We can switch the extra book to a different book for the same child, switch it to a book for another child, or convert it into 110% store credit for a future order.", "",
    "Orders move through our system quickly, so if we do not hear back within 24 hours, we will process the order as it is.", "",
    "Warm regards,", "TMT II Customer Experience Team"].join("\n");
}
async function dupFirstName_(env, email) {
  try {
    const r = await clFetch(env, "/contacts/search?q=" + encodeURIComponent(email), {});
    const list = r.payload || r.data || r.contacts || r, c = (Array.isArray(list) ? list : (list.contacts || list.payload || []))[0] || {};
    const n = String(c.name || "").trim().split(/\s+/)[0];
    return /^[A-Za-z][A-Za-z'\-]{1,20}$/.test(n) ? n : "";
  } catch (err) { return ""; }
}
async function dupFlow_(env, e) {
  const raw = [e.text || ""].concat(dupTexts_([e.attachments, e.blocks], [])).join("\n");
  if (!/Duplicate Order Detected/i.test(raw)) return false;
  const watched = [env.WATCH_CHANNEL, env.SAVE_CHANNEL, env.DUP_CHANNEL].filter(Boolean);
  if (watched.length && watched.indexOf(e.channel) === -1) return false;
  if (await env.KV.get("paused")) return true;
  const d = dupParse_(raw);
  if (!d.order || !d.email) { await logError_(env, "lastDupError", "could not read order or email from: " + raw.slice(0, 200)); return true; }
  if (flowIgnored_(env, d.email)) return true;
  // the Flow often posts the same alert twice at once: only the earliest one is handled
  try {
    const h = await slack(env, "conversations.history", { channel: e.channel, latest: e.ts, oldest: String(Number(e.ts) - 180), inclusive: "true", limit: "50" });
    const twin = (h.messages || []).some(m => m.ts !== e.ts && Number(m.ts) < Number(e.ts) && /Duplicate Order Detected/i.test(JSON.stringify(m)) && JSON.stringify(m).indexOf(d.order) !== -1);
    if (twin) return true;
  } catch (err) { /* the saved check below still protects against repeats */ }
  const key = "dup2:" + d.order + ":" + d.email;
  if (await env.KV.get(key)) return true;
  if (env.DUP_MODE === "live") await kvSafe_(() => env.KV.put(key, "1", { expirationTtl: 30 * 86400 }));
  if (await flowSkip_(env, e, d.email, "duplicate order")) return true;
  const first = d.first || await dupFirstName_(env, d.email), body = dupEmail_(d, first);
  const say = text => slack(env, "chat.postMessage", { channel: e.channel, thread_ts: e.ts, text, unfurl_links: false }, true);
  if (env.DUP_MODE !== "live") {
    await say(":email: *Dry run, nothing was sent.* This is the email I would send to " + d.email + ":\n" + body.split("\n").map(l => "> " + l).join("\n"));
    return true;
  }
  const made = await createCustomerEmail_(env, { email: d.email, name: first, order: d.order });
  await sendReply(env, made.id, body + "\n", false);
  await flowMark_(env, d.email, "duplicate order");
  try { await sendReply(env, made.id, "Sent automatically from the Duplicate Order Detected alert in Slack. If the customer does not reply within 24 hours the order processes as it is.", true); } catch (err) { /* the email already went */ }
  // give the ticket to Chrissy so she answers the customer's reply; which request shape this account accepts is not known, so each is tried and the working one is remembered
  const aid = Number(env.CHRISSY_ID) || 6712, tries = [["PATCH", "/conversations/" + made.id, { ai_agent_id: aid }], ["POST", "/conversations/" + made.id + "/assign_ai_agent", { ai_agent_id: aid }], ["PATCH", "/conversations/" + made.id, { conversation: { ai_agent_id: aid } }]];
  let assigned = "no";
  const k0 = Number(await env.KV.get("dupAssignShape")), order = tries.map((x, i) => i);
  if (Number.isInteger(k0) && k0 >= 0 && k0 < tries.length) order.splice(order.indexOf(k0), 1), order.unshift(k0);
  for (const i of order) {
    try { await clFetch(env, tries[i][1], { method: tries[i][0], body: JSON.stringify(tries[i][2]) }); assigned = "yes"; await kvSafe_(() => env.KV.put("dupAssignShape", String(i))); break; }
    catch (err) { await logError_(env, "lastDupAssign", "shape " + i + ": " + err.message); }
  }
  try { await clFetch(env, "/conversations/" + made.id, { method: "PATCH", body: JSON.stringify({ status: "resolved" }) }); } catch (err) { /* a reply reopens it anyway */ }
  try { await slack(env, "reactions.add", { channel: e.channel, timestamp: e.ts, name: "white_check_mark" }, true); } catch (err) { /* already ticked */ }
  await say(":email: Emailed " + d.email + " (ticket #" + (made.display_id || made.id) + (assigned === "yes" ? ", Chrissy assigned" : ", could not assign Chrissy, she picks it up when the customer replies") + "). If there is no reply in 24 hours the order processes as it is.");
  return true;
}

// internal accounts: orders placed by these addresses never get an email or a note from the Flow alerts. Add more in Cloudflare with FLOW_IGNORE_EMAILS (comma separated).
function flowIgnored_(env, email) {
  const list = ["aviel600@gmail.com"].concat(String(env.FLOW_IGNORE_EMAILS || "").split(",")).map(x => x.trim().toLowerCase()).filter(Boolean);
  return list.indexOf(String(email || "").trim().toLowerCase()) !== -1;
}
// one email per customer from these Flow alerts: if the duplicate or address flow already emailed this address, it is not emailed again
async function flowSkip_(env, e, email, kind) {
  const prev = await env.KV.get("emailed:" + email);
  if (!prev) return false;
  let when = "", from = "an earlier alert";
  try { const j = JSON.parse(prev); if (j.at) when = " on " + new Date(j.at).toISOString().slice(0, 10); if (j.kind) from = "the " + j.kind + " alert"; } catch (err) { /* keep the plain wording */ }
  try { await slack(env, "chat.postMessage", { channel: e.channel, thread_ts: e.ts, text: ":no_entry: Not emailed. " + email + " was already emailed" + when + " from " + from + ", so they get no second email.", unfurl_links: false }, true); } catch (err) { /* the skip still stands */ }
  return true;
}
async function flowMark_(env, email, kind) {
  await kvSafe_(() => env.KV.put("emailed:" + email, JSON.stringify({ at: Date.now(), kind }), { expirationTtl: (Number(env.FLOW_EMAIL_DAYS) || 14) * 86400 }));
}
// ---- Chargeback alert (Flow or Chargeflow post) -> email the customer to ask what went wrong and point them to the priority address, tick the post ----
// CB_MODE in Cloudflare: "live" sends the email; anything else only posts the draft in the thread (a dry run).
// CB_CHANNEL (optional): the channel the chargeback alert posts in. CB_EMAIL (optional): the VIP address, default tmtcgpt@gmail.com.
function cbEmail_(env, d) {
  const vip = String(env.CB_EMAIL || "tmtcgpt@gmail.com").trim();
  return [d.first ? "Hi " + d.first + "," : "Hello,", "",
    "We are so sorry to see that you opened a dispute on your order #" + d.order + ". We would love to know what the issue is. We are always very responsive, and we truly want to hear from our customers.", "",
    "If there has been any issue with your order, please list your concern in an email to our VIP customer email at " + vip + " and we will follow up within 3 hours.", "",
    "Warm regards,", "TMT II Customer Experience Team"].join("\n");
}
async function cbFlow_(env, e) {
  const raw = [e.text || ""].concat(dupTexts_([e.attachments, e.blocks], [])).join("\n");
  if (!/charge ?back|dispute/i.test(raw.slice(0, 600))) return false;
  if (/NEW SPECIALIST REQUEST|CALL ESCALATION|SAVE ATTEMPT|Duplicate Order Detected|Address Issue Detected|Fraud Risk Detected|Possible Lost Order|Sent automatically from|Dry run, nothing was sent|Emailed /i.test(raw)) return false;
  const watched = [env.WATCH_CHANNEL, env.SAVE_CHANNEL, env.DUP_CHANNEL, env.CB_CHANNEL].filter(Boolean);
  if (watched.length && watched.indexOf(e.channel) === -1) return false;
  if (await env.KV.get("paused")) return true;
  const say = text => slack(env, "chat.postMessage", { channel: e.channel, thread_ts: e.ts, text, unfurl_links: false }, true);
  const d = dupParse_(raw);
  const all = (raw.match(EMAIL_RE) || []).map(x => x.toLowerCase()).filter(x => !OWN_MAIL.test(x));
  const email = (d.email && !OWN_MAIL.test(d.email)) ? d.email : (all[0] || "");
  if (!d.order || !email) {
    await logError_(env, "lastCbError", "could not read order or email from: " + raw.slice(0, 200));
    const miss = !d.order && !email ? "the order number or the customer's email" : !email ? "a customer email" : "the order number";
    if (/charge ?back/i.test(raw.slice(0, 200))) { try { await say(":warning: Nothing was sent. This chargeback alert has no " + miss + (email ? "" : ", so I have nobody to email. Add a line such as `Customer: <email>` to the Flow's Slack message (use the Order > Email variable)") + "."); } catch (err) { /* logged above */ } }
    return true;
  }
  d.email = email;
  if (flowIgnored_(env, d.email)) return true;
  // the alert can be posted twice at once: only the earliest one is handled
  try {
    const h = await slack(env, "conversations.history", { channel: e.channel, latest: e.ts, oldest: String(Number(e.ts) - 180), inclusive: "true", limit: "50" });
    const twin = (h.messages || []).some(m => m.ts !== e.ts && Number(m.ts) < Number(e.ts) && /charge ?back|dispute/i.test(JSON.stringify(m).slice(0, 800)) && JSON.stringify(m).indexOf(d.order) !== -1 && !m.thread_ts);
    if (twin) return true;
  } catch (err) { /* the saved check below still protects against repeats */ }
  const key = "cb:" + d.order + ":" + d.email;
  if (await env.KV.get(key)) return true;
  if (env.CB_MODE === "live") await kvSafe_(() => env.KV.put(key, "1", { expirationTtl: 60 * 86400 }));
  const body = cbEmail_(env, d);
  if (env.CB_MODE !== "live") {
    await say(":email: *Dry run, nothing was sent.* This is the chargeback email I would send to " + d.email + " (order #" + d.order + "):\n" + body.split("\n").map(l => "> " + l).join("\n"));
    return true;
  }
  const made = await createCustomerEmail_(env, { email: d.email, name: d.first || "", order: d.order });
  await sendReply(env, made.id, body + "\n", false);
  await flowMark_(env, d.email, "chargeback");
  try { await sendReply(env, made.id, "Sent automatically from the chargeback alert in Slack. Chrissy is not assigned: chargebacks are handled by Chichi. Replies to the VIP email go to " + String(env.CB_EMAIL || "tmtcgpt@gmail.com") + ".", true); } catch (err) { /* the email already went */ }
  try { await clFetch(env, "/conversations/" + made.id, { method: "PATCH", body: JSON.stringify({ status: "resolved" }) }); } catch (err) { /* a reply reopens it anyway */ }
  try { await slack(env, "reactions.add", { channel: e.channel, timestamp: e.ts, name: "white_check_mark" }, true); } catch (err) { /* already ticked */ }
  await say(":email: Emailed " + d.email + " about the chargeback on order #" + d.order + " (ticket #" + (made.display_id || made.id) + "). They were pointed to the VIP email.");
  return true;
}

// ---- Address Issue Detected (Shopify Flow post) -> email the customer to confirm the address, tick the post ----
// ADDR_MODE in Cloudflare: "live" sends the email; anything else only posts the draft in the thread (a dry run).
// ADDR_CHANNEL (optional): the channel the Flow posts in. The team, save and duplicate channels are watched anyway.
function addrParse_(raw) {
  const base = dupParse_(raw.replace(/Address Issue Detected/ig, "Duplicate Order Detected"));
  const t = raw.replace(/<mailto:([^|>]+)\|[^>]*>/g, "$1").replace(/<(https?:[^|>]+)\|([^>]*)>/g, "$2 $1");
  const m = t.match(/Shipping Address:?\*?\s*\n([\s\S]*?)(?:\n\s*\n|\n\s*\*?Validation|$)/i);
  const lines = (m ? m[1] : "").split("\n").map(x => x.replace(/[*_`]/g, "").trim()).filter(Boolean);
  const status = ((t.match(/Validation Status:\s*\*?\s*([A-Za-z_ ]+)/i) || [])[1] || "").trim();
  return { order: base.order, email: base.email, first: base.first, lines, address: lines.join(", "), status };
}
async function addrSuggest_(address) {
  try {
    const u = "https://geocoding.geo.census.gov/geocoder/locations/onelineaddress?benchmark=Public_AR_Current&format=json&address=" + encodeURIComponent(address);
    const r = await fetch(u, { headers: { "User-Agent": "tmt-worker" } });
    if (!r.ok) return "";
    const j = await r.json(), hit = (((j || {}).result || {}).addressMatches || [])[0];
    if (!hit || !hit.matchedAddress) return "";
    const nice = String(hit.matchedAddress).toLowerCase().replace(/\b\w/g, c => c.toUpperCase()).replace(/, ([A-Za-z]{2}), /, (x, st) => ", " + st.toUpperCase() + " ");
    const norm = x => String(x).toLowerCase().replace(/[^a-z0-9]/g, "");
    return norm(nice) === norm(address) ? "" : nice;
  } catch (err) { return ""; }
}

// a clear typo: the service found a correction and only a few letters differ, with the same house number and zip
function addrClear_(typed, sug) {
  if (!sug) return false;
  const norm = x => String(x).toLowerCase().replace(/[^a-z0-9]/g, "");
  const a = norm(typed), b = norm(sug);
  const num = x => (String(x).match(/\d+/g) || []);
  const ta = num(typed), tb = num(sug);
  if (!ta.length || ta[0] !== tb[0] || ta[ta.length - 1] !== tb[tb.length - 1]) return false;
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i].concat(new Array(b.length).fill(0)));
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return dp[a.length][b.length] <= 4;
}
function addrEmail_(d, first) {
  const shown = d.lines.length ? d.lines.join("\n") : d.address;
  return ["Hi " + (first || "there") + ",", "",
    "Thank you for your order. Our address check flagged the delivery address on order #" + d.order + " as something that may need a second look:", "", shown, "",
    "If this looks incorrect, please reply with the full correct address. If it is correct, please ignore this email, there is nothing you need to do.", "",
    "If we do not hear back within 24 hours, we will assume the address is correct and will take no action. Please also note that once you approve your book, it goes straight into production and the address on file is the one it ships to, so any correction needs to reach us before then.", "",
    "Warm regards,", "TMT II Customer Experience Team"].join("\n");
}
async function addrFlow_(env, e) {
  const raw = [e.text || ""].concat(dupTexts_([e.attachments, e.blocks], [])).join("\n");
  if (!/Address Issue Detected/i.test(raw)) return false;
  const watched = [env.WATCH_CHANNEL, env.SAVE_CHANNEL, env.DUP_CHANNEL, env.ADDR_CHANNEL].filter(Boolean);
  if (watched.length && watched.indexOf(e.channel) === -1) return false;
  if (await env.KV.get("paused")) return true;
  const d = addrParse_(raw);
  if (!d.order || !d.email || !d.address) { await logError_(env, "lastDupError", "address flow could not read order, email or address from: " + raw.slice(0, 200)); return true; }
  if (flowIgnored_(env, d.email)) return true;
  try {
    const h = await slack(env, "conversations.history", { channel: e.channel, latest: e.ts, oldest: String(Number(e.ts) - 180), inclusive: "true", limit: "50" });
    const twin = (h.messages || []).some(m => m.ts !== e.ts && Number(m.ts) < Number(e.ts) && /Address Issue Detected/i.test(JSON.stringify(m)) && JSON.stringify(m).indexOf(d.order) !== -1);
    if (twin) return true;
  } catch (err) { /* the saved check below still protects against repeats */ }
  const key = "addr2:" + d.order + ":" + d.email;
  if (await env.KV.get(key)) return true;
  if (env.ADDR_MODE === "live") await kvSafe_(() => env.KV.put(key, "1", { expirationTtl: 30 * 86400 }));
  if (await flowSkip_(env, e, d.email, "address")) return true;
  const first = d.first || await dupFirstName_(env, d.email), body = addrEmail_(d, first);
  const say = text => slack(env, "chat.postMessage", { channel: e.channel, thread_ts: e.ts, text, unfurl_links: false }, true);
  if (env.ADDR_MODE !== "live") {
    await say(":email: *Dry run, nothing was sent.* This is the email I would send to " + d.email + ":\n" + body.split("\n").map(l => "> " + l).join("\n"));
    return true;
  }
  const made = await createCustomerEmail_(env, { email: d.email, name: first, order: d.order });
  await sendReply(env, made.id, body + "\n", false);
  await flowMark_(env, d.email, "address");
  try { await sendReply(env, made.id, "Sent automatically from the Address Issue Detected alert in Slack. Address on the order: " + d.address + ". The shipping address is changed only if the customer replies with a correction and the order is not yet approved or in production. If there is no reply, the order ships as it is.", true); } catch (err) { /* the email already went */ }
  const aid = Number(env.CHRISSY_ID) || 6712, tries = [["PATCH", "/conversations/" + made.id, { ai_agent_id: aid }], ["POST", "/conversations/" + made.id + "/assign_ai_agent", { ai_agent_id: aid }], ["PATCH", "/conversations/" + made.id, { conversation: { ai_agent_id: aid } }]];
  let assigned = "no";
  const k0 = Number(await env.KV.get("dupAssignShape")), order = tries.map((x, i) => i);
  if (Number.isInteger(k0) && k0 >= 0 && k0 < tries.length) order.splice(order.indexOf(k0), 1), order.unshift(k0);
  for (const i of order) {
    try { await clFetch(env, tries[i][1], { method: tries[i][0], body: JSON.stringify(tries[i][2]) }); assigned = "yes"; await kvSafe_(() => env.KV.put("dupAssignShape", String(i))); break; }
    catch (err) { await logError_(env, "lastDupAssign", "address shape " + i + ": " + err.message); }
  }
  try { await clFetch(env, "/conversations/" + made.id, { method: "PATCH", body: JSON.stringify({ status: "resolved" }) }); } catch (err) { /* a reply reopens it anyway */ }
  try { await slack(env, "reactions.add", { channel: e.channel, timestamp: e.ts, name: "white_check_mark" }, true); } catch (err) { /* already ticked */ }
  await say(":email: Emailed " + d.email + " (ticket #" + (made.display_id || made.id) + (assigned === "yes" ? ", Chrissy assigned" : ", could not assign Chrissy, she picks it up when the customer replies") + "). They have 24 hours or until they approve; if there is no reply the order ships as it is.");
  return true;
}

// ---- Possible Lost Order - Not Delivered After 20 Days (Shopify Flow post) -> one note in the thread, tag Chichi when it needs a look. No customer email.
// LOST_CHANNEL (optional): the channel the Flow posts in. LOST_MODE "off" switches it off. LOST_TAG_USER: who is tagged (default Chichi's member ID).
function lostParse_(raw) {
  const t = raw.replace(/<mailto:([^|>]+)\|[^>]*>/g, "$1").replace(/<(https?:[^|>]+)\|([^>]*)>/g, "$1").replace(/<(https?:[^>]+)>/g, "$1").replace(/[*`]/g, "");
  const pick = (re, src) => (((src === undefined ? t : src).match(re) || [])[1] || "").trim();
  const toDate = x => { const d = new Date(String(x || "").trim()); return isNaN(d) ? null : d; };
  const prodLine = pick(/Production:\s*(Yes|No)/i);
  const fstat = pick(/Fulfillment Status:\s*([A-Za-z_]+)/i).toUpperCase();
  // each "Fulfillment 1", "Fulfillment 2" ... block is one package
  const parts = t.split(/\n\s*Fulfillment\s+\d+\s*\n/i).slice(1);
  const fulfillments = parts.map(x => {
    const ev = x.match(/Latest recorded shipment event:\s*([A-Z_]+)\s+at\s+([^\n]+)/i);
    return {
      recordedAt: toDate(pick(/Fulfillment recorded[^:\n]*:\s*([^\n]+)/i, x)),
      number: pick(/Tracking\s*#:\s*([^\s|]+)/i, x), link: pick(/Link:\s*(https?:\/\/[^\s|]+)/i, x),
      status: pick(/shipment status:\s*([A-Za-z_]+)/i, x).toUpperCase(),
      eventStatus: ev ? ev[1].toUpperCase() : "", eventAt: ev ? toDate(ev[2]) : null
    };
  });
  const shipped = fulfillments.length > 0 || /^(FULFILLED|PARTIALLY_FULFILLED|PARTIAL)$/.test(fstat);
  return { order: pick(/Order:\s*#?(\d{4,})/i) || pick(/#(\d{5,})/), email: (pick(/Customer:\s*([^\s\n]+@[^\s\n]+)/i) || "").toLowerCase(),
           haveBlock: !!prodLine || !!fstat, production: /^yes$/i.test(prodLine), shipped, fstat, fulfillments };
}
function lostVerdict_(d, nowMs, user) {
  const tag = "<@" + user + "> ";
  const days = x => Math.floor((nowMs - x.getTime()) / 86400000);
  if (!d.shipped) {
    return d.production
      ? { tick: false, text: tag + ":factory: Not shipped after 20 days, but it is in production. Follow up with production on dispatch." }
      : { tick: false, text: tag + ":warning: Not shipped after 20 days and not in production. Please investigate what is holding it." };
  }
  const LABEL_ONLY = /^(CONFIRMED|LABEL_PRINTED|LABEL_PURCHASED|)$/;
  const lines = [];
  let allDelivered = d.fulfillments.length > 0, flag = false;
  d.fulfillments.forEach((f, i) => {
    const pk = d.fulfillments.length > 1 ? "Package " + (i + 1) + ": " : "";
    const link = f.link ? " Tracking: " + f.link : "";
    const delivered = /DELIVERED/.test(f.status) && !/FAILURE|ATTEMPT/.test(f.status);
    if (delivered) { lines.push(pk + "delivered."); return; }
    allDelivered = false;
    if (/FAILURE|ATTEMPTED/.test(f.status) || /FAILURE|ATTEMPTED/.test(f.eventStatus)) { flag = true; lines.push(pk + ":rotating_light: delivery problem (" + (f.eventStatus || f.status) + ")." + link); return; }
    const moved = f.eventAt && !LABEL_ONLY.test(f.eventStatus);
    if (moved) {
      const n = days(f.eventAt);
      if (n >= 7) { flag = true; lines.push(pk + ":rotating_light: stuck. The last tracking event (" + f.eventStatus + ") was " + n + " days ago, with no movement since. A replacement may be needed." + link); }
      else lines.push(pk + "moving. The last tracking event (" + f.eventStatus + ") was " + n + " day" + (n === 1 ? "" : "s") + " ago.");
      return;
    }
    const base = f.eventAt || f.recordedAt;
    if (!base) { flag = true; lines.push(pk + ":warning: shipped but I could not read a date. Please check it." + link); return; }
    const n = days(base);
    if (n >= 7) { flag = true; lines.push(pk + ":rotating_light: shipped " + n + " days ago and still not delivered. Shopify only shows the label as created (" + (f.eventStatus || f.status || "no event") + "), no real tracking movement. Please check the tracking." + link); }
    else lines.push(pk + "shipped " + n + " day" + (n === 1 ? "" : "s") + " ago and only the label is recorded, so movement is unknown. Leave it for now.");
  });
  if (!d.fulfillments.length) return { tick: false, text: tag + ":warning: It shows as shipped but the shipment details are missing from the alert. Please check it." };
  if (allDelivered) return { tick: true, text: tag + ":white_check_mark: Shows as delivered in Shopify. Nothing to do." };
  return { tick: !flag, text: tag + (flag ? "" : ":white_check_mark: ") + lines.join("\n") };
}
async function lostFlow_(env, e) {
  const raw = [e.text || ""].concat(dupTexts_([e.attachments, e.blocks], [])).join("\n");
  if (!/Possible Lost Order/i.test(raw)) return false;
  if (env.LOST_MODE === "off") return true;
  const watched = [env.WATCH_CHANNEL, env.SAVE_CHANNEL, env.DUP_CHANNEL, env.ADDR_CHANNEL, env.LOST_CHANNEL].filter(Boolean);
  if (watched.length && watched.indexOf(e.channel) === -1) return false;
  if (await env.KV.get("paused")) return true;
  const d = lostParse_(raw);
  const say = text => slack(env, "chat.postMessage", { channel: e.channel, thread_ts: e.ts, text, unfurl_links: false }, true);
  if (!d.order) { await logError_(env, "lastDupError", "lost order flow could not read the order from: " + raw.slice(0, 200)); return true; }
  if (flowIgnored_(env, d.email)) return true;
  try {
    const h = await slack(env, "conversations.history", { channel: e.channel, latest: e.ts, oldest: String(Number(e.ts) - 180), inclusive: "true", limit: "50" });
    const twin = (h.messages || []).some(m => m.ts !== e.ts && Number(m.ts) < Number(e.ts) && /Possible Lost Order/i.test(JSON.stringify(m)) && JSON.stringify(m).indexOf(d.order) !== -1);
    if (twin) return true;
  } catch (err) { /* the saved check below still protects against repeats */ }
  const key = "lost2:" + d.order;
  if (await env.KV.get(key)) return true;
  await kvSafe_(() => env.KV.put(key, "1", { expirationTtl: 30 * 86400 }));
  if (!d.haveBlock) { await say("I could not check order #" + d.order + ": this alert has no Production or Fulfilled lines yet. Add the production and shipping lines to the Flow message."); return true; }
  const v = lostVerdict_(d, Number(e.ts) * 1000, env.LOST_TAG_USER || "U0A7L9JF8KZ");
  await say(v.text);
  if (v.tick) { try { await slack(env, "reactions.add", { channel: e.channel, timestamp: e.ts, name: "white_check_mark" }, true); } catch (err) { /* already ticked */ } }
  return true;
}

// ===== Order desk: Reorder, Paid new order and Free new order go to Jim and Rio in Slack, free new orders are logged to a sheet, reorders are followed to the tracking number =====
// Cloudflare: ORDERDESK_REMIND (optional: only these member IDs get the daily reminders, e.g. Rio), ORDERDESK_CHANNEL (Jim and Rio's channel ID), ORDERDESK_USERS (their member IDs, comma separated), FREE_LOG_URL and FREE_LOG_KEY (the free-orders sheet script).
const OD_ISSUES = ["Lost in transit", "Delayed, no movement", "Returned to sender", "Delivered not received", "Damaged in transit", "Wrong book sent", "Print or binding defect", "Other"];
const OD_KIND = { reorder: { title: "Reorder", icon: ":repeat:", label: "Reorder" }, paid: { title: "Paid new order", icon: ":moneybag:", label: "Paid new order" }, free: { title: "Free new order", icon: ":gift:", label: "Free new order" } };
const odLink_ = x => { const m = String(x || "").match(/https?:\/\/[^\s<>|]+/i); return m ? m[0] : ""; };      // a pasted link (Slack's <url|text> form is fine)
const odNum_ = x => { const l = odLink_(x); if (l) return l; const m = String(x || "").replace(/[^0-9]/g, ""); return m.length >= 4 && m.length <= 7 ? "#" + m : ""; };   // an order number or a link
const odPing_ = env => String(env.ORDERDESK_USERS || "").split(",").map(x => x.trim()).filter(Boolean).map(x => "<@" + x + ">").join(" ");
const odT_ = t => ({ type: "plain_text", text: t });

async function odContext_(env, p) {
  const th = (p.message && (p.message.thread_ts || p.message.ts)) || "";
  let parent = "";
  try { const r = await slack(env, "conversations.replies", { channel: p.channel.id, ts: th, limit: "1" }); const m = (r.messages || [])[0] || {}; parent = [m.text || "", ...(m.attachments || []).map(a => a.text || a.fallback || "")].join("\n"); } catch (e) { /* the form still opens, just not pre-filled */ }
  const order = (parent.match(/Order:\s*\*?\s*#?(\d{4,7})/i) || parent.match(/order\s*#\s*(\d{4,7})/i) || parent.match(/#(\d{5,7})/) || [])[1] || "";
  const ticket = (parent.match(/https:\/\/app\.commslayer\.com\/[^\s>|]+conversations\/\d+/) || [])[0] || "";
  return { channel: p.channel.id, thread: th, ticket, order };
}
function odBuildView_(kind, ctx, vals) {
  vals = vals || {};
  const tv = id => (vals[id] && vals[id].v && vals[id].v.value) || "";
  const sv = id => (vals[id] && vals[id].v && vals[id].v.selected_option && vals[id].v.selected_option.value) || "";
  const inp = (id, label, extra, optional) => { const el = Object.assign({ type: "plain_text_input", action_id: "v" }, extra || {}); if (tv(id)) el.initial_value = tv(id); return { type: "input", block_id: id, optional: !!optional, label: odT_(label), element: el }; };
  const sel = (id, label, opts, dispatch) => { const el = { type: "static_select", action_id: "v", placeholder: odT_("Choose"), options: opts.map(o => ({ text: odT_(o), value: o })) }; const c = sv(id); if (c && opts.includes(c)) el.initial_option = { text: odT_(c), value: c }; const b = { type: "input", block_id: id, label: odT_(label), element: el }; if (dispatch) b.dispatch_action = true; return b; };
  const blocks = [inp("old", "Old order (number or link)", ctx.order ? { initial_value: tv("old") || "#" + ctx.order } : { placeholder: odT_("#224110") })];
  if (kind === "reorder") blocks.push(sel("issue", "What happened?", OD_ISSUES));
  if (kind === "paid") blocks.push(inp("neworder", "New order (number or link)", { placeholder: odT_("#230145 or a link") }));
  if (kind === "free") {
    blocks.push(inp("neworder", "New order (number or link)", { placeholder: odT_("#230145 or a link") }));
    blocks.push(sel("issue", "What was the issue?", OD_ISSUES));
    blocks.push(inp("why", "Why is it free?", { multiline: true }));
    blocks.push(sel("approved", "Did Chichi approve?", ["Yes", "No", "Not needed"], true));
    if (sv("approved") === "Not needed") blocks.push(inp("whynot", "Why was approval not needed?", { multiline: true }));
  }
  blocks.push(inp("note", "Notes (optional): anything Jim and Rio should know", { multiline: true }, true));
  return { type: "modal", callback_id: "od_modal", private_metadata: JSON.stringify({ kind, channel: ctx.channel, thread: ctx.thread, ticket: ctx.ticket, order: ctx.order }),
    title: odT_(OD_KIND[kind].title), submit: odT_("Send"), close: odT_("Cancel"), blocks };
}
async function odApprChange_(env, p, act) {
  if (!p.view) return;
  let meta = {}; try { meta = JSON.parse(p.view.private_metadata || "{}"); } catch (e) { meta = {}; }
  return await slack(env, "views.update", { view_id: p.view.id, hash: p.view.hash, view: odBuildView_(meta.kind, { channel: meta.channel, thread: meta.thread, ticket: meta.ticket, order: meta.order }, p.view.state.values) }, true);
}
async function odOpen_(env, p, act, user, kind) {
  if (!env.ORDERDESK_CHANNEL) return reply(p.response_url, "The order desk channel is not set up yet (ORDERDESK_CHANNEL in Cloudflare). Ask Chichi.");
  const ctx = await odContext_(env, p);
  return await slack(env, "views.open", { trigger_id: p.trigger_id, view: odBuildView_(kind, ctx) }, true);
}
// "Order managers" button: first pick what it is, then the form for that kind appears in the same window
async function odMenuOpen_(env, p, act, user) {
  if (!env.ORDERDESK_CHANNEL) return reply(p.response_url, "The order desk channel is not set up yet (ORDERDESK_CHANNEL in Cloudflare). Ask Chichi.");
  const ctx = await odContext_(env, p);
  const view = { type: "modal", callback_id: "od_menu_modal", private_metadata: JSON.stringify(ctx), title: odT_("Order managers"), submit: odT_("Close"), close: odT_("Cancel"),
    blocks: [{ type: "input", block_id: "type", dispatch_action: true, label: odT_("What is it?"), element: { type: "static_select", action_id: "od_type", placeholder: odT_("Choose"),
      options: [["reorder", "Reorder (internal, no design needed)"], ["paid", "Paid new order"], ["free", "Free new order"]].map(o => ({ text: odT_(o[1]), value: o[0] })) } }] };
  return await slack(env, "views.open", { trigger_id: p.trigger_id, view }, true);
}
async function odTypeChange_(env, p, act) {
  const kind = act.selected_option && act.selected_option.value;
  if (!OD_KIND[kind] || !p.view) return;
  let ctx = {}; try { ctx = JSON.parse(p.view.private_metadata || "{}"); } catch (e) { ctx = {}; }
  return await slack(env, "views.update", { view_id: p.view.id, hash: p.view.hash, view: odBuildView_(kind, ctx) }, true);
}

async function odSubmit_(env, p) {
  const v = p.view.state.values, meta = JSON.parse(p.view.private_metadata || "{}"), user = p.user.id, kind = meta.kind;
  const val = id => ((v[id] && v[id].v && v[id].v.value) || "").trim();
  const pick = id => (v[id] && v[id].v && v[id].v.selected_option && v[id].v.selected_option.value) || "";
  const post = (text, extra) => slack(env, "chat.postMessage", Object.assign({ channel: meta.channel, thread_ts: meta.thread, text }, extra || {}), true);
  const old = odNum_(val("old")), neu = odNum_(val("neworder"));
  if (!old) return await post("<@" + user + "> the old order \"" + val("old") + "\" does not look right (use the order number or paste a link), so nothing was sent. Please press the button again.");
  if ((kind === "paid" || kind === "free") && !neu) return await post("<@" + user + "> the new order \"" + val("neworder") + "\" does not look right (use the order number or paste a link), so nothing was sent. Please press the button again.");
  if (!meta.ticket && /app\.commslayer\.com\/[^\s]*conversations\/\d+/.test(old)) meta.ticket = old;   // a pasted ticket link works as the ticket
  const rec = { id: "od" + Date.now(), kind, old, newOrder: neu, issue: pick("issue"), note: val("note"), why: val("why"), approved: pick("approved"), approvedWhy: val("whynot"), by: user, byName: p.user.name || p.user.username || user,
    ticket: meta.ticket || "", srcChannel: meta.channel, srcThread: meta.thread, at: Date.now(), pushed: false, cardChannel: env.ORDERDESK_CHANNEL };
  if (kind === "reorder") {                                   // find the customer's latest ticket now, so the tracking message can go there later without anyone looking for it
    try {
      const o = odLink_(old) ? "" : old.replace("#", ""), tid0 = (String(rec.ticket || old).match(/conversations\/(\d+)/) || [])[1] || "";
      let c = null, who = null;
      if (tid0) { try { c = await ticketContact_(env, tid0); } catch (e) { c = null; } }
      if (!c) {
        who = o ? await findOrderCustomer_(env, o, "") : { tids: [], email: "", name: "" };
        let ids = (who.tids || []).slice(0, 4);
        if (!ids.length && who.email) ids = await recentTicketIds_(env, who.email, o);
        for (const t of ids.slice(0, 5)) { try { const x = await ticketContact_(env, t); if (!c || (x.last || 0) > (c.last || 0)) c = x; } catch (e) { /* try the next */ } }
      }
      if (c) { rec.convId = c.id; rec.tid = String(c.display); rec.email = c.email || (who && who.email) || ""; rec.name = c.name || (who && who.name) || ""; if (!rec.ticket) rec.ticket = "https://app.commslayer.com/app/accounts/7099/conversations/" + c.display; }
      else if (who && who.email) { rec.email = who.email; rec.name = who.name || ""; }
    } catch (e) { /* the card still goes out; the tracking step explains what is missing */ }
  }
  const K = OD_KIND[kind];
  const lines = [K.icon + " *" + K.label + "* for order " + old + (neu ? " → new order " + neu : "")];
  if (rec.issue) lines.push("*What happened:* " + rec.issue);
  if (rec.why) lines.push("*Why free:* " + rec.why + " (Chichi approved: " + rec.approved + (rec.approved === "Not needed" && rec.approvedWhy ? ". Why not needed: " + rec.approvedWhy : "") + ")");
  if (rec.note) lines.push("*Note:* " + rec.note);
  if (rec.ticket) lines.push("*Ticket:* " + rec.ticket);
  let link = ""; try { link = (await slack(env, "chat.getPermalink", { channel: meta.channel, message_ts: meta.thread })).permalink || ""; } catch (e) { /* the card still works */ }
  lines.push("*Sent by:* <@" + user + ">" + (link ? " | <" + link + "|open the thread>" : ""));
  lines.push(kind === "reorder" ? "_Internal order: the customer gets no tracking automatically. After you push it, click Pushed and add the new order number. When you later add the tracking number, the customer is emailed automatically._"
                                : "_The customer gets their tracking automatically. Click Pushed when it is pushed._");
  const text = (odPing_(env) ? odPing_(env) + " " : "") + lines.join("\n");
  const btn = (id, label, style) => Object.assign({ type: "button", action_id: id, value: rec.id, text: odT_(label) }, style ? { style } : {});
  let card;
  try { card = await slack(env, "chat.postMessage", { channel: env.ORDERDESK_CHANNEL, text, blocks: [{ type: "section", text: { type: "mrkdwn", text } }, { type: "actions", elements: [btn("od_pushed", "Pushed", "primary")] }] }, true); }
  catch (e) { return await post("<@" + user + "> I could not post to the order desk channel (" + e.message + "), so nothing was sent. Tell Chichi: the Slack app may need to be added to that channel."); }
  rec.cardTs = card.ts; rec.text = text;
  await kvSafe_(() => env.KV.put("odc:" + rec.id, JSON.stringify(rec), { expirationTtl: 90 * 86400 }));
  const out = [":white_check_mark: Sent to the order desk by <@" + user + ">: *" + K.label + "* for order " + old + (neu ? " → " + neu : "") + "."];
  if (kind === "free") {
    const res = await odLogFree_(env, rec);
    if (res.sheet === "ok") out.push("Saved to the free-orders sheet.");
    else out.push(":warning: " + (res.sheet === "off" ? "The free-orders sheet is not connected yet (FREE_LOG_URL), so this is only saved in the app." : "The free-orders sheet did not accept it, so this is only saved in the app.") + " Tell Chichi.");
  }
  return await post(out.join("\n"));
}

async function odLogFree_(env, rec) {
  const res = { sheet: "off" };
  const flat = { date: scStamp_(rec.at), old_order: rec.old, new_order: rec.newOrder, issue: rec.issue, reason: rec.why + (rec.approved === "Not needed" && rec.approvedWhy ? " (approval not needed: " + rec.approvedWhy + ")" : ""), approved: rec.approved, submitted_by: rec.byName, ticket_link: rec.ticket };
  if (env.FREE_LOG_URL) {
    try {
      const r = await fetch(env.FREE_LOG_URL, { method: "POST", headers: { "Content-Type": "text/plain" }, body: JSON.stringify(Object.assign({ key: env.FREE_LOG_KEY || "" }, flat)), redirect: "follow" });
      const t = await r.text(); res.sheet = r.ok && !/"ok"\s*:\s*false/.test(t) ? "ok" : "failed";
    } catch (e) { res.sheet = "failed"; }
  }
  await kvSafe_(async () => {                       // the app's own copy, so nothing is lost if the sheet is down
    let arr = []; try { arr = JSON.parse((await env.KV.get("freeorders")) || "[]"); } catch (e) { arr = []; }
    arr.push(Object.assign({ t: rec.at, sheet: res.sheet }, flat)); if (arr.length > 500) arr = arr.slice(-500);
    await env.KV.put("freeorders", JSON.stringify(arr));
  });
  return res;
}

async function odGet_(env, id) { try { return JSON.parse((await env.KV.get("odc:" + id)) || "null"); } catch (e) { return null; } }
async function odSave_(env, rec) { await kvSafe_(() => env.KV.put("odc:" + rec.id, JSON.stringify(rec), { expirationTtl: 90 * 86400 })); }
async function odUpdateCard_(env, rec, extraLine, buttons) {
  const text = rec.text + (extraLine ? "\n" + extraLine : "");
  const blocks = [{ type: "section", text: { type: "mrkdwn", text } }];
  if (buttons && buttons.length) blocks.push({ type: "actions", elements: buttons });
  try { await slack(env, "chat.update", { channel: rec.cardChannel, ts: rec.cardTs, text, blocks }, true); } catch (e) { /* the thread note still records it */ }
  rec.text = text;
}

async function odPushedClick_(env, p, act, user) {
  const rec = await odGet_(env, act.value);
  if (!rec) return reply(p.response_url, "I could not find this order desk card any more. Ask Chichi.");
  if (p.channel && p.channel.id !== rec.cardChannel) return reply(p.response_url, "This card only works in the order desk channel.");
  if (rec.pushed) return reply(p.response_url, "Already marked as pushed.");
  if (rec.kind === "reorder") {
    const view = { type: "modal", callback_id: "od_push_modal", private_metadata: JSON.stringify({ id: rec.id }), title: odT_("Pushed"), submit: odT_("Save"), close: odT_("Cancel"),
      blocks: [{ type: "input", block_id: "neworder", label: odT_("New (internal) order, number or link"), element: { type: "plain_text_input", action_id: "v", placeholder: odT_("#230145") } }] };
    return await slack(env, "views.open", { trigger_id: p.trigger_id, view }, true);
  }
  rec.pushed = true; rec.pushedAt = Date.now();
  await odUpdateCard_(env, rec, ":white_check_mark: *Pushed* by <@" + user + ">. Nothing more to do.", []);
  await odSave_(env, rec);
}

// someone pushed with the wrong new order number: Edit opens the same box with the saved number filled in
async function odEditPushOpen_(env, p, act, user) {
  const rec = await odGet_(env, act.value);
  if (!rec) return reply(p.response_url, "I could not find this order desk card any more. Ask Chichi.");
  if (p.channel && p.channel.id !== rec.cardChannel) return reply(p.response_url, "This card only works in the order desk channel.");
  if (!rec.pushed) return reply(p.response_url, "Press Pushed first.");
  if (rec.tracking) return reply(p.response_url, "The tracking number was already added and the customer emailed, so the order number can no longer be edited here. Ask Chichi if it is wrong.");
  const view = { type: "modal", callback_id: "od_push_modal", private_metadata: JSON.stringify({ id: rec.id, edit: true }), title: odT_("Edit order"), submit: odT_("Save"), close: odT_("Cancel"),
    blocks: [{ type: "input", block_id: "neworder", label: odT_("New (internal) order, number or link"), element: { type: "plain_text_input", action_id: "v", initial_value: String(rec.newOrder || "") } }] };
  return await slack(env, "views.open", { trigger_id: p.trigger_id, view }, true);
}
async function odPushSubmit_(env, p) {
  const meta = JSON.parse(p.view.private_metadata || "{}"), user = p.user.id, v = p.view.state.values;
  const rec = await odGet_(env, meta.id); if (!rec) return;
  const neu = odNum_((v.neworder && v.neworder.v && v.neworder.v.value) || "");
  const say = text => slack(env, "chat.postMessage", { channel: rec.cardChannel, thread_ts: rec.cardTs, text }, true);
  if (!neu) return await say("<@" + user + "> that order does not look right (use the order number or paste a link), so I did not save it. Press Pushed again.");
  const trackBtn = { type: "button", action_id: "od_tracking", value: rec.id, style: "primary", text: odT_("Add tracking") };
  const editBtn = { type: "button", action_id: "od_edit_push", value: rec.id, text: odT_("Edit order") };
  if (meta.edit) {                                           // correcting a number that was already saved: reminders and dates stay as they were
    if (rec.tracking) return await say("<@" + user + "> the tracking number was already added, so I did not change the order number.");
    const was = rec.newOrder || "";
    rec.newOrder = neu;
    rec.text = String(rec.text || "").replace(/:white_check_mark: \*Pushed\*[^\n]*/, ":white_check_mark: *Pushed* as order " + neu + " (corrected by <@" + user + ">). Waiting for the tracking number: click *Add tracking* when it ships: the customer is emailed automatically.");
    await odUpdateCard_(env, rec, "", [trackBtn, editBtn]);
    await odSave_(env, rec);
    return await say("<@" + user + "> changed the new order from " + (was || "nothing") + " to " + neu + ".");
  }
  rec.pushed = true; rec.pushedAt = Date.now(); rec.lastRemind = rec.pushedAt; rec.newOrder = neu;
  await odUpdateCard_(env, rec, ":white_check_mark: *Pushed* by <@" + user + "> as order " + neu + ". Waiting for the tracking number: click *Add tracking* when it ships: the customer is emailed automatically.", [trackBtn, editBtn]);
  await odSave_(env, rec);
  await kvSafe_(async () => { let l = []; try { l = JSON.parse((await env.KV.get("odopen")) || "[]"); } catch (e) { l = []; } if (l.indexOf(rec.id) === -1) l.push(rec.id); await env.KV.put("odopen", JSON.stringify(l)); });
}

async function odTrackOpen_(env, p, act, user) {
  const rec = await odGet_(env, act.value);
  if (!rec) return reply(p.response_url, "I could not find this order desk card any more. Ask Chichi.");
  if (p.channel && p.channel.id !== rec.cardChannel) return reply(p.response_url, "This card only works in the order desk channel.");
  if (rec.tracking) return reply(p.response_url, "The tracking number was already added.");
  const view = { type: "modal", callback_id: "od_track_modal", private_metadata: JSON.stringify({ id: rec.id }), title: odT_("Add tracking"), submit: odT_("Send to customer"), close: odT_("Cancel"),
    blocks: [{ type: "input", block_id: "tracking", label: odT_("Tracking number"), element: { type: "plain_text_input", action_id: "v", placeholder: odT_("92419999920412573044299382") } }] };
  return await slack(env, "views.open", { trigger_id: p.trigger_id, view }, true);
}

function trackingText_(first, order, number) {
  const ord = /^\d{4,7}$/.test(String(order || "")) ? " for order #" + order : "";
  const link = "https://tools.usps.com/go/TrackConfirmAction_input?qtc_tLabels1=" + number;
  return (first ? "Hello " + first + "," : "Hello,") + "\n\nGood news, your replacement" + ord + " is on its way. You can track it here:\n" + link +
    "\n\nTracking updates can pause for up to 48 hours while the package is moving, which is normal. Please allow 3 to 5 business days for delivery. If it has not arrived by then, just reply to this email and we will look into it right away.";
}
async function odTrackSubmit_(env, p) {
  const meta = JSON.parse(p.view.private_metadata || "{}"), user = p.user.id, v = p.view.state.values;
  const rec = await odGet_(env, meta.id); if (!rec) return;
  const say = text => slack(env, "chat.postMessage", { channel: rec.cardChannel, thread_ts: rec.cardTs, text }, true);
  const num = String((v.tracking && v.tracking.v && v.tracking.v.value) || "").replace(/\s+/g, "");
  if (rec.tracking) return await say("<@" + user + "> the tracking number was already added and sent, so I did nothing.");
  if (!/^\d{15,26}$/.test(num)) return await say("<@" + user + "> \"" + num + "\" does not look like a tracking number (it should be 15 to 26 digits), so I did not save it or send anything. Press Add tracking again.");
  const order = String(rec.old).replace("#", ""), first = String(rec.name || "").trim().split(/\s+/)[0] || "";
  const msg = trackingText_(first, order, num) + "\n\nWarm regards,\nTMT II Customer Experience Team";
  let where = "";
  try {
    if (rec.convId) { await sendReply(env, rec.convId, msg, false); where = "ticket #" + (rec.tid || rec.convId); }
    else if (rec.email) { const made = await createCustomerEmail_(env, { email: rec.email, name: first, order }); await sendReply(env, made.id, msg, false); where = "a new email ticket #" + (made.display_id || made.id); }
    else return await say("<@" + user + "> I could not find this customer's ticket or email, so nothing was sent. Nothing was saved either. Reply to the customer by hand with the tracking number, or type `@bot tracking " + num + " order " + order + " ticket TICKETNUMBER` in the original thread.");
  } catch (e) { return await say("<@" + user + "> I could not send the message to the customer (" + e.message + "), so nothing was sent and the tracking number was not saved. Press Add tracking to try again."); }
  rec.tracking = num; rec.trackingSentAt = Date.now(); rec.trackingBy = user;
  await odUpdateCard_(env, rec, ":truck: Tracking " + num + " added by <@" + user + ">. *The customer was emailed automatically* in " + where + ". Done.", []);
  await odSave_(env, rec);
  await kvSafe_(async () => { let l = []; try { l = JSON.parse((await env.KV.get("odopen")) || "[]"); } catch (e) { l = []; } await env.KV.put("odopen", JSON.stringify(l.filter(x => x !== rec.id))); });
  try { await slack(env, "chat.postMessage", { channel: rec.srcChannel, thread_ts: rec.srcThread, text: ":truck: Tracking " + num + " was emailed to the customer in " + where + " (added by <@" + user + "> from the order desk)." }, true); } catch (e) { /* the order desk card already shows it */ }
}

// a pushed reorder still has no tracking number: from day 5 remind Jim and Rio every day; from day 8 also tag Chichi
async function orderDeskTick_(env) {
  if (!env.ORDERDESK_CHANNEL) return;
  if (await env.KV.get("paused")) return;
  let list = []; try { list = JSON.parse((await env.KV.get("odopen")) || "[]"); } catch (e) { list = []; }
  if (!list.length) return;
  const now = Date.now(), keep = [];
  for (const id of list) {
    const rec = await odGet_(env, id);
    if (!rec || rec.tracking) continue;
    keep.push(id);
    const days = Math.floor((now - (rec.pushedAt || now)) / 86400000);
    if (days < 5) continue;                                                                    // printing takes time: no reminders for the first 5 days
    if (now - (rec.lastRemind || rec.pushedAt || now) < 86400000) continue;
    const ping = (env.ORDERDESK_REMIND ? String(env.ORDERDESK_REMIND).split(",").map(x => x.trim()).filter(Boolean).map(x => "<@" + x + ">").join(" ") : odPing_(env)) + (days >= 8 ? " <@" + PEOPLE.chichi + ">" : "");
    try {
      await slack(env, "chat.postMessage", { channel: rec.cardChannel, thread_ts: rec.cardTs, text: (ping ? ping + " " : "") + "Reminder: the reorder for " + rec.old + " (new order " + rec.newOrder + ") was pushed " + days + " day" + (days === 1 ? "" : "s") + " ago and the customer has no tracking number yet. When it ships, click *Add tracking* on the card above." }, true);
      rec.lastRemind = now; await odSave_(env, rec);
    } catch (e) { /* the next run tries again */ }
  }
  await kvSafe_(() => env.KV.put("odopen", JSON.stringify(keep)));
}

async function createCustomerEmail_(env, d) {
  const flat = { inbox_id: Number(env.NEW_EMAIL_INBOX) || 21848, contact_email: d.email, contact_name: d.name || undefined, subject: "Your Tell My Tale order #" + d.order };
  const contact = { email: d.email, name: d.name || undefined };
  const shapes = [{ conversation: flat }, flat, { conversation: Object.assign({}, flat, { contact }) }, Object.assign({}, flat, { contact })];
  const known = Number(await env.KV.get("designShape")), order = shapes.map((x, i) => i);
  if (Number.isInteger(known) && known >= 0 && known < shapes.length) order.splice(order.indexOf(known), 1), order.unshift(known);
  let made = null, last = null;
  for (const i of order) {
    try { made = await clFetch(env, "/conversations", { method: "POST", body: JSON.stringify(shapes[i]) }); await kvSafe_(() => env.KV.put("designShape", String(i))); break; }
    catch (err) { last = err; if (!/Commslayer (400|422)\b/.test(err.message)) throw err; }
  }
  if (!made) throw new Error("Commslayer rejected every request format. Last answer: " + (last && last.message));
  return made.data || made.payload || made;
}

async function handleEvent(env, e) {
  if (!e) return;
  if (e.type === "reaction_added") { try { await repReact_(env, e); } catch (err) { /* the next check tries again */ } return; }
  if (e.type === "message" && (e.bot_id || e.subtype === "bot_message") && !e.thread_ts) { try { if (await dupFlow_(env, e)) return; } catch (err) { await logError_(env, "lastDupError", err.message); } }
  if (e.type === "message" && (e.bot_id || e.subtype === "bot_message") && !e.thread_ts) { try { if (await addrFlow_(env, e)) return; } catch (err) { await logError_(env, "lastDupError", "address flow: " + err.message); } }
  if (e.type === "message" && (e.bot_id || e.subtype === "bot_message") && !e.thread_ts) { try { if (await lostFlow_(env, e)) return; } catch (err) { await logError_(env, "lastDupError", "lost order flow: " + err.message); } }
  if (e.type === "message" && (e.bot_id || e.subtype === "bot_message") && !e.thread_ts) { try { if (await cbFlow_(env, e)) return; } catch (err) { await logError_(env, "lastDupError", "chargeback flow: " + err.message); } }
  if (env.TRUSTPILOT_CHANNEL && env.SAVE_CHANNEL && e.channel === env.SAVE_CHANNEL && e.type === "message") { try { if (await trustpilotForward_(env, e)) return; } catch (err) { /* a failed copy never blocks anything else */ } }
  if (env.SAVE_CHANNEL && e.channel === env.SAVE_CHANNEL) env = saveEnv_(env);      // an event in Chichi's channel is handled exactly like one in the main channel
  if (e.bot_id) {
    if (e.type === "message" && (!e.subtype || e.subtype === "bot_message") && env.FORWARD_CHANNEL && e.channel === env.FORWARD_CHANNEL &&
        e.thread_ts && /^\W*File check against the brief/i.test(e.text || "")) return handleCheckResult_(env, e);
    if (e.type === "message" && env.WATCH_CHANNEL && e.channel === env.WATCH_CHANNEL && (!e.thread_ts || e.thread_ts === e.ts)) {
      if (env.IS_SAVE && env.SAVE_NOTES !== "on") return;                          // Chichi's channel: no automatic note on each alert (the buttons come on the posts released to the team)
      return handleAlertEvent_(env, e);
    }
    return;
  }
  if (e.type === "message" && e.subtype === "file_share") return handleFileShare(env, e);
  if (e.type === "message" && !e.subtype && e.user && /^\s*status\s*[.!?]*\s*$/i.test(e.text || "")) {
    const calls = String(env.CALL_CHANNELS || env.CALL_CHANNEL || "").split(",").map(x => x.trim()).filter(Boolean);
    if ((e.channel === env.WATCH_CHANNEL || calls.indexOf(e.channel) !== -1 || String(e.channel).charAt(0) === "D") && allowedList(env).includes(e.user)) return handleStatus_(env, e);
    return;
  }
  if (e.type !== "app_mention") return;
  if (await env.KV.get("ev:" + e.ts)) return;
  await kvSafe_(() => env.KV.put("ev:" + e.ts, "1", { expirationTtl: 3600 }));
  const say = (text) => slack(env, "chat.postMessage",
    { channel: e.channel, thread_ts: e.thread_ts || e.ts, text }, true);
  try {
    const rfLow = (e.text || "").replace(/<@[A-Z0-9]+>/g, "").replace(/<[^>]*>/g, "").trim().toLowerCase().replace(/[!?,]/g, "").replace(/\.+$/, "").replace(/\s+/g, " ").replace(/^batches /, "batch ");
    const rf = rfLow.match(/^(?:refunds?|refund report|sc list|sc log)(?:\s+(today|week|month|all))?$/);
    if (rf) {                                                // the refund totals are private: only Chichi, and only she sees the answer
      const mine = text => slack(env, "chat.postEphemeral", { channel: e.channel, user: e.user, thread_ts: e.thread_ts, text }, true);
      return await mine(e.user === PEOPLE.chichi ? await refundReport_(env, rf[1] || "week") : "The refund totals are only for Chichi.");
    }
    const cr = rfLow.match(/^credit (warren|aj|jesh|katty) (-?\d+(?:\.\d+)?)\s*(?:(?:h|hr|hrs|hours?)\b)?\s*(.*)$/);
    if (cr && e.user === PEOPLE.chichi) {
      const who = SC_ROSTER.find(x => x.name.toLowerCase() === cr[1]), hours = Number(cr[2]), per = otPerHour_(env), tickets = Math.round(hours * per), nowC = Date.now();
      const dm = String(cr[3] || "").match(/^(.*?)\s*\b(?:on|for)\s+(today|yesterday|\d{4}-\d{2}-\d{2}|[a-z]{3,9}\s+\d{1,2})$/), reason = ((dm ? dm[1] : cr[3]) || "admin").trim() || "admin";
      const kday = kpiDay_(dm ? dm[2] : "", nowC);                                                  // no date given: today's KPI day, which runs from 6 AM to 6 AM Manila
      const mine3 = text => slack(env, "chat.postEphemeral", { channel: e.channel, user: e.user, thread_ts: e.thread_ts, text }, true);
      if (!kday) return await mine3("I could not read that date. Use 2026-12-01, yesterday or dec 1, for example `credit warren 2 admin on dec 1`.");
      if (!(hours !== 0 && Math.abs(hours) <= 8)) return await mine3("Hours must be between 0.1 and 8. Use a minus to take hours back, for example `credit jesh -4`.");
      let arr = []; try { arr = JSON.parse((await env.KV.get("kcr:" + kday)) || "[]"); } catch (e2) { arr = []; }
      arr.push({ id: who.id, name: who.name, hours, tickets, reason: reason.slice(0, 80), at: nowC }); await env.KV.put("kcr:" + kday, JSON.stringify(arr), { expirationTtl: 70 * 86400 });
      const hit = await kpiAdjust_(env, kday, who.id, r => { r.credit = Math.max(0, Math.round(((r.credit || 0) + hours) * 100) / 100); if (!r.late && !r.manual) r.pct = r.goal ? Math.min(100, Math.round(100 * ((r.snapshot || 0) + r.credit * per) / r.goal)) : 100; });
      return await mine3((hours < 0 ? "Took back " + (-hours) + " h from " + who.name + " (" + reason + ")" : "Credited " + who.name + " " + hours + " h (" + reason + ")") + " = " + Math.abs(tickets) + " tickets for KPI day " + kday + ". " + (hit ? "That day had already closed, so I updated it: " + who.name + " is now at " + hit.pct + "% for that day." : kpiClosed_(kday, nowC) ? "That day has no record for " + who.name + " (off or paused days already count 100%)." : "That day is not closed yet, so the credit counts when its 24 hours close."));
    }
    // undo the last `give calls` for a person: frees the calls and takes the hours back
    const ug = rfLow.match(/^(?:undo give|give undo|undo calls|give calls undo) (warren|aj|jesh|katty)$/);
    if (ug && e.user === PEOPLE.chichi) {
      const mineU = text => slack(env, "chat.postEphemeral", { channel: e.channel, user: e.user, thread_ts: e.thread_ts, text }, true);
      const who = SC_ROSTER.find(x => x.name.toLowerCase() === ug[1]);
      let lg = null; try { lg = JSON.parse((await env.KV.get("lastgive:" + who.id)) || "null"); } catch (e4) { lg = null; }
      if (!lg) return await mineU("I have no saved `give calls` for " + who.name + " to undo (gives made before this version were not saved). To take hours back by hand use `credit " + who.name.toLowerCase() + " -4`.");
      for (const t of lg.tss) await env.KV.delete("cgive:" + t);
      let skip = []; try { skip = JSON.parse((await env.KV.get("cgnc")) || "[]"); } catch (e5) { skip = []; }
      await env.KV.put("cgnc", JSON.stringify(skip.filter(t => lg.tss.indexOf(t) === -1)), { expirationTtl: 30 * 86400 });
      let back = "";
      if (lg.hours) {
        const per = otPerHour_(env), tk = Math.round(lg.hours * per);
        let arr = []; try { arr = JSON.parse((await env.KV.get("kcr:" + lg.kday)) || "[]"); } catch (e6) { arr = []; }
        arr.push({ id: who.id, name: who.name, hours: -lg.hours, tickets: -tk, reason: "undo calls given", at: Date.now() }); await env.KV.put("kcr:" + lg.kday, JSON.stringify(arr), { expirationTtl: 70 * 86400 });
        await kpiAdjust_(env, lg.kday, who.id, r => { r.credit = Math.max(0, Math.round(((r.credit || 0) - lg.hours) * 100) / 100); if (!r.late && !r.manual) r.pct = r.goal ? Math.min(100, Math.round(100 * ((r.snapshot || 0) + r.credit * per) / r.goal)) : 100; });
        back = " I took the " + lg.hours + " h back for KPI day " + lg.kday + ".";
      }
      await env.KV.delete("lastgive:" + who.id);
      return await mineU("Undone: " + lg.tss.length + " call" + (lg.tss.length === 1 ? " is" : "s are") + " free to give again." + back + " The tags already posted in the call threads stay, but they no longer count for " + who.name + ".");
    }
    // give a few calls to one person, and optionally take hours off their workload: `give calls jesh 5` or `give calls jesh 5 credit 4h`
    const gc = rfLow.match(/^give calls? (?:to )?(warren|aj|jesh|katty) (\d+)(?: calls?)?(?: (?:and )?(?:credit|take|remove|minus)(?: away)? (\d+(?:\.\d+)?) ?(?:h|hr|hrs|hours?))?$/);
    if (gc && e.user === PEOPLE.chichi) {
      const mineG = text => slack(env, "chat.postEphemeral", { channel: e.channel, user: e.user, thread_ts: e.thread_ts, text }, true);
      if (!env.CALLS_CHANNEL) return await mineG("CALLS_CHANNEL is not set in Cloudflare, so I do not know where your calls are.");
      const who = SC_ROSTER.find(x => x.name.toLowerCase() === gc[1]), want = Math.min(60, Math.max(1, Number(gc[2]))), hours = gc[3] ? Number(gc[3]) : 0, nowG = Date.now();
      if (hours && !(hours > 0 && hours <= 8)) return await mineG("Hours must be more than 0 and at most 8.");
      const open = await callsUnticked_(env, nowG, 72), picked = [];
      for (const c of open) {                                                   // oldest first, skipping calls already given and calls Chrissy marked as handled
        if (picked.length >= want) break;
        if (/HANDLED, no need to check/i.test(c.text) || String(await env.KV.get("cgive:" + c.ts) || "").indexOf("fwd:") === 0) continue;   // only calls already forwarded to the escalation channel are skipped, so calls that were only tagged in the calls thread can be given again
        picked.push(c);
      }
      if (!picked.length) return await mineG("There are no calls from the last 3 days left to give (all are ticked, handled, or already forwarded). (`calls` lists the ones nobody has ticked.)");
      const teamCh = env.BATCH_TEAM_CHANNEL || env.WATCH_CHANNEL;
      if (!teamCh) return await mineG("I do not know the escalation channel: set BATCH_TEAM_CHANNEL (or WATCH_CHANNEL) in Cloudflare.");
      let sentN = 0;
      for (const c of picked) {                                                 // each call is forwarded to the escalation channel, tagged to her, with the call's details and a link back
        const body = String(c.text || "").replace(/\s+\n/g, "\n").slice(0, 1100);
        try {
          await slack(env, "chat.postMessage", { channel: teamCh, text: "<@" + who.id + "> :telephone_receiver: *Call to return, given by Chichi.* Please call the customer back and tick it with a check mark when it is done." + (hours ? "" : " Each call you finish is credited to your time.") + "\n" + body.split("\n").map(l => "> " + l).join("\n") + "\n<" + batchLink_(env.CALLS_CHANNEL, c.ts) + "|open the call alert> _(call ref " + c.ts + ")_", unfurl_links: false }, true);
          await env.KV.put("cgive:" + c.ts, "fwd:" + who.id, { expirationTtl: 14 * 86400 });
          for (const nm of ["outbox_tray", "white_check_mark"]) { try { await slack(env, "reactions.add", { channel: env.CALLS_CHANNEL, timestamp: c.ts, name: nm }, true); } catch (e7) { /* already marked */ } }   // forwarded: mark the original with 📤 and ✅ (the bot's own ✅ never counts as a person's tick)
          sentN++;
        } catch (e8) { return await mineG("Stopped after " + sentN + " of " + picked.length + " because Slack refused a post in the escalation channel: " + e8.message + " (the app must be in that channel)."); }
      }
      let creditNote = "";
      if (hours) {
        const per = otPerHour_(env), tickets = Math.round(hours * per), kday = kpiDay_("", nowG);
        let arr = []; try { arr = JSON.parse((await env.KV.get("kcr:" + kday)) || "[]"); } catch (e2) { arr = []; }
        arr.push({ id: who.id, name: who.name, hours, tickets, reason: ("calls given (" + picked.length + ")").slice(0, 80), at: nowG }); await env.KV.put("kcr:" + kday, JSON.stringify(arr), { expirationTtl: 70 * 86400 });
        await kpiAdjust_(env, kday, who.id, r => { r.credit = Math.round(((r.credit || 0) + hours) * 100) / 100; if (!r.late && !r.manual) r.pct = r.goal ? Math.min(100, Math.round(100 * ((r.snapshot || 0) + r.credit * per) / r.goal)) : 100; });
        let skip = []; try { skip = JSON.parse((await env.KV.get("cgnc")) || "[]"); } catch (e3) { skip = []; }
        await env.KV.put("cgnc", JSON.stringify(skip.concat(picked.map(c => c.ts)).slice(-400)), { expirationTtl: 30 * 86400 });
        await env.KV.put("lastgive:" + who.id, JSON.stringify({ tss: picked.map(c => c.ts), hours, kday, tickets, at: nowG }), { expirationTtl: 14 * 86400 });
        creditNote = " I took " + hours + " h off " + who.name + "'s workload (" + tickets + " tickets of credit for KPI day " + kday + "), so ticking these calls adds nothing more.";
      } else { await env.KV.put("lastgive:" + who.id, JSON.stringify({ tss: picked.map(c => c.ts), hours: 0, at: nowG }), { expirationTtl: 14 * 86400 }); creditNote = " Each call she ticks credits " + callPer_(env) + " tickets (" + callMin_(env) + " minutes). Add `credit 4h` to the command to take a set number of hours off instead."; }
      return await mineG("Gave " + sentN + " call" + (sentN === 1 ? "" : "s") + " to " + who.name + ": I posted each one in the escalation channel and tagged her. Her check marks there count." + creditNote);
    }
    const ks = rfLow.match(/^kpi set (warren|aj|jesh|katty) (today|yesterday|\d{4}-\d{2}-\d{2}|[a-z]{3,9}\s+\d{1,2}) (\d{1,3})\s*%?\s*(.*)$/);
    if (ks && e.user === PEOPLE.chichi) {
      const who = SC_ROSTER.find(x => x.name.toLowerCase() === ks[1]), kday = kpiDay_(ks[2], Date.now()), pct = Number(ks[3]), nowK = Date.now();
      const mineK = text => slack(env, "chat.postEphemeral", { channel: e.channel, user: e.user, thread_ts: e.thread_ts, text }, true);
      if (!kday) return await mineK("I could not read that date. Use 2026-12-01, yesterday or dec 1, for example `kpi set warren dec 1 100`.");
      if (pct > 100) return await mineK("The percentage must be between 0 and 100.");
      if (!kpiClosed_(kday, nowK)) return await mineK("KPI day " + kday + " is still open: its last 24-hour window closes at " + new Date(Date.parse(kday + "T06:00:00+08:00") + 48 * 3600000 + SC_PH).toISOString().slice(0, 16).replace("T", " ") + " Manila. Until then the person can tick it, or you can add hours with `credit " + who.name.toLowerCase() + " 2 admin on " + kday + "`.");
      const hit = await kpiAdjust_(env, kday, who.id, r => { r.pct = pct; r.manual = true; r.note = (ks[4] || "set by Chichi").slice(0, 80); });
      if (!hit) await kpiPut_(env, kday, [{ id: who.id, shift: (SC_SHIFTS.find(x => x.key === who.shift) || {}).label || who.shift, goal: 0, snapshot: 0, late: true, credit: 0, pct, manual: true, note: (ks[4] || "set by Chichi").slice(0, 80) }]);
      return await mineK("Set " + who.name + " to " + pct + "% for KPI day " + kday + (ks[4] ? " (" + ks[4] + ")" : "") + ". The month so far is updated; the next KPI report shows it.");
    }
    if (/^trustpilot send( again)?$/.test(rfLow) && e.user === PEOPLE.chichi) {
      const say3 = text => slack(env, "chat.postEphemeral", { channel: e.channel, user: e.user, thread_ts: e.thread_ts, text }, true);
      if (!env.TRUSTPILOT_CHANNEL || !env.SAVE_CHANNEL) return await say3("TRUSTPILOT_CHANNEL (and SAVE_CHANNEL) must be set in Cloudflare first. Add them and Deploy, then try again.");
      let r; try { r = await trustpilotSendLatest_(env, /again$/.test(rfLow)); }
      catch (err) { return await say3("I could not post in <#" + env.TRUSTPILOT_CHANNEL + ">: " + (err && err.message ? err.message : err) + ". Most likely the app is not in that channel yet. Type /invite @Escalation Triage there, then try again."); }
      if (r.status === "none") return await say3("I could not find a Trustpilot count in your save channel in the last 3 days. Nothing was posted.");
      if (r.status === "already") return await say3("That count was already copied to <#" + env.TRUSTPILOT_CHANNEL + ">. To post it again, type `trustpilot send again`.");
      return await say3("Posted the latest Trustpilot count in <#" + env.TRUSTPILOT_CHANNEL + ">.");
    }
    if (rfLow === "trustpilot test" && e.user === PEOPLE.chichi) {
      const say2 = text => slack(env, "chat.postEphemeral", { channel: e.channel, user: e.user, thread_ts: e.thread_ts, text }, true);
      if (!env.TRUSTPILOT_CHANNEL) return await say2("TRUSTPILOT_CHANNEL is not set in Cloudflare yet. Add it with the Trustpilot channel's ID and Deploy, then try again.");
      try { await slack(env, "chat.postMessage", { channel: env.TRUSTPILOT_CHANNEL, text: ":test_tube: *Test from Escalation Triage.* This is the channel where the weekly Trustpilot count will be copied after Viktor posts it. There are no real numbers in this message, and nobody was pinged." }, true); }
      catch (err) { return await say2("I could not post in <#" + env.TRUSTPILOT_CHANNEL + ">: " + (err && err.message ? err.message : err) + ". Most likely the app is not in that channel yet. Type /invite @Escalation Triage there, then try again."); }
      return await say2("Test sent to <#" + env.TRUSTPILOT_CHANNEL + ">. Check that channel. If it is there, the weekly copy will work too.");
    }
    if (rfLow === "rejected" && e.user === PEOPLE.chichi) { const r0 = await rejectedList_(env, Date.now(), true); return await slack(env, "chat.postEphemeral", { channel: e.channel, user: e.user, thread_ts: e.thread_ts, text: "Rejected-not-forwarded list: " + r0 + ". It is in your save-attempt channel." }, true); }
    if (/^((batch|escalation|escalations) (history|log)|history)$/.test(rfLow) && e.user === PEOPLE.chichi) {
      let txt; try { txt = await batchHistory_(env, Date.now()); } catch (err) { txt = "I could not build the history: " + (err && err.message ? err.message : err); }
      return await slack(env, "chat.postEphemeral", { channel: e.channel, user: e.user, thread_ts: e.thread_ts, text: String(txt).slice(0, 38000) }, true);
    }
    if (rfLow === "help" || rfLow === "commands") {
      const chi = e.user === PEOPLE.chichi, base = "*What I understand* (type @Escalation Triage first):\n\u2022 `status`: your progress and tickets left\n\u2022 `app status`: whether I am running, and which version\n\u2022 `history 207413`: an order's history\n\u2022 `open reviews`: reviews waiting for a reply\n\u2022 in an alert's thread, type what to tell the customer and I draft the reply\n\u2022 in the designers' channel: `draft a message for order 226618, ask them to send the photo` (I find the customer, then you send it in their ticket or as a new email)";
      return await slack(env, "chat.postEphemeral", { channel: e.channel, user: e.user, thread_ts: e.thread_ts, text: base + (chi ? "\n*Only you:*\n\u2022 `batch now`, `batch status`, `batch history` (or `escalation history`), `batch reset`, `batch set jesh 170` / `batch set katty half` / `batch pause katty` (size of the next shift batch), `batch plan`, `batch clear all`, `kpi` (is the report running), `kpi now` and `calls` (calls nobody has ticked), `give calls jesh 5` (tag her on the 5 oldest untouched calls) `give calls jesh 5 credit 4h` (same, and take 4 hours off her workload), `undo give jesh` (undo the last give) and `credit jesh -4` (take hours back)\n\u2022 `rejected`: orders Chrissy rejected that nobody forwarded\n\u2022 `trustpilot send`: copy the newest Trustpilot count to the Trustpilot channel now (`trustpilot test` sends a test)\n\u2022 `refund` (also `refunds today|week|month`)\n\u2022 `credit warren 2 admin` (add `on dec 1`, `on yesterday` or `on 2026-12-01` for an earlier day), `kpi set warren dec 1 100` (set a closed day to a percentage)" : "") }, true);
    }
    if (rfLow === "batch reset" && e.user === PEOPLE.chichi) {
      let n = 0; for (const pre of ["bq:", "bmap:"]) { const l = await env.KV.list({ prefix: pre }); for (const k of (l.keys || [])) { await env.KV.delete(k.name); n++; } }
      for (const k of ["bopen", "bres", "bcur"]) await env.KV.delete(k);
      return await slack(env, "chat.postEphemeral", { channel: e.channel, user: e.user, thread_ts: e.thread_ts, text: "Reset: cleared " + n + " batch records. Posts already sent to the team stay where they are. Type `@Escalation Triage batch now` to build this shift's batch fresh from every alert not yet marked in your channel." }, true);
    }
    if (/^batch\b/.test(rfLow) && !/^batch (now|status|history|reset|plan)$/.test(rfLow) && !/^batch clear(\s+(warren|aj|jesh|katty|all))?$/.test(rfLow) && !/^batch (set|give|size)\s+(warren|aj|jesh|katty)\s+(half|zero|none|pause|\d+)$/.test(rfLow) && !/^batch pause\s+(warren|aj|jesh|katty)$/.test(rfLow) && e.user === PEOPLE.chichi) {
      return await slack(env, "chat.postEphemeral", { channel: e.channel, user: e.user, thread_ts: e.thread_ts, text: "I did not recognise that. These work: `batch now` (build and release this shift), `batch status` (how far it is), `batch history` (the last 10 batches), `batch reset` (clear the queues), `batch set jesh 170`, `batch set katty half`, `batch pause katty`, `batch plan`, `batch clear all` (set the size of the next shift batch). Type them right after @Escalation Triage." }, true);
    }
    if ((rfLow === "calls" || rfLow === "calls list" || rfLow === "unticked calls") && (e.user === PEOPLE.chichi || allowedList(env).includes(e.user))) {
      const mine4 = text => slack(env, "chat.postEphemeral", { channel: e.channel, user: e.user, thread_ts: e.thread_ts, text }, true);
      if (!env.CALLS_CHANNEL) return await mine4("The calls channel is not set up yet. In Cloudflare, add the variable CALLS_CHANNEL with the channel's ID (and invite me to that channel), then Deploy.");
      let open; try { open = await callsUnticked_(env, Date.now(), 72); } catch (err) { return await mine4("I could not read the calls channel: " + (err && err.message ? err.message : err) + ". Is Escalation Triage invited to it?"); }
      return await mine4(callsText_(env, open, Date.now(), true));
    }
    const kc = rfLow.match(/^kpi(?: report)?(?: (now|status))?$/);
    if (kc && e.user === PEOPLE.chichi) {
      const mine3 = text => slack(env, "chat.postEphemeral", { channel: e.channel, user: e.user, thread_ts: e.thread_ts, text }, true);
      const nowMs = Date.now(), closedDay = new Date(nowMs + SC_PH - 2 * SC_DAY).toISOString().slice(0, 10);
      if (kc[1] === "now") {
        await kpiReport_(env, nowMs, true);
        return await mine3("Sent the KPI report for " + closedDay + ". Check the report channel. This does not count as today's daily report, so the normal one still comes.");
      }
      const sentOn = []; for (let i = 0; i < 3; i++) { const d = new Date(nowMs + SC_PH - i * SC_DAY).toISOString().slice(0, 10); if (await env.KV.get("kpisent:" + d)) sentOn.push(d); }
      const live = env.BATCH_MODE === "live";
      return await mine3("*KPI report*\n\u2022 Batches: " + (env.BATCH_MODE || "off") + (live ? "" : " (the report only runs when this is live, so it is NOT running now)") + "\n\u2022 It runs once a day between 6:05 and 8:59 AM Manila (11:05 PM to 1:59 AM Lagos) and covers the shift day from two days before (today it would cover " + closedDay + ")\n\u2022 Sent on (Manila dates, last 3 days): " + (sentOn.length ? sentOn.join(", ") : "none") + "\n\u2022 Type `kpi now` to send it right now, as a check.");
    }
    const snd = rfLow.match(/^send\s+(?:(\d{1,3})\s+)?(?:(?:of\s+|from\s+)?(?:this|these|the)\s+)?(?:list|batch|escalations|customers|tickets)?\s*(?:of this list\s*)?(?:(?:to|for)\s+)?(warren|aj|jesh|katty|chichi|me)\s*$/);
    if (snd && e.user === PEOPLE.chichi) {
      const who = (snd[2] === "chichi" || snd[2] === "me") ? { name: "Chichi", id: PEOPLE.chichi, test: true } : SC_ROSTER.find(x => x.name.toLowerCase() === snd[2]);
      let msg; try { msg = await manualSend_(env, e, snd[1] ? Number(snd[1]) : 0, who); } catch (err) { msg = ":warning: I could not do that: " + (err && err.message ? err.message : err); }
      return await slack(env, "chat.postMessage", { channel: e.channel, thread_ts: e.thread_ts || e.ts, text: msg }, true);
    }
    const bpz = rfLow.match(/^batch pause\s+(warren|aj|jesh|katty)$/), bst = rfLow.match(/^batch (?:set|give|size)\s+(warren|aj|jesh|katty)\s+(half|zero|none|pause|\d+)$/);
    if ((bpz || bst) && e.user === PEOPLE.chichi) {
      const mineP = text => slack(env, "chat.postEphemeral", { channel: e.channel, user: e.user, thread_ts: e.thread_ts, text }, true);
      const who = SC_ROSTER.find(x => x.name.toLowerCase() === (bpz ? bpz[1] : bst[1])), word = bpz ? "0" : bst[2];
      const n = word === "half" ? Math.ceil(BATCH_PER_PERSON / 2) : /^\d+$/.test(word) ? Math.min(400, Number(word)) : 0;
      const sh = nextShiftOf_(who, Date.now());
      if (!sh) return await mineP("I could not work out that person's next shift.");
      await planSet_(env, sh, who.id, n);
      return await mineP(await planText_(env, sh, "Saved: " + who.name + " " + (n === 0 ? "has no batch" : n + " tickets") + ".\n") + "\nOther people on that shift keep their usual " + BATCH_PER_PERSON + " unless you set them too.");
    }
    if (rfLow === "batch plan" && e.user === PEOPLE.chichi) {
      const mineP = text => slack(env, "chat.postEphemeral", { channel: e.channel, user: e.user, thread_ts: e.thread_ts, text }, true), out = [];
      for (const nm of ["warren", "aj", "jesh"]) { const sh = nextShiftOf_(SC_ROSTER.find(x => x.name.toLowerCase() === nm), Date.now()); if (sh) out.push(await planText_(env, sh, "")); }
      return await mineP(out.join("\n\n"));
    }
    const bcl = rfLow.match(/^batch clear(?:\s+(warren|aj|jesh|katty|all))?$/);
    if (bcl && e.user === PEOPLE.chichi) {
      const mineP = text => slack(env, "chat.postEphemeral", { channel: e.channel, user: e.user, thread_ts: e.thread_ts, text }, true), pick = bcl[1] || "all";
      if (pick === "all") { for (const nm of ["warren", "aj", "jesh"]) { const sh = nextShiftOf_(SC_ROSTER.find(x => x.name.toLowerCase() === nm), Date.now()); if (sh) await env.KV.delete(planKey_(sh)); } return await mineP("Cleared. Every next shift is back to the usual " + BATCH_PER_PERSON + " per person."); }
      const who = SC_ROSTER.find(x => x.name.toLowerCase() === pick), sh = who && nextShiftOf_(who, Date.now());
      if (!sh) return await mineP("I could not work out that person's next shift.");
      await planSet_(env, sh, who.id, null);
      return await mineP(await planText_(env, sh, "Cleared " + who.name + ".\n"));
    }
    if (rfLow === "batch repost" && e.user === PEOPLE.chichi) {
      const mineR = text => slack(env, "chat.postEphemeral", { channel: e.channel, user: e.user, thread_ts: e.thread_ts, text }, true);
      const shR = scShiftAt_(Date.now()), prevR = scShiftAt_(shR.start - 1); let again = 0;
      for (const kk of ["bq:" + prevR.date + ":" + prevR.key, "bq:" + shR.date + ":" + shR.key]) {
        const qq = await batchLoad_(env, kk); if (!qq || !qq.manual) continue;
        const miss = qMissing_(qq); if (!miss.length) continue;
        for (const i of miss) { qq.queue.push(Object.assign({}, qq.queue[i])); qq.assign.push(qq.assign[i]); }
        qq.done = false; again += miss.length;
        await env.KV.put(kk, JSON.stringify(qq), { expirationTtl: 5 * 86400 }); await batchOpenAdd_(env, kk);
      }
      return await mineR(again ? "Put " + again + " released-but-never-posted tickets back in the queue. They go out over the next few minutes, tagging the same person as before." : "Nothing missing: every ticket counted as released was posted.");
    }
    const bc = rfLow.match(/^batch (now|status)$/);
    if (bc && e.user === PEOPLE.chichi) {
      const mine2 = text => slack(env, "chat.postEphemeral", { channel: e.channel, user: e.user, thread_ts: e.thread_ts, text }, true);
      if (bc[1] === "now") {
        if (env.BATCH_MODE !== "dry" && env.BATCH_MODE !== "live") return await mine2("Batch mode is OFF, so nothing was built. In Cloudflare, add the variable BATCH_MODE with the value dry (a preview in your channel) or live, then Deploy.");
        if (!env.SAVE_CHANNEL) return await mine2("SAVE_CHANNEL is not set in Cloudflare, so I do not know which channel holds your alerts. Add it (the ID of your save-attempt channel) and Deploy.");
        const r = await batchTick_(env, true); return await mine2("Batch run (" + env.BATCH_MODE + "): " + r + ". " + (env.BATCH_MODE === "dry" ? "A preview is coming in your channel; nothing goes to the team." : "The batch is being released to the team now, a few at a time.") + " If this shift's batch already existed, I kept it; to start over type `batch reset` first.");
      }
      let le = null; try { le = JSON.parse((await env.KV.get("tickerr")) || "null"); } catch (e3) { le = null; }
      const sh0 = scShiftAt_(Date.now()); let q0 = null; try { q0 = JSON.parse((await env.KV.get("bq:" + sh0.date + ":" + sh0.key)) || "null"); } catch (e2) { q0 = null; }
      return await mine2("Batch mode: " + (env.BATCH_MODE || "off") + ", automatic batch at shift start " + (env.BATCH_AUTO === "on" ? "ON" : "OFF, you hand batches out with `send N to <name>`") + ". " + (q0 ? sh0.label + ": " + q0.idx + " of " + q0.queue.length + " released" + (q0.done ? " (done)" : "") + "." + (qMissing_(q0).length ? " :warning: " + qMissing_(q0).length + " of the released ones were never posted (an earlier run ran out of calls): type `batch repost` to send them." : "") + ((q0.failed || []).length ? " " + q0.failed.length + " could not be posted (for example the alert was deleted)." : "") : "No batch built yet for " + sh0.label + ".") + (le ? "\n:warning: Last problem in a check: " + le.m + " (" + repWhen_(le.at) + ")" : ""));
    }
    const inDesign = !!(env.FORWARD_CHANNEL && e.channel === env.FORWARD_CHANNEL);
    const isCS = allowedList(env).includes(e.user);
    if (!isCS && !(inDesign && canClarify_(env, e.user))) return await say("You are not set up to use me.");
    const text = (e.text || "").replace(/<@[A-Z0-9]+>/g, "").trim();
    if (isCS && /^\s*(?:send\s+)?tracking\b/i.test(text)) return await trackingDraft_(env, e, text, say);
    if (isCS && TS_RE.test(text)) return await timeSensitive_(env, e, text, say);
    // older cards have no Edit button (buttons cannot be added to a posted message): "@bot edit order #212305" posts one in that card's thread
    if (isCS && /^\s*edit\s+order\b/i.test(text)) {
      const want = odNum_(text.replace(/^\s*edit\s+order\b/i, ""));
      if (!want) return await say("Add the old order number, like `edit order #212305`, and I will post an Edit order button on its order desk card.");
      let ids = []; try { ids = JSON.parse((await env.KV.get("odopen")) || "[]"); } catch (e) { ids = []; }
      let hit = null; for (const id of ids) { const r = await odGet_(env, id); if (r && r.pushed && !r.tracking && String(r.old) === want) { hit = r; break; } }
      if (!hit) return await say("I could not find a pushed order desk card for " + want + " that is still waiting for tracking. If tracking was already added, the order number can no longer be edited here.");
      await slack(env, "chat.postMessage", { channel: hit.cardChannel, thread_ts: hit.cardTs, text: "Edit order", blocks: [{ type: "section", text: { type: "mrkdwn", text: "<@" + e.user + "> asked to correct the new order number for " + hit.old + " (now " + (hit.newOrder || "not set") + ")." } }, { type: "actions", elements: [{ type: "button", action_id: "od_edit_push", value: hit.id, text: { type: "plain_text", text: "Edit order" } }] }] }, true);
      return await say("Done. I posted an Edit order button in the order desk card's thread for " + want + ".");
    }
    // backlog: "@bot order desk #212305 [ticket link]" posts the Order managers button, for orders that have no alert to press it on
    if (isCS && /^\s*(?:order\s*desk|order\s*managers?|reorder|new\s*order)\b/i.test(text)) {
      const on = (text.match(/#?\b(\d{5,7})\b/) || [])[1] || "", link = (text.match(/https:\/\/app\.commslayer\.com\/[^\s>|]+conversations\/\d+/) || [])[0] || "";
      if (!on) return await say("Add the order number, like `order desk #212305`, and I will post the Order managers button.");
      return await slack(env, "chat.postMessage", { channel: e.channel, thread_ts: e.thread_ts || e.ts, text: "Order #" + on + (link ? " " + link : ""),
        blocks: [{ type: "section", text: { type: "mrkdwn", text: "Order *#" + on + "*" + (link ? " (<" + link + "|ticket>)" : "") + ": press the button to send it to Jim and Rio." } },
          { type: "actions", elements: [{ type: "button", action_id: "od_menu", value: "thread", text: { type: "plain_text", text: "Order managers" } }] }] }, true);
    }
    const low = text.toLowerCase().replace(/[.!]/g, "");
    if (isCS && low === "pause") { await env.KV.put("paused", "1"); return await say("Paused. Nothing will be read, posted, ticked or sent."); }
    if (isCS && low === "resume") { await env.KV.delete("paused"); return await say("Running again."); }
    if (low === "app status" || low === "health") return await say((await env.KV.get("paused") ? "PAUSED" : "RUNNING") + ", mode: " + (env.MODE || "dry") + ", version " + APP_BUILD + ", batches: " + (env.BATCH_MODE || "off"));
    if (low === "status") return await handleStatus_(env, e, true);
    if (await env.KV.get("paused")) return await say("Paused right now.");
    const hm = text.match(/^(?:order\s+)?(?:history|context|summary)\s*(?:for|of)?\s*#?(\d{5,7})\b\s*(.*)$/is) || text.match(/^#?(\d{5,7})\s+(?:history|context|summary)\b\s*(.*)$/is);
    const bare = text.match(/^(?:order\s+)?(?:history|context|summary)\b[\s:,-]*(.*)$/is);
    if (hm || bare) {
      if (!allowedChannels_(env).has(e.channel)) return await say("I can only look up order history in the CS channels.");
      const num = hm ? hm[1] : await numberFromThread_(env, e);
      const focus = ((hm ? hm[2] : bare[1]) || "").trim();
      if (!num) return await say("Tell me the order number, for example: history 207413. I could not find one in this conversation.");
      return await orderHistory_(env, num, say, focus);
    }
    if (/^\s*(open|pending|awaiting|waiting)\s+reviews?\s*$/i.test(text)) return await looxOpenList_(env, say);
    if (inDesign) {
      if (DESIGN_DRAFT_RE.test(text)) {
        if (!isCS) return await say("Only the CS team can draft a message to a customer.");
        return await designerDraft_(env, e, text, say);
      }
      if (!e.thread_ts) return await say("Mention me inside the designer brief's thread, and tell me what you don't understand.");
      if (e.files && e.files.length) return;
      if (/^\s*(buttons|next|next step|next steps|ready)\s*$/i.test(text)) return await postNextButtons_(env, e.channel, e.thread_ts);
      if (/^\s*(please\s+)?(re-?)?check\b/i.test(text)) return await recheckLatest_(env, e, say);
      if (text.length < 12) return await say("Tell me what is unclear in a sentence or two and I will turn it into a clear question for the CS team. To re-check the latest PDF in this thread, say: check.");
      return await handleClarify(env, { channel: e.channel, threadTs: e.thread_ts, user: e.user, text });
    }
    if (/^\s*(buttons|full note|note)\s*$/i.test(text) && e.thread_ts && e.channel === env.WATCH_CHANNEL) {
      // a repeat escalation stays quiet by design: this posts its full note, with all the buttons, when someone needs it
      const pr = await slack(env, "conversations.replies", { channel: e.channel, ts: e.thread_ts, limit: "1" });
      const par = (pr.messages || [])[0];
      if (!par) return await say("I could not find the alert.");
      const res = await processAlert_(env, par, { now: Date.now() / 1000, live: env.MODE === "live", manual: false, notes: [], immediate: true, force: true, recent: [], fullCommand: true, allowFull: true, allowLight: true });
      if (res === "skipped" || res === "none") return await say("This alert already has its full note in the thread, or it is not a Chrissy alert.");
      return;
    }
    if (/^\s*notion\s*$/i.test(text) && e.thread_ts) {
      const pr = await slack(env, "conversations.replies", { channel: e.channel, ts: e.thread_ts, limit: "1" });
      const par = (pr.messages || [])[0] || {};
      const ptxt = [par.text || "", ...(par.attachments || []).map(a => a.text || a.fallback || "")].join("\n");
      const ptid = (ptxt.match(/conversations\/(\d+)/) || [])[1] || "";
      return await slack(env, "chat.postMessage", { channel: e.channel, thread_ts: e.thread_ts, text: "Send this to the Notion tracker?",
        blocks: [{ type: "section", text: { type: "mrkdwn", text: "Send this to the Notion tracker?" } },
          { type: "actions", elements: [{ type: "button", action_id: "send_notion", style: "primary", value: e.thread_ts + "|" + ptid, text: { type: "plain_text", text: "Send to Notion" } }] }] }, true);
    }
    if (!e.thread_ts) return await say("Mention me inside an alert's thread, with what you want to tell the customer.");
    if (!text) return await say("Tell me what you want to say to the customer.");
    await makeDraft(env, { channel: e.channel, parentTs: e.thread_ts, user: e.user, instruction: text, heard: "", say });
  } catch (err) {
    await say("Could not do that: " + err.message);
  }
}
function allowedChannels_(env) {
  return new Set(String(env.SEARCH_CHANNELS || [env.WATCH_CHANNEL, env.FORWARD_CHANNEL, env.SAVE_CHANNEL, "C0B3DPLPHCL"].filter(Boolean).join(","))
    .split(",").map(s => s.trim()).filter(Boolean));
}

async function slackUser_(env, method, params) {
  const r = await fetch("https://slack.com/api/" + method + "?" + new URLSearchParams(params),
    { headers: { Authorization: "Bearer " + env.SLACK_SEARCH_TOKEN } });
  const j = await r.json();
  if (!j.ok) throw new Error("Slack " + method + ": " + j.error);
  return j;
}

async function clTicketLines_(env, ids) {
  const lines = [];
  const clean = s => String(s || "").split(/\n\s*On .{5,140}wrote:/i)[0].split(/\n\s*>/)[0].replace(/\s+/g, " ").trim();
  for (const id of ids.slice(0, 5)) {
    try {
      const t = await getTicket(env, id);
      const real = t.msgs.filter(m => kind(m) !== "activity").sort((a, b) => when(a) - when(b)).slice(-14);
      real.forEach(m => {
        const who = m.private ? "internal note"
          : kind(m) === "incoming" ? "customer"
          : isAI_(m) ? "Chrissy" : "agent";
        lines.push(`[CL #${id} | ${new Date(when(m)).toISOString().slice(0, 16).replace("T", " ")} UTC | ${who}] ${clean(m.content).slice(0, 450)}`);
      });
      if (!real.length) lines.push(`[CL #${id}] no messages found`);
    } catch (e) {
      lines.push(`[CL #${id}] could not be read: ${String(e.message).slice(0, 60)}`);
    }
  }
  return lines;
}
async function numberFromThread_(env, e) {
  let msgs = [];
  if (e.thread_ts) {
    const r = await slack(env, "conversations.replies", { channel: e.channel, ts: e.thread_ts, limit: "50" });
    msgs = (r.messages || []).filter(m => Number(m.ts) < Number(e.ts));
  } else {
    const r = await slack(env, "conversations.history", { channel: e.channel, latest: e.ts, limit: "8" });
    msgs = (r.messages || []).slice().reverse();
  }
  const textOf = m => [m.text || "", ...(m.attachments || []).map(a => (a.text || "") + " " + (a.fallback || ""))].join(" ");
  const ours = t => /^\W*Order history for \d+/i.test(t) ||
    /^\W*(Needs a person|Draft reply|Checking |Re-check #|File check against|Designer needs clarification|Tell me the order number|I could not|Could not)/i.test(t);
  const texts = msgs.map(textOf).filter(t => !ours(t));
  const find = (t, strict) => {
    if (strict && new Set([...t.matchAll(/#(\d{5,7})\b/g)].map(x => x[1])).size > 3) return "";
    const o = [...t.matchAll(/order[\s:]*#?\s*(\d{5,7})\b/gi)].map(x => x[1]);
    if (strict && new Set(o).size > 2) return "";
    if (o.length) return o[o.length - 1];
    const k = [...t.matchAll(/conversations\/(\d+)/g)].map(x => x[1]);
    if (strict && new Set(k).size > 2) return "";
    return k.length ? k[k.length - 1] : "";
  };
  if (e.thread_ts && texts.length) { const f = find(texts[0], true); if (f) return f; }
  for (let i = texts.length - 1; i >= 0; i--) { const f = find(texts[i], false); if (f) return f; }
  const hashed = [...texts.join("\n").matchAll(/#(\d{6})\b/g)].map(x => x[1]);
  return hashed.length ? hashed[hashed.length - 1] : "";
}
function relevantText_(text, num) {
  const t = String(text || "");
  const links = new Set([...t.matchAll(/conversations\/(\d+)/g)].map(x => x[1]));
  if (links.size < 3) return t;
  return t.split("\n").filter(l => l.includes(String(num))).join("\n");
}

async function orderHistory_(env, num, say, focus) {
  if (!env.SLACK_SEARCH_TOKEN) return await say("History search is not set up yet (SLACK_SEARCH_TOKEN is missing).");
  const allow = allowedChannels_(env);
  const since = new Date(Date.now() - 31 * 86400000).toISOString().slice(0, 10);
  const seen = new Set(), found = [];
  for (let page = 1; page <= 3; page++) {
    const r = await slackUser_(env, "search.messages", { query: `${num} after:${since}`, count: "100", page: String(page), sort: "timestamp", sort_dir: "asc" });
    ((r.messages && r.messages.matches) || []).forEach(m => {
      const cid = m.channel && m.channel.id;
      if (!allow.has(cid) || seen.has(m.ts + cid)) return;
      if (/^\*?Order history for \d+/i.test(m.text || "")) return;
      const keep = relevantText_(m.text, num);
      if (!keep.trim()) return;
      seen.add(m.ts + cid);
      found.push(Object.assign({}, m, { text: keep }));
    });
    const pages = (r.messages && r.messages.paging && r.messages.paging.pages) || 1;
    if (page >= pages) break;
  }
  found.sort((a, b) => Number(a.ts) - Number(b.ts));
  const used = found.slice(-60);
  const stamp = m => new Date(Number(m.ts) * 1000).toISOString().slice(0, 16).replace("T", " ");
  const who = m => m.username || m.user || "someone";
  const slackLines = used.map(m => `[${stamp(m)} UTC | #${(m.channel && m.channel.name) || "channel"} | ${who(m)}] ${(m.text || "").replace(/\s+/g, " ").slice(0, 450)}`);

  const ticketIds = [];
  if (Number(num) >= 900000) ticketIds.push(String(num));
  used.slice().reverse().forEach(m => {
    for (const x of String(m.text || "").matchAll(/conversations\/(\d+)/g)) if (!ticketIds.includes(x[1])) ticketIds.push(x[1]);
  });
  const clLines = ticketIds.length ? await clTicketLines_(env, ticketIds) : [];

  if (!slackLines.length && !clLines.some(l => !/could not be read|no messages found/.test(l))) {
    return await say(`I found nothing mentioning ${num} in the last 30 days, in the channels I'm allowed to search, and no linked Commslayer ticket.`);
  }
  const ask = (focus || "").trim();
  const sys = `You help a customer support team who have no context on a customer's order or ticket. You are given Slack messages from the last 30 days that mention number ${num}, and the messages of any Commslayer tickets linked from them, each oldest first. Write a short summary in Slack formatting.${ask ? ` The person asked: "${ask.slice(0, 200)}". Begin with *Your question:* and answer it directly and briefly using only the messages, or say it was not found.` : ""} Then use exactly these parts:
*Where it stands:* one or two sentences.
*Key details (exact):* short bullets starting with "• ", copying each detail exactly as written in the messages, with the date and the source ("Slack" or "CL #number"). Include only what appears: addresses the customer gave or changed; notes or special requests from the customer; any free book, reprint, discount, store credit or refund offered or given, and who approved it; holds or designer requests; tracking or delivery problems. If none appear, write "None found".
*Timeline:* at most 6 short bullets starting with "• ", each with the date, what happened and who did it.
*Open items:* what still seems to need doing, or "None found".
Use only what the messages say and never guess. Never invent or alter an address. If messages conflict, say so. Do not repeat links. Keep it concise.`;
  const input = "SLACK MESSAGES:\n" + (slackLines.join("\n") || "(none)") + "\n\nCOMMSLAYER TICKETS:\n" + (clLines.join("\n") || "(none)");
  const summary = (await bigAi_(env, sys, input.slice(0, 14000), 900)).replace(/\u2014/g, ",").trim();
  const channels = new Set(used.map(m => m.channel && m.channel.id));
  const src = used.slice(-8).map(m => `• <${m.permalink}|#${(m.channel && m.channel.name) || "channel"}, ${stamp(m).slice(0, 10)}>`).join("\n");
  const tix = ticketIds.slice(0, 5).map(id => `<https://app.commslayer.com/app/accounts/7099/conversations/${id}|CL #${id}>`).join(" | ");
  await say(`*Order history for ${num}, last 30 days* (${found.length} Slack message${found.length === 1 ? "" : "s"} in ${channels.size} channel${channels.size === 1 ? "" : "s"}${ticketIds.length ? `, ${Math.min(ticketIds.length, 5)} Commslayer ticket${ticketIds.length === 1 ? "" : "s"} read` : ""})\n${summary}\n\n` +
    (src ? `*Latest Slack sources:*\n${src}\n` : "") + (tix ? `*Tickets:* ${tix}\n` : "") + "_AI summary of the Slack channels and linked tickets only. It does not see Shopify order notes or Byteex comments. Check the sources before acting._");
}
async function recheckLatest_(env, e, say) {
  const rep = await slack(env, "conversations.replies", { channel: e.channel, ts: e.thread_ts, limit: "100" });
  let last = null;
  (rep.messages || []).forEach(m => (m.files || []).forEach(f => {
    if (f.mimetype === "application/pdf" || /\.pdf$/i.test(f.name || "")) last = f;
  }));
  if (!last) return await say("I don't see a PDF in this thread yet. Post the file here and I will check it.");
  if (await env.KV.get("chkrecent:" + e.thread_ts)) return;
  await startCheck_(env, e.channel, e.thread_ts, last, e.ts, say);
}
// ===== After the file check: SFA, P2P and the "we sent you the preview" email =====
function nextButtons_(order) {
  const label = order ? " for order #" + order : "";
  const text = "*Next step" + label + ".* Pick what applies:";
  const body = text + "\n\u2022 *SFA* asks the designers on shift to send it for approval.\n\u2022 *P2P* asks them to push it to production.\n\u2022 *Draft reply* writes the \"we sent you the preview\" email to the customer.\n\u2022 *Order managers* sends it to Jim and Rio once the design is done (reorder, paid new order or free new order).\n\u2022 *Flag to Chichi* sends her a direct message.";
  const confirm = (title, msg) => ({ title: { type: "plain_text", text: title }, text: { type: "plain_text", text: msg },
    confirm: { type: "plain_text", text: "Yes" }, deny: { type: "plain_text", text: "Cancel" } });
  return { text, blocks: [{ type: "section", text: { type: "mrkdwn", text: body } },
    { type: "actions", elements: [
      { type: "button", action_id: "sfa_designers", value: "sfa", text: { type: "plain_text", text: "SFA" },
        confirm: confirm("Ask for approval?", "This tags the designers on shift to send the order for approval.") },
      { type: "button", action_id: "p2p_designers", value: "p2p", text: { type: "plain_text", text: "P2P" },
        confirm: confirm("Push to production?", "Only do this when the customer has approved, or you have decided to push it. This tags the designers on shift.") },
      { type: "button", action_id: "preview_sent_draft", value: "draft", style: "primary", text: { type: "plain_text", text: "Draft reply" } },
      { type: "button", action_id: "od_menu", value: "thread", text: { type: "plain_text", text: "Order managers" } },
      { type: "button", action_id: "flag_chichi", value: "thread", text: { type: "plain_text", text: "Flag to Chichi" } } ] }] };
}

async function postNextButtons_(env, channel, threadTs) {
  const rep = await slack(env, "conversations.replies", { channel, ts: threadTs, limit: "1" });
  const parent = (rep.messages || [])[0] || {};
  const pt = [parent.text || "", ...(parent.attachments || []).map(a => a.text || a.fallback || "")].join("\n");
  const order = (pt.match(/order #\s*(\d{4,7})/i) || [])[1] || "";
  const nb = nextButtons_(order);
  await slack(env, "chat.postMessage", { channel, thread_ts: threadTs, text: nb.text, blocks: nb.blocks }, true);
}

async function handleCheckResult_(env, e) {
  if (await env.KV.get("ev:" + e.ts)) return;
  await kvSafe_(() => env.KV.put("ev:" + e.ts, "1", { expirationTtl: 3600 }));
  if (await env.KV.get("paused")) return;
  await postNextButtons_(env, e.channel, e.thread_ts);
}

async function nudgeDesigners_(env, p, act, user, post) {
  try {
    const sfa = act.action_id === "sfa_designers";
    const th = p.message && (p.message.thread_ts || p.message.ts);
    const key = "nudge:" + th + ":" + act.action_id;
    if (await env.KV.get(key)) return reply(p.response_url, "Already requested a moment ago.");
    await kvSafe_(() => env.KV.put(key, "1", { expirationTtl: 600 }));
    const rep = await slack(env, "conversations.replies", { channel: p.channel.id, ts: th, limit: "1" });
    const parent = (rep.messages || [])[0] || {};
    const pt = [parent.text || "", ...(parent.attachments || []).map(a => a.text || a.fallback || "")].join("\n");
    const order = (pt.match(/order #\s*(\d{4,7})/i) || [])[1] || "";
    const ids = [...new Set([dutyDesigner_("byteex", Date.now()), dutyDesigner_("email_slack", Date.now())].map(x => DESIGNERS[x]).filter(Boolean))];
    const tags = tagList_(ids, user);
    const what = sfa ? "sent for approval (SFA). Please remove any hold first, then send it for approval"
                     : "pushed to production (P2P). Please push it now";
    return post(`${tags} Order${order ? " #" + order : ""} is ready to be ${what}. Requested by <@${user}>.`);
  } catch (e) { return reply(p.response_url, "Could not do that: " + e.message); }
}

async function previewSentDraft_(env, p, user) {
  try {
    const th = p.message && (p.message.thread_ts || p.message.ts);
    const rep = await slack(env, "conversations.replies", { channel: p.channel.id, ts: th, limit: "1" });
    const parent = (rep.messages || [])[0] || {};
    const pt = [parent.text || "", ...(parent.attachments || []).map(a => a.text || a.fallback || "")].join("\n");
    const tid = (pt.match(/conversations\/(\d+)/) || [])[1];
    if (!tid) return reply(p.response_url, "I could not find the ticket link at the top of this thread.");
    const t = await getTicket(env, tid);
    const a = analyze(t);
    const incoming = t.msgs.filter(m => kind(m) === "incoming").sort((x, y) => when(x) - when(y));
    const nm = String((incoming[0] && incoming[0].sender && incoming[0].sender.name) || "").trim();
    const tok = nm.split(/\s+/)[0] || "";
    const first = /^[A-Za-z][A-Za-z'\-]{1,24}$/.test(tok) && !/loox|support|tell ?my ?tale|no-?reply|customer/i.test(nm)
      ? ((tok === tok.toUpperCase() || tok === tok.toLowerCase()) ? tok.toLowerCase().replace(/(^|-)([a-z])/g, (m, a, b) => a + b.toUpperCase()) : tok) : "";
    const text = `${first ? "Hi " + first + "," : "Hello,"}\n\nWe have sent you the updated preview with your requested changes. If you cannot find it, please check your spam or junk folder.\n\nPlease review it and approve it, or reply to this email with any changes you would like, and tell us exactly what you would like us to adjust.\n\nIf you requested manual approval, your order is already on hold and we will pick it back up once we hear back from you. If you did not, please bear in mind that the 24-hour timer started when the updated preview was sent. After that, the order moves to production automatically and changes can no longer be made.`;
    const id = "d" + Date.now();
    const d = { convId: a.id, tid, text, channel: p.channel.id, threadTs: th, canSend: true };
    await env.KV.put("draft:" + id, JSON.stringify(d), { expirationTtl: 172800 });
    await postPreview_(env, p.channel.id, th, id, d, "");
  } catch (e) { await reply(p.response_url, "Could not draft: " + e.message); }
}

// ===== Private notes on the ticket, straight from Slack =====
async function nameOf_(env, user) {
  if (NAMES[user]) return NAMES[user];
  try { const r = await slack(env, "users.info", { user }); return (r.user && (r.user.real_name || r.user.name)) || "a team member"; }
  catch (e) { return "a team member"; }
}

async function addTicketNote_(env, o) {
  const t = await getTicket(env, o.tid);
  const who = await nameOf_(env, o.user);
  await sendReply(env, t.id, "Slack note from " + who + ": " + o.text, true);
  if (o.tick) {
    try { await slack(env, "reactions.add", { channel: o.channel, timestamp: o.alertTs, name: "white_check_mark" }, true); }
    catch (e) { /* already ticked */ }
  }
  await slack(env, "chat.postMessage", { channel: o.channel, thread_ts: o.alertTs, unfurl_links: false,
    text: "Private note added to ticket " + o.tid + " by <@" + o.user + ">: \"" + o.text.slice(0, 300) + "\"" + (o.tick ? " Marked done." : "") }, true);
}

const NOTE_PRESETS = [
  "Reviewed in Slack. No action needed.",
  "Informed the designer on shift.",
  "Passed to the TikTok team to nudge.",
  "Already replied to the customer in Commslayer.",
  "Fixed directly in Shopify or Byteex.",
  "Waiting for the customer's reply.",
  "Passed to Chichi for a decision."
];

function noteView_(meta, text, presetIdx, tickOn) {
  const tickOpt = { text: { type: "plain_text", text: "Mark this alert as done (\u2705)" }, value: "tick" };
  const opts = NOTE_PRESETS.map((t, i) => ({ text: { type: "plain_text", text: t.slice(0, 70) }, value: String(i) }));
  const picker = { type: "static_select", action_id: "note_preset", placeholder: { type: "plain_text", text: "Pick a quick note, or write your own below" }, options: opts };
  if (presetIdx !== null && presetIdx !== undefined && opts[presetIdx]) picker.initial_option = opts[presetIdx];
  const tickEl = { type: "checkboxes", action_id: "val", options: [tickOpt] };
  if (tickOn !== false) tickEl.initial_options = [tickOpt];
  return { type: "modal", callback_id: "note_modal", private_metadata: JSON.stringify(meta),
    title: { type: "plain_text", text: "Add a private note" },
    submit: { type: "plain_text", text: "Add note" }, close: { type: "plain_text", text: "Cancel" },
    blocks: [
      { type: "input", block_id: "preset", dispatch_action: true, optional: true, label: { type: "plain_text", text: "Quick notes" }, element: picker },
      { type: "input", block_id: "note", label: { type: "plain_text", text: "Private note on ticket " + meta.tid + " (the customer never sees it). Edit it if you like." },
        element: { type: "plain_text_input", action_id: "val", multiline: true, initial_value: text || NOTE_PRESETS[0] } },
      { type: "input", block_id: "tick", optional: true, label: { type: "plain_text", text: "Alert" }, element: tickEl } ] };
}

async function notePreset_(env, p, act) {
  try {
    const meta = JSON.parse(p.view.private_metadata || "{}");
    const i = Number((act.selected_option && act.selected_option.value) || 0);
    const v = (p.view.state && p.view.state.values) || {};
    const tickOn = !!(v.tick && v.tick.val && (v.tick.val.selected_options || []).length);
    await slack(env, "views.update", { view_id: p.view.id, hash: p.view.hash, view: noteView_(meta, NOTE_PRESETS[i] || NOTE_PRESETS[0], i, tickOn) }, true);
  } catch (e) { /* the box simply stays as it is */ }
}

async function noteClick_(env, p, act, user, post) {
  try {
    const parts = String(act.value).split("|");
    const alertTs = parts[0], tid = parts[1];
    if (!alertTs || !tid) return reply(p.response_url, "I could not tell which ticket this is.");
    if (act.action_id === "no_action") {
      return await addTicketNote_(env, { channel: p.channel.id, alertTs, tid, user, text: "Reviewed in Slack. No action needed.", tick: true });
    }
    return await slack(env, "views.open", { trigger_id: p.trigger_id, view: noteView_({ channel: p.channel.id, alertTs, tid }, NOTE_PRESETS[0], 0, true) }, true);
  } catch (e) { return reply(p.response_url, "Could not do that: " + e.message); }
}

async function handleNoteSubmit_(env, p) {
  let meta = {};
  try { meta = JSON.parse(p.view.private_metadata || "{}"); } catch (e) { return; }
  try {
    if (!allowedList(env).includes(p.user.id)) throw new Error("you are not set up to do that");
    const v = p.view.state.values;
    const text = String((v.note && v.note.val && v.note.val.value) || "").trim() || "Reviewed in Slack. No action needed.";
    const tick = !!(v.tick && v.tick.val && (v.tick.val.selected_options || []).length);
    await addTicketNote_(env, { channel: meta.channel, alertTs: meta.alertTs, tid: meta.tid, user: p.user.id, text, tick });
  } catch (e) {
    try { await slack(env, "chat.postMessage", { channel: meta.channel, thread_ts: meta.alertTs, text: "Could not add the note: " + e.message }, true); } catch (e2) { /* nothing more to do */ }
  }
}


// ===== Add to SC list: store credit, refunds and cancellation list (Slack list) + a permanent log =====
const SC_KINDS = ["Refund", "Store credit", "Cancellation", "Refund and cancellation"];
const SC_ACTIONS = ["Cancelled in Byteex", "Cancelled the item", "Order is on hold", "Order rejected in Byteex", "Told the customer", "Nothing done yet"];
const scDay_ = ms => new Date((ms || Date.now()) + 8 * 3600000).toISOString().slice(0, 10);       // the Manila date
const scStamp_ = ms => new Date((ms || Date.now()) + 8 * 3600000).toISOString().slice(0, 16).replace("T", " ");
const scMoney_ = v => { const n = parseFloat(String(v || "").replace(/[^0-9.]/g, "")); return isFinite(n) ? Math.round(n * 100) / 100 : NaN; };

async function scOpen_(env, p, act, user) {
  let parent = "", thread = (act.value || "").split("|")[0] || (p.message && (p.message.thread_ts || p.message.ts)) || "";
  try { const r = await slack(env, "conversations.replies", { channel: p.channel.id, ts: (p.message && (p.message.thread_ts || p.message.ts)) || thread, limit: "1" }); parent = (r.messages && r.messages[0] && r.messages[0].text) || ""; } catch (e) { /* the form still opens, just not pre-filled */ }
  const order = ((parent.match(/Order:\s*\*?\s*(#?\d{4,7})/i) || [])[1] || "").replace(/^#?/, "#");
  const ticket = (parent.match(/https:\/\/app\.commslayer\.com\/[^\s>|]+conversations\/\d+/) || [])[0] || "";
  const inp = (id, label, extra) => ({ type: "input", block_id: id, label: { type: "plain_text", text: label }, element: Object.assign({ type: "plain_text_input", action_id: "v" }, extra || {}) });
  const view = { type: "modal", callback_id: "sc_modal", private_metadata: JSON.stringify({ channel: p.channel.id, thread: (p.message && (p.message.thread_ts || p.message.ts)) || thread, ticket, alertTs: thread }),
    title: { type: "plain_text", text: "Add to SC list" }, submit: { type: "plain_text", text: "Add to list" }, close: { type: "plain_text", text: "Cancel" },
    blocks: [
      inp("order", "Order number", order && order !== "#" ? { initial_value: order } : { placeholder: { type: "plain_text", text: "#224110" } }),
      { type: "input", block_id: "kind", label: { type: "plain_text", text: "What is it?" }, element: { type: "static_select", action_id: "v", initial_option: { text: { type: "plain_text", text: SC_KINDS[0] }, value: SC_KINDS[0] }, options: SC_KINDS.map(k => ({ text: { type: "plain_text", text: k }, value: k })) } },
      inp("amount", "Amount", { placeholder: { type: "plain_text", text: "For example 24.99" } }),
      inp("reason", "Why are we refunding?", { multiline: true }),
      { type: "input", block_id: "actions", optional: true, label: { type: "plain_text", text: "Actions already taken" }, element: { type: "checkboxes", action_id: "v", options: SC_ACTIONS.map(a => ({ text: { type: "plain_text", text: a }, value: a })) } },
      Object.assign(inp("other", "Anything else you did", { placeholder: { type: "plain_text", text: "For example cancelled the add-on in Byteex" } }), { optional: true })
    ] };
  return await slack(env, "views.open", { trigger_id: p.trigger_id, view }, true);
}

async function scDeliver_(env, rec) {
  const out = { sheet: "off", errors: [] };
  const flat = { order_number: rec.order, type: rec.kind, amount: String(rec.amount), reason: rec.reason, actions: rec.actions, submitted_by: rec.by, ticket_link: rec.ticket, date: rec.stamp };
  if (env.REFUND_LOG_URL) {
    try { const r = await fetch(env.REFUND_LOG_URL, { method: "POST", headers: { "Content-Type": "text/plain" }, body: JSON.stringify(Object.assign({ key: env.REFUND_LOG_KEY || "" }, flat)), redirect: "follow" });
      const t = await r.text(); out.sheet = r.ok && !/"ok"\s*:\s*false/.test(t) ? "ok" : "failed"; if (out.sheet === "failed") out.errors.push("the Google Sheet refused it"); }
    catch (e) { out.sheet = "failed"; out.errors.push("the Google Sheet could not be reached"); }
  }
  await kvSafe_(async () => {                                                        // the app's own copy, so the refund command always works
    const key = "sc:" + scDay_(rec.ms); let arr = []; try { arr = JSON.parse((await env.KV.get(key)) || "[]"); } catch (e) { arr = []; }
    arr.push({ o: rec.order, k: rec.kind, a: rec.amount, r: String(rec.reason).slice(0, 140), u: rec.by, t: rec.ms }); if (arr.length > 400) arr = arr.slice(-400);
    await env.KV.put(key, JSON.stringify(arr), { expirationTtl: 60 * 86400 });
  });
  return out;
}

async function handleScSubmit_(env, p) {
  const v = p.view.state.values, meta = JSON.parse(p.view.private_metadata || "{}"), user = p.user.id;
  const val = id => ((v[id] && v[id].v && v[id].v.value) || "").trim();
  const acts = ((v.actions && v.actions.v && v.actions.v.selected_options) || []).map(o => o.value);
  const other = val("other"); if (other) acts.push(other);
  const amount = scMoney_(val("amount"));
  const post = text => slack(env, "chat.postMessage", { channel: meta.channel, thread_ts: meta.thread, text }, true);
  if (!isFinite(amount)) return await post("<@" + user + "> the amount \"" + val("amount") + "\" is not a number, so nothing was added to the SC log. Please press Add to SC list again and type it like 24.99.");
  const rec = { ms: Date.now(), stamp: scStamp_(), order: val("order").replace(/^#?/, "#"), kind: (v.kind && v.kind.v && v.kind.v.selected_option && v.kind.v.selected_option.value) || SC_KINDS[0],
    amount, reason: val("reason"), actions: acts.join("; ") || "None listed", by: p.user.name || p.user.username || user, ticket: meta.ticket || "" };
  const res = await scDeliver_(env, rec);
  const lines = [":white_check_mark: *Added to the SC log* by <@" + user + ">: " + rec.kind + ", order " + rec.order + ", $" + rec.amount.toFixed(2), "Why: " + rec.reason, "Actions taken: " + rec.actions];
  if (res.sheet === "off") lines.push(":warning: The Google Sheet is not connected yet, so this was only saved in the app. Ask Chichi to finish the setup.");
  if (res.errors.length) lines.push(":warning: " + res.errors.join("; ") + ". It is still saved in the app's own record.");
  return await post(lines.join("\n"));
}

async function refundReport_(env, range) {
  const days = range === "today" ? 1 : range === "month" ? 31 : range === "all" ? 60 : 7, all = [];
  for (let i = 0; i < days; i++) { const d = scDay_(Date.now() - i * 86400000); try { all.push(...JSON.parse((await env.KV.get("sc:" + d)) || "[]")); } catch (e) { /* skip a bad day */ } }
  const label = { today: "today", week: "the last 7 days", month: "the last 31 days", all: "the last 60 days" }[range] || "the last 7 days";
  if (!all.length) return "No refunds, store credits or cancellations were added to the SC log in " + label + ".";
  const sum = a => a.reduce((t, x) => t + (x.a || 0), 0), by = (f) => { const m = {}; all.forEach(x => { const k = f(x); m[k] = m[k] || { n: 0, t: 0 }; m[k].n++; m[k].t += x.a || 0; }); return m; };
  const fmt = m => Object.keys(m).sort((x, y) => m[y].t - m[x].t).map(k => k + " " + m[k].n + " ($" + m[k].t.toFixed(2) + ")").join(", ");
  const latest = all.sort((x, y) => y.t - x.t).slice(0, 5).map(x => "\u2022 " + x.o + ", $" + (x.a || 0).toFixed(2) + ", " + x.k + ", " + x.u + ": " + x.r.slice(0, 70)).join("\n");
  return "*SC log, " + label + ":* " + all.length + " entries, *$" + sum(all).toFixed(2) + "* in total.\nBy type: " + fmt(by(x => x.k)) + "\nBy person: " + fmt(by(x => x.u)) + "\nLatest:\n" + latest + "\n" + (env.REFUND_SHEET_URL ? "<" + env.REFUND_SHEET_URL + "|Open the full history in the sheet>" : "_The full history is in the Google Sheet log._");
}

// ===== Send to Notion: a Slack form built from your Notion database's own fields =====
const NOTION_TYPES = ["title", "rich_text", "url", "email", "phone_number", "number", "select", "status", "multi_select", "checkbox", "date"];

// The secret may be named NOTION_TOKENN (when the old NOTION_TOKEN name was already taken). The newer one wins if both exist.
function notionToken_(env) { return env.NOTION_TOKENN || env.NOTION_TOKEN || ""; }

function notionHeaders_(env) {
  return { Authorization: "Bearer " + notionToken_(env), "Notion-Version": "2022-06-28", "Content-Type": "application/json" };
}

async function notionSchema_(env, force) {
  if (!force) { const c = await env.KV.get("notionSchema"); if (c) { try { return JSON.parse(c); } catch (e) { /* read it fresh */ } } }
  if (!notionToken_(env) || !env.NOTION_DB) throw new Error("Notion is not set up yet (the Notion token and NOTION_DB are missing in Cloudflare).");
  const r = await fetch("https://api.notion.com/v1/databases/" + env.NOTION_DB, { headers: notionHeaders_(env) });
  const j = await r.json();
  if (!r.ok) {
    const msg = String(j.message || r.status);
    if (/is a page, not a database/i.test(msg)) throw new Error("that ID is a page that contains the tracker, not the tracker itself. Open the tracker database, click the three dots, choose Copy link, and use the ID from that link.");
    throw new Error("Notion said: " + msg);
  }
  const optionsOf = p => (p.select && p.select.options) || (p.status && p.status.options) || (p.multi_select && p.multi_select.options) || [];
  const out = {
    title: ((j.title || [])[0] || {}).plain_text || "",
    props: Object.keys(j.properties || {}).map(name => ({ name, type: j.properties[name].type, options: optionsOf(j.properties[name]).map(o => o.name) }))
  };
  await kvSafe_(() => env.KV.put("notionSchema", JSON.stringify(out), { expirationTtl: 600 }));
  return out;
}

function notionClean_(t) {
  return String(t || "").replace(/<(https?:[^|>]+)\|([^>]+)>/g, "$2 ($1)").replace(/<(https?:[^>]+)>/g, "$1")
    .replace(/<@[A-Z0-9]+>/g, "").replace(/<!\w+>/g, "").replace(/[*~`]/g, "").replace(/\n{3,}/g, "\n\n").trim();
}

// What we know about the message the button was clicked on
async function notionContext_(env, p, act) {
  const channel = p.channel.id;
  let alertTs = "", tid = "", threadTs = "", m = {};
  if (channel === env.WATCH_CHANNEL) {
    const parts = String(act.value).split("|");
    alertTs = parts[0]; tid = parts[1] || ""; threadTs = alertTs;
    const r = await slack(env, "conversations.history", { channel, latest: alertTs, oldest: alertTs, inclusive: "true", limit: "1" });
    m = (r.messages || [])[0] || {};
  } else {
    threadTs = (p.message && (p.message.thread_ts || p.message.ts)) || "";
    const r = await slack(env, "conversations.replies", { channel, ts: threadTs, limit: "1" });
    m = (r.messages || [])[0] || {};
  }
  const raw = [m.text || "", ...(m.attachments || []).map(a => a.text || a.fallback || "")].join("\n");
  tid = tid || (raw.match(/conversations\/(\d+)/) || [])[1] || "";
  const lines = raw.split("\n");
  const bullets = lines.filter(l => /^\s*[\u2022\-*]\s+/.test(l)).map(l => l.replace(/^\s*[\u2022\-*]\s+/, "").trim());
  const briefLines = lines.filter(l => /^\W*(Book \/ child|Pages?|Change|Details given|Unclear)\W*:/i.test(l)).map(l => notionClean_(l));
  const who = ((raw.match(/Customer:\s*([^\n*]+)/i) || [])[1] || "").trim();
  const summary = (who ? who + ". " : "") + (bullets.length ? bullets.join(" ") : briefLines.length ? briefLines.join("; ") : notionClean_(raw).slice(0, 400));
  return {
    summary: summary.slice(0, 1500),
    channel, threadTs, alertTs, tid,
    order: (raw.match(/order[:\s#]*#?\s*(\d{4,7})/i) || [])[1] || "",
    customer: ((raw.match(/Customer:\s*([^\n*]+)/i) || [])[1] || "").trim(),
    type: typeOf_(raw),
    slackLink: threadTs ? `${WORKSPACE}/archives/${channel}/p${String(threadTs).replace(".", "")}` : "",
    clLink: tid ? `https://app.commslayer.com/app/accounts/7099/conversations/${tid}` : "",
    text: notionClean_(raw).slice(0, 1800)
  };
}

// Pre-fill each field from what we know, guessing by the field's name
function notionPrefill_(p, c, who) {
  const n = p.name.toLowerCase();
  if (p.type === "title") {
    // a title called "Order Number" holds just the order digits, like the rows your team already has
    if (/order/.test(n)) return c.order || (c.tid ? "Ticket " + c.tid : "");
    return c.order ? "Order #" + c.order + " - " + (c.type || "design review") : c.tid ? "Ticket " + c.tid + (c.type ? " - " + c.type : "") : (c.type || "Slack escalation");
  }
  if (p.type === "checkbox" || p.type === "multi_select") return "";
  if (p.type === "date") {
    if (/due|deadline|resolve|fix|complete|eta|finish/.test(n)) return "";
    return /date|when|reported|created|raised|logged|submitted/.test(n) ? new Date().toISOString().slice(0, 10) : "";
  }
  if (p.type === "number") return /order/.test(n) && c.order ? c.order : "";
  if (p.type === "select" || p.type === "status") {
    // only a status is pre-filled, and only with a clear "new" option. Never guess a cause, fault or resolution, and never fall back to the first option
    if (/status|state|stage/.test(n)) return (p.options || []).find(o => /^(pending|new|open|not started|to ?do|backlog|triage|reported)/i.test(o)) || "";
    return "";
  }
  if (/slack/.test(n)) return c.slackLink || "";
  if (/ticket|conversation|commslayer|support link|url|link/.test(n)) return c.clLink || "";
  if (/order/.test(n)) return c.order ? "#" + c.order : "";
  if (/reporter|reported by|raised by|submitted|created by|owner|logged by/.test(n)) return who || "";
  if (/customer|client|contact|name/.test(n)) return c.customer || "";
  if (/descr|detail|summary|note|issue|problem|request|comment|what|context/.test(n)) return (c.summary || "") + (c.clLink ? "\nCommslayer: " + c.clLink : "");
  return "";
}

// Fields that must be filled in before the form can be sent. NOTION_REQUIRED = comma-separated pieces of field names (any case), or "none".
const NOTION_REQUIRED_DEFAULT = "fault,cause,case status,request date,resolution,backend cancellation status,which line";
function notionRequired_(env) {
  const raw = String(env.NOTION_REQUIRED === undefined ? NOTION_REQUIRED_DEFAULT : env.NOTION_REQUIRED).trim().toLowerCase();
  return raw === "none" || raw === "" ? [] : raw.split(",").map(x => x.trim()).filter(Boolean);
}
function notionForm_(schema, c, who, req) {
  req = req || [];
  const props = schema.props.filter(p => NOTION_TYPES.indexOf(p.type) !== -1);
  props.sort((a, b) => (b.type === "title") - (a.type === "title"));
  const blocks = [];
  for (const p of props.slice(0, 30)) {
    const val = notionPrefill_(p, c, who);
    const label = { type: "plain_text", text: p.name.slice(0, 200) };
    const opt = o => ({ text: { type: "plain_text", text: String(o).slice(0, 75) }, value: String(o).slice(0, 150) });
    let el;
    if (p.type === "checkbox") el = { type: "checkboxes", action_id: "v", options: [opt("Yes")] };
    else if (p.type === "date") { el = { type: "datepicker", action_id: "v" }; if (val) el.initial_date = val; }
    else if (p.type === "number") { el = { type: "number_input", action_id: "v", is_decimal_allowed: true }; if (val) el.initial_value = String(val); }
    else if (p.type === "select" || p.type === "status") {
      const opts = (p.options || []).slice(0, 100).map(opt); if (!opts.length) continue;
      el = { type: "static_select", action_id: "v", options: opts };
      const init = opts.find(o => o.value === String(val).slice(0, 150)); if (val && init) el.initial_option = init;
    } else if (p.type === "multi_select") {
      const opts = (p.options || []).slice(0, 100).map(opt); if (!opts.length) continue;
      el = { type: "multi_static_select", action_id: "v", options: opts };
    } else { el = { type: "plain_text_input", action_id: "v", multiline: p.type === "rich_text" }; if (val) el.initial_value = String(val).slice(0, 3000); }
    blocks.push({ type: "input", block_id: ("n|" + p.type + "|" + p.name).slice(0, 255), optional: !(p.type === "title" || (p.type !== "checkbox" && req.some(t => p.name.toLowerCase().indexOf(t) !== -1))), label, element: el });
  }
  return blocks;
}

function notionLoading_(text) {
  return { type: "modal", title: { type: "plain_text", text: "Send to Notion" }, close: { type: "plain_text", text: "Close" },
    blocks: [{ type: "section", text: { type: "mrkdwn", text } }] };
}

async function notionOpen_(env, p, act, user) {
  let viewId = "";
  try {
    const opened = await slack(env, "views.open", { trigger_id: p.trigger_id, view: notionLoading_("Loading the form from Notion...") }, true);
    viewId = opened.view && opened.view.id;
    const [schema, ctx] = await Promise.all([notionSchema_(env, false), notionContext_(env, p, act)]);
    const who = await nameOf_(env, user);
    const blocks = notionForm_(schema, ctx, who, notionRequired_(env));
    if (!blocks.length) throw new Error("the Notion database has no fields Slack can fill in");
    const meta = { ch: ctx.channel, th: ctx.threadTs, tid: ctx.tid, order: ctx.order, sl: ctx.slackLink, cl: ctx.clLink, tx: ctx.text.slice(0, 1200) };
    await slack(env, "views.update", { view_id: viewId, view: { type: "modal", callback_id: "notion_modal", private_metadata: JSON.stringify(meta),
      title: { type: "plain_text", text: "Send to Notion" }, submit: { type: "plain_text", text: "Send" }, close: { type: "plain_text", text: "Cancel" }, blocks } }, true);
  } catch (e) {
    try {
      if (viewId) await slack(env, "views.update", { view_id: viewId, view: notionLoading_("Could not open the form: " + e.message) }, true);
      else if (p.response_url) await reply(p.response_url, "Could not open the form: " + e.message);
    } catch (e2) { /* nothing more to do */ }
  }
}

async function handleNotionSubmit_(env, p) {
  let meta = {};
  try { meta = JSON.parse(p.view.private_metadata || "{}"); } catch (e) { return; }
  const say = (text) => slack(env, "chat.postMessage", { channel: meta.ch, thread_ts: meta.th || undefined, unfurl_links: false, text }, true);
  try {
    if (!canClarify_(env, p.user.id)) throw new Error("you are not set up to do that");
    const v = p.view.state.values || {};
    const props = {}; let title = "";
    const chunks = s => (String(s).match(/[\s\S]{1,2000}/g) || []).slice(0, 50).map(t => ({ text: { content: t } }));
    for (const bid of Object.keys(v)) {
      if (bid.indexOf("n|") !== 0) continue;
      const parts = bid.split("|"), type = parts[1], name = parts.slice(2).join("|");
      const st = v[bid].v || {};
      const val = (st.value === undefined || st.value === null) ? "" : String(st.value).trim();
      const many = st.selected_options || [];
      if (type === "title") { title = val || "Slack escalation"; props[name] = { title: [{ text: { content: title.slice(0, 2000) } }] }; }
      else if (type === "rich_text" && val) props[name] = { rich_text: chunks(val) };
      else if (type === "url" && val) props[name] = { url: val };
      else if (type === "email" && val) props[name] = { email: val };
      else if (type === "phone_number" && val) props[name] = { phone_number: val };
      else if (type === "number" && val !== "" && !isNaN(Number(val))) props[name] = { number: Number(val) };
      else if (type === "select" && st.selected_option) props[name] = { select: { name: st.selected_option.value } };
      else if (type === "status" && st.selected_option) props[name] = { status: { name: st.selected_option.value } };
      else if (type === "multi_select" && many.length) props[name] = { multi_select: many.map(o => ({ name: o.value })) };
      else if (type === "checkbox") props[name] = { checkbox: many.length > 0 };
      else if (type === "date" && st.selected_date) props[name] = { date: { start: st.selected_date } };
    }
    const who = await nameOf_(env, p.user.id);
    const para = text => ({ object: "block", type: "paragraph", paragraph: { rich_text: [{ type: "text", text: { content: String(text).slice(0, 2000) } }] } });
    const kids = [para("Sent from Slack by " + who + ".")];
    if (meta.sl) kids.push(para("Slack alert: " + meta.sl));
    if (meta.cl) kids.push(para("Commslayer ticket: " + meta.cl));
    if (meta.tx) kids.push(para("Original message:\n" + meta.tx));
    const r = await fetch("https://api.notion.com/v1/pages", { method: "POST", headers: notionHeaders_(env),
      body: JSON.stringify({ parent: { database_id: env.NOTION_DB }, properties: props, children: kids }) });
    const page = await r.json();
    if (!r.ok) throw new Error("Notion said: " + (page.message || r.status));
    await say("Sent to Notion by <@" + p.user.id + ">: <" + page.url + "|" + (title || "open the page") + ">");
  } catch (e) {
    try { await say("Could not send to Notion: " + e.message); } catch (e2) { /* nothing more to do */ }
  }
}

// ===== Flag to Chichi: a direct message to her, instead of tagging her on every alert =====
function flagView_(meta) {
  return { type: "modal", callback_id: "flag_modal", private_metadata: JSON.stringify(meta),
    title: { type: "plain_text", text: "Flag to Chichi" }, submit: { type: "plain_text", text: "Send flag" }, close: { type: "plain_text", text: "Cancel" },
    blocks: [
      { type: "section", text: { type: "mrkdwn", text: "This sends Chichi a direct message with a link to this alert." } },
      { type: "input", block_id: "why", optional: true, label: { type: "plain_text", text: "Why are you flagging it? (optional)" },
        element: { type: "plain_text_input", action_id: "v", multiline: true, placeholder: { type: "plain_text", text: "For example: customer is threatening a chargeback" } } } ] };
}

async function flagOpen_(env, p, act, user) {
  try {
    const th = (p.message && (p.message.thread_ts || p.message.ts)) || "";
    const meta = { ch: p.channel.id, th: p.channel.id === env.WATCH_CHANNEL ? String(act.value).split("|")[0] : th, val: String(act.value) };
    await slack(env, "views.open", { trigger_id: p.trigger_id, view: flagView_(meta) }, true);
  } catch (e) { if (p.response_url) { try { await reply(p.response_url, "Could not open the flag box: " + e.message); } catch (e2) { /* nothing more to do */ } } }
}

async function handleFlagSubmit_(env, p) {
  let meta = {};
  try { meta = JSON.parse(p.view.private_metadata || "{}"); } catch (e) { return; }
  const inThread = (text) => slack(env, "chat.postMessage", { channel: meta.ch, thread_ts: meta.th || undefined, unfurl_links: false, text }, true);
  try {
    if (!canClarify_(env, p.user.id)) throw new Error("you are not set up to do that");
    const why = String((((p.view.state || {}).values || {}).why || {}).v ? p.view.state.values.why.v.value || "" : "").trim();
    const c = await notionContext_(env, { channel: { id: meta.ch }, message: { thread_ts: meta.th } }, { value: meta.val });
    const lines = [":triangular_flag_on_post: *Flagged for you by <@" + p.user.id + ">*"];
    if (c.type) lines.push("*Type:* " + c.type);
    if (c.customer) lines.push("*Customer:* " + c.customer + (c.order ? "   *Order:* #" + c.order : ""));
    if (why) lines.push("*Why:* " + why);
    lines.push([c.slackLink ? "<" + c.slackLink + "|Open the Slack alert>" : "", c.clLink ? "<" + c.clLink + "|Commslayer ticket " + c.tid + ">" : ""].filter(Boolean).join("  |  "));
    if (c.text) lines.push("> " + c.text.slice(0, 400).replace(/\n+/g, "\n> "));
    let sent = true;
    try { await slack(env, "chat.postMessage", { channel: PEOPLE.chichi, unfurl_links: false, text: lines.join("\n") }, true); }
    catch (e) { sent = false; }
    if (sent) await inThread("Flagged to Chichi by <@" + p.user.id + ">. She has been sent a direct message.");
    else await inThread("<@" + PEOPLE.chichi + "> flagged by <@" + p.user.id + ">" + (why ? ": " + why : ".") + " (I could not send her a direct message, so I tagged her here.)");
  } catch (e) {
    try { await inThread("Could not flag this: " + e.message); } catch (e2) { /* nothing more to do */ }
  }
}

async function handleClarifyShortcut(env, p) {
  const say = (t) => reply(p.response_url, t);
  try {
    if (await env.KV.get("paused")) return await say("Paused right now.");
    const user = p.user.id;
    if (!canClarify_(env, user)) return await say("You are not set up to use this.");
    const msg = p.message || {};
    const threadTs = msg.thread_ts && msg.thread_ts !== msg.ts ? msg.thread_ts : null;
    const text = (msg.text || "").trim();
    if (!threadTs || !text || msg.bot_id) {
      return await say("In the designer brief's thread, write what you don't understand, then tap Clarify with CS on your own message.");
    }
    await handleClarify(env, { channel: p.channel.id, threadTs, user, text });
  } catch (e) {
    await say("Could not do that: " + e.message);
  }
}

async function handleClarify(env, o) {
  const rep = await slack(env, "conversations.replies", { channel: o.channel, ts: o.threadTs, limit: "30" });
  const msgs = rep.messages || [];
  const parent = msgs[0] || {};
  const briefText = [parent.text || "", ...(parent.attachments || []).map(a => a.text || a.fallback || "")].join("\n");
  const tid = (briefText.match(/conversations\/(\d+)/) || [])[1];
  const order = (briefText.match(/order #\s*(\d{4,7})/i) || [])[1] || "";
  const thread = msgs.slice(0, 15).map(m => (m.bot_id ? "[Brief or bot] " : "[Person] ") + (m.text || "").replace(/\s+/g, " ").trim())
    .join("\n---\n").slice(0, 4500);

  const sys = `A designer is working from a designer brief for a personalized children's book and does not understand part of it. Using the thread and the designer's own words, write your answer in exactly two parts, using these two marker lines on their own line, and nothing before the first marker:

===FOR CS===
A short numbered list, in plain words, of exactly what the designer needs clarified, so a customer service agent can answer it or ask the customer. Start with one short line saying what the designer already understood, if anything. Keep it brief.

===FOR CUSTOMER===
A short, clean email to the customer asking ONLY for the missing details. Use exactly this layout, with a blank line between parts:
1. "Hi <first name>," (or "Hello," if the name is unknown).
2. One short line saying we are waiting to hear back from them before making any changes, so we can get every change right in one go, because our goal is to get it right the first time.
3. One short line such as "To get this right, please send us:" followed by a bulleted list. Put each missing detail on its own line starting with "- ". Name the exact page, book or child where you know it. Make each bullet one short, specific item, for example "- Which pages the hair change applies to" or "- Whether the hair should be lighter or darker than it is now". No more than five bullets.
4. One short closing line saying we will update their book and send a new preview once we hear back.
Do not write a sign-off or a name. Do not say the order is paused, on hold, or tagged, and do not mention any timeline. Keep the whole email brief, simple and easy to scan.

` + STYLE + "\n\nThe layout above overrides the sentence limit in the style rules.\n\n" + POLICY;
  const raw = (await bigAi_(env, sys, `Customer first name: unknown\n\nThread:\n${thread}\n\nWhat the designer does not understand:\n${o.text}`, 900)).replace(/```[a-z]*/gi, "");
  const m = raw.match(/===\s*FOR CS\s*===([\s\S]*?)===\s*FOR CUSTOMER\s*===([\s\S]*)$/i);
  const csQ = ((m && m[1].trim()) || ("The designer says: " + o.text)).trim();
  const custMsg = m ? cleanDraft_(m[2].trim()) : "";

  const ids = [...new Set(whoIsOn(Date.now()))];
  const tags = ids.map(u => `<@${u}>`).join(" ");
  await slack(env, "chat.postMessage", { channel: o.channel, thread_ts: o.threadTs, unfurl_links: false,
    text: `${tags} *Designer needs clarification*${order ? ` (order #${order})` : ""}\n${csQ}\n_Reminder: put the order on hold while we wait for the customer's reply._` }, true);

  if (!custMsg) {
    await slack(env, "chat.postMessage", { channel: o.channel, thread_ts: o.threadTs,
      text: "I could not write the customer message this time. Try again, or write it yourself." }, true);
    return;
  }
  if (tid) {
    const a = analyze(await getTicket(env, tid));
    const id = "d" + Date.now();
    const d = { convId: a.id, tid, text: custMsg, channel: o.channel, threadTs: o.threadTs,
      canSend: !NO_SEND.test(briefText + " " + o.text) };
    await env.KV.put("draft:" + id, JSON.stringify(d), { expirationTtl: 172800 });
    await postPreview_(env, o.channel, o.threadTs, id, d, "");
  }
}
async function planFromThread_(env, channel, threadTs, uptoTs) {
  const r = await slack(env, "conversations.replies", { channel, ts: threadTs, limit: "50" });
  const all = r.messages || [];
  const parent = all[0] || {};
  const parentText = [parent.text || "", ...(parent.attachments || []).map(a => a.text || a.fallback || "")].join("\n");
  const brief = {
    pages: ((parentText.match(/Pages?:\s*([^\n]+)/i) || [])[1] || "").trim(),
    change: ((parentText.match(/Change:\s*([^\n]+)/i) || [])[1] || "").trim()
  };
  const msgs = all.filter(m => Number(m.ts) < Number(uptoTs) &&
    !/^(File check against|Re-check #|Checking \*|The file check failed|I could not|Could not|The brief says)/.test(m.text || "") &&
    !/Designer needs clarification/.test(m.text || ""));
  const text = msgs.map(m => {
    const t = [m.text || "", ...(m.attachments || []).map(a => a.text || a.fallback || "")].join(" ").replace(/\s+/g, " ").trim();
    return (m.bot_id ? "[Brief or bot] " : "[Team] ") + t;
  }).join("\n---\n").slice(0, 7000);
  const sys = `You read a Slack thread where a designer brief and team instructions describe changes to a personalized children's book. Return JSON only:
{"text_changes":[{"page":NUMBER or null,"text":"the exact new wording that must appear"}],"visual_changes":[{"page":NUMBER or null,"what":"short description, for example eyes blue or darker hair"}]}
Rules: a text change is replacing or adding words, and "text" must be the full new wording copied from the thread on a single line (it is often in an earlier message above the brief). Everything else, such as colors, faces, hair, poses or layout, is a visual change. If a change covers a range of pages, add one entry per page. If a change names no page, still include it with "page": null. If the brief says Change: None, or no change is needed, return empty arrays. Never invent text or pages.`;
  const out = await bigAi_(env, sys, text, 900);
  let j = {};
  try { j = JSON.parse(out.match(/\{[\s\S]*\}/)[0].replace(/[\r\n]+/g, " ")); } catch (e) { /* empty plan */ }
  const pageOf = v => { const n = Number(v); return Number.isInteger(n) && n > 0 ? n : null; };
  const arr = v => (Array.isArray(v) ? v : []);
  return {
    brief,
    text_changes: arr(j.text_changes).filter(x => x && x.text && String(x.text).trim().length > 3).slice(0, 40)
      .map(x => ({ page: pageOf(x.page), text: String(x.text).slice(0, 1500) })),
    visual_changes: arr(j.visual_changes).filter(x => x && x.what).slice(0, 40)
      .map(x => ({ page: pageOf(x.page), what: String(x.what).slice(0, 120) }))
  };
}
async function dispatchCheck_(env, payload) {
  const r = await fetch(`https://api.github.com/repos/${env.GH_REPO}/dispatches`, {
    method: "POST",
    headers: { Authorization: "Bearer " + env.GH_TOKEN, Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "tmt-triage", "Content-Type": "application/json" },
    body: JSON.stringify({ event_type: "check-pdf",
      client_payload: { file_url: payload.file_url, channel: payload.channel, thread_ts: payload.thread_ts, plan: JSON.stringify(payload.plan) } })
  });
  if (!r.ok) throw new Error("GitHub " + r.status + " " + (await r.text()).slice(0, 150));
}
async function startCheck_(env, channel, threadTs, pdf, uptoTs, say) {
  if (!env.GH_REPO || !env.GH_TOKEN) return await say("File check is not set up yet (GH_REPO and GH_TOKEN are missing).");
  const plan = await planFromThread_(env, channel, threadTs, uptoTs);
  if (!plan.text_changes.length && !plan.visual_changes.length) {
    const ch = (plan.brief && plan.brief.change) || "";
    if (/^(none|n\/a|no change)/i.test(ch)) {
      return await say(`The brief says there is no change to make (Change: ${ch}), so there is nothing to check this file against.`);
    }
    return await say("I could not find a change to check this file against." +
      (plan.brief && plan.brief.pages ? ` The brief says Pages: ${plan.brief.pages}.` : "") +
      " Describe what should change (and the pages, if you know them) in the brief or a reply, then post the file again or say: check.");
  }
  const n = Number((await env.KV.get("chkn:" + threadTs)) || 0) + 1;
  await kvSafe_(() => env.KV.put("chkn:" + threadTs, String(n), { expirationTtl: 1209600 }));
  await kvSafe_(() => env.KV.put("chkrecent:" + threadTs, "1", { expirationTtl: 60 }));
  await dispatchCheck_(env, { file_url: pdf.url_private_download || pdf.url_private, channel, thread_ts: threadTs, plan });
  await say(`${n > 1 ? "Re-check #" + n + ": " : ""}Checking *${pdf.name || "the file"}* against the brief now: ${plan.text_changes.length} text change(s) and ${plan.visual_changes.length} visual change(s). The result will appear here in about 3 to 5 minutes.`);
}
async function handleFileShare(env, e) {
  if (!env.FORWARD_CHANNEL || e.channel !== env.FORWARD_CHANNEL) return;
  if (!e.thread_ts || e.thread_ts === e.ts) return;
  const pdf = (e.files || []).find(f => f.mimetype === "application/pdf" || /\.pdf$/i.test(f.name || ""));
  if (!pdf) return;
  if (await env.KV.get("chk:" + pdf.id)) return;
  await kvSafe_(() => env.KV.put("chk:" + pdf.id, "1", { expirationTtl: 86400 }));
  if (await env.KV.get("paused")) return;
  const say = (text) => slack(env, "chat.postMessage", { channel: e.channel, thread_ts: e.thread_ts, text }, true);
  try {
    await startCheck_(env, e.channel, e.thread_ts, pdf, e.ts, say);
  } catch (err) {
    await say("Could not start the file check: " + err.message);
  }
}
function b64(buf) {
  let s = "";
  const b = new Uint8Array(buf);
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
  return btoa(s);
}

async function transcribeClip(env, f) {
  const r = await fetch(f.url_private_download || f.url_private, { headers: { Authorization: "Bearer " + env.SLACK_BOT_TOKEN } });
  if (!r.ok) throw new Error("could not download the clip (" + r.status + "). Check the files:read permission");
  const buf = await r.arrayBuffer();
  if (buf.byteLength > 8000000) throw new Error("the clip is too long. Keep it under a minute or two");
  let text = "";
  try {
    const o = await env.AI.run("@cf/openai/whisper-large-v3-turbo", { audio: b64(buf) });
    text = (o.text || "").trim();
  } catch (e1) {
    try {
      const o = await env.AI.run("@cf/openai/whisper", { audio: [...new Uint8Array(buf)] });
      text = (o.text || "").trim();
    } catch (e2) {
      throw new Error("could not read the voice clip (" + e2.message + "). Dictate with your keyboard microphone instead");
    }
  }
  if (!text) throw new Error("I could not hear any words in the clip. Try again, or dictate with your keyboard microphone");
  return text;
}

async function handleShortcut(env, p) {
  if (env.FORWARD_CHANNEL && p.channel && p.channel.id === env.FORWARD_CHANNEL) return handleClarifyShortcut(env, p);
  const say = (t) => reply(p.response_url, t);
  try {
    if (await env.KV.get("paused")) return await say("Paused right now.");
    const user = p.user.id;
    if (!allowedList(env).includes(user)) return await say("You are not set up to draft replies.");
    const msg = p.message || {};
    const parentTs = msg.thread_ts && msg.thread_ts !== msg.ts ? msg.thread_ts : null;
    let instruction = (msg.text || "").trim();
    let heard = "";
    const clip = (msg.files || []).find(f => f.subtype === "slack_audio" || /^(audio|video)\//.test(f.mimetype || ""));
    if (clip) {
      const t = clip.transcription && clip.transcription.preview && clip.transcription.preview.content;
      heard = t || await transcribeClip(env, clip);
      instruction = (instruction + " " + heard).trim();
    }
    if (!parentTs || !instruction || msg.bot_id || msg.subtype === "bot_message") {
      return await say("In the alert's thread, write or record what you want to tell the customer, then tap Draft reply on your own message.");
    }
    await makeDraft(env, { channel: p.channel.id, parentTs, user, instruction, heard, say });
  } catch (e) {
    await say("Could not draft: " + e.message);
  }
}

function cleanDraft_(out) {
  return out.replace(/\u2014/g, ",").replace(/\u2013/g, "-")
    .replace(/\n+\s*(warm(est)? regards|best regards|kind regards|sincerely|regards)[\s\S]*$/i, "").trim();
}

async function bigAi_(env, system, user, max) {
  try { return await ai(env, system, user, max, "@cf/meta/llama-3.3-70b-instruct-fp8-fast"); }
  catch (e) { if (e && e.message === AI_ALLOWANCE_MSG) throw e; return await ai(env, system, user, max); }          // no second try when the allowance is gone: it only wastes calls
}

async function makeDraft(env, o) {
  const rep = await slack(env, "conversations.replies", { channel: o.channel, ts: o.parentTs, limit: "1" });
  const parent = (rep.messages || [])[0] || {};
  const alert = [parent.text || "", ...(parent.attachments || []).map(a => a.text || a.fallback || "")].join("\n");
  const tid = (alert.match(/conversations\/(\d+)/) || [])[1];
  if (!tid) return o.say("I could not find a ticket link in the alert above this thread.");
  const a = analyze(await getTicket(env, tid));
  const type = typeOf_(alert);
  const first = ((alert.match(/Customer:\s*([^\n*]+)/i) || [])[1] || "").trim().split(/\s+/)[0] || "";
  const plan = replyPlan(type);
  const instruction = o.instruction ||
    ("Write the best reply to the customer for this situation." + (plan ? " What to tell them: " + plan : " Answer their latest message using only facts in the thread."));

  const input = `Customer first name: ${first || "unknown"}\n\nAlert:\n${alert.slice(0, 700)}\n\nRecent thread:\n${a.text.slice(0, 1500)}\n\nAgent's instruction (carry this out):\n${instruction.slice(0, 900)}`;
  const out = cleanDraft_(await bigAi_(env, STYLE + "\n\n" + POLICY, input, 350));

  const id = "d" + Date.now();
  const d = { convId: a.id, tid, text: out, channel: o.channel, threadTs: o.parentTs, heard: (o.heard || "").slice(0, 300),
    canSend: !NO_SEND.test(alert + a.text + (o.instruction || "")) };
  await env.KV.put("draft:" + id, JSON.stringify(d), { expirationTtl: 172800 });
  await postPreview_(env, o.channel, o.parentTs, id, d, o.heard);
}

// the text of a draft preview (also used to refresh it after files are attached)
function previewText_(env, d, heard) {
  if (d.kind === "design") return `*Draft message to ${d.name || d.email} (${d.email}) about order #${d.order}, not sent yet:*\n` + d.text.split("\n").map(l => "> " + l).join("\n") + "\n> _Signed with the name of whoever clicks Send._" +
    ((d.files || []).length ? `\n:paperclip: *Attached (${d.files.length}):* ${d.files.map(f => f.name + " (" + (((f.size || 0) / 1048576).toFixed(1)) + " MB)").join(", ")}. They go out with this message when you tap Send.` : (env.ATTACH === "on" ? "\n:paperclip: _Need to send a file with this message? Tap *Attach files* below._" : "")) +
    (d.convId ? `\n_Send it in their ticket #${d.tid}` + (d.ageDays !== null ? (d.ageDays === 0 ? " (active today)" : ` (last activity ${d.ageDays} day${d.ageDays === 1 ? "" : "s"} ago)`) : "") + ", or start a new email. Edit it first if you like._"
      : `\n_No ticket from the last ${d.days || 7} days was found` + (d.oldTid ? ` (the latest, #${d.oldTid}, is ${d.oldAge} days old)` : "") + ", so it goes as a new email. You can name a ticket: `draft ... ticket 947095`. Edit it first if you like._");
  const h = heard || d.heard || "";
  const mb = n => (n / 1048576).toFixed(1) + " MB";
  const files = d.files || [];
  return (h ? `_I heard:_ "${h.slice(0, 300)}"\n` : "") +
    `*Draft reply for ticket ${d.tid} (not sent yet):*\n` + d.text.split("\n").map(l => "> " + l).join("\n") +
    "\n> _Signed with the name of whoever clicks Send._" +
    (files.length ? `\n:paperclip: *Attached (${files.length}):* ${files.map(f => f.name + " (" + mb(f.size || 0) + ")").join(", ")}. They go out with this reply when you tap *Send this reply*.` :
      (d.canSend && env.ATTACH === "on" ? "\n:paperclip: _Need to send a file with this reply? Tap *Attach files* below._" : "")) +
    (d.canSend ? "" : "\n_This ticket mentions a refund, cancellation or legal wording, so it can't be sent from Slack. Copy it and send it yourself._");
}

async function postPreview_(env, channel, threadTs, id, d, heard) {
  const body = previewText_(env, d, heard);
  await slack(env, "chat.postMessage", { channel, thread_ts: threadTs, text: body, blocks: d.kind === "design" ? designBlocks_(body, id, d, env.ATTACH === "on") : blocks(body, id, d.canSend, env.ATTACH === "on", (d.files || []).length) }, true);
}

function attachView_(id, meta, files) {
  const plain = t => ({ type: "plain_text", text: t });
  const have = (files || []).length ? "Already attached: " + files.map(f => f.name).join(", ") + ". Choose files again to replace them, or leave the box empty and tap Attach to remove them.\n" : "";
  return { type: "modal", callback_id: "attach_modal", private_metadata: JSON.stringify(meta),
    title: plain("Attach files"), submit: plain("Attach"), close: plain("Cancel"),
    blocks: [
      { type: "section", text: { type: "mrkdwn", text: have + "Choose up to *5 files* (*10 MB in total*). They are emailed to the customer with this reply when someone taps *Send this reply*." } },
      { type: "input", block_id: "files", optional: true, label: plain("Files"), element: { type: "file_input", action_id: "f", max_files: 5 } } ] };
}

async function handleAttachSubmit_(env, p) {
  let meta = {};
  try { meta = JSON.parse(p.view.private_metadata || "{}"); } catch (e) { return; }
  const say = (t) => slack(env, "chat.postMessage", { channel: meta.ch, thread_ts: meta.thread, text: t }, true);
  try {
    const raw = await env.KV.get("draft:" + meta.id);
    if (!raw) return await say("That draft has expired, so the files were not attached. Tap Draft reply again.");
    const d = JSON.parse(raw);
    const picked = ((((p.view.state.values || {}).files || {}).f || {}).files) || [];
    const files = picked.map(x => ({ id: x.id, name: x.name || x.title || "file", size: Number(x.size) || 0, mimetype: x.mimetype || "", url_private_download: x.url_private_download || x.url_private || "" }));
    const total = files.reduce((n, f) => n + f.size, 0);
    if (files.length > ATTACH_MAX_FILES) return await say(":warning: The files were not attached: the limit is " + ATTACH_MAX_FILES + " files. Tap Attach files and choose fewer.");
    if (total > ATTACH_MAX_BYTES) return await say(":warning: The files were not attached: they add up to " + (total / 1048576).toFixed(1) + " MB and the limit is 10 MB in total. Tap Attach files and choose smaller ones.");
    if (files.length) d.files = files; else delete d.files;
    await env.KV.put("draft:" + meta.id, JSON.stringify(d), { expirationTtl: 172800 });
    const body = previewText_(env, d);
    try { await slack(env, "chat.update", { channel: meta.ch, ts: meta.ts, text: body, blocks: d.kind === "design" ? designBlocks_(body, meta.id, d, env.ATTACH === "on") : blocks(body, meta.id, d.canSend, env.ATTACH === "on", files.length) }, true); }
    catch (e) { await say(files.length ? ":paperclip: Attached to the draft: " + files.map(f => f.name).join(", ") + "." : ":paperclip: The attached files were removed from the draft."); }
  } catch (e) {
    try { await say("Could not attach the files: " + e.message); } catch (e2) { /* nothing more to do */ }
  }
}

function editView_(id, text) {
  return { type: "modal", callback_id: "edit_modal", private_metadata: id,
    title: { type: "plain_text", text: "Edit the reply" },
    submit: { type: "plain_text", text: "Save" }, close: { type: "plain_text", text: "Cancel" },
    blocks: [{ type: "input", block_id: "txt",
      label: { type: "plain_text", text: "Reply (your name is added when you send)" },
      element: { type: "plain_text_input", action_id: "val", multiline: true, initial_value: text.slice(0, 2900) } }] };
}

function reviseView_(id) {
  return { type: "modal", callback_id: "revise_modal", private_metadata: id,
    title: { type: "plain_text", text: "Revise the reply" },
    submit: { type: "plain_text", text: "Rewrite" }, close: { type: "plain_text", text: "Cancel" },
    blocks: [{ type: "input", block_id: "ins",
      label: { type: "plain_text", text: "What should change?" },
      hint: { type: "plain_text", text: "For example: shorter, mention the 50% offer, ask for the address." },
      element: { type: "plain_text_input", action_id: "val", multiline: true } }] };
}

async function handleView(env, p) {
  try {
    try { const mm = JSON.parse(p.view.private_metadata || "{}"); if (env.SAVE_CHANNEL && (mm.channel === env.SAVE_CHANNEL || mm.ch === env.SAVE_CHANNEL)) env = saveEnv_(env); } catch (e) { /* not a form with a channel */ }
    if (p.view.callback_id === "note_modal") return await handleNoteSubmit_(env, p);
    if (p.view.callback_id === "notion_modal") return await handleNotionSubmit_(env, p);
    if (p.view.callback_id === "sc_modal") return await handleScSubmit_(env, p);
    if (p.view.callback_id === "od_menu_modal") return;
    if (p.view.callback_id === "od_modal") return await odSubmit_(env, p);
    if (p.view.callback_id === "od_push_modal") return await odPushSubmit_(env, p);
    if (p.view.callback_id === "od_track_modal") return await odTrackSubmit_(env, p);
    if (p.view.callback_id === "ot_modal") return await otSubmit_(env, p);
    if (p.view.callback_id === "flag_modal") return await handleFlagSubmit_(env, p);
    if (p.view.callback_id === "designers_modal") return await handleDesignersSubmit_(env, p);
    if (p.view.callback_id === "attach_modal") return await handleAttachSubmit_(env, p);
    const id = p.view.private_metadata;
    const raw = await env.KV.get("draft:" + id);
    if (!raw) return;
    const d = JSON.parse(raw);
    const v = p.view.state.values;
    if (p.view.callback_id === "edit_modal") {
      d.text = cleanDraft_(v.txt.val.value || d.text);
    } else {
      const ins = (v.ins.val.value || "").trim();
      d.text = cleanDraft_(await bigAi_(env, STYLE + "\n\n" + POLICY,
        `Current draft:\n${d.text}\n\nChange request: ${ins}\n\nRewrite the reply with that change. Keep every correct fact. Output only the reply text.`, 350));
    }
    d.sent = false;
    const nid = "d" + Date.now();
    await env.KV.put("draft:" + nid, JSON.stringify(d), { expirationTtl: 172800 });
    await (d.kind === "loox" ? postLooxPreview_(env, d.channel, d.threadTs, nid, d) : postPreview_(env, d.channel, d.threadTs, nid, d, ""));
  } catch (e) {
    console.log("view error: " + e.message);
  }
}
// ===== Loox reviews: post to Slack, draft a reply as Harel, send by email on click =====
const LOOX_SIGN = "Harel, Founder & CEO";
const LOOX_KATTY = 13600, LOOX_CHICHI = 12430;

const LOOX_VOICE = `You write a reply to a customer review, as Harel, the founder of Tell My Tale, a personalized children's book company. Write exactly as he would speak: casual, warm, conversational, a friendly US male founder. Rules:
- Start with a short reaction and the customer's first name, for example "Excellent, Patricia!" or "Love hearing that, Dana!" or "Linda, this made my day!". Never start with "Hi <name>," and never with "Thank you for your review".
- Match the length of the review: one short line back for a one-line review, a little more for a long one. Never more than 4 short sentences.
- Pick up one real detail from the review and say it back in plain words.
- Use contractions and plain words. On a happy review one or two exclamation marks are fine, and at most one ":)". No other emojis.
- Show ownership lightly with words like "my team", "my business" or "why I started Tell My Tale". Use "literally why I started Tell My Tale" only when the review is about a child, a gift or a family moment. Use the "my team" idea mainly when they praise service, speed or support.
- Never use formal phrases such as "we appreciate your feedback", "valued customer" or "please don't hesitate".
- Do not invent personal stories, facts, offers, discounts or links. Do not promise refunds, replacements or timelines.
- For a complaint (1 to 3 stars): same casual voice but calm and sincere, no ":)" and no jokes, say sorry once, and ask them to email support@tellmytale.com with their order number so my team can help.
- Do not write a sign-off or a name at the end. It is added automatically.
Output only the reply text.
Examples of the voice:
"Excellent, Patricia! So glad you noticed. My team is the strongest pillar of this business and I'm so proud of them. Can't wait to make your next one :)"
"Linda, this made my day! Knowing your granddaughter got to be the hero of her own story is literally why I started Tell My Tale. Thank you for telling me :)"
"Love hearing that, Dana! Thank you for taking the time to write it."
"Rachel, thank you for telling me, and I'm sorry the book didn't look the way you hoped. I want to make it right. Email support@tellmytale.com with your order number and my team will sort it out with you."`;

function parseLoox_(content) {
  const t = String(content || "");
  const rating = Number((t.match(/Rating:\s*(\d)/) || t.match(/new (\d)-star review/i) || [])[1] || 0);
  let text = ((t.match(/Display name:[^\n]*\n\s*\n([\s\S]*?)\n\s*\n\s*\[View or reply\]/) || [])[1] || "").trim();
  if (!text) text = ((t.match(/Review Text:\s*([^\n]*)/) || [])[1] || "").trim();
  const m = t.match(/from\s+([^\[\n]+?)\s*\[([^\]\s]+@[^\]\s]+)\]/i);
  const product = ((t.match(/review of\s*\n?\s*\[([^\]]+)\]/i) || [])[1] || "").trim();
  const link = (t.match(/\[View or reply\]\((https?:[^)]+)\)/) || [])[1] || "";
  return { rating, text, name: m ? m[1].trim() : "", email: m ? m[2].trim() : "", product, link };
}

async function looxDraft_(env, r) {
  const first = (r.name || "").split(/\s+/)[0] || "";
  const input = `Reviewer first name: ${first || "unknown"}\nStar rating: ${r.rating} out of 5\nProduct: ${r.product || "Tell My Tale"}\nReview:\n${r.text || "(no text, rating only)"}`;
  const out = await bigAi_(env, LOOX_VOICE, input, 300);
  let t = out.replace(/^["\u201c]|["\u201d]$/g, "").trim();
  t = t.replace(/\n+\s*[-\u2013\u2014]*\s*Harel[^\n]*$/i, "").replace(/\s*[-\u2013\u2014]+\s*Harel(?:,?\s*(?:founder|ceo)[^\n]*)?\.?\s*$/i, "").trim();
  return t.replace(/\u2014/g, ",");
}

function looxBlocks_(text, id, canSend, rating) {
  const els = [];
  if (canSend) els.push({ type: "button", action_id: "send_reply", style: "primary", value: id,
    text: { type: "plain_text", text: "Send this reply" },
    confirm: { title: { type: "plain_text", text: "Send this email?" },
      text: { type: "plain_text", text: rating <= 3 ? "This is a low-star review. This emails the reviewer as Harel. Have you read the review and the ticket?" : "This emails the reviewer as Harel." },
      confirm: { type: "plain_text", text: "Send" }, deny: { type: "plain_text", text: "Cancel" } } });
  els.push({ type: "button", action_id: "edit_reply", value: id, text: { type: "plain_text", text: "Edit" } });
  els.push({ type: "button", action_id: "skip_reply", value: id, text: { type: "plain_text", text: "Skip" } });
  return [{ type: "section", text: { type: "mrkdwn", text } }, { type: "actions", elements: els }];
}

async function postLooxPreview_(env, channel, threadTs, id, d) {
  const low = d.rating <= 3;
  const body = `*Draft reply as Harel${low ? " (low-star review: read the review and the ticket before sending)" : ""}:*\n` +
    d.text.split("\n").map(l => "> " + l).join("\n") + `\n_Signed: ${LOOX_SIGN}._ ` +
    (d.email ? `_Sends by email to ${d.email}._` : "_No reviewer email was found, so use Open in Loox to reply._");
  await slack(env, "chat.postMessage", { channel, thread_ts: threadTs, text: body, blocks: looxBlocks_(body, id, !!d.email, d.rating) }, true);
}

async function looxMark_(env, d, line) {
  try {
    const t = line + "\n" + d.head;
    await slack(env, "chat.update", { channel: d.channel, ts: d.threadTs, text: t, blocks: [{ type: "section", text: { type: "mrkdwn", text: t.slice(0, 2900) } }], unfurl_links: false }, true);
  } catch (e) { /* the header is a convenience only */ }
}

function looxShapes_(d) {
  const flat = { inbox_id: 33217, contact_email: d.email, contact_name: d.name || undefined, subject: d.subject,
    assignee_id: d.rating <= 3 ? LOOX_KATTY : LOOX_CHICHI };
  const contact = { email: d.email, name: d.name || undefined };
  return [{ conversation: flat }, flat, { conversation: Object.assign({}, flat, { contact }) }, Object.assign({}, flat, { contact })];
}

async function createLooxEmail_(env, d) {
  if (!d.email) throw new Error("no reviewer email on this review");
  const shapes = looxShapes_(d);
  const known = Number(await env.KV.get("looxShape"));
  const order = shapes.map((s, i) => i);
  if (Number.isInteger(known) && known >= 0 && known < shapes.length) order.splice(order.indexOf(known), 1), order.unshift(known);
  let made = null, last = null;
  for (const i of order) {
    try {
      made = await clFetch(env, "/conversations", { method: "POST", body: JSON.stringify(shapes[i]) });
      await kvSafe_(() => env.KV.put("looxShape", String(i)));
      break;
    } catch (e) {
      last = e;
      if (!/Commslayer (400|422)\b/.test(e.message)) throw e;
    }
  }
  if (!made) throw new Error("Commslayer rejected all four request formats. Last answer: " + last.message);
  const root = made.data || made.payload || made;
  try {
    await sendReply(env, root.id, d.text + "\n\n" + LOOX_SIGN, false);
  } catch (e) {
    throw new Error(`The conversation #${root.display_id} was created, but the message did not send: ${e.message}`);
  }
  return { id: root.id, display_id: root.display_id };
}

async function looxClose_(env, d, note) {
  try { await sendReply(env, d.convId, note, true); } catch (e) { await logError_(env, "lastLooxError", "note: " + e.message); }
  try { await clFetch(env, `/conversations/${d.convId}`, { method: "PATCH", body: JSON.stringify({ status: "resolved" }) }); }
  catch (e) { await logError_(env, "lastLooxError", "status: " + e.message); }
}

async function sendLoox_(env, d, user) {
  const made = await createLooxEmail_(env, d);
  const who = (typeof signature === "function" ? (signature(user).split("\n")[1] || "") : "") || user;
  await looxMark_(env, d, `:white_check_mark: *Replied* by <@${user}>`);
  await looxClose_(env, d, `Replied to the reviewer from Slack by ${who}. The reply is ticket #${made.display_id}.`);
  try { await clFetch(env, `/conversations/${made.id}`, { method: "PATCH", body: JSON.stringify({ status: "resolved" }) }); }
  catch (e) { await logError_(env, "lastLooxError", "reply status: " + e.message); }
}

// One review message: the exact review, the stars, and two buttons. Nothing is saved: the conversation ids ride on the buttons.
async function looxPost_(env, o) {
  const stars = "\u2605".repeat(o.rating) + "\u2606".repeat(5 - o.rating);
  const head = `${o.rating >= 4 ? ":star2:" : ":warning:"} *New ${o.rating}-star review* ${stars}\n*${o.name || "Reviewer"}*${o.email ? " (" + o.email + ")" : ""}${o.product ? " | " + o.product : ""}\n` +
    (o.text ? o.text.split("\n").map(l => "> " + l).join("\n") + "\n" : "") +
    [o.link ? `<${o.link}|Open in Loox>` : "", `<https://app.commslayer.com/app/accounts/7099/conversations/${o.displayId}|CL #${o.displayId}>`].filter(Boolean).join(" | ") +
    (o.context ? "\n_Context:_ " + String(o.context).replace(/\s+/g, " ").slice(0, 700) : "");
  const first = ":hourglass_flowing_sand: *Awaiting reply*\n" + head;
  const val = o.convId + "|" + o.displayId;
  const lbtn = (action, label) => ({ type: "button", action_id: action, value: val, text: { type: "plain_text", text: label } });
  return await slack(env, "chat.postMessage", { channel: env.LOOX_CHANNEL, text: first, unfurl_links: false,
    blocks: [{ type: "section", text: { type: "mrkdwn", text: first.slice(0, 2900) } },
      { type: "actions", elements: [lbtn("loox_draft", "Draft reply"), lbtn("loox_skip", "No reply needed")] }] }, true);
}

const LOOX_SEEN_ = new Set();   // conversations that are not reviews, so they are not read again and again

async function postReview_(env, c) {
  const t = await getTicket(env, c.display_id);
  const msgs = t.msgs.filter(m => kind(m) === "incoming").sort((a, b) => when(a) - when(b));
  const from = msgs.length && msgs[0].sender && msgs[0].sender.name;
  if (from && !/loox/i.test(from)) {
    await slack(env, "chat.postMessage", { channel: env.LOOX_CHANNEL, unfurl_links: false,
      text: `:speech_balloon: *Someone wrote to Harel's inbox* (not a Loox review)\n*${from}*\n> ${String(msgs[0].content || "").replace(/\s+/g, " ").slice(0, 400)}\n<https://app.commslayer.com/app/accounts/7099/conversations/${c.display_id}|CL #${c.display_id}>` }, true);
    return false;
  }
  const r = parseLoox_(msgs.length ? msgs[0].content : "");
  if (!r.rating) { LOOX_SEEN_.add(String(c.display_id)); return false; }
  // free context: what Commslayer already tagged this review as (shown for low ratings and for anything it marked negative)
  const ctxBits = [...(c.labels || []).filter(l => !/^loox-review$/i.test(String(l))), c.contact_reason && (c.contact_reason.name || "")].filter(Boolean).map(String);
  const showCtx = ctxBits.length && (r.rating <= 3 || ctxBits.some(x => /negative|complain|unhappy|dissatisf|issue|damag|wrong/i.test(x)));
  await looxPost_(env, { rating: r.rating, name: r.name, email: r.email, product: r.product, text: r.text, link: r.link, displayId: c.display_id, convId: c.id,
    context: showCtx ? "Commslayer tagged this as " + ctxBits.join(" | ") : "" });
  return true;
}

// Slack remembers which reviews were posted: any message in the channel that links to the ticket
async function looxPosted_(env) {
  const r = await slack(env, "conversations.history", { channel: env.LOOX_CHANNEL, oldest: String(Date.now() / 1000 - 24 * 3600), limit: "200" });
  const set = new Map();
  for (const m of r.messages || []) for (const x of String(m.text || "").matchAll(/conversations\/(\d+)/g)) if (!set.has(x[1])) set.set(x[1], m.ts);
  return set;
}

async function looxCheck_(env) {
  if (!env.LOOX_CHANNEL || await env.KV.get("paused")) return 0;
  const list = await clFetch(env, "/conversations?filter%5Blabels%5D=loox-review&page%5Blimit%5D=25", {});
  const arr = list.data || list.conversations || list.payload || [];
  arr.sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
  const fresh = arr.filter(c => Date.now() - new Date(c.created_at).getTime() <= 6 * 3600000 && !LOOX_SEEN_.has(String(c.display_id)));
  if (!fresh.length) return 0;
  const posted = await looxPosted_(env);
  let done = 0;
  for (const c of fresh) {
    if (done >= 2) break;
    if (posted.has(String(c.display_id))) continue;
    try { if (await postReview_(env, c)) done++; } catch (e) { await logError_(env, "lastLooxError", "#" + c.display_id + " " + e.message); }
  }
  return done;
}

// shows Chrissy's full reply (or says there is none yet) to the person who tapped, and nobody else
async function showReply_(env, p, act, user) {
  // Reading her reply changes nothing, so anyone in the channel can use this button (the other buttons still need to be on the approved list).
  const tid = String(act.value).split("|")[1];
  try {
    const t = await getTicket(env, tid);
    const a = analyze(t);
    const state = a.resolved ? "resolved" : "open";
    const chunks = txt => { const out = []; for (let i = 0; i < txt.length; i += 2800) out.push(txt.slice(i, i + 2800)); return out; };
    const quote = txt => txt.split("\n").map(l => "> " + l).join("\n");
    const blocks = [];
    if (a.replyNew) {
      const mins = Math.max(0, Math.round((Date.now() - a.replyAt) / 60000));
      blocks.push({ type: "section", text: { type: "mrkdwn", text: `*Chrissy's reply on ticket ${tid}* (sent ${mins < 1 ? "just now" : mins + " min ago"}, ticket is ${state})` } });
      chunks(quote(a.reply)).forEach(c => blocks.push({ type: "section", text: { type: "mrkdwn", text: c } }));
      if (promisesContact_(a.reply)) blocks.push({ type: "section", text: { type: "mrkdwn", text: ":speech_balloon: *She told the customer someone will contact them.* Please write to the customer so they are not left waiting." } });
    } else {
      blocks.push({ type: "section", text: { type: "mrkdwn", text: `*Chrissy has not replied to the customer's latest message on ticket ${tid}* (ticket is ${state}).` } });
    }
    if (a.custLast) blocks.push({ type: "context", elements: [{ type: "mrkdwn", text: "*The customer's latest message:* " + a.custLast.replace(/\s+/g, " ").slice(0, 500) }] });
    const plain = (a.replyNew ? "Chrissy's reply on ticket " + tid + " (ticket is " + state + "):\n" + a.reply : "Chrissy has not replied to the customer's latest message on ticket " + tid + " (ticket is " + state + ").")
      + (a.custLast ? "\n\nThe customer's latest message: " + a.custLast.replace(/\s+/g, " ").slice(0, 500) : "");
    const send = body => fetch(p.response_url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(Object.assign({ replace_original: false, response_type: "ephemeral" }, body)) });
    const r1 = await send({ text: plain.slice(0, 3500), blocks: blocks.slice(0, 40) });
    if (!r1 || r1.ok === false || (r1.status && r1.status >= 400)) await send({ text: plain.slice(0, 3500) });
  } catch (e) { await reply(p.response_url, "Could not read the ticket: " + e.message); }
}

async function looxButton_(env, p, act, user) {
  if (!allowedList(env).includes(user)) return reply(p.response_url, "You are not set up to do that.");
  const parts = String(act.value).split("|");
  const convId = Number(parts[0]), tid = parts[1];
  const ch = p.channel.id, ts = p.message && p.message.ts;
  if (!convId || !tid || !ts) return reply(p.response_url, "I could not read this review. Please tell Chichi.");
  const head = String((p.message && p.message.text) || "").split("\n").slice(1).join("\n");
  if (act.action_id === "loox_skip") {
    const d = { kind: "loox", convId, tid, channel: ch, threadTs: ts, head };
    await looxMark_(env, d, `:no_entry_sign: *Skipped* by <@${user}>`);
    await looxClose_(env, d, "Skipped from Slack: no reply was sent to the reviewer.");
    return;
  }
  // Draft reply: the AI runs now, once. Slack shows whether a draft already exists, so nothing is saved for that check.
  try {
    const rr = await slack(env, "conversations.replies", { channel: ch, ts, limit: "20" });
    if ((rr.messages || []).some(x => x.ts !== ts && /^\*Draft reply as Harel/.test(x.text || ""))) return reply(p.response_url, "Already drafted. The draft is in the thread under the review.");
    const t = await getTicket(env, tid);
    const msgs = t.msgs.filter(m => kind(m) === "incoming").sort((a, b) => when(a) - when(b));
    const r = parseLoox_(msgs.length ? msgs[0].content : "");
    if (!r.rating) throw new Error("I could not read the review from the ticket.");
    const text = await looxDraft_(env, r);
    const id = "lx" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    const d = { kind: "loox", id, convId, tid, text, rating: r.rating, email: r.email, name: r.name, subject: "Thank you for your review",
      channel: ch, threadTs: ts, head, canSend: true, r };
    await env.KV.put("draft:" + id, JSON.stringify(d), { expirationTtl: 1209600 });   // the only write: the draft, so Send and Edit can find it
    try {   // the draft below has its own buttons, so take the review's buttons off
      const tt = ":hourglass_flowing_sand: *Awaiting reply*\n" + head;
      await slack(env, "chat.update", { channel: ch, ts, text: tt, blocks: [{ type: "section", text: { type: "mrkdwn", text: tt.slice(0, 2900) } }], unfurl_links: false }, true);
    } catch (e) { /* the draft is still posted below */ }
    await postLooxPreview_(env, ch, ts, id, d);
  } catch (e) { return reply(p.response_url, "Could not draft: " + e.message); }
}

async function looxOpenItems_(env) {
  const r = await slack(env, "conversations.history", { channel: env.LOOX_CHANNEL, oldest: String(Date.now() / 1000 - 7 * 86400), limit: "200" });
  return (r.messages || []).filter(m => /^:hourglass_flowing_sand: \*Awaiting reply\*/.test(m.text || "")).map(m => ({
    ts: m.ts, at: Number(m.ts) * 1000, rating: Number((String(m.text).match(/New (\d)-star/) || [])[1] || 0),
    name: ((String(m.text).split("\n")[2] || "").match(/^\*([^*]+)\*/) || [])[1] || "Reviewer" }));
}

async function looxOpenList_(env, say) {
  const items = await looxOpenItems_(env);
  if (!items.length) return await say(":white_check_mark: No reviews are waiting for a reply.");
  items.sort((a, b) => a.at - b.at);
  const ago = ms => { const h = Math.round((Date.now() - ms) / 3600000); return h < 1 ? "under 1h" : h < 48 ? h + "h" : Math.round(h / 24) + "d"; };
  const lines = items.slice(0, 25).map(i => `\u2022 ${i.rating <= 3 ? ":warning:" : ":star2:"} ${i.rating}\u2605 ${i.name}, ${ago(i.at)} ago: <https://hlcommerce.slack.com/archives/${env.LOOX_CHANNEL}/p${String(i.ts).replace(".", "")}|open>`);
  await say(`*${items.length} review${items.length === 1 ? "" : "s"} waiting for a reply* (oldest first)\n${lines.join("\n")}${items.length > 25 ? "\n...and " + (items.length - 25) + " more" : ""}`);
}

async function looxLogged_(env) {
  try { await looxCheck_(env); }
  catch (e) { await logError_(env, "lastLooxError", e.message); }
  try {   // the status page stamp is written at most every 30 minutes (the check itself runs every time and needs no storage)
    const last = Date.parse((await env.KV.get("lastLooxRun")) || "") || 0;
    if (Date.now() - last > 30 * 60 * 1000) await env.KV.put("lastLooxRun", new Date().toISOString());
  } catch (e) { /* storage unavailable: nothing depends on it */ }
}

async function handleClick(env, p) {
  const act = p.actions && p.actions[0];
  if (!act) return;
  if (act.action_id === "od_type") return odTypeChange_(env, p, act);
  if (act.block_id === "approved" && p.view && p.view.callback_id === "od_modal") return odApprChange_(env, p, act);
  if (env.SAVE_CHANNEL && p.channel && p.channel.id === env.SAVE_CHANNEL) env = saveEnv_(env);
  if (await env.KV.get("paused")) return reply(p.response_url, "Paused right now.");
  const user = p.user.id;
  if (act.action_id === "show_reply") return showReply_(env, p, act, user);   // read-only, so open to everyone: handled before the approved-list check below
  if (act.action_id === "flag_chichi") {
    if (!canClarify_(env, user)) return p.response_url ? reply(p.response_url, "You are not set up to do that.") : undefined;
    return flagOpen_(env, p, act, user);
  }
  if (act.action_id === "send_notion") return p.response_url ? reply(p.response_url, "Send to Notion is switched off for now. Use the *Order managers* button on the alert or in the designer thread.") : undefined;
  if (act.action_id === "od_reorder" || act.action_id === "od_menu" || act.action_id === "od_paid" || act.action_id === "od_free") {   // od_paid / od_free: old messages posted before the single button
    if (!canClarify_(env, user)) return p.response_url ? reply(p.response_url, "You are not set up to do that.") : undefined;
    return act.action_id === "od_menu" ? odMenuOpen_(env, p, act, user) : odOpen_(env, p, act, user, act.action_id === "od_paid" ? "paid" : act.action_id === "od_free" ? "free" : "reorder");
  }
  if (act.action_id === "od_pushed") return odPushedClick_(env, p, act, user);
  if (act.action_id === "od_tracking") return odTrackOpen_(env, p, act, user);
  if (act.action_id === "od_edit_push") return odEditPushOpen_(env, p, act, user);
  if (act.action_id === "ot_request") return otOpen_(env, p, act, user);
  if (act.action_id === "ot_approve" || act.action_id === "ot_decline") return otApprove_(env, p, act, user, act.action_id === "ot_approve");
  if (act.action_id === "sc_list") {
    if (!canClarify_(env, user)) return p.response_url ? reply(p.response_url, "You are not set up to do that.") : undefined;
    return scOpen_(env, p, act, user);
  }
  if (!allowedList(env).includes(user)) return p.response_url ? reply(p.response_url, "You are not set up to do that.") : undefined;
  const threadTs = (p.message && (p.message.thread_ts || p.message.ts));
  const post = (text) => slack(env, "chat.postMessage", { channel: p.channel.id, thread_ts: threadTs, text }, true);

  if (act.action_id === "give_call") return giveCall_(env, p, act, user, threadTs);
  if (act.action_id === "draft_auto") {
    try {
      await makeDraft(env, { channel: p.channel.id, parentTs: threadTs, user, instruction: "", heard: "",
        say: (t) => reply(p.response_url, t) });
    } catch (e) { await reply(p.response_url, "Could not draft: " + e.message); }
    return;
  }
  if (act.action_id === "send_designers") return designersOpen_(env, p, act, user);
  if (act.action_id === "no_action" || act.action_id === "add_note") return noteClick_(env, p, act, user, post);
  if (act.action_id === "note_preset") return notePreset_(env, p, act);
  if (act.action_id === "sfa_designers" || act.action_id === "p2p_designers") return nudgeDesigners_(env, p, act, user, post);
  if (act.action_id === "preview_sent_draft") return previewSentDraft_(env, p, user);

  if (act.action_id === "loox_draft" || act.action_id === "loox_skip") return looxButton_(env, p, act, user);

  const id = act.value;
  const raw = await env.KV.get("draft:" + id);
  if (!raw) return reply(p.response_url, "This draft has expired.");
  const d = JSON.parse(raw);

  if (act.action_id === "skip_reply") { if (d.kind === "loox") { await looxMark_(env, d, `:no_entry_sign: *Skipped* by <@${user}>`); await looxClose_(env, d, "Skipped from Slack: no reply was sent to the reviewer."); } return post(`Skipped by <@${user}>.`); }
  if (act.action_id === "send_new_email") {
    if (d.sent) return reply(p.response_url, "Already sent.");
    let made, attach = [];
    try {
      let fl = await filesInThread_(env, p);
      const seenIds = new Set((d.files || []).map(f => f.id));
      fl = (d.files || []).concat(fl.filter(f => !seenIds.has(f.id)));
      if (fl.length) {
        if (env.ATTACH !== "on") return await reply(p.response_url, "This message has " + fl.length + " file" + (fl.length === 1 ? "" : "s") + ", but attaching is not switched on yet. Nothing was sent. (Admin: run /attach-test first, then add ATTACH = on in Cloudflare.)");
        attach = await loadFiles_(env, fl);
      }
    } catch (e) { return await reply(p.response_url, "Could not attach the files, so nothing was sent: " + e.message); }
    try {
      made = await createCustomerEmail_(env, d);
      await sendReply(env, made.id, d.text + "\n\n" + signature(user), false, attach);
    } catch (e) { return await reply(p.response_url, "Could not send: " + e.message + (made && made.display_id ? " (The new ticket #" + made.display_id + " was created, but the message did not send.)" : "")); }
    d.sent = true;
    await kvSafe_(() => env.KV.put("draft:" + id, JSON.stringify(d), { expirationTtl: 172800 }));
    if (p.message && p.message.ts) {
      try {
        const old = p.message.text || "";
        await slack(env, "chat.update", { channel: p.channel.id, ts: p.message.ts, text: old + "\nSent by <@" + user + ">",
          blocks: [{ type: "section", text: { type: "mrkdwn", text: old + "\n:white_check_mark: *Sent as a new email by <@" + user + ">:* ticket <https://app.commslayer.com/app/accounts/7099/conversations/" + made.display_id + "|#" + made.display_id + ">" } }] }, true);
      } catch (e) { /* the note below still records it */ }
    }
    return await slack(env, "chat.postMessage", { channel: p.channel.id, thread_ts: d.threadTs, text: ":white_check_mark: Sent to " + d.email + " as a new email, ticket <https://app.commslayer.com/app/accounts/7099/conversations/" + made.display_id + "|#" + made.display_id + ">, by <@" + user + ">." }, true).catch(() => {});
  }
  if (act.action_id === "attach_files") {
    if (env.ATTACH !== "on") return reply(p.response_url, "Attaching files is not switched on yet.");
    return slack(env, "views.open", { trigger_id: p.trigger_id, view: attachView_(id, { id, ch: p.channel.id, ts: p.message && p.message.ts, thread: d.threadTs }, d.files) }, true)
      .catch(e => reply(p.response_url, "Could not open the file box: " + e.message + (/scope|not_allowed|invalid_blocks/.test(e.message) ? " (The Slack app needs the files:read permission.)" : "")));
  }
  if (act.action_id === "edit_reply") return slack(env, "views.open", { trigger_id: p.trigger_id, view: editView_(id, d.text) }, true).catch(e => reply(p.response_url, "Could not open the editor: " + e.message));
  if (act.action_id === "revise_reply") return slack(env, "views.open", { trigger_id: p.trigger_id, view: reviseView_(id) }, true).catch(e => reply(p.response_url, "Could not open the box: " + e.message));
  if (act.action_id === "send_reply") {
    if (d.sent) return reply(p.response_url, "Already sent.");
    if (/Sent by <@/.test((p.message && p.message.text) || "")) return reply(p.response_url, "Already sent.");
    let attach = [], sentRes = null;
    if (d.kind !== "loox") {
      let fl;
      try { fl = await filesInThread_(env, p); }
      catch (e) { return await reply(p.response_url, "Could not check this thread for files, so nothing was sent: " + e.message); }
      const chosen = (d.files || []);
      const seenIds = new Set(chosen.map(f => f.id));
      fl = chosen.concat(fl.filter(f => !seenIds.has(f.id)));
      if (fl.length) {
        if (env.ATTACH !== "on") return await reply(p.response_url, "This reply has " + fl.length + " file" + (fl.length === 1 ? "" : "s") + " (attached to the draft or posted in the thread), but attaching is not switched on yet. Nothing was sent. (Admin: run /attach-test first, then add ATTACH = on in Cloudflare.)");
        try { attach = await loadFiles_(env, fl); }
        catch (e) { return await reply(p.response_url, "Could not attach the files, so nothing was sent: " + e.message); }
      }
    }
    try {
      if (d.kind === "loox") await sendLoox_(env, d, user); else sentRes = await sendReply(env, d.convId, d.text + "\n\n" + signature(user), false, attach);
    } catch (e) {
      return await reply(p.response_url, "Could not send: " + e.message);       // nothing went out
    }
    // from here the email HAS been sent: nothing below may report a failure or allow a second send, even if storage is full
    d.sent = true;
    await kvSafe_(() => env.KV.put("draft:" + id, JSON.stringify(d), { expirationTtl: 172800 }));
    if (p.message && p.message.ts) {
      try {   // take the buttons off the preview, so it cannot be sent twice
        const old = p.message.text || "";
        await slack(env, "chat.update", { channel: p.channel.id, ts: p.message.ts, text: old + "\nSent by <@" + user + ">",
          blocks: [{ type: "section", text: { type: "mrkdwn", text: old + "\n:white_check_mark: *Sent by <@" + user + ">*" } }] }, true);
      } catch (e) { /* the thread note below still records it */ }
    }
    const shown = countAtt_(sentRes);
    const fileNote = attach.length ? ` with ${attach.length} file${attach.length === 1 ? "" : "s"}: ${attach.map(a => a.filename).join(", ")}` : "";
    const warn = attach.length && shown !== null && shown < attach.length ? "\n:warning: Commslayer shows " + shown + " attachment" + (shown === 1 ? "" : "s") + " on that message, not " + attach.length + ". Please check the ticket." :
                 attach.length && shown === null ? "\n:information_source: Commslayer did not confirm the files in its answer. Please glance at the ticket once to be sure they are there." : "";
    try { await post(`Sent to the customer by <@${user}> (ticket ${d.tid})${fileNote}.${warn}`); } catch (e) { /* recorded above */ }
  }
}

let SUBS = 0; const SUB_CAP = 34;                                   // calls made in this run so far, and how many we allow ourselves (the plan stops a run at 50)
const subsLeft_ = () => SUB_CAP - SUBS;
async function slack(env, method, body, asJson) {
  SUBS++;
  const r = await fetch("https://slack.com/api/" + method, {
    method: "POST",
    headers: { Authorization: "Bearer " + env.SLACK_BOT_TOKEN,
      "Content-Type": asJson ? "application/json" : "application/x-www-form-urlencoded" },
    body: asJson ? JSON.stringify(body) : new URLSearchParams(body)
  });
  const j = await r.json();
  if (!j.ok) throw new Error("Slack " + method + ": " + j.error);
  return j;
}

async function clFetch(env, path, opts) {
  SUBS++;
  const base = env.CL_BASE || "https://app.commslayer.com/api/integration/v1";
  const heads = [{ Authorization: "Bearer " + env.COMMSLAYER_TOKEN }, { "X-Api-Key": env.COMMSLAYER_TOKEN }];
  for (const h of heads) {
    const r = await fetch(base + path, { ...opts, headers: { ...h, Accept: "application/json", "Content-Type": "application/json" } });
    if (r.status === 401 || r.status === 403) continue;
    if (!r.ok) throw new Error("Commslayer " + r.status + " " + (await r.text()).slice(0, 200));
    return r.json();
  }
  throw new Error("Commslayer rejected the token");
}

async function getTicket(env, id) {
  const c = await clFetch(env, `/conversations/${id}?id_type=display_id&message_limit=300&per_page=300`, {});
  const root = c.data || c.payload || c;
  let msgs = root.messages;
  if (!msgs) {
    const m = await clFetch(env, `/conversations/${root.id || id}/messages`, {});
    msgs = m.payload || m.data || m.messages || m;
  }
  msgs = Array.isArray(msgs) ? msgs.slice() : [];
  const dbg = { first: msgs.length, extra: 0, fetchedMore: false };
  // A long ticket can come back with only its OLDEST messages, so the newest ones (where Chrissy's reply is) are missing.
  // That shows as: the newest message is older than the ticket's last activity, or the list is suspiciously long. Then fetch the newest messages and merge them.
  const newest = msgs.reduce((mx, m) => Math.max(mx, when(m)), 0);
  const lastAct = Date.parse(root.last_activity_at || "") || (Number(root.last_activity_at) * 1000) || 0;
  if (msgs.length && ((lastAct && newest < lastAct - 5000) || msgs.length >= 20)) {
    try {
      const m = await clFetch(env, `/conversations/${root.id || id}/messages`, {});
      const extra = m.payload || m.data || m.messages || m;
      if (Array.isArray(extra)) {
        const seen = new Set(msgs.map(x => x.id));
        extra.forEach(x => { if (x && !seen.has(x.id)) { msgs.push(x); dbg.extra++; } });
      }
      dbg.fetchedMore = true;
    } catch (e) { /* keep what we have */ }
  }
  dbg.lastActivity = root.last_activity_at || "";
  dbg.newest = newest ? new Date(newest).toISOString() : "";
  return { id: root.id || id, status: String(root.status || ""), msgs, dbg };
}

// Ways to attach files. Live tests showed that Commslayer wants the fields wrapped inside a "message" object (a file upload without it
// fails with "Missing required parameter: message", and base64 outside it is ignored). /attach-test tries these in order and names the one
// that works on your account; ATTACH_METHOD in Cloudflare selects it.
const ATTACH_METHODS = ["nested_brackets", "json_nested_b64", "nested_top", "nested_plain"];   // nested_brackets is the one that worked on your account

async function clFormFetch_(env, path, make) {
  const base = env.CL_BASE || "https://app.commslayer.com/api/integration/v1";
  const heads = [{ Authorization: "Bearer " + env.COMMSLAYER_TOKEN }, { "X-Api-Key": env.COMMSLAYER_TOKEN }];
  for (const h of heads) {
    const r = await fetch(base + path, { method: "POST", headers: { ...h, Accept: "application/json" }, body: make() });
    if (r.status === 401 || r.status === 403) continue;
    if (!r.ok) throw new Error("Commslayer " + r.status + " " + (await r.text()).slice(0, 200));
    return r.json();
  }
  throw new Error("Commslayer rejected the token");
}

function sendReply(env, convId, text, priv, files, method) {
  if (!(files && files.length)) {
    return clFetch(env, `/conversations/${convId}/messages`, { method: "POST", body: JSON.stringify({ content: text, message_type: "outgoing", private: !!priv }) });
  }
  const m = method || (ATTACH_METHODS.includes(env.ATTACH_METHOD) ? env.ATTACH_METHOD : "nested_brackets");
  if (m === "json_nested_b64") {
    return clFetch(env, `/conversations/${convId}/messages`, { method: "POST", body: JSON.stringify({ message: { content: text, message_type: "outgoing", private: !!priv,
      attachments: files.map(f => ({ filename: f.filename, content_type: f.content_type, content_base64: toB64_(f.bytes) })) } }) });
  }
  const key = m === "nested_top" ? "attachments[]" : m === "nested_plain" ? "message[attachments]" : "message[attachments][]";
  return clFormFetch_(env, `/conversations/${convId}/messages`, () => {
    const fd = new FormData();
    fd.append("message[content]", text); fd.append("message[message_type]", "outgoing"); fd.append("message[private]", priv ? "true" : "false");
    for (const f of files) fd.append(key, new Blob([f.bytes], { type: f.content_type }), f.filename);
    return fd;
  });
}

// ---- attachments: files dropped in the draft's thread go out with the reply ----
const ATTACH_MAX_FILES = 5, ATTACH_MAX_BYTES = 10 * 1024 * 1024;

function toB64_(buf) {
  const u8 = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  if (typeof u8.toBase64 === "function") return u8.toBase64();      // fast and native where the runtime has it
  let s = ""; const CH = 0x8000;
  for (let i = 0; i < u8.length; i += CH) s += String.fromCharCode.apply(null, u8.subarray(i, i + CH));
  return btoa(s);
}

// how many attachments does Commslayer say the message has? null = its answer does not say
function countAtt_(res) {
  const x = res && (res.data || res);
  const a = x && (x.attachments || (x.message && x.message.attachments) || (x.payload && x.payload.attachments));
  return Array.isArray(a) ? a.length : null;
}

// Slack files posted by people in the thread AFTER the draft preview
async function filesInThread_(env, p) {
  const root = (p.message && (p.message.thread_ts || p.message.ts)) || "";
  const previewTs = Number((p.message && p.message.ts) || 0);
  const rr = await slack(env, "conversations.replies", { channel: p.channel.id, ts: root, limit: "200" });
  const out = [];
  for (const m of rr.messages || []) {
    if (Number(m.ts) <= previewTs || m.bot_id) continue;
    for (const f of m.files || []) out.push(f);
  }
  return out;
}

async function loadFiles_(env, files) {
  if (files.length > ATTACH_MAX_FILES) throw new Error("There are " + files.length + " files in the thread, and the limit is " + ATTACH_MAX_FILES + ". Delete some of them in Slack, then tap Send again.");
  const total = files.reduce((n, f) => n + (Number(f.size) || 0), 0);
  if (total > ATTACH_MAX_BYTES) throw new Error("The files add up to " + (total / 1048576).toFixed(1) + " MB, and the limit is 10 MB in total. Delete or replace a file in Slack, then tap Send again.");
  const out = [];
  for (const f of files) {
    const r = await fetch(f.url_private_download || f.url_private, { headers: { Authorization: "Bearer " + env.SLACK_BOT_TOKEN } });
    const ct = r.headers && r.headers.get ? (r.headers.get("content-type") || "") : "";
    if (!r.ok || /text\/html/i.test(ct)) throw new Error("Slack would not let me read " + (f.name || "a file") + ". The app needs the files:read permission in Slack.");
    const buf = await r.arrayBuffer();
    out.push({ filename: f.name || "file", content_type: f.mimetype || ct || "application/octet-stream", bytes: new Uint8Array(buf) });
  }
  return out;
}

const kind = m => ({ 0: "incoming", 1: "outgoing", 2: "activity" }[m.message_type] ?? m.message_type);
const when = m => new Date(m.created_at).getTime() || Number(m.created_at) * 1000 || 0;
// Who sent a message. Commslayer labels Chrissy "AIAgent" in some views and differently in others, so a public outgoing message is Chrissy's
// unless a person sent it (type User/Agent), and her name or any ai/bot label also counts.
const senderType_ = m => String((m.sender && m.sender.type) || m.sender_type || "").toLowerCase();
const isHuman_ = m => /^(user|agent|human|admin)$/.test(senderType_(m));
const isAI_ = m => kind(m) === "outgoing" && !m.private && !isHuman_(m) && !/^(contact|customer)$/.test(senderType_(m))
  && (/ai|bot/.test(senderType_(m)) || /chrissy/i.test(String((m.sender && (m.sender.name || m.sender.available_name)) || m.sender_name || "")) || !senderType_(m));
const tidy = s => (s || "").replace(/!\[[^\]]*\]\([^)]*\)/g, "").replace(/https?:\/\/\S+/g, "").replace(/\s+/g, " ").trim();

const stripQuoted_ = s => String(s || "").split(/\n\s*On .{5,140}wrote:/i)[0].split(/\n\s*>/)[0].replace(/\s+/g, " ").trim();

// Did Chrissy promise the customer that someone will contact them? ("will follow up", "be in touch", "get back to you", "you will hear from us" ...)
// A sentence that starts the promise with "if" or "unless" ("if anything is unclear they will reach out") is the allowed kind and does not count.
function promisesContact_(text) {
  const promise = /(follow(?:ing)? up|be in touch|get back to you|contact you|call you|e-?mail you|reach out to you|reach out directly|hear (?:back )?from (?:us|our team|them|the team|a team member)|in touch (?:with you )?(?:shortly|soon))/i;
  return String(text || "").replace(/\r/g, "").split(/(?<=[.!?])\s+|\n+/).some(sent => promise.test(sent) && !/\b(if|unless|in case)\b/i.test(sent));
}

function cleanReply_(c) {
  return String(c || "")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")                         // the signature picture
    .replace(/\r/g, "")
    .replace(/\n+\s*(warmest|warm|kind|best) regards,?\s*$/i, "")     // the sign-off line
    .replace(/\n{3,}/g, "\n\n").trim();
}

function analyze(t) {
  const real = t.msgs.filter(m => kind(m) !== "activity" && !m.private).sort((a, b) => when(a) - when(b));
  const last = real[real.length - 1];
  const aiMsgs = real.filter(isAI_);
  const lastAI = aiMsgs.length ? tidy(aiMsgs[aiMsgs.length - 1].content).slice(0, 240) : "";
  // Chrissy's reply to the customer's LATEST message (never an older one), with the signature picture and sign-off removed
  const lastIn = real.filter(m => kind(m) === "incoming").pop();
  const newest = aiMsgs.length ? aiMsgs[aiMsgs.length - 1] : null;
  const replyNew = !!newest && (!lastIn || when(newest) >= when(lastIn));
  const reply = replyNew ? cleanReply_(newest.content) : "";
  const cust = real.filter(m => kind(m) === "incoming").slice(-3).map(m => stripQuoted_(m.content).slice(0, 700)).filter(Boolean).join("\n");
  return {
    id: t.id,
    resolved: /resolved/i.test(t.status),
    answered: !!last && kind(last) === "outgoing",
    humanReplied: real.some(m => kind(m) === "outgoing" && isHuman_(m)),
    lastAI,
    reply, replyNew, replyAt: newest ? when(newest) : 0, custLast: lastIn ? stripQuoted_(lastIn.content).slice(0, 600) : "",
    cust,
    text: real.slice(-6).map(m => `${kind(m)}: ${stripQuoted_(m.content).slice(0, 400)}`).join("\n")
  };
}
const DEFAULT_MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
const BIG_MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";

const AI_ALLOWANCE_MSG = "The app's daily AI allowance is used up. It resets at 8:00 AM Manila (1:00 AM Lagos). To remove the limit, switch Cloudflare to the paid Workers plan (about $5 a month, and AI use beyond the free part is billed by use).";
async function ai(env, system, user, max, model) {
  let r;
  try {
    r = await env.AI.run(model || DEFAULT_MODEL, {
      messages: [{ role: "system", content: system }, { role: "user", content: user }],
      max_tokens: max || 300
    });
  } catch (e) {
    if (/neurons|free allocation|\b4006\b|daily .*(limit|allocation)|quota/i.test(String(e && e.message))) { await kvSafe_(() => env.KV.put("lastAiLimit", new Date().toISOString(), { expirationTtl: 3 * 86400 })); throw new Error(AI_ALLOWANCE_MSG); }
    throw e;
  }
  let t = r.response
    || (r.choices && r.choices[0] && r.choices[0].message && r.choices[0].message.content)
    || (r.result && r.result.response) || "";
  if (typeof t !== "string") t = JSON.stringify(t);
  return t.replace(/<think>[\s\S]*?<\/think>/g, "").trim();
}
async function verdict(env, text) {
  try {
    const out = await ai(env,
      'Read this support thread. Reply with JSON only: {"angry":true|false,"money_or_threat":true|false}. angry = customer is upset. money_or_threat = refund, chargeback, bad review, legal, or fraud is mentioned.',
      text, 60);
    const j = JSON.parse(out.match(/\{[\s\S]*\}/)[0]);
    return !(j.angry || j.money_or_threat);
  } catch (e) { return false; }
}

function blocks(text, id, canSend, attachOn, nFiles) {
  const els = [];
  if (canSend) els.push({
    type: "button", action_id: "send_reply", style: "primary", value: id,
    text: { type: "plain_text", text: "Send this reply" },
    confirm: { title: { type: "plain_text", text: "Send to customer?" },
      text: { type: "mrkdwn", text: "This emails the customer from their ticket." },
      confirm: { type: "plain_text", text: "Send" }, deny: { type: "plain_text", text: "Cancel" } }
  });
  if (canSend && attachOn) els.push({ type: "button", action_id: "attach_files", value: id, text: { type: "plain_text", text: nFiles ? "Attach files (" + nFiles + ")" : "Attach files" } });
  els.push({ type: "button", action_id: "edit_reply", value: id, text: { type: "plain_text", text: "Edit" } });
  els.push({ type: "button", action_id: "revise_reply", value: id, text: { type: "plain_text", text: "Revise" } });
  els.push({ type: "button", action_id: "skip_reply", value: id, text: { type: "plain_text", text: "Skip" } });
  return [{ type: "section", text: { type: "mrkdwn", text } }, { type: "actions", elements: els }];
}

function whyText(isCall, type, a, readErr) {
  if (readErr) return readErr;
  if (isCall) return "Calls always need a callback.";
  if (a.humanReplied && a.answered) return "A team member has already replied on this ticket. Tap No action needed if it is handled.";
  if (!isSafe(type)) return "This request type needs a person to finish it.";
  if (!a.resolved) return "The ticket is still open.";
  if (!a.answered) return "The customer wrote last and has no reply yet.";
  return "The thread mentions money, a cancellation, or an upset customer.";
}

async function findThread_(env, tid, order, name) {
  const norm = s => String(s).toLowerCase();
  const full = norm(name || "").trim();
  const hasName = full.split(/\s+/).length >= 2 && full.length >= 6;
  const numRe = n => new RegExp("(^|[^0-9])" + n + "([^0-9]|$)");
  let cursor = "";
  for (let i = 0; i < 5; i++) {
    const p = { channel: env.FORWARD_CHANNEL, oldest: String(Date.now() / 1000 - 14 * 86400), limit: "200" };
    if (cursor) p.cursor = cursor;
    const hist = await slack(env, "conversations.history", p);
    for (const x of hist.messages || []) {
      if (x.thread_ts && x.thread_ts !== x.ts) continue;
      const hay = norm(JSON.stringify([x.text, x.attachments, x.blocks]));
      if (numRe(tid).test(hay)) return { ts: x.ts, why: "ticket " + tid };
      if (order && numRe(order).test(hay)) return { ts: x.ts, why: "order " + order };
      if (hasName && hay.indexOf(full) !== -1) return { ts: x.ts, why: "customer name" };
    }
    cursor = (hist.response_metadata && hist.response_metadata.next_cursor) || "";
    if (!cursor) break;
  }
  return null;
}

async function existingThread_(env, tid, order, name) {
  const k = (await env.KV.get("thr:" + tid)) || (order ? await env.KV.get("thro:" + order) : "") || "";
  if (k) return { ts: k, why: "remembered" };
  try { return await findThread_(env, tid, order, name); } catch (e) { return null; }
}

// opts: { thread: "new" | a thread ts, note: text, explicit: true } when a person chose in the Send to designers box
async function forwardBrief_(env, alert, a, tid, ts, force, by, opts) {
  opts = opts || {};
  if (!force && (await env.KV.get("designerFwd")) === "off") return null;
  if (!env.FORWARD_CHANNEL) return null;
  const order = (alert.match(/Order:\s*\*?#?(\d{4,7})/i) || [])[1] || "";
  const name = ((alert.match(/Customer:\s*([^\n*]+)/i) || [])[1] || "").trim();
  const input = `Alert from the support agent (read the whole summary):\n${alert.slice(0, 1800)}\n\nThe customer's own messages, newest last:\n${(a && a.cust) ? a.cust : ""}\n\nRecent thread:\n${(a ? a.text : "").slice(0, 1500)}`;
  const out = (await bigAi_(env, BRIEF_PROMPT, input, 300)).replace(/\u2014/g, ",");
  if (!force && needsHold_(out)) return { hold: true };

  const fp = out.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 200);
  // a person's explicit choice is only blocked if the same one went out in the last minute; automatic posts keep the old duplicate check
  if (opts.explicit) { if (await env.KV.get("fpx:" + tid)) return "dup"; }
  else if ((await env.KV.get("fp:" + tid)) === fp) return "dup";

  let threadTs = "";
  if (opts.thread === "new") threadTs = "";
  else if (opts.thread) threadTs = opts.thread;
  else { const f = await existingThread_(env, tid, order, name); if (f) threadTs = f.ts; }

  const link = `${WORKSPACE}/archives/${env.WATCH_CHANNEL}/p${String(ts).replace(".", "")}`;
  const header = threadTs
    ? `*Update from the customer${order ? ", order #" + order : ""}* (ticket ${tid})`
    : `*Designer brief${order ? ", order #" + order : ""}* (ticket ${tid})`;
  const dIds = briefTags_(Date.now(), isRejectedByChrissy_(alert) ? "byteex" : "email_slack");
  const dTags = tagList_(dIds, by);
  const rejLine = isRejectedByChrissy_(alert) ? "\n" + rejectedBriefLine_(env) : "";
  const noteText = noteShort_(opts.note);
  const noteLine = noteText ? `\n_Note from <@${by}>:_ ${noteText}` : "";
  const payload = { channel: env.FORWARD_CHANNEL, unfurl_links: false,
    text: `${dTags} ${header}${by ? " | sent by <@" + by + ">" : ""}${rejLine}\n${tidyBrief_(out)}${noteLine}\n<https://app.commslayer.com/app/accounts/7099/conversations/${tid}|CL #${tid}>` };
  if (threadTs) payload.thread_ts = threadTs;
  const r = await slack(env, "chat.postMessage", payload, true);

  const root = threadTs || r.ts;
  await kvSafe_(() => env.KV.put("thr:" + tid, root, { expirationTtl: 1209600 }));
  if (order) await kvSafe_(() => env.KV.put("thro:" + order, root, { expirationTtl: 1209600 }));
  await kvSafe_(() => env.KV.put("fp:" + tid, fp, { expirationTtl: 1209600 }));
  if (opts.explicit) await kvSafe_(() => env.KV.put("fpx:" + tid, "1", { expirationTtl: 60 }));
  return { ts: r.ts, thread: root, tags: dIds, continued: !!threadTs };
}

function designersWarn_(type) {
  const isRevision = /revision|photo_change|illustration|template_change|multi_page/.test(type);
  if (/tiktok/.test(type)) return ":warning: This is a TikTok order. Our designers do not normally handle these, so send it only if the TikTok team asked for it.";
  if (/multi_page_review|template_change_review|product_expectation_mismatch|repeat_take_over/.test(type)) return ":warning: This one needs Chichi's decision first. Only send it to the designers if Chichi has approved it.";
  if (/already_in_production|after_fulfilled|complaint/.test(type)) return ":warning: This order is already in production or fulfilled, or the complaint is about a finished book. Designers can only act if a new copy is being made. Send it only if that was decided.";
  if (!isRevision) return ":warning: This alert is not a revision request. Send it to the designers only if they need to act on it.";
  return "This posts the brief in the designers' channel and tags the designers on shift.";
}

function agoText_(ts) {
  const mins = Math.max(0, Math.round((Date.now() / 1000 - Number(ts)) / 60));
  if (mins < 2) return "just now";
  if (mins < 120) return mins + " minutes ago";
  const h = Math.round(mins / 60);
  return h < 48 ? h + " hours ago" : Math.round(h / 24) + " days ago";
}

// "Copy link" on a message in the designers' channel -> the thread it belongs to
function parseThreadLink_(env, url) {
  const m = String(url || "").match(/archives\/([A-Z0-9]+)\/p(\d{10})(\d{6})/);
  if (!m || m[1] !== env.FORWARD_CHANNEL) return "";
  const t = String(url).match(/[?&]thread_ts=(\d+\.\d+)/);
  return t ? t[1] : m[2] + "." + m[3];
}

async function designersOpen_(env, p, act, user) {
  let viewId = "";
  const plain = text => ({ type: "plain_text", text });
  try {
    const opened = await slack(env, "views.open", { trigger_id: p.trigger_id, view: notionLoading_("Looking for the designers' thread...") }, true);
    viewId = opened.view && opened.view.id;
    const ts = String(act.value);
    const hist = await slack(env, "conversations.history", { channel: p.channel.id, latest: ts, oldest: ts, inclusive: "true", limit: "1" });
    const m = (hist.messages || [])[0];
    if (!m) throw new Error("I could not find the original alert.");
    const alert = [m.text || "", ...(m.attachments || []).map(x => x.text || x.fallback || "")].join("\n");
    const tid = (alert.match(/conversations\/(\d+)/) || [])[1];
    if (!tid) throw new Error("there is no ticket link in the alert, so I cannot build the brief.");
    const order = (alert.match(/Order:\s*\*?#?(\d{4,7})/i) || [])[1] || "";
    const name = ((alert.match(/Customer:\s*([^\n*]+)/i) || [])[1] || "").trim();
    const found = await existingThread_(env, tid, order, name);
    const options = [];
    if (found) options.push({ text: plain("Continue the existing thread"), description: plain("Started " + agoText_(found.ts) + ". The update is posted there."), value: "existing" });
    options.push({ text: plain("Start a new brief"), value: "new" });
    options.push({ text: plain("Continue a different thread (paste its link below)"), value: "link" });
    const where = found ? ":warning: *Already forwarded to the designers:* <" + WORKSPACE + "/archives/" + env.FORWARD_CHANNEL + "/p" + String(found.ts).replace(".", "") + "|open the thread>. Continue there for any other instructions to the designer. Only send something here if it is new."
                        : "No earlier thread for this customer was found in the designers' channel.";
    const blocks = [
      { type: "section", text: { type: "mrkdwn", text: designersWarn_(typeOf_(alert)) + "\n" + where } },
      { type: "input", block_id: "where", label: plain("Where should it go?"), element: { type: "radio_buttons", action_id: "v", options, initial_option: options[0] } },
      { type: "input", block_id: "link", optional: true, label: plain("Thread link (only for 'a different thread')"),
        element: { type: "plain_text_input", action_id: "v", placeholder: plain("Right-click the designer's message, then Copy link") } },
      { type: "input", block_id: "note", optional: true, label: plain("Add a note for the designers (optional)"), element: { type: "plain_text_input", action_id: "v", multiline: true } } ];
    const meta = { ch: p.channel.id, ts, tid, found: found ? found.ts : "" };
    await slack(env, "views.update", { view_id: viewId, view: { type: "modal", callback_id: "designers_modal", private_metadata: JSON.stringify(meta),
      title: plain("Send to designers"), submit: plain("Send"), close: plain("Cancel"), blocks } }, true);
  } catch (e) {
    try {
      if (viewId) await slack(env, "views.update", { view_id: viewId, view: notionLoading_("Could not open the box: " + e.message) }, true);
      else if (p.response_url) await reply(p.response_url, "Could not open the box: " + e.message);
    } catch (e2) { /* nothing more to do */ }
  }
}

async function handleDesignersSubmit_(env, p) {
  let meta = {};
  try { meta = JSON.parse(p.view.private_metadata || "{}"); } catch (e) { return; }
  const say = (text) => slack(env, "chat.postMessage", { channel: meta.ch, thread_ts: meta.ts, unfurl_links: false, text }, true);
  try {
    if (!allowedList(env).includes(p.user.id)) throw new Error("you are not set up to do that");
    const v = p.view.state.values || {};
    const where = ((((v.where || {}).v) || {}).selected_option || {}).value || "new";
    const linkText = String((((v.link || {}).v) || {}).value || "").trim();
    const note = String((((v.note || {}).v) || {}).value || "").trim();
    let thread = "new";
    if (where === "existing") thread = meta.found || "new";
    else if (where === "link") {
      thread = parseThreadLink_(env, linkText);
      if (!thread) throw new Error("that does not look like a link to a message in the designers' channel. Right-click the message there, choose Copy link, and paste it.");
    }
    const hist = await slack(env, "conversations.history", { channel: meta.ch, latest: meta.ts, oldest: meta.ts, inclusive: "true", limit: "1" });
    const m = (hist.messages || [])[0];
    if (!m) throw new Error("I could not find the original alert.");
    const alert = [m.text || "", ...(m.attachments || []).map(x => x.text || x.fallback || "")].join("\n");
    const aObj = analyze(await getTicket(env, meta.tid));
    const res = await forwardBrief_(env, alert, aObj, meta.tid, meta.ts, true, p.user.id, { thread, note, explicit: true });
    if (res === "dup") return await say(`Already sent a moment ago for ticket ${meta.tid}. Nothing new to send.`);
    if (!res) throw new Error("it could not be sent");
    await fwdLogAdd_(env, alert, meta.ts, p.user.id);                                  // so the "rejected, not yet forwarded" list knows a person did it
    const url = `${WORKSPACE}/archives/${env.FORWARD_CHANNEL}/p${String(res.ts).replace(".", "")}` + (res.continued ? `?thread_ts=${res.thread}&cid=${env.FORWARD_CHANNEL}` : "");
    const who = (res.tags || []).map(designerName_).join(", ") || "Chichi (nobody is on shift)";
    await say(`Forwarded to the designers by <@${p.user.id}> ${res.continued ? "in the existing thread" : "as a new brief"}. Tagged: ${who}. <${url}|Open it>. Please keep any updates in that thread.`);
  } catch (e) {
    try { await say("Could not forward: " + e.message); } catch (e2) { /* nothing more to do */ }
  }
}

// One cron does both jobs: the escalation check and the Loox review check, every time (neither needs storage)
const qMissing_ = q => {
  const posted = new Set((q.posts || []).map(p => p.key)), tail = new Set((q.queue || []).slice(q.idx || 0).map(i => i.key)), out = [];
  for (let i = 0; i < Math.min(q.idx || 0, (q.queue || []).length); i++) { const k = q.queue[i].key; if (!posted.has(k) && !tail.has(k)) out.push(i); }
  return out;
};
async function batchPending_(env) {
  for (const key of await batchKeys_(env, Date.now())) { const q = await batchLoad_(env, key); if (q && !q.done && q.manual && q.mode === "live" && q.idx < q.queue.length) return true; }
  return false;
}
async function runAndLoox_(env) {
  SUBS = 0;
  if (env.BATCH_MODE === "live" && Math.floor(Date.now() / 60000) % 3 !== 0) {                    // a hand-sent batch still going out gets this whole run (2 runs in 3), so it is not starved by the other jobs
    let pending = false; try { pending = await batchPending_(env); } catch (e) { pending = false; }
    if (pending) { try { await batchStep_(env, Date.now()); } catch (e) { /* the next run tries again */ } return; }
  }
  await runLogged_(env);
  try { await batchTick_(env, false); } catch (e) { /* the next run tries again */ }
  try { await orderDeskTick_(env); } catch (e) { /* the next run tries again */ }
  try { await rejectedList_(env, Date.now(), false); } catch (e) { /* the next run tries again */ }
  try { await callsList_(env, Date.now(), false); } catch (e) { /* the next run tries again */ }
  if (env.SAVE_CHANNEL && env.SAVE_NOTES === "on" && (env.SAVE_EVERY_RUN === "1" || Math.floor(Date.now() / 60000) % 2 === 1)) { try { await run(saveEnv_(env)); } catch (e) { /* the next check tries again */ } }
  try { await looxLogged_(env); } catch (e) { /* the next check tries again */ }
}

// Cloudflare's free plan allows only 1,000 storage writes a day, so this writes as little as possible
async function kvSafe_(fn) { try { await fn(); return true; } catch (e) { return false; } }

let BOT_USER_ = "";
async function botUserId_(env) {
  if (BOT_USER_) return BOT_USER_;
  try { const c = await env.KV.get("botUser"); if (c) { BOT_USER_ = c; return c; } } catch (e) { /* ask Slack */ }
  try {
    const r = await slack(env, "auth.test", {});
    BOT_USER_ = r.user_id || "";
    if (BOT_USER_) await kvSafe_(() => env.KV.put("botUser", BOT_USER_));
  } catch (e) { /* unknown */ }
  return BOT_USER_;
}

// Slack itself remembers whether this alert already has our note: our bot is among the people who replied
async function hasFullNote_(env, m) {
  if (!((m.reply_count || 0) > 0)) return false;
  try {
    const rr = await slack(env, "conversations.replies", { channel: env.WATCH_CHANNEL, ts: m.ts, limit: "30" });
    return (rr.messages || []).some(x => x.ts !== m.ts && x.bot_id && /\*(Needs a person|Handled by Chrissy|Ticked by the team):\*/.test(x.text || ""));
  } catch (e) { return false; }
}
async function alreadyNoted_(env, m) {
  if (!((m.reply_count || 0) > 0)) return false;
  const me = await botUserId_(env);
  const users = m.reply_users || [];
  if (me && users.indexOf(me) !== -1) return true;
  if (me && users.length < 5) return false;
  try {
    const rr = await slack(env, "conversations.replies", { channel: env.WATCH_CHANNEL, ts: m.ts, limit: "30" });
    return (rr.messages || []).some(x => x.ts !== m.ts && x.bot_id && /\*(Needs a person|Handled by Chrissy|Ticked by the team):\*|\*Already flagged within the last hour\.\*/.test(x.text || ""));
  } catch (e) { return false; }
}

// remembers the latest problem, but never rewrites the same message more than once every 30 minutes
async function logError_(env, key, msg) {
  try {
    const prev = String((await env.KV.get(key)) || "");
    const i = prev.indexOf(" ");
    if (prev && prev.slice(i + 1) === msg && Date.now() - Date.parse(prev.slice(0, i)) < 30 * 60 * 1000) return;
    await env.KV.put(key, new Date().toISOString() + " " + msg);
  } catch (e) { /* storage unavailable */ }
}

async function runLogged_(env) {
  try {
    await run(env);
    const last = Date.parse((await env.KV.get("lastRun")) || "") || 0;
    if (Date.now() - last > 5 * 60 * 1000) await env.KV.put("lastRun", new Date().toISOString());
  } catch (e) {
    await logError_(env, "lastError", e.message);
  }
}
function orderOf_(alert) { return (alert.match(/Order:\s*\*?#?(\d{4,7})/i) || [])[1] || ""; }
function isRevisionType_(type) { return /revision|photo_change|illustration|template_change|multi_page/.test(type) && !/tiktok/.test(type); }
function alertTextOf_(m) { return [m.text || "", ...(m.attachments || []).map(a => a.text || a.fallback || "")].join("\n"); }

function personOf_(alert) {
  const n = ((alert.match(/Customer:\s*([^\n*]+)/i) || [])[1] || "").trim().toLowerCase().replace(/\s+/g, " ");
  return /^(|unknown|n\/a|none|no name|customer)$/.test(n) ? "" : n;
}
// A repeat: the same customer already has an escalation within the hour before this one.
// Only a first escalation can start the hour (it does not slide), so an escalation 90 minutes after the first one gets its own note again.
function repeatRoot_(msgs, m, person) {
  if (!person) return null;
  const hr = REPEAT_PAUSE_MIN * 60;
  const cands = (msgs || []).filter(x => {
    if (x.thread_ts && x.thread_ts !== x.ts) return false;
    const t = alertTextOf_(x);
    return alertLooksLikeOne_(x, t) && !/CALL ESCALATION/i.test(t.slice(0, 160)) && personOf_(t) === person;
  });
  const earlier = x => cands.filter(y => Number(y.ts) < Number(x.ts) && Number(y.ts) >= Number(x.ts) - hr);
  const roots = earlier(m).filter(y => earlier(y).length === 0);
  roots.sort((a, b) => Number(a.ts) - Number(b.ts));
  return roots[0] || null;
}

function alertLooksLikeOne_(m, alert) {
  const head = alert.slice(0, 200);
  if (/NEW SPECIALIST REQUEST|SAVE ATTEMPT|CALL ESCALATION/i.test(head)) return true;
  return !!(m.bot_id && (!m.thread_ts || m.thread_ts === m.ts) && /escalat|specialist|needs (a )?(human|person|team)/i.test(head) && /conversations\/\d+/.test(alert));
}

// A repeat from the same customer within the hour: a short note that points to the primary escalation and the other recent ones.
// No buttons, no drafting, no ticket reads and no AI, so it costs almost nothing. Mention the app with "full note" to get the full note for this one.
async function postRepeatNote_(env, m, root, o, alert, type, tid, live) {
  const person = personOf_(alert);
  const link = ts => WORKSPACE + "/archives/" + env.WATCH_CHANNEL + "/p" + String(ts).replace(".", "");
  const label = x => { const t = alertTextOf_(x); const ty = typeOf_(t) || "alert"; const tk = (t.match(/conversations\/(\d+)/) || [])[1]; return ty + (tk ? " (ticket " + tk + ")" : ""); };
  const others = (o.recent || []).filter(x => x.ts !== root.ts && x.ts !== m.ts && (!x.thread_ts || x.thread_ts === x.ts) && alertLooksLikeOne_(x, alertTextOf_(x))
    && !/CALL ESCALATION/i.test(alertTextOf_(x).slice(0, 160)) && personOf_(alertTextOf_(x)) === person && Number(x.ts) < Number(m.ts) && Number(x.ts) >= Number(m.ts) - 86400)
    .sort((a, b) => Number(a.ts) - Number(b.ts)).slice(-5);
  const mine = summaryOf_(alert).replace(/^\s*REJECTED IN BYTEEX BY CHRISSY\.?\s*/i, "").replace(/\s+/g, " ").slice(0, 220);
  const lines = [
    ":repeat: *Already flagged within the last hour.* This customer was escalated again, so there are no buttons here on purpose.",
    "*Primary escalation:* <" + link(root.ts) + "|" + label(root) + ">, flagged " + agoText_(root.ts) + ". Open it and work from there."
  ];
  if (others.length) { lines.push("*Other recent ones from this customer:*"); others.forEach(x => lines.push("\u2022 <" + link(x.ts) + "|" + label(x) + ">, " + agoText_(x.ts))); }
  lines.push("*This one:* " + type + (tid ? " (ticket " + tid + ")" : "") + (mine ? ". " + mine : ""));
  lines.push("_If this one is a new, important issue, mention me in this thread and say: full note._");
  const body = { channel: live ? env.WATCH_CHANNEL : env.REPORT_CHANNEL, text: lines.join("\n") };
  if (live) body.thread_ts = m.ts;
  await slack(env, "chat.postMessage", body, true);
  if (!live) await kvSafe_(() => env.KV.put("seen:" + m.ts, "1", { expirationTtl: 172800 }));
}

// Chrissy rejected this order: forward her brief to the designers. Runs once per alert (a small flag remembers it) and needs only her alert, not her reply.
async function forwardRejectedOnce_(env, m, alert, tid, now, live, isCall, notes) {
  if (!(live && !isCall && tid && env.AUTO_REJECT_FORWARD !== "off" && env.FORWARD_CHANNEL && rejectedForReal_(alert))) return "";
  const done = await env.KV.get("fwd:" + m.ts);
  if (done) return done.length > 3 ? done : "";
  try {
    const r = await forwardRejected_(env, alert, tid, now * 1000);
    const link = fwdLink_(env, r && r.ts);
    await kvSafe_(() => env.KV.put("fwd:" + m.ts, link || "1", { expirationTtl: 259200 }));
    return link;
  } catch (e) { if (notes) notes.push("could not forward the rejected order: " + e.message); return ""; }
}

// Handles ONE Chrissy alert. Returns "none" (not an alert), "skipped", "ticked" or "noted".
async function processAlert_(env, m, o) {
  const now = o.now, live = o.live, notes = o.notes || [];
  const alert = [m.text || "", ...(m.attachments || []).map(a => a.text || a.fallback || "")].join("\n");
  if (!alertLooksLikeOne_(m, alert)) return "none";
  const head = alert.slice(0, 160);
  const isCall = /CALL ESCALATION/i.test(head);
  if (env.NO_CALLS && isCall) return "none";                                          // Chichi's channel: nothing at all for phone calls
  const skip = (why) => { if (o.manual) notes.push("skipped " + (typeOf_(alert) || "alert") + " (" + Math.round((now - Number(m.ts)) / 60) + " min old): " + why); return "skipped"; };
  if (!o.immediate && now - Number(m.ts) < noteWaitMin_(env) * 60) return skip("too new, waiting " + noteWaitMin_(env) + " min");
  if (o.fullCommand ? await hasFullNote_(env, m) : await alreadyNoted_(env, m)) return skip("already has its note");
  if (!o.live && await env.KV.get("seen:" + m.ts)) return skip("already reported in the test channel");

  const type = typeOf_(alert);
  const tid = (alert.match(/conversations\/(\d+)/) || [])[1];
  const ticked = (m.reactions || []).some(r => ["white_check_mark", "heavy_check_mark"].includes(r.name));
  // the same customer escalated again within the hour: the first one already has the note, so the app stays quiet (this protects the daily limits).
  // Sensitive alerts (refunds, disputes, review threats, decisions) are never paused.
  // Chrissy rejected this order: forward her brief to the designers, even when the alert itself stays quiet as a repeat.
  // (a small flag per alert keeps the 2-minute timer from checking it again)
  const fwdLink = await forwardRejectedOnce_(env, m, alert, tid, now, live, isCall, notes);
  const person = personOf_(alert);
  const repeatOf = person && !isCall && !o.force && !THREAT.test(alert) ? repeatRoot_(o.recent, m, person) : null;
  if (repeatOf) {
    await postRepeatNote_(env, m, repeatOf, o, alert, type, tid, live);
    return "noted";
  }
  const pauseLine = isCall ? "" : "\n_If this customer is escalated again within 1 hour, a short note here will link back to this one. Keep working in this thread._";

  // already ticked by the team: still gets a note with the buttons, but it is a quick one (the ticket is not read)
  if (ticked) {
    if (o.allowLight === false) return skip("waiting for the next check (quick-note limit reached)");
    const ltext = `*Ticked by the team:* ${type || "unknown type"} (ticket ${tid || "?"})\n*Why:* A team member has already ticked this alert with a green check. Tap No action needed to log it on the ticket, or Add note to say what was done.` + pauseLine;
    const lbody = { channel: live ? env.WATCH_CHANNEL : env.REPORT_CHANNEL, text: ltext };
    if (live) lbody.thread_ts = m.ts;
    if (live && !isCall && tid) lbody.blocks = [{ type: "section", text: { type: "mrkdwn", text: ltext } }, { type: "actions", elements: noteButtons_(m, type, isCall, tid, { showReply: true }) }];
    await slack(env, "chat.postMessage", lbody, true);
    if (!live) await kvSafe_(() => env.KV.put("seen:" + m.ts, "1", { expirationTtl: 172800 }));
    notes.push("ticked-by-team note: " + type + " " + (tid || ""));
    return "light";
  }
  if (o.allowFull === false) return skip("waiting for the next check (note limit reached)");
  let a = null, readErr = "";
  if (tid) { try { a = analyze(await getTicket(env, tid)); } catch (e) { readErr = "Could not read the ticket (" + e.message + ")."; } }
  else readErr = "No ticket link in the alert.";

  if (a && o.immediate && !a.replyNew && tid) {
    const wait = env.REPLY_WAIT_MS !== undefined ? Number(env.REPLY_WAIT_MS) : 6000;
    for (let i = 0; i < 3 && wait > 0 && !a.replyNew; i += 1) {
      await new Promise(r => setTimeout(r, wait));
      try { a = analyze(await getTicket(env, tid)); } catch (e) { break; }
    }
  }
  const done = false;   // the app never ticks anything and never asks the AI whether something can be ticked
  const handledLine = /HANDLED, no need to check Commslayer/i.test(alert) ? "\n:information_source: Chrissy marked this one as handled. Nothing was ticked, so please take a quick look." : "";

  const repeatLine = /Repeat issue:\s*\*?yes\b/i.test(alert)
    ? "\n:repeat: *Repeat issue: this customer has already contacted us about the same issue in the last 7 days.* Please handle it to resolve it now, or escalate it to Chichi if it is beyond you. It counts as 0.5 points."
    : "";
  const rejectedLine = isRejectedByChrissy_(alert) ? "\n" + rejectedNoteLine_(env, now * 1000, fwdLink) : "";
  const REPLY_SHOW = 900;
  const firstPara = !a || !a.replyNew ? "" : (a.reply.length > REPLY_SHOW ? (a.reply.split(/\n\s*\n/)[0] || a.reply).slice(0, REPLY_SHOW) : a.reply);
  const replyBlock = !a ? "" : a.replyNew
    ? "\n*Chrissy's reply to the customer:*\n" + firstPara.split("\n").map(l => "> " + l).join("\n") + (a.reply.length > REPLY_SHOW ? "\n_(Her reply goes on. To read the rest, open the ticket: <https://app.commslayer.com/app/accounts/7099/conversations/" + tid + "|ticket " + tid + ">, or tap Show Chrissy's reply.)_" : "")
    : "\n:information_source: _Chrissy has not replied to the customer's latest message (yet). Tap Show Chrissy's reply later to check._";
  const promiseLine = a && a.replyNew && promisesContact_(a.reply)
    ? "\n:speech_balloon: *Chrissy told the customer someone will contact them.* Please write to the customer, even a short message that we have it and are on it, so they are not left waiting."
    : "";
  const showReply = !!tid;   // always offer it: one tap opens Chrissy's full reply (calls have no ticket reply, so noteButtons_ leaves it out there)
  const did = "";
  let result;
  if (done) {
    if (live) {
      try { await slack(env, "reactions.add", { channel: env.WATCH_CHANNEL, timestamp: m.ts, name: "white_check_mark" }, true); }
      catch (e) { /* already ticked */ }
      const htext = `*Handled by Chrissy:* ${type || "unknown type"} (ticket ${tid || "?"})${did}\n*Why:* Chrissy answered and the ticket is resolved, so I ticked it with a green check. Tap Add note if you want to log anything on the ticket.`;
      const hbody = { channel: env.WATCH_CHANNEL, thread_ts: m.ts, text: htext };
      if (!isCall && tid) hbody.blocks = [{ type: "section", text: { type: "mrkdwn", text: htext } },
        { type: "actions", elements: noteButtons_(m, type, isCall, tid, { showReply: true }) }];
      await slack(env, "chat.postMessage", hbody, true);
    } else {
      await slack(env, "chat.postMessage", { channel: env.REPORT_CHANNEL, text: `*Would tick ✅:* ${type} (ticket ${tid}). Chrissy answered, ticket resolved, nothing left.` }, true);
    }
    result = "ticked";
  } else {
    if (tid && NOTE_DEDUPE_MIN > 0) {
      const prev = Number((await env.KV.get("noted:" + tid + ":" + type)) || 0);
      if (prev && (now - prev) < NOTE_DEDUPE_MIN * 60) {
        return skip("same ticket and type already got a note in the last " + NOTE_DEDUPE_MIN + " min");
      }
    }
    const action = playbook(type + (isCall ? " call" : ""));
    const why = whyText(isCall, type, a || {}, readErr);
    const hint = isCall ? "" : "\n_To reply: tap Draft reply, or write what you want to say in this thread and tap ⋯ then Draft reply, or mention me. If nothing needs doing, tap No action needed, or Add note to write your own private note on the ticket._";
    const text = `*Needs a person:* ${type || "unknown type"} (ticket ${tid || "?"})\n*Why:* ${why}\n*Still to do:* ${action}${hint}${rejectedLine}${repeatLine}${promiseLine}${replyBlock}${handledLine}${pauseLine}`;
    const onShift = whoIsOn(Date.now());
    const threat = THREAT.test(alert + " " + (a ? a.text : ""));
    const full = (threat ? ":rotating_light: *Sensitive (money, cancelling, legal or a review threat). Tap Flag to Chichi if she should see it.*\n" : "") + text;
    const body = { channel: live ? env.WATCH_CHANNEL : env.REPORT_CHANNEL, text: full };
    if (live) body.thread_ts = m.ts;
    if (live && (isCall || tid)) {
      body.blocks = [{ type: "section", text: { type: "mrkdwn", text: full.slice(0, 2950) } },
        { type: "actions", elements: noteButtons_(m, type, isCall, tid, { showReply }) }];
    }
    await slack(env, "chat.postMessage", body, true);
    if (tid && NOTE_DEDUPE_MIN > 0) await kvSafe_(() => env.KV.put("noted:" + tid + ":" + type, String(now), { expirationTtl: 21600 }));
    if (!live) await kvSafe_(() => env.KV.put("seen:" + m.ts, "1", { expirationTtl: 172800 }));   // only the test-channel mode needs a marker

    if (live && !isCall && tid) {
      const statusLine = (alert.match(/Status:\s*([^\n]+)/i) || [])[1] || "";
      const stopTypes = /already_in_production|after_fulfilled|repeat_take_over|multi_page_review|template_change_review|complaint|product_expectation_mismatch/;
      const designerTypes = /(^|_)(revision_request|photo_change|illustration_revision_requested|revision_manual_requested|revision_status_follow_up|revision_repeat_frustration|replacement_agreed_additional_changes)/;   // every revision alert is forwarded to the designers unless the order is in production
      const inProduction = stopTypes.test(type) || /byteex_review|in[_ ]production|fulfilled|shipped|delivered/i.test(statusLine);
      if (designerTypes.test(type) && !inProduction) {
        try { if (!rejectedForReal_(alert)) await forwardBrief_(env, alert, a, tid, m.ts); }
        catch (e) { notes.push("forward error: " + e.message); }
      }
    }
    result = "noted";
  }
  if (done && !live) await kvSafe_(() => env.KV.put("seen:" + m.ts, "1", { expirationTtl: 172800 }));
  notes.push((done ? "tick: " : "human: ") + type + " " + (tid || ""));
  return result;
}

async function run(env, manual) {
  if (await env.KV.get("paused")) return manual ? "Paused." : "";
  const now = Date.now() / 1000;
  const live = env.MODE === "live";
  const h = await slack(env, "conversations.history", {
    channel: env.WATCH_CHANNEL, oldest: String(now - 6 * 3600), limit: "100" });
  const notes = [];
  let full = 0, light = 0, deferred = 0;
  for (const m of h.messages || []) {
    try {
      const res = await processAlert_(env, m, { now, live, manual, notes, immediate: false, recent: h.messages, allowFull: full < NOTE_MAX_PER_RUN, allowLight: light < TICKED_MAX_PER_RUN });
      if (res === "noted" || res === "ticked") full++;
      else if (res === "light") light++;
    } catch (e) {
      notes.push("error: " + e.message);
      await logError_(env, "lastError", "alert " + e.message);
    }
  }
  if (manual && (full >= NOTE_MAX_PER_RUN || light >= TICKED_MAX_PER_RUN)) notes.push("note limits for one check reached (" + full + " full, " + light + " quick). Run it again for any that are left.");
  return manual ? "Done.\n" + (notes.join("\n") || "Nothing new to process.") : "";
}

// A new Chrissy alert just arrived: comment on it right away (the timer check stays as the safety net)
// Chichi's channel runs through the very same code as the main channel, with the channel swapped (saveEnv_). Phone calls are skipped.
function saveEnv_(env) { return env.IS_SAVE || !env.SAVE_CHANNEL ? env : Object.assign({}, env, { WATCH_CHANNEL: env.SAVE_CHANNEL, NO_CALLS: true, IS_SAVE: true }); }
async function handleAlertEvent_(env, e) {
  try {
    if (e.subtype && e.subtype !== "bot_message") return;
    if (await env.KV.get("paused")) return;
    const r = await slack(env, "conversations.history", { channel: e.channel, latest: e.ts, oldest: e.ts, inclusive: "true", limit: "1" });
    const m = (r.messages || [])[0];
    if (!m || (m.thread_ts && m.thread_ts !== m.ts)) return;
    const alert = [m.text || "", ...(m.attachments || []).map(a => a.text || a.fallback || "")].join("\n");
    if (!alertLooksLikeOne_(m, alert)) return;
    // alerts Chrissy may have fully handled are left to the timer check, which waits to see whether to tick them
    if (/CALL ESCALATION/i.test(alert.slice(0, 160)) || isSafe(typeOf_(alert)) || /HANDLED, no need to check Commslayer/i.test(alert)) return;
    let recent = [];
    try {
      const rr = await slack(env, "conversations.history", { channel: e.channel, oldest: String(Number(m.ts) - REPEAT_PAUSE_MIN * 60 - 5), latest: m.ts, inclusive: "true", limit: "100" });
      recent = rr.messages || [];
    } catch (er) { /* no grouping this time */ }
    if (noteWaitMin_(env) > 0 && !env.NOTE_IMMEDIATE) {
      const tid0 = (alert.match(/conversations\/(\d+)/) || [])[1];
      await forwardRejectedOnce_(env, m, alert, tid0, Date.now() / 1000, env.MODE === "live", false, []);
      return;   // the note comes from the 2-minute timer once the alert is old enough for Chrissy's reply to exist
    }
    await processAlert_(env, m, { now: Date.now() / 1000, live: env.MODE === "live", manual: false, notes: [], immediate: true, recent, allowFull: true, allowLight: true });
  } catch (err) {
    await logError_(env, "lastError", "alert event: " + err.message);
  }
}
