// Teste automático das permissões do AG89.
//
// Cria usuários temporários, entra com cada um e confere o que o banco
// deixa ver e fazer. No final, apaga tudo que criou.
//
// Como rodar: npm run testar-permissoes

import { randomBytes } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const URL_SUPABASE = process.env.NEXT_PUBLIC_SUPABASE_URL;
const CHAVE_PUBLICA = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const CHAVE_SECRETA = process.env.SUPABASE_SECRET_KEY;

if (!URL_SUPABASE || !CHAVE_PUBLICA || !CHAVE_SECRETA) {
  console.error("Faltam variáveis no .env.local: URL, publishable key ou secret key.");
  process.exit(1);
}

const semSessao = { auth: { autoRefreshToken: false, persistSession: false } };

// Usado só para preparar e limpar os dados de teste
const admin = createClient(URL_SUPABASE, CHAVE_SECRETA, semSessao);

// ---------- Os perfis testados e o que cada um deveria poder ----------

type Perfil = {
  apelido: string;
  email: string;
  crachas: { setor: string; nivel: string }[];
  marcas: string[];
  interno: boolean;
  podeEditarFicha: boolean;
};

const PERFIS: Perfil[] = [
  {
    apelido: "Membro da criação",
    email: "teste-auto-criacao@example.com",
    crachas: [{ setor: "criacao", nivel: "membro" }],
    marcas: [],
    interno: true,
    podeEditarFicha: false,
  },
  {
    apelido: "Gestor do planejamento",
    email: "teste-auto-planejamento@example.com",
    crachas: [{ setor: "planejamento", nivel: "gestor" }],
    marcas: [],
    interno: true,
    podeEditarFicha: true,
  },
  {
    apelido: "Usuário da GFN",
    email: "teste-auto-gfn@example.com",
    crachas: [{ setor: "cliente", nivel: "membro" }],
    marcas: ["GFN"],
    interno: false,
    podeEditarFicha: false,
  },
];

// ---------- Registro dos resultados ----------

let falhas = 0;

function conferir(descricao: string, esperado: unknown, obtido: unknown) {
  const ok = JSON.stringify(esperado) === JSON.stringify(obtido);
  if (!ok) {
    falhas++;
  }
  const detalhe = ok
    ? ""
    : ` (esperado: ${JSON.stringify(esperado)}, obtido: ${JSON.stringify(obtido)})`;
  console.log(`  ${ok ? "✅" : "❌"} ${descricao}${detalhe}`);
}

// ---------- Preparação ----------

async function apagarSeExistir(email: string) {
  const { data } = await admin.auth.admin.listUsers({ perPage: 1000 });
  const existente = data?.users.find((u) => u.email === email);
  if (existente) {
    await admin.auth.admin.deleteUser(existente.id);
  }
}

async function criarUsuario(perfil: Perfil, idPorNome: Map<string, string>) {
  // Sobra de uma execução anterior que falhou no meio
  await apagarSeExistir(perfil.email);

  const senha = randomBytes(18).toString("base64url");
  const { data, error } = await admin.auth.admin.createUser({
    email: perfil.email,
    password: senha,
    email_confirm: true,
  });
  if (error || !data.user) {
    throw new Error(`Não foi possível criar ${perfil.email}: ${error?.message}`);
  }
  const id = data.user.id;

  const { error: erroPerfil } = await admin
    .from("perfis")
    .insert({ id, nome: `[TESTE] ${perfil.apelido}`, email: perfil.email });
  const { error: erroCrachas } = await admin
    .from("perfil_setores")
    .insert(perfil.crachas.map((c) => ({ perfil_id: id, ...c })));
  const { error: erroMarcas } = perfil.marcas.length
    ? await admin
        .from("cliente_membros")
        .insert(perfil.marcas.map((nome) => ({ perfil_id: id, cliente_id: idPorNome.get(nome) })))
    : { error: null };

  const erro = erroPerfil ?? erroCrachas ?? erroMarcas;
  if (erro) {
    await admin.auth.admin.deleteUser(id);
    throw new Error(`Não foi possível montar o perfil de ${perfil.email}: ${erro.message}`);
  }

  return { id, senha };
}

// ---------- Os testes de cada perfil ----------

type Referencia = {
  ativos: string[];
  gfnId: string;
  hidrogeoId: string;
  gfnTemFicha: boolean;
  observacoesGfn: string | null;
  gfnTemArquivos: boolean;
  totalPerfis: number;
};

