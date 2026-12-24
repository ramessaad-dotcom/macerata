// Macerata Store — núcleo da cotação de frete do checkout (Melhor Envio).
//
// Modos de operação (resolverModo):
//   'real'        — segredos MELHOR_ENVIO_TOKEN + MELHOR_ENVIO_CEP_ORIGEM
//                   presentes no projeto Pages: cota de verdade na API.
//   'simulacao'   — MODO_SIMULACAO=1 (ambiente de teste): usa o simulador,
//                   com todas as opções marcadas simulado:true.
//   'indisponivel'— padrão enquanto a conta do Rômulo não é conectada (ou se
//                   a API falhar): NENHUM preço é exibido; o checkout mostra
//                   "Frete calculado no fechamento com o lojista."
import { PRODUTOS_FRETE } from './produtos-frete.js';
import { calcularFreteReal } from './melhor-envio.js';
import { calcularFreteSimulado } from './melhor-envio-simulacao.js';

export const MENSAGEM_SEM_COTACAO = 'Frete calculado no fechamento com o lojista.';

export function resolverModo(env) {
  if (env && env.MELHOR_ENVIO_TOKEN && env.MELHOR_ENVIO_CEP_ORIGEM) return 'real';
  if (env && env.MODO_SIMULACAO === '1') return 'simulacao';
  return 'indisponivel';
}

// Monta o products[] da API a partir dos itens do carrinho (slug + qtd).
// Peso/medidas vêm de produtos-frete.js (padrão por categoria — ver o
// cabeçalho daquele arquivo); o preço do catálogo vai como valor segurado.
export function montarProdutos(itens) {
  return itens.map(({ slug, quantidade }) => {
    const p = PRODUTOS_FRETE[slug];
    if (!p) {
      const e = new Error(`Produto fora do catálogo de frete: ${slug}`);
      e.codigo = 'PRODUTO_DESCONHECIDO';
      throw e;
    }
    return {
      id: slug,
      width: p.largura, height: p.altura, length: p.comprimento,
      weight: p.peso, insurance_value: p.preco, quantity: quantidade,
    };
  });
}

function mapearServico(s) {
  const precoBruto = s.custom_price != null ? s.custom_price : s.price;
  const preco = precoBruto != null ? Number(precoBruto) : NaN;
  const prazoBruto = s.custom_delivery_time != null ? s.custom_delivery_time : s.delivery_time;
  return {
    id: s.id,
    transportadora: (s.company && s.company.name) || '',
    servico: s.name || '',
    preco: Number.isFinite(preco) ? Math.round(preco * 100) / 100 : null,
    prazo_dias: prazoBruto != null ? Number(prazoBruto) : null,
  };
}

export async function cotarFrete(env, { cepDestino, itens }, fetchImpl) {
  const modo = resolverModo(env);
  if (modo === 'indisponivel') {
    return { ok: true, modo, simulado: false, opcoes: [], mensagem: MENSAGEM_SEM_COTACAO };
  }
  const produtos = montarProdutos(itens);
  if (modo === 'simulacao') {
    return { ok: true, modo, simulado: true, opcoes: calcularFreteSimulado({ cepDestino, produtos }) };
  }
  const bruto = await calcularFreteReal(env, {
    origem: env.MELHOR_ENVIO_CEP_ORIGEM, destino: cepDestino, produtos,
  }, fetchImpl);
  const opcoes = bruto
    .filter((s) => s && !s.error)
    .map(mapearServico)
    .filter((o) => o.preco != null)
    .sort((a, b) => a.preco - b.preco);
  if (!opcoes.length) {
    return { ok: true, modo: 'indisponivel', simulado: false, opcoes: [], mensagem: MENSAGEM_SEM_COTACAO };
  }
  return { ok: true, modo, simulado: false, opcoes };
}
