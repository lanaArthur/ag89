"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { gerarSenha } from "@/lib/senha";

export type Resultado = { erro?: string; sucesso?: string } | null;

// ---------- Funções de apoio ----------

// Confere se quem está pedindo tem crachá ADM e devolve o id dessa pessoa
async function conferirAdm() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const { data: souAdm } = await supabase.rpc("tenho_setor", { s: "adm" });
  return { supabase, meuId: claims?.claims.sub, souAdm: Boolean(souAdm) };
}

// Lê do formulário os setores, os níveis e as marcas
function lerCrachas(formData: FormData) {
  const setores = formData.getAll("setores").map(String);
  const clientes = formData.getAll("clientes").map(String);
  const crachas = setores.map((setor) => ({
    setor,
    nivel:
      setor === "cliente"
        ? "membro"
        : String(formData.get(`nivel_${setor}`) ?? "membro"),
  }));
  return { setores, clientes, crachas, ehCliente: setores.includes("cliente") };
}

// Regras dos crachás: devolve a mensagem de erro, ou null se estiver tudo certo
function conferirCrachas(setores: string[], clientes: string[]): string | null {
  const ehCliente = setores.includes("cliente");
  if (setores.length === 0) {
    return "Escolha pelo menos um setor.";
  }
  if (ehCliente && setores.length > 1) {
    return "Usuários do cliente não podem ter setores internos.";
  }
  if (ehCliente && clientes.length === 0) {
    return "Escolha a marca que este usuário pode acessar.";
  }
  return null;
}

// ---------- Criar ----------

