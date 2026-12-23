export type Row = { id: string; [key: string]: string | string[] };
export type Data = {
  user: { id: string; name: string; role: string };
  access: { crm: string; admin: string };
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
  const { user, access, ...rows } = json;
  for (const records of Object.values(rows))
    if (Array.isArray(records))
      for (const record of records) {
        for (const [k, v] of Object.entries(record))
          if (!Array.isArray(v)) record[k] = String(v ?? "");
      }
  return { user, access, rows };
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
  [
    "usuarios",
    "Usuários e permissões",
    "Gestão",
    "users",
    "users",
    "permissions",
  ],
];
export type Field = [
  string,
  string,
  string?,
  boolean?,
  Record<string, string>?,
];
const name: Field = ["name", "Nome"];
const contact: Field = ["contactId", "Responsável", "contacts"];
const shift: Field = [
  "shift",
  "Período",
  "select",
  false,
  { Manhã: "Manhã", Tarde: "Tarde", Integral: "Integral" },
];
const roles = {
  GESTOR: "Gestor",
  COMERCIAL: "Comercial",
  SECRETARIA: "Secretaria",
};
export const forms: Record<
  string,
  { title: string; create?: string; fields: Field[]; fixed?: boolean }
> = {
  contacts: {
    title: "Contatos",
    create: "Novo contato",
    fields: [
      name,
      ["phone", "Telefone", "tel", true],
      ["kind", "Tipo", "select", false, { LEAD: "Lead", CLIENTE: "Cliente" }],
      ["stageId", "Etapa", "stages", true],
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
      ["interest", "Turma de interesse", "text", true],
    ],
  },
  groups: { title: "Grupos", create: "Novo grupo", fields: [name] },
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
      ["description", "Descrição", "textarea"],
      ["dueAt", "Quando", "datetime-local"],
    ],
  },
  teachers: {
    title: "Professoras",
    create: "Nova professora",
    fields: [name, shift],
  },
  classrooms: {
    title: "Turmas",
    create: "Nova turma",
    fields: [
      name,
      ["ageRange", "Faixa etária"],
      ["capacity", "Vagas", "number"],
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
      ["buyer", "Comprador"],
      ["studentId", "Aluno", "students", true],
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
        { COMERCIAL: "Comercial", SECRETARIA: "Secretaria", GESTOR: "Gestor" },
      ],
      [
        "active",
        "Acesso",
        "select",
        false,
        { true: "Ativo", false: "Inativo" },
      ],
      ["password", "Senha (mínimo 12 caracteres)", "password"],
    ],
  },
  permissions: {
    title: "Permissões por perfil",
    fields: [
      ["role", "Perfil", "readonly", false, roles],
      ["module", "Módulo", "readonly"],
      [
        "access",
        "Acesso",
        "select",
        false,
        { NENHUM: "Sem acesso", VER: "Consultar", EDITAR: "Editar" },
      ],
    ],
  },
};
