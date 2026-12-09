"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { Badge, Button, Card, DISCLAIMER, Disclosure, Empty, ErrorBox, FinePrint, inputCls, linkCls, List, ListRow, Loading, Notice, PageHeader, Section, Segmented, Stat, toneFor } from "@/components/ui";
import { api, documentUrl } from "@/services/api";
import { ALERT_STATUS, ASSESSMENT_LABEL, CASE_STATUS, EVENT_LABEL, kg, LOCATION_LABEL, STATE_LABEL, when } from "@/services/format";
import { useApi } from "@/services/useApi";
import type { Dossier, LotSummary } from "@/types/api";

type Decision = "reviewed" | "approved_internal" | "not_approved";

function DossierView({ code }: { code: string }) {
  const { data, error, reload } = useApi<Dossier>(`/due-diligence/${encodeURIComponent(code)}`);
  const [legality, setLegality] = useState("");
  const [decision, setDecision] = useState<Decision>("reviewed");
  const [notes, setNotes] = useState("");
  const [msg, setMsg] = useState<{ tone: "ok" | "risk"; text: string } | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setLegality(data?.case.legality_evidence ?? "");
  }, [data?.case.legality_evidence]);
  if (error) return <ErrorBox message={error} />;
  if (!data) return <Loading />;

  const saveLegality = async () => {
    await api.patch(`/due-diligence/${code}`, { legality_evidence: legality });
    setSaved(true);
    await reload();
  };
  const review = async () => {
    try {
      await api.post(`/due-diligence/${code}/review`, { decision, notes });
      setMsg({ tone: "ok", text: "Revisión registrada." });
      setNotes("");
      await reload();
    } catch (e) {
      setMsg({ tone: "risk", text: e instanceof Error ? e.message : "Error" });
    }
  };

  return (
    <>
      <Card className="mb-6">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={toneFor(data.case.status)}>{CASE_STATUS[data.case.status]}</Badge>
          {data.risk_identified ? <Badge tone="risk">Riesgo identificado en al menos una finca</Badge> : <Badge tone="ok">Sin riesgo identificado</Badge>}
        </div>
        <div className="mt-6 grid grid-cols-2 gap-6 lg:grid-cols-4">
          <Stat label="Pendientes" value={data.missing.length} tone={data.missing.length > 0 ? "warn" : "ok"} hint={data.missing.length ? "Información obligatoria" : "Nada pendiente"} />
          <Stat label="Fincas" value={data.farms.length} />
          <Stat label="Peso inicial" value={kg(data.lot.initial_weight_kg)} hint={STATE_LABEL[data.lot.family[0]?.coffee_state ?? ""]} />
          <Stat label={`Actual · ${data.lot.current_code}`} value={kg(data.lot.current_weight_kg)} hint={STATE_LABEL[data.lot.coffee_state]} />
        </div>
        <FinePrint>
          {data.exporter} · {data.lot.product}. {DISCLAIMER}
        </FinePrint>
      </Card>

      {data.missing.length > 0 ? (
        <Section title="Qué falta">
          <ul className="space-y-3">
            {data.missing.map((m) => (
              <li key={m.rule + m.text} className="flex gap-3 text-[15px]">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-warn" />
                <span>
                  {m.text} <span className="text-xs text-subtle">{m.rule}</span>
                </span>
              </li>
            ))}
          </ul>
          <FinePrint>
            Reglas {data.ruleset.version}: {data.ruleset.status} Referencia: {data.ruleset.reference}. Fecha de corte {data.ruleset.cutoff_date}.
          </FinePrint>
        </Section>
      ) : null}

      <Section title="Fincas de origen">
        <List>
          {data.farms.map((f) => (
            <ListRow
              key={f.id}
              title={f.name}
              subtitle={
                <>
                  {f.producer} · {f.vereda ?? "-"}, {f.municipality ?? "-"} · {kg(f.contributed_kg)}
                  <span className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-subtle">
                    <Badge tone={toneFor(f.location_status)}>{LOCATION_LABEL[f.location_status]}</Badge>
                    {f.location ? `${f.location.coordinates[1].toFixed(5)}, ${f.location.coordinates[0].toFixed(5)}` : "Sin punto"}
                    {f.polygon ? " · con polígono" : " · sin polígono"}
                  </span>
                  {f.assessment?.reasons.length ? <span className="mt-1 block text-xs text-subtle">{f.assessment.reasons.join(" ")}</span> : null}
                </>
              }
              trailing={f.assessment ? <Badge tone={toneFor(f.assessment.result)}>{ASSESSMENT_LABEL[f.assessment.result]}</Badge> : <Badge tone="warn">Sin evaluar</Badge>}
            />
          ))}
        </List>
      </Section>

      <Disclosure title="Compras y recibos" aside={`${data.purchases.length}`}>
        <List>
          {data.purchases.map((p) => (
            <ListRow
              key={p.code}
              title={`${p.producer ?? "-"} · ${p.farm}`}
              subtitle={
                <>
                  {p.code} · {when(p.occurred_at)}
                  {p.document_id ? (
                    <>
                      {" · "}
                      <a className={linkCls} href={documentUrl(p.document_id)} target="_blank" rel="noreferrer">
                        {p.receipt_number ?? "Ver recibo"}
                      </a>
                    </>
                  ) : null}
                </>
              }
              trailing={<span className="font-semibold">{kg(p.net_weight_kg)}</span>}
            />
          ))}
        </List>
        <FinePrint>{data.documents.length} documento(s) de evidencia con hash SHA-256 registrado.</FinePrint>
      </Disclosure>

      <Disclosure title="Historial logístico" aside={`${data.events.length} eventos`}>
        <List>
          {data.events.map((e) => (
            <ListRow
              key={e.id}
              title={`${EVENT_LABEL[e.event_type] ?? e.event_type}${e.location ? ` · ${e.location}` : ""}`}
              subtitle={`${when(e.occurred_at)} · ${e.lot_code ?? "-"}`}
              trailing={
                <span>
                  {kg(e.quantity_kg)} <span className="block text-xs text-subtle">{e.coffee_state ? STATE_LABEL[e.coffee_state] : ""}</span>
                </span>
              }
            />
          ))}
        </List>
        {data.alerts.length > 0 ? (
          <div className="mt-4 space-y-2 border-t border-hairline/70 pt-4 text-sm">
            {data.alerts.map((a) => (
              <div key={a.id} className="flex items-center gap-2">
                Alerta {a.code}: diferencia {kg(a.weight_diff_kg)} <Badge tone={toneFor(a.status)}>{ALERT_STATUS[a.status]}</Badge>
              </div>
            ))}
          </div>
        ) : null}
      </Disclosure>

      <Section title="Legalidad de la producción">
        <textarea
          value={legality}
          onChange={(e) => {
            setLegality(e.target.value);
            setSaved(false);
          }}
          placeholder="Describe los documentos que respaldan la legalidad de la producción (por ejemplo, soportes de tenencia o permisos)."
          className={`${inputCls} h-28 resize-none`}
        />
        <div className="mt-3 flex items-center gap-3">
          <Button variant="secondary" onClick={saveLegality}>
            Guardar
          </Button>
          {saved ? <span className="text-sm text-ok">Guardado</span> : null}
        </div>
      </Section>

      <Section title="Revisión">
        {msg ? <Notice tone={msg.tone}>{msg.text}</Notice> : null}
        <div className="space-y-3">
          <Segmented<Decision>
            value={decision}
            onChange={setDecision}
            options={[
              { value: "reviewed", label: "Revisado" },
              { value: "approved_internal", label: "Aprobado" },
              { value: "not_approved", label: "No aprobado" },
            ]}
          />
          <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Observaciones de la revisión" className={inputCls} />
          <Button onClick={review} disabled={notes.trim().length < 5}>
            Registrar revisión
          </Button>
        </div>
        <FinePrint>“Aprobado” significa aprobación interna. Se bloquea mientras exista información obligatoria pendiente o riesgos identificados.</FinePrint>
        {data.reviews.length > 0 ? (
          <ul className="mt-5 space-y-2 border-t border-hairline/70 pt-5 text-sm">
            {data.reviews.map((r) => (
              <li key={r.reviewed_at}>
                <span className="font-medium">{CASE_STATUS[r.decision]}</span> · {r.reviewer} · {when(r.reviewed_at)}
                <span className="block text-muted">{r.notes}</span>
              </li>
            ))}
          </ul>
        ) : null}
      </Section>
    </>
  );
}

