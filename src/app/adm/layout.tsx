import Link from "next/link";
import { AbasAdm } from "./abas";

export default function AdmLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <main className="mx-auto w-full max-w-3xl p-8">
      <Link href="/painel" className="text-sm text-foreground/60 hover:underline">
        ← Voltar ao painel
      </Link>
      <h1 className="mt-4 text-3xl font-bold">Administração</h1>
      <AbasAdm />
      <div className="mt-6">{children}</div>
    </main>
  );
}