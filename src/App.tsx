import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import type { MenuProps } from 'antd';
import {
  Layout,
  Menu,
  Badge,
  Space,
  Typography,
  Dropdown,
  Avatar,
  Tag,
  Spin,
  Button,
  Drawer,
  Grid,
  Tooltip,
} from 'antd';
import {
  PieChartOutlined,
  TeamOutlined,
  MailOutlined,
  CreditCardOutlined,
  LogoutOutlined,
  GlobalOutlined,
  MenuOutlined,
  GiftOutlined,
  BarChartOutlined,
  RiseOutlined,
  ShopOutlined,
  AppstoreOutlined,
  ShoppingCartOutlined,
  SolutionOutlined,
  TagsOutlined,
  ProfileOutlined,
  DashboardOutlined,
} from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import OverviewPage from './components/OverviewPage';
import UsersPage from './components/UsersPage';
import ContactsPage from './components/ContactsPage';
import SubscriptionsPage from './components/SubscriptionsPage';
import FeaturesPage from './components/FeaturesPage';
import GiveawaysPage from './components/GiveawaysPage';
import LeadsPage from './components/LeadsPage';
import MyStorePage from './components/marketplace/MyStorePage';
import MyItemsPage from './components/marketplace/MyItemsPage';
import MyOrdersPage from './components/marketplace/MyOrdersPage';
import MerchantSummaryPage from './components/marketplace/MerchantSummaryPage';
import MerchantsPage from './components/marketplace/MerchantsPage';
import CategoriesPage from './components/marketplace/CategoriesPage';
import AllOrdersPage from './components/marketplace/AllOrdersPage';
import LoginPage from './components/LoginPage';
import SetPasswordPage from './components/SetPasswordPage';
import { useAdminData } from './hooks/useAdminData';
import { useAuth } from './lib/auth';
import { type TabKey } from './lib/roles';
import { sectionsFor } from './lib/navigation';
import { useNewOrdersCount } from './hooks/useNewOrdersCount';
import { LANGUAGE_LABELS, SUPPORTED_LANGUAGES, setLanguage } from './i18n';
import { appColors } from './theme/tokens';

const { Header, Sider, Content } = Layout;
const { Title, Text } = Typography;
const { useBreakpoint } = Grid;

const MENU_ICONS: Record<TabKey, ReactNode> = {
  overview: <PieChartOutlined />,
  users: <TeamOutlined />,
  features: <BarChartOutlined />,
  giveaways: <GiftOutlined />,
  contacts: <MailOutlined />,
  subscriptions: <CreditCardOutlined />,
  leads: <RiseOutlined />,
  merchants: <SolutionOutlined />,
  categories: <TagsOutlined />,
  allOrders: <ProfileOutlined />,
  summary: <DashboardOutlined />,
  myOrders: <ShoppingCartOutlined />,
  myItems: <AppstoreOutlined />,
  myStore: <ShopOutlined />,
};

