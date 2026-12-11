"use client";

export default function HubError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="card card-pad" style={{ marginTop: 40, maxWidth: 720 }}>
      <div className="pill red">Signal lost</div>
      <h1 className="page-title" style={{ fontSize: 26, marginTop: 14 }}>
        The console hit an error
      </h1>
      <p className="page-sub" style={{ marginTop: 8 }}>
        {error.message || "Unknown failure."} If this is a fresh deployment, confirm the database
        schema was pushed and the environment variables are set.
      </p>
      <button className="btn btn-primary" onClick={reset} style={{ marginTop: 18 }}>
        Retry link
      </button>
    </div>
  );
}
