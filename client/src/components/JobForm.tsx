import { useState, type FormEvent } from 'react';
import { MAX_URLS_PER_JOB } from '@url-checker/shared';

import { api } from '../api';

const PLACEHOLDER = ['https://example.com', 'https://github.com', 'https://httpstat.us/500'].join('\n');

export function JobForm({ onCreated }: { onCreated: (jobId: string) => void }) {
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const lineCount = text.split('\n').filter((line) => line.trim() !== '').length;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setIsSubmitting(true);
    setError(null);

    try {
      const { jobId } = await api.createJob(text);
      setText('');
      onCreated(jobId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create the job');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form className="card" onSubmit={submit}>
      <h2>New job</h2>
      <p className="hint">One URL per line, up to {MAX_URLS_PER_JOB}.</p>

      <textarea
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder={PLACEHOLDER}
        rows={8}
        spellCheck={false}
        disabled={isSubmitting}
      />

      {error && <pre className="alert">{error}</pre>}

      <div className="form__footer">
        <span className="hint">{lineCount} url(s)</span>
        <button type="submit" disabled={isSubmitting || lineCount === 0}>
          {isSubmitting ? 'Starting…' : 'Check URLs'}
        </button>
      </div>
    </form>
  );
}
