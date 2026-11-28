import { describe, expect, it } from "vitest";
import { toCsv } from "./csv";
import { formatINR, formatINRWhole, formatPct, formatSignedINR, riskClass } from "./format";

describe("format", () => {
  it("groups rupees the Indian way", () => {
    expect(formatINR(100000)).toBe("₹1,00,000.00");
    expect(formatINRWhole(1234567.4)).toBe("₹12,34,567");
  });

  it("signs amounts and percentages with a true minus sign", () => {
    expect(formatSignedINR(12.5)).toBe("+₹12.50");
    expect(formatSignedINR(-12.5)).toBe("−₹12.50");
    expect(formatPct(4.2)).toBe("+4.20%");
    expect(formatPct(-1.05)).toBe("−1.05%");
  });

  it("maps fund risk to a colour class", () => {
    expect(riskClass("Low to Moderate")).toBe("risk-low");
    expect(riskClass("High")).toBe("risk-mid");
    expect(riskClass("Very High")).toBe("risk-high");
  });
});

describe("toCsv", () => {
  it("quotes cells with commas, quotes or line breaks", () => {
    expect(toCsv([["a", "b,c"], ['say "hi"', "line\nbreak"], [1, null]])).toBe(
      'a,"b,c"\r\n"say ""hi""","line\nbreak"\r\n1,',
    );
  });
});
