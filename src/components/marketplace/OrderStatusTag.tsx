import { Tag } from 'antd';
import { useTranslation } from 'react-i18next';
import type { OrderStatus } from '../../types';

const COLOR: Record<OrderStatus, string> = { new: 'blue', contacted: 'orange', completed: 'green', cancelled: 'red' };

export default function OrderStatusTag({ status }: { status: OrderStatus }) {
  const { t } = useTranslation();
  return <Tag color={COLOR[status]}>{t(`market.orderStatus.${status}`)}</Tag>;
}
