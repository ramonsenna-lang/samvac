import { useState } from 'react';

export function Welcome({ onEnter }: { onEnter: () => void }) {
  const [logoOk, setLogoOk] = useState(true);
  return (
    <main className="welcome">
      <div className="welcome-card">
        <h1 className="welcome-title">
          {logoOk ? (
            <img
              src="/brand/samvac-logo.png"
              alt="SAMVAC"
              className="welcome-logo"
              onError={() => setLogoOk(false)}
            />
          ) : (
            <span className="welcome-wordmark">SAMVAC</span>
          )}
        </h1>
        <p className="welcome-sub">Etiquetas de Vacinação</p>
        <button type="button" className="btn btn-primary btn-lg" onClick={onEnter} autoFocus>
          Acessar etiquetas
        </button>
        <p className="welcome-note">
          Cadastro, montagem e impressão feitos neste navegador. Nenhum dado sai deste computador.
        </p>
      </div>
      <p className="welcome-dedication">Em homenagem a Samara.</p>
    </main>
  );
}
