"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { IconSend } from "@/components/icons";
import { Badge, Card, ErrorBox, inputCls, Notice, PageHeader, Segmented } from "@/components/ui";
import { api } from "@/services/api";
import { when } from "@/services/format";
import type { ConversationItem } from "@/types/api";

type Contact = { phone: string; name: string; roles: string[] };
type Mode = "text" | "audio" | "image" | "location";

const NEW_NUMBER = "573001110101";

const ROLE_ES: Record<string, string> = {
  admin: "administración",
  exporter: "exportador",
  compliance_officer: "cumplimiento",
  collection_center_operator: "centro de acopio",
  transporter: "transportador",
  mill_operator: "trilladora",
  port_operator: "puerto",
  producer: "caficultor",
};
const roles = (r: string[]) => r.map((x) => ROLE_ES[x] ?? x).join(", ");
const IN_TYPE: Record<string, string> = { text: "texto", audio: "nota de voz", image: "foto", location: "ubicación" };

export default function SimulatorPage() {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [docs, setDocs] = useState<string[]>([]);
  const [phone, setPhone] = useState(NEW_NUMBER);
  const [mode, setMode] = useState<Mode>("text");
  const [text, setText] = useState("");
  const [doc, setDoc] = useState("");
  const [lat, setLat] = useState("1.8521");
  const [lon, setLon] = useState("-76.0512");
  const [late, setLate] = useState(false);
  const [conv, setConv] = useState<ConversationItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const scroller = useRef<HTMLDivElement>(null);

  const refresh = useCallback(async () => {
    setConv(await api.get<ConversationItem[]>(`/dev/simulator/conversation?phone=${phone}`));
  }, [phone]);

  useEffect(() => {
    api.get<Contact[]>("/dev/simulator/contacts").then(setContacts).catch((e) => setError(String(e.message)));
    api.get<string[]>("/dev/simulator/documents").then((d) => {
      setDocs(d);
      setDoc(d[0] ?? "");
    });
  }, []);
  useEffect(() => {
    void refresh();
    const t = setInterval(() => void refresh(), 1500);
    return () => clearInterval(t);
  }, [refresh]);
  useEffect(() => {
    // Scroll only the chat pane, not the whole page.
    const el = scroller.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [conv.length]);

  const send = async () => {
    const f = new FormData();
    f.set("phone", phone);
    f.set("type", mode);
    if (mode === "text") f.set("text", text);
    if (mode === "audio") f.set("transcript", text);
    if (mode === "image") f.set("sample_document", doc);
    if (mode === "location") {
      f.set("latitude", lat);
      f.set("longitude", lon);
    }
    if (late) f.set("timestamp", String(Math.floor(Date.now() / 1000) - 3 * 3600));
    try {
      await api.form("/dev/simulator/messages", f);
      setText("");
      setError(null);
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error");
    }
  };
  const redeliver = async (id: string) => {
    await api.post(`/dev/simulator/redeliver/${encodeURIComponent(id)}`);
    await refresh();
  };

  const known = contacts.find((c) => c.phone === phone);
  const canSend = !((mode === "text" || mode === "audio") && !text);
  const pill = "rounded-full border border-hairline bg-surface px-4 py-2.5 text-[15px] outline-none focus:border-accent";

  return (
    <>
      <PageHeader title="Simulador" subtitle="Prueba conversaciones de WhatsApp sin conectar Meta. Usa el mismo webhook firmado, worker y servicios." />
      <Notice tone="warn">
        Integración simulada. Las notas de voz usan una transcripción simulada y las fotos usan documentos sintéticos, salvo que se configuren las
        credenciales de Azure.
      </Notice>
      {error ? <ErrorBox message={error} /> : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[20rem_minmax(0,1fr)]">
        <Card className="h-fit">
          <h2 className="text-lg font-semibold tracking-tight">Quién escribe</h2>
          <select value={phone} onChange={(e) => setPhone(e.target.value)} className={`${inputCls} mt-4`}>
            {!contacts.some((c) => c.phone === NEW_NUMBER) ? <option value={NEW_NUMBER}>{NEW_NUMBER} (no registrado)</option> : null}
            {contacts.map((c) => (
              <option key={c.phone + c.name} value={c.phone}>
                {c.name} ({roles(c.roles)})
              </option>
            ))}
          </select>
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))}
            inputMode="numeric"
            aria-label="Número"
            className={`${inputCls} mt-2`}
          />
          <p className="mt-2 text-sm text-muted">{known ? `${known.name}: ${roles(known.roles)}` : "Número sin usuarios registrados"}</p>
          <label className="mt-5 flex items-center justify-between gap-3 border-t border-hairline/70 pt-4 text-sm">
            <span>
              Mensaje tardío
              <span className="block text-xs text-subtle">Fechado 3 h antes</span>
            </span>
            <input type="checkbox" checked={late} onChange={(e) => setLate(e.target.checked)} className="h-5 w-5 accent-accent" />
          </label>
        </Card>

        <div className="flex h-[75vh] min-h-[480px] flex-col overflow-hidden rounded-3xl bg-surface shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
          <div className="border-b border-hairline/70 px-5 py-3 text-center">
            <div className="text-sm font-semibold">{known?.name ?? phone}</div>
            <div className="text-xs text-subtle">WhatsApp simulado</div>
          </div>

          <div ref={scroller} className="flex-1 space-y-3 overflow-y-auto px-4 py-5 sm:px-6">
            {conv.length === 0 ? <p className="pt-10 text-center text-sm text-subtle">Escribe “Hola” para empezar.</p> : null}
            {conv.map((m) => {
              const mine = m.direction === "in";
              return (
                <div key={m.id} className={`flex flex-col ${mine ? "items-end" : "items-start"}`}>
                  <div
                    className={`max-w-[85%] whitespace-pre-wrap rounded-[20px] px-4 py-2.5 text-[15px] leading-snug sm:max-w-[70%] ${
                      mine ? "rounded-br-md bg-accent text-white" : "rounded-bl-md bg-[#e9e9eb] text-ink"
                    }`}
                  >
                    {m.text ?? `(${m.type})`}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-2 px-2 text-[11px] text-subtle">
                    {when(m.at)} · {mine ? IN_TYPE[m.type] ?? m.type : m.type.startsWith("notification") ? "notificación" : "respuesta"}
                    {m.status !== "processed" && m.status !== "sent" ? <Badge tone={m.status === "failed" ? "risk" : "warn"}>{m.status}</Badge> : null}
                    {m.is_late ? <Badge tone="warn">tardío</Badge> : null}
                    {mine ? (
                      <button className="text-link hover:underline" onClick={() => redeliver(m.id)}>
                        reenviar duplicado
                      </button>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="border-t border-hairline/70 bg-canvas/60 p-3 sm:p-4">
            <div className="mb-3 overflow-x-auto">
              <Segmented<Mode>
                value={mode}
                onChange={setMode}
                options={[
                  { value: "text", label: "Texto" },
                  { value: "audio", label: "Voz" },
                  { value: "image", label: "Foto" },
                  { value: "location", label: "Ubicación" },
                ]}
              />
            </div>
            <form
              className="flex items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (canSend) void send();
              }}
            >
              {mode === "text" || mode === "audio" ? (
                <input
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder={mode === "audio" ? "Transcripción simulada de la nota de voz" : "Mensaje"}
                  className={`${pill} min-w-0 flex-1`}
                />
              ) : null}
              {mode === "image" ? (
                <select value={doc} onChange={(e) => setDoc(e.target.value)} aria-label="Documento" className={`${pill} min-w-0 flex-1`}>
                  {docs.map((d) => (
                    <option key={d}>{d}</option>
                  ))}
                </select>
              ) : null}
              {mode === "location" ? (
                <>
                  <input value={lat} onChange={(e) => setLat(e.target.value)} aria-label="Latitud" className={`${pill} w-0 min-w-0 flex-1`} />
                  <input value={lon} onChange={(e) => setLon(e.target.value)} aria-label="Longitud" className={`${pill} w-0 min-w-0 flex-1`} />
                </>
              ) : null}
              <button
                type="submit"
                disabled={!canSend}
                aria-label="Enviar"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent text-white transition hover:bg-accent-hover disabled:opacity-30"
              >
                <IconSend className="h-5 w-5" />
              </button>
            </form>
          </div>
        </div>
      </div>
    </>
  );
}
