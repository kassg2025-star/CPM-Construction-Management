import { NextRequest } from "next/server";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { prisma } from "./prisma";

const JWT_SECRET = process.env.NEXTAUTH_SECRET || "fallback-secret";
const JWT_EXPIRES = "7d";

export type UserRole =
  | "SUPER_ADMIN"
  | "PROJECT_MANAGER"
  | "SITE_ENGINEER"
  | "PLANNING_ENGINEER"
  | "QUANTITY_SURVEYOR"
  | "QAQC_ENGINEER"
  | "HSE_OFFICER"
  | "PROCUREMENT_OFFICER"
  | "STOREKEEPER"
  | "ACCOUNTANT"
  | "CONSULTANT"
  | "CLIENT"
  | "VIEWER";

export interface JWTPayload {
  userId: string;
  email: string;
  role: string;
  name: string;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(
  password: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function signToken(payload: JWTPayload): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES });
}

export function verifyToken(token: string): JWTPayload | null {
  try {
    return jwt.verify(token, JWT_SECRET) as JWTPayload;
  } catch {
    return null;
  }
}

export async function getSessionUser(
  req: NextRequest
): Promise<JWTPayload | null> {
  const token =
    req.cookies.get("cpm_token")?.value ||
    req.headers.get("authorization")?.replace("Bearer ", "");
  if (!token) return null;
  return verifyToken(token);
}

export const ADMIN_ROLES: string[] = [
  "SUPER_ADMIN",
  "PROJECT_MANAGER",
  "SITE_ENGINEER",
  "PLANNING_ENGINEER",
  "QUANTITY_SURVEYOR",
  "QAQC_ENGINEER",
  "HSE_OFFICER",
  "PROCUREMENT_OFFICER",
  "STOREKEEPER",
  "ACCOUNTANT",
];

export const VIEWER_ROLES: string[] = ["CONSULTANT", "CLIENT", "VIEWER"];

export async function createAuditLog(
  userId: string,
  action: string,
  module: string,
  recordId?: string,
  oldValue?: unknown,
  newValue?: unknown,
  projectId?: string
) {
  try {
    await prisma.auditLog.create({
      data: {
        userId,
        projectId,
        action,
        module,
        recordId,
        oldValue: oldValue ? (oldValue as object) : undefined,
        newValue: newValue ? (newValue as object) : undefined,
      },
    });
  } catch {
    // Non-blocking
  }
}
