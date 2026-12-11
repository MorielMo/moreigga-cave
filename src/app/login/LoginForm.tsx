"use client";

import { useActionState } from "react";
import { login } from "@/app/actions";

export default function LoginForm() {
  const [state, formAction, pending] = useActionState(login, null as { error?: string } | null);

  return (
    <form action={formAction} style={{ marginTop: 26 }}>
      <div className="field">
        <span>Operator key</span>
        <input
          type="password"
          name="password"
          autoComplete="current-password"
          placeholder="••••••••••••"
          required
          autoFocus
        />
      </div>
      {state?.error ? <p className="error">{state.error}</p> : null}
      <button
        className="btn btn-primary"
        type="submit"
        disabled={pending}
        style={{ width: "100%", marginTop: 16, padding: "11px 14px" }}
      >
        {pending ? "Opening cave…" : "Enter the cave"}
      </button>
    </form>
  );
}
