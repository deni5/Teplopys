import { NextResponse, type NextRequest } from "next/server";
import { shipping } from "@/lib/shipping";

export async function GET(request: NextRequest) {
  const cityRef = request.nextUrl.searchParams.get("city") ?? "";
  const q = (request.nextUrl.searchParams.get("q") ?? "").slice(0, 60);
  if (!cityRef || cityRef.length > 64) return NextResponse.json({ warehouses: [] });
  const warehouses = await shipping().listWarehouses(cityRef, q);
  return NextResponse.json({ warehouses });
}
