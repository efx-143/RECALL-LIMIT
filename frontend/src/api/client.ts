import type {
  ClientCase,
  ForceFlashResponse,
  HealthResponse,
  InterrogateResponse,
  SceneId,
  SuspectId,
  VerdictResponse,
} from "../types/case";

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
    this.name = "ApiError";
  }
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      if (body?.detail) {
        detail = typeof body.detail === "string" ? body.detail : JSON.stringify(body.detail);
      }
    } catch {
      // ignore non-JSON error body
    }
    throw new ApiError(res.status, detail);
  }
  return (await res.json()) as T;
}

export const api = {
  health: () => requestJson<HealthResponse>("/api/health"),

  generateCase: () => requestJson<ClientCase>("/api/generate-case", { method: "POST" }),

  startDemoCase: () => requestJson<ClientCase>("/api/demo-case", { method: "POST" }),

  getCase: (caseId: string) => requestJson<ClientCase>(`/api/case/${encodeURIComponent(caseId)}`),

  pinHotspot: (caseId: string, sceneId: SceneId, hotspotId: string) =>
    requestJson<ClientCase>("/api/pin-hotspot", {
      method: "POST",
      body: JSON.stringify({ case_id: caseId, scene_id: sceneId, hotspot_id: hotspotId }),
    }),

  forceFlash: (caseId: string, sceneId: SceneId) =>
    requestJson<ForceFlashResponse>("/api/force-flash", {
      method: "POST",
      body: JSON.stringify({ case_id: caseId, scene_id: sceneId }),
    }),

  interrogate: (caseId: string, suspectId: SuspectId, question: string) =>
    requestJson<InterrogateResponse>("/api/interrogate", {
      method: "POST",
      body: JSON.stringify({ case_id: caseId, suspect_id: suspectId, question }),
    }),

  evaluateDeduction: (payload: {
    case_id: string;
    mastermind: string;
    other_victims_reason: string;
    scapegoat_role: string;
    reveal_truth?: boolean;
  }) =>
    requestJson<VerdictResponse>("/api/evaluate-deduction", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};
