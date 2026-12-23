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

function Overview({
  data,
  save,
  busy,
}: {
  data: Data;
  save: (body: object) => Promise<void>;
  busy: boolean;
}) {
  const rows = data.rows;
  const [note, setNote] = useState(data.dashboardNote || "");
  const [period, setPeriod] = useState(local().slice(0, 7));
  const sales = rows.sales?.filter((r) => String(r.soldAt).startsWith(period));
  const pending = rows.reminders?.filter((r) => !r.completedAt);
  const upcoming = rows.events?.filter(
    (e) => Date.parse(String(e.endsAt)) >= Date.now(),
  );

  const kpis = [
    ...(rows.groups ? [[rows.contacts.length, "Contatos", "contatos"]] : []),
    ...(pending ? [[pending.length, "Lembretes pendentes", "lembretes"]] : []),
    ...(rows.classrooms
      ? [[rows.students.length, "Alunos matriculados", "cadastros"]]
      : []),
    ...(sales ? [[total(sales), "Vendas no mês selecionado", "vendas"]] : []),
  ];
  return (
    <div className="flow">
      {data.access.dashboard === "EDITAR" ? (
        <form
          className="card form"
          onSubmit={(e) => {
            e.preventDefault();
            void save({ note });
          }}
        >
          <label>
            Anotação pessoal
            <textarea
              value={note}
              rows={2}
              maxLength={1000}
              onChange={(e) => setNote(e.target.value)}
            />
          </label>
          <button
            className="btn sm"
            disabled={busy || note.trim() === (data.dashboardNote || "")}
          >
            Salvar anotação
          </button>
        </form>
      ) : (
        data.dashboardNote && (
          <section className="card">
            <h3>Anotação pessoal</h3>
            <p className="preserve">{data.dashboardNote}</p>
          </section>
        )
      )}
      {!kpis.length && !upcoming && !rows.stages && (
        <p>Sem indicadores disponíveis para as áreas autorizadas.</p>
      )}
      <div className="grid g4">
        {kpis.map(([n, label, link]) => (
          <a key={label} href={"#" + link} className="card kpi">
            <b>{n}</b>
            <span>{label}</span>
          </a>
        ))}
      </div>
      <div className="grid g2">
        {upcoming && (
          <section className="card">
            <h3>Próximos compromissos</h3>
            {upcoming.slice(0, 6).map((e) => (
              <a className="record" key={e.id} href="#agenda">
                {e.title}
                <small>{when(String(e.startsAt))}</small>
              </a>
            ))}
            {!upcoming.length && <p>Nenhum compromisso agendado.</p>}
          </section>
        )}{" "}
        {pending && (
          <section className="card">
            <h3>Próximos retornos</h3>
            {pending.slice(0, 6).map((r) => (
              <a className="record" href="#lembretes" key={r.id}>
                {r.description}
                <small>{when(String(r.dueAt))}</small>
              </a>
            ))}
            {!pending.length && <p>Tudo em dia.</p>}
          </section>
        )}{" "}
        {rows.stages && (
          <section className="card">
            <h3>Funil de matrículas</h3>
            {[...rows.stages, { name: "Sem etapa", id: "" }].map((s) => (
              <a key={s.id} className="record" href="#funil">
                {s.name}
                <b>
                  {
                    (rows.contacts || rows.contactOptions).filter(
                      (c) => c.stageId === s.id,
                    ).length
                  }
                </b>
              </a>
            ))}
          </section>
        )}{" "}
        {rows.groups && (
          <section className="card">
            <h3>Grupos</h3>
            {rows.groups.map((g) => (
              <a key={g.id} href="#contatos" className="record">
                {g.name}
                <b>
                  {rows.contacts.filter((c) => c.groups.includes(g.id)).length}
                </b>
              </a>
            ))}
            {!rows.groups.length && <p>Nenhum grupo cadastrado.</p>}
          </section>
        )}{" "}
        {rows.classrooms && (
          <section className="card">
            <h3>Ocupação das turmas</h3>
            {rows.classrooms.map((c) => (
              <a className="record" href="#cadastros" key={c.id}>
                {c.name}
                <small>
                  {rows.students.filter((r) => r.classroomId === c.id).length}{" "}
                  de {c.capacity} vagas
                </small>
              </a>
            ))}
            {!rows.classrooms.length && (
              <p>Cadastre as turmas para acompanhar as vagas.</p>
            )}
          </section>
        )}{" "}
        {sales && (
          <section className="card">
            <div className="tools">
              <h3>Vendas por produto</h3>
              <input
                type="month"
                aria-label="Mês"
                value={period}
                onChange={(e) => setPeriod(e.target.value)}
              />
            </div>
            {(rows.products || rows.productOptions).map((p) => (
              <div className="record" key={p.id}>
                {p.name}
                <b>{total(sales.filter((s) => s.productId === p.id))}</b>
              </div>
            ))}
            {!sales.length && <p>Sem vendas neste período.</p>}
          </section>
        )}
      </div>
    </div>
  );
}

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
  const [resource, setResource] = useState(tabs[0]);
  const [editing, setEditing] = useState<Row | null>(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [target, setTarget] = useState("contacts");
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
    ([key]) => key !== "stageId" || access.funil === "EDITAR",
  );
  const lookup = (table: string, id: string) =>
    rows[table]?.find((r) => r.id === id);
  const label = (table: string, id: string) =>
    String(lookup(table, id)?.name || "—");
  const display = (r: Row, [k, , type, , options]: Field) => {
    if (resource === "users" && k === "role" && r.role === "GESTOR")
      return r.id === user.id ? "Diretora (master)" : "Gestor";
    const v = value(r, k);
    if (!v) return "—";
    if (type === "multi")
      return (r[k] as string[]).map((id) => label(k, id)).join(", ");
    if (type === "target") return label(String(r.targetType), v);
    if (type === "datetime-local") return when(v);
    if (type === "date") return day(v);
    if (type === "money") return money(Number(v));
    if (type && rows[type]) return label(type, v);
    return options?.[v] || v;
  };
  function open(r: Row = { id: "" }) {
    setTarget(String(r.targetType || "contacts"));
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
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fields = new FormData(e.currentTarget);
    const body: Record<string, unknown> = { id: editing?.id };
    for (const [k, , type] of editFields) {
      if (type === "readonly") continue;
      const raw = String(fields.get(k) || "");
      body[k] =
        type === "multi"
          ? fields.getAll(k)
          : type === "datetime-local" && raw
            ? new Date(raw).toISOString()
            : raw;
    }
    if (resource === "users") body.areaAccess = matrix;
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
      defaultValue: initial,
      required: !optional,
    };
    const table = type === "target" ? target : type;
    if (type === "target" && !rows[table])
      return <p key={k}>Escolha um destino disponível.</p>;
    if (type === "readonly")
      return (
        <div key={k}>
          {title} · {choices?.[raw] || raw}
        </div>
      );
    if (type === "multi")
      return (
        <fieldset key={k}>
          <legend>{title}</legend>
          {rows[k].map((r) => (
            <label className="check" key={r.id}>
              <input
                name={k}
                type="checkbox"
                value={r.id}
                defaultChecked={!!editing?.[k]?.includes(r.id)}
              />
              {r.name}
            </label>
          ))}
          {!rows[k].length && "Nenhum cadastro."}
        </fieldset>
      );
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
              if (k === "studentId") setStudent(v);
              if (k === "productId") setProduct(v);
            }}
          >
            {choices ? (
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
                    {r.name}
                    {table === "products"
                      ? " · " + money(Number(r.price))
                      : table === "contacts" && r.phone
                        ? " · " + r.phone
                        : ""}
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
  const matches = records.filter((r) => {
    if (
      filter &&
      resource === "contacts" &&
      r.kind !== filter &&
      !r.groups.includes(filter)
    )
      return false;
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
    !(resource === "users" && r.id === user.id) && (
      <div className="tools">
        {resource === "reminders" && !r.completedAt && (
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
              if (confirm("Excluir este registro? Esta ação é permanente."))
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
        {resource === "contacts" && (
          <select
            aria-label="Filtro de contatos"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="">Todos</option>
            <option value="LEAD">Leads</option>
            <option value="CLIENTE">Clientes</option>
            {rows.groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        )}
        {resource === "messages" && (
          <select
            aria-label="Contato"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="">Todos os contatos</option>
            {rows.contacts.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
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
        {resource !== "stages" && (
          <input
            type="search"
            value={search}
            aria-label="Buscar"
            placeholder="Buscar…"
            onChange={(e) => setSearch(e.target.value)}
          />
        )}
        {writable && config.create && (
          <button
            className="btn sm"
            onClick={() =>
              open(
                resource === "messages"
                  ? { id: "", contactId: filter }
                  : undefined,
              )
            }
          >
            + {config.create}
          </button>
        )}
      </div>
      {resource === "messages" && (
        <p>
          Histórico interno da escola. Registrar uma conversa aqui não envia
          mensagens pelo WhatsApp.
        </p>
      )}
      {resource === "events" && (
        <p>
          Agenda interna da escola. Os compromissos ficam disponíveis para a
          equipe com acesso ao CRM.
        </p>
      )}
      {resource === "sales" && (
        <b>Total das vendas exibidas · {total(matches)}</b>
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
          <div className="grid g2">{editFields.map(input)}</div>
          {resource === "users" && matrix && (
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
      {resource === "stages" ? (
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
                    <b>{c.name}</b>
                    <p>
                      {rows.children
                        .filter((k) => k.contactId === c.id)
                        .map((k) => k.name)
                        .join(", ")}
                    </p>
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
      ) : !matches.length ? (
        <section className="card">
          {records.length
            ? "Nenhum resultado para este filtro."
            : "Nenhum registro até o momento."}
        </section>
      ) : (
        <div className="card scroll">
          <table>
            <thead>
              <tr>
                {visibleFields.map((f) => (
                  <th key={f[0]}>{f[1]}</th>
                ))}
                <th>Detalhes</th>
              </tr>
            </thead>
            <tbody>
              {matches.map((r) => (
                <tr key={r.id}>
                  {visibleFields.map((f) => (
                    <td key={f[0]}>
                      {f[0] === "content" ? (
                        <details>
                          <summary>Ler contrato</summary>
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
                  <td>
                    {resource === "classrooms" && (
                      <p>
                        {Number(r.capacity) -
                          rows.students.filter((s) => s.classroomId === r.id)
                            .length}{" "}
                        vagas livres
                      </p>
                    )}
                    {resource === "contacts" && (
                      <p>
                        {rows.children
                          .filter((c) => c.contactId === r.id)
                          .map((c) => c.name)
                          .join(", ")}
                      </p>
                    )}
                    {resource === "sales" && total([r])}
                    {resource === "reminders" &&
                      (r.completedAt
                        ? "Concluído"
                        : Date.parse(String(r.dueAt)) < Date.now()
                          ? "Em atraso"
                          : "Pendente")}
                    {r.createdAt && when(String(r.createdAt))}
                    {resource === "messages" && (
                      <p>
                        {r.authorName
                          ? "Registrado por " + r.authorName
                          : "Autoria não registrada"}
                      </p>
                    )}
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
