import { useState } from "react";
import type { Row } from "./data";
import { ageLabel, schoolDay } from "./childAge";

export function vacancies(count: number) {
  return count <= 0
    ? "Sem vagas"
    : count === 1
      ? "1 vaga livre"
      : count + " vagas livres";
}

const interests = [
  "Berçário I",
  "Berçário II",
  "Maternal I",
  "Maternal II",
  "Jardim I",
  "Jardim II",
];
const shifts = ["Manhã", "Tarde", "Integral"];

function availability(room: Row, shift: string) {
  const amount = vacancies(Number(room.available));
  return room.shift && shift && room.shift !== shift
    ? `Período oferecido: ${room.shift} · ${amount}`
    : amount;
}

export function ChildFields({
  child,
  rooms,
  prefix = "",
}: {
  child: Row;
  rooms: Row[];
  prefix?: string;
}) {
  const [birth, setBirth] = useState(
    String(child.birthDate || "").slice(0, 10),
  );
  const previous = String(child.interest || "");
  const suggested = interests.filter(
    (label) =>
      !rooms.some((r) => String(r.name).toLowerCase() === label.toLowerCase()),
  );
  const [selection, select] = useState(
    String(
      child.classroomId ||
        (suggested.includes(previous)
          ? "interest:" + previous
          : previous
            ? "other"
            : ""),
    ),
  );
  const [shift, setShift] = useState(String(child.shift || ""));
  const room = rooms.find((r) => r.id === selection);
  const freeText = selection === "other";
  const today = schoolDay();
  return (
    <>
      <div className="child-age">
        <label>
          Idade
          {birth ? (
            <output>{ageLabel(birth, "", today) || "Confira a data"}</output>
          ) : (
            <input
              name={prefix + "age"}
              type="number"
              min={0}
              max={120}
              step={1}
              placeholder="Idade"
              defaultValue={String(child.age ?? "")}
            />
          )}
        </label>
        {!birth && (
          <label>
            Unidade
            <select
              name={prefix + "ageUnit"}
              defaultValue={String(child.ageUnit || "anos")}
            >
              <option value="anos">Anos</option>
              <option value="meses">Meses</option>
            </select>
          </label>
        )}
      </div>
      <details open={!!birth} className="birth-field">
        <summary>Data de nascimento{birth ? "" : " (opcional)"}</summary>
        <input
          type="date"
          aria-label="Data de nascimento"
          name={prefix + "birthDate"}
          max={today}
          value={birth}
          onChange={(e) => setBirth(e.target.value)}
        />
      </details>
      <label>
        Turma de interesse
        <select
          value={selection}
          onChange={(e) => {
            const next = e.target.value;
            select(next);
            const selected = rooms.find((r) => r.id === next);
            if (!shift && selected?.shift) setShift(String(selected.shift));
          }}
        >
          <option value="">Não definida</option>
          {rooms.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name} {r.shift && "· " + r.shift} ·{" "}
              {vacancies(Number(r.available))}
            </option>
          ))}
          {suggested.map((label) => (
            <option key={label} value={"interest:" + label}>
              {label}
            </option>
          ))}
          <option value="other">Outra turma…</option>
        </select>
      </label>
      <input
        type="hidden"
        name={prefix + "classroomId"}
        value={room?.id || ""}
      />
      {freeText ? (
        <label>
          Nome da turma
          <input
            name={prefix + "interest"}
            maxLength={160}
            required
            defaultValue={previous}
          />
        </label>
      ) : (
        <input
          type="hidden"
          name={prefix + "interest"}
          value={selection.startsWith("interest:") ? selection.slice(9) : ""}
        />
      )}
      <label>
        Período de interesse
        <select
          name={prefix + "shift"}
          value={shift}
          onChange={(e) => setShift(e.target.value)}
        >
          <option value="">Não definido</option>
          {shifts.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </label>
      {room ? (
        <small>
          {room.ageRange} · {availability(room, shift)}
        </small>
      ) : (
        selection && (
          <small>Turma sem vínculo com o cadastro. Vagas desconhecidas.</small>
        )
      )}
    </>
  );
}

type Entry = { key: string; child: Row };
function newEntry(): Entry {
  return { key: crypto.randomUUID(), child: { id: "" } };
}

