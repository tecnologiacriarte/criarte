import {iconMarkup as icon} from '../config/icons';

export function renderOverview({state, classrooms, students, escape: esc}) {
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';
  const active = state.contacts.filter((contact, index) => contact.k === 'lead' && !['Não fechou', 'Contrato fechado'].includes(state.stage[index]));
  const reminders = state.reminders.map((reminder, index) => ({reminder, index})).filter(({reminder}) => reminder[2] === 'Hoje');
  const visits = state.events.map((event, index) => ({event, index})).filter(({event}) => event.c === 'v');
  const meetingIndex = state.events.findIndex(event => event.c === 'd');
  const schedule = [...visits, ...(meetingIndex >= 0 ? [{event: state.events[meetingIndex], index: meetingIndex}] : [])].sort((a, b) => a.event.d - b.event.d || a.event.h - b.event.h).slice(0, 4);
  const capacity = classrooms.reduce((total, classroom) => total + classroom[2], 0);
  const occupied = classrooms.reduce((total, classroom) => total + classroom[3], 0);
  const initials = name => esc(name.split(' ').slice(0, 2).map(word => word[0]).join(''));
  const stat = (label, value, detail, name, color) => `<div class="stat-card"><span class="stat-label">${label}</span><span class="stat-icon ${color}">${icon(name, 16)}</span><strong>${value}</strong><span class="stat-footnote">${detail}</span></div>`;

  return `<div class="dashboard-intro"><div><h2>${greeting}, equipe Criarte.</h2><p>Acompanhe os compromissos, os retornos e as matrículas da escola.</p></div><button class="btn" data-go="agenda">${icon('plus', 16)}Agendar visita</button></div>
  <div class="overview-stats">
    ${stat('Alunos matriculados', students.length, `${classrooms.length} turmas, do berçário ao jardim`, 'school', '')}
    ${stat('Matrículas em andamento', active.length, 'Famílias em contato com a escola', 'contacts', 'green')}
    ${stat('Visitas nesta semana', visits.length, 'Semana de 14 a 18 de dezembro', 'calendar', 'orange')}
    ${stat('Retornos para hoje', reminders.length, reminders.length ? 'Contatos que merecem atenção' : 'Tudo em dia por aqui', 'reminders', 'red')}
  </div>
  <div class="overview-grid">
    <section class="card overview-panel" aria-labelledby="schedule-title">
      <div class="section-heading"><div><h3 id="schedule-title">Na agenda desta semana</h3><p>14 a 18 de dezembro · programação de exemplo</p></div><a class="text-link" href="#agenda">Ver agenda ${icon('arrowRight', 13)}</a></div>
      ${schedule.map(({event, index}) => `<button class="agenda-row" data-open-event="${index}"><span class="agenda-date ${event.c !== 'v' ? 'orange' : ''}"><strong>${14 + event.d}</strong><small>DEZ</small></span><span class="agenda-description"><strong>${esc(event.t)}</strong><small>${esc(event.x)}</small></span><span class="agenda-time">${icon('clock', 12)}${String(event.h).padStart(2, '0')}:00</span></button>`).join('') || '<div class="empty">Nenhum compromisso por aqui.</div>'}
    </section>
    <section class="card overview-panel" aria-labelledby="priorities-title">
      <div class="section-heading"><h3 id="priorities-title">Prioridades do dia</h3><span class="priorities-count">${reminders.length}</span></div>
      ${reminders.map(({reminder, index}) => `<div class="priority-row"><button class="complete-button" data-done="${index}" aria-label="Concluir lembrete: ${esc(reminder[0])}" title="Marcar como concluído">${icon('check', 12)}</button><div><strong>${esc(reminder[0])}</strong><p>${esc(reminder[1])}</p><span class="priority-due">${icon('clock', 11)}Retornar hoje</span></div></div>`).join('') || '<div class="empty">Tudo em dia. Os retornos de hoje foram concluídos.</div>'}
      <div class="panel-bottom"><a class="text-link" href="#lembretes">Todos os lembretes ${icon('arrowRight', 13)}</a></div>
    </section>
    <section class="card overview-panel" aria-labelledby="enrollment-title">
      <div class="section-heading"><div><h3 id="enrollment-title">Matrículas em andamento</h3><p>Famílias que estão conhecendo a Criarte</p></div><a class="text-link" href="#funil">Ver funil ${icon('arrowRight', 13)}</a></div>
      <div class="scroll"><table class="overview-contacts"><thead><tr><th>Família</th><th>Etapa</th><th>Último contato</th></tr></thead><tbody>
      ${active.slice(0, 4).map(contact => {
        const stage = state.stage[state.contacts.indexOf(contact)] || 'Sem etapa';
        const color = stage === 'Visita agendada' ? 'y' : stage === 'Visitou' ? 'g' : '';
        return `<tr><td><div class="person-cell"><span class="person-initials">${initials(contact.n)}</span><span><strong>${esc(contact.n)}</strong><small>${esc(contact.c)}</small></span></div></td><td><span class="tag ${color}">${esc(stage)}</span></td><td>${contact.d ? `Há ${contact.d} ${contact.d > 1 ? 'dias' : 'dia'}` : 'Hoje'}</td></tr>`;
      }).join('') || '<tr><td colspan="3" class="empty">Nenhuma matrícula em andamento.</td></tr>'}
      </tbody></table></div>
      <div class="panel-bottom"><a class="text-link" href="#contatos">Acompanhar todas as famílias ${icon('arrowRight', 13)}</a></div>
    </section>
    <section class="card overview-panel" aria-labelledby="classrooms-title">
      <div class="section-heading"><h3 id="classrooms-title">Como estão as turmas</h3><button class="text-link" data-classrooms="1">Ver turmas ${icon('arrowRight', 13)}</button></div>
      <div class="occupancy-summary"><strong>${capacity ? Math.round(occupied / capacity * 100) : 0}%</strong>de ocupação <span>· ${Math.max(0, capacity - occupied)} vagas disponíveis</span></div>
      <div class="occupancy-list">${classrooms.map(classroom => `<div><div class="occupancy-label"><span>${esc(classroom[0])}</span><span>${classroom[3]} de ${classroom[2]}</span></div><div class="occupancy-track"><i style="width:${classroom[2] ? Math.min(100, classroom[3] / classroom[2] * 100) : 0}%;background:${classroom[3] >= classroom[2] ? 'var(--brand-green)' : classroom[3] / classroom[2] < .6 ? 'var(--brand-orange)' : 'var(--brand-blue)'}"></i></div></div>`).join('')}</div>
    </section>
  </div>
  <p class="overview-bottom-note">${icon('school', 13)}As informações desta tela são exemplos para você conhecer o sistema.</p>`;
}