export async function criarUsuario(
  _estadoAnterior: Resultado,
  formData: FormData
): Promise<Resultado> {
  const nome = String(formData.get("nome") ?? "").trim();
  const apelido = String(formData.get("apelido") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const senha = String(formData.get("senha") ?? "");
  const { setores, clientes, crachas, ehCliente } = lerCrachas(formData);

  if (!nome || !email) {
    return { erro: "Preencha nome e e-mail." };
  }
  if (senha.length < 8) {
    return { erro: "A senha provisória precisa ter pelo menos 8 caracteres." };
  }
  const erroCrachas = conferirCrachas(setores, clientes);
  if (erroCrachas) {
    return { erro: erroCrachas };
  }

  const { supabase, souAdm } = await conferirAdm();
  if (!souAdm) {
    return { erro: "Apenas o ADM pode criar usuários." };
  }

  // Conta de login: único passo que usa a secret key
  const admin = createAdminClient();
  const { data: criado, error: erroConta } = await admin.auth.admin.createUser({
    email,
    password: senha,
    email_confirm: true,
    app_metadata: { precisa_trocar_senha: true },
  });

  if (erroConta || !criado.user) {
    if (erroConta?.code === "email_exists") {
      return { erro: "Já existe uma conta com esse e-mail." };
    }
    console.error("Erro ao criar conta:", erroConta);
    return { erro: "Não foi possível criar a conta." };
  }

  const id = criado.user.id;

  // Se algo falhar daqui em diante, apaga a conta para não deixar cadastro pela metade
  async function desfazer(motivo: unknown): Promise<Resultado> {
    console.error("Erro ao montar o perfil, desfazendo a conta:", motivo);
    await admin.auth.admin.deleteUser(id);
    return { erro: "Não foi possível concluir o cadastro. Nada foi salvo." };
  }

  const { error: erroPerfil } = await supabase.from("perfis").insert({
    id,
    nome,
    apelido: apelido || null,
    email,
    precisa_trocar_senha: true,
  });
  if (erroPerfil) {
    return desfazer(erroPerfil);
  }

  const { error: erroSetores } = await supabase
    .from("perfil_setores")
    .insert(crachas.map((c) => ({ perfil_id: id, ...c })));
  if (erroSetores) {
    return desfazer(erroSetores);
  }

  if (ehCliente) {
    const { error: erroMarcas } = await supabase
      .from("cliente_membros")
      .insert(clientes.map((clienteId) => ({ cliente_id: clienteId, perfil_id: id })));
    if (erroMarcas) {
      return desfazer(erroMarcas);
    }
  }

  revalidatePath("/adm/usuarios");
  return {
    sucesso: `${nome} foi cadastrado(a). Passe o e-mail e a senha provisória para a pessoa.`,
  };
}

// ---------- Editar ----------

export async function editarUsuario(
  _estadoAnterior: Resultado,
  formData: FormData
): Promise<Resultado> {
  const id = String(formData.get("id"));
  const nome = String(formData.get("nome") ?? "").trim();
  const apelido = String(formData.get("apelido") ?? "").trim();
  const { setores, clientes, crachas, ehCliente } = lerCrachas(formData);

  if (!nome) {
    return { erro: "Preencha o nome." };
  }
  const erroCrachas = conferirCrachas(setores, clientes);
  if (erroCrachas) {
    return { erro: erroCrachas };
  }

  const { supabase, meuId, souAdm } = await conferirAdm();
  if (!souAdm) {
    return { erro: "Apenas o ADM pode editar usuários." };
  }
  if (id === meuId && !setores.includes("adm")) {
    return { erro: "Você não pode remover o seu próprio crachá ADM." };
  }

  // 1. Nome e apelido
  const { data: alterados, error: erroPerfil } = await supabase
    .from("perfis")
    .update({ nome, apelido: apelido || null })
    .eq("id", id)
    .select("id");
  if (erroPerfil || !alterados || alterados.length === 0) {
    console.error("Erro ao editar perfil:", erroPerfil);
    return { erro: "Não foi possível salvar os dados." };
  }

  // 2. Crachás: primeiro grava os novos, depois remove os que saíram
  const { error: erroGravar } = await supabase
    .from("perfil_setores")
    .upsert(
      crachas.map((c) => ({ perfil_id: id, ...c })),
      { onConflict: "perfil_id,setor" }
    );
  if (erroGravar) {
    console.error("Erro ao gravar crachás:", erroGravar);
    return { erro: "Não foi possível salvar os setores." };
  }

  const { error: erroRemover } = await supabase
    .from("perfil_setores")
    .delete()
    .eq("perfil_id", id)
    .not("setor", "in", `(${setores.join(",")})`);
  if (erroRemover) {
    console.error("Erro ao remover crachás:", erroRemover);
    return { erro: "Não foi possível salvar os setores." };
  }

  // 3. Marcas: mesma ideia; quem não é do cliente fica sem nenhuma
  if (ehCliente) {
    const { error: erroMarcas } = await supabase
      .from("cliente_membros")
      .upsert(
        clientes.map((clienteId) => ({ cliente_id: clienteId, perfil_id: id })),
        { onConflict: "cliente_id,perfil_id", ignoreDuplicates: true }
      );
    if (erroMarcas) {
      console.error("Erro ao gravar marcas:", erroMarcas);
      return { erro: "Não foi possível salvar as marcas." };
    }
    await supabase
      .from("cliente_membros")
      .delete()
      .eq("perfil_id", id)
      .not("cliente_id", "in", `(${clientes.join(",")})`);
  } else {
    await supabase.from("cliente_membros").delete().eq("perfil_id", id);
  }

  revalidatePath("/adm/usuarios");
  return { sucesso: "Alterações salvas." };
}

// ---------- Desativar e reativar ----------

export async function alternarAtivo(formData: FormData) {
  const id = String(formData.get("id"));
  const ativar = formData.get("ativar") === "true";

  const { supabase, meuId, souAdm } = await conferirAdm();
  if (!souAdm || id === meuId) {
    return;
  }

  // Bloqueia (ou libera) o login no Supabase Auth
  const admin = createAdminClient();
  const { error } = await admin.auth.admin.updateUserById(id, {
    ban_duration: ativar ? "none" : "876000h",
  });
  if (error) {
    console.error("Erro ao alterar acesso:", error);
    return;
  }

  // Registra a situação no perfil, para aparecer nas listas
  await supabase.from("perfis").update({ ativo: ativar }).eq("id", id);
  revalidatePath("/adm/usuarios");
}

// ---------- Redefinir senha ----------

export async function redefinirSenha(
  _estadoAnterior: Resultado,
  formData: FormData
): Promise<Resultado> {
  const id = String(formData.get("id"));

  const { supabase, meuId, souAdm } = await conferirAdm();
  if (!souAdm) {
    return { erro: "Apenas o ADM pode redefinir senhas." };
  }
  if (id === meuId) {
    return { erro: "Você não pode redefinir a sua própria senha por aqui." };
  }

  // Nova senha provisória, gerada no servidor e mostrada uma única vez
  const novaSenha = gerarSenha();

  const admin = createAdminClient();
  const { error } = await admin.auth.admin.updateUserById(id, {
    password: novaSenha,
    app_metadata: { precisa_trocar_senha: true },
  });
  if (error) {
    console.error("Erro ao redefinir senha:", error);
    return { erro: "Não foi possível redefinir a senha." };
  }

  await supabase.from("perfis").update({ precisa_trocar_senha: true }).eq("id", id);

  revalidatePath("/adm/usuarios");
  return { sucesso: novaSenha };
}