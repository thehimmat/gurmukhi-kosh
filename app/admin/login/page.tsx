import type { Metadata } from "next";
import { pageTitle } from "@/lib/site";
import { safeNext } from "@/lib/curator";
import { login } from "./actions";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: pageTitle("Curator sign-in"),
  robots: { index: false, follow: false },
};

type Props = { searchParams: Promise<{ next?: string; error?: string }> };

// Enter the admin key once; the cookies keep this browser in curator mode (lib/curator.ts).
export default async function LoginPage({ searchParams }: Props) {
  const { next, error } = await searchParams;
  return (
    <main style={{ maxWidth: "26rem", margin: "4rem auto", fontFamily: '"Inter", sans-serif' }}>
      <h1 style={{ fontSize: "1.3rem", marginBottom: "1rem" }}>Curator sign-in</h1>
      <form action={login} style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
        <input type="hidden" name="next" value={safeNext(next)} />
        <label htmlFor="key">Admin key</label>
        <input id="key" name="key" type="password" autoComplete="current-password" autoFocus required style={{ padding: "0.5rem", fontSize: "1rem" }} />
        {error && <p role="alert" style={{ color: "#a33", margin: 0 }}>That key was not accepted.</p>}
        <button type="submit" style={{ padding: "0.5rem", fontSize: "1rem", cursor: "pointer" }}>Sign in</button>
      </form>
      <p style={{ color: "var(--text-secondary)", fontSize: "0.85rem", marginTop: "1rem" }}>
        Stays signed in on this browser for 90 days. <a href="/admin/logout">Sign out</a>.
      </p>
    </main>
  );
}
