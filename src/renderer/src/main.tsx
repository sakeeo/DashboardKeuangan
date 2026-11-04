import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import './styles.css';
import { AppGate } from './AppGate';
import { initTheme } from './theme/theme';

initTheme();
const queryClient = new QueryClient();

createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={queryClient}>
    <AppGate />
  </QueryClientProvider>
);
