import type { ReactNode } from 'react';
import { Typography } from 'antd';

const { Title, Text } = Typography;

interface Props {
  title: ReactNode;
  subtitle?: ReactNode;
  /** Page-level actions (refresh, "new"), right-aligned; wraps under the title on narrow screens. */
  extra?: ReactNode;
}

/** The title + grey subtitle every page opens with (first used on Resumen), in one place. */
export default function PageHeader({ title, subtitle, extra }: Props) {
  return (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 16,
        marginBottom: 24,
      }}
    >
      <div style={{ minWidth: 0 }}>
        <Title level={3} style={{ margin: 0 }}>
          {title}
        </Title>
        {subtitle && <Text type="secondary">{subtitle}</Text>}
      </div>
      {extra && <div>{extra}</div>}
    </div>
  );
}
