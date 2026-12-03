import { useCallback, useEffect, useState } from 'react';
import { App, Button, Card, Form, Input, InputNumber, Modal, Popconfirm, Space, Switch, Table } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import PageHeader from '../PageHeader';
import { adminListCategories, AdminApiError, deleteCategory, upsertCategory } from '../../lib/api';
import type { CategoryRow } from '../../types';

export default function CategoriesPage() {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const [form] = Form.useForm();
  const [rows, setRows] = useState<CategoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<CategoryRow | 'new' | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try { setRows(await adminListCategories()); }
    catch (e) { message.error(e instanceof Error ? e.message : t('errors.loadFailed')); }
    finally { setLoading(false); }
  }, [message, t]);

  useEffect(() => { load(); }, [load]);

  function open(row: CategoryRow | 'new') {
    setEditing(row);
    form.setFieldsValue(row === 'new'
      ? { slug: '', name_es: '', name_en: '', sort_order: (rows.at(-1)?.sort_order ?? 0) + 10, is_active: true }
      : row);
  }

  async function save() {
    const v = await form.validateFields();
    setSaving(true);
    try {
      await upsertCategory({ ...v, ...(editing !== 'new' && editing ? { id: editing.id } : {}) });
      setEditing(null);
      await load();
    } catch (e) {
      message.error(e instanceof AdminApiError && e.status === 409 ? t('market.categories.slugTaken') : e instanceof Error ? e.message : t('market.saveFailed'));
    } finally { setSaving(false); }
  }

  async function remove(row: CategoryRow) {
    try { await deleteCategory(row.id); await load(); }
    catch (e) {
      message.error(e instanceof AdminApiError && e.status === 409 ? t('market.categories.inUse') : e instanceof Error ? e.message : t('market.saveFailed'));
    }
  }

  async function toggle(row: CategoryRow, is_active: boolean) {
    try { await upsertCategory({ ...row, is_active }); await load(); }
    catch (e) { message.error(e instanceof Error ? e.message : t('market.saveFailed')); }
  }

  return (
    <div>
    <PageHeader
      title={t('nav.categories')}
      subtitle={t('market.pages.categories')}
      extra={<Button type="primary" icon={<PlusOutlined />} onClick={() => open('new')}>{t('market.categories.new')}</Button>}
    />
    <Card>
      <Table<CategoryRow>
        rowKey="id"
        loading={loading}
        dataSource={rows}
        pagination={false}
        columns={[
          { title: t('market.categories.order'), dataIndex: 'sort_order', width: 80 },
          { title: t('market.categories.nameEs'), dataIndex: 'name_es' },
          { title: t('market.categories.nameEn'), dataIndex: 'name_en' },
          { title: t('market.categories.active'), key: 'active', render: (_, r) => <Switch size="small" checked={r.is_active} onChange={(v) => toggle(r, v)} /> },
          { key: 'actions', render: (_, r) => (
            <Space>
              <Button size="small" onClick={() => open(r)}>{t('market.items.edit')}</Button>
              <Popconfirm title={t('market.categories.confirmDelete')} onConfirm={() => remove(r)}>
                <Button size="small" danger>{t('market.categories.delete')}</Button>
              </Popconfirm>
            </Space>
          ) },
        ]}
      />
      <Modal open={editing !== null} forceRender title={editing === 'new' ? t('market.categories.new') : t('market.items.edit')}
        onCancel={() => setEditing(null)} onOk={save} confirmLoading={saving} okText={t('market.save')} cancelText={t('market.cancel')}>
        <Form form={form} layout="vertical" requiredMark={false}>
          <Form.Item name="name_es" label={t('market.categories.nameEs')} rules={[{ required: true, whitespace: true, max: 40 }]}><Input maxLength={40} /></Form.Item>
          <Form.Item name="name_en" label={t('market.categories.nameEn')} rules={[{ required: true, whitespace: true, max: 40 }]}><Input maxLength={40} /></Form.Item>
          <Form.Item name="slug" label={t('market.categories.slug')} extra={t('market.categories.slugHelp')}
            rules={[{ required: true, pattern: /^[a-z0-9-]{1,40}$/, message: t('market.categories.slugHelp') }]}>
            <Input maxLength={40} disabled={editing !== 'new'} />
          </Form.Item>
          <Form.Item name="sort_order" label={t('market.categories.order')} rules={[{ required: true }]}><InputNumber precision={0} /></Form.Item>
          <Form.Item name="is_active" label={t('market.categories.active')} valuePropName="checked"><Switch /></Form.Item>
        </Form>
      </Modal>
    </Card>
    </div>
  );
}
