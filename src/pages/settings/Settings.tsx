import { Navigate, useSearchParams } from 'react-router-dom';

/** Account is part of Profile now; old links land on the matching block. */
const MOVED: Record<string, string> = { personal: 'account', 'apply-settings': 'answers', 'job-preferences': 'chasing', billing: 'billing' };

export default function Settings() {
  const [params] = useSearchParams();
  return <Navigate to={`/app/profile#${MOVED[params.get('s') ?? ''] ?? 'account'}`} replace />;
}
