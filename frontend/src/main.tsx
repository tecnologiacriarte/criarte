import {useEffect, useState, type FormEvent} from 'react';
import {createRoot} from 'react-dom/client';
import {mountPrototype} from './demo/mount.js';
import {brand} from './config/brand';
import {iconPaths} from './config/icons';
import './styles/theme.css';
import './styles/prototype.css';
import './styles/workspace.css';

type Theme = 'light' | 'dark';
type ThemeToggleProps = {theme: Theme; onToggle: () => void};

function Icon({name, size = 20}: {name: string; size?: number}) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={iconPaths[name] || iconPaths.school}/></svg>;
}

function ThemeToggle({theme, onToggle}: ThemeToggleProps) {
  const dark = theme === 'dark';
  const label = dark ? 'Ativar modo claro' : 'Ativar modo escuro';
  return <button type="button" className="theme-toggle" onClick={onToggle} aria-label={label}>
    <Icon name={dark ? 'sun' : 'moon'} size={18}/>
  </button>;
}

function Demo({onExit, theme, onToggle}: ThemeToggleProps & {onExit: () => void}) {
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => mountPrototype(), []);
  useEffect(() => {
    const close = () => setMenuOpen(false);
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        close();
        document.querySelector<HTMLButtonElement>('.menu-button')?.focus();
      }
    };
    window.addEventListener('hashchange', close);
    window.addEventListener('keydown', closeOnEscape);
    return () => {
      window.removeEventListener('hashchange', close);
      window.removeEventListener('keydown', closeOnEscape);
    };
  }, []);

  return <>
    <a className="skip-link" href="#main" onClick={event => {event.preventDefault(); document.getElementById('main')?.focus();}}>Ir para o conteúdo</a>
    <div className={`app ${menuOpen ? 'menu-open' : ''}`}>
      <aside className="side" id="sidebar" aria-label="Menu principal">
        <a className="brand" href="#dashboard" aria-label="Criarte — visão geral">
          <img className="brand-logo" src={brand.logoUrl} alt="Criarte — do berçário à pré-escola"/>
          <span className="brand-name">GESTÃO ESCOLAR</span>
        </a>
        <nav className="nav" id="nav" aria-label="Áreas da escola" onClick={event => {if (event.target instanceof Element && event.target.closest('a')) setMenuOpen(false);}}/>
        <div className="side-footer">
          <div className="school-identity"><span className="school-avatar"><Icon name="school"/></span><span><strong>Escola Criarte</strong><small>Do berçário à pré-escola.</small></span></div>
          <button className="exit-button" onClick={onExit}><Icon name="logout" size={17}/>Voltar à entrada</button>
        </div>
      </aside>
      {menuOpen && <button className="menu-backdrop" aria-label="Fechar menu" onClick={() => setMenuOpen(false)}/>}
      <div className="workspace">
        <header className="top">
          <div className="top-location">
            <button className="menu-button" aria-label={menuOpen ? 'Fechar menu' : 'Abrir menu'} aria-controls="sidebar" aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}><Icon name={menuOpen ? 'close' : 'menu'}/></button>
            <span className="breadcrumb">Escola Criarte <span>/</span> <span id="section-name">Visão geral</span></span>
          </div>
          <div className="top-actions"><ThemeToggle theme={theme} onToggle={onToggle}/><div className="who"><label htmlFor="role">Perfil da demonstração</label><select id="role" aria-label="Perfil da demonstração"/><span className="profile-avatar" aria-hidden="true"><Icon name="users" size={19}/></span></div></div>
        </header>
        <div className="page-heading"><div><span className="page-eyebrow">CRIARTE GESTÃO</span><h1 id="ttl">Visão geral</h1></div><span className="today-label"><Icon name="calendar" size={16}/>{new Intl.DateTimeFormat('pt-BR', {day: 'numeric', month: 'long', year: 'numeric'}).format(new Date())}</span></div>
        <div className="demo-banner"><span className="demo-dot"/><span>Demonstração <span className="demo-explanation">· Dados fictícios, reiniciados ao atualizar a página.</span></span></div>
        <main className="main" id="main" tabIndex={-1}/>
        <footer className="workspace-footer"><span>Escola Criarte</span><span>Do berçário à pré-escola.</span></footer>
      </div>
    </div>
    <div className="toast" id="toast" role="status" aria-live="polite"/>
  </>;
}

