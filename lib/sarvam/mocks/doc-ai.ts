import type { DocLanguage } from "../doc-ai";

// Development-only sample responses used when MOCK_AI=true (never in production).
export const MOCK_DOC_AI_TEXT: Record<DocLanguage, string> = {
  "en-IN":
    "Active recall means testing yourself on what you just read instead of rereading the page. Each time you pull a fact from memory, the link gets stronger and lasts longer.",
  "hi-IN":
    "सक्रिय स्मरण का अर्थ है कि पढ़े हुए पृष्ठ को दोबारा पढ़ने के बजाय खुद से प्रश्न पूछना। हर बार जब आप स्मृति से कोई तथ्य निकालते हैं, तो वह अधिक समय तक याद रहता है।",
};
