import { StyleSheet, Text, View } from "react-native";
import { Bell, Menu, MoveLeft, MoveRight } from "lucide-react-native";
import { router } from "expo-router";
import { colors } from "@/theme/colors";
import { bodyFont, displayFont, rowDirection, textAlign, writingDirection } from "@/theme/typography";
import { useI18n } from "@/lib/i18n";
import { useUnreadNotificationsCount } from "@/lib/api";
import { useUiStore } from "@/store/ui";
import { IconButton } from "./IconButton";

type HeaderProps = {
  title?: string;
  subtitle?: string;
  back?: boolean;
  menu?: boolean;
  bell?: boolean;
  dark?: boolean;
};

export function Header({ title, subtitle, back, menu, bell, dark }: HeaderProps) {
  const { locale, t } = useI18n();
  const BackIcon = locale === "ar" ? MoveRight : MoveLeft;
  const textColor = dark ? colors.surfaceWhite : colors.textPrimary;
  const secondary = dark ? "rgba(255,255,255,0.78)" : colors.textSecondary;
  const unread = useUnreadNotificationsCount();
  const openNotifications = useUiStore((s) => s.openNotifications);
  return (
    <View style={[styles.header, { flexDirection: rowDirection(locale) }]}>
      <View style={[styles.left, { flexDirection: rowDirection(locale) }]}>
        {back ? (
          <IconButton
            icon={BackIcon}
            variant={dark ? "dark" : "light"}
            accessibilityLabel={t("a11y.back")}
            onPress={() => router.back()}
          />
        ) : null}
        {menu ? (
          <IconButton
            icon={Menu}
            variant={dark ? "dark" : "light"}
            accessibilityLabel={t("a11y.menu")}
            onPress={() => router.push("/menu")}
          />
        ) : null}
        {title ? (
          <View style={styles.titleWrap}>
            <Text
              numberOfLines={2}
              style={[
                styles.title,
                {
                  color: textColor,
                  fontFamily: displayFont(locale),
                  textAlign: textAlign(locale),
                  writingDirection: writingDirection(locale),
                },
              ]}
            >
              {title}
            </Text>
            {subtitle ? (
              <Text
                numberOfLines={1}
                style={[
                  styles.subtitle,
                  {
                    color: secondary,
                    fontFamily: bodyFont(locale),
                    textAlign: textAlign(locale),
                    writingDirection: writingDirection(locale),
                  },
                ]}
              >
                {subtitle}
              </Text>
            ) : null}
          </View>
        ) : null}
      </View>
      {bell ? (
        <View>
          <IconButton
            icon={Bell}
            variant={dark ? "dark" : "light"}
            accessibilityLabel={
              unread > 0
                ? `${t("a11y.notifications")} · ${t("notifications.unreadCount", { count: unread })}`
                : t("a11y.notifications")
            }
            onPress={openNotifications}
          />
          {unread > 0 ? (
            <View
              style={styles.badge}
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
            >
              <Text style={styles.badgeText}>{unread > 9 ? "9+" : String(unread)}</Text>
            </View>
          ) : null}
        </View>
      ) : (
        <View style={styles.placeholder} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    alignItems: "center",
    justifyContent: "space-between",
    gap: 14,
    minHeight: 54,
  },
  left: {
    alignItems: "center",
    gap: 12,
    flex: 1,
  },
  titleWrap: {
    flex: 1,
  },
  title: {
    fontSize: 24,
    letterSpacing: 0,
  },
  subtitle: {
    marginTop: 2,
    fontSize: 13,
  },
  placeholder: {
    width: 46,
  },
  badge: {
    position: "absolute",
    top: -2,
    right: -2,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    backgroundColor: colors.primaryBurgundy,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: colors.backgroundCream,
  },
  badgeText: {
    color: colors.surfaceWhite,
    fontSize: 10,
    fontWeight: "700",
  },
});
