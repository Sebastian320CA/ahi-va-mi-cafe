"use client";

import Link from "next/link";
import { use } from "react";
import { IconChevronRight } from "@/components/icons";
import { Badge, Route, ButtonLink, Card, Disclosure, ErrorBox, FinePrint, linkCls, List, ListRow, Loading, PageHeader, Section, Stat, toneFor } from "@/components/ui";
import { documentUrl } from "@/services/api";
import { ALERT_STATUS, EVENT_LABEL, kg, pct, SHIPMENT_STATUS, STATE_LABEL, when } from "@/services/format";
import { useApi } from "@/services/useApi";
import type { LotDetail } from "@/types/api";

export default function LotDetailPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = use(params);
  const { data, error } = useApi<LotDetail>(`/lots/${encodeURIComponent(code)}`);
  if (error) return <ErrorBox message={error} />;
  if (!data) return <Loading />;
  const totalOrigin = data.composition.reduce((s, c) => s + Number(c.contributed_kg), 0);
  const loc = data.last_confirmed_location;

  return (
    <>
      <PageHeader
        back={{ href: "/lotes", label: "Lotes" }}
        title={`Lote ${data.lot.code}`}
        subtitle={data.note}
        actions={<ButtonLink href={`/expediente?lote=${data.family[0]?.code ?? data.lot.code}`}>Ver expediente</ButtonLink>}
      />

      {data.alerts.some((a) => a.status !== "resolved") ? (
        <Link href={`/alertas?id=${data.alerts.find((a) => a.status !== "resolved")?.id}`} className="mb-6 flex items-center justify-between gap-3 rounded-2xl bg-risk/10 px-4 py-3 text-sm text-risk">
          <span>Este lote tiene alertas sin resolver.</span>
          <span className="font-medium">Revisar</span>
        </Link>
      ) : null}

      <Card className="mb-6">
        <div className="grid grid-cols-2 gap-6 lg:grid-cols-4">
          <Stat label="Dónde está" value={loc?.location ?? "-"} hint={loc ? `${EVENT_LABEL[loc.event] ?? loc.event} · ${when(loc.occurred_at)}` : undefined} />
          <Stat label="Peso actual" value={kg(data.lot.current_weight_kg)} hint={`Inicial ${kg(data.lot.initial_weight_kg)}`} />
          <Stat label="Estado del café" value={STATE_LABEL[data.lot.coffee_state] ?? data.lot.coffee_state} />
          <Stat label="Fincas de origen" value={data.lot.farms} />
        </div>
        {data.family.length > 1 ? (
          <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-hairline/70 pt-5 text-sm">
            <span className="mr-1 text-muted">Recorrido del lote</span>
            {data.family.map((l, i) => (
              <span key={l.id} className="flex items-center gap-2">
                {i > 0 ? <IconChevronRight className="h-4 w-4 text-subtle" /> : null}
                <Link
                  href={`/lotes/${l.code}`}
                  className={`rounded-full px-3 py-1 ${l.code === data.lot.code ? "bg-ink text-white" : "bg-black/[0.05] hover:bg-black/[0.08]"}`}
                >
                  {l.code} · {STATE_LABEL[l.coffee_state]} · {kg(l.initial_weight_kg)}
                </Link>
              </span>
            ))}
          </div>
        ) : null}
      </Card>

      <Section title="Línea de tiempo">
        <ol className="relative ml-1.5 border-l border-hairline">
          {data.events.map((e) => (
            <li key={e.id} className="relative mb-6 pl-6 last:mb-0">
              <span className="absolute -left-[5px] top-1.5 h-2.5 w-2.5 rounded-full bg-ink ring-4 ring-surface" />
              <div className="font-medium">
                {EVENT_LABEL[e.event_type] ?? e.event_type}
                {e.location ? <span className="font-normal text-muted"> · {e.location}</span> : null}
              </div>
              <div className="mt-0.5 text-sm text-muted">
                {when(e.occurred_at)}
                {e.quantity_kg ? ` · ${kg(e.quantity_kg)}` : ""}
                {e.coffee_state ? ` de ${STATE_LABEL[e.coffee_state]}` : ""}
                {e.actor ? ` · ${e.actor}` : ""}
                {e.lot_code && e.lot_code !== data.lot.code ? ` · ${e.lot_code}` : ""}
              </div>
              {e.event_type === "transformacion" && e.details.output_lot === e.lot_code ? (
                <div className="mt-1 text-sm text-info">
                  Rendimiento {String(e.details.transformation_yield_pct)} %. La reducción de {kg(String(e.details.weight_reduction_kg))} es por trilla, no es
                  pérdida logística.
                </div>
              ) : null}
              {e.evidence_document_id ? (
                <a className={`text-sm ${linkCls}`} href={documentUrl(e.evidence_document_id)} target="_blank" rel="noreferrer">
                  Ver evidencia
                </a>
              ) : null}
            </li>
          ))}
        </ol>
      </Section>

      <Section title="De dónde viene" aside={`Total ${kg(totalOrigin)}`}>
        <List>
          {data.composition.map((c) => (
            <ListRow
              key={c.purchase_code}
              title={c.farm}
              subtitle={
                <>
                  {c.producer} · {when(c.purchase_date)}
                  <span className="block text-xs text-subtle">
                    {c.purchase_code} · {STATE_LABEL[c.coffee_state]}
                    {c.moisture_pct ? ` · humedad ${pct(c.moisture_pct)}` : ""}
                    {c.document_id ? (
                      <>
                        {" · "}
                        <a className={linkCls} href={documentUrl(c.document_id)} target="_blank" rel="noreferrer">
                          Recibo
                        </a>
                      </>
                    ) : null}
                  </span>
                </>
              }
              trailing={<span className="text-base font-semibold">{kg(c.contributed_kg)}</span>}
            />
          ))}
        </List>
        <FinePrint>Las pérdidas y transformaciones posteriores no se atribuyen a una finca específica; los aportes originales se conservan.</FinePrint>
      </Section>

      <Disclosure title="Traslados" aside={`${data.shipments.length}`} defaultOpen={data.shipments.some((s) => s.status === "discrepancy")}>
        {data.shipments.length === 0 ? (
          <p className="text-sm text-muted">Sin traslados.</p>
        ) : (
          <List>
            {data.shipments.map((s) => (
              <ListRow
                key={s.id}
                title={<Route from={s.origin ?? "-"} to={s.destination ?? "-"} />}
                subtitle={
                  <>
                    Salió {kg(s.dispatched_kg)} · llegó {kg(s.received_kg)}
                    <span className="block text-xs text-subtle">
                      {s.code} · sacos {s.sacks_out ?? "-"}/{s.sacks_in ?? "-"} · sellos {s.seal_out ?? "-"}/{s.seal_in ?? "-"}
                      {s.transporter ? ` · ${s.transporter}` : ""}
                      {s.vehicle_plate ? ` ${s.vehicle_plate}` : ""}
                    </span>
                  </>
                }
                trailing={<Badge tone={toneFor(s.status)}>{SHIPMENT_STATUS[s.status] ?? s.status}</Badge>}
              />
            ))}
          </List>
        )}
        {data.alerts.length > 0 ? (
          <div className="mt-4 space-y-2 border-t border-hairline/70 pt-4 text-sm">
            {data.alerts.map((a) => (
              <div key={a.id} className="flex items-center justify-between gap-3">
                <span>
                  Alerta {a.code} <Badge tone={toneFor(a.status)}>{ALERT_STATUS[a.status]}</Badge>
                </span>
                <Link className={linkCls} href={`/alertas?id=${a.id}`}>
                  Abrir
                </Link>
              </div>
            ))}
          </div>
        ) : null}
      </Disclosure>
    </>
  );
}
