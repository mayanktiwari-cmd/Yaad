import { readSources } from "./search";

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
