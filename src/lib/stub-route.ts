/**
 * Returns a 501 Not Implemented response for routes not yet migrated.
 * Replace this with real implementation in future phases.
 */
import { NextResponse } from "next/server";

export function notImplemented(module = "Module") {
  return NextResponse.json(
    { success: false, error: `${module} not yet implemented in this phase` },
    { status: 501 }
  );
}
