"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type ResultadoFicha = { erro?: string; sucesso?: string } | null;

// Uma cor no formato #rrggbb
const COR_VALIDA = /^#[0-9a-f]{6}$/;

export async function salvarFicha(
  _estadoAnterior: ResultadoFicha,
  formData: FormData
): Promise<ResultadoFicha> {
  const clienteId = String(formData.get("cliente_id"));

  // Instagram sem espaços e sempre começando com @
  let instagram = String(formData.get("instagram") ?? "").replace(/\s/g, "");
  if (instagram && !instagram.startsWith("@")) {
    instagram = `@${instagram}`;
  }

  // Cores em minúsculas, com #, sem campos vazios
  const cores = formData
    .getAll("cores")
    .map((cor) => String(cor).trim().toLowerCase())
    .filter((cor) => cor !== "")
    .map((cor) => (cor.startsWith("#") ? cor : `#${cor}`));

  const tomDeVoz = String(formData.get("tom_de_voz") ?? "").trim();
  const observacoes = String(formData.get("observacoes") ?? "").trim();

  if (cores.some((cor) => !COR_VALIDA.test(cor))) {
    return { erro: "Alguma cor está num formato inválido." };
  }

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();

  // Cria a ficha se ainda não existir, ou atualiza a que já existe
  const { data, error } = await supabase
    .from("cliente_fichas")
    .upsert(
      {
        cliente_id: clienteId,
        instagram: instagram || null,
        cores: [...new Set(cores)],
        tom_de_voz: tomDeVoz || null,
        observacoes: observacoes || null,
        atualizado_em: new Date().toISOString(),
        atualizado_por: claims?.claims.sub,
      },
      { onConflict: "cliente_id" }
    )
    .select("cliente_id");

  if (error || !data || data.length === 0) {
    console.error("Erro ao salvar ficha:", error);
    return { erro: "Não foi possível salvar a ficha. Confira se você tem permissão." };
  }

  revalidatePath(`/clientes/${clienteId}`);
  return { sucesso: "Ficha salva." };
}

export async function registrarArquivo(
  clienteId: string,
  tipo: "logo" | "manual",
  caminho: string
): Promise<ResultadoFicha> {
  // O arquivo precisa estar na pasta deste cliente
  if (!caminho.startsWith(`${clienteId}/`)) {
    return { erro: "Arquivo inválido." };
  }

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();

  // Guarda o caminho antigo, para apagar o arquivo substituído
  const { data: atual } = await supabase
    .from("cliente_fichas")
    .select("logo_arquivo, manual_arquivo")
    .eq("cliente_id", clienteId)
    .maybeSingle();
  const antigo = tipo === "logo" ? atual?.logo_arquivo : atual?.manual_arquivo;

  const coluna = tipo === "logo" ? "logo_arquivo" : "manual_arquivo";
  const { data, error } = await supabase
    .from("cliente_fichas")
    .upsert(
      {
        cliente_id: clienteId,
        [coluna]: caminho,
        atualizado_em: new Date().toISOString(),
        atualizado_por: claims?.claims.sub,
      },
      { onConflict: "cliente_id" }
    )
    .select("cliente_id");

  if (error || !data || data.length === 0) {
    console.error("Erro ao registrar arquivo:", error);
    return { erro: "Não foi possível salvar o arquivo na ficha." };
  }

  if (antigo && antigo !== caminho) {
    await supabase.storage.from("marcas").remove([antigo]);
  }

  revalidatePath(`/clientes/${clienteId}`);
  return { sucesso: tipo === "logo" ? "Logo atualizado." : "Manual atualizado." };
}
