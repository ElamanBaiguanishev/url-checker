import { useState } from 'react';
import { CONCURRENCY_PER_JOB, type JobDetails } from '@url-checker/shared';

import { JobDetailsPanel } from './components/JobDetailsPanel';
import { JobForm } from './components/JobForm';
import { JobList } from './components/JobList';
import { useJobDetails } from './hooks/useJobDetails';
import { useJobList } from './hooks/useJobList';

export default function App() {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const list = useJobList();
  const details = useJobDetails(selectedId);

  const handleCreated = (jobId: string) => {
    setSelectedId(jobId);
    list.refresh();
  };

  const handleCancelled = (job: JobDetails) => {
    details.patch(job);
    list.refresh();
  };

  return (
    <div className="layout">
      <header className="header">
        <h1>URL Checker</h1>
        <p className="hint">
          HEAD requests with an artificial 0–10 s delay, {CONCURRENCY_PER_JOB} at a time per job.
        </p>
      </header>

      <main className="columns">
        <div className="column">
          <JobForm onCreated={handleCreated} />
          <JobList
            jobs={list.jobs}
            selectedId={selectedId}
            isLoading={list.isLoading}
            error={list.error}
            onSelect={setSelectedId}
          />
        </div>

        <div className="column">
          <JobDetailsPanel
            jobId={selectedId}
            job={details.job}
            error={details.error}
            isLoading={details.isLoading}
            onCancelled={handleCancelled}
          />
        </div>
      </main>
    </div>
  );
}
