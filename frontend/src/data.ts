export type Row = { id: string; [key: string]: string | string[] };
export const areaNames = {
  atendimento: "Atendimento",
  contatos: "Contatos",
  funil: "Funil",
  agenda: "Agenda",
  cadastros: "Cadastros",
  vendas: "Vendas e contratos",
  dashboard: "Dashboard",
};
export type Area = keyof typeof areaNames;
export type Level = "EDITAR" | "VER" | "NENHUM";
export type Matrix = Record<Area, Level>;
export const pageAreas: Record<string, Area> = {
  dashboard: "dashboard",
  agenda: "agenda",
  conversas: "atendimento",
  lembretes: "atendimento",
  funil: "funil",
  contatos: "contatos",
  cadastros: "cadastros",
  contratos: "vendas",
  vendas: "vendas",
};
export type Data = {
  notice?: string;
  user: { id: string; name: string; role: string };
  access: Matrix;
  dashboardNote?: string;
  presets?: Record<string, Matrix>;
  permissions: Record<string, Matrix>;
  rows: Record<string, Row[]>;
};
export const api = import.meta.env.VITE_API_URL || "http://localhost:3001/api";
export const sessionKey = "criarte-session";
export async function request(
  token: string,
  resource = "",
  body?: object,
): Promise<Data> {
  const res = await fetch(
    api + "/workspace" + (resource ? "/" + resource : ""),
    {
      method: body ? "POST" : "GET",
      headers: {
        Authorization: "Bearer " + token,
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
    },
  );
  if (res.status === 401) throw Error("Sessão expirada. Entre novamente.");
  if (res.status === 403) throw Error("Seu perfil não permite esta ação.");
  const json = await res.json();
  if (!res.ok)
    throw Error(
      res.status >= 500
        ? "Erro no servidor. Tente novamente."
        : json.message || "Confira os dados.",
    );
  const { user, access, presets, dashboardNote, notice, ...rows } = json;
  const permissions: Record<string, Matrix> = {};
  for (const member of rows.users || []) {
    permissions[member.id] = member.areaAccess;
    delete member.areaAccess;
  }
  for (const records of Object.values(rows))
    if (Array.isArray(records))
      for (const record of records) {
        for (const [k, v] of Object.entries(record))
          if (!Array.isArray(v)) record[k] = String(v ?? "");
      }
  for (const teacher of rows.teachers || [])
    teacher.classrooms = rows.classrooms
      .filter((c: Row) => c.teachers.includes(teacher.id))
      .map((c: Row) => c.id);
  return { user, access, rows, notice, dashboardNote, presets, permissions };
}
export const pages = [
  ["dashboard", "Visão geral", "Dia a dia", "dashboard"],
  ["agenda", "Agenda", "Dia a dia", "calendar", "events"],
  ["conversas", "Conversas", "Relacionamento", "conversas", "messages"],
  ["funil", "Funil de matrículas", "Relacionamento", "funil", "stages"],
  [
    "contatos",
    "Contatos e grupos",
    "Relacionamento",
    "contacts",
    "contacts",
    "children",
    "groups",
  ],
  ["lembretes", "Lembretes", "Relacionamento", "reminders", "reminders"],
  [
    "cadastros",
    "Cadastros",
    "Administrativo",
    "records",
    "students",
    "classrooms",
    "teachers",
    "products",
  ],
  ["contratos", "Contratos", "Administrativo", "contract", "contracts"],
  ["vendas", "Vendas", "Administrativo", "sales", "sales"],
  ["usuarios", "Usuários e permissões", "Gestão", "users", "users"],
];
export type Field = [
  string,
  string,
  string?,
  boolean?,
  Record<string, string>?,
];
const name: Field = ["name", "Nome"];
export const contactKinds: Record<string, string> = {
  LEAD: "Lead",
  CLIENTE: "Cliente",
};
// Lista provisória até a confirmação da escola.
const leadSources = [
  "Indicação",
  "Instagram",
  "Google",
  "Facebook",
  "WhatsApp",
  "Site",
  "Visita presencial",
];
export const sourceOptions = {
  "": "Não informada",
  ...Object.fromEntries(leadSources.map((source) => [source, source])),
};
const contactDetails: Field[] = [
  ["name", "Nome do responsável", "text"],
  ["kind", "Tipo de contato", "select", false, contactKinds],
  ["phone", "Telefone", "tel", true],
  ["email", "E-mail", "email", true],
  ["source", "Origem do lead", "select", true, sourceOptions],
];
const contactNotes: Field = ["notes", "Observações", "textarea", true];
export const contactProfile: Field[] = [...contactDetails, contactNotes];
const contact: Field = ["contactId", "Responsável", "contacts"];
const shift: Field = [
  "shift",
  "Período",
  "select",
  false,
  { Manhã: "Manhã", Tarde: "Tarde", Integral: "Integral" },
];

export const calendars = {
  GERAL: "Geral",
  VISITAS: "Visitas (CRM)",
  ANIVERSARIOS: "Aniversários",
  DIRETORA: "Diretora",
  SECRETARIA: "Secretaria",
};
export const statuses = {
  MATRICULADO: "Matriculado",
  FORMADO: "Formado",
  SAIU: "Saiu da escola",
};
export const forms: Record<
  string,
  { title: string; create?: string; fields: Field[]; fixed?: boolean }
> = {
  contacts: {
    title: "Contatos",
    create: "Novo contato",
    fields: [
      ...contactDetails,
      ["stageId", "Etapa", "stages", true],
      contactNotes,
      ["groups", "Grupos", "multi", true],
    ],
  },
  children: {
    title: "Crianças",
    create: "Nova criança",
    fields: [
      name,
      contact,
      ["birthDate", "Nascimento", "date", true],
      ["age", "Idade", "number", true],
      ["interest", "Turma de interesse", "text", true],
      ["classroomId", "Vagas livres", "interestOptions", true],
      ["shift", "Período", "text", true],
    ],
  },
  groups: {
    title: "Grupos",
    create: "Novo grupo",
    fields: [name, ["color", "Cor do grupo", "color"]],
  },
  stages: {
    title: "Etapas",
    create: "Nova etapa",
    fields: [name, ["position", "Posição", "number"]],
  },
  events: {
    title: "Agenda da escola",
    create: "Novo compromisso",
    fields: [
      ["title", "Título"],
      ["calendar", "Agenda", "select", false, calendars],
      ["startsAt", "Início", "datetime-local"],
      ["endsAt", "Fim", "datetime-local"],
      ["contactId", "Contato", "contacts", true],
    ],
  },
  messages: {
    title: "Histórico de atendimento",
    create: "Registrar conversa",
    fixed: true,
    fields: [
      contact,
      [
        "direction",
        "Tipo",
        "select",
        false,
        { NOTA: "Nota interna", ENTRADA: "Recebida", SAIDA: "Realizada" },
      ],
      ["body", "Mensagem", "textarea"],
    ],
  },
  reminders: {
    title: "Lembretes",
    create: "Novo lembrete",
    fields: [
      [
        "targetType",
        "Aplicar a",
        "select",
        false,
        { contacts: "Contato", groups: "Grupo", stages: "Etapa" },
      ],
      ["targetId", "Destino", "target"],
      [
        "rule",
        "Prazo",
        "select",
        false,
        {
          DATA: "Data específica",
          SEM_RESPOSTA: "3 dias sem resposta",
          ENTRADA: "2 dias após entrar no grupo ou etapa",
        },
      ],
      ["description", "Descrição", "textarea"],
      ["dueAt", "Quando", "datetime-local"],
    ],
  },
  teachers: {
    title: "Professoras",
    create: "Nova professora",
    fields: [name, shift, ["classrooms", "Turmas", "multi", true]],
  },
  classrooms: {
    title: "Turmas",
    create: "Nova turma",
    fields: [
      name,
      ["ageRange", "Faixa etária"],
      shift,
      ["capacity", "Capacidade", "number"],
      ["teachers", "Professoras", "multi", true],
    ],
  },
  students: {
    title: "Alunos",
    create: "Novo aluno",
    fields: [
      name,
      ["classroomId", "Turma", "classrooms"],
      ["guardian", "Responsável"],
      shift,
      ["status", "Situação", "select", false, statuses],
    ],
  },
  products: {
    title: "Produtos",
    create: "Novo produto",
    fields: [name, ["category", "Categoria"], ["price", "Preço (R$)", "money"]],
  },
  sales: {
    title: "Vendas",
    create: "Registrar venda",
    fixed: true,
    fields: [
      ["soldAt", "Data", "date"],
      ["studentId", "Aluno", "students", true],
      ["buyer", "Comprador (obrigatório em venda avulsa)", "text", true],
      ["productId", "Produto", "products"],
      ["quantity", "Quantidade", "number"],
      [
        "paymentMethod",
        "Pagamento",
        "select",
        false,
        {
          Pix: "Pix",
          Cartão: "Cartão",
          Dinheiro: "Dinheiro",
          Boleto: "Boleto",
          Mensalidade: "Mensalidade",
        },
      ],
      ["notes", "Observação", "text", true],
    ],
  },
  contracts: {
    title: "Contratos",
    create: "Novo contrato",
    fixed: true,
    fields: [
      ["studentId", "Aluno", "students"],
      ["content", "Texto do contrato", "textarea"],
    ],
  },
  users: {
    title: "Usuários",
    create: "Novo usuário",
    fields: [
      name,
      ["email", "E-mail", "email"],
      [
        "role",
        "Perfil",
        "select",
        false,
        {
          COMERCIAL: "Comercial",
          SECRETARIA: "Secretaria",
          VISUALIZACAO: "Visualização",
          GESTOR: "Master",
        },
      ],
      [
        "active",
        "Situação",
        "select",
        false,
        { true: "Ativo", false: "Inativo" },
      ],
    ],
  },
};
