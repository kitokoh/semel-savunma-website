import { COMPANY } from "../content/legal";

type ReadSetting = (key: string, fallback: string) => string;

export function contactPhone(read: ReadSetting) {
  const value = read("contact.phone", COMPANY.phone);
  const digits = value.replace(/\D/g, "").replace(/^00/, "");
  const number = /^0\d{10}$/.test(digits) ? "90" + digits.slice(1)
    : /^\d{10}$/.test(digits) && !value.startsWith("+") ? "90" + digits : digits;
  if (!/^[+()\d.\s-]+$/.test(value) || !/^[1-9]\d{7,14}$/.test(number)) {
    return { phone: COMPANY.phone, phoneHref: COMPANY.phoneHref };
  }
  return { phone: value, phoneHref: "+" + number };
}

// Use the translated labels for the original CMS seed. A custom setting
// takes precedence on every public page, including the destination of Maps.
export function companyContact(read: ReadSetting, localizedAddress: string, localizedHours: string) {
  const address = read("contact.address", COMPANY.address);
  const hours = read("contact.hours", "");
  const normalize = (s: string) => s.replace(/[,\s]+/g, " ").trim();
  return {
    ...contactPhone(read),
    address: normalize(address) === normalize(COMPANY.address) ? localizedAddress : address,
    mapsHref: "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(address),
    hours: !hours || hours === "Lun – Ven · 08:00 – 18:00 (UTC+3)" ? localizedHours : hours,
    email: read("contact.email", COMPANY.email),
    legalName: read("company.legal", COMPANY.legalName),
    taxNumber: read("contact.tax_number", COMPANY.taxNumber),
    taxOffice: read("contact.tax_office", COMPANY.taxOffice),
    ncage: read("company.ncage", COMPANY.ncage),
    mersis: read("company.mersis", ""),
    sicil: read("company.sicil", ""),
  };
}
