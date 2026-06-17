import { useEffect, useMemo, useRef } from "react";
import {
  Animated,
  Easing,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router } from "expo-router";
import {
  Bell,
  CalendarCheck,
  CheckCheck,
  CreditCard,
  Crown,
  Headphones,
  MessageCircle,
  Settings as SettingsIcon,
  X,
} from "lucide-react-native";
import type { LucideIcon } from "lucide-react-native";
import { colors } from "@/theme/colors";
import { radius, shadows, spacing } from "@/theme/layout";
import {
  bodyFont,
  displayFont,
  rowDirection,
  textAlign,
  writingDirection,
} from "@/theme/typography";
import { useI18n } from "@/lib/i18n";
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
  useUnreadNotificationsCount,
} from "@/lib/api";
import type { CustomerNotification, CustomerNotificationKind } from "@/lib/api";
import { useUiStore } from "@/store/ui";
import type { TranslationKey } from "@/i18n";

const KIND_ICON: Record<CustomerNotificationKind, LucideIcon> = {
  TICKET_CREATED: CalendarCheck,
  TICKET_STATUS: CalendarCheck,
  TICKET_QUOTE_READY: Crown,
  PAYMENT_REQUESTED: CreditCard,
  PAYMENT_CONFIRMED: CreditCard,
  PAYMENT_FAILED: CreditCard,
  CONCIERGE_MESSAGE: MessageCircle,
  VIP_OFFER: Crown,
  SYSTEM: Headphones,
};

