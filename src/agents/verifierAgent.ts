import {
  LostFoundItem,
  MatchRecord,
  VerificationQuestion,
} from "@/lib/types";
import { getGeminiClient, getGeminiModelName } from "./geminiClient";

function extractKeywordsFromText(text: string): string[] {
  const stop = new Set([
    "the",
    "and",
    "with",
    "inside",
    "there",
    "this",
    "that",
    "has",
    "have",
    "was",
    "tiny",
    "small",
    "near",
    "under",
    "behind",
    "written",
    "tucked",
    "found",
    "item",
    "back",
    "front",
    "side",
    "plus",
    "sticker",
    "patch",
    "card",
    "case",
    "bottle",
    "wallet",
    "earbud",
    "earbuds",
  ]);
  return Array.from(
    new Set(
      text
        .toLowerCase()
        .replace(/[^a-z0-9.-]+/g, " ")
        .split(/\s+/)
        .filter((w) => w.length >= 2 && !stop.has(w))
    )
  ).slice(0, 8);
}

export async function generateVerificationQuestions(
  lostItem: LostFoundItem,
  foundItem: LostFoundItem
): Promise<{
  questions: VerificationQuestion[];
  agentSummary: string;
  agentDetail: string;
  durationMs: number;
}> {
  const start = Date.now();
  const privateProof = foundItem.privateProofDetail?.trim() || "";

  // Use Gemini when API key is configured
  const client = getGeminiClient();
  if (client && privateProof) {
    try {
      const prompt = `You are VerifierAgent in "The Lost & Found Detective".
Generate 2 or 3 concise ownership verification challenge questions for a claimant trying to claim Found Item "${foundItem.title}".
Base the questions primarily on the HIDDEN PRIVATE PROOF DETAIL (never reveal the answer inside the question!) and secondary unique marks.
Hidden Private Proof Detail: "${privateProof}"
Public Unique Marks: ${foundItem.attributes.uniqueMarks.join(", ")}
Masked OCR: ${foundItem.attributes.ocrMasked ?? "None"}

Return ONLY valid JSON array of 2-3 objects:
[
  {
    "id": "q-1",
    "question": "Targeted challenge question without giving away the answer",
    "hint": "Short category hint like 'Interior lid detail'",
    "expectedKeywords": ["3 to 6 lowercase single-word keywords that indicate a truthful answer"],
    "source": "private_proof"
  }
]`;
      const response = await client.models.generateContent({
        model: getGeminiModelName(),
        contents: prompt,
        config: { responseMimeType: "application/json", temperature: 0.25 },
      });
      const parsed = JSON.parse(response.text?.trim() || "[]");
      if (Array.isArray(parsed) && parsed.length >= 2) {
        const questions: VerificationQuestion[] = parsed.slice(0, 3).map(
          (q, idx) => ({
            id: q.id || `q-${idx + 1}`,
            question: String(q.question),
            hint: String(q.hint || "Hidden proof detail"),
            expectedKeywords: Array.isArray(q.expectedKeywords)
              ? q.expectedKeywords.map((k: string) => String(k).toLowerCase())
              : extractKeywordsFromText(privateProof),
            source:
              q.source === "visual_mark" || q.source === "ocr_context"
                ? q.source
                : "private_proof",
          })
        );
        const durationMs = Math.max(120, Date.now() - start);
        return {
          questions,
          agentSummary: `VerifierAgent generated ${questions.length} anti-fraud challenge questions`,
          agentDetail: `Questions derived from hidden Private Proof Detail on #${foundItem.caseCode} using Gemini.`,
          durationMs,
        };
      }
    } catch (err) {
      console.warn("VerifierAgent Gemini question fallback:", err);
    }
  }

  // Deterministic smart generator for pre-seeded items and custom user submissions
  const questions: VerificationQuestion[] = [];

  if (foundItem.caseCode === "FD-201") {
    questions.push(
      {
        id: "q-1",
        question:
          "What sticker or emblem is placed inside the top lid of the charging case?",
        hint: "Interior lid detail (hidden from public listing)",
        expectedKeywords: ["nasa", "patch", "space", "circular"],
        source: "private_proof",
      },
      {
        id: "q-2",
        question:
          "Describe the difference between the left and right earbud tips inside the case.",
        hint: "Eartip color or material mismatch",
        expectedKeywords: ["mint", "green", "foam", "different", "mismatch"],
        source: "private_proof",
      }
    );
  } else if (foundItem.caseCode === "FD-202") {
    questions.push(
      {
        id: "q-1",
        question:
          "What sticker appears on the transit/metro card tucked behind the student ID?",
        hint: "Card customization inside wallet",
        expectedKeywords: ["shiba", "inu", "dog", "holographic", "metro"],
        source: "private_proof",
      },
      {
        id: "q-2",
        question:
          "There is a small non-card metal item inside the hidden coin flap — what is it and what code is stamped on it?",
        hint: "Hidden pocket contents",
        expectedKeywords: ["key", "brass", "locker", "l-42", "l42", "42"],
        source: "private_proof",
      },
      {
        id: "q-3",
        question:
          "Confirm the last 4 digits of the Student ID or the initial + last name printed on it.",
        hint: "Masked OCR confirmation",
        expectedKeywords: ["0932", "patel", "aarav"],
        source: "ocr_context",
      }
    );
  } else if (foundItem.caseCode === "FD-203") {
    questions.push(
      {
        id: "q-1",
        question:
          "What initials or handwritten marking can be seen underneath the silicone base of the bottle?",
        hint: "Underside marking",
        expectedKeywords: ["e.k", "ek", "elena", "silver", "sharpie"],
        source: "private_proof",
      },
      {
        id: "q-2",
        question:
          "Besides the main astronaut decal, describe the smaller sticker near the upper neck on the back.",
        hint: "Secondary sticker detail",
        expectedKeywords: ["smiley", "smile", "yellow", "face"],
        source: "private_proof",
      }
    );
  } else if (privateProof) {
    // Split custom private proof into clauses for dynamic questions
    const clauses = privateProof
      .split(/,|;|\band\b|\bplus\b/i)
      .map((s) => s.trim())
      .filter((s) => s.length > 5);

    const firstClause = clauses[0] || privateProof;
    const secondClause = clauses[1] || "";

    questions.push({
      id: "q-1",
      question:
        "Describe the hidden or non-public identifying detail inside/underneath this item (e.g., wallpaper, hidden pocket item, writing, or sticker).",
      hint: "Private proof check #1",
      expectedKeywords: extractKeywordsFromText(firstClause),
      source: "private_proof",
    });

    if (secondClause) {
      questions.push({
        id: "q-2",
        question:
          "Is there a secondary hidden mark, tag, code, or accessory included with the item?",
        hint: "Private proof check #2",
        expectedKeywords: extractKeywordsFromText(secondClause),
        source: "private_proof",
      });
    } else {
      questions.push({
        id: "q-2",
        question: `Confirm the exact sub-location or approximate time window when you last had your ${lostItem.attributes.brandModel}.`,
        hint: "Spatiotemporal check",
        expectedKeywords: extractKeywordsFromText(
          `${lostItem.subLocation} ${lostItem.attributes.uniqueMarks.join(" ")}`
        ),
        source: "visual_mark",
      });
    }
  } else {
    questions.push(
      {
        id: "q-1",
        question: `Describe at least one specific scratch, sticker, or personal accessory on your ${foundItem.attributes.brandModel} not shown in the thumbnail.`,
        hint: "Unique mark verification",
        expectedKeywords: extractKeywordsFromText(
          `${lostItem.description} ${foundItem.attributes.uniqueMarks.join(" ")}`
        ),
        source: "visual_mark",
      },
      {
        id: "q-2",
        question: `Where exactly inside ${lostItem.subLocation || "this campus zone"} did you last use or place it?`,
        hint: "Context confirmation",
        expectedKeywords: extractKeywordsFromText(
          `${lostItem.subLocation} ${lostItem.description}`
        ),
        source: "visual_mark",
      }
    );
  }

  return {
    questions,
    agentSummary: `VerifierAgent staged ${questions.length} ownership challenge questions for #${foundItem.caseCode}`,
    agentDetail: privateProof
      ? `Protected hidden Private Proof Detail on #${foundItem.caseCode}; zero secret tokens leaked to UI.`
      : `Generated contextual mark & spatiotemporal challenges.`,
    durationMs: Math.max(110, Date.now() - start + 130),
  };
}

