import { redirect } from "next/navigation";
import { isAuthed } from "@/lib/auth";
import LoginForm from "./LoginForm";

export const metadata = { title: "Moreigga Cave — Access" };

export default async function LoginPage() {
  if (await isAuthed()) redirect("/");

  return (
    <div className="auth-wrap">
      <div className="card auth-card">
        <div className="brand-mark" style={{ margin: "0 auto", width: 44, height: 44, borderRadius: 13 }} />
        <div className="auth-logo">MOREIGGA CAVE</div>
        <div className="auth-sub">Survey Operations Console</div>
        <LoginForm />
        <p className="hint" style={{ marginTop: 22 }}>
          Single-operator console. The key is the <code>ADMIN_PASSWORD</code> set on the deployment.
        </p>
      </div>
    </div>
  );
}
