import { getDbClient } from "./db";
import { readSources, type Lookup } from "./search";
import { DataFailure, reportFailure } from "./server-failure";

// The study action is already reserved by the route. A model retry must
// reuse this lookup, never spend a second search credit.
export async function lookupWeb(question: string): Promise<Lookup> {
  const key = process.env.TAVILY_API_KEY?.trim();
  if (!key) return { reason: "unavailable" };
  if (question.length < 3 || question.length > 300) return { reason: "length" };
  try {
    const { data, error } = await getDbClient().rpc("reserve_search", {});
    if (error) throw new DataFailure("Search budget", error.code);
    if (data !== true) return { reason: "limit" };
    const sources = await searchWeb(question, key);
    return sources.length ? { sources } : { reason: "no_match" };
  } catch (error) {
    reportFailure("web lookup", error, "Search unavailable.");
    return { reason: "unavailable" };
  }
}

export async function searchWeb(topic: string, key: string) {
  // Never send the document, prior messages or user identifiers to search.
  const response = await fetch("https://api.tavily.com/search", {
    method: "POST", cache: "no-store", signal: AbortSignal.timeout(9000), redirect: "error",
    headers: { Authorization: "Bearer " + key, "content-type": "application/json" },
    body: JSON.stringify({
      query: topic, search_depth: "basic", max_results: 5, auto_parameters: false,
      include_answer: false, include_raw_content: false, safe_search: true,
    }),
  });
  if (!response.ok) {
    console.error(JSON.stringify({ service: "tavily", status: response.status }));
    throw new Error("Search failed");
  }
  return readSources(await response.json());
}
