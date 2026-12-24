// Macerata Store — SIMULAÇÃO de cotação do Melhor Envio (SOMENTE TESTE).
//
// Este módulo existe para testar a integração ponta a ponta sem conta real.
// Ele só é usado quando a variável MODO_SIMULACAO=1 está definida no projeto
// Pages (ambiente de teste). Em produção, sem essa flag, ele NUNCA roda:
// sem token a loja responde "frete calculado no fechamento com o lojista".
// Todos os valores retornados aqui são FICTÍCIOS e marcados simulado:true —
// o front exibe o selo "AMBIENTE DE TESTE" quando eles aparecem.

// Preço/prazo fictícios derivados do 1º dígito do CEP de destino (região),
// só para o teste ter cara de cotação. NÃO são tarifas de transportadora.
export function calcularFreteSimulado({ cepDestino, produtos }) {
  const regiao = Number(String(cepDestino).replace(/\D/g, '')[0] || 0);
  const pesoTotal = produtos.reduce((s, p) => s + p.weight * p.quantity, 0);
  const base = 14 + regiao * 2.2 + Math.max(0, pesoTotal - 1) * 3.5;
  const r2 = (v) => Math.round(v * 100) / 100;
  return [
    { id: 1, transportadora: 'Correios', servico: 'PAC', preco: r2(base), prazo_dias: 4 + regiao, simulado: true },
    { id: 2, transportadora: 'Correios', servico: 'SEDEX', preco: r2(base * 1.9), prazo_dias: 1 + Math.ceil(regiao / 2), simulado: true },
    { id: 31, transportadora: 'Jadlog', servico: '.Package', preco: r2(base * 0.92), prazo_dias: 3 + regiao, simulado: true },
  ].sort((a, b) => a.preco - b.preco);
}
