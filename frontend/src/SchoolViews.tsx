import { useLayoutEffect, useRef, useState } from "react";
import { Reply } from "./WhatsApp";
import { PhoneInput } from "./PhoneInput";
import {
  contactLabel,
  contactName,
  formatPhone,
  phoneForSave,
  phoneMatches,
} from "./phone";
import { Children, ChildEditor, childChanges } from "./Children";
import { ageLabel } from "./childAge";
import {
  calendars,
  contactKinds,
  contactProfile,
  request,
  type Data,
  type Row,
} from "./data";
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
        ageLabel(
          String(c.birthDate || ""),
          String(c.age ?? ""),
          undefined,
          String(c.ageUnit),
        ),
        c.interest,
        c.shift,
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
                    {contactName(
                      String(
                        contacts.find((c) => c.id === r.contactId)?.name || "",
                      ),
                    )}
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
export function KindHistory({ rows, id }: { rows: Data["rows"]; id: string }) {
  const changes = rows.kindChanges?.filter((change) => change.contactId === id);
  if (!changes?.length) return null;
  return (
    <details className="kind-history">
      <summary>Histórico de tipo ({changes.length})</summary>
      {changes.map((change) => (
        <p key={change.id}>
          <b>
            {contactKinds[String(change.fromKind)]} →{" "}
            {contactKinds[String(change.toKind)]}
          </b>
          <br />
          {change.authorName} · {stamp(String(change.createdAt))}
        </p>
      ))}
    </details>
  );
}

export function ContactOptions({
  choices,
  value,
}: {
  choices: Record<string, string>;
  value: string;
}) {
  return (
    <>
      {value && !Object.hasOwn(choices, value) && (
        <option value={value}>{value}</option>
      )}
      {Object.entries(choices).map(([key, label]) => (
        <option key={key} value={key}>
          {label}
        </option>
      ))}
    </>
  );
}

function legacyFields(contact: Row) {
  if (Object.hasOwn(contact, "email") || Object.hasOwn(contact, "notes"))
    return;
  const { name, kind, phone, groups } = contact;
  return { name, kind, phone, groups };
}

function ContactGroups({
  contact,
  groups,
  canEdit,
  token,
  refresh,
}: {
  contact: Row;
  groups: Row[];
  canEdit: boolean;
  token: string;
  refresh: () => Promise<void>;
}) {
  const [change, setChange] = useState<{
    id: string;
    member: boolean;
    status: "pending" | "saved" | "error";
    error?: string;
  }>();
  const selected = Array.isArray(contact.groups) ? contact.groups : [];
  const pending = change?.status === "pending";
  const checked = (group: Row) =>
    pending && change.id === group.id
      ? change.member
      : selected.includes(group.id);
  const assigned = groups.filter(checked);
  const target = groups.find((group) => group.id === change?.id);
  async function toggle(id: string, member: boolean) {
    if (pending) return;
    setChange({ id, member, status: "pending" });
    const legacy = legacyFields(contact);
    try {
      await request(token, "contacts", {
        action: "membership",
        id: contact.id,
        groupId: id,
        member,
        ...(legacy
          ? {
              ...legacy,
              groups: member
                ? [...selected, id]
                : selected.filter((key) => key !== id),
            }
          : {}),
      });
    } catch (err) {
      setChange({
        id,
        member,
        status: "error",
        error:
          err instanceof Error && !(err instanceof TypeError)
            ? err.message
            : "Confira a conexão e tente novamente.",
      });
      return;
    }
    await refresh().catch(() => undefined);
    setChange({ id, member, status: "saved" });
  }
  return (
    <section className="group-picker" aria-label="Grupos do contato">
      <div className="profile-heading">
        <h4>Grupos ({assigned.length})</h4>
        {canEdit && <a href="#contatos/grupos">Gerenciar →</a>}
      </div>
      {canEdit && groups.length ? (
        <div className="group-options" aria-busy={pending}>
          {groups.map((group) => (
            <label className="check" key={group.id}>
              <input
                type="checkbox"
                disabled={pending}
                checked={checked(group)}
                onChange={(event) => toggle(group.id, event.target.checked)}
              />
              <GroupLabel group={group} />
            </label>
          ))}
        </div>
      ) : (
        <GroupLabels groups={assigned} />
      )}
      {change &&
        target &&
        (change.status === "error" ? (
          <span role="alert">
            Falha ao salvar “{target.name}”. {change.error}
          </span>
        ) : (
          <span role="status">
            {pending ? (
              "Salvando…"
            ) : checked(target) !== change.member ? (
              "Alteração não confirmada. Atualize a ficha."
            ) : change.member ? (
              <>✓ Adicionado ao grupo “{target.name}”.</>
            ) : (
              <>✓ Removido do grupo “{target.name}”.</>
            )}
          </span>
        ))}
    </section>
  );
}

