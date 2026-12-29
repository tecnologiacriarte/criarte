import { useState } from "react";
import { request, type Row } from "./data";
import { ageLabel, schoolDay } from "./childAge";

export function vacancies(count: number) {
  return count <= 0
    ? "Sem vagas"
    : count === 1
      ? "1 vaga livre"
      : count + " vagas livres";
}

export function ChildFields({ child, rooms }: { child: Row; rooms: Row[] }) {
  const [birth, setBirth] = useState(
    String(child.birthDate || "").slice(0, 10),
  );
  const legacy =
    !child.classroomId && child.interest ? String(child.interest) : "";
  const [selection, select] = useState(
    String(child.classroomId || (legacy ? "legacy" : "")),
  );
  const room = rooms.find((r) => r.id === selection);
  const [shift, setShift] = useState(String(child.shift || ""));
  const today = schoolDay();
  return (
    <>
      <label>
        Data de nascimento
        <input
          type="date"
          name="birthDate"
          max={today}
          value={birth}
          onChange={(e) => setBirth(e.target.value)}
        />
      </label>
      <label>
        Idade
        {birth ? (
          <output>{ageLabel(birth, "", today) || "Confira a data"}</output>
        ) : (
          <input
            type="number"
            name="age"
            min={0}
            max={120}
            step={1}
            placeholder="Anos completos"
            defaultValue={String(child.age ?? "")}
          />
        )}
      </label>
      <label>
        Turma de interesse
        <select value={selection} onChange={(e) => select(e.target.value)}>
          <option value="">Não definida</option>
          {legacy && <option value="legacy">{legacy} (sem vínculo)</option>}
          {rooms.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name} {r.shift && "· " + r.shift} ·{" "}
              {vacancies(Number(r.available))}
            </option>
          ))}
        </select>
        <input type="hidden" name="classroomId" value={room?.id || ""} />
        <input
          type="hidden"
          name="interest"
          value={selection === "legacy" ? legacy : ""}
        />
        {room && (
          <small>
            {room.ageRange} · {vacancies(Number(room.available))}
          </small>
        )}
      </label>
      <label>
        Período
        {room?.shift ? (
          <>
            <output>{room.shift}</output>
            <input type="hidden" name="shift" value={room.shift} />
          </>
        ) : (
          <select
            name="shift"
            value={shift}
            onChange={(e) => setShift(e.target.value)}
          >
            <option value="">Não definido</option>
            {["Manhã", "Tarde", "Integral"].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        )}
      </label>
    </>
  );
}

export function Children({
  contactId,
  childrenRows,
  rooms,
  canEdit,
  token,
  refresh,
}: {
  contactId: string;
  childrenRows: Row[];
  rooms: Row[];
  canEdit: boolean;
  token: string;
  refresh: () => Promise<void>;
}) {
  const [editing, edit] = useState<Row>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const list = childrenRows.filter((child) => child.contactId === contactId);
  async function save(data: object) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await request(token, "children", { ...data, contactId });
      edit(undefined);
      await refresh().catch(() =>
        setError("Alteração salva. Aguardando atualização da ficha."),
      );
    } catch (e) {
      setError(
        e instanceof TypeError
          ? "Confira a conexão e tente novamente."
          : (e as Error).message,
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="child-list">
      <h4>Crianças ({list.length})</h4>
      {!list.length && !editing && <p>Nenhuma criança cadastrada.</p>}
      {list.map((child) => {
        const room = rooms.find((r) => r.id === child.classroomId);
        const birth = String(child.birthDate || "");
        const age = ageLabel(birth, String(child.age ?? ""));
        return (
          <article key={child.id}>
            <strong>{child.name}</strong>
            <small>
              {[age, birth.slice(0, 10).split("-").reverse().join("/")]
                .filter(Boolean)
                .join(" · ")}
            </small>
            <div>
              {[
                room?.name || child.interest || "Turma não definida",
                child.shift,
              ]
                .filter(Boolean)
                .join(" · ")}
            </div>
            {room ? (
              <span className={Number(room.available) ? "wa-ok" : "wa-warning"}>
                {vacancies(Number(room.available))}
              </span>
            ) : (
              child.interest && (
                <small>Sem vínculo com uma turma cadastrada.</small>
              )
            )}
            {canEdit && !editing && (
              <div className="tools">
                <button
                  type="button"
                  className="chip"
                  disabled={busy}
                  onClick={() => {
                    setError("");
                    edit(child);
                  }}
                >
                  Editar
                </button>
                <button
                  type="button"
                  className="chip"
                  disabled={busy}
                  onClick={() => {
                    if (
                      confirm(
                        `Remover ${child.name} da ficha? O cadastro desta criança será excluído.`,
                      )
                    )
                      void save({ id: child.id, action: "delete" });
                  }}
                >
                  Remover
                </button>
              </div>
            )}
          </article>
        );
      })}
      {canEdit &&
        (editing ? (
          <form
            className="contact-profile"
            key={editing.id}
            onSubmit={(event) => {
              event.preventDefault();
              const data = new FormData(event.currentTarget);
              const values: Record<string, string> = {};
              data.forEach((v, k) => (values[k] = String(v)));
              void save({ ...values, id: editing.id });
            }}
          >
            <label>
              Nome da criança
              <input
                name="name"
                required
                maxLength={160}
                defaultValue={String(editing.name || "")}
              />
            </label>
            <ChildFields child={editing} rooms={rooms} />
            <div className="tools">
              <button className="btn sm" disabled={busy}>
                Salvar criança
              </button>
              <button
                className="chip"
                type="button"
                disabled={busy}
                onClick={() => {
                  edit(undefined);
                  setError("");
                }}
              >
                Cancelar
              </button>
            </div>
          </form>
        ) : (
          <button
            type="button"
            className="chip"
            disabled={busy}
            onClick={() => {
              setError("");
              edit({ id: "" });
            }}
          >
            + Adicionar criança
          </button>
        ))}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
