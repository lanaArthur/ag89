"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export type ResultadoCriacao = { erro?: string; sucesso?: string } | null;

export async function criarUsuario(
  _estadoAnterior: ResultadoCriacao,
  formData: FormData
): Promise<ResultadoCriacao> {
  const nome = String(formData.get("nome") ?? "").trim();
  const apelido = String(formData.get("apelido") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const senha = String(formData.get("senha") ?? "");
  const setores = formData.getAll("setores").map(String);
  const clientes = formData.getAll("clientes").map(String);
  const ehCliente = setores.includes("cliente");

  // 1. Conferir os dados
  if (!nome || !email) {
    return { erro: "Preencha nome e e-mail." };
  }
  if (senha.length < 8) {
    return { erro: "A senha provisória precisa ter pelo menos 8 caracteres." };
  }
  if (setores.length === 0) {
    return { erro: "Escolha pelo menos um setor." };
  }
  if (ehCliente && setores.length > 1) {
    return { erro: "Usuários do cliente não podem ter setores internos." };
  }
  if (ehCliente && clientes.length === 0) {
    return { erro: "Escolha a marca que este usuário pode acessar." };
  }

  // 2. Só o ADM pode criar contas
  const supabase = await createClient();
  const { data: souAdm } = await supabase.rpc("tenho_setor", { s: "adm" });
  if (!souAdm) {
    return { erro: "Apenas o ADM pode criar usuários." };
  }

  // 3. Conta de login: único passo que usa a secret key
  const admin = createAdminClient();
  const { data: criado, error: erroConta } = await admin.auth.admin.createUser({
    email,
    password: senha,
    email_confirm: true,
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
  async function desfazer(motivo: unknown): Promise<ResultadoCriacao> {
    console.error("Erro ao montar o perfil, desfazendo a conta:", motivo);
    await admin.auth.admin.deleteUser(id);
    return { erro: "Não foi possível concluir o cadastro. Nada foi salvo." };
  }

  // 4. Perfil (pelo cliente normal, passando pelo RLS)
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

  // 5. Crachás
  const { error: erroSetores } = await supabase.from("perfil_setores").insert(
    setores.map((setor) => ({
      perfil_id: id,
      setor,
      nivel:
        setor === "cliente"
          ? "membro"
          : String(formData.get(`nivel_${setor}`) ?? "membro"),
    }))
  );
  if (erroSetores) {
    return desfazer(erroSetores);
  }

  // 6. Marcas do usuário do cliente
  if (ehCliente) {
    const { error: erroMarcas } = await supabase.from("cliente_membros").insert(
      clientes.map((clienteId) => ({ cliente_id: clienteId, perfil_id: id }))
    );
    if (erroMarcas) {
      return desfazer(erroMarcas);
    }
  }

  revalidatePath("/adm/usuarios");
  return {
    sucesso: `${nome} foi cadastrado(a). Passe o e-mail e a senha provisória para a pessoa.`,
  };
}