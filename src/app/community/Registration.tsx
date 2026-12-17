"use client";

import { useState, type FormEvent } from "react";
import { storeSupport } from "@/lib/support";
import styles from "./community.module.css";

const configuredNumber = process.env.NEXT_PUBLIC_COMMUNITY_WHATSAPP || "";
const eligibleNumber = /^\d{8,15}$/.test(configuredNumber) ? configuredNumber : "";

export function CommunityRegistration() {
  const [message, setMessage] = useState("");
  const [copied, setCopied] = useState(false);
  function prepare(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const value = (key: string) => String(data.get(key) || "").trim();
    setMessage([
      "Global Importers & Business Builders Club — prospective member",
      "Full name: " + value("name"),
      "Email: " + value("email"),
      "WhatsApp: " + value("phone"),
      "Town/city: " + value("city"),
      "Postcode / ZIP: " + (value("postcode") || "Not provided"),
      "Country: " + value("country"),
      "Business name: " + (value("businessName") || "Not provided"),
      "Business progress: " + value("stage"),
      "Why joining: " + value("reason"),
      "Plan to start importing: " + value("timeline"),
      "Estimated starting/next import budget: " + value("budget"),
      "Optional email marketing updates: " + (data.has("updates") ? "Yes" : "No"),
    ].join("\n"));
    setCopied(false);
  }
  const emailHref = "mailto:" + storeSupport.email + "?subject=" + encodeURIComponent("Global business builders club — prospective member") + "&body=" + encodeURIComponent(message);

  return (
    <form className={styles.form} onSubmit={prepare}>
      <label>Full name<input name="name" autoComplete="name" required maxLength={100} /></label>
      <label>WhatsApp number (include country code)<input name="phone" type="tel" autoComplete="tel" required maxLength={35} placeholder="+44…" /></label>
      <label>Email address<input name="email" type="email" autoComplete="email" required maxLength={150} /></label>
      <label>Country of residence<select name="country" autoComplete="country-name" required defaultValue=""><option value="" disabled>Select your country</option><option>United Kingdom</option><option>Nigeria</option><option>Other country</option></select></label>
      <label>Town or city<input name="city" autoComplete="address-level2" required maxLength={100} placeholder="e.g. London or Lagos" /></label>
      <label>Postcode / ZIP code (optional)<input name="postcode" autoComplete="postal-code" maxLength={25} /></label>
      <label>Business name (if you have one)<input name="businessName" autoComplete="organization" maxLength={150} /></label>
      <label>Where are you in your business journey?<select name="stage" required defaultValue=""><option value="" disabled>Select one</option><option>I am exploring business ideas</option><option>I am ready to start my first business</option><option>I have started a business but have never imported</option><option>I already import and want to grow my business</option><option>I am an established retailer or wholesaler</option></select></label>
      <label>Why would you like to join this community?<textarea name="reason" rows={3} required maxLength={400} placeholder="Tell us what you hope to achieve, such as starting a business, creating a brand, sourcing stock or building partnerships." /></label>
      <label>When do you plan to start or next import?<select name="timeline" required defaultValue=""><option value="" disabled>Select your timeline</option><option>As soon as possible / within one month</option><option>Within 1–3 months</option><option>Within 3–6 months</option><option>In 6 months or later</option><option>I am still exploring</option></select></label>
      <label>What is your approximate budget for starting or your next import?<select name="budget" required defaultValue=""><option value="" disabled>Select a range (GBP or equivalent)</option><option>Under £500</option><option>£500–£999</option><option>£1,000–£2,999</option><option>£3,000–£4,999</option><option>£5,000–£9,999</option><option>£10,000 or more</option><option>Not decided yet</option></select></label>
      <label className={styles.checkbox}><input name="updates" type="checkbox" /> I would like optional future business opportunity updates by email.</label>
      <p className={styles.note}>This is an expression of interest, not an order or payment commitment. Your details are only sent when you send the prepared application. Read our <a href="/privacy">privacy information</a>.</p>
      <button className={styles.cta} type="submit">Prepare my registration</button>
      {message && <div className={styles.prepared} role="status">
        <strong>Your application is ready to send.</strong>
        <p>Send it via email{eligibleNumber ? " or WhatsApp" : ""}. We will contact you once we receive it.</p>
        <a className={styles.cta} href={emailHref}>Send registration by email</a>
        {eligibleNumber && <a className={styles.cta} href={"https://wa.me/" + eligibleNumber + "?text=" + encodeURIComponent(message)} target="_blank" rel="noopener noreferrer">Send via WhatsApp</a>}
        <button className={styles.secondary} type="button" onClick={async () => { try { await navigator.clipboard.writeText(message); setCopied(true); } catch { setCopied(false); } }}>{copied ? "Copied" : "Copy application"}</button>
        <textarea className={styles.preview} aria-label="Prepared application" readOnly value={message} rows={8} />
        <p className={styles.note}>If your email app does not open, copy your application and email it to {storeSupport.email}.</p>
      </div>}
    </form>
  );
}
