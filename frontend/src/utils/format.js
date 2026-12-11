export function dateText(value) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

const CURRENCY_LOCALES = {
  INR: "en-IN",
  USD: "en-US",
  EUR: "de-DE",
};

export function money(value, currency = "INR") {
  const code = CURRENCY_LOCALES[currency] ? currency : "INR";
  return new Intl.NumberFormat(CURRENCY_LOCALES[code], {
    style: "currency",
    currency: code,
    maximumFractionDigits: 0,
  }).format(value || 0);
}

export function daysLeft(value) {
  const now = new Date();
  const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const d = new Date(value);
  const expiryUtc = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  return Math.round((expiryUtc - todayUtc) / 86400000);
}

export function maskKey(key) {
  const str = String(key || "");
  if (str.length <= 4) return "••••";
  return `${"•".repeat(Math.min(12, str.length - 4))}${str.slice(-4)}`;
}

export function suggestedRenewDate(expiryDate, billingCycle) {
  const now = new Date();
  const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const exp = new Date(expiryDate);
  const expUtc = Number.isNaN(exp.getTime())
    ? todayUtc
    : Date.UTC(exp.getUTCFullYear(), exp.getUTCMonth(), exp.getUTCDate());
  const next = new Date(Math.max(expUtc, todayUtc));
  if (billingCycle === "Monthly") {
    next.setUTCMonth(next.getUTCMonth() + 1);
  } else {
    next.setUTCFullYear(next.getUTCFullYear() + 1);
  }
  return next.toISOString().slice(0, 10);
}

function csvCell(value) {
  const str = String(value ?? "");
  if (/[",\n]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
  return str;
}

export function downloadLicensesCsv(licenses, filename = "licenseloop-licenses.csv") {
  const headers = [
    "Software",
    "Vendor",
    "License Key",
    "Purchase Date",
    "Expiry Date",
    "Billing Cycle",
    "Auto Renew",
    "Cost",
    "Used Seats",
    "Total Seats",
    "Assigned To",
    "Status",
    "Notes",
  ];
  const rows = licenses.map((item) => [
    item.software,
    item.vendor,
    item.licenseKey,
    item.purchaseDate?.slice(0, 10) || "",
    item.expiryDate?.slice(0, 10) || "",
    item.billingCycle || "Annual",
    item.autoRenew ? "Yes" : "No",
    item.cost ?? 0,
    item.usedSeats ?? 1,
    item.totalSeats ?? 1,
    item.assignedTo || "",
    item.status,
    item.notes || "",
  ]);
  const csv = [headers, ...rows].map((row) => row.map(csvCell).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
