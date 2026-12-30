import { Overview, SalesMetrics, activeIn, Stats, isoDay } from "./Overview";
import {
  Calendar,
  ContactOptions,
  GroupLabel,
  GroupLabels,
  KindHistory,
  Inbox,
  ContractFields,
  printContract,
  family,
} from "./SchoolViews";
import { statuses, sourceOptions } from "./data";
import {
  contactFilter,
  emptyContactFilters,
  leadSourceOptions,
} from "./contactFilters";
import { ChildFields, ChildEditor, childChanges, vacancies } from "./Children";
import { ageLabel } from "./childAge";
import { PhoneInput } from "./PhoneInput";
import { contactLabel, contactName, formatPhone, phoneForSave } from "./phone";
import { AccessMatrix } from "./AccessMatrix";
import { pageAreas, type Matrix } from "./data";
import { useEffect, useState, type FormEvent } from "react";
import { forms, request, type Data, type Field, type Row } from "./data";
const money = (n: number) =>
  n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const local = (date = new Date()) =>
  new Date(+date - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
const day = (d: string) => d.slice(0, 10).split("-").reverse().join("/");
const when = (d: string) =>
  new Date(d).toLocaleString("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  });
const total = (sales: Row[]) =>
  money(
    sales.reduce((sum, r) => sum + Number(r.quantity) * Number(r.unitPrice), 0),
  );
const value = (r: Row, k: string) => String(r[k] ?? "");
type Props = {
  data: Data;
  page: string[];
  token: string;
  refresh: () => Promise<void>;
  logout: (message?: string) => void;
};

export function Workspace({ data, page, token, refresh, logout }: Props) {
  const { access, user } = data;
  const rows = { ...data.rows };
  rows.contacts ??= rows.contactOptions;
  rows.students ??= rows.studentOptions;
  rows.products ??= rows.productOptions;
  rows.children ??= [];
  const [matrix, setMatrix] = useState<Matrix>();
  const [profile, setProfile] = useState("COMERCIAL");

  const tabs = page.slice(4);
  const [resource, setResource] = useState(
    location.hash === "#contatos/grupos" && tabs.includes("groups")
      ? "groups"
      : tabs[0],
  );
  const [editing, setEditing] = useState<Row | null>(null);
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState(emptyContactFilters);

  const focusId = location.hash.split("/")[1];
  const focused = rows.contacts?.find((c) => c.id === focusId);
  const [filter, setFilter] = useState(
    resource === "messages"
      ? focused?.id || ""
      : resource === "sales"
        ? isoDay().slice(0, 7)
        : "",
  );
  useEffect(() => {
    if (!focused || access[pageAreas[page[0]]] !== "EDITAR") return;
    if (resource === "contacts") open(focused);
    if (resource === "events")
      open({
        id: "",
        calendar: "VISITAS",
        title: "Visita · " + focused.name,
        contactId: focused.id,
      });
    if (resource === "reminders")
      open({ id: "", targetId: focused.id, targetType: "contacts" });
  }, []);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [target, setTarget] = useState("contacts");
  const [rule, setRule] = useState("DATA");
  const [student, setStudent] = useState("");
  const [content, setContent] = useState("");
  const [product, setProduct] = useState("");
  const [quantity, setQuantity] = useState(1);
  useEffect(() => {
    if (editing)
      document.getElementById("editor")?.scrollIntoView({ block: "nearest" });
  }, [editing]);

  if (!resource)
    return (
      <>
        {notice && <span role="status">{notice}</span>}
        {error && <p role="alert">{error}</p>}
        <Overview
          data={data}
          busy={busy}
          save={(body) => save(body, "dashboard")}
        />
      </>
    );
  const config = forms[resource];
  const records = rows[resource] || [];

  const writable =
    resource === "users"
      ? !!data.rows.users
      : access[pageAreas[page[0]]] === "EDITAR";
  const visibleFields = config.fields.filter(
    ([key]) => key !== "stageId" || access.funil !== "NENHUM",
  );
  const editFields = visibleFields.filter(
    ([key]) =>
      !(resource === "contacts" && key === "kind" && !editing?.id) &&
      (key !== "stageId" || access.funil === "EDITAR") &&
      (key !== "dueAt" || rule === "DATA"),
  );
  const lookup = (table: string, id: string) =>
    rows[table]?.find((r) => r.id === id);
  const label = (table: string, id: string) => {
    const record = lookup(table, id);
    if (resource === "reminders" && table === "contacts" && record)
      return contactLabel(record);
    const name = String(record?.name || "—");
    return table === "contacts" ? contactName(name) : name;
  };
  const display = (r: Row, [k, , type, , options]: Field) => {
    if (resource === "children" && k === "age")
      return (
        ageLabel(
          String(r.birthDate || ""),
          String(r.age ?? ""),
          undefined,
          String(r.ageUnit),
        ) || "—"
      );
    if (resource === "children" && k === "classroomId") {
      const room = lookup("interestOptions", String(r.classroomId));
      return room
        ? [vacancies(Number(room.available)), room.shift]
            .filter(Boolean)
            .join(" · ")
        : "—";
    }
    if (resource === "users" && k === "role" && r.role === "GESTOR")
      return r.owner === "true" ? "Master principal" : "Master";
    const v = value(r, k);
    if (k === "rule" && !v)
      return r.parentId ? "Automático" : "Data específica";
    if (!v) return "—";
    if (resource === "contacts" && (k === "phone" || k === "name"))
      return formatPhone(v);
    if (type === "multi")
      return (r[k] as string[]).map((id) => label(k, id)).join(", ");
    if (type === "target") return label(String(r.targetType), v);
    if (type === "datetime-local") return when(v);
    if (type === "date") return day(v);
    if (type === "money") return money(Number(v));
    if (type && rows[type]) return label(type, v);
    return options && Object.hasOwn(options, v) ? options[v] : v;
  };
  function open(r: Row = { id: "" }) {
    setTarget(String(r.targetType || "contacts"));
    setRule(String(r.rule || "DATA"));
    setStudent("");
    setContent("");
    setProduct("");
    setQuantity(1);
    setError("");
    setNotice("");

    if (resource === "users") {
      const role = String(r.role || "COMERCIAL");
      setProfile(role);
      setMatrix(data.permissions[r.id] || data.presets?.[role]);
    }
    setEditing(r);
  }
  async function save(body: object, table = resource) {
    if (busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await request(token, table, body);
      setEditing(null);
      setNotice(result.notice || "Alteração salva.");
      await refresh();
    } catch (e) {
      const msg =
        e instanceof TypeError
          ? "Falha de conexão. Confira os dados antes de repetir."
          : (e as Error).message;
      if (msg.startsWith("Sessão")) logout(msg);
      else setError(msg);
    } finally {
      setBusy(false);
    }
  }
  function confirmMaster(email: string) {
    return confirm(
      "Tornar " +
        email +
        " Master? Essa pessoa terá acesso total, inclusive a Usuários e permissões, e poderá promover outros masters e gerenciar o WhatsApp da escola.",
    );
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fields = new FormData(e.currentTarget);
    const body: Record<string, unknown> = { id: editing?.id };
    for (const [k, , type] of editFields) {
      if (type === "readonly") continue;
      const raw = String(fields.get(k) || "");
      if (
        resource === "contacts" &&
        k === "name" &&
        editing?.id &&
        raw === contactName(String(editing.name))
      ) {
        body.name = editing.name;
        continue;
      }
      if (
        resource === "contacts" &&
        k === "kind" &&
        raw === editing?.kind &&
        rows.kindChanges
      )
        continue;
      if (resource === "contacts" && k === "phone") {
        body.phone = phoneForSave(raw, String(editing?.phone || ""));
        continue;
      }
      body[k] =
        type === "multi"
          ? fields.getAll(k)
          : type === "datetime-local" && raw
            ? new Date(raw).toISOString()
            : raw;
    }
    if (resource === "contacts" && !editing?.id) body.kind = "LEAD";
    if (resource === "contacts") body.children = childChanges(fields);
    if (resource === "children") body.ageUnit = fields.get("ageUnit") || "anos";
    if (
      !rows.interestOptions &&
      (resource === "children" ||
        (Array.isArray(body.children) && body.children.length))
    ) {
      setError(
        "A API precisa ser atualizada para salvar as crianças desta ficha.",
      );
      return;
    }
    if (resource === "users") {
      if (profile === "GESTOR") {
        if (
          (editing?.role !== "GESTOR" || editing?.email !== body.email) &&
          !confirmMaster(String(body.email))
        )
          return;
      } else body.areaAccess = matrix;
    }
    void save(body);
  }
  const input = ([k, title, type = "text", optional, choices]: Field) => {
    const raw = editing ? value(editing, k) : "";
    const initial =
      type === "datetime-local" && raw
        ? local(new Date(raw))
        : type === "date"
          ? raw.slice(0, 10) || (k === "soldAt" ? local().slice(0, 10) : "")
          : raw ||
            (k === "position" ? records.length + 1 : k === "quantity" ? 1 : "");
    const props = {
      name: k,
      defaultValue:
        resource === "contacts" && k === "name" ? contactName(raw) : initial,
      required: k === "buyer" ? !student : !optional,
    };
    const table = type === "target" ? target : type;
    if (k === "phone")
      return (
        <label key={k}>
          {title}
          <PhoneInput value={raw} required={!optional} />
        </label>
      );
    if (type === "target" && !rows[table])
      return <p key={k}>Escolha um destino disponível.</p>;
    if (type === "readonly")
      return (
        <div key={k}>
          {title} · {choices?.[raw] || raw}
        </div>
      );
    if (type === "color")
      return (
        <label key={k}>
          {title}
          <input
            {...props}
            type="color"
            className="group-color"
            defaultValue={raw || "#2563eb"}
          />
        </label>
      );
    if (type === "multi") {
      const options = (
        <>
          {k === "groups" && !!rows[k].length && (
            <small>Salve o contato para confirmar a seleção.</small>
          )}
          {rows[k].map((r) => (
            <label className="check" key={r.id}>
              <input
                name={k}
                type="checkbox"
                value={r.id}
                defaultChecked={!!editing?.[k]?.includes(r.id)}
              />
              {k === "groups" ? <GroupLabel group={r} /> : r.name}
            </label>
          ))}
          {!rows[k].length && "Nenhum cadastro."}
        </>
      );
      return k === "groups" ? (
        <div key={k} className="contact-groups">
          <span id="contact-groups-label">{title}</span>
          <div
            className="group-options"
            role="group"
            aria-labelledby="contact-groups-label"
          >
            {options}
          </div>
        </div>
      ) : (
        <fieldset key={k}>
          <legend>{title}</legend>
          {options}
        </fieldset>
      );
    }
    return (
      <label key={k}>
        {title}
        {choices || rows[table] ? (
          <select
            key={table}
            {...props}
            onChange={(e) => {
              const v = e.target.value;
              if (k === "role") {
                setProfile(v);
                setMatrix(data.presets?.[v]);
              }
              if (k === "targetType") setTarget(v);
              if (k === "rule") setRule(v);
              if (k === "studentId") {
                setStudent(v);
                setContent("");
              }
              if (k === "productId") setProduct(v);
            }}
          >
            {k === "shift" && resource === "classrooms" && (
              <option value="">Selecione o período</option>
            )}
            {choices && resource === "contacts" ? (
              <ContactOptions choices={choices} value={raw} />
            ) : choices ? (
              Object.entries(choices)
                .filter(([v]) => k !== "targetType" || !!rows[v])
                .map(([v, t]) => (
                  <option key={v} value={v}>
                    {t}
                  </option>
                ))
            ) : (
              <>
                <option value="">
                  {optional
                    ? "Nenhum"
                    : rows[table].length
                      ? "Selecione"
                      : "Cadastre primeiro em " + forms[table].title}
                </option>
                {rows[table].map((r) => (
                  <option key={r.id} value={r.id}>
                    {table === "contacts" ? contactLabel(r) : r.name}
                    {table === "products" ? " · " + money(Number(r.price)) : ""}
                  </option>
                ))}
              </>
            )}
          </select>
        ) : type === "textarea" ? (
          k === "content" ? (
            <textarea
              required
              name={k}
              rows={10}
              value={content}
              onChange={(e) => setContent(e.target.value)}
            />
          ) : (
            <textarea {...props} rows={4} />
          )
        ) : (
          <input
            {...props}
            type={type === "money" ? "number" : type}
            list={k === "category" ? "categories" : undefined}
            autoComplete="off"
            min={type === "number" ? 1 : type === "money" ? 0 : undefined}
            step={type === "money" ? "0.01" : undefined}
            onChange={(e) => {
              if (k === "quantity") setQuantity(+e.target.value);
            }}
          />
        )}
      </label>
    );
  };
  const studentRow = lookup("students", student);

  const extra =
    resource === "contacts"
      ? ["Crianças e turmas", ...(rows.messages ? ["Último contato"] : [])]
      : resource === "classrooms"
        ? ["Ocupadas", "Disponíveis"]
        : resource === "sales"
          ? ["Preço unitário", "Total"]
          : [];
  const contacts =
    resource === "contacts"
      ? contactFilter(rows.children, filters, rows.messages)
      : null;
  const matches = records.filter((r) => {
    if (contacts)
      return contacts.matches(r, () =>
        visibleFields.map((field) => display(r, field)),
      );
    if (resource === "students" && filter && r.status !== filter) return false;
    if (filter && resource === "messages" && r.contactId !== filter)
      return false;
    if (
      filter &&
      resource === "events" &&
      local(new Date(String(r.startsAt))).slice(0, 10) !== filter
    )
      return false;
    if (filter && resource === "sales" && !String(r.soldAt).startsWith(filter))
      return false;
    return visibleFields.some((f) =>
      display(r, f).toLowerCase().includes(search.toLowerCase()),
    );
  });
  const actions = (r: Row) =>
    writable &&
    !config.fixed &&
    !(resource === "users" && (r.id === user.id || r.owner === "true")) && (
      <div className="tools">
        {resource === "reminders" && !r.completedAt && !r.rule && (
          <button
            className="btn sm"
            onClick={() => save({ id: r.id, action: "complete" })}
          >
            Concluir
          </button>
        )}
        <button className="btn ghost sm" onClick={() => open(r)}>
          Editar
        </button>
        {resource === "users" &&
          r.role !== "GESTOR" &&
          r.active === "true" &&
          r.invitationPending === "false" && (
            <button
              className="btn sm"
              onClick={() => {
                if (confirmMaster(String(r.email)))
                  void save({ id: r.id, action: "promote", email: r.email });
              }}
            >
              Tornar Master
            </button>
          )}
        {resource === "users" &&
          r.active === "true" &&
          r.invitationPending === "true" && (
            <button
              className="btn sm"
              onClick={() => save({ id: r.id, action: "resend" })}
            >
              Reenviar convite
            </button>
          )}
        {resource === "users" && (
          <button
            className="btn ghost sm"
            onClick={() => {
              const active = r.active !== "true";
              if (
                confirm(
                  (active ? "Reativar" : "Desativar") +
                    " o acesso de " +
                    r.name +
                    "?" +
                    (!active
                      ? " O histórico de atendimentos será mantido."
                      : ""),
                )
              )
                void save({
                  id: r.id,
                  name: r.name,
                  email: r.email,
                  role: r.role,
                  active,
                });
            }}
          >
            {r.active === "true" ? "Desativar" : "Reativar"}
          </button>
        )}
        {resource !== "users" && (
          <button
            className="btn ghost sm"
            onClick={() => {
              if (
                confirm(
                  resource === "groups"
                    ? `Excluir o grupo “${r.name}”? Os contatos serão mantidos.`
                    : "Excluir este registro? Esta ação é permanente.",
                )
              )
                void save({ id: r.id, action: "delete" });
            }}
          >
            Excluir
          </button>
        )}
      </div>
    );
  return (
    <fieldset className="flow live" disabled={busy}>
      {tabs.length > 1 && (
        <div className="chips">
          {tabs.map((t) => (
            <button
              key={t}
              className={"chip " + (resource === t ? "on" : "")}
              onClick={() => {
                setResource(t);
                setEditing(null);
                setSearch("");
                setFilter("");
                setFilters(emptyContactFilters);
                setError("");
                setNotice("");
              }}
            >
              {forms[t].title}
            </button>
          ))}
        </div>
      )}
      <div className="tools">
        <h2>{config.title}</h2>
        {resource === "students" && (
          <select
            aria-label="Situação do aluno"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="">Todas as situações</option>
            {Object.entries(statuses).map(([v, n]) => (
              <option key={v} value={v}>
                {n}
              </option>
            ))}
          </select>
        )}
        {contacts && (
          <small role="status">
            {matches.length} de {records.length} contatos
          </small>
        )}
        {resource === "messages" && (
          <select
            aria-label="Contato"
            value={filter}
            onChange={(e) => {
              setFilter(e.target.value);
              setSearch("");
              if (!e.target.value && focusId) location.hash = "conversas";
            }}
          >
            <option value="">Todos os contatos</option>
            {rows.contacts.map((c) => (
              <option key={c.id} value={c.id}>
                {contactName(String(c.name))}
              </option>
            ))}
          </select>
        )}
        {["events", "sales"].includes(resource) && (
          <input
            aria-label="Período"
            type={resource === "events" ? "date" : "month"}
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
        )}
        {resource !== "stages" && !contacts && (
          <input
            type="search"
            value={search}
            aria-label="Buscar"
            placeholder="Buscar…"
            onChange={(e) => setSearch(e.target.value)}
          />
        )}
        {writable && resource !== "messages" && config.create && (
          <button className="btn sm" onClick={() => open()}>
            + {config.create}
          </button>
        )}
      </div>
      {contacts && (
        <div
          className="card contact-filters"
          role="search"
          aria-label="Filtrar contatos"
        >
          <label>
            Buscar
            <input
              type="search"
              placeholder="Nome ou telefone"
              value={filters.search}
              onChange={(e) =>
                setFilters({ ...filters, search: e.target.value })
              }
            />
          </label>
          <label>
            Origem do lead
            <select
              value={filters.source}
              onChange={(e) =>
                setFilters({ ...filters, source: e.target.value })
              }
            >
              <option value="">Todas as origens</option>
              <option value="—">Não informada</option>
              {leadSourceOptions(records, Object.keys(sourceOptions)).map(
                ([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ),
              )}
            </select>
          </label>
          <label>
            Grupo
            <select
              value={filters.group}
              onChange={(e) =>
                setFilters({ ...filters, group: e.target.value })
              }
            >
              <option value="">Todos os grupos</option>
              {rows.groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Tipo
            <select
              value={filters.kind}
              onChange={(e) => setFilters({ ...filters, kind: e.target.value })}
            >
              <option value="">Todos os tipos</option>
              <option value="LEAD">Leads</option>
              <option value="CLIENTE">Clientes</option>
            </select>
          </label>
          <label>
            Turma de interesse
            <select
              value={filters.interest}
              onChange={(e) =>
                setFilters({ ...filters, interest: e.target.value })
              }
            >
              <option value="">Todas as turmas</option>
              {contacts.interests.map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          {rows.stages && (
            <label>
              Etapa do funil
              <select
                value={filters.stage}
                onChange={(e) =>
                  setFilters({ ...filters, stage: e.target.value })
                }
              >
                <option value="">Todas as etapas</option>
                <option value="none">Sem etapa</option>
                {rows.stages.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {rows.messages && (
            <label>
              Último contato
              <select
                value={filters.period}
                onChange={(e) =>
                  setFilters({
                    ...filters,
                    period: e.target.value,
                    from: "",
                    to: "",
                  })
                }
              >
                <option value="">Qualquer período</option>
                <option value="today">Hoje</option>
                <option value="week">Esta semana</option>
                <option value="month">Este mês</option>
                <option value="custom">Período personalizado</option>
                <option value="never">Sem contato</option>
              </select>
            </label>
          )}
          {rows.messages && filters.period === "custom" && (
            <>
              <label>
                Data inicial
                <input
                  type="date"
                  value={filters.from}
                  max={filters.to || undefined}
                  onChange={(e) =>
                    setFilters({ ...filters, from: e.target.value })
                  }
                />
              </label>
              <label>
                Data final
                <input
                  type="date"
                  value={filters.to}
                  min={filters.from || undefined}
                  onChange={(e) =>
                    setFilters({ ...filters, to: e.target.value })
                  }
                />
              </label>
            </>
          )}
          <button
            className="chip"
            type="button"
            disabled={!Object.values(filters).some(Boolean)}
            onClick={() => setFilters(emptyContactFilters)}
          >
            Limpar filtros
          </button>
          {contacts.invalidRange && (
            <p role="alert">
              A data inicial deve ser anterior ou igual à data final.
            </p>
          )}
        </div>
      )}
      {resource === "events" && (
        <p>
          Agenda interna da escola. Os compromissos ficam disponíveis para a
          equipe com acesso à Agenda.
        </p>
      )}
      {resource === "sales" && (
        <SalesMetrics sales={matches} products={rows.products} />
      )}

      {resource === "events" && (
        <Calendar
          events={records}
          contacts={rows.contacts}
          selected={filter}
          select={setFilter}
          edit={writable ? open : undefined}
        />
      )}
      {resource === "reminders" && (
        <Stats
          items={[
            [
              "Pendentes",
              records.filter((x) => !x.completedAt && !x.rule).length,
            ],
            ["Regras automáticas", records.filter((x) => x.rule).length],
            [
              "Em atraso",
              records.filter(
                (x) =>
                  !x.completedAt &&
                  x.dueAt &&
                  Date.parse(String(x.dueAt)) < Date.now(),
              ).length,
            ],
            ["Concluídos", records.filter((x) => x.completedAt).length],
          ]}
        />
      )}
      {resource === "students" && (
        <Stats
          items={Object.entries(statuses).map(([v, n]) => [
            n,
            records.filter((x) => x.status === v).length,
          ])}
        />
      )}
      {notice && <span role="status">{notice}</span>}
      {editing && writable && (
        <form
          id="editor"
          className="card form"
          key={resource + editing.id}
          onSubmit={submit}
        >
          <h3>{editing.id ? "Editar registro" : config.create}</h3>
          {resource === "users" && (
            <p>
              {editing.id
                ? "Alterar o e-mail exige uma nova senha pelo convite enviado ao novo endereço."
                : "A pessoa receberá um convite por e-mail para definir a própria senha. Contas inativas só recebem o convite ao serem ativadas."}
            </p>
          )}
          {resource === "contacts" && !editing.id && (
            <p>Todo contato novo começa como lead.</p>
          )}
          <datalist id="categories">
            {["Uniforme", "Material", "Evento", "Outros"].map((o) => (
              <option key={o}>{o}</option>
            ))}
          </datalist>
          <div
            className={
              resource === "contacts" ? "grid g2 contact-fields" : "grid g2"
            }
          >
            {resource === "children" ? (
              <>
                {editFields
                  .filter(([key]) => key === "name" || key === "contactId")
                  .map(input)}
                <ChildFields
                  child={editing}
                  rooms={rows.interestOptions || []}
                />
              </>
            ) : (
              editFields.map(input)
            )}
          </div>
          {resource === "contacts" && (
            <ChildEditor
              list={rows.children.filter(
                (child) => child.contactId === editing.id,
              )}
              rooms={rows.interestOptions || []}
            />
          )}
          {resource === "contacts" && editing.id && (
            <KindHistory rows={rows} id={editing.id} />
          )}
          {resource === "contracts" && (
            <ContractFields
              key={student}
              student={studentRow}
              rooms={rows.classrooms}
              update={setContent}
            />
          )}
          {resource === "reminders" && rule !== "DATA" && (
            <p>
              {rule === "ENTRADA"
                ? "Escolha um grupo ou uma etapa. Cada nova entrada gerará um lembrete individual para dois dias depois."
                : "O lembrete será agendado três dias após a última mensagem enviada. Uma resposta cancela o retorno pendente."}
            </p>
          )}
          {resource === "reminders" && rule === "DATA" && (
            <div className="tools">
              <span>Atalhos de data</span>
              {[
                [1, "Amanhã"],
                [3, "Em 3 dias"],
                [7, "Em 1 semana"],
                [6, "Em 6 meses"],
                [8, "Em 8 meses"],
              ].map(([n, title]) => (
                <button
                  key={n}
                  className="chip"
                  type="button"
                  onClick={(e) => {
                    const d = new Date();
                    if (n === 6 || n === 8)
                      d.setMonth(d.getMonth() + Number(n));
                    else d.setDate(d.getDate() + Number(n));
                    const el = e.currentTarget.form?.elements.namedItem(
                      "dueAt",
                    ) as HTMLInputElement;
                    el.value = local(d);
                  }}
                >
                  {title}
                </button>
              ))}
            </div>
          )}
          {resource === "users" && profile === "GESTOR" && (
            <p>
              <strong>Acesso total.</strong> O perfil Master pode acessar
              Usuários e permissões, editar todas as áreas, gerenciar o WhatsApp
              e conceder acesso Master a outros usuários. A conta principal é
              protegida.
            </p>
          )}
          {resource === "users" && profile !== "GESTOR" && matrix && (
            <AccessMatrix
              value={matrix}
              onChange={setMatrix}
              restore={() => setMatrix(data.presets?.[profile])}
            />
          )}
          {studentRow && rows.classrooms && (
            <p>
              {studentRow.name} · {studentRow.guardian} ·{" "}
              {label("classrooms", String(studentRow.classroomId))}
            </p>
          )}
          {product && (
            <b>
              Total ·{" "}
              {money(Number(lookup("products", product)?.price) * quantity)}
            </b>
          )}
          {content && (
            <details open>
              <summary>Prévia do contrato</summary>
              <p className="preserve">{content}</p>
              <button
                type="button"
                className="btn ghost sm"
                onClick={() => printContract(content)}
              >
                Imprimir contrato
              </button>
            </details>
          )}
          <div className="tools">
            <button className="btn">Salvar</button>
            <button
              type="button"
              className="btn ghost"
              onClick={() => {
                setEditing(null);
                setError("");
              }}
            >
              Cancelar
            </button>
          </div>
        </form>
      )}
      {error && <p role="alert">{error}</p>}
      {resource === "messages" ? (
        <Inbox
          token={token}
          refresh={refresh}
          rows={rows}
          access={access}
          filter={filter}
          select={setFilter}
          search={search}
          save={save}
        />
      ) : resource === "stages" ? (
        <div className="pipeline">
          {[...records, { id: "", name: "Sem etapa" } as Row].map((stage) => {
            const list = rows.contacts.filter((c) => c.stageId === stage.id);
            return (
              <section className="card" key={stage.id}>
                <h3>
                  {stage.name} · {list.length}
                </h3>
                {stage.id && actions(stage)}
                {list.map((c) => (
                  <div className="lead" key={c.id}>
                    <b>{contactName(String(c.name))}</b>
                    <p>{family(rows.children, c.id)}</p>
                    <small>{c.source}</small>
                    {rows.messages && (
                      <p>
                        <a href={"#conversas/" + c.id}>Abrir conversa →</a>
                      </p>
                    )}
                    {writable && (
                      <select
                        aria-label={"Etapa de " + c.name}
                        value={stage.id}
                        onChange={(e) =>
                          save(
                            {
                              id: c.id,
                              action: "move",
                              stageId: e.target.value,
                            },
                            "contacts",
                          )
                        }
                      >
                        <option value="">Sem etapa</option>
                        {records.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                ))}
              </section>
            );
          })}
        </div>
      ) : (
        <div className="card scroll">
          <table>
            <thead>
              <tr>
                {visibleFields.map((f) => (
                  <th key={f[0]}>{f[1]}</th>
                ))}
                {extra.map((title) => (
                  <th key={title}>{title}</th>
                ))}
                <th>Detalhes</th>
              </tr>
            </thead>
            <tbody>
              {!matches.length && (
                <tr>
                  <td
                    className="empty"
                    colSpan={visibleFields.length + extra.length + 1}
                  >
                    {records.length
                      ? "Nenhum resultado para este filtro."
                      : "Nenhum registro até o momento."}
                  </td>
                </tr>
              )}
              {matches.map((r) => (
                <tr
                  key={r.id}
                  className={
                    contacts && rows.messages ? "contact-row" : undefined
                  }
                  onClick={
                    contacts && rows.messages
                      ? (event) => {
                          if (
                            (event.target as Element).closest(
                              "a, button, input, select, textarea, summary",
                            ) ||
                            window.getSelection()?.toString()
                          )
                            return;
                          location.hash = "conversas/" + r.id;
                        }
                      : undefined
                  }
                >
                  {visibleFields.map((f) => (
                    <td key={f[0]}>
                      {contacts && rows.messages && f[0] === "name" ? (
                        <a href={"#conversas/" + r.id}>
                          {contactName(String(r.name))}
                        </a>
                      ) : resource === "contacts" && f[0] === "groups" ? (
                        <GroupLabels
                          groups={rows.groups.filter((g) =>
                            r.groups.includes(g.id),
                          )}
                        />
                      ) : resource === "groups" && f[0] === "color" ? (
                        <span className="group-label">
                          <span
                            aria-hidden="true"
                            style={{ backgroundColor: String(r.color) }}
                          />
                          {r.color}
                        </span>
                      ) : f[0] === "content" ? (
                        <details>
                          <summary>Ler contrato</summary>
                          <button
                            className="btn ghost sm"
                            onClick={() => printContract(String(r.content))}
                          >
                            Imprimir contrato
                          </button>
                          <p className="preserve">{r.content}</p>
                          <button
                            className="btn ghost sm"
                            onClick={() => {
                              const href = URL.createObjectURL(
                                new Blob([String(r.content)], {
                                  type: "text/plain",
                                }),
                              );
                              const a = document.createElement("a");
                              a.href = href;
                              a.download = "contrato.txt";
                              a.click();
                              setTimeout(() => URL.revokeObjectURL(href), 1000);
                            }}
                          >
                            Baixar texto
                          </button>
                        </details>
                      ) : resource === "users" && f[0] === "active" ? (
                        <span
                          className={"tag " + (r.active === "true" ? "g" : "r")}
                        >
                          {display(r, f)}
                        </span>
                      ) : (
                        display(r, f)
                      )}
                    </td>
                  ))}
                  {resource === "classrooms" && (
                    <>
                      <td>{activeIn(rows.students, r.id)}</td>
                      <td>
                        {vacancies(
                          Number(r.capacity) - activeIn(rows.students, r.id),
                        )}
                      </td>
                    </>
                  )}
                  {resource === "contacts" && (
                    <>
                      <td>{family(rows.children, r.id) || "—"}</td>
                      {rows.messages && <td>{contacts?.lastContact(r.id)}</td>}
                    </>
                  )}
                  {resource === "sales" && (
                    <>
                      <td>{money(Number(r.unitPrice))}</td>
                      <td>{total([r])}</td>
                    </>
                  )}
                  <td>
                    {resource === "contacts" && rows.messages && (
                      <a href={"#conversas/" + r.id}>Abrir conversa →</a>
                    )}
                    {resource === "reminders" &&
                      (r.rule
                        ? "Regra ativa"
                        : r.completedAt
                          ? "Concluído"
                          : Date.parse(String(r.dueAt)) < Date.now()
                            ? "Em atraso"
                            : "Pendente")}
                    {r.createdAt && when(String(r.createdAt))}

                    {resource === "users" && r.id === user.id && (
                      <small>Sua conta</small>
                    )}
                    {resource === "users" &&
                      r.active === "true" &&
                      r.invitationPending === "true" && (
                        <p>
                          {!r.invitationSentAt
                            ? "Envio pendente"
                            : Date.parse(String(r.invitationExpiresAt)) <=
                                Date.now()
                              ? "Convite expirado"
                              : "Aguardando definição da senha"}
                        </p>
                      )}
                    {actions(r)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </fieldset>
  );
}
