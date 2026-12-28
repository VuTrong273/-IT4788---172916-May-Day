import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { router, usePathname, type Href } from 'expo-router';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { appColors } from '@/constants/app-theme';
import { typography } from '@/constants/typography';
import { AppIcon } from '@/components/ui/app-icon';
import { roleLabels, type UserRole } from '@/features/auth/roles';
import { clearAuthenticatedSession } from '@/features/auth/sign-out';
import type { Session } from '@/features/auth/session';
import {
  getWorkspaceNavigation,
  canOpenMobilePage,
  getWorkspacePageTitle,
  isAnyNavigationItemActive,
  isNavigationItemActive,
  splitMobileNavigation,
  type WorkspaceNavigationItem,
} from '@/features/navigation/workspace-navigation';
import { refreshSessionAccess } from '@/features/auth/access-api';
import { redirectIfSessionExpired } from '@/features/auth/expired-session';
import { publishAccess } from '@/features/auth/access-events';
import { subscribeOfflineCache } from '@/features/offline/status';
import { useUnreadNotifications } from '@/features/notifications/use-unread-notifications';

type Props = {
  session: Session;
  role: UserRole | null;
  children: ReactNode;
};

const TABLET_BREAKPOINT = 600;
const DESKTOP_BREAKPOINT = 1024;

