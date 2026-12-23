import { useEffect, useState, useRef } from "react";
import { api } from "./data";

const labels = {
  NEW: "Cadastre o número da escola",
  DISABLED: "Integração indisponível",
  OFFLINE: "Desconectado",
  MISMATCH: "O aparelho conectado usa outro número. Recebimento bloqueado.",
  QR: "Aguardando leitura do QR Code",
  STARTING: "Iniciando conexão…",
  CONNECTED: "Conectado",
  ERROR: "Não foi possível verificar a conexão.",
};
type Info = { state: keyof typeof labels; phone?: string; qr?: string };
export function WhatsApp({ token, inbox }: { token: string; inbox: boolean }) {
  const [info, setInfo] = useState<Info>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const [attempt, reload] = useState(0);
  const headers = { Authorization: "Bearer " + token };
  useEffect(() => {
    if (busy) return;
    let alive = true,
      timer: number;
    async function poll() {
      let delay = 15000;
      try {
        const res = await fetch(api + "/whatsapp", {
          headers,
          cache: "no-store",
          signal: AbortSignal.timeout(14000),
        });
        if (!res.ok) throw Error();
        const data: Info = await res.json();
        if (alive) setInfo(data);
        if (data.state === "STARTING" || data.state === "QR") delay = 4000;
      } catch {
        if (alive) setInfo((s) => ({ phone: s?.phone, state: "ERROR" }));
      }
      if (alive) timer = window.setTimeout(poll, delay);
    }
    void poll();
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [token, busy, attempt]);
  async function connect(phone: string, reset = false) {
    if (
      reset &&
      !window.confirm(
        "Desvincular o aparelho do WhatsApp e gerar um novo QR Code?",
      )
    )
      return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch(api + "/whatsapp/connect", {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ phone, reset }),
        signal: AbortSignal.timeout(20000),
      });
      if (!res.ok)
        throw Error(
          res.status === 400
            ? (await res.json()).message
            : "Não foi possível iniciar o WAHA. Tente novamente.",
        );
      setEditing(false);
      setInfo({ state: "STARTING" });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  if (!info) return null;
  const { phone, state, qr } = info;
  const warning =
    ["OFFLINE", "ERROR", "MISMATCH", "QR"].includes(state) ||
    (!!phone && state === "DISABLED");
  if (!inbox && !warning) return null;
  const form = state === "NEW" || editing;
  return (
    <section className="card wa">
      <div className="tools" role={warning ? "alert" : "status"}>
        <strong>WhatsApp da escola {phone && " · +" + phone}</strong>
        <span
          className={
            warning ? "wa-warning" : state === "CONNECTED" ? "wa-ok" : ""
          }
        >
          {labels[state]}
        </span>
        {!inbox ? (
          <a href="#conversas">Ver conexão</a>
        ) : (
          phone &&
          !form &&
          state !== "STARTING" &&
          state !== "DISABLED" && (
            <>
              {state === "OFFLINE" && (
                <button
                  className="btn sm"
                  disabled={busy}
                  onClick={() => connect("+" + phone)}
                >
                  Reconectar
                </button>
              )}
              <button className="chip" onClick={() => setEditing(true)}>
                Alterar número
              </button>
              {(state === "MISMATCH" || state === "CONNECTED") && (
                <button
                  className="chip"
                  disabled={busy}
                  onClick={() => connect("+" + phone, true)}
                >
                  Vincular outro aparelho
                </button>
              )}
            </>
          )
        )}
        {inbox && state === "ERROR" && (
          <button className="chip" onClick={() => reload((x) => x + 1)}>
            Verificar agora
          </button>
        )}
      </div>
      {inbox && form && (
        <form
          className="tools"
          onSubmit={(e) => {
            e.preventDefault();
            void connect(
              String(new FormData(e.currentTarget).get("phone")),
              state === "CONNECTED" || state === "MISMATCH",
            );
          }}
        >
          <label>
            Número com DDD{" "}
            <input
              name="phone"
              type="tel"
              required
              maxLength={24}
              placeholder="+55 (DDD) número"
              defaultValue={phone ? "+" + phone : ""}
            />
          </label>
          <button disabled={busy} className="btn sm">
            {busy ? "Conectando…" : "Conectar WhatsApp"}
          </button>
          {editing && (
            <button
              type="button"
              className="chip"
              onClick={() => {
                setEditing(false);
                setError("");
              }}
            >
              Cancelar
            </button>
          )}
        </form>
      )}
      {inbox && error && (
        <p role="alert" className="wa-warning">
          {error}
        </p>
      )}
      {inbox && qr && !form && (
        <div className="tools">
          <img
            width="240"
            height="240"
            src={"data:image/png;base64," + qr}
            alt="QR Code de conexão do WhatsApp da escola"
          />
          <p>
            No WhatsApp da escola, abra <b>Aparelhos conectados</b>, toque em{" "}
            <b>Conectar um aparelho</b> e leia o QR Code. Não compartilhe este
            código.
          </p>
        </div>
      )}
      {inbox && state === "CONNECTED" && (
        <small>
          Mensagens diretas chegam aqui. Para responder, use o WhatsApp da
          escola.
        </small>
      )}
    </section>
  );
}

export function useInboxUpdates(
  enabled: boolean,
  refresh: () => Promise<void>,
) {
  const latest = useRef(refresh);
  latest.current = refresh;
  useEffect(() => {
    if (!enabled) return;
    let pending = false;
    const check = async () => {
      if (pending || document.hidden) return;
      pending = true;
      try {
        await latest.current();
      } catch {
        /* Mantém as conversas abertas durante falhas de rede. */
      } finally {
        pending = false;
      }
    };
    const timer = setInterval(check, 10000);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [enabled]);
}
