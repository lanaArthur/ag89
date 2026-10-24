import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Redireciona levando junto os cookies de sessão que o Supabase possa ter renovado
function redirecionar(
  request: NextRequest,
  caminho: string,
  respostaSupabase: NextResponse
) {
  const url = request.nextUrl.clone();
  url.pathname = caminho;
  const resposta = NextResponse.redirect(url);
  respostaSupabase.cookies.getAll().forEach((cookie) => resposta.cookies.set(cookie));
  return resposta;
}

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
          Object.entries(headers).forEach(([key, value]) =>
            supabaseResponse.headers.set(key, value)
          );
        },
      },
    }
  );

  // Não coloque nenhum código entre createServerClient e getClaims.
  const { data } = await supabase.auth.getClaims();
  const usuario = data?.claims;
  const caminho = request.nextUrl.pathname;

  // 1. Sem login: só pode acessar a tela de login
  if (!usuario) {
    if (caminho.startsWith("/login")) {
      return supabaseResponse;
    }
    return redirecionar(request, "/login", supabaseResponse);
  }

  // 2. Já logado: não faz sentido ver a tela de login de novo
  if (caminho.startsWith("/login")) {
    return redirecionar(request, "/painel", supabaseResponse);
  }

  // 3. Senha provisória: enquanto não trocar, só pode ficar na tela de troca
  const precisaTrocar = usuario.app_metadata?.precisa_trocar_senha === true;
  if (precisaTrocar && !caminho.startsWith("/trocar-senha")) {
    return redirecionar(request, "/trocar-senha", supabaseResponse);
  }
  if (!precisaTrocar && caminho.startsWith("/trocar-senha")) {
    return redirecionar(request, "/painel", supabaseResponse);
  }

  // 4. Área do ADM: só quem tem crachá do ADM
  if (caminho.startsWith("/adm")) {
    const { data: souAdm } = await supabase.rpc("tenho_setor", { s: "adm" });
    if (!souAdm) {
      return redirecionar(request, "/painel", supabaseResponse);
    }
  }

  return supabaseResponse;
}