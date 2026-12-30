import { useState } from "react";
import { contactName } from "./phone";
import type { Data, Row } from "./data";

const colors = [
  "#2671ad",
  "#479aca",
  "#ab7834",
  "#eb8736",
  "#32915c",
  "#c84953",
  "#816ab3",
];
export const isoDay = (date = new Date()) =>
  new Date(+date - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
export const plusDays = (date: Date, n: number) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() + n);
export const monday = (d: Date) => plusDays(d, -((d.getDay() + 6) % 7));
const dateLabel = (d: string) =>
  new Date(d).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
const brl = (n: number) =>
  n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export function activeIn(students: Row[], id: string) {
  return students.filter(
    (s) => s.classroomId === id && s.status === "MATRICULADO",
  ).length;
}
export const unread = (messages: Row[]) =>
  new Set(
    messages
      .filter((m) => m.direction === "ENTRADA" && !m.readAt)
      .map((m) => String(m.contactId)),
  );
type Pair = [string, string | number];
export function Stats({ items }: { items: Pair[] }) {
  return (
    <div className="metrics">
      {items.map(([title, value], i) => (
        <div key={i} className="card kpi">
          <b>{value}</b>
          <span>{title}</span>
        </div>
      ))}
    </div>
  );
}
type Bar = { label: string; n: number; capacity?: number };
function Bars({
  items,
  currency = false,
  color = "var(--blue)",
}: {
  items: Bar[];
  currency?: boolean;
  color?: string;
}) {
  const max = Math.max(0, ...items.map((r) => r.n)) || 1;
  return (
    <div className="meter-list">
      {(items.length ? items : [{ label: "Sem registros", n: 0 }]).map(
        (r, i) => (
          <div className="meter-row" key={i}>
            <span>{r.label}</span>
            <div>
              <i
                style={{
                  width: (100 * r.n) / (r.capacity || max) + "%",
                  background: r.capacity
                    ? r.n >= r.capacity
                      ? "var(--leaf)"
                      : r.n / r.capacity < 0.6
                        ? "var(--sun)"
                        : color
                    : color,
                }}
              />
            </div>
            <b>
              {currency ? brl(r.n) : r.capacity ? r.n + "/" + r.capacity : r.n}
            </b>
          </div>
        ),
      )}
    </div>
  );
}
function History({ entries, stages }: { entries: Row[]; stages: Row[] }) {
  const [annual, setAnnual] = useState(false),
    [deleted, setDeleted] = useState(true);
  const now = new Date();
  const key = (d: Date) => isoDay(d).slice(0, annual ? 4 : 7);
  const labels = new Map(stages.map((s) => [s.id, String(s.name)]));
  const groups = new Map<string, Map<string, number>>();
  for (let i = annual ? 0 : 5; i >= 0; i--)
    groups.set(
      key(new Date(now.getFullYear(), now.getMonth() - i, 1)),
      new Map(),
    );
  for (const e of entries) {
    const id = String(e.stageId);
    if (!labels.has(id)) {
      if (!deleted) continue;
      labels.set(id, e.stageName + " (excluída)");
    }
    const period = key(new Date(String(e.enteredAt)));
    const row = groups.get(period) || new Map<string, number>();
    row.set(id, (row.get(id) || 0) + 1);
    groups.set(period, row);
  }
  const columns = [...labels];
  const lines = [...groups]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([period, values]) => ({
      label: annual ? period : period.split("-").reverse().join("/"),
      values,
      total: [...values.values()].reduce((a, v) => a + v, 0),
    }));
  const max = Math.max(1, ...lines.map((l) => l.total));
  return (
    <section className="card history">
      <div className="tools">
        <h3>Histórico do funil</h3>
        <select
          aria-label="Agrupar histórico"
          value={annual ? "ano" : "mes"}
          onChange={(e) => setAnnual(e.target.value === "ano")}
        >
          <option value="mes">Por mês</option>
          <option value="ano">Por ano</option>
        </select>
        <label className="check">
          <input
            type="checkbox"
            checked={deleted}
            onChange={(e) => setDeleted(e.target.checked)}
          />{" "}
          Incluir etapas excluídas
        </label>
      </div>
      <p>Entradas registradas em cada etapa, incluindo retornos.</p>
      <div className="legend">
        {columns.map(([id, label], i) => (
          <span key={id}>
            <i style={{ background: colors[i % colors.length] }} />
            {label}
          </span>
        ))}
      </div>
      {lines.map((l) => (
        <div key={l.label} className="meter-row">
          <span>{l.label}</span>
          <div>
            {columns.map(([id, label], i) => (
              <i
                key={id}
                title={label + " · " + (l.values.get(id) || 0)}
                style={{
                  width: ((l.values.get(id) || 0) * 100) / max + "%",
                  background: colors[i % colors.length],
                }}
              />
            ))}
          </div>
          <b>{l.total}</b>
        </div>
      ))}
      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th>Período</th>
              {columns.map(([id, n]) => (
                <th key={id}>{n}</th>
              ))}
              <th>Total</th>
            </tr>
          </thead>
          <tbody>
            {lines.map((l) => (
              <tr key={l.label}>
                <td>{l.label}</td>
                {columns.map(([id]) => (
                  <td key={id}>{l.values.get(id) || 0}</td>
                ))}
                <td>{l.total}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
function CRM({ rows: r }: { rows: Data["rows"] }) {
  const contacts: Row[] = r.contacts || r.contactOptions || [];
  const now = new Date(),
    today = isoDay(now),
    weekEnd = isoDay(plusDays(monday(now), 6));
  const reminders = (r.reminders || []).filter(
    (x) => !x.completedAt && x.dueAt,
  );
  const due = (x: Row) => isoDay(new Date(String(x.dueAt)));
  const daily = reminders.filter((x) => due(x) === today);
  const week = reminders.filter((x) => due(x) > today && due(x) <= weekEnd);
  const unreadIds = unread(r.messages || []);
  const last = new Map<string, Row>();
  for (const m of r.messages || [])
    if (m.direction !== "NOTA") last.set(String(m.contactId), m);
  const delayed = [...last.values()].filter(
    (m) =>
      m.direction === "SAIDA" &&
      Date.now() - Date.parse(String(m.createdAt)) >= 48 * 3600000,
  );
  const items: Pair[] = [];
  if (r.contacts)
    items.push([
      "Leads ativos",
      contacts.filter((c) => c.kind === "LEAD").length,
    ]);
  if (r.messages)
    items.push(
      ["Conversas não lidas", unreadIds.size],
      ["Lembretes hoje", daily.length],
      ["Sem resposta há 2+ dias", delayed.length],
    );
  function remindersCard(title: string, list: Row[]) {
    return (
      <section className="card">
        <h3>{title}</h3>
        {!list.length && <p>Nenhum lembrete.</p>}
        {list.map((x) => (
          <a className="record" href="#lembretes" key={x.id}>
            <span>
              <b>
                {
                  (x.targetType === "contacts"
                    ? contacts
                    : r[String(x.targetType)]
                  )?.find((c) => c.id === x.targetId)?.name
                }
              </b>{" "}
              {x.description}
            </span>
            <small>{dateLabel(String(x.dueAt))}</small>
          </a>
        ))}
      </section>
    );
  }
  const sources = new Map<string, number>();
  for (const c of r.contacts || []) {
    const label = String(c.source || "Não informada");
    sources.set(label, (sources.get(label) || 0) + 1);
  }
  return (
    <>
      {!!items.length && <Stats items={items} />}
      {r.reminders && (
        <div className="grid g2">
          {remindersCard("Lembretes de hoje", daily)}
          {remindersCard("Lembretes da semana", week)}
        </div>
      )}
      <div className="grid g2">
        {r.stages && (
          <section className="card">
            <h3>Contatos por etapa agora</h3>
            <Bars
              items={[...r.stages, { id: "", name: "Sem etapa" }].map((s) => ({
                label: String(s.name),
                n: contacts.filter((c) => c.stageId === s.id).length,
              }))}
            />
          </section>
        )}
        {r.groups && (
          <section className="card">
            <h3>Contatos por grupo</h3>
            <Bars
              color="var(--sun)"
              items={r.groups.map((g) => ({
                label: String(g.name),
                n: contacts.filter((c) => c.groups.includes(g.id)).length,
              }))}
            />
          </section>
        )}
        {r.contacts && (
          <section className="card">
            <h3>Origem dos contatos</h3>
            <Bars
              color="var(--leaf)"
              items={[...sources].map(([label, n]) => ({ label, n }))}
            />
          </section>
        )}
        {r.events && (
          <section className="card">
            <h3>Próximos compromissos</h3>
            {r.events
              .filter((e) => Date.parse(String(e.endsAt)) >= Date.now())
              .slice(0, 6)
              .map((e) => (
                <a className="record" key={e.id} href="#agenda">
                  {e.title}
                  <small>{dateLabel(String(e.startsAt))}</small>
                </a>
              ))}
            {!r.events.some(
              (e) => Date.parse(String(e.endsAt)) >= Date.now(),
            ) && <p>Nenhum compromisso agendado.</p>}
          </section>
        )}
      </div>
      {r.stages && <History stages={r.stages} entries={r.stageEntries || []} />}
      {r.messages && (
        <section className="card">
          <h3>Conversas não lidas</h3>
          {!unreadIds.size && <p>Nenhuma conversa não lida.</p>}
          {contacts
            .filter((c) => unreadIds.has(c.id))
            .map((c) => (
              <a className="record" key={c.id} href={"#conversas/" + c.id}>
                <b>{contactName(String(c.name))}</b>
                <span>
                  {r.children
                    ?.filter((k) => k.contactId === c.id)
                    .map((k) =>
                      [k.name, k.interest].filter(Boolean).join(" · "),
                    )
                    .join(", ")}
                </span>
                <span>Abrir →</span>
              </a>
            ))}
        </section>
      )}
    </>
  );
}
export function saleBreakdown(sales: Row[], products: Row[]) {
  const totals = new Map<string, number>();
  let sum = 0;
  for (const sale of sales) {
    const cents =
      Math.round(Number(sale.unitPrice) * 100) * Number(sale.quantity);
    const id = String(sale.productId);
    totals.set(id, (totals.get(id) || 0) + cents);
    sum += cents;
  }
  const by = products
    .map((p) => ({ label: String(p.name), n: (totals.get(p.id) || 0) / 100 }))
    .sort((a, b) => b.n - a.n);
  return { sum: sum / 100, by };
}
export function SalesMetrics({
  sales,
  products,
}: {
  sales: Row[];
  products: Row[];
}) {
  const { sum, by } = saleBreakdown(sales, products);
  return (
    <Stats
      items={[
        ["Total vendido", brl(sum)],
        ["Vendas registradas", sales.length],
        ...[0, 1].map(
          (i) =>
            [
              by[i]?.n ? by[i].label : i + 1 + "º em vendas",
              brl(by[i]?.n || 0),
            ] as Pair,
        ),
      ]}
    />
  );
}
function Administration({ rows: r }: { rows: Data["rows"] }) {
  const now = new Date(),
    today = isoDay(now);
  const [period, setPeriod] = useState("Mês"),
    [from, setFrom] = useState(today.slice(0, 7) + "-01"),
    [to, setTo] = useState(today);
  const [start, end] =
    period === "Hoje"
      ? [today, today]
      : period === "Semana"
        ? [isoDay(monday(now)), isoDay(plusDays(monday(now), 6))]
        : period === "Mês"
          ? [
              today.slice(0, 7) + "-01",
              isoDay(new Date(now.getFullYear(), now.getMonth() + 1, 0)),
            ]
          : [from, to];
  const sales = (r.sales || []).filter(
    (x) =>
      String(x.soldAt).slice(0, 10) >= start &&
      String(x.soldAt).slice(0, 10) <= end,
  );
  const { sum, by } = saleBreakdown(
    sales,
    r.products || r.productOptions || [],
  );
  const rooms = (r.classrooms || []).map((c) => ({
    label: String(c.name),
    capacity: Number(c.capacity),
    n: activeIn(r.students, c.id),
  }));
  const total = rooms.reduce((n, c) => n + c.capacity, 0),
    filled = rooms.reduce((n, c) => n + c.n, 0);
  const full = rooms.filter((c) => c.n >= c.capacity),
    open = rooms.filter((c) => c.n < c.capacity);
  return (
    <>
      {r.classrooms && (
        <>
          <Stats
            items={[
              ["Vagas no total", total],
              ["Vagas preenchidas", filled],
              ["Vagas a preencher", total - filled],
              [
                "Ocupação",
                (total ? Math.round((100 * filled) / total) : 0) + "%",
              ],
            ]}
          />
          <div className="grid g2">
            <section className="card">
              <h3>Alunos por turma</h3>
              <Bars items={rooms} />
            </section>
            <section className="card">
              <h3>Turmas completas</h3>
              {full.length ? (
                full.map((c) => (
                  <span className="tag g" key={c.label}>
                    {c.label}
                  </span>
                ))
              ) : (
                <p>Nenhuma turma completa.</p>
              )}
              <h3>Turmas com vagas</h3>
              {open.length ? (
                open.map((c) => (
                  <div className="record" key={c.label}>
                    {c.label}
                    <b>{c.capacity - c.n}</b>
                  </div>
                ))
              ) : (
                <p>Nenhuma turma com vagas.</p>
              )}
            </section>
          </div>
        </>
      )}
      {r.sales && (
        <section className="card sales-panel">
          <div className="tools">
            <h3>Vendas</h3>
            {["Hoje", "Semana", "Mês", "Período"].map((p) => (
              <button
                key={p}
                onClick={() => setPeriod(p)}
                className={"chip " + (period === p ? "on" : "")}
              >
                {p}
              </button>
            ))}
            {period === "Período" && (
              <>
                <input
                  aria-label="De"
                  type="date"
                  value={from}
                  onChange={(e) => setFrom(e.target.value)}
                />
                <input
                  aria-label="Até"
                  type="date"
                  value={to}
                  onChange={(e) => setTo(e.target.value)}
                />
              </>
            )}
          </div>
          {start > end && (
            <p role="alert">
              A data final deve ser igual ou posterior à inicial.
            </p>
          )}
          <Stats
            items={[
              ["Total vendido", brl(sum)],
              ["Vendas", sales.length],
              ["Ticket médio", brl(sales.length ? sum / sales.length : 0)],
            ]}
          />
          <h3>Vendas por produto</h3>
          <Bars items={by} currency />
        </section>
      )}
    </>
  );
}
export function Overview({
  data,
  save,
  busy,
}: {
  data: Data;
  save: (body: object) => Promise<void>;
  busy: boolean;
}) {
  const r = data.rows,
    crm = !!(r.contacts || r.stages || r.messages || r.events),
    adm = !!(r.classrooms || r.sales);
  const [tab, setTab] = useState(crm ? "CRM" : "Administrativo");
  const [note, setNote] = useState(data.dashboardNote || "");
  return (
    <div className="flow insights">
      <div className="chips">
        {[...(crm ? ["CRM"] : []), ...(adm ? ["Administrativo"] : [])].map(
          (t) => (
            <button
              key={t}
              aria-pressed={tab === t}
              className={"chip " + (tab === t ? "on" : "")}
              onClick={() => setTab(t)}
            >
              {t}
            </button>
          ),
        )}
      </div>
      {!crm && !adm ? (
        <p>Sem indicadores disponíveis para as áreas autorizadas.</p>
      ) : tab === "CRM" ? (
        <CRM rows={r} />
      ) : (
        <Administration rows={r} />
      )}
      {data.access.dashboard === "EDITAR" ? (
        <details className="card">
          <summary>Anotação pessoal</summary>
          <form
            className="form"
            onSubmit={(e) => {
              e.preventDefault();
              void save({ note });
            }}
          >
            <textarea
              aria-label="Anotação pessoal"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={1000}
            />
            <button
              className="btn sm"
              disabled={busy || note.trim() === (data.dashboardNote || "")}
            >
              Salvar anotação
            </button>
          </form>
        </details>
      ) : (
        data.dashboardNote && (
          <section className="card">
            <h3>Anotação pessoal</h3>
            <p className="preserve">{data.dashboardNote}</p>
          </section>
        )
      )}
    </div>
  );
}
