"use client";

import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { Badge, Button, ButtonLink, Card, ErrorBox, FinePrint, List, ListRow, Loading, Notice, PageHeader, toneFor } from "@/components/ui";
import { api } from "@/services/api";
import { ASSESSMENT_LABEL, LOCATION_LABEL, when } from "@/services/format";
import { useApi } from "@/services/useApi";
import type { FarmProps, FeatureCollection } from "@/types/api";

const FarmMap = dynamic(() => import("@/features/map/FarmMap"), { ssr: false, loading: () => <Loading label="Cargando mapa" /> });

const LEGEND = [
  { color: "bg-ok", label: "Sin indicios" },
  { color: "bg-risk", label: "Riesgo" },
  { color: "bg-warn", label: "Información insuficiente" },
  { color: "bg-subtle", label: "Sin evaluar" },
];

export default function MapPage() {
  const farms = useApi<FeatureCollection<FarmProps>>("/farms");
  const layers = useApi<GeoJSON.FeatureCollection>("/geo/layers");
  const [selected, setSelected] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const list = useMemo(() => {
    const byId = new Map<string, FarmProps>();
    farms.data?.features.forEach((f) => byId.set(f.properties.id, f.properties));
    return [...byId.values()];
  }, [farms.data]);
  const current = list.find((f) => f.id === selected) ?? null;
  const synthetic = layers.data?.features.some((f) => f.properties?.is_synthetic);

  const assess = async () => {
    setBusy(true);
    try {
      await api.post("/farms/assess");
      await farms.reload();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Error");
    } finally {
      setBusy(false);
    }
  };
  const review = async (id: string) => {
    try {
      await api.post(`/farms/${id}/review-location`, { notes: "Ubicación revisada desde el panel" });
      await farms.reload();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Error");
    }
  };

  return (
    <>
      <PageHeader
        title="Mapa"
        subtitle="Dónde está cada finca y qué dice la evaluación ambiental."
        actions={
          <>
            <ButtonLink href="/api/farms/export.geojson" variant="secondary" external>
              Exportar GeoJSON
            </ButtonLink>
            <Button onClick={assess} disabled={busy}>
              {busy ? "Evaluando..." : "Evaluar fincas"}
            </Button>
          </>
        }
      />
      {msg ? <ErrorBox message={msg} /> : null}
      {synthetic ? (
        <Notice tone="warn">
          Las capas de bosque 2020 y de pérdida de bosque posterior al 31/12/2020 son sintéticas, de demostración. Los resultados son señales de
          apoyo, no certificaciones.
        </Notice>
      ) : null}
      {farms.error ? <ErrorBox message={farms.error} /> : null}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div>
          <div className="overflow-hidden rounded-3xl bg-surface shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
            {farms.data && layers.data ? <FarmMap farms={farms.data} layers={layers.data} onSelect={setSelected} /> : <Loading label="Cargando mapa" />}
          </div>
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 px-1 text-xs text-muted">
            {LEGEND.map((l) => (
              <span key={l.label} className="flex items-center gap-1.5">
                <span className={`h-2.5 w-2.5 rounded-full ${l.color}`} />
                {l.label}
              </span>
            ))}
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-ok/30" />
              Bosque 2020{synthetic ? " (sintético)" : ""}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-risk/40" />
              Pérdida posterior{synthetic ? " (sintética)" : ""}
            </span>
          </div>
        </div>

        <div className="space-y-6">
          {current ? (
            <Card>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-2xl font-semibold tracking-tight">{current.name}</h2>
                  <p className="text-muted">{current.producer}</p>
                </div>
                <button onClick={() => setSelected(null)} className="text-sm text-link">
                  Cerrar
                </button>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                <Badge tone={toneFor(current.location_status)}>{LOCATION_LABEL[current.location_status]}</Badge>
                {current.assessment ? <Badge tone={toneFor(current.assessment.result)}>{ASSESSMENT_LABEL[current.assessment.result]}</Badge> : <Badge>Sin evaluar</Badge>}
              </div>
              <dl className="mt-5 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
                <dt className="text-muted">Vereda</dt>
                <dd>{current.vereda ?? "-"}</dd>
                <dt className="text-muted">Municipio</dt>
                <dd>{current.municipality ?? "-"}</dd>
                <dt className="text-muted">Área</dt>
                <dd>{current.declared_area_ha ? `${current.declared_area_ha} ha` : "No declarada"}</dd>
                <dt className="text-muted">Geometría</dt>
                <dd>{current.has_polygon ? "Polígono" : "Solo punto"}</dd>
                <dt className="text-muted">Datos</dt>
                <dd>{current.is_synthetic ? "Sintéticos" : "Registrados por WhatsApp"}</dd>
              </dl>
              {current.location_status === "pending_verification" ? (
                <Button variant="secondary" className="mt-5" onClick={() => review(current.id)}>
                  Marcar ubicación como revisada
                </Button>
              ) : null}
              {current.assessment ? (
                <div className="mt-6 border-t border-hairline/70 pt-5 text-sm">
                  <div className="font-medium">Evaluación del {when(current.assessment.queried_at)}</div>
                  <ul className="mt-2 list-disc space-y-1 pl-5">
                    {current.assessment.reasons.map((r) => (
                      <li key={r}>{r}</li>
                    ))}
                  </ul>
                  <details className="mt-3">
                    <summary className="cursor-pointer text-link">Fuentes y limitaciones</summary>
                    <FinePrint>
                      Base: {current.assessment.geometry_basis} · Área evaluada: {current.assessment.assessed_area_ha ?? "-"} ha · Reglas {current.assessment.rule_version}
                    </FinePrint>
                    <FinePrint>
                      {current.assessment.sources
                        .map((s) => `${s.layer} (${s.source}, ${s.reference_date}, ${s.resolution_m} m${s.is_synthetic ? ", sintética" : ""})`)
                        .join("; ")}
                    </FinePrint>
                    <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-subtle">
                      {current.assessment.limitations.map((l) => (
                        <li key={l}>{l}</li>
                      ))}
                    </ul>
                  </details>
                </div>
              ) : null}
            </Card>
          ) : null}

          <Card>
            <h2 className="mb-2 text-xl font-semibold tracking-tight">Fincas</h2>
            <List>
              {list.map((f) => (
                <ListRow
                  key={f.id}
                  onClick={() => setSelected(f.id)}
                  active={selected === f.id}
                  title={f.name}
                  subtitle={f.producer}
                  trailing={
                    f.assessment ? <Badge tone={toneFor(f.assessment.result)}>{ASSESSMENT_LABEL[f.assessment.result]}</Badge> : <Badge>Sin evaluar</Badge>
                  }
                />
              ))}
            </List>
          </Card>
        </div>
      </div>
    </>
  );
}
