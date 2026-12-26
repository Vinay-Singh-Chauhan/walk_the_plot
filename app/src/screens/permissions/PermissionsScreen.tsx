import { useId, useState, type ReactElement } from 'react';
import type { Translator } from '../../i18n/index.ts';
import {
  Button,
  CaseCard,
  Icon,
  ScreenShell,
  Street,
  TaraAvatar,
  Toast,
  type IconName,
  type StatusTone,
} from '../../ui/index.ts';
import './permissions.css';

export type PermissionKind = 'motion' | 'microphone' | 'location';
export type PermissionStatus = 'pending' | 'granted' | 'denied';

export interface PermissionStates {
  readonly motion: PermissionStatus;
  readonly microphone: PermissionStatus;
  readonly location: PermissionStatus;
}

export type PermissionsStep = 'permissions' | 'safety';

export interface PermissionsScreenProps {
  readonly t: Translator;
  readonly permissions: PermissionStates;
  readonly onRequestPermission: (kind: PermissionKind) => void;
  readonly onContinueToSafety?: () => void;
  readonly onConfirmWalk: () => void;
  readonly onBack: () => void;
  /** Controlled step. When omitted, advances internally from `permissions` to `safety`. */
  readonly step?: PermissionsStep;
  readonly onStepChange?: (step: PermissionsStep) => void;
  /** Optional controlled safety acknowledgement checkbox state. */
  readonly safetyAccepted?: boolean;
  readonly onSafetyAcceptedChange?: (accepted: boolean) => void;
  readonly requestingPermission?: PermissionKind | null;
  readonly offline?: boolean;
  readonly error?: string | null;
  readonly onDismissError?: () => void;
  readonly loading?: boolean;
  readonly showIosMotionHint?: boolean;
  readonly reducedMotion?: boolean;
  readonly className?: string;
}

const PERMISSION_ITEMS: readonly { readonly kind: PermissionKind; readonly icon: IconName }[] = [
  { kind: 'motion', icon: 'footsteps' },
  { kind: 'microphone', icon: 'mic' },
  { kind: 'location', icon: 'compass' },
];

const STATUS_TONE: Readonly<Record<PermissionStatus, StatusTone>> = {
  granted: 'sage',
  denied: 'coral',
  pending: 'muted',
};

