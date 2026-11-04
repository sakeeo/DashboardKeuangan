import { useEffect, useState } from 'react';
import { PageContainer } from '@renderer/components/layout/PageContainer';
import { SecuritySettings } from '@renderer/components/settings/SecuritySettings';
import { call } from '@renderer/lib/api';

export function HealthPage() {
  const [info, setInfo] = useState<{ version: number; tableCount: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    call('system:getSchemaVersion').then(setInfo).catch((e: Error) => setError(e.message));
  }, []);

  return (
    <PageContainer title="Pengaturan">
      {error && <p role="alert" className="text-status-error">{error}</p>}
      {info && <p className="text-slate-subtle">Skema versi {info.version}, {info.tableCount} tabel</p>}
      <SecuritySettings />
    </PageContainer>
  );
}
