import Link from "next/link";
import { requireAuth } from "@/lib/auth";
import { logout } from "@/app/actions";
import Nav from "@/components/Nav";
import Clock from "@/components/Clock";
import AutoRefresh from "@/components/AutoRefresh";

export default async function HubLayout({ children }: { children: React.ReactNode }) {
  await requireAuth();
  return (
    <div className="shell">
      <aside className="rail">
        <Link href="/" className="brand" aria-label="Moreigga Cave">
          <span className="brand-mark" aria-hidden />
          <span>
            <span className="brand-name">MOREIGGA CAVE</span>
            <span className="brand-sub">Survey Operations</span>
          </span>
        </Link>
        <Nav />
        <div className="rail-foot">
          <Clock />
          <span className="dim" style={{ letterSpacing: "0.08em" }}>CAVE // NODE-01</span>
          <form action={logout}>
            <button className="btn btn-ghost btn-xs" type="submit" style={{ width: "100%" }}>
              Lock console
            </button>
          </form>
        </div>
      </aside>
      <main className="main">
        {children}
        <footer className="footer-note">
          <span>Moreigga Cave · Survey Operations Console</span>
          <span>All figures derive from recorded events · no synthetic activity</span>
        </footer>
      </main>
      <AutoRefresh seconds={45} />
    </div>
  );
}
