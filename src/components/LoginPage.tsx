import { useState } from 'react';
import { Card, Form, Input, Button, Typography, Alert, Layout, Dropdown, Modal } from 'antd';
import { LockOutlined, MailOutlined, GlobalOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../lib/auth';
import { normalizeRecoveryCode } from '../lib/recovery';
import { appColors } from '../theme/tokens';

const { Title, Text, Paragraph } = Typography;

interface Props {
  /** Language picker, so the login screen can be read before signing in. */
  languageMenu: React.ComponentProps<typeof Dropdown>['menu'];
}

export default function LoginPage({ languageMenu }: Props) {
  const { t, i18n } = useTranslation();
  const { signIn, unauthorized, signOut, email, requestPasswordReset, verifyRecoveryCode } = useAuth();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resetOpen, setResetOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetSent, setResetSent] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);
  const [resetCode, setResetCode] = useState('');
  const [codeError, setCodeError] = useState(false);

  async function verifyCode() {
    if (resetCode.length !== 6) return;
    setResetBusy(true);
    setCodeError(false);
    try {
      await verifyRecoveryCode(resetEmail.trim(), resetCode);
      setResetOpen(false);
    } catch {
      setCodeError(true);
    } finally {
      setResetBusy(false);
    }
  }

  // Always shows the same success text so it doesn't reveal which emails have accounts.
  async function sendReset() {
    if (!resetEmail.includes('@')) return;
    setResetBusy(true);
    try {
      await requestPasswordReset(resetEmail.trim());
    } catch (e) {
      console.warn('Password reset request failed', e);
    } finally {
      setResetBusy(false);
      setResetSent(true);
    }
  }

  async function handleSubmit(values: { email: string; password: string }) {
    setSubmitting(true);
    setError(null);
    try {
      await signIn(values.email.trim(), values.password);
    } catch (e) {
      setError(e instanceof Error ? e.message : t('login.failed'));
    } finally {
      setSubmitting(false);
    }
  }

  const langButton = (
    <div style={{ position: 'fixed', top: 16, right: 16 }}>
      <Dropdown menu={languageMenu}>
        <Button type="text" icon={<GlobalOutlined />}>
          {i18n.language.toUpperCase()}
        </Button>
      </Dropdown>
    </div>
  );

  if (unauthorized) {
    return (
      <Layout style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24 }}>
        {langButton}
        <Card style={{ maxWidth: 440, width: '100%' }}>
          <Title level={4} style={{ marginTop: 0 }}>
            {t('login.noAccessTitle')}
          </Title>
          <Paragraph type="secondary">
            <Text code>{email}</Text> — {t('login.noAccessBody')}
          </Paragraph>
          <Button block onClick={signOut}>
            {t('app.signOut')}
          </Button>
        </Card>
      </Layout>
    );
  }

  return (
    <Layout style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24 }}>
      {langButton}
      <Card style={{ maxWidth: 400, width: '100%' }}>
        <div style={{ textAlign: 'center', marginBottom: 24 }}>
          <Title level={3} style={{ marginBottom: 0, color: appColors.primary }}>
            {t('app.name')}
          </Title>
          <Text type="secondary">{t('app.subtitle')}</Text>
        </div>

        {error && <Alert type="error" message={error} showIcon style={{ marginBottom: 16 }} />}

        <Form layout="vertical" onFinish={handleSubmit} requiredMark={false} disabled={submitting}>
          <Form.Item
            name="email"
            label={t('login.email')}
            rules={[{ required: true, message: t('login.emailRequired') }]}
          >
            <Input prefix={<MailOutlined />} autoComplete="username" placeholder="you@example.com" />
          </Form.Item>
          <Form.Item
            name="password"
            label={t('login.password')}
            rules={[{ required: true, message: t('login.passwordRequired') }]}
          >
            <Input.Password prefix={<LockOutlined />} autoComplete="current-password" />
          </Form.Item>
          <Button type="primary" htmlType="submit" block loading={submitting}>
            {t('login.submit')}
          </Button>
          <Button type="link" block onClick={() => { setResetOpen(true); setResetSent(false); setResetCode(''); setCodeError(false); }}>
            {t('login.resetLink')}
          </Button>
        </Form>

        <Paragraph type="secondary" style={{ fontSize: 12, marginTop: 16, marginBottom: 0 }}>
          {t('login.restricted')}
        </Paragraph>
      </Card>
      <Modal
        open={resetOpen}
        title={t('login.resetTitle')}
        onCancel={() => setResetOpen(false)}
        okText={resetSent ? t('login.close') : t('login.resetSend')}
        confirmLoading={resetBusy}
        onOk={() => (resetSent ? setResetOpen(false) : sendReset())}
        cancelButtonProps={{ style: resetSent ? { display: 'none' } : undefined }}
      >
        {resetSent ? (
          <>
            <Alert type="success" showIcon message={t('login.resetSent', { email: resetEmail })} />
            <Paragraph type="secondary" style={{ marginTop: 16 }}>{t('login.codeHelp')}</Paragraph>
            <Input value={resetCode} inputMode="numeric" maxLength={6} autoComplete="one-time-code"
              onChange={(e) => { setResetCode(normalizeRecoveryCode(e.target.value)); setCodeError(false); }}
              onPressEnter={verifyCode} placeholder={t('login.codePlaceholder')} />
            {codeError && <Alert type="error" showIcon message={t('login.codeInvalid')} style={{ marginTop: 8 }} />}
            <Button type="primary" block style={{ marginTop: 12 }} loading={resetBusy}
              disabled={resetCode.length !== 6} onClick={verifyCode}>{t('login.codeVerify')}</Button>
          </>
        ) : (
          <>
            <Paragraph type="secondary">{t('login.resetHelp')}</Paragraph>
            <Input prefix={<MailOutlined />} type="email" value={resetEmail}
              onChange={(e) => setResetEmail(e.target.value)} placeholder={t('login.email')} />
          </>
        )}
      </Modal>
    </Layout>
  );
}