export function childChanges(data: FormData) {
  return data.getAll("changedChild").map((key) => {
    const values: Record<string, string> = {};
    const prefix = "child." + key + ".";
    data.forEach((value, name) => {
      if (name.startsWith(prefix))
        values[name.slice(prefix.length)] = String(value).trim();
    });
    return values;
  });
}

function ChildCard({
  entry,
  rooms,
  remove,
}: {
  entry: Entry;
  rooms: Row[];
  remove: () => void;
}) {
  const { child, key } = entry;
  const [changed, mark] = useState(!child.id);
  const prefix = "child." + key + ".";
  return (
    <fieldset className="child-card" onChange={() => mark(true)}>
      {changed && <input type="hidden" name="changedChild" value={key} />}
      <input type="hidden" name={prefix + "id"} value={child.id} />
      <button
        className="remove-child"
        type="button"
        aria-label={"Remover " + (child.name || "criança")}
        onClick={remove}
      >
        ×
      </button>
      <label>
        Nome da criança
        <input
          name={prefix + "name"}
          required
          maxLength={160}
          placeholder="Nome"
          defaultValue={String(child.name || "")}
        />
      </label>
      <ChildFields child={child} rooms={rooms} prefix={prefix} />
    </fieldset>
  );
}

export function ChildEditor({
  list,
  rooms,
  add = false,
}: {
  list: Row[];
  rooms: Row[];
  add?: boolean;
}) {
  const [entries, setEntries] = useState<Entry[]>(() => [
    ...list.map((child) => ({ key: child.id, child })),
    ...(add ? [newEntry()] : []),
  ]);
  const [removed, setRemoved] = useState<string[]>([]);
  return (
    <section className="child-list">
      <h4>Crianças ({entries.length})</h4>
      <small>O interesse não gera matrícula nem reserva vaga.</small>
      <div className="child-cards">
        {entries.map((entry) => (
          <ChildCard
            key={entry.key}
            entry={entry}
            rooms={rooms}
            remove={() => {
              const { id, name } = entry.child;
              if (
                id &&
                !window.confirm(
                  `Remover ${name} desta ficha ao salvar? A matrícula não será alterada.`,
                )
              )
                return;
              if (id) setRemoved([...removed, id]);
              setEntries(entries.filter((item) => item.key !== entry.key));
            }}
          />
        ))}
      </div>
      {removed.map((id) => (
        <div hidden key={id}>
          <input type="hidden" name="changedChild" value={id} />
          <input type="hidden" name={"child." + id + ".id"} value={id} />
          <input
            type="hidden"
            name={"child." + id + ".action"}
            value="delete"
          />
        </div>
      ))}
      <button
        className="chip add-child"
        type="button"
        onClick={() => setEntries([...entries, newEntry()])}
      >
        + Adicionar criança
      </button>
    </section>
  );
}

export function Children({
  list,
  rooms,
  onAdd,
  onEdit,
}: {
  list: Row[];
  rooms: Row[];
  onAdd?: () => void;
  onEdit?: () => void;
}) {
  return (
    <section className="child-list">
      <div className="profile-heading">
        <h4>Crianças ({list.length})</h4>
        {!!list.length && onEdit && (
          <button type="button" className="chip" onClick={onEdit}>
            Editar crianças
          </button>
        )}
      </div>
      {!list.length && <p>Nenhuma criança cadastrada.</p>}
      {list.map((child) => {
        const room = rooms.find((r) => r.id === child.classroomId);
        const birth = String(child.birthDate || "");
        const age = ageLabel(
          birth,
          String(child.age ?? ""),
          undefined,
          String(child.ageUnit),
        );
        return (
          <article key={child.id}>
            <strong>
              {child.name}
              {age && " · " + age}
            </strong>
            {birth && (
              <small>{birth.slice(0, 10).split("-").reverse().join("/")}</small>
            )}
            <div>
              {[
                room?.name || child.interest || "Turma não definida",
                child.shift,
              ]
                .filter(Boolean)
                .join(" · ")}
            </div>
            {room && (
              <span className={Number(room.available) ? "wa-ok" : "wa-warning"}>
                {availability(room, String(child.shift))}
              </span>
            )}
          </article>
        );
      })}
      {onAdd && (
        <button className="chip add-child" type="button" onClick={onAdd}>
          + Adicionar criança
        </button>
      )}
    </section>
  );
}
