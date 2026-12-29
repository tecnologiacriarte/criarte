import { useEffect, useState, type FormEvent } from "react";
import { createRoot } from "react-dom/client";
import { Workspace } from "./Workspace";
import { WhatsApp, useInboxUpdates } from "./WhatsApp";
import { pageAreas } from "./data";
import { Recovery } from "./Recovery";
import { pages, request, api, sessionKey, type Data } from "./data";
import { brand } from "./config/brand";
import { iconPaths } from "./config/icons";
import "./styles/theme.css";
import "./styles/prototype.css";
import "./styles/workspace.css";
import "./styles/school.css";

type Theme = "light" | "dark";
type ThemeToggleProps = { theme: Theme; onToggle: () => void };

function Icon({ name, size = 20 }: { name: string; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={iconPaths[name] || iconPaths.school} />
    </svg>
  );
}

function ThemeToggle({ theme, onToggle }: ThemeToggleProps) {
  const dark = theme === "dark";
  const label = dark ? "Ativar modo claro" : "Ativar modo escuro";
  return (
    <button
      type="button"
      className="theme-toggle"
      onClick={onToggle}
      aria-label={label}
    >
      <Icon name={dark ? "sun" : "moon"} size={18} />
    </button>
  );
}

function School({
  onExit,
  theme,
  onToggle,
  data,
  token,
  refresh,
}: ThemeToggleProps & {
  onExit: (msg?: string) => void;
  data: Data;
  token: string;
  refresh: () => Promise<void>;
}) {
  const [route, setRoute] = useState(location.hash.slice(1));
  const available = pages.filter(([id]) =>
    id === "usuarios"
      ? !!data.rows.users
      : ["VER", "EDITAR"].includes(data.access[pageAreas[id]]),
  );
  const current = available.find((p) => p[0] === route.split("/")[0]) ||
    available[0] || ["blocked", "Sem áreas disponíveis", "Acesso"];

  const [menuOpen, setMenuOpen] = useState(false);
  useInboxUpdates(["conversas", "contatos", "cadastros"].includes(current[0]), refresh);

  useEffect(() => {
    const close = () => {
      setRoute(location.hash.slice(1));
      setMenuOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        close();
        document.querySelector<HTMLButtonElement>(".menu-button")?.focus();
      }
    };
    window.addEventListener("hashchange", close);
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      window.removeEventListener("hashchange", close);
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, []);

  return (
    <>
      <a
        className="skip-link"
        href="#main"
        onClick={(event) => {
          event.preventDefault();
          document.getElementById("main")?.focus();
        }}
      >
        Ir para o conteúdo
      </a>
      <div className={`app ${menuOpen ? "menu-open" : ""}`}>
        <aside className="side" id="sidebar" aria-label="Menu principal">
          <a
            className="brand"
            href={"#" + (available[0]?.[0] || "")}
            aria-label="Criarte — início"
          >
            <img
              className="brand-logo"
              src={brand.logoUrl}
              alt="Criarte — do berçário à pré-escola"
            />
            <span className="brand-name">GESTÃO ESCOLAR</span>
          </a>
          <nav
            className="nav"
            id="nav"
            aria-label="Áreas da escola"
            onClick={(event) => {
              if (event.target instanceof Element && event.target.closest("a"))
                setMenuOpen(false);
            }}
          >
            {available.map(([id, title, group, icon], i) => (
              <div key={id}>
                {available[i - 1]?.[2] !== group && (
                  <div className="grp">{group}</div>
                )}
                <a
                  href={"#" + id}
                  className={id === current[0] ? "on" : ""}
                  aria-current={id === current[0] ? "page" : undefined}
                >
                  <Icon name={icon} />
                  {title}
                </a>
              </div>
            ))}
          </nav>
          <div className="side-footer">
            <div className="school-identity">
              <span className="school-avatar">
                <Icon name="school" />
              </span>
              <span>
                <strong>Escola Criarte</strong>
                <small>Do berçário à pré-escola.</small>
              </span>
            </div>
            <button className="exit-button" onClick={() => onExit()}>
              <Icon name="logout" size={17} />
              Sair
            </button>
          </div>
        </aside>
        {menuOpen && (
          <button
            className="menu-backdrop"
            aria-label="Fechar menu"
            onClick={() => setMenuOpen(false)}
          />
        )}
        <div className="workspace">
          <header className="top">
            <div className="top-location">
              <button
                className="menu-button"
                aria-label={menuOpen ? "Fechar menu" : "Abrir menu"}
                aria-controls="sidebar"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen(!menuOpen)}
              >
                <Icon name={menuOpen ? "close" : "menu"} />
              </button>
              <span className="breadcrumb">
                Escola Criarte <span>/</span>{" "}
                <span id="section-name">{current[2]}</span>
              </span>
            </div>
            <div className="top-actions">
              <ThemeToggle theme={theme} onToggle={onToggle} />
              <div className="who">
                <span>
                  {data.user.name} ·{" "}
                  {data.user.role === "GESTOR" ? "Master" : data.user.role}
                </span>
                <span className="profile-avatar" aria-hidden="true">
                  <Icon name="users" size={19} />
                </span>
              </div>
            </div>
          </header>
          <div className="page-heading">
            <div>
              <span className="page-eyebrow">CRIARTE GESTÃO</span>
              <h1 id="ttl">{current[1]}</h1>
            </div>
            <span className="today-label">
              <Icon name="calendar" size={16} />
              {new Intl.DateTimeFormat("pt-BR", {
                day: "numeric",
                month: "long",
                year: "numeric",
              }).format(new Date())}
            </span>
          </div>
          <main className="main" id="main" tabIndex={-1}>
            {data.rows.users && (
              <WhatsApp token={token} inbox={current[0] === "conversas"} />
            )}
            {!available.length ? (
              <p className="card">
                Peça à direção acesso às áreas necessárias para o seu trabalho.
              </p>
            ) : (
              <Workspace
                key={route}
                data={data}
                token={token}
                page={current}
                refresh={refresh}
                logout={onExit}
              />
            )}
          </main>
          <footer className="workspace-footer">
            <span>Escola Criarte</span>
            <span>Do berçário à pré-escola.</span>
          </footer>
        </div>
      </div>
      <div className="toast" id="toast" role="status" aria-live="polite" />
    </>
  );
}

