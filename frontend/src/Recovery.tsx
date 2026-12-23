import { useEffect, useState, type FormEvent } from "react";
import { api } from "./data";

export function Recovery({
  invitation,
  email,
  setEmail,
  finish,
}: {
  invitation?: string;
  email: string;
  setEmail: (s: string) => void;
  finish: (success: boolean) => void;
}) {
  const [sent, setSent] = useState(!!invitation);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [code, setCode] = useState("");
  const [wait, setWait] = useState(0);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!wait) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);
  async function submit(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    if (busy) return;
    const reset = sent && !!event;
    const form = event && new FormData(event.currentTarget);
    const password = String(form?.get("password") || "");
    setError("");
    if (reset && password !== form?.get("confirm"))
      return setError("As senhas não coincidem.");
    if (reset && new TextEncoder().encode(password).length > 72)
      return setError("A senha ultrapassa 72 bytes. Use uma senha mais curta.");
    setBusy(true);
    try {
      const res = await fetch(
        api +
          "/auth/" +
          (invitation
            ? "accept-invitation"
            : reset
              ? "reset-password"
              : "forgot-password"),
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            invitation
              ? { token: invitation, password }
              : reset
                ? { email, code, password }
                : { email },
          ),
        },
      );
      if (!res.ok) {
        if (res.status === 400)
          throw Error(
            invitation
              ? "Convite inválido ou expirado. Solicite um novo convite à direção."
              : reset
                ? "Código inválido ou expirado. Confira o código ou solicite outro."
                : "Confira o endereço de e-mail.",
          );
        throw Error(
          "Recuperação indisponível no momento. Tente mais tarde ou fale com a gestão.",
        );
      }
      if (reset) {
        finish(true);
        return;
      }
      setCode("");
      setSent(true);
      setWait(60);
    } catch (e) {
      setError(
        e instanceof TypeError
          ? "Não foi possível conectar ao servidor."
          : (e as Error).message,
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <h2 id="login-title">
        {invitation
          ? "Defina sua senha"
          : sent
            ? "Crie uma nova senha"
            : "Esqueceu sua senha?"}
      </h2>
      <p className="login-description">
        {invitation ? (
          "Boas-vindas à equipe Criarte! Escolha uma senha de pelo menos 12 caracteres para o primeiro acesso."
        ) : sent ? (
          <>
            Se houver uma conta ativa para <strong>{email}</strong>, você
            receberá um código válido por 10 minutos. Confira também o spam.
          </>
        ) : (
          "Informe o e-mail que você usa para entrar na Criarte. Vamos enviar um código de segurança."
        )}
      </p>
      <form key={String(sent)} className="form login-form" onSubmit={submit}>
        {!sent ? (
          <label>
            E-mail
            <input
              autoFocus
              type="email"
              autoComplete="username"
              required
              maxLength={254}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
        ) : (
          <>
            {!invitation && (
              <label>
                Código de segurança
                <input
                  className="security-code"
                  autoFocus
                  required
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  placeholder="000000"
                  pattern="[0-9]{6}"
                  value={code}
                  onChange={(e) =>
                    setCode(e.target.value.replace(/\D/g, "").slice(0, 6))
                  }
                />
              </label>
            )}
            <label>
              Nova senha
              <input
                name="password"
                type={visible ? "text" : "password"}
                autoComplete="new-password"
                placeholder="Mínimo de 12 caracteres"
                required
                minLength={12}
                maxLength={72}
              />
            </label>
            <label>
              Confirme a nova senha
              <input
                name="confirm"
                type={visible ? "text" : "password"}
                autoComplete="new-password"
                required
                minLength={12}
                maxLength={72}
              />
            </label>
            <button
              type="button"
              className="auth-link"
              aria-pressed={visible}
              onClick={() => setVisible(!visible)}
            >
              {visible ? "Ocultar senhas" : "Mostrar senhas"}
            </button>
          </>
        )}
        {error && (
          <p className="login-feedback" role="alert">
            {error}
          </p>
        )}
        <button className="btn login-submit" disabled={busy}>
          {busy
            ? "Aguarde…"
            : invitation
              ? "Definir senha"
              : sent
                ? "Redefinir senha"
                : "Enviar código"}
        </button>
        {sent && !invitation && (
          <button
            type="button"
            disabled={busy || !!wait}
            className="auth-link"
            onClick={() => submit()}
          >
            {wait ? "Reenviar código em " + wait + " s" : "Reenviar código"}
          </button>
        )}
        <button
          type="button"
          disabled={busy}
          className="auth-link"
          onClick={() => finish(false)}
        >
          Voltar ao login
        </button>
      </form>
    </>
  );
}
