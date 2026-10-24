"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const abas = [
  { href: "/adm/clientes", rotulo: "Clientes" },
  { href: "/adm/usuarios", rotulo: "Usuários" },
];

export function AbasAdm() {
  const caminho = usePathname();

  return (
    <nav className="mt-6 flex gap-2 border-b border-foreground/20">
      {abas.map((aba) => {
        const ativa = caminho.startsWith(aba.href);

        return (
          <Link
            key={aba.href}
            href={aba.href}
            className={`-mb-px border-b-2 px-4 py-2 text-sm ${
              ativa
                ? "border-foreground font-medium"
                : "border-transparent text-foreground/60 hover:text-foreground"
            }`}
          >
            {aba.rotulo}
          </Link>
        );
      })}
    </nav>
  );
}