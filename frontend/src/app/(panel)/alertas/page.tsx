"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { IconChevronLeft } from "@/components/icons";
import { Badge, Route, Button, Card, Empty, ErrorBox, FinePrint, inputCls, List, ListRow, Loading, Notice, PageHeader, toneFor } from "@/components/ui";
import { api, documentUrl } from "@/services/api";
import { ALERT_STATUS, CLASSIFICATIONS, kg, pct, REASONS, STATE_LABEL, when } from "@/services/format";
import { useApi } from "@/services/useApi";
import type { Alert } from "@/types/api";

function Compare({ label, out, inn, diff }: { label: string; out: string; inn: string; diff: string }) {
  return (
    <div className="grid grid-cols-[minmax(0,1.1fr)_repeat(3,minmax(0,1fr))] gap-3 border-t border-hairline/70 py-3 text-sm first:border-t-0">
      <div className="text-muted">{label}</div>
      <div>{out}</div>
      <div>{inn}</div>
      <div className="font-medium">{diff}</div>
    </div>
  );
}

function AlertDetail({ id, onResolved }: { id: string; onResolved: () => void }) {
  const { data, error, reload } = useApi<Alert>(`/alerts/${id}`);
  const [classification, setClassification] = useState("");
  const [notes, setNotes] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  if (error) return <ErrorBox message={error} />;
  if (!data) return <Loading />;
  const s = data.shipment;
  const resolve = async () => {
    try {
      await api.post(`/alerts/${id}/resolve`, { classification, notes });
      setMsg(null);
      await reload();
      onResolved();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "No se pudo resolver");
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-sm text-muted">
              Alerta {data.code} · lote {data.lot_code}
            </div>
            <div className="mt-1 text-4xl font-semibold tracking-tight sm:text-5xl">{kg(data.weight_diff_kg)}</div>
            <div className="mt-1 text-muted">{pct(data.discrepancy_pct)} de diferencia</div>
          </div>
          <Badge tone={toneFor(data.status)}>{ALERT_STATUS[data.status]}</Badge>
        </div>
        {s ? (
          <p className="mt-4 text-sm text-muted">
            <Route from={s.origin} to={s.destination} /> · {when(s.dispatched_at)} a {when(s.received_at)}
          </p>
        ) : null}

        {s ? (
          <div className="mt-6 rounded-2xl bg-canvas px-4">
            <div className="grid grid-cols-[minmax(0,1.1fr)_repeat(3,minmax(0,1fr))] gap-3 pt-3 text-xs text-subtle">
              <div />
              <div>Salida</div>
              <div>Llegada</div>
              <div>Diferencia</div>
            </div>
            <Compare label="Peso neto" out={kg(s.dispatched_kg)} inn={kg(s.received_kg)} diff={kg(data.weight_diff_kg)} />
            <Compare label="Sacos" out={String(s.sacks_out ?? "-")} inn={String(s.sacks_in ?? "-")} diff={String(data.sacks_diff ?? "-")} />
            <Compare label="Sello" out={s.seal_out ?? "-"} inn={s.seal_in ?? "-"} diff={data.seal_match === null ? "-" : data.seal_match ? "Coincide" : "No coincide"} />
            <Compare
              label="Estado"
              out={STATE_LABEL[s.coffee_state_out]}
              inn={s.coffee_state_in ? STATE_LABEL[s.coffee_state_in] : "-"}
              diff={data.state_match ? "Igual" : "Distinto, no es pérdida"}
            />
          </div>
        ) : null}
        <FinePrint>
          Motivos: {data.reasons.map((r) => REASONS[r] ?? r).join(", ")}. Umbral de peso {String(data.thresholds.weight_pct)} % (supuesto de demostración).
          Una diferencia de peso no constituye por sí sola evidencia de fraude o robo; la decisión la toma una persona autorizada.
        </FinePrint>
      </Card>

      {(data.documents ?? []).length > 0 ? (
        <Card>
          <h3 className="mb-4 text-xl font-semibold tracking-tight">Evidencias</h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {(data.documents ?? []).map((d) => (
              <a key={d.id} href={documentUrl(d.id)} target="_blank" rel="noreferrer" className="group block">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={documentUrl(d.id)} alt="Evidencia documental" className="h-52 w-full rounded-2xl bg-canvas object-contain transition group-hover:opacity-90" />
                <div className="mt-2 text-xs text-subtle">
                  {d.extracted_fields.document_number ?? "Documento"} · lector {d.provider} · SHA-256 {d.sha256.slice(0, 12)}…
                </div>
              </a>
            ))}
          </div>
        </Card>
      ) : null}

      <Card>
        <h3 className="text-xl font-semibold tracking-tight">Justificación</h3>
        {data.justification_text ? (
          <>
            <p className="mt-3 text-[15px] leading-relaxed">“{data.justification_text}”</p>
            <p className="mt-2 text-sm text-muted">
              {data.justification_by}. Sugerencia automática (no vinculante):{" "}
              {data.suggested_classification ? CLASSIFICATIONS[data.suggested_classification] : "sin sugerencia"}.
            </p>
          </>
        ) : (
          <p className="mt-3 text-sm text-muted">Solicitada por WhatsApp; aún no se ha recibido.</p>
        )}

        <div className="mt-6 border-t border-hairline/70 pt-6">
          {data.status === "resolved" ? (
            data.resolutions.map((r) => (
              <Notice key={r.resolved_at} tone="ok">
                Resuelta como {CLASSIFICATIONS[r.classification]} por {r.resolved_by} el {when(r.resolved_at)}: {r.notes}
              </Notice>
            ))
          ) : (
            <div className="space-y-3">
              <div className="font-medium">Resolver</div>
              {msg ? <ErrorBox message={msg} /> : null}
              <select value={classification} onChange={(e) => setClassification(e.target.value)} className={inputCls}>
                <option value="">Selecciona una clasificación</option>
                {Object.entries(CLASSIFICATIONS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
              <textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Nota de resolución (obligatoria)" className={`${inputCls} h-24 resize-none`} />
              <Button disabled={!classification || notes.trim().length < 5} onClick={resolve}>
                Registrar resolución
              </Button>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}

function AlertsInner() {
  const params = useSearchParams();
  const { data, error, reload } = useApi<Alert[]>("/alerts");
  const [selected, setSelected] = useState<string | null>(params.get("id"));
  const open = data?.filter((a) => a.status !== "resolved").length ?? 0;

  return (
    <>
      <PageHeader
        title="Alertas"
        subtitle={data ? (open > 0 ? `${open} por resolver. Diferencias entre lo que salió y lo que llegó.` : "Todo al día. Diferencias entre lo que salió y lo que llegó.") : undefined}
      />
      {error ? <ErrorBox message={error} /> : null}
      {!data ? (
        <Loading />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[22rem_minmax(0,1fr)]">
          {/* On phones the list and the detail take turns; on desktop they sit side by side. */}
          <div className={selected ? "hidden lg:block" : ""}>
            <Card className="lg:sticky lg:top-20">
              {data.length === 0 ? (
                <Empty>No hay alertas.</Empty>
              ) : (
                <List>
                  {data.map((a) => (
                    <ListRow
                      key={a.id}
                      onClick={() => setSelected(a.id)}
                      active={selected === a.id}
                      title={`${a.code} · ${a.lot_code ?? "-"}`}
                      subtitle={`${kg(a.weight_diff_kg)} (${pct(a.discrepancy_pct)})`}
                      trailing={<Badge tone={toneFor(a.status)}>{ALERT_STATUS[a.status]}</Badge>}
                    />
                  ))}
                </List>
              )}
            </Card>
          </div>
          <div className={selected ? "" : "hidden lg:block"}>
            {selected ? (
              <>
                <button onClick={() => setSelected(null)} className="mb-4 inline-flex items-center gap-0.5 text-sm text-link lg:hidden">
                  <IconChevronLeft className="h-4 w-4" /> Todas las alertas
                </button>
                <AlertDetail key={selected} id={selected} onResolved={reload} />
              </>
            ) : (
              <Card className="flex min-h-64 items-center justify-center">
                <p className="text-muted">Selecciona una alerta para ver las evidencias y resolverla.</p>
              </Card>
            )}
          </div>
        </div>
      )}
    </>
  );
}

export default function AlertsPage() {
  return (
    <Suspense fallback={<Loading />}>
      <AlertsInner />
    </Suspense>
  );
}
