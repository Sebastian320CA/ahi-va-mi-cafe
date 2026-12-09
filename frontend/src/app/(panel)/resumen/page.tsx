"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { IconArrowRight } from "@/components/icons";
import { Badge, Route, Card, Disclosure, ErrorBox, FinePrint, List, ListRow, Loading, PageHeader, Section, Stat, toneFor } from "@/components/ui";
import { kg, pct, SHIPMENT_STATUS, STATE_LABEL } from "@/services/format";
import { useApi } from "@/services/useApi";
import type { Indicators } from "@/types/api";

function Highlight({ href, label, value, hint, tone }: { href: string; label: string; value: ReactNode; hint: string; tone?: "risk" | "ok" | "warn" }) {
  return (
    <Link href={href} className="group block">
      <Card className="h-full transition-shadow group-hover:shadow-[0_8px_30px_rgba(0,0,0,0.08)]">
        <Stat label={label} value={value} tone={tone} />
        <div className="mt-4 flex items-center gap-1 text-sm text-link">
          {hint}
          <IconArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
        </div>
      </Card>
    </Link>
  );
}

function ByState({ title, values }: { title: string; values: Record<string, string> }) {
  const entries = Object.entries(values);
  return (
    <div>
      <div className="text-sm text-muted">{title}</div>
      {entries.length === 0 ? (
        <div className="mt-1 text-2xl font-semibold text-subtle">-</div>
      ) : (
        entries.map(([s, v]) => (
          <div key={s} className="mt-1">
            <span className="text-2xl font-semibold tracking-tight">{kg(v)}</span>{" "}
            <span className="text-sm text-muted">{STATE_LABEL[s] ?? s}</span>
          </div>
        ))
      )}
    </div>
  );
}

export default function SummaryPage() {
  const { data, error } = useApi<Indicators>("/indicators");
  if (error) return <ErrorBox message={error} />;
  if (!data) return <Loading />;

  return (
    <>
      <PageHeader title="Resumen" subtitle="Cómo va tu café hoy, de un vistazo." />

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Highlight
          href="/alertas"
          label="Alertas abiertas"
          value={data.open_alerts}
          tone={data.open_alerts > 0 ? "risk" : "ok"}
          hint={data.open_alerts > 0 ? "Revisar alertas" : "Ver historial"}
        />
        <Highlight href="/lotes" label="Lotes con origen completo" value={`${data.lots_with_complete_origin} de ${data.lots_total}`} hint="Ver lotes" />
        <Highlight href="/mapa" label="Fincas con ubicación revisada" value={`${data.farms_reviewed} de ${data.farms_registered}`} hint="Ver mapa" />
      </div>

      <Section title="Kilogramos">
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
          <ByState title="Comprados" values={data.purchased_kg_by_state} />
          <ByState title="Despachados" values={data.dispatched_kg_by_state} />
          <ByState title="Recibidos" values={data.received_kg_by_state} />
        </div>
      </Section>

      <Section title="Tramos" aside={`${data.legs.length} traslado(s)`}>
        {data.legs.length === 0 ? (
          <p className="text-sm text-muted">Aún no hay traslados.</p>
        ) : (
          <List>
            {data.legs.map((l) => (
              <ListRow
                key={l.code}
                title={<Route from={l.origin ?? "-"} to={l.destination ?? "-"} />}
                subtitle={`${l.code} · ${STATE_LABEL[l.coffee_state] ?? l.coffee_state} · salió ${kg(l.dispatched_kg)}, llegó ${kg(l.received_kg)}`}
                trailing={
                  <>
                    <Badge tone={toneFor(l.status)}>{SHIPMENT_STATUS[l.status] ?? l.status}</Badge>
                    {l.difference_kg && Number(l.difference_kg) !== 0 ? <span className="text-xs text-muted">Diferencia {kg(l.difference_kg)}</span> : null}
                  </>
                }
              />
            ))}
          </List>
        )}
      </Section>

      <Disclosure title="Transformaciones" aside={`${data.transformations.length}`}>
        {data.transformations.length === 0 ? (
          <p className="text-sm text-muted">Aún no hay transformaciones.</p>
        ) : (
          <List>
            {data.transformations.map((t) => (
              <ListRow
                key={t.output_lot}
                title={<Route from={t.source_lot} to={t.output_lot} />}
                subtitle={`${kg(t.input_kg)} de pergamino seco dieron ${kg(t.output_kg)} de café verde`}
                trailing={<span className="font-medium">{pct(t.transformation_yield_pct)}</span>}
              />
            ))}
          </List>
        )}
        <FinePrint>
          La trilla no se cuenta como pérdida. Rendimiento de transformación = kg de salida / kg de entrada x 100. Es distinto del factor de
          rendimiento cafetero (kg de pergamino seco necesarios para obtener 70 kg de café excelso).
        </FinePrint>
      </Disclosure>

      {data.notes.length > 0 ? <FinePrint>{data.notes.join(" ")}</FinePrint> : null}
    </>
  );
}