function ContactProfile({
  contact,
  rows,
  canEdit,
  token,
  refresh,
}: {
  contact: Row;
  rows: Data["rows"];
  canEdit: boolean;
  token: string;
  refresh: () => Promise<void>;
}) {
  const [editing, setEditing] = useState<Row>();
  const [childMode, setChildMode] = useState<"add" | "edit">();
  const children = rows.children.filter(
    (child) => child.contactId === contact.id,
  );
  function openProfile(mode?: "add" | "edit") {
    setError("");
    setChildMode(mode);
    setEditing(contact);
  }
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const legacy = legacyFields(contact);
  const picker = (
    <ContactGroups
      contact={contact}
      groups={rows.groups || []}
      canEdit={canEdit}
      token={token}
      refresh={refresh}
    />
  );
  const editingChildren = childMode !== undefined;
  const editor = editing && canEdit && (
    <form
      className="contact-profile"
      onSubmit={async (event) => {
        event.preventDefault();
        if (busy) return;
        const data = new FormData(event.currentTarget);
        const changes: Record<string, string> = {};
        for (const [key] of contactProfile) {
          if (!data.has(key)) continue;
          const raw = String(data.get(key) ?? "").trim();
          if (key === "name" && raw === contactName(String(editing.name)))
            continue;
          const value =
            key === "phone"
              ? phoneForSave(raw, String(editing.phone || ""))
              : raw;
          if (value !== (editing[key] || "")) changes[key] = value;
        }
        const edits = childChanges(data);
        if (edits.length && !rows.interestOptions) {
          setError(
            "A API precisa ser atualizada para salvar as crianças desta ficha.",
          );
          return;
        }
        if (!Object.keys(changes).length && !edits.length) {
          setEditing(undefined);
          setError("");
          return;
        }
        setBusy(true);
        setError("");
        try {
          await request(token, "contacts", {
            action: "profile",
            id: contact.id,
            // A API anterior exige o cadastro básico e os grupos mesmo na ficha.
            ...legacy,
            ...changes,
            children: edits,
          });
          await refresh().catch(() =>
            setError("Ficha salva. Aguardando atualização dos dados."),
          );
          setEditing(undefined);
        } catch (err) {
          setError(
            err instanceof TypeError
              ? "Falha de conexão. Confira os dados e tente novamente."
              : (err as Error).message,
          );
        } finally {
          setBusy(false);
        }
      }}
    >
      {!editingChildren &&
        contactProfile.map(([key, label, type, optional, choices]) => {
          const props = {
            name: key,
            defaultValue:
              key === "name"
                ? contactName(String(editing.name))
                : String(editing[key] || ""),
            required: !optional,
            disabled:
              busy || (!!legacy && (key === "email" || key === "notes")),
          };
          return (
            <label key={key}>
              {label}
              {key === "phone" ? (
                <PhoneInput value={props.defaultValue} disabled={busy} />
              ) : choices ? (
                <select {...props}>
                  <ContactOptions
                    choices={choices}
                    value={props.defaultValue}
                  />
                </select>
              ) : type === "textarea" ? (
                <textarea {...props} rows={4} maxLength={5000} />
              ) : (
                <input
                  {...props}
                  type={type}
                  maxLength={key === "email" ? 254 : 160}
                />
              )}
            </label>
          );
        })}
      {editingChildren && (
        <ChildEditor
          list={children}
          rooms={rows.interestOptions || []}
          add={childMode === "add"}
        />
      )}
      {!editingChildren && legacy && (
        <small>Esta versão da API ainda não salva e-mail e observações.</small>
      )}
      {error && (
        <p role="alert" className="wa-warning">
          {error}
        </p>
      )}
      <div className="tools">
        <button className="btn sm" disabled={busy}>
          {busy ? "Salvando…" : "Salvar ficha"}
        </button>
        <button
          type="button"
          className="chip"
          disabled={busy}
          onClick={() => {
            setEditing(undefined);
            setError("");
          }}
        >
          Cancelar
        </button>
      </div>
    </form>
  );
  return (
    <>
      <details className="profile-details">
        <summary>Ficha do contato</summary>
        {editor && !editingChildren ? (
          editor
        ) : (
          <>
            <dl className="contact-profile">
              {contactProfile.map(
                ([key, label]) =>
                  (contact[key] || key === "phone" || key === "source") && (
                    <div key={key}>
                      <dt>{label}</dt>
                      <dd>
                        {key === "kind"
                          ? contactKinds[String(contact.kind)]
                          : key === "phone" || key === "name"
                            ? formatPhone(String(contact[key] || "")) ||
                              "Não informado"
                            : contact[key] || "Não informado"}
                      </dd>
                    </div>
                  ),
              )}
            </dl>

            <div className="tools">
              {canEdit && (
                <button
                  className="chip"
                  disabled={!!editor}
                  onClick={() => openProfile()}
                >
                  Editar ficha
                </button>
              )}
              {canEdit && (
                <a href={"#contatos/" + contact.id}>Cadastro completo →</a>
              )}
            </div>
            <KindHistory rows={rows} id={contact.id} />
          </>
        )}
      </details>
      {editor && editingChildren ? (
        editor
      ) : (
        <Children
          list={children}
          rooms={rows.interestOptions || []}
          onAdd={canEdit && !editor ? () => openProfile("add") : undefined}
          onEdit={canEdit && !editor ? () => openProfile("edit") : undefined}
        />
      )}
      {!editor && error && <p role="alert">{error}</p>}
      {picker}
    </>
  );
}