export function WorkspaceShell({ session, role, children }: Props) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [jumpQuery, setJumpQuery] = useState('');
  const [jumpError, setJumpError] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [showingCachedData, setShowingCachedData] = useState(false);
  useEffect(() => subscribeOfflineCache(setShowingCachedData), []);
  const unread = useUnreadNotifications(session, pathname);
  const items = useMemo(() => getWorkspaceNavigation(role, session), [role, session]);
  const mobileNavigation = useMemo(() => splitMobileNavigation(items), [items]);
  const wide = width >= DESKTOP_BREAKPOINT;
  const tablet = width >= TABLET_BREAKPOINT && width < DESKTOP_BREAKPOINT;
  const title = getWorkspacePageTitle(pathname, items);
  const initials = session.user.full_name.trim().split(/\s+/).map((part) => part[0]).slice(-2).join('').toUpperCase() || 'MD';

  function navigateTo(item: WorkspaceNavigationItem) {
    setDrawerOpen(false);
    setMoreOpen(false);
    setJumpError(false);
    if (pathname !== item.href) router.push(item.href as Href);
  }

  function jumpToDestination() {
    const query = jumpQuery.trim().toLocaleLowerCase('vi');
    if (!query) return;
    const match = items.find((item) => item.label.toLocaleLowerCase('vi').includes(query));
    if (match) {
      navigateTo(match);
      setJumpQuery('');
      setJumpError(false);
    } else {
      setJumpError(true);
    }
  }

  async function signOut() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      const serverConfirmed = await clearAuthenticatedSession(session);
      router.dismissTo('/');
      if (!serverConfirmed) {
        Alert.alert('Đã đăng xuất trên thiết bị', 'Máy chủ chưa xác nhận hủy phiên. Hãy kiểm tra kết nối mạng.');
      }
    } catch {
      Alert.alert('Không thể đăng xuất', 'Không thể xóa phiên đăng nhập trên thiết bị. Vui lòng thử lại.');
      setSigningOut(false);
    }
  }

  async function retryAccess() {
    try {
      await refreshSessionAccess(session);
    } catch (error) {
      if (await redirectIfSessionExpired(error)) return;
      publishAccess({
        ...session,
        access: undefined,
        accessError: error instanceof Error ? error.message : 'Không tải được quyền truy cập.',
      });
    }
  }

  if (!role) {
    return (
      <SafeAreaView style={styles.restrictedRoot} edges={['top', 'left', 'right', 'bottom']}>
        <View style={styles.restrictedCard}>
          <Text style={styles.eyebrow}>MAY DAY / BẢO MẬT</Text>
          <Text style={styles.restrictedTitle}>Không thể xác định quyền truy cập</Text>
          <Text style={styles.bodyText}>Vai trò của tài khoản không được hỗ trợ. Hãy đăng xuất và xác thực lại.</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: signingOut }}
            disabled={signingOut}
            onPress={() => void signOut()}
            style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}>
            <Text style={styles.primaryButtonText}>{signingOut ? 'Đang đăng xuất...' : 'Đăng xuất'}</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeRoot} edges={wide ? ['top', 'left', 'right', 'bottom'] : ['top', 'left', 'right']}>
      <View style={styles.workspace}>
        {wide ? (
          <Sidebar
            items={items}
            pathname={pathname}
            fullName={session.user.full_name}
            role={role}
            onNavigate={navigateTo}
            onSignOut={() => void signOut()}
            signingOut={signingOut}
          />
        ) : null}
        <View style={styles.main}>
          <View style={[styles.topbar, !wide && styles.topbarCompact]}>
            {tablet ? (
              <Pressable
                accessibilityLabel="Mở điều hướng"
                accessibilityRole="button"
                accessibilityState={{ expanded: drawerOpen }}
                onPress={() => setDrawerOpen(true)}
                style={styles.headerIconButton}>
                <Text style={styles.headerGlyph}>☰</Text>
              </Pressable>
            ) : null}
            <View style={styles.breadcrumb}>
              {width >= TABLET_BREAKPOINT ? <Text style={styles.breadcrumbBrand}>May Day</Text> : null}
              {width >= TABLET_BREAKPOINT ? <Text accessibilityElementsHidden style={styles.breadcrumbDivider}>›</Text> : null}
              <Text accessibilityRole="header" numberOfLines={1} style={styles.breadcrumbTitle}>{title}</Text>
            </View>
            {width >= TABLET_BREAKPOINT ? (
              <View style={styles.jumpSearch}>
                <Text accessibilityElementsHidden style={styles.searchGlyph}>⌕</Text>
                <TextInput
                  accessibilityLabel="Đi tới chức năng"
                  placeholder="Đi tới chức năng"
                  placeholderTextColor={appColors.muted}
                  returnKeyType="search"
                  value={jumpQuery}
                  onChangeText={(value) => { setJumpQuery(value); setJumpError(false); }}
                  onSubmitEditing={jumpToDestination}
                  style={styles.searchInput}
                />
              </View>
            ) : null}
            <Pressable
              accessibilityLabel={`Thông báo${unread ? `, ${unread} chưa đọc` : ''}`}
              accessibilityRole="button"
              onPress={() => router.push('/notifications')}
              style={({ pressed }) => [styles.notificationButton, pressed && styles.pressed]}>
              <AppIcon name="notifications" size={23} color={appColors.primary} />
              {unread > 0 ? (
                <View style={styles.notificationBadge}>
                  <Text style={styles.notificationBadgeText}>{unread > 99 ? '99+' : unread}</Text>
                </View>
              ) : null}
            </Pressable>
            <Pressable
              accessibilityLabel={`Hồ sơ ${session.user.full_name}`}
              accessibilityRole="button"
              onPress={() => router.push('/account')}
              style={styles.profileButton}>
              <Text style={styles.avatar}>{initials}</Text>
              {wide ? (
                <View style={styles.profileCopy}>
                  <Text numberOfLines={1} style={styles.profileName}>{session.user.full_name}</Text>
                  <Text style={styles.profileRole}>{roleLabels[role]}</Text>
                </View>
              ) : null}
              {wide ? <Text style={styles.profileChevron}>⌄</Text> : null}
            </Pressable>
          </View>
          {jumpError ? <Text accessibilityRole="alert" style={styles.jumpError}>Không tìm thấy chức năng phù hợp. Hãy thử tên khác.</Text> : null}

          {showingCachedData ? <Text accessibilityRole="alert" style={styles.offlineBanner}>Đang xem dữ liệu đã lưu trên thiết bị. Cần có mạng để cập nhật.</Text> : null}
          <KeyboardAvoidingView
            behavior={Platform.OS === 'web' ? undefined : 'padding'}
            style={styles.page}>
            {!session.access ? (
              <View style={styles.stateCard}>
                <Text accessibilityRole="header" style={styles.stateTitle}>
                  {session.accessError ? 'Chưa tải được quyền truy cập' : 'Đang chuẩn bị không gian làm việc'}
                </Text>
                <Text accessibilityRole="alert" style={styles.stateDescription}>
                  {session.accessError ?? 'Vui lòng chờ trong giây lát…'}
                </Text>
                {session.accessError ? (
                  <Pressable accessibilityRole="button" onPress={() => void retryAccess()} style={styles.stateButton}>
                    <Text style={styles.stateButtonText}>Thử tải lại</Text>
                  </Pressable>
                ) : <ActivityIndicator color={appColors.primary} style={styles.stateSpinner} />}
              </View>
            ) : canOpenMobilePage(session, pathname) ? children : (
              <View style={styles.stateCard}>
                <Text accessibilityRole="header" style={styles.stateTitle}>Chưa có quyền truy cập</Text>
                <Text accessibilityRole="alert" style={styles.stateDescription}>
                  Tài khoản của bạn chưa được cấp quyền sử dụng chức năng này.
                </Text>
              </View>
            )}
          </KeyboardAvoidingView>
          {wide ? (
            <View style={styles.workspaceFooter}>
              <Text style={styles.footerText}>© {new Date().getFullYear()} May Day Healthcare</Text>
              <Text style={styles.footerText}>{pathname.startsWith('/feature/lesion-tracking') ? 'Theo dõi tổn thương' : 'Không gian làm việc'}</Text>
            </View>
          ) : null}
          {!wide && !tablet ? (
            <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 6) }]}>
              {mobileNavigation.primary.map((item) => (
                <NavigationButton
                  key={item.id}
                  item={item}
                  active={isNavigationItemActive(pathname, item)}
                  compact
                  onPress={() => navigateTo(item)}
                />
              ))}
              {mobileNavigation.needsMore ? (
                <Pressable
                  accessibilityLabel="Thêm chức năng"
                  accessibilityRole="button"
                  accessibilityState={{
                    selected: moreOpen || isAnyNavigationItemActive(pathname, mobileNavigation.overflow),
                    expanded: moreOpen,
                  }}
                  onPress={() => setMoreOpen(true)}
                  style={({ pressed }) => [styles.bottomItem, (moreOpen || isAnyNavigationItemActive(pathname, mobileNavigation.overflow)) && styles.bottomItemActive, pressed && styles.pressed]}>
                  <View style={[styles.navigationIcon, styles.navigationIconCompact, (moreOpen || isAnyNavigationItemActive(pathname, mobileNavigation.overflow)) && styles.navigationIconActive]}>
                    <AppIcon name="more" size={23} color={moreOpen || isAnyNavigationItemActive(pathname, mobileNavigation.overflow) ? appColors.primary : appColors.muted} />
                  </View>
                  <Text style={[styles.bottomLabel, (moreOpen || isAnyNavigationItemActive(pathname, mobileNavigation.overflow)) && styles.activeLabel]}>Thêm</Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}
        </View>
      </View>

      <Modal
        animationType="fade"
        onRequestClose={() => setDrawerOpen(false)}
        transparent
        visible={drawerOpen}>
        <View style={styles.modalRoot}>
          <Pressable
            accessibilityLabel="Đóng điều hướng"
            accessibilityRole="button"
            onPress={() => setDrawerOpen(false)}
            style={styles.modalBackdrop}
          />
          <View style={[styles.drawer, { paddingTop: Math.max(insets.top, 16), paddingBottom: Math.max(insets.bottom, 16) }]}>
            <NavigationPanel
              items={items}
              pathname={pathname}
              fullName={session.user.full_name}
              role={role}
              onNavigate={navigateTo}
              onSignOut={() => void signOut()}
              signingOut={signingOut}
              onClose={() => setDrawerOpen(false)}
            />
          </View>
        </View>
      </Modal>

      <Modal
        animationType="slide"
        onRequestClose={() => setMoreOpen(false)}
        transparent
        visible={moreOpen}>
        <View style={[styles.sheetRoot, { paddingBottom: Math.max(insets.bottom, 12) }]}>
          <Pressable
            accessibilityLabel="Đóng danh sách chức năng"
            accessibilityRole="button"
            onPress={() => setMoreOpen(false)}
            style={styles.modalBackdrop}
          />
          <View accessibilityViewIsModal style={styles.moreSheet}>
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHeading}>
              <View>
                <Text accessibilityRole="header" style={styles.sheetTitle}>Thêm chức năng</Text>
                <Text style={styles.sheetSubtitle}>{roleLabels[role]}</Text>
              </View>
              <Pressable
                accessibilityLabel="Đóng danh sách chức năng"
                accessibilityRole="button"
                onPress={() => setMoreOpen(false)}
                style={styles.closeButton}>
                <AppIcon name="close" size={20} color={appColors.muted} />
              </Pressable>
            </View>
            <ScrollView contentContainerStyle={styles.sheetItems}>
              {mobileNavigation.overflow.map((item) => (
                <NavigationButton
                  key={item.id}
                  item={item}
                  active={isNavigationItemActive(pathname, item)}
                  onPress={() => navigateTo(item)}
                />
              ))}
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled: signingOut }}
                disabled={signingOut}
                onPress={() => void signOut()}
                style={({ pressed }) => [styles.signOutButton, pressed && styles.pressed]}>
                <AppIcon name="logout" size={20} color={appColors.danger} />
                <Text style={styles.signOutLabel}>{signingOut ? 'Đang đăng xuất...' : 'Đăng xuất'}</Text>
              </Pressable>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function Sidebar(props: {
  items: WorkspaceNavigationItem[];
  pathname: string;
  fullName: string;
  role: UserRole;
  onNavigate: (item: WorkspaceNavigationItem) => void;
  onSignOut: () => void;
  signingOut: boolean;
}) {
  return (
    <View style={styles.sidebar}>
      <View style={styles.workspaceIdentity}>
        <View style={styles.workspaceAvatar}><Text style={styles.workspaceAvatarText}>M</Text></View>
        <View style={styles.workspaceCopy}>
          <Text style={styles.workspaceName}>May Day</Text>
          <Text style={styles.workspaceCaption}>Không gian y tế</Text>
        </View>
      </View>
      <NavigationPanel {...props} />
    </View>
  );
}

