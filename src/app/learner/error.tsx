'use client';
import PortalError from '@/components/ui/PortalError';
export default function ErrorBoundary({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <PortalError reset={reset} home="/learner" />;
}
