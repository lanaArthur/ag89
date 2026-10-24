"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

// As duas telas que mostram clientes precisam ser atualizadas após uma mudança
function atualizarTelas() {
  revalidatePath("/adm/clientes");
  revalidatePath("/clientes");
}

export async function cadastrarCliente(
  _estadoAnterior: string | null,
  formData: FormData
): Promise<string | null> {
  const nome = String(formData.get("nome")).trim();

  if (!nome) {
    return "Informe o nome do cliente.";
  }

  const supabase = await createClient();
  const { error } = await supabase.from("clientes").insert({ nome });

  if (error) {
    if (error.code === "23505") {
      return "Já existe um cliente com esse nome.";
    }
    return "Não foi possível cadastrar o cliente.";
  }

  atualizarTelas();
  return null;
}

export async function renomearCliente(
  _estadoAnterior: string | null,
  formData: FormData
): Promise<string | null> {
  const id = String(formData.get("id"));
  const nome = String(formData.get("nome")).trim();

  if (!nome) {
    return "Informe o nome do cliente.";
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("clientes")
    .update({ nome })
    .eq("id", id)
    .select("id");

  if (error) {
    if (error.code === "23505") {
      return "Já existe um cliente com esse nome.";
    }
    return "Não foi possível renomear o cliente.";
  }

  if (!data || data.length === 0) {
    return "Você não tem permissão para editar este cliente.";
  }

  atualizarTelas();
  return null;
}

export async function alternarArquivamento(formData: FormData) {
  const id = String(formData.get("id"));
  const arquivar = formData.get("arquivar") === "true";

  const supabase = await createClient();
  await supabase.from("clientes").update({ arquivado: arquivar }).eq("id", id);

  atualizarTelas();
}