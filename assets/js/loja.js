// Macerata Store — demonstração: carrinho em memória, busca, quick view, filtros
let carrinho = [];
try { carrinho = JSON.parse(localStorage.getItem("macerata_cart") || "[]"); } catch (e) { carrinho = []; }

function brl(v) { return "R$ " + v.toFixed(2).replace(".", ",").replace(/\B(?=(\d{3})+(?!\d))/g, "."); }
function salvarCarrinho() { try { localStorage.setItem("macerata_cart", JSON.stringify(carrinho)); } catch (e) {} atualizarContador(); }
function atualizarContador() { const el = document.getElementById("cart-count"); if (el) el.textContent = carrinho.length; }
function acharProduto(slug) { return (window.CATALOGO || []).find(p => p.slug === slug); }

function comprar(slug) {
  carrinho.push(slug); salvarCarrinho();
  window.location.href = (window.BASE || "") + "checkout-simulado.html";
}
function selTam(btn) {
  btn.parentElement.querySelectorAll(".tam").forEach(b => b.classList.remove("sel"));
  btn.classList.add("sel");
}
function quickView(slug) {
  const p = acharProduto(slug); if (!p) return;
  const base = window.BASE || "";
  const img = p.foto ? (String(p.foto).startsWith("http") ? p.foto : base + p.foto) : "";
  const modal = document.createElement("div");
  modal.className = "qv-modal";
  modal.innerHTML = `<div class="qv-box"><button class="qv-fechar" onclick="this.closest('.qv-modal').remove()">×</button>
    ${img ? `<img src="${img}" alt="">` : ""}
    <h3 style="margin:.7rem 0 .3rem">${p.titulo}</h3>
    <p style="color:#7a6f5f;text-decoration:line-through">${brl(p.preco_lista)}</p>
    <p style="font-weight:800;font-size:1.2rem">${brl(p.preco_atual)} ${p.desconto_pct ? `<span style="color:#b8912f">(-${p.desconto_pct}%)</span>` : ""}</p>
    <a class="btn-comprar big" style="margin-top:.7rem" href="${base}produto/${p.slug}.html">Ver produto</a></div>`;
  modal.addEventListener("click", e => { if (e.target === modal) modal.remove(); });
  document.body.appendChild(modal);
}
function filtrarCards(q) {
  q = (q || "").toLowerCase();
  document.querySelectorAll("#grade .card").forEach(c => {
    c.style.display = c.dataset.titulo.includes(q) ? "" : "none";
  });
}
function ordenarCards(modo) {
  const grade = document.getElementById("grade"); if (!grade) return;
  const cards = Array.from(grade.children);
  const preco = c => { const p = acharProduto(c.querySelector("a").getAttribute("href").split("/").pop().replace(".html", "")); return p ? p.preco_atual : 0; };
  const desc = c => { const p = acharProduto(c.querySelector("a").getAttribute("href").split("/").pop().replace(".html", "")); return p ? (p.desconto_pct || 0) : 0; };
  cards.sort((a, b) => modo === "menor" ? preco(a) - preco(b) : modo === "maior" ? preco(b) - preco(a) : desc(b) - desc(a));
  cards.forEach(c => grade.appendChild(c));
}
function renderBusca(q) {
  const alvo = document.getElementById("resultados"); if (!alvo) return;
  const base = window.BASE || "";
  const termos = (q || "").toLowerCase().split(/\s+/).filter(Boolean);
  const achados = (window.CATALOGO || []).filter(p => {
    const t = (p.titulo + " " + p.categoria).toLowerCase();
    return termos.every(t2 => t.includes(t2));
  });
  document.getElementById("sem-resultado").style.display = achados.length ? "none" : "";
  alvo.innerHTML = achados.map(p => `<article class="card">
    <a class="card-img" href="${base}produto/${p.slug}.html">${p.desconto_pct ? `<span class="selo-desconto">-${p.desconto_pct}%</span>` : ""}${p.foto ? `<img src="${String(p.foto).startsWith("http") ? p.foto : base + p.foto}" alt="" loading="lazy">` : '<div class="sem-foto">Foto em breve</div>'}</a>
    <div class="card-info"><h3><a href="${base}produto/${p.slug}.html">${p.titulo}</a></h3>
    <p class="preco-de">${brl(p.preco_lista)}</p><p class="preco-por">${brl(p.preco_atual)}</p>
    <a class="btn-comprar" href="${base}produto/${p.slug}.html">Ver produto</a></div></article>`).join("");
}
let freteAtual = { preco: 0, rotulo: "a combinar" };
function subtotalCarrinho() {
  return carrinho.reduce((s, slug) => { const p = acharProduto(slug); return s + (p ? p.preco_atual : 0); }, 0);
}
function renderTotais() {
  const el = document.getElementById("checkout-totais"); if (!el) return;
  const sub = subtotalCarrinho();
  const freteTxt = freteAtual.preco > 0 ? brl(freteAtual.preco) : freteAtual.rotulo;
  el.innerHTML = `<p style="margin-top:.6rem">Subtotal: <strong>${brl(sub)}</strong></p>` +
    `<p>Frete: <strong>${freteTxt}</strong></p>` +
    `<p style="font-size:1.15rem">Total: <strong>${brl(sub + freteAtual.preco)}</strong></p>`;
}
function renderCheckout() {
  const alvo = document.getElementById("checkout-itens"); if (!alvo) return;
  if (!carrinho.length) { freteAtual = { preco: 0, rotulo: "a combinar" }; alvo.innerHTML = "<p>Seu carrinho está vazio (demonstração).</p>"; return; }
  const linhas = carrinho.map(slug => { const p = acharProduto(slug); if (!p) return ""; return `<p>${p.titulo} — <strong>${brl(p.preco_atual)}</strong></p>`; }).join("");
  alvo.innerHTML = linhas + `<div id="checkout-totais"></div>`;
  renderTotais();
}
// Cotação de frete via Melhor Envio (endpoint próprio /api/frete — o token
// fica no servidor, nunca no navegador). Sem a conta da loja conectada, o
// endpoint responde "indisponivel" e mostramos o fechamento com o lojista:
// NENHUM preço de frete inventado é exibido.
async function calcularFrete() {
  const box = document.getElementById("frete-resultado"); if (!box) return;
  const cep = (document.getElementById("cep-frete").value || "").replace(/\D/g, "");
  if (!/^\d{8}$/.test(cep)) { box.innerHTML = "<p class='frete-msg'>Informe um CEP válido (8 dígitos) para calcular o frete.</p>"; return; }
  if (!carrinho.length) { box.innerHTML = "<p class='frete-msg'>Seu carrinho está vazio.</p>"; return; }
  box.innerHTML = "<p class='frete-msg'>Calculando o frete…</p>";
  const qtd = {};
  carrinho.forEach(slug => { qtd[slug] = (qtd[slug] || 0) + 1; });
  const itens = Object.keys(qtd).map(slug => ({ slug, quantidade: qtd[slug] }));
  try {
    const r = await fetch((window.BASE || "") + "api/frete", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ cep, itens }),
    });
    const d = await r.json();
    if (!d.ok) { box.innerHTML = `<p class='frete-msg'>${d.mensagem || "Não foi possível calcular o frete agora."}</p>`; return; }
    if (d.modo === "indisponivel" || !d.opcoes || !d.opcoes.length) {
      freteAtual = { preco: 0, rotulo: "calculado no fechamento com o lojista" };
      box.innerHTML = `<p class='frete-msg'>${d.mensagem || "Frete calculado no fechamento com o lojista."}</p>`;
      renderTotais(); return;
    }
    const selo = d.simulado ? "<p class='frete-simulado'>AMBIENTE DE TESTE — valores simulados, não são cotações reais.</p>" : "";
    window._freteOpcoes = d.opcoes;
    box.innerHTML = selo + d.opcoes.map((o, i) =>
      `<label class="frete-opcao"><input type="radio" name="frete-opcao" ${i === 0 ? "checked" : ""} onchange="selecionarFrete(${i})"> <span>${o.transportadora} — ${o.servico}</span> <strong>${brl(o.preco)}</strong> <small>(${o.prazo_dias} dia(s) úteis)</small></label>`
    ).join("");
    selecionarFrete(0);
  } catch (e) {
    box.innerHTML = "<p class='frete-msg'>Não foi possível calcular o frete agora. Ele será fechado com o lojista.</p>";
  }
}
function selecionarFrete(i) {
  const o = (window._freteOpcoes || [])[i]; if (!o) return;
  freteAtual = { preco: o.preco, rotulo: o.transportadora + " " + o.servico };
  renderTotais();
}
function finalizarDemo(e) {
  e.preventDefault();
  const freteTxt = freteAtual.preco > 0 ? ` Frete escolhido: ${freteAtual.rotulo} (${brl(freteAtual.preco)}).` : " Frete: calculado no fechamento com o lojista.";
  document.getElementById("pedido-ok").textContent = "Pedido simulado registrado com sucesso (demonstração — nenhum pedido real foi criado)." + freteTxt;
  carrinho = []; salvarCarrinho(); renderCheckout();
  return false;
}
function assinarNewsletter(e) {
  e.preventDefault();
  document.getElementById("newsletter-msg").textContent = "Inscrição registrada (demonstração).";
  return false;
}
// carrega o catálogo p/ busca/carrinho/quick view quando a página não o embutiu
(function () {
  const s = document.createElement("script");
  s.src = (window.BASE || "") + "assets/js/catalogo.js";
  s.onload = () => { atualizarContador(); renderCheckout(); };
  document.head.appendChild(s);
  document.addEventListener("DOMContentLoaded", atualizarContador);
})();
