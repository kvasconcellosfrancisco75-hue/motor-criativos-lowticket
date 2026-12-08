// Uso: node renderizar.js <arquivo.html> <saida.pdf> [pasta-de-previas]
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

(async () => {
  const [entrada, saida, previas] = process.argv.slice(2);
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 900, height: 1200 } });
  await p.goto('file://' + path.resolve(entrada), { waitUntil: 'networkidle' });
  await p.evaluate(() => document.fonts.ready);

  // reduz a escala só das páginas cujo conteúdo passa do rodapé
  const relatorio = await p.evaluate(() => {
    const out = [];
    document.querySelectorAll('.pagina:not(.capa)').forEach((pg, i) => {
      const limite = () => pg.querySelector('footer').getBoundingClientRect().top - 2;
      const fim = () => pg.querySelector('.conteudo').getBoundingClientRect().bottom;
      let escala = parseFloat(getComputedStyle(pg).getPropertyValue('--escala')) || 1;
      // páginas com sobra: aumenta um pouco a letra (máx. 1,1) para manter tamanhos parecidos
      while (fim() < limite() - 40 && escala < 1.1) {
        escala += 0.02;
        pg.style.setProperty('--escala', escala.toFixed(2));
      }
      while (fim() > limite() && escala > 0.66) {
        escala -= 0.02;
        pg.style.setProperty('--escala', escala.toFixed(2));
      }
      // figura no pé da página quando sobra espaço (mín. ~45 mm)
      const sobra = limite() - fim();
      const fig = pg.querySelector('.adesivo-fundo');
      if (fig && sobra > 170) {
        const alt = Math.min(sobra - 30, 150);
        fig.style.width = 'auto';
        fig.style.height = alt + 'px';
        fig.classList.add('mostrar');
      }
      out.push({ i: i + 2, escala: +escala.toFixed(2), sobra: Math.round(sobra) });
    });
    return out;
  });
  const estouradas = relatorio.filter((r) => r.sobra < 0);
  console.log('páginas reduzidas:', relatorio.filter((r) => r.escala < 1).map((r) => `${r.i}:${r.escala}`).join(' '));
  console.log('ainda estouradas:', estouradas.length ? JSON.stringify(estouradas) : 'nenhuma');

  await p.pdf({ path: saida, format: 'A4', printBackground: true, preferCSSPageSize: true });

  if (previas) {
    fs.mkdirSync(previas, { recursive: true });
    const pags = await p.$$('.pagina');
    for (let i = 0; i < pags.length; i++) {
      await pags[i].screenshot({ path: path.join(previas, `p${String(i + 1).padStart(2, '0')}.png`) });
    }
  }
  await b.close();
})();
