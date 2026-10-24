import { Suspense } from "react";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { NovoUsuarioForm } from "./novo-usuario-form";
import { LinhaUsuario, type Usuario } from "./linha-usuario";

export default function AdmUsuariosPage() {
  return (
    <Suspense fallback={<p>Carregando...</p>}>
      <ConteudoUsuarios />
    </Suspense>
  );
}

async function ConteudoUsuarios() {
  await connection();
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const meuId = claims?.claims.sub;

  // As duas consultas rodam ao mesmo tempo
  const [{ data: clientes }, { data, error }] = await Promise.all([
    supabase.from("clientes").select("id, nome").eq("arquivado", false).order("nome"),
    supabase
      .from("perfis")
      .select(
        "id, nome, apelido, email, ativo, precisa_trocar_senha, perfil_setores(setor, nivel), cliente_membros(cliente_id, clientes(nome))"
      )
      .order("nome"),
  ]);

  if (error || !data) {
    console.error("Erro ao listar usuários:", error);
    return <p className="text-red-500">Erro ao carregar os usuários.</p>;
  }

  const usuarios = data as unknown as Usuario[];

  return (
    <div className="flex flex-col gap-8">
      <NovoUsuarioForm clientes={clientes ?? []} />
      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold">Pessoas ({usuarios.length})</h2>
        <ul className="flex flex-col gap-2">
          {usuarios.map((u) => (
            <LinhaUsuario
              key={u.id}
              usuario={u}
              clientes={clientes ?? []}
              souEu={u.id === meuId}
            />
          ))}
        </ul>
      </section>
    </div>
  );
}