import { useState, type ReactElement } from 'react';
import type { Translator } from '../../i18n/index.ts';
import { PermissionsScreen, type PermissionKind } from '../../screens/permissions/index.ts';
import type { AccessState, WalkAccess } from '../../walk/controller/index.ts';
import { motionNeedsPrompt, requestAccess } from '../access.ts';
import { rememberLocationAllowed } from '../here.ts';

export interface PermissionsPageProps {
  readonly t: Translator;
  readonly access: WalkAccess;
  readonly storage: Storage | null;
  readonly online: boolean;
  readonly onAccess: (kind: PermissionKind, state: AccessState) => void;
  readonly onConfirm: () => void;
  readonly onBack: () => void;
}

export function PermissionsPage({
  t,
  access,
  storage,
  online,
  onAccess,
  onConfirm,
  onBack,
}: PermissionsPageProps): ReactElement {
  const [requesting, setRequesting] = useState<PermissionKind | null>(null);

  const request = (kind: PermissionKind) => {
    const answer = requestAccess(kind);
    setRequesting(kind);
    void answer.then((state) => {
      if (kind === 'location') rememberLocationAllowed(storage, state === 'granted');
      onAccess(kind, state);
      setRequesting(null);
    });
  };

  return (
    <PermissionsScreen
      t={t}
      permissions={access}
      onRequestPermission={request}
      requestingPermission={requesting}
      showIosMotionHint={motionNeedsPrompt()}
      offline={!online}
      onConfirmWalk={onConfirm}
      onBack={onBack}
    />
  );
}