function NavigationPanel(props: {
  items: WorkspaceNavigationItem[];
  pathname: string;
  fullName: string;
  role: UserRole;
  onNavigate: (item: WorkspaceNavigationItem) => void;
  onSignOut: () => void;
  signingOut: boolean;
  onClose?: () => void;
}) {
  const groups = [...new Set(props.items.map((item) => item.group))];
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  return (
    <View style={styles.navigationPanel}>
      {props.onClose ? (
        <View style={styles.drawerHeading}>
          <Text style={styles.drawerTitle}>Điều hướng</Text>
          <Pressable accessibilityLabel="Đóng điều hướng" accessibilityRole="button" onPress={props.onClose} style={styles.closeButton}>
            <Text style={styles.closeGlyph}>×</Text>
          </Pressable>
        </View>
      ) : null}
      <ScrollView contentContainerStyle={styles.navScroll}>
        {groups.map((group) => (
          <View key={group} style={styles.navGroup}>
            <Pressable
              accessibilityLabel={`${collapsedGroups[group] ? 'Mở' : 'Thu gọn'} nhóm ${group}`}
              accessibilityRole="button"
              accessibilityState={{ expanded: !collapsedGroups[group] }}
              onPress={() => setCollapsedGroups((current) => ({ ...current, [group]: !current[group] }))}
              style={styles.navGroupHeader}>
              <Text style={styles.navGroupLabel}>{group}</Text>
              <Text accessibilityElementsHidden style={styles.navGroupChevron}>{collapsedGroups[group] ? '›' : '⌄'}</Text>
            </Pressable>
            {!collapsedGroups[group] ? props.items.filter((item) => item.group === group).map((item) => (
              <NavigationButton
                key={item.id}
                item={item}
                active={isNavigationItemActive(props.pathname, item)}
                onPress={() => props.onNavigate(item)}
                compact={false}
              />
            )) : null}
          </View>
        ))}
      </ScrollView>
      <View style={styles.navFooter}>
        <View style={styles.identityRow}>
          <Text style={styles.avatarSmall}>{props.fullName.trim().charAt(0).toUpperCase() || 'M'}</Text>
          <View style={styles.identityCopy}>
            <Text numberOfLines={1} style={styles.identityName}>{props.fullName}</Text>
            <Text style={styles.identityRole}>{roleLabels[props.role]}</Text>
          </View>
          <Pressable
            accessibilityLabel="Đăng xuất"
            accessibilityRole="button"
            accessibilityState={{ disabled: props.signingOut }}
            disabled={props.signingOut}
            onPress={props.onSignOut}
            style={styles.logoutIconButton}>
            <Text style={styles.logoutGlyph}>↪</Text>
          </Pressable>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: props.signingOut }}
          disabled={props.signingOut}
          onPress={props.onSignOut}
          style={({ pressed }) => [styles.sidebarLogout, pressed && styles.pressed]}>
          <Text style={styles.signOutGlyph}>↪</Text>
          <Text style={styles.sidebarLogoutText}>{props.signingOut ? 'Đang đăng xuất...' : 'Đăng xuất'}</Text>
        </Pressable>
      </View>
    </View>
  );
}

