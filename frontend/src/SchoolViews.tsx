import { useState } from "react";
import { calendars, type Data, type Row } from "./data";
import { isoDay, monday, plusDays, unread } from "./Overview";

const stamp = (d: string) =>
  new Date(d).toLocaleString("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  });
export function family(children: Row[], id: string) {
  return children
    .filter((c) => c.contactId === id)
    .map((c) =>
      [
        c.name,
        c.birthDate
          ? String(c.birthDate).slice(0, 10).split("-").reverse().join("/")
          : null,
        c.interest,
      ]
        .filter(Boolean)
        .join(" · "),
    )
    .join(", ");
}
export function Calendar({
  events,
  contacts,
  selected,
  select,
  edit,
}: {
  events: Row[];
  contacts: Row[];
  selected: string;
  select: (value: string) => void;
  edit?: (r: Row) => void;
}) {
  const [anchor, setAnchor] = useState(new Date());
  const [view, setView] = useState("Semana");
  const [enabled, setEnabled] = useState(Object.keys(calendars));
  const focus = selected ? new Date(selected + "T12:00") : anchor;
  const first = new Date(focus.getFullYear(), focus.getMonth(), 1);
  const start =
    view === "Dia"
      ? plusDays(focus, 0)
      : monday(view === "Mês" ? first : focus);
  const days = Array.from(
    {
      length:
        view === "Dia"
          ? 1
          : view === "Semana"
            ? 7
            : Math.ceil(
                (((first.getDay() + 6) % 7) +
                  new Date(
                    first.getFullYear(),
                    first.getMonth() + 1,
                    0,
                  ).getDate()) /
                  7,
              ) * 7,
    },
    (_, i) => plusDays(start, i),
  );
  const step = (n: number) =>
    change(
      view === "Mês"
        ? new Date(first.getFullYear(), first.getMonth() + n, 1)
        : plusDays(focus, n * (view === "Semana" ? 7 : 1)),
    );
  const change = (d: Date) => {
    setAnchor(d);
    select("");
  };
  return (
    <section className="card week-view">
      <div className="tools">
        <h3>
          {focus.toLocaleDateString("pt-BR", {
            month: "long",
            year: "numeric",
          })}
        </h3>
        <select
          aria-label="Visão da agenda"
          value={view}
          onChange={(e) => setView(e.target.value)}
        >
          <option>Dia</option>
          <option>Semana</option>
          <option>Mês</option>
        </select>
        <button
          className="chip"
          onClick={() => step(-1)}
          aria-label="Período anterior"
        >
          ←
        </button>
        <button className="chip" onClick={() => change(new Date())}>
          Hoje
        </button>
        <button
          className="chip"
          onClick={() => step(1)}
          aria-label="Próximo período"
        >
          →
        </button>
        {edit && (
          <button
            className="btn sm"
            onClick={() =>
              edit({
                id: "",
                title: "Visita",
                calendar: "VISITAS",
                startsAt: new Date(isoDay(focus) + "T10:00").toISOString(),
                endsAt: new Date(isoDay(focus) + "T11:00").toISOString(),
              })
            }
          >
            Agendar visita
          </button>
        )}
      </div>
      <div className="legend">
        {Object.entries(calendars).map(([id, label]) => (
          <label key={id} className="check">
            <input
              type="checkbox"
              checked={enabled.includes(id)}
              onChange={(e) =>
                setEnabled(
                  e.target.checked
                    ? [...enabled, id]
                    : enabled.filter((k) => k !== id),
                )
              }
            />
            {label}
          </label>
        ))}
      </div>
      <div className="scroll">
        <div
          className="week-days"
          style={{ gridTemplateColumns: view === "Dia" ? "1fr" : undefined }}
        >
          {days.map((d) => {
            const date = isoDay(d);
            const records = events.filter(
              (r) =>
                enabled.includes(String(r.calendar)) &&
                isoDay(new Date(String(r.startsAt))) <= date &&
                +new Date(String(r.endsAt)) > +d,
            );
            return (
              <div key={date}>
                <button
                  className={
                    "chip " + (date === (selected || isoDay()) ? "on" : "")
                  }
                  onClick={() => {
                    setAnchor(d);
                    select(selected === date ? "" : date);
                  }}
                >
                  {d.toLocaleDateString("pt-BR", {
                    weekday: "short",
                    day: "2-digit",
                    month: "2-digit",
                  })}
                </button>
                {records.map((r) => (
                  <article key={r.id} data-calendar={r.calendar}>
                    <small>
                      {String(r.startsAt) &&
                        new Date(String(r.startsAt)).toLocaleTimeString(
                          "pt-BR",
                          { hour: "2-digit", minute: "2-digit" },
                        )}{" "}
                      –{" "}
                      {new Date(String(r.endsAt)).toLocaleTimeString("pt-BR", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </small>
                    <b>{r.title}</b>
                    {contacts.find((c) => c.id === r.contactId)?.name}
                  </article>
                ))}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
export function Inbox({
  rows: r,
  access,
  filter,
  select,
  search,
  save,
}: {
  rows: Data["rows"];
  access: Data["access"];
  filter: string;
  select: (v: string) => void;
  search: string;
  save: (b: object, t?: string) => Promise<void>;
}) {
  const ids = unread(r.messages);
  const last = new Map<string, Row>();
  for (const m of r.messages) last.set(String(m.contactId), m);
  const contacts = r.contacts
    .filter((c) =>
      [
        c.name,
        c.phone,
        family(r.children, c.id),
        ...r.messages.filter((m) => m.contactId === c.id).map((m) => m.body),
      ]
        .join(" ")
        .toLowerCase()
        .includes(search.toLowerCase()),
    )
    .sort((a, b) =>
      String(last.get(b.id)?.createdAt || "").localeCompare(
        String(last.get(a.id)?.createdAt || ""),
      ),
    );
  const c = contacts.find((c) => c.id === filter) || contacts[0];
  const messages = r.messages.filter((m) => m.contactId === c?.id);
  const stage = r.stages?.find((s) => s.id === c?.stageId);
  const groups = r.groups?.filter((g) => c?.groups?.includes(g.id));
  return (
    <div className="thread-layout">
      <aside className="card">
        <h3>Conversas · {contacts.length}</h3>
        {!contacts.length && <p>Nenhum contato encontrado.</p>}
        {contacts.map((person) => (
          <button
            key={person.id}
            onClick={() => select(person.id)}
            className={"person " + (person.id === c?.id ? "chosen" : "")}
          >
            <b>{person.name}</b>
            {ids.has(person.id) && <span className="tag">Não lida</span>}
            <small>
              {last.has(person.id)
                ? stamp(String(last.get(person.id)?.createdAt))
                : "Sem mensagens"}
            </small>
            <small>{family(r.children, person.id)}</small>
          </button>
        ))}
      </aside>
      <section className="card">
        <div className="tools">
          <h3>{c?.name || "Atendimento"}</h3>
          {c && ids.has(c.id) && access.atendimento === "EDITAR" && (
            <button
              className="chip"
              onClick={() => save({ action: "read", contactId: c.id })}
            >
              Marcar como lida
            </button>
          )}
        </div>
        <div className="thread">
          {!messages.length && <p>Nenhuma conversa registrada.</p>}
          {messages.map((m) => (
            <article key={m.id} data-direction={m.direction}>
              <small>
                {m.direction === "ENTRADA"
                  ? "Recebida"
                  : m.direction === "SAIDA"
                    ? "Enviada"
                    : "Nota interna"}{" "}
                · {stamp(String(m.createdAt))}
              </small>
              <div>{m.body}</div>
              <small>
                {m.status === "WHATSAPP"
                  ? "WhatsApp"
                  : m.authorName
                    ? "Registrado por " + m.authorName
                    : "Autoria não registrada"}
              </small>
            </article>
          ))}
        </div>
        {c && access.atendimento === "EDITAR" && (
          <form
            className="form"
            key={
              c.id +
              ":" +
              messages.filter((m) => m.status !== "WHATSAPP").length
            }
            onSubmit={(e) => {
              e.preventDefault();
              const f = e.currentTarget,
                fields = new FormData(f);
              select(c.id);
              void save({
                contactId: c.id,
                direction: fields.get("direction"),
                body: fields.get("body"),
              });
            }}
          >
            <select name="direction" aria-label="Tipo de registro">
              <option value="NOTA">Nota interna</option>
              <option value="ENTRADA">Mensagem recebida</option>
              <option value="SAIDA">Mensagem enviada</option>
            </select>
            <textarea
              name="body"
              required
              maxLength={5000}
              aria-label="Mensagem"
              placeholder="Registrar atendimento…"
              rows={2}
            />
            <button className="btn sm">Registrar</button>
          </form>
        )}
      </section>
      <aside className="card">
        <h3>Ficha do contato</h3>
        {c ? (
          <>
            <b>{c.name}</b>
            <p>{c.phone}</p>
            {c.kind && (
              <p>
                {c.kind === "LEAD" ? "Lead" : "Cliente"} ·{" "}
                {c.source || "Origem não informada"}
              </p>
            )}
            {access.contatos !== "NENHUM" && (
              <>
                <h4>Crianças</h4>
                <p>
                  {family(r.children, c.id) || "Nenhuma criança cadastrada."}
                </p>
                <h4>Grupos</h4>
                <p>{groups?.map((g) => g.name).join(", ") || "Sem grupos"}</p>
              </>
            )}
            {r.stages && (
              <>
                <h4>Etapa do funil</h4>
                {access.funil === "EDITAR" ? (
                  <select
                    aria-label="Etapa do funil"
                    value={String(c.stageId)}
                    onChange={(e) =>
                      save(
                        { action: "move", id: c.id, stageId: e.target.value },
                        "contacts",
                      )
                    }
                  >
                    <option value="">Sem etapa</option>
                    {r.stages.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <p>{stage?.name || "Sem etapa"}</p>
                )}
              </>
            )}
            {access.contatos === "EDITAR" && (
              <p>
                <a href={"#contatos/" + c.id}>Editar contato →</a>
              </p>
            )}
            <h4>Lembretes</h4>
            {r.reminders
              .filter(
                (x) =>
                  !x.completedAt &&
                  !!x.dueAt &&
                  (x.targetId === c.id ||
                    x.targetId === stage?.id ||
                    groups?.some((g) => g.id === x.targetId)),
              )
              .map((x) => (
                <p key={x.id}>
                  {x.description} · {stamp(String(x.dueAt))}
                </p>
              ))}
            {access.atendimento === "EDITAR" && (
              <p>
                <a href={"#lembretes/" + c.id}>Adicionar lembrete →</a>
              </p>
            )}
            {access.agenda === "EDITAR" && (
              <p>
                <a href={"#agenda/" + c.id}>Agendar visita →</a>
              </p>
            )}
          </>
        ) : (
          <p>Selecione um contato.</p>
        )}
      </aside>
    </div>
  );
}
export function printContract(text: string) {
  const win = window.open("", "_blank");
  if (!win) return;
  win.opener = null;
  win.document.title = "Contrato · Criarte";
  win.document.body.style.cssText =
    "white-space:pre-wrap;font:12pt/1.6 Georgia;margin:2cm;overflow-wrap:anywhere";
  win.document.body.textContent = text;
  win.print();
}
export function ContractFields({
  student,
  rooms,
  update,
}: {
  student?: Row;
  rooms?: Row[];
  update: (v: string) => void;
}) {
  const room = rooms?.find((c) => c.id === student?.classroomId);
  const [guardian, setGuardian] = useState(String(student?.guardian || "")),
    [cpf, setCpf] = useState(""),
    [monthly, setMonthly] = useState("");
  const [classroom, setRoom] = useState(String(room?.name || "")),
    [shift, setShift] = useState(String(student?.shift || ""));
  return (
    <fieldset className="form">
      <legend>Preencher contrato</legend>
      <div className="grid g2">
        <label>
          Responsável
          <input
            value={guardian}
            onChange={(e) => setGuardian(e.target.value)}
          />
        </label>
        <label>
          CPF
          <input value={cpf} onChange={(e) => setCpf(e.target.value)} />
        </label>
        <label>
          Turma
          <input value={classroom} onChange={(e) => setRoom(e.target.value)} />
        </label>
        <label>
          Período
          <input value={shift} onChange={(e) => setShift(e.target.value)} />
        </label>
        <label>
          Mensalidade (R$)
          <input
            type="number"
            min="0"
            step="0.01"
            value={monthly}
            onChange={(e) => setMonthly(e.target.value)}
          />
        </label>
      </div>
      <button
        type="button"
        className="btn ghost sm"
        disabled={
          !student ||
          !guardian.trim() ||
          !cpf.trim() ||
          !classroom.trim() ||
          !shift.trim() ||
          !monthly ||
          Number(monthly) < 0
        }
        onClick={() =>
          update(
            [
              "CONTRATO DE PRESTAÇÃO DE SERVIÇOS EDUCACIONAIS",
              "Pelo presente instrumento, " +
                guardian +
                ", CPF " +
                cpf +
                ", responsável pelo(a) aluno(a) " +
                student?.name +
                ", contrata a Escola Criarte para a prestação de serviços de educação infantil na turma " +
                classroom +
                ", período " +
                shift +
                ", mediante mensalidade de " +
                Number(monthly).toLocaleString("pt-BR", {
                  style: "currency",
                  currency: "BRL",
                }) +
                ".",
              "______________________________\nResponsável",
            ].join("\n\n"),
          )
        }
      >
        Preencher texto com esses dados
      </button>
      <small>
        Revise o texto e inclua as cláusulas da escola antes de salvar.
      </small>
    </fieldset>
  );
}