export function GroupLabel({ group }: { group: Row }) {
  return (
    <span className="group-label">
      <span
        aria-hidden="true"
        style={{ backgroundColor: String(group.color) }}
      />
      {group.name}
    </span>
  );
}

export function GroupLabels({ groups }: { groups: Row[] }) {
  return groups.length ? (
    <div className="group-labels">
      {groups.map((group) => (
        <GroupLabel key={group.id} group={group} />
      ))}
    </div>
  ) : (
    <span>Sem grupos</span>
  );
}

function ContactReminder({
  contact,
  token,
  refresh,
}: {
  contact: Row;
  token: string;
  refresh: () => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");
  if (!open)
    return (
      <>
        <button
          className="chip"
          onClick={() => {
            setFeedback("");
            setOpen(true);
          }}
        >
          + Adicionar lembrete
        </button>
        {feedback && <p role="status">{feedback}</p>}
      </>
    );
  return (
    <form
      className="contact-profile"
      onSubmit={async (event) => {
        event.preventDefault();
        if (busy) return;
        const fields = new FormData(event.currentTarget);
        setBusy(true);
        setFeedback("");
        try {
          await request(token, "reminders", {
            targetType: "contacts",
            targetId: contact.id,
            rule: "DATA",
            dueAt: new Date(String(fields.get("dueAt"))).toISOString(),
            description: String(fields.get("description")).trim(),
          });
          setOpen(false);
          setFeedback("Lembrete criado.");
          await refresh().catch(() =>
            setFeedback("Lembrete criado. Atualize para ver a lista."),
          );
        } catch (error) {
          setFeedback(
            error instanceof TypeError
              ? "Falha de conexão. Confira os lembretes antes de repetir."
              : (error as Error).message,
          );
        } finally {
          setBusy(false);
        }
      }}
    >
      <strong>{contactLabel(contact)}</strong>
      <label>
        Data e hora
        <input type="datetime-local" name="dueAt" required />
      </label>
      <label>
        Descrição
        <textarea name="description" rows={2} required maxLength={1000} />
      </label>
      {feedback && <span role="alert">{feedback}</span>}
      <div className="tools">
        <button className="btn sm" disabled={busy}>
          {busy ? "Salvando…" : "Salvar lembrete"}
        </button>
        <button
          type="button"
          className="chip"
          disabled={busy}
          onClick={() => {
            setOpen(false);
            setFeedback("");
          }}
        >
          Cancelar
        </button>
      </div>
      <a href={"#lembretes/" + contact.id}>Mais opções de prazo →</a>
    </form>
  );
}

export function Inbox({
  token,
  refresh,
  rows: r,
  access,
  filter,
  select,
  search,
  save,
}: {
  token: string;
  refresh: () => Promise<void>;
  rows: Data["rows"];
  access: Data["access"];
  filter: string;
  select: (v: string) => void;
  search: string;
  save: (b: object, t?: string) => Promise<void>;
}) {
  const ids = unread(r.messages);
  const last = new Map<string, Row>();
  const query = search.trim().toLowerCase();
  const matching = new Set<string>();
  for (const m of r.messages) {
    last.set(String(m.contactId), m);
    if (query && String(m.body).toLowerCase().includes(query))
      matching.add(String(m.contactId));
  }
  const contacts = r.contacts
    .filter(
      (c) =>
        !query ||
        matching.has(c.id) ||
        phoneMatches(String(c.phone || ""), query) ||
        [c.name, c.phone, family(r.children, c.id)]
          .join(" ")
          .toLowerCase()
          .includes(query),
    )
    .sort(
      (a, b) =>
        Number(ids.has(b.id)) - Number(ids.has(a.id)) ||
        String(last.get(b.id)?.createdAt || "").localeCompare(
          String(last.get(a.id)?.createdAt || ""),
        ),
    );
  const c = r.contacts.find((c) => c.id === filter);
  const messages = r.messages.filter((m) => m.contactId === c?.id);
  const thread = useRef<HTMLDivElement>(null);
  const follow = useRef(true);
  useLayoutEffect(() => {
    follow.current = true;
  }, [c?.id]);
  useLayoutEffect(() => {
    const el = thread.current;
    if (el && (follow.current || messages.at(-1)?.direction === "SAIDA"))
      el.scrollTop = el.scrollHeight;
  }, [c?.id, messages.at(-1)?.id]);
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
            className={
              "person " +
              (person.id === c?.id ? "chosen " : "") +
              (ids.has(person.id) ? "unread" : "")
            }
          >
            <b>{contactName(String(person.name))}</b>
            {ids.has(person.id) && <span className="tag">Não lida</span>}
            <small className="preview">{last.get(person.id)?.body}</small>
            <small>
              {last.has(person.id)
                ? stamp(String(last.get(person.id)?.createdAt))
                : "Sem mensagens"}
            </small>
            <small>{family(r.children, person.id)}</small>
          </button>
        ))}
      </aside>
      <section className="card chat-panel">
        <div className="tools">
          <h3>{c ? contactName(String(c.name)) : "Atendimento"}</h3>
          {c?.kind && (
            <span className="tag">{contactKinds[String(c.kind)]}</span>
          )}
          {c && ids.has(c.id) && access.atendimento === "EDITAR" && (
            <button
              className="chip"
              onClick={() => save({ action: "read", contactId: c.id })}
            >
              Marcar como lida
            </button>
          )}
        </div>
        <div
          className="thread"
          ref={thread}
          role="log"
          onScroll={(e) => {
            const el = e.currentTarget;
            follow.current =
              el.scrollHeight - el.clientHeight - el.scrollTop < 60;
          }}
        >
          {!messages.length && (
            <p>
              {c
                ? "Nenhuma conversa registrada."
                : "Selecione uma conversa para começar."}
            </p>
          )}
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
                  ? m.authorName
                    ? "WhatsApp · " + m.authorName
                    : "WhatsApp"
                  : m.authorName
                    ? "Registrado por " + m.authorName
                    : "Autoria não registrada"}
              </small>
            </article>
          ))}
        </div>
        {c && access.atendimento === "EDITAR" && (
          <>
            <Reply
              key={c.id}
              token={token}
              contactId={c.id}
              refresh={refresh}
              lastIncomingId={
                messages.filter((m) => m.direction === "ENTRADA").at(-1)?.id
              }
            />
            <details key={"local-" + c.id}>
              <summary>Registro interno · não envia pelo WhatsApp</summary>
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
            </details>
          </>
        )}
      </section>
      <aside className="card contact-panel" key={c?.id || "empty"}>
        {(!c || access.contatos === "NENHUM") && <h3>Ficha do contato</h3>}
        {c ? (
          <>
            {access.contatos === "NENHUM" ? (
              <b>{contactName(String(c.name))}</b>
            ) : (
              <ContactProfile
                contact={c}
                rows={r}
                canEdit={access.contatos === "EDITAR"}
                token={token}
                refresh={refresh}
              />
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
            <h4>Lembretes</h4>
            {access.atendimento === "EDITAR" && (
              <ContactReminder contact={c} token={token} refresh={refresh} />
            )}
            {r.reminders
              .filter(
                (x) =>
                  !x.completedAt &&
                  !!x.dueAt &&
                  ((x.targetType === "contacts" && x.targetId === c.id) ||
                    (x.targetType === "stages" && x.targetId === stage?.id) ||
                    (x.targetType === "groups" &&
                      groups?.some((g) => g.id === x.targetId))),
              )
              .map((x) => (
                <p key={x.id}>
                  {x.description} · {stamp(String(x.dueAt))}
                </p>
              ))}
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
