"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ADMIN_COOKIE, CURATOR_MARKER, adminCookieOptions, curatorMarkerOptions, isCurator, safeNext } from "@/lib/curator";

/** Check the key once, set the curator cookies, and go on to `next`. A wrong key returns to the form. */
export async function login(formData: FormData): Promise<void> {
  const key = formData.get("key");
  const next = safeNext(formData.get("next"));
  if (typeof key !== "string" || !isCurator(key)) redirect(`/admin/login?error=1&next=${encodeURIComponent(next)}`);
  const jar = await cookies();
  jar.set(ADMIN_COOKIE, key, adminCookieOptions());
  jar.set(CURATOR_MARKER, "1", curatorMarkerOptions());
  redirect(next);
}
