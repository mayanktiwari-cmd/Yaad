// Original demo text written for Yaad (no copyrighted book excerpts).
export const DEMO_MATERIAL = {
  title: "[Demo] Memory & Spaced Review",
  language: "en-IN" as const,
  sourceType: "image" as const,
  extractedText: [
    "Active recall means closing the book and pulling an idea straight from memory instead of rereading highlighted lines.",
    "Testing yourself feels harder than passive reading, yet that effort strengthens the memory trace and slows forgetting.",
    "Spaced repetition schedules reviews right before you are likely to forget: a short gap first, then wider gaps of 3, 7, 14, and 30 days.",
    "Interleaving mixes related problems inside one study session so your brain learns to choose the right method instead of running on autopilot.",
  ].join("\n\n"),
};

export const DEMO_PAST_MATERIAL = {
  title: "[Demo] Practice Habits (Earlier Reading)",
  language: "en-IN" as const,
  sourceType: "image" as const,
  extractedText: [
    "Short daily practice beats one long cramming session before an exam because sleep consolidates what you retrieved earlier.",
    "When you make an error during practice and immediately check the correction, future recall improves dramatically.",
  ].join("\n\n"),
};

export const DEMO_PAST_IDEA = {
  title: "Sleep consolidates daily practice",
  explanation: "Short daily sessions with sleep in between retain far more than cramming overnight.",
  sourceQuote:
    "Short daily practice beats one long cramming session before an exam because sleep consolidates what you retrieved earlier.",
};
