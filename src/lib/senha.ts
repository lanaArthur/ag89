// Senha aleatória, sem caracteres que se confundem (l, I, O, 0, 1).
// Funciona tanto no navegador quanto no servidor.
export function gerarSenha(tamanho = 10) {
  const caracteres = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const sorteio = crypto.getRandomValues(new Uint32Array(tamanho));
  return Array.from(sorteio, (n) => caracteres[n % caracteres.length]).join("");
}