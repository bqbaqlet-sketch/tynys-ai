import { handleAnalysis } from "@/lib/analyze-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export function POST(request: Request) {
  return handleAnalysis(request, process.env.GEMINI_API_KEY);
}
