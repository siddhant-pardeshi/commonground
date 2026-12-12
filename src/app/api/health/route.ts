import { NextRequest } from "next/server";
import { readAiConfig } from "@/server/ai";

/**
 * GET /api/health
 * Says the server is up and whether AI structuring is switched on. Reading a
 * request header keeps this route dynamic, so the answer describes the server
 * that is actually running rather than the one that was built.
 */
export async function GET(request: NextRequest) {
  void request.headers.get("user-agent");
  const ai = readAiConfig();
  return Response.json(
    {
      ok: true,
      app: "CommonGround",
      storage: "device-only",
      ai: { configured: ai.configured, reason: ai.reason, model: ai.configured ? ai.model : null },
      time: new Date().toISOString(),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
