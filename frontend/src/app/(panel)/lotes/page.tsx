"use client";

import { Badge, Card, Empty, ErrorBox, List, ListRow, Loading, PageHeader, toneFor } from "@/components/ui";
import { EVENT_LABEL, kg, LOT_STATUS, STATE_LABEL, when } from "@/services/format";
import { useApi } from "@/services/useApi";
import type { LotSummary } from "@/types/api";

export default function LotsPage() {
  const { data, error, loading } = useApi<LotSummary[]>("/lots");
  return (
    <>
      <PageHeader title="Lotes" subtitle="Cada lote, de qué fincas viene y dónde está ahora." />
      {error ? <ErrorBox message={error} /> : null}
      {loading && !data ? <Loading /> : null}
      {data ? (
        <Card>
          {data.length === 0 ? (
            <Empty>Aún no hay lotes. Se crean desde WhatsApp al consolidar compras.</Empty>
          ) : (
            <List>
              {data.map((l) => (
                <ListRow
                  key={l.id}
                  href={`/lotes/${l.code}`}
                  title={
                    <span className="flex items-center gap-2">
                      {l.code}
                      {l.parent_code ? <span className="text-xs font-normal text-subtle">de {l.parent_code}</span> : null}
                    </span>
                  }
                  subtitle={
                    <>
                      <span>
                        {STATE_LABEL[l.coffee_state] ?? l.coffee_state} · {l.farms} finca{l.farms === 1 ? "" : "s"}
                      </span>
                      {l.last_event ? (
                        <span className="block text-xs text-subtle">
                          {EVENT_LABEL[l.last_event.type] ?? l.last_event.type}
                          {l.last_event.location ? ` en ${l.last_event.location}` : ""} · {when(l.last_event.occurred_at)}
                        </span>
                      ) : null}
                    </>
                  }
                  trailing={
                    <>
                      <span className="text-base font-semibold">{kg(l.current_weight_kg)}</span>
                      <span className="flex flex-wrap justify-end gap-1">
                        {l.open_alerts > 0 ? <Badge tone="risk">{l.open_alerts} alerta{l.open_alerts === 1 ? "" : "s"}</Badge> : null}
                        {!l.origin_complete ? <Badge tone="warn">Origen incompleto</Badge> : null}
                        <Badge tone={toneFor(l.status)}>{LOT_STATUS[l.status] ?? l.status}</Badge>
                      </span>
                    </>
                  }
                />
              ))}
            </List>
          )}
        </Card>
      ) : null}
    </>
  );
}