export function NotificationsSheet() {
  const open = useUiStore((s) => s.notificationsSheetOpen);
  const close = useUiStore((s) => s.closeNotifications);
  const { locale, t } = useI18n();
  const { data, isLoading } = useNotifications();
  const unread = useUnreadNotificationsCount();
  const markOne = useMarkNotificationRead();
  const markAll = useMarkAllNotificationsRead();

  // Slide-up animation. RN's Modal handles backdrop + native dismiss; we
  // animate the inner panel for the spring-up feel.
  const translateY = useRef(new Animated.Value(420)).current;
  useEffect(() => {
    Animated.timing(translateY, {
      toValue: open ? 0 : 420,
      duration: open ? 260 : 180,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [open, translateY]);

  const sorted = useMemo(
    () =>
      (data ?? [])
        .slice()
        .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt)),
    [data],
  );

  const onPressItem = (n: CustomerNotification) => {
    if (n.readAt == null) markOne.mutate(n.id);
    close();
    if (n.link) {
      // Defer so the modal can dismiss before the route mounts.
      setTimeout(() => router.push(n.link as never), 60);
    }
  };

  const onPressSettings = () => {
    close();
    setTimeout(
      () =>
        router.push({
          pathname: "/profile-detail/[section]",
          params: { section: "notifications" },
        }),
      60,
    );
  };

  return (
    <Modal
      visible={open}
      transparent
      animationType="fade"
      onRequestClose={close}
      accessibilityViewIsModal
    >
      <Pressable style={styles.backdrop} onPress={close} accessibilityLabel={t("a11y.close")} />
      <Animated.View
        style={[styles.sheet, { transform: [{ translateY }] }, shadows.cta]}
        accessibilityRole="menu"
        accessibilityLabel={t("notifications.title")}
      >
        <View style={styles.handle} />
        <View style={[styles.header, { flexDirection: rowDirection(locale) }]}>
          <View style={{ flex: 1 }}>
            <Text
              style={[
                styles.title,
                {
                  fontFamily: displayFont(locale),
                  textAlign: textAlign(locale),
                  writingDirection: writingDirection(locale),
                },
              ]}
            >
              {t("notifications.title")}
            </Text>
            {unread > 0 ? (
              <Text
                style={[
                  styles.subtitle,
                  {
                    fontFamily: bodyFont(locale, "medium"),
                    textAlign: textAlign(locale),
                    writingDirection: writingDirection(locale),
                  },
                ]}
              >
                {t("notifications.unreadCount", { count: unread })}
              </Text>
            ) : null}
          </View>
          <Pressable
            onPress={close}
            accessibilityRole="button"
            accessibilityLabel={t("a11y.close")}
            style={({ pressed }) => [styles.closeBtn, pressed && { opacity: 0.75 }]}
          >
            <X size={20} color={colors.textSecondary} strokeWidth={1.9} />
          </Pressable>
        </View>

        <ScrollView
          style={styles.list}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        >
          {isLoading && sorted.length === 0 ? (
            <View style={styles.empty}>
              <Text style={[styles.emptyTitle, { fontFamily: bodyFont(locale, "semibold") }]}>
                …
              </Text>
            </View>
          ) : sorted.length === 0 ? (
            <View style={styles.empty}>
              <View style={styles.emptyIcon}>
                <Bell size={26} color={colors.goldPrimary} strokeWidth={1.6} />
              </View>
              <Text
                style={[
                  styles.emptyTitle,
                  {
                    fontFamily: bodyFont(locale, "semibold"),
                    textAlign: "center",
                  },
                ]}
              >
                {t("notifications.empty")}
              </Text>
              <Text
                style={[
                  styles.emptyBody,
                  { fontFamily: bodyFont(locale), textAlign: "center" },
                ]}
              >
                {t("notifications.emptyBody")}
              </Text>
            </View>
          ) : (
            sorted.map((n) => <Row key={n.id} n={n} onPress={() => onPressItem(n)} />)
          )}
        </ScrollView>

        <View style={[styles.footer, { flexDirection: rowDirection(locale) }]}>
          <Pressable
            onPress={onPressSettings}
            accessibilityRole="link"
            accessibilityLabel={t("notifications.settings")}
            style={({ pressed }) => [styles.footerBtn, pressed && { opacity: 0.78 }]}
          >
            <SettingsIcon size={17} color={colors.textSecondary} strokeWidth={1.8} />
            <Text style={[styles.footerText, { fontFamily: bodyFont(locale, "semibold") }]}>
              {t("notifications.settings")}
            </Text>
          </Pressable>
          <View style={{ flex: 1 }} />
          <Pressable
            onPress={() => markAll.mutate()}
            disabled={unread === 0}
            accessibilityRole="button"
            accessibilityLabel={t("notifications.markAllRead")}
            accessibilityState={{ disabled: unread === 0 }}
            style={({ pressed }) => [
              styles.footerBtn,
              unread === 0 && { opacity: 0.4 },
              pressed && { opacity: 0.78 },
            ]}
          >
            <CheckCheck size={17} color={colors.primaryBurgundy} strokeWidth={1.9} />
            <Text
              style={[
                styles.footerText,
                {
                  color: colors.primaryBurgundy,
                  fontFamily: bodyFont(locale, "semibold"),
                },
              ]}
            >
              {t("notifications.markAllRead")}
            </Text>
          </Pressable>
        </View>
      </Animated.View>
    </Modal>
  );
}

function Row({ n, onPress }: { n: CustomerNotification; onPress: () => void }) {
  const { locale, t } = useI18n();
  const Icon = KIND_ICON[n.kind] ?? Bell;
  const unread = n.readAt == null;
  const when = useMemo(() => relativeTime(n.createdAt, locale, t), [n.createdAt, locale, t]);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={n.title}
      accessibilityHint={n.body ?? undefined}
      style={({ pressed }) => [
        styles.row,
        { flexDirection: rowDirection(locale) },
        pressed && { opacity: 0.82 },
      ]}
    >
      <View style={[styles.rowIcon, unread && styles.rowIconUnread]}>
        <Icon
          size={19}
          color={unread ? colors.primaryBurgundy : colors.goldPrimary}
          strokeWidth={1.85}
        />
      </View>
      <View style={styles.rowCopy}>
        <View style={[styles.rowTopLine, { flexDirection: rowDirection(locale) }]}>
          <Text
            numberOfLines={1}
            style={[
              styles.rowKind,
              {
                fontFamily: bodyFont(locale, "semibold"),
                textAlign: textAlign(locale),
                writingDirection: writingDirection(locale),
              },
            ]}
          >
            {t(`notifications.kinds.${n.kind}` as TranslationKey)}
          </Text>
          <Text style={[styles.rowTime, { fontFamily: bodyFont(locale) }]}>{when}</Text>
        </View>
        <Text
          numberOfLines={1}
          style={[
            styles.rowTitle,
            {
              fontFamily: bodyFont(locale, unread ? "semibold" : "medium"),
              textAlign: textAlign(locale),
              writingDirection: writingDirection(locale),
            },
          ]}
        >
          {n.title}
        </Text>
        {n.body ? (
          <Text
            numberOfLines={2}
            style={[
              styles.rowBody,
              {
                fontFamily: bodyFont(locale),
                textAlign: textAlign(locale),
                writingDirection: writingDirection(locale),
              },
            ]}
          >
            {n.body}
          </Text>
        ) : null}
      </View>
      {unread ? <View style={styles.unreadDot} /> : null}
    </Pressable>
  );
}

