/**
 * Automatically masks sensitive PII (Student IDs, emails, phone numbers, card numbers)
 * so public feeds and OCR previews never expose full identifiers.
 */
export interface PiiMaskResult {
  maskedText: string;
  piiDetected: boolean;
  redactionCount: number;
}

export function maskSensitivePII(input?: string | null): PiiMaskResult {
  if (!input || !input.trim()) {
    return { maskedText: "", piiDetected: false, redactionCount: 0 };
  }

  let masked = input;
  let redactionCount = 0;

  // 1. Campus/Student IDs like 2024-8841-0932 or ID#88410932 or S-992104
  masked = masked.replace(
    /\b(\d{4})[- ](\d{4})[- ](\d{4})\b/g,
    (_, p1, _p2, p3) => {
      redactionCount += 1;
      return `${p1}-****-${p3}`;
    }
  );

  // 2. Long digit sequences (6 to 16 digits, e.g. student numbers, card numbers)
  masked = masked.replace(/\b(\d{2})(\d{3,10})(\d{2,4})\b/g, (_, a, mid, b) => {
    redactionCount += 1;
    return `${a}${"*".repeat(Math.min(mid.length, 6))}${b}`;
  });

  // 3. Emails
  masked = masked.replace(
    /\b([a-zA-Z0-9._%+-]{1,2})[a-zA-Z0-9._%+-]*@([a-zA-Z0-9.-]+\.[a-zA-Z]{2,})\b/g,
    (_, prefix, domain) => {
      redactionCount += 1;
      return `${prefix}***@${domain}`;
    }
  );

  // 4. Phone numbers (+1 555-234-5678 or (555) 234-5678)
  masked = masked.replace(
    /(\+?\d{1,2}\s?)?\(?\d{3}\)?[-.\s]\d{3}[-.\s](\d{4})/g,
    (_, _cc, last4) => {
      redactionCount += 1;
      return `(***) ***-${last4}`;
    }
  );

  return {
    maskedText: masked,
    piiDetected: redactionCount > 0,
    redactionCount,
  };
}