export default function App() {
  const { t, i18n } = useTranslation();
  const { session, email, userId, role, permissions, loading: authLoading, signOut, recovering } = useAuth();
  const [tab, setTab] = useState<TabKey>('overview');
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const screens = useBreakpoint();
  const isMobile = screens.md === false || (typeof window !== 'undefined' && window.innerWidth < 768);

  const { data, loading, connection, refresh } = useAdminData(Boolean(role) && permissions.usesAdminData);

  const allowedTabs = permissions.tabs;
  const newOrders = useNewOrdersCount(allowedTabs, userId, tab);
  const newContacts = permissions.canManageContacts
    ? data.contactRequests.filter((c) => (c.status || 'new') === 'new').length
    : 0;
  // Pending work shown as a count next to the menu entry that handles it.
  const pending: Partial<Record<TabKey, number>> = {
    contacts: newContacts,
    allOrders: newOrders ?? 0,
    myOrders: newOrders ?? 0,
  };

  useEffect(() => {
    if (allowedTabs.length && !allowedTabs.includes(tab)) {
      setTab(allowedTabs[0]);
    }
  }, [allowedTabs, tab]);

  const languageMenu = {
    items: SUPPORTED_LANGUAGES.map((lang) => ({
      key: lang,
      label: LANGUAGE_LABELS[lang],
      onClick: () => setLanguage(lang),
    })),
    selectedKeys: [i18n.language],
  };

  if (authLoading) {
    return (
      <Layout style={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}>
        <Spin size="large" />
      </Layout>
    );
  }

  if (recovering) return <SetPasswordPage />;

  if (!session || !role) {
    return <LoginPage languageMenu={languageMenu} />;
  }

  const conn = {
    unconfigured: { status: 'default' as const, text: t('connection.unconfigured') },
    connected: { status: 'success' as const, text: t('connection.connected') },
    error: { status: 'warning' as const, text: t('connection.error') },
  }[connection];

  const brandHeader = (
    <div style={{ padding: '20px 16px', borderBottom: `1px solid ${appColors.border}` }}>
      <Title level={4} style={{ margin: 0, color: appColors.primary }}>
        {t('app.name')}
      </Title>
      <Text type="secondary" style={{ fontSize: 12 }}>
        {t('app.subtitle')}
      </Text>
    </div>
  );

  const menuItem = (k: TabKey) => ({
    key: k,
    icon: MENU_ICONS[k],
    label: pending[k] ? (
      <span style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%' }}>
        <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>{t(`nav.${k}`)}</span>
        <Badge count={pending[k]} size="small" />
      </span>
    ) : (
      t(`nav.${k}`)
    ),
  });

  const navigationMenu = (
    <Menu
      mode="inline"
      selectedKeys={[tab]}
      style={{ borderRight: 0, padding: '8px 0' }}
      items={sectionsFor(allowedTabs).flatMap<NonNullable<MenuProps['items']>[number]>((section) =>
        section.label
          ? [{ type: 'group' as const, key: section.key, label: t(`navGroups.${section.label}`), children: section.tabs.map(menuItem) }]
          : section.tabs.map(menuItem),
      )}
      onClick={(e) => {
        setTab(e.key as TabKey);
        setMobileDrawerOpen(false);
      }}
    />
  );

  return (
    <Layout style={{ minHeight: '100vh' }}>
      {!isMobile ? (
        <Sider theme="light" width={240} style={{ borderRight: `1px solid ${appColors.border}` }}>
          {brandHeader}
          {navigationMenu}
        </Sider>
      ) : (
        <Drawer
          placement="left"
          open={mobileDrawerOpen}
          onClose={() => setMobileDrawerOpen(false)}
          width={260}
          styles={{ body: { padding: 0 } }}
        >
          {brandHeader}
          {navigationMenu}
        </Drawer>
      )}
      <Layout>
        <Header
          style={{
            background: appColors.surface,
            borderBottom: `1px solid ${appColors.border}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            padding: isMobile ? '0 16px' : '0 24px',
            height: 64,
            lineHeight: '64px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
            {isMobile && (
              <Button
                type="text"
                icon={<MenuOutlined style={{ fontSize: 18 }} />}
                onClick={() => setMobileDrawerOpen(true)}
                aria-label="Menu"
              />
            )}
            {isMobile && (
              <Title
                level={4}
                style={{
                  margin: 0,
                  color: appColors.primary,
                  fontSize: 16,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {t('app.name')}
              </Title>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: isMobile ? 10 : 16, flexShrink: 0 }}>
            {permissions.usesAdminData && (
              !isMobile ? (
                <Badge status={conn.status} text={conn.text} />
              ) : (
                <Tooltip title={conn.text}>
                  <Badge status={conn.status} />
                </Tooltip>
              )
            )}

            <Dropdown menu={languageMenu} placement="bottomRight">
              <Button type="text" icon={<GlobalOutlined />} size={isMobile ? 'small' : 'middle'}>
                {i18n.language.toUpperCase()}
              </Button>
            </Dropdown>

            <Dropdown
              placement="bottomRight"
              menu={{
                items: [
                  {
                    key: 'user-info',
                    disabled: true,
                    label: (
                      <div style={{ padding: '4px 0' }}>
                        <div style={{ fontWeight: 600, color: 'rgba(0,0,0,0.88)' }}>{email}</div>
                        <Tag color={role === 'owner' ? 'red' : role === 'merchant' ? 'gold' : 'default'} style={{ marginTop: 4 }}>
                          {t(`roles.${role}`)}
                        </Tag>
                      </div>
                    ),
                  },
                  { type: 'divider' },
                  {
                    key: 'signout',
                    icon: <LogoutOutlined />,
                    label: t('app.signOut'),
                    onClick: () => signOut(),
                  },
                ],
              }}
            >
              <Space style={{ cursor: 'pointer' }} size={8}>
                <Avatar size="small" style={{ background: appColors.primary }}>
                  {(email || '?').charAt(0).toUpperCase()}
                </Avatar>
                {!isMobile && (
                  <span>
                    <Text style={{ fontSize: 13 }}>{email}</Text>{' '}
                    <Tag color={role === 'owner' ? 'red' : role === 'merchant' ? 'gold' : 'default'}>{t(`roles.${role}`)}</Tag>
                  </span>
                )}
              </Space>
            </Dropdown>
          </div>
        </Header>
        <Content style={{ margin: isMobile ? '16px 12px' : 24, minHeight: 280 }}>
          {tab === 'overview' && allowedTabs.includes('overview') && (
            <OverviewPage
              data={data}
              loading={loading}
              onRefresh={refresh}
              newOrders={allowedTabs.includes('allOrders') ? newOrders : null}
              canSeeContacts={allowedTabs.includes('contacts')}
              onNavigate={setTab}
            />
          )}
          {tab === 'users' && allowedTabs.includes('users') && (
            <UsersPage data={data} onChanged={refresh} canBan={permissions.canBanUsers} />
          )}
          {tab === 'features' && allowedTabs.includes('features') && <FeaturesPage data={data} canSplitByPlan={permissions.canSeeUserData} />}
          {tab === 'giveaways' && allowedTabs.includes('giveaways') && (
            <GiveawaysPage data={data} loading={loading} />
          )}
          {tab === 'contacts' && allowedTabs.includes('contacts') && (
            <ContactsPage data={data} onChanged={refresh} canManage={permissions.canManageContacts} />
          )}
          {tab === 'subscriptions' && allowedTabs.includes('subscriptions') && (
            <SubscriptionsPage data={data} />
          )}
          {tab === 'leads' && allowedTabs.includes('leads') && <LeadsPage data={data} loading={loading} />}
          {tab === 'summary' && allowedTabs.includes('summary') && <MerchantSummaryPage />}
          {tab === 'myOrders' && allowedTabs.includes('myOrders') && <MyOrdersPage />}
          {tab === 'myItems' && allowedTabs.includes('myItems') && <MyItemsPage />}
          {tab === 'myStore' && allowedTabs.includes('myStore') && <MyStorePage />}
          {tab === 'merchants' && allowedTabs.includes('merchants') && <MerchantsPage />}
          {tab === 'categories' && allowedTabs.includes('categories') && <CategoriesPage />}
          {tab === 'allOrders' && allowedTabs.includes('allOrders') && <AllOrdersPage />}
        </Content>
      </Layout>
    </Layout>
  );
}
