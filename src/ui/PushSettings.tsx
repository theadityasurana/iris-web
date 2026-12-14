import { useState } from 'react';
import { Switch } from '@web/ui/bits';
import { disablePush, enablePush, pushState, type PushState } from '@web/lib/webPush';

/** Settings card: turn job notifications on or off on this device. */
export function PushSettings() {
  const [state, setState] = useState<PushState>(() => pushState());
  const [busy, setBusy] = useState(false);
  if (state === 'unsupported') return null;
  const on = state === 'granted';
  const note = state === 'needs-install'
    ? 'On iPhone, add Iris to your home screen first, then turn this on from there.'
    : state === 'denied'
      ? 'Notifications are blocked for this site. Allow them in your browser’s site settings.'
      : on ? 'You’ll hear about new matching jobs on this device.' : 'Get told when new matching jobs land.';
  return (
    <div className="pf-row">
      <span className="pf-label">Job notifications</span>
      <div className="pf-value">{note}</div>
      {state === 'default' || state === 'granted' ? (
        <Switch
          checked={on}
          label="Job notifications"
          onChange={async (next) => {
            if (busy) return;
            setBusy(true);
            if (next) setState(await enablePush().catch(() => pushState()));
            else { await disablePush().catch(() => {}); setState('default'); }
            setBusy(false);
          }}
        />
      ) : <span />}
    </div>
  );
}
