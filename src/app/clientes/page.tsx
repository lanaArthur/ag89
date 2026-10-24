import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";

export default function ClientesPage() {
  return (
    <main className="mx-auto w-full max-w-2xl p-8">
      <Link href="/painel" className="text-sm text-foreground/60 hover:underline">
        ← Voltar ao painel
      </Link>
      <h1 className="mt-4 text-3xl font-bold">Clientes</h1>
      <Suspense fallback={<p className="mt-6">Carregando...</p>}>
        <ListaClientes />
      </Suspense>
    </main>
  );
}

async function ListaClientes() {
  await connection();
  const supabase = await createClient();
  const { data: clientes, error } = await supabase
    .from("clientes")
    .select("id, nome")
    .eq("arquivado", false)
    .order("nome");

  if (error) {
    console.error("Erro ao listar clientes:", error);
    return <p className="mt-6 text-red-500">Erro ao carregar os clientes.</p>;
  }

  if (!clientes || clientes.length === 0) {
    return <p className="mt-6 text-foreground/60">Nenhum cliente cadastrado.</p>;
  }

  return (
    <ul className="mt-6 flex flex-col gap-2">
      {clientes.map((cliente) => (
        <li key={cliente.id}>
          <Link
            href={`/clientes/${cliente.id}`}
            className="block rounded-lg border border-foreground/20 px-4 py-3 hover:bg-foreground/5"
          >
            {cliente.nome}
          </Link>
        </li>
      ))}
    </ul>
  );
}