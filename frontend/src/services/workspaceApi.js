
const API_URL = (
  import.meta.env.VITE_API_URL ||
  "http://127.0.0.1:8000"
).replace(/\/+$/, "");

export async function request(path, method = "GET", body) {
  const options = { method };

  if (body !== undefined) {
    options.headers = {
      "Content-Type": "application/json"
    };
    options.body = JSON.stringify(body);
  }

  const response = await fetch(
    `${API_URL}${path}`,
    options
  );

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const detail = data?.detail;

    const message = Array.isArray(detail)
      ? detail.map(item =>
          `${item.loc?.join(".")}: ${item.msg}`
        ).join("; ")
      : typeof detail === "string"
        ? detail
        : `Request failed (${response.status})`;

    throw new Error(message);
  }

  return data;
}

export async function getAllMemories() {
  const limit = 100;
  const memories = [];

  for (let offset = 0; ; offset += limit) {
    const page = await request(
      `/api/memories?limit=${limit}&offset=${offset}`
    );

    memories.push(...page);

    if (page.length < limit) break;
  }

  return memories;
}

export const getSources = () =>
  request("/api/sources");

export const getDecisions = () =>
  request("/api/provenance/decisions");

export const getMemoryProvenance = id =>
  request(`/api/provenance/${id}`);

export const previewMemory = data =>
  request("/api/ingest/preview", "POST", data);

export const addMemory = data =>
  request("/api/memories", "POST", data);

export const createSource = data =>
  request("/api/sources", "POST", data);

export const processMemories = () =>
  request("/api/resolution/process", "POST");

export const semanticSearch = data =>
  request("/api/search", "POST", data);

export function formatDate(value) {
  if (!value) return "—";

  // Our backend stores timezone-naive timestamps in UTC.
  const raw = String(value);

  const date = new Date(
    /(?:Z|[+-]\d{2}:\d{2})$/i.test(raw)
      ? raw
      : `${raw}Z`
  );

  return Number.isNaN(date.getTime())
    ? raw
    : date.toLocaleString("en-IN");
}

export function confidenceText(value) {
  return value == null
    ? "Not evaluated"
    : `${Math.round(value * 100)}%`;
}
export const getConflicts = () =>
  request("/api/resolution/conflicts");

export const updateSourceReliability = (id, reliability) =>
  request(
    `/api/sources/${id}/reliability`,
    "PATCH",
    { reliability }
  );

export const getTimeline = params =>
  request(
    `/api/temporal/timeline?${new URLSearchParams(params)}`
  );

export const queryTemporal = params =>
  request(
    `/api/temporal/query?${new URLSearchParams(params)}`
  );

  export const askAssistant = data =>
  request(
    "/api/assistant/ask",
    "POST",
    data
  );


  export const runBenchmarks = () =>
  request(
    "/api/benchmarks/run",
    "POST"
  );

export const getLatestBenchmark = () =>
  request("/api/benchmarks/latest");