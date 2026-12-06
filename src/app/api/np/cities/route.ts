import { NextResponse, type NextRequest } from "next/server";
import { shipping } from "@/lib/shipping";

export async function GET(request: NextRequest) {
  const q = (request.nextUrl.searchParams.get("q") ?? "").slice(0, 60);
  const cities = await shipping().searchCities(q);
  return NextResponse.json({ cities });
}
