// Macerata Store — cliente REAL da API do Melhor Envio (somente cotação).
// Chamado apenas quando o projeto Pages tem os segredos da conta do Rômulo:
//   MELHOR_ENVIO_TOKEN       — token da conta dele (segredo, nunca no front)
//   MELHOR_ENVIO_CEP_ORIGEM  — CEP de expedição (fábrica/loja em Birigui/SP)
//   MELHOR_ENVIO_AMBIENTE    — 'sandbox' p/ testes; outro valor = produção
//   MELHOR_ENVIO_EMAIL       — contato do User-Agent (a API exige app + email)
// Documentação: docs.melhorenvio.com.br — POST /api/v2/me/shipment/calculate

export function baseUrlMelhorEnvio(env) {
  return env.MELHOR_ENVIO_AMBIENTE === 'sandbox'
    ? 'https://sandbox.melhorenvio.com.br'
    : 'https://melhorenvio.com.br';
}

export async function calcularFreteReal(env, { origem, destino, produtos }, fetchImpl = fetch) {
  const resp = await fetchImpl(`${baseUrlMelhorEnvio(env)}/api/v2/me/shipment/calculate`, {
    method: 'POST',
    headers: {
      'accept': 'application/json',
      'content-type': 'application/json',
      'authorization': `Bearer ${env.MELHOR_ENVIO_TOKEN}`,
      'user-agent': `MacerataStore/1.0 (${env.MELHOR_ENVIO_EMAIL || 'maceratastore.com.br'})`,
    },
    body: JSON.stringify({
      from: { postal_code: String(origem).replace(/\D/g, '') },
      to: { postal_code: String(destino).replace(/\D/g, '') },
      products: produtos,
      options: { receipt: false, own_hand: false },
    }),
  });
  const dados = await resp.json().catch(() => null);
  if (!resp.ok || !Array.isArray(dados)) {
    const e = new Error(`Melhor Envio respondeu ${resp.status} na cotação.`);
    e.codigo = 'MELHOR_ENVIO_ERRO_API';
    e.status = resp.status;
    throw e;
  }
  return dados;
}
