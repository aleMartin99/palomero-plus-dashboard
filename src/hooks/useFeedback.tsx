import { useMemo } from 'react';
import { Alert, App } from 'antd';
import { useTranslation } from 'react-i18next';
import { errorCopyKey } from '../lib/feedback';

export interface ConfirmDangerOptions {
  titleKey: string;
  bodyKey: string;
  /** Confirm button label, named after the action ("Cancelar pedido", "Eliminar"…). */
  okKey: string;
  /** Interpolation values for the title, body and button. */
  vars?: object;
  /** Red confirm button; default true. Pass false for non-destructive confirms (reactivate). */
  danger?: boolean;
  /** HTTP statuses with specific error copy, shown inline when `onConfirm` fails. */
  known?: Record<number, string>;
  /** Runs once per click; the modal closes when it resolves and stays open when it throws. */
  onConfirm: () => Promise<void>;
}

export interface Feedback {
  /** Top-right success notification, gone after 5 s. */
  success(titleKey: string, detailKey?: string, vars?: object): void;
  /** Logs the raw error and shows friendly, persistent copy (closes only when dismissed). */
  error(err: unknown, opts?: { kind?: 'save' | 'load'; known?: Record<number, string> }): void;
  /** Full confirmation modal for destructive actions ("Volver" cancel, spinner, inline error). */
  confirmDanger(o: ConfirmDangerOptions): void;
  /** Unsaved-changes modal; resolves true when the user chooses to discard. */
  confirmDiscard(): Promise<boolean>;
}

/** Notifications and modals over antd's `App.useApp()`, with copy from i18n. */
export function useFeedback(): Feedback {
  const { notification, modal } = App.useApp();
  const { t } = useTranslation();

  return useMemo<Feedback>(() => {
    const tr = (key: string, vars?: object) => t(key, vars as Record<string, unknown>);

    return {
      success(titleKey, detailKey, vars) {
        notification.success({
          title: tr(titleKey, vars),
          description: detailKey ? tr(detailKey, vars) : undefined,
          placement: 'topRight',
          duration: 5,
        });
      },

      error(err, opts = {}) {
        console.error(err);
        notification.error({
          title: tr(errorCopyKey(err, opts.kind ?? 'save', opts.known)),
          placement: 'topRight',
          duration: 0,
          // A fixed key makes repeated failed loads replace each other instead of stacking.
          key: opts.kind === 'load' ? 'load-error' : undefined,
        });
      },

      confirmDanger({ titleKey, bodyKey, okKey, vars, danger = true, known, onConfirm }) {
        const content = (errorText?: string) => (
          <>
            <div>{tr(bodyKey, vars)}</div>
            {errorText && <Alert type="error" showIcon title={errorText} style={{ marginTop: 12 }} />}
          </>
        );
        // antd's OK button already ignores clicks while its promise is pending; this keeps the
        // "run once" promise even if a second trigger slips through (e.g. Enter + click).
        let inFlight: Promise<void> | null = null;
        const instance = modal.confirm({
          title: tr(titleKey, vars),
          content: content(),
          okText: tr(okKey, vars),
          okButtonProps: { danger },
          cancelText: tr('feedback.goBack'),
          autoFocusButton: 'cancel',
          onOk: () => {
            if (inFlight) return inFlight;
            // While the action runs the modal cannot be backed out of: a closed modal would hide
            // the outcome of a destructive request that still lands (or fails silently).
            instance.update({
              content: content(),
              cancelButtonProps: { disabled: true },
              keyboard: false,
              closable: false,
              maskClosable: false,
            });
            inFlight = (async () => {
              try {
                await onConfirm();
              } catch (err) {
                console.error(err);
                // Re-enable going back so the user can retry or leave after the failure.
                instance.update({
                  content: content(tr(errorCopyKey(err, 'save', known))),
                  cancelButtonProps: { disabled: false },
                  keyboard: true,
                });
                // A rejected onOk keeps the modal open so the user can retry or go back.
                throw err;
              } finally {
                inFlight = null;
              }
            })();
            return inFlight;
          },
        });
        // Subscribing puts the hook modal in "silent" mode, so the rethrown error above only keeps
        // the modal open instead of surfacing as an unhandled promise rejection.
        void instance.then(
          () => undefined,
          () => undefined,
        );
      },

      confirmDiscard() {
        return new Promise<boolean>((resolve) => {
          modal.confirm({
            title: tr('feedback.unsavedTitle'),
            content: tr('feedback.unsavedBody'),
            okText: tr('feedback.discard'),
            okButtonProps: { danger: true },
            cancelText: tr('feedback.keepEditing'),
            autoFocusButton: 'cancel',
            onOk: () => resolve(true),
            // Also fires on Esc and the close icon.
            onCancel: () => resolve(false),
          });
        });
      },
    };
  }, [notification, modal, t]);
}
