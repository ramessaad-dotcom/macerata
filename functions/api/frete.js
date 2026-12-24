// Macerata Store — endpoint de cotação de frete do checkout.
// Cloudflare Pages Function: POST /api/frete
//   corpo: { "cep": "16200000", "itens": [{ "slug": "...", "quantidade": 1 }] }
//   resposta: { ok, modo: 'real'|'simulacao'|'indisponivel', simulado, opcoes[] }
// O token do Melhor Envio vive SÓ aqui (segredo do projeto Pages) — o front
// nunca vê credencial. Sem token, o endpoint responde modo 'indisponivel' e
// o checkout mostra "Frete calculado no fechamento com o lojista" (nunca
// exibe preço de frete inventado). GET /api/frete devolve o modo ativo.
import { cotarFrete, resolverModo, MENSAGEM_SEM_COTACAO } from '../_lib/frete.js';

function jsonResp(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}

export async function onRequestGet({ env }) {
  return jsonResp({ ok: true, servico: 'frete', modo: resolverModo(env) });
}

export async function onRequestPost({ request, env }) {
  let corpo;
  try { corpo = await request.json(); } catch {
    return jsonResp({ ok: false, erro: 'JSON_INVALIDO', mensagem: 'Corpo da requisição inválido.' }, 400);
  }
  const cep = String((corpo && corpo.cep) || '').replace(/\D/g, '');
  if (!/^\d{8}$/.test(cep)) {
    return jsonResp({ ok: false, erro: 'CEP_INVALIDO', mensagem: 'Informe um CEP de entrega válido (8 dígitos).' }, 400);
  }
  const itensBrutos = Array.isArray(corpo && corpo.itens) ? corpo.itens : [];
  const itens = itensBrutos
    .filter((i) => i && typeof i.slug === 'string')
    .map((i) => ({ slug: i.slug, quantidade: Math.min(20, Math.max(1, Math.trunc(Number(i.quantidade)) || 1)) }));
  if (!itens.length) {
    return jsonResp({ ok: false, erro: 'CARRINHO_VAZIO', mensagem: 'O carrinho está vazio.' }, 400);
  }
  try {
    return jsonResp(await cotarFrete(env, { cepDestino: cep, itens }));
  } catch (e) {
    if (e && e.codigo === 'PRODUTO_DESCONHECIDO') {
      return jsonResp({ ok: false, erro: e.codigo, mensagem: e.message }, 400);
    }
    // Qualquer outra falha (API fora, token vencido etc.): degrada com
    // elegância — a loja segue vendendo e o frete fecha com o lojista.
    console.error('frete:', e);
    return jsonResp({ ok: true, modo: 'indisponivel', simulado: false, opcoes: [], mensagem: MENSAGEM_SEM_COTACAO });
  }
}
