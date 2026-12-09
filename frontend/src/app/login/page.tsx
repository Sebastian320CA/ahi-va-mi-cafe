"use client";

import { useState } from "react";
import { IconBean } from "@/components/icons";
import { Button, ErrorBox, inputCls } from "@/components/ui";
import { api } from "@/services/api";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api.post("/auth/login", { email, password });
      window.location.href = "/resumen";
    } catch (err) {
      setError(err instanceof Error ? err.message : "No fue posible iniciar sesión");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-5 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-10 text-center">
          <IconBean className="mx-auto mb-5 h-12 w-12" />
          <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">Ahí va mi café</h1>
          <p className="mt-3 text-lg text-muted">Sigue tu café desde la finca hasta el puerto.</p>
        </div>
        <form onSubmit={submit} className="space-y-3">
          {error ? <ErrorBox message={error} /> : null}
          <input
            type="email"
            required
            autoComplete="username"
            placeholder="Correo"
            aria-label="Correo"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={inputCls}
          />
          <input
            type="password"
            required
            autoComplete="current-password"
            placeholder="Contraseña"
            aria-label="Contraseña"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={inputCls}
          />
          <Button type="submit" disabled={busy} className="!mt-5 w-full !py-3 !text-[15px]">
            {busy ? "Ingresando..." : "Ingresar"}
          </Button>
        </form>
        <p className="mt-8 text-center text-xs text-subtle">Entorno de demostración con datos sintéticos.</p>
      </div>
    </main>
  );
}