async function testarPerfil(perfil: Perfil, senha: string, ref: Referencia) {
  console.log(`\n${perfil.apelido} (${perfil.email})`);

  // Um cliente do Supabase igual ao do sistema: chave pública + login
  const usuario = createClient(URL_SUPABASE!, CHAVE_PUBLICA!, semSessao);
  const { data: login, error: erroLogin } = await usuario.auth.signInWithPassword({
    email: perfil.email,
    password: senha,
  });
  conferir("consegue entrar", true, !erroLogin);
  if (erroLogin || !login.user) {
    return;
  }
  const meuId = login.user.id;

  // O que pode ver
  const { data: souAdm } = await usuario.rpc("tenho_setor", { s: "adm" });
  conferir("não tem crachá ADM", false, souAdm);

  const { data: possoEditar } = await usuario.rpc("posso_editar_ficha");
  conferir("pode editar fichas", perfil.podeEditarFicha, possoEditar);

  const { data: clientes } = await usuario
    .from("clientes")
    .select("nome")
    .eq("arquivado", false)
    .order("nome");
  conferir(
    "clientes que aparecem na lista",
    perfil.interno ? ref.ativos : [...perfil.marcas].sort(),
    (clientes ?? []).map((c) => c.nome)
  );

  const { data: hidrogeo } = await usuario
    .from("clientes")
    .select("id")
    .eq("id", ref.hidrogeoId)
    .maybeSingle();
  conferir("consegue abrir a Hidrogeo", perfil.interno, Boolean(hidrogeo));

  const { data: ficha } = await usuario
    .from("cliente_fichas")
    .select("cliente_id")
    .eq("cliente_id", ref.gfnId)
    .maybeSingle();
  conferir("vê a ficha da GFN", perfil.interno && ref.gfnTemFicha, Boolean(ficha));

  const { data: arquivos } = await usuario.storage.from("marcas").list(ref.gfnId);
  conferir(
    "vê os arquivos da GFN",
    perfil.interno && ref.gfnTemArquivos,
    (arquivos ?? []).length > 0
  );

  const { count: perfisVisiveis } = await usuario
    .from("perfis")
    .select("id", { count: "exact", head: true });
  conferir(
    "quantidade de perfis que vê",
    perfil.interno ? ref.totalPerfis : 1,
    perfisVisiveis
  );

  // O que pode fazer (as tentativas de ataque têm que falhar)
  const { data: invasor } = await usuario
    .from("clientes")
    .insert({ nome: "[TESTE] cliente invasor" })
    .select("id");
  conferir("bloqueado ao cadastrar cliente", true, !invasor || invasor.length === 0);
  if (invasor?.length) {
    await admin.from("clientes").delete().eq("nome", "[TESTE] cliente invasor");
  }

  const { data: cracha } = await usuario
    .from("perfil_setores")
    .insert({ perfil_id: meuId, setor: "adm", nivel: "gestor" })
    .select("perfil_id");
  conferir("bloqueado ao se dar crachá ADM", true, !cracha || cracha.length === 0);

  const { data: vinculo } = await usuario
    .from("cliente_membros")
    .insert({ perfil_id: meuId, cliente_id: ref.hidrogeoId })
    .select("perfil_id");
  conferir("bloqueado ao se vincular à Hidrogeo", true, !vinculo || vinculo.length === 0);

  // Edição da ficha com o mesmo valor que já tem, para não alterar dados reais
  if (ref.gfnTemFicha) {
    const { data: editada } = await usuario
      .from("cliente_fichas")
      .update({ observacoes: ref.observacoesGfn })
      .eq("cliente_id", ref.gfnId)
      .select("cliente_id");
    conferir("consegue editar a ficha da GFN", perfil.podeEditarFicha, (editada ?? []).length > 0);
  }

  await usuario.auth.signOut();
}

// ---------- Execução ----------

async function principal() {
  // Dados de referência, lidos com a secret key
  const { data: clientes, error } = await admin.from("clientes").select("id, nome, arquivado");
  if (error || !clientes) {
    throw new Error(`Não foi possível ler os clientes: ${error?.message}`);
  }
  const idPorNome = new Map(clientes.map((c) => [c.nome, c.id]));
  const gfnId = idPorNome.get("GFN");
  const hidrogeoId = idPorNome.get("Hidrogeo");
  if (!gfnId || !hidrogeoId) {
    throw new Error("Os clientes GFN e Hidrogeo precisam existir para o teste.");
  }

  const { data: fichaGfn } = await admin
    .from("cliente_fichas")
    .select("observacoes")
    .eq("cliente_id", gfnId)
    .maybeSingle();
  const { data: arquivosGfn } = await admin.storage.from("marcas").list(gfnId);

  const criados: { perfil: Perfil; id: string; senha: string }[] = [];

  try {
    console.log("Criando usuários temporários...");
    for (const perfil of PERFIS) {
      criados.push({ perfil, ...(await criarUsuario(perfil, idPorNome)) });
    }

    const { count: totalPerfis } = await admin
      .from("perfis")
      .select("id", { count: "exact", head: true });

    const referencia: Referencia = {
      ativos: clientes.filter((c) => !c.arquivado).map((c) => c.nome).sort(),
      gfnId,
      hidrogeoId,
      gfnTemFicha: Boolean(fichaGfn),
      observacoesGfn: fichaGfn?.observacoes ?? null,
      gfnTemArquivos: (arquivosGfn ?? []).length > 0,
      totalPerfis: totalPerfis ?? 0,
    };

    for (const { perfil, senha } of criados) {
      await testarPerfil(perfil, senha, referencia);
    }
  } finally {
    console.log("\nApagando usuários temporários...");
    for (const { id } of criados) {
      await admin.auth.admin.deleteUser(id);
    }
  }

  if (falhas === 0) {
    console.log("\nTudo certo: todas as permissões se comportaram como esperado.");
  } else {
    console.log(`\n${falhas} verificação(ões) falharam. Confira as linhas com ❌ acima.`);
    process.exitCode = 1;
  }
}

principal().catch((erro) => {
  console.error("\nErro ao rodar os testes:", erro);
  process.exitCode = 1;
});
