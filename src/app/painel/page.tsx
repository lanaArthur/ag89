import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { sair } from "./actions";

export default function PainelPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4">
      <h1 className="text-3xl font-bold">Painel AG89</h1>
      <Suspense fallback={<p>Carregando...</p>}>
        <UsuarioLogado />
      </Suspense>
      <Link
        href="/clientes"
        className="rounded-md bg-foreground px-3 py-2 font-medium text-background"
      >
        Ver clientes
      </Link>
      <form action={sair}>
        <button className="rounded-md border border-foreground/20 px-3 py-2">
          Sair
        </button>
      </form>
    </main>
  );
}

async function UsuarioLogado() {
  await connection();
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const usuarioId = data?.claims.sub;

  if (!usuarioId) {
    return null;
  }

  const { data: perfil } = await supabase
    .from("perfis")
    .select("nome, perfil_setores(setor, nivel)")
    .eq("id", usuarioId)
    .single();

  if (!perfil) {
    return <p>Seu usuário ainda não tem perfil. Fale com o ADM da agência.</p>;
  }

  const souAdm = perfil.perfil_setores.some((s) => s.setor === "adm");

  return (
    <div className="flex flex-col items-center gap-4 text-center">
      <div>
        <p>Olá, {perfil.nome}!</p>
        <ul className="mt-2 text-sm text-foreground/70">
          {perfil.perfil_setores.map((s) => (
            <li key={s.setor}>
              {s.setor} ({s.nivel})
            </li>
          ))}
        </ul>
      </div>
      {souAdm && (
        <Link href="/adm" className="rounded-md border border-foreground/20 px-3 py-2">
          Administração
        </Link>
      )}
    </div>
  );
}