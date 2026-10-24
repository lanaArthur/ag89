import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { EditorFicha, type Ficha } from "./editor-ficha";
import { EnviarArquivo } from "./enviar-arquivo";

type Props = {
  params: Promise<{ id: string }>;
};

export default function ClientePage({ params }: Props) {
  return (
    <main className="mx-auto w-full max-w-2xl p-8">
      <Link href="/clientes" className="text-sm text-foreground/60 hover:underline">
        ← Voltar aos clientes
      </Link>
      <Suspense fallback={<p className="mt-6">Carregando...</p>}>
        <DetalheCliente params={params} />
      </Suspense>
    </main>
  );
}

async function DetalheCliente({ params }: Props) {
  const { id } = await params;
  await connection();
  const supabase = await createClient();

  const [{ data: cliente }, { data: souEquipe }, { data: possoEditar }] =
    await Promise.all([
      supabase.from("clientes").select("id, nome, arquivado").eq("id", id).maybeSingle(),
      supabase.rpc("sou_equipe_interna"),
      supabase.rpc("posso_editar_ficha"),
    ]);

  // Cliente inexistente, ou que esta pessoa não tem permissão de ver
  if (!cliente) {
    notFound();
  }

  return (
    <>
      <div className="mt-4 flex items-center gap-3">
        <h1 className="text-3xl font-bold">{cliente.nome}</h1>
        {cliente.arquivado && (
          <span className="rounded bg-foreground/10 px-2 py-0.5 text-xs">Arquivado</span>
        )}
      </div>

      {souEquipe && <FichaDaMarca clienteId={id} possoEditar={Boolean(possoEditar)} />}
    </>
  );
}

async function FichaDaMarca({
  clienteId,
  possoEditar,
}: {
  clienteId: string;
  possoEditar: boolean;
}) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("cliente_fichas")
    .select(
      "instagram, logo_arquivo, manual_arquivo, cores, tom_de_voz, observacoes, atualizado_em"
    )
    .eq("cliente_id", clienteId)
    .maybeSingle();

  const ficha = data as Ficha | null;

  // Links temporários (válidos por 1 hora) para os arquivos do bucket privado
  const [logo, manual] = await Promise.all([
    ficha?.logo_arquivo
      ? supabase.storage.from("marcas").createSignedUrl(ficha.logo_arquivo, 3600)
      : null,
    ficha?.manual_arquivo
      ? supabase.storage.from("marcas").createSignedUrl(ficha.manual_arquivo, 3600)
      : null,
  ]);
  const logoUrl = logo?.data?.signedUrl ?? null;
  const manualUrl = manual?.data?.signedUrl ?? null;

  const visualizacao = (
    <VisualizacaoFicha ficha={ficha} logoUrl={logoUrl} manualUrl={manualUrl} />
  );

  return (
    <>
      <section className="mt-8 flex flex-col gap-6 rounded-lg border border-foreground/20 p-6">
        {possoEditar ? (
          <EditorFicha clienteId={clienteId} ficha={ficha}>
            {visualizacao}
          </EditorFicha>
        ) : (
          <>
            <h2 className="text-lg font-semibold">Ficha da marca</h2>
            {visualizacao}
          </>
        )}
      </section>

      {possoEditar && (
        <section className="mt-4 flex flex-col gap-3 rounded-lg border border-foreground/20 p-6">
          <h2 className="text-lg font-semibold">Arquivos da marca</h2>
          <EnviarArquivo
            clienteId={clienteId}
            tipo="logo"
            rotulo={ficha?.logo_arquivo ? "Trocar logo" : "Enviar logo"}
            aceita="image/png,image/jpeg,image/webp"
            limiteMb={5}
          />
          <EnviarArquivo
            clienteId={clienteId}
            tipo="manual"
            rotulo={ficha?.manual_arquivo ? "Trocar manual da marca" : "Enviar manual da marca"}
            aceita="application/pdf"
            limiteMb={20}
          />
        </section>
      )}
    </>
  );
}

function VisualizacaoFicha({
  ficha,
  logoUrl,
  manualUrl,
}: {
  ficha: Ficha | null;
  logoUrl: string | null;
  manualUrl: string | null;
}) {
  if (!ficha) {
    return (
      <p className="text-foreground/60">A ficha desta marca ainda não foi preenchida.</p>
    );
  }

  return (
    <>
      {logoUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={logoUrl}
          alt="Logo da marca"
          className="h-20 w-20 rounded-lg bg-white/5 object-contain p-1"
        />
      )}

      <Item rotulo="Instagram">
        {ficha.instagram ? (
          <a
            href={`https://instagram.com/${ficha.instagram.replace("@", "")}`}
            target="_blank"
            rel="noreferrer"
            className="underline"
          >
            {ficha.instagram}
          </a>
        ) : (
          "Não informado"
        )}
      </Item>

      <Item rotulo="Cores">
        {ficha.cores.length === 0 ? (
          "Não informadas"
        ) : (
          <div className="flex flex-wrap gap-3">
            {ficha.cores.map((cor) => (
              <div key={cor} className="flex items-center gap-2">
                <span
                  className="h-6 w-6 rounded border border-foreground/20"
                  style={{ backgroundColor: cor }}
                />
                <code className="text-xs">{cor.toUpperCase()}</code>
              </div>
            ))}
          </div>
        )}
      </Item>

      <Item rotulo="Tom de voz">{ficha.tom_de_voz || "Não informado"}</Item>
      <Item rotulo="Observações">{ficha.observacoes || "Nenhuma"}</Item>

      <Item rotulo="Manual da marca">
        {manualUrl ? (
          <a href={manualUrl} target="_blank" rel="noreferrer" className="underline">
            Abrir manual (PDF)
          </a>
        ) : (
          "Não enviado"
        )}
      </Item>

      <p className="text-xs text-foreground/40">
        Atualizada em {new Date(ficha.atualizado_em).toLocaleDateString("pt-BR")}
      </p>
    </>
  );
}

function Item({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="text-sm font-medium text-foreground/60">{rotulo}</h3>
      <div className="mt-1 whitespace-pre-line">{children}</div>
    </div>
  );
}
