import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { ok, unauthorized, serverError } from "@/lib/api-response";

export async function GET(req: NextRequest) {
  const session = await getSessionUser(req);
  if (!session) return unauthorized();
  try {
    // Run both queries in parallel: fetch notifications (with only the fields
    // the frontend actually uses) and count unread rows separately so we don't
    // have to load all rows just for the badge count.
    const [notifications, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where: { userId: session.userId },
        orderBy: { createdAt: "desc" },
        take: 50,
        select: {
          id: true,
          type: true,
          title: true,
          message: true,
          isRead: true,
          createdAt: true,
          link: true,
          projectId: true,
        },
      }),
      prisma.notification.count({
        where: { userId: session.userId, isRead: false },
      }),
    ]);
    return ok({ notifications, unreadCount });
  } catch (e) {
    console.error(e);
    return serverError();
  }
}

export async function PATCH(req: NextRequest) {
  const session = await getSessionUser(req);
  if (!session) return unauthorized();
  try {
    const body = await req.json();
    if (body.markAllRead) {
      await prisma.notification.updateMany({
        where: { userId: session.userId, isRead: false },
        data: { isRead: true },
      });
    } else if (body.id) {
      await prisma.notification.update({
        where: { id: body.id },
        data: { isRead: true },
      });
    }
    return ok({ updated: true });
  } catch (e) {
    console.error(e);
    return serverError();
  }
}
