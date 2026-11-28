/** Turns rows (arrays of cells) into CSV text, quoting cells that need it. */
export const toCsv = (rows) =>
  rows
    .map((row) =>
      row
        .map((cell) => {
          const text = String(cell ?? "");
          return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
        })
        .join(","))
    .join("\r\n");

/** Downloads `text` as a file named `filename`. */
export const downloadText = (filename, text, type = "text/csv;charset=utf-8") => {
  // The BOM makes Excel read ₹ and other non-ASCII text correctly.
  const url = URL.createObjectURL(new Blob(["﻿", text], { type }));
  const link = Object.assign(document.createElement("a"), { href: url, download: filename });
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
};
