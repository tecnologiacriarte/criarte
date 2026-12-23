import { areaNames, type Area, type Level, type Matrix } from "./data";
const levels: Record<Level, string> = {
  EDITAR: "Editar",
  VER: "Só ver",
  NENHUM: "Sem acesso",
};

export function AccessMatrix({
  value,
  onChange,
  restore,
}: {
  value: Matrix;
  onChange: (next: Matrix) => void;
  restore: () => void;
}) {
  return (
    <section className="area-matrix">
      <div className="tools">
        <h3>Permissões por área</h3>
        <button className="btn ghost sm" type="button" onClick={restore}>
          Restaurar padrão do perfil
        </button>
      </div>
      <p>
        Para liberar <strong>Usuários e permissões</strong> e a gestão do
        WhatsApp, escolha o perfil <strong>Master</strong>. Marcar Editar em
        todas as áreas mantém o perfil atual. Atendimento inclui Conversas e
        Lembretes.
      </p>
      {(Object.keys(areaNames) as Area[]).map((area) => (
        <div
          className="area-row"
          key={area}
          role="radiogroup"
          aria-label={areaNames[area]}
        >
          <strong>{areaNames[area]}</strong>
          <div>
            {(Object.keys(levels) as Level[]).map((level) => (
              <label key={level}>
                <input
                  type="radio"
                  name={"area-" + area}
                  value={level}
                  checked={value[area] === level}
                  onChange={() => onChange({ ...value, [area]: level })}
                />
                <span>{levels[level]}</span>
              </label>
            ))}
          </div>
        </div>
      ))}
      <p>
        O Dashboard respeita os acessos das outras áreas. Editar permite salvar
        uma anotação pessoal.
      </p>
    </section>
  );
}