function NavigationButton({
  item,
  active,
  compact,
  onPress,
}: {
  item: WorkspaceNavigationItem;
  active: boolean;
  compact?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole={compact ? 'tab' : 'button'}
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={({ pressed }) => [
        compact ? styles.bottomItem : styles.navItem,
        active && (compact ? styles.bottomItemActive : styles.navItemActive),
        pressed && styles.pressed,
      ]}>
      <View style={[styles.navigationIcon, compact && styles.navigationIconCompact, active && styles.navigationIconActive]}><AppIcon name={item.id} size={compact ? 23 : 21} color={active ? appColors.primary : appColors.muted} /></View>
      <Text numberOfLines={1} style={[compact ? styles.bottomLabel : styles.navLabel, active && styles.activeLabel]}>
        {item.label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safeRoot: { flex: 1, backgroundColor: appColors.canvas },
  workspace: { flex: 1, flexDirection: 'row', backgroundColor: appColors.canvas },
  sidebar: { width: 256, borderRightWidth: 1, borderRightColor: appColors.border, backgroundColor: appColors.surface, paddingTop: 16 },
  brand: { height: 48, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16 },
  brandMark: { width: 31, height: 31, alignItems: 'center', justifyContent: 'center', borderRadius: 10, backgroundColor: appColors.primary },
  brandMarkText: { color: '#FFFFFF', fontSize: 17, fontWeight: '600' },
  brandName: { color: appColors.primaryDark, fontSize: 14, fontWeight: '600', letterSpacing: 1.15 },
  workspaceIdentity: { minHeight: 62, flexDirection: 'row', alignItems: 'center', gap: 11, marginHorizontal: 14, marginTop: 16, marginBottom: 22, borderWidth: 1, borderColor: appColors.border, borderRadius: 12, paddingHorizontal: 11 },
  workspaceAvatar: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center', borderRadius: 10, backgroundColor: appColors.primarySoft },
  workspaceAvatarText: { color: appColors.primary, fontSize: 16, fontWeight: '600' },
  workspaceCopy: { flex: 1 },
  workspaceName: { color: appColors.ink, fontSize: 13, fontWeight: '600' },
  workspaceCaption: { marginTop: 3, color: appColors.muted, fontSize: 12 },
  main: { flex: 1, minWidth: 0, backgroundColor: appColors.canvas },
  topbar: { height: 64, flexDirection: 'row', alignItems: 'center', gap: 17, borderBottomWidth: 1, borderBottomColor: appColors.border, backgroundColor: appColors.surface, paddingHorizontal: 26 },
  topbarCompact: { paddingHorizontal: 18, gap: 12, height: 60 },
  breadcrumb: { minWidth: 0, flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  breadcrumbBrand: { color: appColors.muted, fontSize: 13 },
  breadcrumbDivider: { color: appColors.muted, fontSize: 19 },
  breadcrumbTitle: { flexShrink: 1, color: appColors.ink, fontFamily: typography.bold, fontSize: 17 },
  headerIconButton: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center', borderRadius: 10, backgroundColor: appColors.primarySoft },
  headerGlyph: { color: appColors.primary, fontSize: 18 },
  jumpSearch: { width: 250, height: 38, flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: appColors.border, borderRadius: 10, backgroundColor: appColors.canvas, paddingHorizontal: 10 },
  jumpError: { paddingHorizontal: 18, paddingVertical: 8, backgroundColor: appColors.dangerSoft, color: appColors.danger, fontFamily: typography.regular, fontSize: 13 },
  searchGlyph: { color: appColors.muted, fontSize: 20 },
  searchInput: { flex: 1, minWidth: 0, paddingVertical: 0, color: appColors.ink, fontSize: 14 },
  notificationButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  notificationBadge: { position: 'absolute', top: 2, right: 0, minWidth: 18, height: 18, alignItems: 'center', justifyContent: 'center', borderRadius: 9, paddingHorizontal: 4, backgroundColor: appColors.danger },
  notificationBadgeText: { color: '#FFFFFF', fontSize: 12, fontWeight: '600' },
  profileButton: { minHeight: 48, minWidth: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, paddingVertical: 3 },
  avatar: { width: 38, height: 38, overflow: 'hidden', textAlign: 'center', textAlignVertical: 'center', borderRadius: 12, backgroundColor: appColors.primarySoft, color: appColors.primary, fontSize: 13, fontWeight: '600', lineHeight: 38 },
  profileCopy: { maxWidth: 152 },
  profileName: { color: appColors.ink, fontSize: 12, fontWeight: '600' },
  profileRole: { marginTop: 3, color: appColors.muted, fontSize: 12 },
  profileChevron: { marginLeft: 2, color: appColors.muted, fontSize: 15 },
  page: { flex: 1, minHeight: 0 },
  stateCard: { alignSelf: 'center', width: '100%', maxWidth: 460, marginTop: 32, marginHorizontal: 16, padding: 22, borderWidth: 1, borderColor: appColors.border, borderRadius: 18, backgroundColor: appColors.surface },
  stateTitle: { color: appColors.ink, fontSize: 18, fontWeight: '600' },
  stateDescription: { marginTop: 8, color: appColors.muted, fontSize: 14, lineHeight: 21 },
  stateButton: { minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: 18, borderRadius: 12, backgroundColor: appColors.primary },
  stateButtonText: { color: '#FFFFFF', fontSize: 14, fontWeight: '600' },
  stateSpinner: { alignSelf: 'flex-start', marginTop: 18 },
  offlineBanner: { backgroundColor: '#FFF3D6', color: '#684900', paddingHorizontal: 16, paddingVertical: 9, fontSize: 13 },
  workspaceFooter: { minHeight: 30, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: appColors.border, backgroundColor: appColors.surface, paddingHorizontal: 26 },
  footerText: { color: appColors.muted, fontSize: 12 },
  navigationPanel: { flex: 1, minHeight: 0 },
  navScroll: { paddingBottom: 14 },
  navGroup: { marginBottom: 12, paddingHorizontal: 12 },
  navGroupHeader: { minHeight: 30, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8, marginBottom: 4, paddingHorizontal: 10 },
  navGroupLabel: { color: appColors.muted, fontSize: 12, fontWeight: '600', letterSpacing: 0.8 },
  navGroupChevron: { color: appColors.muted, fontSize: 16 },
  navItem: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 4, borderRadius: 12, paddingHorizontal: 11 },
  navItemActive: { backgroundColor: appColors.primarySoft },
  navGlyph: { width: 20, textAlign: 'center', color: appColors.muted, fontSize: 17 },
  activeGlyph: { color: appColors.primary },
  navLabel: { flex: 1, color: appColors.ink, fontFamily: typography.semiBold, fontSize: 14 },
  navigationIcon: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center', borderRadius: 10, backgroundColor: appColors.canvas },
  navigationIconCompact: { width: 48, height: 32, backgroundColor: 'transparent', borderRadius: 18 },
  navigationIconActive: { backgroundColor: appColors.primarySoft },
  activeLabel: { color: appColors.primary, fontWeight: '600' },
  navFooter: { borderTopWidth: 1, borderTopColor: appColors.border, paddingHorizontal: 14, paddingTop: 12, paddingBottom: 10 },
  scopeCard: { marginBottom: 11, borderRadius: 10, backgroundColor: appColors.canvas, padding: 11 },
  scopeTitle: { color: appColors.ink, fontSize: 12, fontWeight: '600' },
  scopeText: { marginTop: 4, color: appColors.muted, fontSize: 12, lineHeight: 18 },
  identityRow: { minHeight: 46, flexDirection: 'row', alignItems: 'center', gap: 9 },
  avatarSmall: { width: 32, height: 32, overflow: 'hidden', textAlign: 'center', textAlignVertical: 'center', borderRadius: 11, backgroundColor: appColors.primarySoft, color: appColors.primary, fontSize: 12, fontWeight: '600', lineHeight: 32 },
  identityCopy: { flex: 1, minWidth: 0 },
  identityName: { color: appColors.ink, fontSize: 12, fontWeight: '600' },
  identityRole: { marginTop: 2, color: appColors.muted, fontSize: 12 },
  logoutIconButton: { width: 31, height: 31, alignItems: 'center', justifyContent: 'center', borderRadius: 8 },
  logoutGlyph: { color: '#A43B3B', fontSize: 18 },
  sidebarLogout: { minHeight: 36, flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 2 },
  sidebarLogoutText: { color: '#A43B3B', fontSize: 12, fontWeight: '600' },
  bottomBar: { minHeight: 72, flexDirection: 'row', alignItems: 'stretch', justifyContent: 'space-around', borderTopWidth: 1, borderTopColor: appColors.border, backgroundColor: appColors.surface, paddingTop: 7 },
  bottomItem: { minWidth: 54, minHeight: 56, flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4, paddingHorizontal: 3, paddingVertical: 4 },
  bottomItemActive: { borderRadius: 12, marginHorizontal: 2 },
  bottomGlyph: { minHeight: 21, color: appColors.muted, fontSize: 17, fontWeight: '600' },
  bottomLabel: { maxWidth: 90, color: appColors.muted, fontFamily: typography.semiBold, fontSize: 12 },
  modalRoot: { flex: 1, flexDirection: 'row' },
  modalBackdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(10, 37, 64, 0.35)' },
  drawer: { width: 320, maxWidth: '86%', alignSelf: 'stretch', backgroundColor: appColors.surface, paddingHorizontal: 12 },
  drawerHeading: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 10 },
  drawerTitle: { color: appColors.ink, fontSize: 16, fontWeight: '600' },
  closeButton: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center', borderRadius: 10, backgroundColor: appColors.canvas },
  closeGlyph: { color: appColors.ink, fontSize: 25, lineHeight: 28 },
  sheetRoot: { flex: 1, justifyContent: 'flex-end' },
  moreSheet: { maxHeight: '82%', borderTopLeftRadius: 22, borderTopRightRadius: 22, backgroundColor: appColors.surface, paddingHorizontal: 20, paddingTop: 19 },
  sheetHandle: { width: 36, height: 4, borderRadius: 3, backgroundColor: '#D6E1E8', alignSelf: 'center', marginBottom: 18 },
  sheetHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 9 },
  sheetTitle: { color: appColors.ink, fontSize: 19, fontWeight: '600' },
  sheetSubtitle: { marginTop: 4, color: appColors.muted, fontSize: 12 },
  sheetItems: { paddingBottom: 14 },
  signOutButton: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: 1, borderTopColor: appColors.border, marginTop: 8, paddingHorizontal: 11 },
  signOutGlyph: { color: '#A43B3B', fontSize: 18 },
  signOutLabel: { color: '#A43B3B', fontSize: 13, fontWeight: '600' },
  restrictedRoot: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: appColors.canvas, padding: 24 },
  loadingRoot: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: appColors.canvas },
  restrictedCard: { width: '100%', maxWidth: 480, borderWidth: 1, borderColor: appColors.border, borderRadius: 18, backgroundColor: appColors.surface, padding: 24 },
  eyebrow: { color: appColors.primary, fontSize: 12, fontWeight: '600', letterSpacing: 1 },
  restrictedTitle: { marginTop: 12, color: appColors.ink, fontSize: 22, fontWeight: '600' },
  bodyText: { marginTop: 9, color: appColors.muted, fontSize: 14, lineHeight: 21 },
  primaryButton: { minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: 22, borderRadius: 12, backgroundColor: appColors.primary, paddingHorizontal: 16 },
  primaryButtonText: { color: '#FFFFFF', fontSize: 14, fontWeight: '600' },
  pressed: { opacity: 0.72 },
});

export function WorkspaceLoading() {
  return (
    <SafeAreaView style={styles.loadingRoot} edges={['top', 'left', 'right', 'bottom']}>
      <ActivityIndicator accessibilityLabel="Đang tải không gian làm việc" color={appColors.primary} />
    </SafeAreaView>
  );
}