export function PermissionsScreen({
  t,
  permissions,
  onRequestPermission,
  onContinueToSafety,
  onConfirmWalk,
  onBack,
  step: controlledStep,
  onStepChange,
  safetyAccepted: controlledAccepted,
  onSafetyAcceptedChange,
  requestingPermission = null,
  offline = false,
  error = null,
  onDismissError,
  loading = false,
  showIosMotionHint = false,
  reducedMotion,
  className,
}: PermissionsScreenProps): ReactElement {
  const checkboxId = useId();
  const [internalStep, setInternalStep] = useState<PermissionsStep>('permissions');
  const [internalAccepted, setInternalAccepted] = useState(false);

  const step = controlledStep ?? internalStep;
  const isSafetyAccepted = controlledAccepted ?? internalAccepted;

  const setStep = (nextStep: PermissionsStep) => {
    if (controlledStep === undefined) {
      setInternalStep(nextStep);
    }
    onStepChange?.(nextStep);
  };

  const setSafetyAccepted = (accepted: boolean) => {
    if (controlledAccepted === undefined) {
      setInternalAccepted(accepted);
    }
    onSafetyAcceptedChange?.(accepted);
  };

  const allGranted =
    permissions.motion === 'granted' && permissions.microphone === 'granted' && permissions.location === 'granted';
  const anyDenied =
    permissions.motion === 'denied' || permissions.microphone === 'denied' || permissions.location === 'denied';

  const handleBack = () => {
    if (step === 'safety') {
      setStep('permissions');
      return;
    }
    onBack();
  };

  const handleContinueToSafety = () => {
    onContinueToSafety?.();
    setStep('safety');
  };

  const classes = ['wtp-perm-shell', className ?? ''].filter(Boolean).join(' ');

  const topBar = (
    <div className="wtp-perm-topbar">
      <Button variant="secondary" icon={<Icon name="arrow-left" />} onClick={handleBack}>
        {step === 'safety' ? t('safety.backAction') : t('common.back')}
      </Button>
      <span className="wtp-perm-step-pill">{step === 'safety' ? t('safety.eyebrow') : t('common.optional')}</span>
    </div>
  );

  return (
    <ScreenShell
      variant="hero"
      className={classes}
      stage={
        <Street
          walking={false}
          dim
          taraMood={allGranted ? 'pleased' : 'curious'}
          reducedMotion={reducedMotion}
          ariaLabel={t('common.brandSubtitle')}
        />
      }
      topBar={topBar}
      glassDock
    >
      {offline ? <Toast tone="warning" title={t('offline.bannerTitle')} message={t('offline.usingTapsOnly')} /> : null}

      {error ? (
        <Toast
          tone="error"
          message={error}
          dismissLabel={onDismissError ? t('common.close') : undefined}
          onDismiss={onDismissError}
        />
      ) : null}

      {step === 'permissions' ? (
        <>
          <div className="wtp-perm-intro">
            <div className="wtp-perm-intro-avatar">
              <TaraAvatar mood={allGranted ? 'pleased' : 'curious'} size={58} />
            </div>
            <div className="wtp-perm-intro-copy">
              <h1 className="wtp-perm-title">{t('permissions.title')}</h1>
              <p className="wtp-perm-subtitle">{t('permissions.subtitle')}</p>
            </div>
          </div>

          <ul className="wtp-perm-list">
            {PERMISSION_ITEMS.map(({ kind, icon }) => {
              const status = permissions[kind];
              const isRequesting = requestingPermission === kind;
              const statusLabel =
                status === 'granted'
                  ? t('permissions.granted')
                  : status === 'denied'
                    ? t('permissions.denied')
                    : t('permissions.pending');

              return (
                <li
                  key={kind}
                  data-permission={kind}
                  data-status={status}
                  className={['wtp-perm-item', `wtp-perm-item--${status}`].join(' ')}
                >
                  <div className="wtp-perm-item-head">
                    <span className="wtp-perm-item-icon" aria-hidden="true">
                      <Icon name={status === 'granted' ? 'check' : icon} size={20} />
                    </span>
                    <div className="wtp-perm-item-copy">
                      <p className="wtp-perm-item-title">{t(`permissions.${kind}.title`)}</p>
                      <p className="wtp-perm-item-reason">{t(`permissions.${kind}.reason`)}</p>
                    </div>
                    <span className={`wtp-pill wtp-pill--${STATUS_TONE[status]}`}>{statusLabel}</span>
                  </div>

                  {status === 'pending' ? (
                    <Button
                      variant="secondary"
                      fullWidth
                      loading={isRequesting}
                      loadingLabel={t('common.loading')}
                      disabled={requestingPermission !== null && !isRequesting}
                      onClick={() => onRequestPermission(kind)}
                    >
                      {t(`permissions.${kind}.allow`)}
                    </Button>
                  ) : null}

                  {status === 'denied' ? (
                    <p className="wtp-perm-fallback" role="status">
                      <Icon name="info" size={18} />
                      <span>{t(`permissions.${kind}.fallback`)}</span>
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ul>

          {showIosMotionHint && permissions.motion === 'pending' ? (
            <p className="wtp-perm-hint">{t('permissions.iosMotionHint')}</p>
          ) : null}

          {anyDenied ? <p className="wtp-perm-hint">{t('permissions.settingsHint')}</p> : null}
          {allGranted ? <p className="wtp-perm-ready">{t('permissions.readyToWalk')}</p> : null}

          <div className="wtp-perm-actions">
            <Button variant="primary" fullWidth icon={<Icon name="chevron-right" />} onClick={handleContinueToSafety}>
              {anyDenied ? t('permissions.continueWithout') : t('permissions.allowAll')}
            </Button>
          </div>
        </>
      ) : (
        <>
          <CaseCard
            tabBadge={t('safety.eyebrow')}
            statusLabel={t('safety.title')}
            statusTone="orange"
            title={t('safety.motto')}
            subtitle={t('safety.stopReminder')}
          >
            <div className="wtp-safety-intro">
              <TaraAvatar mood="curious" size={56} />
              <ul className="wtp-safety-checklist">
                <li className="wtp-safety-check-item">
                  <span className="wtp-safety-check-icon" aria-hidden="true">
                    <Icon name="volume" size={14} />
                  </span>
                  <span>{t('safety.checklist.earbuds')}</span>
                </li>
                <li className="wtp-safety-check-item">
                  <span className="wtp-safety-check-icon" aria-hidden="true">
                    <Icon name="footsteps" size={14} />
                  </span>
                  <span>{t('safety.checklist.eyesUp')}</span>
                </li>
                <li className="wtp-safety-check-item">
                  <span className="wtp-safety-check-icon" aria-hidden="true">
                    <Icon name="compass" size={14} />
                  </span>
                  <span>{t('safety.checklist.familiarRoute')}</span>
                </li>
                <li className="wtp-safety-check-item">
                  <span className="wtp-safety-check-icon" aria-hidden="true">
                    <Icon name="alert" size={14} />
                  </span>
                  <span>{t('safety.checklist.noEmergency')}</span>
                </li>
              </ul>
            </div>

            <label
              htmlFor={checkboxId}
              className={['wtp-safety-ack', isSafetyAccepted ? 'wtp-safety-ack--checked' : '']
                .filter(Boolean)
                .join(' ')}
            >
              <input
                id={checkboxId}
                type="checkbox"
                className="wtp-safety-checkbox"
                checked={isSafetyAccepted}
                onChange={(event) => setSafetyAccepted(event.target.checked)}
              />
              <span className="wtp-safety-ack-label">{t('safety.acknowledgement')}</span>
            </label>
          </CaseCard>

          <div className="wtp-perm-actions">
            <Button
              variant="primary"
              fullWidth
              icon={<Icon name="footsteps" />}
              disabled={!isSafetyAccepted || loading}
              loading={loading}
              loadingLabel={t('common.loading')}
              onClick={onConfirmWalk}
            >
              {t('safety.confirmAction')}
            </Button>
          </div>
        </>
      )}
    </ScreenShell>
  );
}
