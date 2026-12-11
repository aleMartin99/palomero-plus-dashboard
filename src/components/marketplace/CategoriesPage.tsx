import { useCallback, useEffect, useRef, useState } from 'react';
import { Button, Card, Form, Input, InputNumber, Modal, Space, Switch, Table } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import PageHeader from '../PageHeader';
import { adminListCategories, deleteCategory, upsertCategory } from '../../lib/api';
import { useFeedback } from '../../hooks/useFeedback';
import { useDirtyForm } from '../../hooks/useDirtyForm';
import type { CategoryRow } from '../../types';

export default function CategoriesPage() {
  const { t } = useTranslation();
  const { success, error, confirmDanger, confirmDiscard } = useFeedback();
  const [form] = Form.useForm();
  const [rows, setRows] = useState<CategoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<CategoryRow | 'new' | null>(null);
  const [saving, setSaving] = useState(false);
  const submittingRef = useRef(false);
  const { dirty, markSaved } = useDirtyForm(form, undefined, { active: editing !== null });

  const load = useCallback(async () => {
    setLoading(true);
    try { setRows(await adminListCategories()); }
    catch (e) { error(e, { kind: 'load' }); }
    finally { setLoading(false); }
  }, [error]);

  useEffect(() => { load(); }, [load]);

  function open(row: CategoryRow | 'new') {
    const values = row === 'new'
      ? { slug: '', name_es: '', name_en: '', sort_order: (rows.at(-1)?.sort_order ?? 0) + 10, is_active: true }
      : { slug: row.slug, name_es: row.name_es, name_en: row.name_en, sort_order: row.sort_order, is_active: row.is_active };
    setEditing(row);
    form.setFieldsValue(values);
    markSaved(values);
  }

  async function closeModal() {
    if (saving) return;
    if (dirty && !(await confirmDiscard())) return;
    setEditing(null);
  }

  async function save() {
    // The ref flips synchronously, so a fast double-click can't submit twice before re-render.
    if (saving || submittingRef.current) return;
    submittingRef.current = true;
    try {
      let v;
      try { v = await form.validateFields(); } catch { return; } // field errors show inline
      setSaving(true);
      try {
        const isNew = editing === 'new';
        await upsertCategory({ ...v, ...(!isNew && editing ? { id: editing.id } : {}) });
        success(isNew ? 'feedback.categoryCreated' : 'feedback.categorySaved');
        setEditing(null);
        await load();
      } catch (e) {
        error(e, { known: { 409: 'market.categories.slugTaken' } });
      } finally { setSaving(false); }
    } finally { submittingRef.current = false; }
  }

  function remove(row: CategoryRow) {
    confirmDanger({
      titleKey: 'market.categories.deleteModal.title',
      bodyKey: 'market.categories.deleteModal.body',
      okKey: 'market.categories.deleteModal.ok',
      vars: { name: row.name_es },
      known: { 409: 'market.categories.inUse' },
      onConfirm: async () => { await deleteCategory(row.id); await load(); },
    });
  }

  async function toggle(row: CategoryRow, is_active: boolean) {
    try { await upsertCategory({ ...row, is_active }); success('feedback.categorySaved'); await load(); }
    catch (e) { error(e); }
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
              <Button size="small" danger onClick={() => remove(r)}>{t('market.categories.delete')}</Button>
            </Space>
          ) },
        ]}
      />
      <Modal open={editing !== null} forceRender title={editing === 'new' ? t('market.categories.new') : t('market.items.edit')}
        onCancel={closeModal} onOk={save} confirmLoading={saving} okText={t('market.save')} cancelText={t('market.cancel')}
        okButtonProps={{ disabled: editing !== 'new' && !dirty }} maskClosable={false}>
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
