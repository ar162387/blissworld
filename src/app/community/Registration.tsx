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
      "China Bulk Buying & Importers Club — registration of interest",
      "Name: " + value("name"),
      "Email: " + value("email"),
      "WhatsApp: " + (value("phone") || "Not provided"),
      "Destination: " + value("destination"),
      "Business stage: " + value("stage"),
      "Products: " + value("products"),
      "Estimated goods budget: " + value("budget"),
      "Optional future marketing updates by email: " + (data.has("updates") ? "Yes" : "No"),
    ].join("\n"));
    setCopied(false);
  }
  const emailHref = "mailto:" + storeSupport.email + "?subject=" + encodeURIComponent("China importers club — registration") + "&body=" + encodeURIComponent(message);
  return (
    <form className={styles.form} onSubmit={prepare}>
      <label>Full name<input name="name" autoComplete="name" required maxLength={100} /></label>
      <label>Email address<input name="email" type="email" autoComplete="email" required maxLength={150} /></label>
      <label>WhatsApp number (optional)<input name="phone" type="tel" autoComplete="tel" maxLength={35} /></label>
      <label>Import destination<select name="destination" required defaultValue=""><option value="" disabled>Select destination</option><option>United Kingdom</option><option>Nigeria — register interest</option></select></label>
      <label>Business stage<select name="stage" required defaultValue=""><option value="" disabled>Select one</option><option>Starting a business</option><option>Existing retailer or online seller</option><option>Wholesaler or distributor</option><option>Exploring opportunities</option></select></label>
      <label>Products you want to source<textarea name="products" rows={3} maxLength={400} required placeholder="e.g. handbags, clothes, homeware" /></label>
      <label>Estimated goods budget<select name="budget" required defaultValue=""><option value="" disabled>Select a range</option><option>Under £500</option><option>£500–£1,000</option><option>£1,000–£3,000</option><option>£3,000–£5,000</option><option>Over £5,000</option><option>Not decided / other currency</option></select></label>
      <label className={styles.checkbox}><input name="updates" type="checkbox" /> I would like optional future business opportunity updates by email.</label>
      <p className={styles.note}>Your details are only sent when you choose to send the prepared application. Read our <a href="/privacy">privacy information</a>. Do not include payment details.</p>
      <button className={styles.cta} type="submit">Prepare my registration</button>
      {message && <div className={styles.prepared} role="status">
        <strong>Your application is ready to send.</strong>
        <p>Send it via email{eligibleNumber ? " or WhatsApp" : ""}. Your spot is not registered until you send the message and we receive it.</p>
        <a className={styles.cta} href={emailHref}>Send registration by email</a>
        {eligibleNumber && <a className={styles.cta} href={"https://wa.me/" + eligibleNumber + "?text=" + encodeURIComponent(message)} target="_blank" rel="noopener noreferrer">Send via WhatsApp</a>}
        <button className={styles.secondary} type="button" onClick={async () => { try { await navigator.clipboard.writeText(message); setCopied(true); } catch { setCopied(false); } }}>{copied ? "Copied" : "Copy application"}</button>
        <textarea className={styles.preview} aria-label="Prepared application" readOnly value={message} rows={6} />
        <p className={styles.note}>If your email app does not open, copy your application and email it to {storeSupport.email}.</p>
      </div>}
    </form>
  );
}