export async function evaluateVerificationAnswers(
  foundItem: LostFoundItem,
  match: MatchRecord,
  questions: VerificationQuestion[],
  answers: { questionId: string; answer: string }[]
): Promise<{
  approved: boolean;
  score: number;
  feedback: string;
  agentSummary: string;
  agentDetail: string;
  durationMs: number;
}> {
  const start = Date.now();
  const privateProof = foundItem.privateProofDetail?.trim() || "";

  // Live Gemini evaluation when API key is set
  const client = getGeminiClient();
  if (client) {
    try {
      const qaPairs = questions.map((q) => ({
        question: q.question,
        expectedKeywords: q.expectedKeywords,
        claimantAnswer:
          answers.find((a) => a.questionId === q.id)?.answer ?? "",
      }));

      const prompt = `You are VerifierAgent evaluating an ownership claim for Found Item "${foundItem.title}" (Match confidence: ${match.compositeScore}%).
Hidden Private Proof Detail (Ground Truth): "${privateProof || "None provided — compare against unique marks: " + foundItem.attributes.uniqueMarks.join(", ")}"

Claimant Q&A:
${JSON.stringify(qaPairs, null, 2)}

Evaluate strictly against fraud/guessing. Accept reasonable synonyms or partial matches when the claimant clearly knows the secret detail.
Return ONLY valid JSON:
{
  "approved": true or false,
  "score": integer 0-100,
  "feedback": "1-2 sentence explanation of why the claim passed or was flagged for manual review"
}`;
      const res = await client.models.generateContent({
        model: getGeminiModelName(),
        contents: prompt,
        config: { responseMimeType: "application/json", temperature: 0.1 },
      });
      const parsed = JSON.parse(res.text?.trim() || "{}");
      if (typeof parsed.approved === "boolean" && typeof parsed.score === "number") {
        const durationMs = Math.max(120, Date.now() - start);
        return {
          approved: parsed.approved,
          score: Math.round(parsed.score),
          feedback: String(parsed.feedback || "Evaluated by VerifierAgent."),
          agentSummary: parsed.approved
            ? `VerifierAgent APPROVED ownership (${Math.round(parsed.score)}%) — releasing Handoff Pass`
            : `VerifierAgent FLAGGED claim (${Math.round(parsed.score)}%) — details did not match hidden proof`,
          agentDetail: String(parsed.feedback || ""),
          durationMs,
        };
      }
    } catch (err) {
      console.warn("VerifierAgent Gemini evaluation fallback:", err);
    }
  }

  // Deterministic keyword & semantic scoring fallback
  let totalScore = 0;
  let matchedQuestions = 0;

  for (const q of questions) {
    const ans = (
      answers.find((a) => a.questionId === q.id)?.answer ?? ""
    )
      .toLowerCase()
      .trim();
    if (!ans || ans.length < 2) continue;

    const hits = q.expectedKeywords.filter((kw) => ans.includes(kw));
    if (hits.length >= 2) {
      totalScore += 100;
      matchedQuestions += 1;
    } else if (hits.length === 1) {
      totalScore += 75;
      matchedQuestions += 1;
    } else {
      totalScore += 0;
    }
  }

  const score = Math.round(totalScore / Math.max(1, questions.length));
  const approved =
    score >= 65 && matchedQuestions >= Math.ceil(questions.length * 0.6);

  const feedback = approved
    ? `Claimant accurately identified ${matchedQuestions}/${questions.length} hidden proof markers (${score}% verification confidence). Ownership verified.`
    : `Only ${matchedQuestions}/${questions.length} hidden proof markers matched (${score}% confidence). Claim flagged for Campus Safety manual inspection to prevent fraud.`;

  return {
    approved,
    score,
    feedback,
    agentSummary: approved
      ? `VerifierAgent APPROVED claim (${score}%) — unlocking Recovery Handoff Pass`
      : `VerifierAgent FLAGGED claim (${score}%) — mismatched private proof details`,
    agentDetail: feedback,
    durationMs: Math.max(140, Date.now() - start + 180),
  };
}
