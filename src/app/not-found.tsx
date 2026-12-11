import Link from "next/link";

export default function NotFound() {
  return (
    <div className="auth-wrap">
      <div className="card auth-card" style={{ textAlign: "center" }}>
        <div className="eyebrow">Signal 404</div>
        <div className="auth-logo" style={{ marginTop: 8 }}>VOID</div>
        <p className="page-sub" style={{ marginTop: 10 }}>
          That corridor does not exist in the cave.
        </p>
        <Link className="btn btn-primary" href="/" style={{ marginTop: 20 }}>
          Return to command center
        </Link>
      </div>
    </div>
  );
}
