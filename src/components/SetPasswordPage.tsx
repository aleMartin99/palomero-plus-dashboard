import { useState } from 'react';
import { Alert, Button, Card, Form, Input, Layout, Typography } from 'antd';
import { LockOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../lib/auth';

const { Title, Paragraph } = Typography;

export default function SetPasswordPage() {
  const { t } = useTranslation();
  const { updatePassword, email, signOut } = useAuth();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onFinish(values: { password: string }) {
    setSaving(true);
    setError(null);
    try {
      await updatePassword(values.password);
    } catch (e) {
      setError(e instanceof Error ? e.message : t('login.resetFailed'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Layout style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 16 }}>
      <Card style={{ width: '100%', maxWidth: 400 }}>
        <Title level={4}>{t('login.newPasswordTitle')}</Title>
        <Paragraph type="secondary">{email}</Paragraph>
        {error && <Alert type="error" showIcon message={error} style={{ marginBottom: 16 }} />}
        <Form layout="vertical" onFinish={onFinish} requiredMark={false}>
          <Form.Item name="password" label={t('login.newPassword')}
            rules={[{ required: true, min: 8, message: t('login.passwordMin') }]}>
            <Input.Password prefix={<LockOutlined />} autoComplete="new-password" />
          </Form.Item>
          <Form.Item name="confirm" label={t('login.confirmPassword')} dependencies={['password']}
            rules={[
              { required: true, message: t('login.passwordMin') },
              ({ getFieldValue }) => ({
                validator: (_, v) => (v === getFieldValue('password') ? Promise.resolve() : Promise.reject(new Error(t('login.passwordMismatch')))),
              }),
            ]}>
            <Input.Password prefix={<LockOutlined />} autoComplete="new-password" />
          </Form.Item>
          <Button type="primary" htmlType="submit" block loading={saving}>{t('login.savePassword')}</Button>
          <Button block style={{ marginTop: 8 }} onClick={() => signOut()}>{t('app.signOut')}</Button>
        </Form>
      </Card>
    </Layout>
  );
}