function ExpedienteInner() {
  const params = useSearchParams();
  const lots = useApi<LotSummary[]>("/lots");
  const roots = (lots.data ?? []).filter((l) => !l.parent_code);
  const [code, setCode] = useState<string | null>(params.get("lote"));
  useEffect(() => {
    if (!code && roots.length > 0) setCode(roots[0].code);
  }, [code, roots]);
  return (
    <>
      <PageHeader
        title="Expediente"
        subtitle="Evidencias de diligencia debida para el Reglamento (UE) 2023/1115. No es una declaración oficial."
        actions={
          roots.length > 0 ? (
            <select value={code ?? ""} onChange={(e) => setCode(e.target.value)} aria-label="Lote" className={`${inputCls} !w-auto !rounded-full !py-2 !pr-10`}>
              {roots.map((l) => (
                <option key={l.code} value={l.code}>
                  Lote {l.code}
                </option>
              ))}
            </select>
          ) : null
        }
      />
      {lots.error ? <ErrorBox message={lots.error} /> : null}
      {code ? (
        <DossierView key={code} code={code} />
      ) : lots.data ? (
        <Card>
          <Empty>No hay lotes todavía.</Empty>
        </Card>
      ) : (
        <Loading />
      )}
    </>
  );
}

export default function ExpedientePage() {
  return (
    <Suspense fallback={<Loading />}>
      <ExpedienteInner />
    </Suspense>
  );
}
