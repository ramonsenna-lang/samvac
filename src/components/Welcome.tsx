import { useState } from 'react';

const INFO_CARDS = [
  {
    title: 'Calendário Nacional de Vacinação',
    text: 'Consulte as orientações do Ministério da Saúde.',
    href: 'https://www.gov.br/saude/pt-br/composicao/svsa/pni/calendario-tecnico',
    icon: (
      <svg viewBox="0 0 48 48" aria-hidden="true">
        <rect x="7" y="10" width="34" height="31" rx="4" fill="none" stroke="currentColor" strokeWidth="3.5" />
        <path d="M7 19h34M16 6v8M32 6v8" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" />
        <g fill="currentColor">
          <circle cx="16" cy="27" r="2.3" />
          <circle cx="24" cy="27" r="2.3" />
          <circle cx="32" cy="27" r="2.3" />
          <circle cx="16" cy="34" r="2.3" />
          <circle cx="24" cy="34" r="2.3" />
          <circle cx="32" cy="34" r="2.3" />
        </g>
      </svg>
    ),
  },
  {
    title: 'Caderneta de vacinação',
    text: 'Leve sua caderneta à unidade de saúde.',
    href: 'https://www.gov.br/saude/pt-br/vacinacao/',
    icon: (
      <svg viewBox="0 0 48 48" aria-hidden="true">
        <path d="M12 6h25a3 3 0 0 1 3 3v33H15a3 3 0 0 1-3-3z" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinejoin="round" />
        <path d="M12 36a3 3 0 0 1 3-3h25" fill="none" stroke="currentColor" strokeWidth="3" />
        <path d="M26 13v12M20 19h12" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    title: 'Vacinas no SUS',
    text: 'Procure uma UBS para se vacinar.',
    href: 'https://www.gov.br/saude/pt-br/vacinacao/',
    icon: (
      <svg viewBox="0 0 48 48" aria-hidden="true">
        <path d="M5 22 24 7l19 15v19H5z" fill="currentColor" />
        <rect x="19" y="30" width="10" height="11" fill="#fff" />
        <path d="M24 13v10M19 18h10" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" />
      </svg>
    ),
  },
];

export function Welcome({ onEnter }: { onEnter: () => void }) {
  const [logoOk, setLogoOk] = useState(true);
  const [photoOk, setPhotoOk] = useState(true);

  return (
    <div className="landing">
      <header className="landing-top">
        <a href="/" className="landing-brand" aria-label="SamVac — Etiquetas de vacinação">
          {logoOk ? (
            <img src="/brand/samvac-logo.png" alt="SamVac" className="landing-logo" onError={() => setLogoOk(false)} />
          ) : (
            <span className="landing-wordmark">SamVac</span>
          )}
        </a>
        <a href="#informacoes" className="landing-toplink">
          Sobre vacinação
        </a>
      </header>

      <main>
        <section className="hero" aria-labelledby="hero-title">
          <div className="hero-text">
            <h1 id="hero-title">Etiquetas de vacinação</h1>
            <p className="hero-sub">Cadastre vacinas e lotes. Monte e imprima suas etiquetas.</p>
            <div className="hero-actions">
              <button type="button" className="btn btn-primary btn-lg" onClick={onEnter}>
                Acessar etiquetas
              </button>
              <a href="#informacoes" className="hero-link">
                Sobre vacinação
              </a>
            </div>
          </div>
          {photoOk && (
            <figure className="hero-photo">
              <img
                src="/brand/samara-linze-sala-vacinacao.jpg"
                alt="Samara Linze, enfermeira, sorrindo em uma sala de vacinação"
                onError={() => setPhotoOk(false)}
              />
              <figcaption>
                <span className="hero-name">Samara Linze</span>
                <span className="hero-role">Enfermeira</span>
              </figcaption>
            </figure>
          )}
        </section>

        <section className="info" id="informacoes" aria-labelledby="info-title">
          <h2 id="info-title">Informações sobre vacinação</h2>
          <ul className="info-cards">
            {INFO_CARDS.map((c) => (
              <li key={c.title}>
                <a className="info-card" href={c.href} target="_blank" rel="noopener noreferrer">
                  <span className="info-icon">{c.icon}</span>
                  <span className="info-body">
                    <span className="info-title">{c.title}</span>
                    <span className="info-text">{c.text}</span>
                    <span className="sr-only"> (abre o site do Ministério da Saúde em nova aba)</span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      </main>

      <footer className="landing-foot">
        SamVac — Desenvolvido por Ramon Senna em homenagem à sua irmã, a enfermeira Samara Linze.
        <br />
        Os cadastros são armazenados apenas neste navegador.
      </footer>
    </div>
  );
}
