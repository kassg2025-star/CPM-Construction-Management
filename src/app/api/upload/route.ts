import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { created, unauthorized, forbidden, error, serverError } from "@/lib/api-response";
import { uploadFile, STORAGE_BUCKET } from "@/lib/supabase";
import path from "path";

const ALLOWED_TYPES = [
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-excel",
  "text/csv",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
  "application/zip",
];

const MAX_SIZE = 10 * 1024 * 1024; // 10 MB

export async function POST(req: NextRequest) {
  const session = await getSessionUser(req);
  if (!session) return unauthorized();
  if (["VIEWER", "CLIENT"].includes(session.role)) return forbidden();

  try {
    const formData = await req.formData();
    const file = formData.get("file") as File;
    const module = formData.get("module") as string;
    const recordId = formData.get("recordId") as string | null;
    const projectId = formData.get("projectId") as string | null;
    const isPublic = formData.get("isPublic") === "true";

    if (!file) return error("No file provided");
    if (!ALLOWED_TYPES.includes(file.type)) return error("File type not allowed");
    if (file.size > MAX_SIZE) return error("File too large (max 10 MB)");

    // Build storage path: module/projectId/timestamp-filename
    const ext = path.extname(file.name);
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const storagePath = [
      module || "general",
      projectId || "global",
      `${Date.now()}-${safeName}`,
    ].join("/");

    const buffer = Buffer.from(await file.arrayBuffer());
    const { storagePath: savedPath, storageUrl } = await uploadFile(
      buffer,
      storagePath,
      file.type,
      isPublic
    );

    // Save metadata to PostgreSQL
    const attachment = await prisma.fileAttachment.create({
      data: {
        projectId:   projectId || null,
        fileName:    file.name,
        fileType:    file.type,
        fileSize:    file.size,
        storagePath: savedPath,
        storageUrl:  storageUrl,
        bucket:      STORAGE_BUCKET,
        module:      module || null,
        recordId:    recordId || null,
        uploadedById: session.userId,
        isPublic,
      },
    });

    return created({
      id:          attachment.id,
      fileName:    attachment.fileName,
      storagePath: attachment.storagePath,
      storageUrl:  attachment.storageUrl,
      fileSize:    attachment.fileSize,
      fileType:    attachment.fileType,
    });
  } catch (e) {
    console.error("Upload error:", e);
    return serverError();
  }
}
