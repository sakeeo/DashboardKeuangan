import { PageContainer } from '@renderer/components/layout/PageContainer';

export function PlaceholderPage({ label }: { label: string }) {
  return <PageContainer title={label} />;
}
