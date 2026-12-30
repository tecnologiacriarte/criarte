import { useEffect, useState, useRef } from "react";
import { api } from "./data";
import { formatPhone } from "./phone";
import { PhoneInput } from "./PhoneInput";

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
        <strong>
          WhatsApp da escola {phone && " · " + formatPhone("+" + phone)}
        </strong>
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
            <PhoneInput required value={phone ? "+" + phone : ""} />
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
    const timer = setInterval(check, 4000);
    const classrooms =
      typeof BroadcastChannel !== "undefined"
        ? new BroadcastChannel("criarte-classrooms")
        : null;
    classrooms?.addEventListener("message", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      classrooms?.close();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [enabled]);
}

export function Reply({
  token,
  contactId,
  lastIncomingId,
  refresh,
}: {
  token: string;
  contactId: string;
  lastIncomingId?: string;
  refresh: () => Promise<void>;
}) {
  const [text, setText] = useState("");
  const [file, setFile] = useState<File>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const limit = file ? 1024 : 4096;
  const tooLarge = !!file && file.size > 5 * 1024 * 1024;
  const invalid = tooLarge || text.length > limit || (!text.trim() && !file);

  async function send() {
    if (busy || invalid) return;
    setBusy(true);
    setError("");
    const data = new FormData();
    data.set("contactId", contactId);
    data.set("text", text);
    if (lastIncomingId) data.set("lastIncomingId", lastIncomingId);
    if (file) data.set("file", file);
    try {
      const response = await fetch(api + "/whatsapp/send", {
        method: "POST",
        headers: { Authorization: "Bearer " + token },
        body: data,
        signal: AbortSignal.timeout(45000),
      });
      if (!response.ok) {
        const detail = await response.json().catch(() => null);
        setError(
          response.status === 403
            ? "Seu perfil não permite enviar mensagens."
            : response.status === 401
              ? "Sessão expirada. Entre novamente."
              : detail?.message || "Confira o WhatsApp antes de reenviar.",
        );
        return;
      }
      setText("");
      setFile(undefined);
      await refresh().catch(() =>
        setError("Mensagem enviada. Aguardando atualização do histórico."),
      );
    } catch {
      setError("Envio não confirmado. Confira o WhatsApp antes de reenviar.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <form
      className="wa-reply"
      onSubmit={(e) => {
        e.preventDefault();
        void send();
      }}
    >
      <textarea
        aria-label="Resposta pelo WhatsApp"
        disabled={busy}
        rows={2}
        value={text}
        maxLength={limit}
        onChange={(e) => setText(e.target.value)}
        placeholder={file ? "Adicionar legenda…" : "Escreva uma mensagem…"}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            void send();
          }
        }}
      />
      <input
        hidden
        ref={input}
        type="file"
        accept=".png,.jpg,.jpeg,.pdf"
        onChange={(e) => {
          setFile(e.target.files?.[0]);
          setError("");
          e.target.value = "";
        }}
      />
      {file && (
        <div>
          {file.name}{" "}
          <button
            type="button"
            className="chip"
            disabled={busy}
            onClick={() => setFile(undefined)}
          >
            Remover
          </button>
        </div>
      )}
      <div className="tools">
        <button
          type="button"
          className="chip"
          disabled={busy}
          onClick={() => input.current?.click()}
        >
          Anexar
        </button>
        <button className="btn sm" disabled={busy || invalid}>
          {busy ? "Enviando…" : "Enviar pelo WhatsApp"}
        </button>
      </div>
      <small>JPG, PNG ou PDF até 5 MB · Shift + Enter para nova linha</small>
      {(tooLarge || text.length > limit || error) && (
        <span role="alert" className="wa-warning">
          {tooLarge
            ? "O arquivo excede 5 MB."
            : text.length > limit
              ? "Reduza a legenda para 1024 caracteres."
              : error}
        </span>
      )}
    </form>
  );
}
