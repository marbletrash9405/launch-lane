/**
 * Reduces an email to the inbox it reaches, so "sam+mom@gmail.com" and
 * "s.a.m@gmail.com" are recognized as sam@gmail.com.
 */
export function inboxKey(email: string) {
  const [rawLocal = "", rawDomain = ""] = email.trim().toLowerCase().split("@");
  const domain = rawDomain === "googlemail.com" ? "gmail.com" : rawDomain;
  let local = rawLocal.split("+")[0];
  if (domain === "gmail.com") local = local.replace(/\./g, "");
  return `${local}@${domain}`;
}