function App() {
  const [invitation, setInvitation] = useState(
    () => location.hash.match(/^#convite\/(.+)$/)?.[1],
  );
  const [theme, setTheme] = useState<Theme>(() =>
    document.documentElement.dataset.theme === "dark" ? "dark" : "light",
  );
  const [data, setData] = useState<Data | null>(null);
  const [token, setToken] = useState(() =>
    invitation ? "" : sessionStorage.getItem(sessionKey) || "",
  );
  useEffect(() => {
    if (!token) return;
    let active = true;
    const load = () =>
      request(token)
        .then((result) => {
          if (active) setData(result);
        })
        .catch((err) => {
          if (active)
            logout(
              err instanceof TypeError
                ? "Conexão indisponível. Entre novamente."
                : err.message,
            );
        });
    void load();
    // A API bloqueia a sessão revogada imediatamente. Limpe também os dados já abertos.
    async function checkSession() {
      if (document.hidden || !active) return;
      try {
        const res = await fetch(api + "/auth/me", {
          headers: { Authorization: "Bearer " + token },
          cache: "no-store",
        });
        if (active && res.status === 401)
          logout("Sessão encerrada. Entre novamente.");
      } catch {
        // Uma falha de conexão não significa que a conta foi desativada.
      }
    }
    document.addEventListener("visibilitychange", checkSession);
    const checkTimer = setInterval(checkSession, 30000);
    const timer = setTimeout(
      () => {
        if (active) logout("Sessão expirada. Entre novamente.");
      },
      Math.max(
        0,
        JSON.parse(
          atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")),
        ).exp *
          1000 -
          Date.now(),
      ),
    );
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", checkSession);
      clearInterval(checkTimer);
      clearTimeout(timer);
    };
  }, [token]);
  async function refresh() {
    const fresh = await request(token);
    if (sessionStorage.getItem(sessionKey) === token) setData(fresh);
  }
  const [email, setEmail] = useState("");
  const [recovering, setRecovering] = useState(!!invitation);
  const [changed, setChanged] = useState(false);
  const [firstAccess, setFirstAccess] = useState(false);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [result, setResult] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", theme === "dark" ? "#10171e" : "#f7f8fa");
    try {
      localStorage.setItem("criarte-theme", theme);
    } catch {
      // A troca continua funcionando quando o navegador bloqueia o armazenamento.
    }
  }, [theme]);

  function toggleTheme() {
    setTheme((current) => (current === "light" ? "dark" : "light"));
  }

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setChanged(false);
    setFirstAccess(false);
    setResult("");
    setLoading(true);
    try {
      const res = await fetch(api + "/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      if (!res.ok)
        throw Error(
          res.status === 401 || res.status === 400
            ? "E-mail ou senha incorretos. Tente novamente ou redefina sua senha."
            : "Não foi possível entrar. Tente novamente em instantes.",
        );
      const data = await res.json();
      sessionStorage.setItem(sessionKey, data.accessToken);
      setPassword("");
      setToken(data.accessToken);
    } catch (error) {
      setResult(
        error instanceof TypeError
          ? "Não foi possível conectar ao servidor."
          : error instanceof Error
            ? error.message
            : "Não foi possível entrar. Tente novamente.",
      );
    } finally {
      setLoading(false);
    }
  }

  function logout(message = "") {
    window.history.replaceState(
      null,
      "",
      window.location.pathname + window.location.search,
    );
    sessionStorage.removeItem(sessionKey);
    setToken("");
    setData(null);
    setResult(message);
  }

  if (token && !data)
    return <main className="card">Carregando dados da escola…</main>;
  return data && token ? (
    <School
      data={data}
      refresh={refresh}
      token={token}
      onExit={logout}
      theme={theme}
      onToggle={toggleTheme}
    />
  ) : (
    <main className="login-shell">
      <div className="login-theme-switch">
        <ThemeToggle theme={theme} onToggle={toggleTheme} />
      </div>
      <section className="login-story" aria-label="Criarte Gestão">
        <img
          className="login-logo"
          src={brand.logoUrl}
          alt="Criarte — do berçário à pré-escola"
        />
        <div className="login-story-copy">
          <span className="page-eyebrow">ESCOLA CRIARTE</span>
          <h1>
            O dia a dia da escola,
            <br />
            <span>com tudo no lugar.</span>
          </h1>
          <p>
            Famílias, matrículas e rotina escolar. Organize o que precisa de
            atenção para seguir cuidando de cada criança.
          </p>
          <div className="login-areas">
            <span>
              <i className="color-red" />
              Famílias
            </span>
            <span>
              <i className="color-orange" />
              Matrículas
            </span>
            <span>
              <i className="color-green" />
              Rotina escolar
            </span>
          </div>
        </div>
        <p className="login-story-footer">
          Do berçário à pré-escola, cuidado em cada etapa.
        </p>
      </section>
      <section className="login-entry" aria-labelledby="login-title">
        <div className="login-card">
          <span className="login-overline">GESTÃO ESCOLAR</span>
          {recovering ? (
            <Recovery
              invitation={invitation}
              email={email}
              setEmail={setEmail}
              finish={(success) => {
                if (invitation) {
                  setFirstAccess(success);
                  window.history.replaceState(null, "", location.pathname);
                  sessionStorage.removeItem(sessionKey);
                  setInvitation(undefined);
                }
                setRecovering(false);
                setChanged(success);
                setResult("");
              }}
            />
          ) : (
            <>
              <h2 id="login-title">Que bom ter você aqui.</h2>
              <p className="login-description">
                Entre para acompanhar o dia a dia da Criarte.
              </p>
              <form className="form login-form" onSubmit={login}>
                <label htmlFor="email">
                  E-mail
                  <input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="username"
                    placeholder="seuemail@exemplo.com"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </label>
                <label htmlFor="password">
                  Senha
                  <span className="password-field">
                    <input
                      id="password"
                      name="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      placeholder="Digite sua senha"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                    <button
                      type="button"
                      className="password-toggle"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={
                        showPassword ? "Ocultar senha" : "Mostrar senha"
                      }
                      aria-pressed={showPassword}
                    >
                      <Icon name={showPassword ? "eyeOff" : "eye"} size={19} />
                    </button>
                  </span>
                </label>
                <button
                  type="button"
                  disabled={loading}
                  className="auth-link forgot"
                  onClick={() => {
                    setRecovering(true);
                    setPassword("");
                    setShowPassword(false);
                    setResult("");
                  }}
                >
                  Esqueceu sua senha?
                </button>
                {result && (
                  <p className="login-feedback" role="alert">
                    {result}
                  </p>
                )}
                {changed && (
                  <p className="login-feedback success" role="status">
                    {firstAccess
                      ? "Senha definida. Entre com seu e-mail e sua senha."
                      : "Senha redefinida. Entre com sua nova senha."}
                  </p>
                )}
                <button className="btn login-submit" disabled={loading}>
                  {loading ? "Entrando…" : "Entrar"}
                  <Icon name="arrowRight" size={18} />
                </button>
              </form>
            </>
          )}
        </div>
        <footer className="login-entry-footer">
          Criarte Gestão <span>·</span> Escola e família, mais próximas.
        </footer>
      </section>
    </main>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
