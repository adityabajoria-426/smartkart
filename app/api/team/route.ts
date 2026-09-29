import { identityFromHeaders } from "@/db/identity";
import { errorResponse, response, sameOrigin } from "@/db/context";
import { prepareStore, adminEmails } from "@/db/store";
import {
  resolveMember,
  requireAdministrator,
  memberDirectory,
  changeStaffRole,
  StoreError,
} from "@/db/foundation";
import { z } from "zod";
const schema = z.object({
  id: z.string().min(1).max(200),
  role: z.enum(["member", "staff"]),
});
async function access(h: Headers) {
  const db = await prepareStore();
  const member = await resolveMember(
    db,
    await identityFromHeaders(h),
    adminEmails(),
  );
  requireAdministrator(member);
  return { db, member };
}
export async function GET(req: Request) {
  try {
    const { db } = await access(req.headers);
    return response({ members: await memberDirectory(db, true) });
  } catch (e) {
    return errorResponse(e);
  }
}
export async function POST(req: Request) {
  try {
    sameOrigin(req);
    const { db, member } = await access(req.headers);
    const body = schema.safeParse(await req.json().catch(() => null));
    if (!body.success)
      throw new StoreError(400, "Choose a valid member and role.");
    await changeStaffRole(db, member, body.data.id, body.data.role);
    return response({ members: await memberDirectory(db, true) });
  } catch (e) {
    return errorResponse(e);
  }
}
