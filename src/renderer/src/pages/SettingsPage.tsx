import { useCallback, useEffect, useState } from 'react';
import type { BusinessProfile } from '@main/services/business.service';
import { PageContainer } from '@renderer/components/layout/PageContainer';
import { BrandManager } from '@renderer/components/settings/BrandManager';
import { DataResetCard } from '@renderer/components/settings/DataResetCard';
import { LicenseCard } from '@renderer/components/settings/LicenseCard';
import { LogoUploader } from '@renderer/components/settings/LogoUploader';
import { ProfileForm } from '@renderer/components/settings/ProfileForm';
import { SecuritySettings } from '@renderer/components/settings/SecuritySettings';
import { ThemePicker } from '@renderer/components/settings/ThemePicker';
import { useToast } from '@renderer/components/shared/Toast';
import { call } from '@renderer/lib/api';
import { useDataVersion } from '@renderer/stores/data';

export function SettingsPage() {
  const [profile, setProfile] = useState<BusinessProfile | null>(null);
  const [info, setInfo] = useState<{ version: number; tableCount: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => { void call('business:getProfile').then(setProfile).catch((e: Error) => setError(e.message)); }, []);
  useEffect(() => { load(); call('system:getSchemaVersion').then(setInfo).catch((e: Error) => setError(e.message)); }, [load]);

  async function changeLogo(dataUrl: string | null) {
    try { setProfile(await call('business:setLogo', { dataUrl })); useDataVersion.getState().bump(); useToast.getState().show(dataUrl ? 'Logo disimpan' : 'Logo dihapus'); }
    catch (e) { setError((e as Error).message); }
  }

  return (
    <PageContainer title="Pengaturan" subtitle="Profil usaha, tampilan, dan keamanan">
      {error && <p role="alert" className="mb-3 text-status-error-fg">{error}</p>}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section aria-labelledby="prof-t" className="rounded-xl border border-line bg-surface shadow-card p-5">
          <h2 id="prof-t" className="mb-3 text-lg">Profil Usaha</h2>
          {profile && (
            <div className="space-y-4">
              <LogoUploader logo={profile.logoDataUrl} onChange={changeLogo} />
              <ProfileForm key={profile.id + profile.name} profile={profile} onSaved={() => { load(); useDataVersion.getState().bump(); }} />
            </div>
          )}
        </section>
        <div className="space-y-4">
          <LicenseCard />
          <ThemePicker />
          <SecuritySettings />
          <BrandManager />
          <DataResetCard info={info} />
        </div>
      </div>
    </PageContainer>
  );
}
