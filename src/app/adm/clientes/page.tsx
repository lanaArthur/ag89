import { Suspense } from "react";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { NovoClienteForm } from "./novo-cliente-form";
import { LinhaCliente } from "./linha-cliente";

export default function AdmClientesPage() {
  return (
    <div className="flex flex-col gap-8">
      <section>
        <h2 className="text-lg font-semibold">Novo cliente</h2>
        <NovoClienteForm />
      </section>
      <Suspense fallback={<p>Carregando...</p>}>
        <ListaClientes />
      </Suspense>
    </div>
  );
}

async function ListaClientes() {
  await connection();
  const supabase = await createClient();
  const { data: clientes, error } = await supabase
    .from("clientes")
    .select("id, nome, arquivado")
    .order("nome");

  if (error || !clientes) {
    return <p className="text-red-500">Erro ao carregar os clientes.</p>;
  }

  const ativos = clientes.filter((c) => !c.arquivado);
  const arquivados = clientes.filter((c) => c.arquivado);

  return (
    <>
      <section>
        <h2 className="text-lg font-semibold">Ativos ({ativos.length})</h2>
        {ativos.length === 0 ? (
          <p className="mt-2 text-foreground/60">Nenhum cliente ativo.</p>
        ) : (
          <ul className="mt-3 flex flex-col gap-2">
            {ativos.map((c) => (
              <LinhaCliente key={c.id} id={c.id} nome={c.nome} arquivado={false} />
            ))}
          </ul>
        )}
      </section>

      {arquivados.length > 0 && (
        <section>
          <h2 className="text-lg font-semibold">Arquivados ({arquivados.length})</h2>
          <ul className="mt-3 flex flex-col gap-2">
            {arquivados.map((c) => (
              <LinhaCliente key={c.id} id={c.id} nome={c.nome} arquivado={true} />
            ))}
          </ul>
        </section>
      )}
    </>
  );
}