export const storeSupport = {
  company: "MARVDELUXE GATEWAY LTD",
  email: "info@marvdeluxe.com",
  phone: "+44 7417 486965",
  phoneUri: "tel:+447417486965",
  whatsapp: "https://wa.me/447417486965",
  hours: "Monday–Saturday, 9am–5pm UK time",
  companyNumber: "16652028",
  address: "44A Linden Grove, Peckham, London SE15 3LF, United Kingdom",
};

export const returnReasons = {
  damaged: "Damaged or faulty",
  incorrect: "Wrong item or item differs from its description",
  other: "Another order issue",
} as const;

export type ReturnReason = keyof typeof returnReasons;

export type SupportRequest = {
  id: string;
  created_at: string;
  email: string;
  order_reference: string;
  reason: ReturnReason;
  message: string;
  resolved: boolean;
};

export function isReturnReason(value: unknown): value is ReturnReason {
  return typeof value === "string" && Object.hasOwn(returnReasons, value);
}
