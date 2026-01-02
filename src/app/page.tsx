"use client";

import { FormEvent, useRef, useState } from 'react';

type Mode = 'paste' | 'csv';

const Page = () => {
  const [mode, setMode] = useState<Mode>('paste');
  const [content, setContent] = useState('');
  const [cleaned, setCleaned] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const resetFeedback = () => {
    setError('');
    setStatus('');
  };

  const handlePasteSubmit = async (event: FormEvent) => {
    event.preventDefault();
    resetFeedback();
    setLoading(true);

    try {
      const response = await fetch('/api/clean', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content }),
      });

      if (!response.ok) {
        const payload = await response.json().catch(() => null);
        throw new Error(payload?.error || 'No se pudo limpiar el contenido.');
      }

      const payload = await response.json();
      setCleaned(payload.cleaned);
      setStatus('Contenido limpio listo para copiar.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error inesperado');
    } finally {
      setLoading(false);
    }
  };

  const handleCsvSubmit = async (event: FormEvent) => {
    event.preventDefault();
    resetFeedback();

    const file = fileInputRef.current?.files?.[0];
    if (!file) {
      setError('Selecciona un archivo CSV.');
      return;
    }

    setLoading(true);

    try {
      const formData = new FormData();
      formData.append('csv', file);

      const response = await fetch('/api/clean', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const payload = await response.json().catch(() => null);
        throw new Error(payload?.error || 'No se pudo procesar el CSV.');
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'cleaned.csv';
      link.click();
      URL.revokeObjectURL(url);

      setStatus('CSV limpiado y descargado.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error inesperado');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    if (!cleaned) return;
    await navigator.clipboard.writeText(cleaned);
    setStatus('Copiado al portapapeles.');
  };

  const changeMode = (nextMode: Mode) => {
    setMode(nextMode);
    resetFeedback();
  };

  return (
    <main className="page">
      <section className="hero">
        <h1>WPBakery Cleaner</h1>
        <p>
          Limpia shortcodes de WPBakery y WordPress sin romper tu HTML. Pega contenido o sube un CSV y
          descarga el resultado listo para migrar.
        </p>
      </section>

      <section className="card">
        <div className="tabs">
          <button
            className={`tab ${mode === 'paste' ? 'active' : ''}`}
            type="button"
            onClick={() => changeMode('paste')}
            aria-pressed={mode === 'paste'}
          >
            Pegar contenido
          </button>
          <button
            className={`tab ${mode === 'csv' ? 'active' : ''}`}
            type="button"
            onClick={() => changeMode('csv')}
            aria-pressed={mode === 'csv'}
          >
            Subir CSV
          </button>
        </div>

        {mode === 'paste' ? (
          <form className="form" onSubmit={handlePasteSubmit}>
            <label className="label" htmlFor="content">
              Contenido con shortcodes
            </label>
            <textarea
              id="content"
              className="textarea"
              placeholder="[vc_row][vc_column_text]..."
              value={content}
              onChange={(event) => setContent(event.target.value)}
              required
            />
            <button className="button" type="submit" disabled={loading}>
              {loading ? 'Limpiando...' : 'Limpiar contenido'}
            </button>

            <div>
              <div className="label">Resultado</div>
              <div className="result" aria-live="polite">
                {cleaned || 'Aquí aparecerá el contenido limpio.'}
              </div>
            </div>

            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              <button className="button secondary" type="button" onClick={handleCopy} disabled={!cleaned}>
                Copiar resultado
              </button>
              <span className="helper">Se conservan etiquetas HTML válidas y texto anidado.</span>
            </div>
          </form>
        ) : (
          <form className="form" onSubmit={handleCsvSubmit}>
            <label className="label" htmlFor="csv">
              CSV con columnas id, title, content
            </label>
            <input className="file-input" id="csv" ref={fileInputRef} type="file" accept=".csv" required />
            <button className="button" type="submit" disabled={loading}>
              {loading ? 'Procesando...' : 'Limpiar CSV'}
            </button>
            <span className="helper">
              El archivo descargable mantiene las mismas columnas. Solo se limpia el campo content.
            </span>
          </form>
        )}

        {status && <div className="status">{status}</div>}
        {error && <div className="status error">{error}</div>}
      </section>
    </main>
  );
};

export default Page;
