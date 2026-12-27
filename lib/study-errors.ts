// Only these public messages may replace a generic client error on a 5xx.
export const studyErrors = {
  setup: "The study service isn’t configured. The site owner needs to check the Sarvam key.",
  credits: "The study service is out of credits. Try again after the site owner tops up.",
  busy: "Sarvam is busy. Wait a moment and try again.",
  timeout: "Sarvam took too long to respond. Please try again.",
  format: "The study service returned an incomplete response. Please try again.",
  truncated: "The reply was cut short. Try asking about one section at a time.",
  filtered: "Sarvam couldn’t answer this request. Try a different question.",
  answer: "Yaad couldn’t finish the answer. Try a shorter question or select a passage.",
  history: "Couldn’t save this conversation. Reload the reading before retrying.",
  unavailable: "The study service is unavailable. Please try again in a moment.",
} as const;