function relativeTime(iso: string, locale: "en" | "ar", t: ReturnType<typeof useI18n>["t"]) {
  const diffMs = Date.now() - new Date(iso).getTime();
  const min = Math.max(0, Math.floor(diffMs / 60000));
  if (min < 1) return t("notifications.justNow");
  if (min < 60) return t("notifications.minutesAgo", { count: min });
  const hours = Math.floor(min / 60);
  if (hours < 24) return t("notifications.hoursAgo", { count: hours });
  const days = Math.floor(hours / 24);
  void locale;
  return t("notifications.daysAgo", { count: days });
}

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(7,21,33,0.42)",
  },
  sheet: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    maxHeight: "82%",
    backgroundColor: colors.backgroundCream,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingTop: 10,
    paddingHorizontal: spacing.screen,
    paddingBottom: Platform.OS === "ios" ? 34 : 18,
  },
  handle: {
    alignSelf: "center",
    width: 44,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.borderLight,
    marginBottom: 12,
  },
  header: {
    alignItems: "center",
    gap: 12,
    marginBottom: 8,
  },
  title: {
    fontSize: 22,
    color: colors.textPrimary,
    letterSpacing: 0,
  },
  subtitle: {
    fontSize: 12,
    color: colors.primaryBurgundy,
    marginTop: 2,
  },
  closeBtn: {
    width: 38,
    height: 38,
    borderRadius: 14,
    backgroundColor: colors.surfaceWhite,
    borderWidth: 1,
    borderColor: colors.borderLight,
    alignItems: "center",
    justifyContent: "center",
  },
  list: {
    flexGrow: 0,
  },
  listContent: {
    paddingTop: 6,
    paddingBottom: 12,
  },
  row: {
    backgroundColor: colors.surfaceWhite,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.borderLight,
    padding: 14,
    marginBottom: 10,
    gap: 12,
    alignItems: "center",
  },
  rowIcon: {
    width: 40,
    height: 40,
    borderRadius: 15,
    backgroundColor: colors.goldSoftBg,
    alignItems: "center",
    justifyContent: "center",
  },
  rowIconUnread: {
    backgroundColor: colors.cupidSoft,
    borderWidth: 1,
    borderColor: colors.cupidBorder,
  },
  rowCopy: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  rowTopLine: {
    alignItems: "center",
    justifyContent: "space-between",
  },
  rowKind: {
    flex: 1,
    fontSize: 11,
    color: colors.goldPrimary,
    textTransform: "uppercase",
  },
  rowTime: {
    fontSize: 11,
    color: colors.textMuted,
    marginHorizontal: 6,
  },
  rowTitle: {
    fontSize: 14,
    color: colors.textPrimary,
  },
  rowBody: {
    fontSize: 12.5,
    color: colors.textSecondary,
    lineHeight: 17,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.primaryBurgundy,
  },
  empty: {
    minHeight: 220,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 16,
  },
  emptyIcon: {
    width: 56,
    height: 56,
    borderRadius: 20,
    backgroundColor: colors.goldSoftBg,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 6,
  },
  emptyTitle: {
    fontSize: 16,
    color: colors.textPrimary,
  },
  emptyBody: {
    fontSize: 13,
    color: colors.textSecondary,
    lineHeight: 19,
  },
  footer: {
    alignItems: "center",
    gap: 8,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  footerBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 8,
    paddingVertical: 8,
    borderRadius: 12,
  },
  footerText: {
    fontSize: 13,
    color: colors.textSecondary,
  },
});
