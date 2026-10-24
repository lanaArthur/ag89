import { Suspense } from "react";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { rotuloNivel, rotuloSetor } from "@/lib/rotulos";
import { NovoUsuarioForm } from "./novo-usuario-form";

type Usuario = {
  id: string;
  nome: string;
  apelido: string | null;
  email: string | null;
  ativo: boolean;
  precisa_trocar_senha: boolean;
  perfil_setores: { setor: string; nivel: string }[];
  cliente_membros: { clientes: { nome: string } | null }[];
};

export default function AdmUsuariosPage() {
  return (
    <div className="flex flex-col gap-8">
      <Suspense fallback={null}>
        <AreaNovoUsuario />
      </Suspense>
      <Suspense fallback={<p>Carregando...</p>}>
        <ListaUsuarios />
      </Suspense>
    </div>
  );
}

async function AreaNovoUsuario() {
  await connection();
  const supabase = await createClient();
  const { data: clientes } = await supabase
    .from("clientes")
    .select("id, nome")
    .eq("arquivado", false)
    .order("nome");

  return <NovoUsuarioForm clientes={clientes ?? []} />;
}

async function ListaUsuarios() {
  await connection();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("perfis")
    .select(
      "id, nome, apelido, email, ativo, precisa_trocar_senha, perfil_setores(setor, nivel), cliente_membros(clientes(nome))"
    )
    .order("nome");

  if (error || !data) {
    console.error("Erro ao listar usuários:", error);
    return <p className="text-red-500">Erro ao carregar os usuários.</p>;
  }

  const usuarios = data as unknown as Usuario[];

  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold">Pessoas ({usuarios.length})</h2>
      <ul className="flex flex-col gap-2">
        {usuarios.map((u) => (
          <li
            key={u.id}
            className={`rounded-lg border border-foreground/20 px-4 py-3 ${
              u.ativo ? "" : "opacity-60"
            }`}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="font-medium">
                  {u.nome}
                  {u.apelido && (
                    <span className="font-normal text-foreground/60"> ({u.apelido})</span>
                  )}
                </p>
                <p className="text-sm text-foreground/60">{u.email}</p>
              </div>
              <div className="flex flex-col items-end gap-1 text-xs">
                {!u.ativo && (
                  <span className="rounded bg-red-500/20 px-2 py-0.5 text-red-400">
                    Desativado
                  </span>
                )}
                {u.precisa_trocar_senha && (
                  <span className="rounded bg-yellow-500/20 px-2 py-0.5 text-yellow-400">
                    Aguardando nova senha
                  </span>
                )}
              </div>
            </div>
            <div className="mt-2 flex flex-wrap gap-2 text-xs">
              {u.perfil_setores.map((s) => (
                <span
                  key={s.setor}
                  className="rounded-full border border-foreground/20 px-2 py-0.5"
                >
                  {rotuloSetor[s.setor]} · {rotuloNivel[s.nivel]}
                </span>
              ))}
              {u.cliente_membros.map(
                (v) =>
                  v.clientes && (
                    <span
                      key={v.clientes.nome}
                      className="rounded-full bg-foreground/10 px-2 py-0.5"
                    >
                      Marca: {v.clientes.nome}
                    </span>
                  )
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}