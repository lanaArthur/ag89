import { Suspense } from "react";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { sair } from "./actions";

export default function PainelPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4">
      <h1 className="text-3xl font-bold">Painel AG89</h1>
      <Suspense fallback={<p>Carregando...</p>}>
        <UsuarioLogado />
      </Suspense>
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

  return <p>Logado como {data?.claims.email}</p>;
}