function App() {
  const [theme, setTheme] = useState<Theme>(() => document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');
  const [demo, setDemo] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [result, setResult] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#10171e' : '#f7f8fa');
    try {
      localStorage.setItem('criarte-theme', theme);
    } catch {
      // A troca continua funcionando quando o navegador bloqueia o armazenamento.
    }
  }, [theme]);

  function toggleTheme() {
    setTheme(current => current === 'light' ? 'dark' : 'light');
  }

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setResult('');
    setLoading(true);
    try {
      const res = await fetch((import.meta.env.VITE_API_URL || 'http://localhost:3001/api') + '/auth/login', {
        method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({email, password}),
      });
      if (!res.ok) throw Error(res.status === 401 ? 'Confira seu e-mail e sua senha e tente novamente.' : 'Não foi possível entrar. Tente novamente em instantes.');
      const data = await res.json();
      setResult('Acesso validado para ' + data.user.email + '. A área conectada à API ainda está em desenvolvimento. Explore a demonstração abaixo.');
    } catch (error) {
      setResult(error instanceof TypeError ? 'Não foi possível conectar ao servidor. Você pode explorar a demonstração abaixo.' : error instanceof Error ? error.message : 'Não foi possível entrar. Tente novamente.');
    } finally {
      setLoading(false);
    }
  }

  function exitDemo() {
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
    setDemo(false);
  }

  return demo ? <Demo onExit={exitDemo} theme={theme} onToggle={toggleTheme}/> : <main className="login-shell">
    <div className="login-theme-switch"><ThemeToggle theme={theme} onToggle={toggleTheme}/></div>
    <section className="login-story" aria-label="Criarte Gestão">
      <img className="login-logo" src={brand.logoUrl} alt="Criarte — do berçário à pré-escola"/>
      <div className="login-story-copy">
        <span className="page-eyebrow">ESCOLA CRIARTE</span>
        <h1>O dia a dia da escola,<br/><span>com tudo no lugar.</span></h1>
        <p>Famílias, matrículas e rotina escolar. Organize o que precisa de atenção para seguir cuidando de cada criança.</p>
        <div className="login-areas"><span><i className="color-red"/>Famílias</span><span><i className="color-orange"/>Matrículas</span><span><i className="color-green"/>Rotina escolar</span></div>
      </div>
      <p className="login-story-footer">Do berçário à pré-escola, cuidado em cada etapa.</p>
    </section>
    <section className="login-entry" aria-labelledby="login-title">
      <div className="login-card">
        <span className="login-overline">GESTÃO ESCOLAR</span>
        <h2 id="login-title">Que bom ter você aqui.</h2>
        <p className="login-description">Entre para acompanhar o dia a dia da Criarte.</p>
        <form className="form login-form" onSubmit={login}>
          <label htmlFor="email">E-mail<input id="email" name="email" type="email" autoComplete="username" placeholder="seuemail@exemplo.com" required value={email} onChange={e => setEmail(e.target.value)}/></label>
          <label htmlFor="password">Senha<span className="password-field"><input id="password" name="password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" placeholder="Digite sua senha" required value={password} onChange={e => setPassword(e.target.value)}/><button type="button" className="password-toggle" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'} aria-pressed={showPassword}><Icon name={showPassword ? 'eyeOff' : 'eye'} size={19}/></button></span></label>
          <button className="btn login-submit" disabled={loading}>{loading ? 'Entrando…' : 'Entrar'}<Icon name="arrowRight" size={18}/></button>
        </form>
        {result && <p className="login-feedback" role="status">{result}</p>}
        <div className="login-demo"><span>Quer conhecer o sistema?</span><button className="demo-button" onClick={() => setDemo(true)}>Explorar demonstração<Icon name="arrowUpRight" size={17}/></button><small>Sem cadastro, com dados de exemplo.</small></div>
      </div>
      <footer className="login-entry-footer">Criarte Gestão <span>·</span> Escola e família, mais próximas.</footer>
    </section>
  </main>;
}

createRoot(document.getElementById('root')!).render(<App/>);
