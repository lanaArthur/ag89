"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function trocarSenha(
  _estadoAnterior: string | null,
  formData: FormData
): Promise<string | null> {
  const senha = String(formData.get("senha") ?? "");
  const confirmacao = String(formData.get("confirmacao") ?? "");

  if (senha.length < 8) {
    return "A senha precisa ter pelo menos 8 caracteres.";
  }
  if (senha !== confirmacao) {
    return "As duas senhas não são iguais.";
  }

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const meuId = data?.claims.sub;
  if (!meuId) {
    return "Sua sessão expirou. Entre novamente.";
  }

  // 1. A própria pessoa troca a senha da sua conta
  const { error } = await supabase.auth.updateUser({ password: senha });
  if (error) {
    if (error.code === "same_password") {
      return "A nova senha precisa ser diferente da provisória.";
    }
    if (error.code === "weak_password") {
      return "Essa senha é fraca demais. Tente uma mais longa.";
    }
    console.error("Erro ao trocar senha:", error);
    return "Não foi possível trocar a senha.";
  }

  // 2. Tira a marcação de senha provisória, na conta e no perfil.
  //    Usa a secret key, mas só sobre o próprio usuário, cujo id veio do token verificado.
  const admin = createAdminClient();
  await admin.auth.admin.updateUserById(meuId, {
    app_metadata: { precisa_trocar_senha: false },
  });
  await admin.from("perfis").update({ precisa_trocar_senha: false }).eq("id", meuId);

  // 3. Renova o token, para ele já sair sem a marcação
  await supabase.auth.refreshSession();

    return null;

}