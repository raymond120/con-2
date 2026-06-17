import { Pressable, StyleSheet, Text, View } from "react-native";
import { Bell, ChevronRight, CreditCard, Heart, HelpCircle, Languages, MapPin, Settings } from "lucide-react-native";
import { router } from "expo-router";
import { colors } from "@/theme/colors";
import { radius, shadows, spacing } from "@/theme/layout";
import { bodyFont, displayFont, rowDirection, textAlign, writingDirection } from "@/theme/typography";
import { useI18n } from "@/lib/i18n";
import { usePreferencesStore } from "@/store/preferences";
import { Header } from "@/components/Header";
import { Screen } from "@/components/Screen";
import { BrandMark } from "@/components/BrandMark";

const menuItems = [
  { key: "preferences", icon: Heart, href: "/profile-detail/preferences" },
  { key: "savedAddresses", icon: MapPin, href: "/profile-detail/savedAddresses" },
  { key: "paymentMethods", icon: CreditCard, href: "/profile-detail/paymentMethods" },
  { key: "notifications", icon: Bell, href: "/profile-detail/notifications" },
  { key: "help", icon: HelpCircle, href: "/profile-detail/help" },
  { key: "settings", icon: Settings, href: "/profile-detail/settings" },
] as const;

export default function ProfileScreen() {
  const { locale, t } = useI18n();
  const setLocale = usePreferencesStore((state) => state.setLocale);
  return (
    <Screen padded={false}>
      <View style={styles.headerBlock}>
        <View style={styles.headerInner}>
          <Header menu bell dark />
          <View style={styles.profileCenter}>
            <View style={styles.avatar}>
              <BrandMark size={78} />
            </View>
            <Text
              style={[
                styles.name,
                {
                  fontFamily: displayFont(locale),
                  textAlign: "center",
                  writingDirection: writingDirection(locale),
                },
              ]}
            >
              {t("profile.name")}
            </Text>
            <View style={styles.vipChip}>
              <Text style={[styles.vipText, { fontFamily: bodyFont(locale, "semibold") }]}>
                {t("profile.tier")}
              </Text>
            </View>
          </View>
        </View>
      </View>

      <View style={styles.content}>
        <View style={[styles.stats, shadows.card, { flexDirection: rowDirection(locale) }]}>
          <Stat value="18" label={t("profile.stats.requests")} />
          <Divider />
          <Stat value="3" label={t("profile.stats.upcoming")} />
          <Divider />
          <Stat value="15" label={t("profile.stats.completed")} />
        </View>

        <View style={styles.languageCard}>
          <View style={[styles.languageTop, { flexDirection: rowDirection(locale) }]}>
            <View style={styles.menuIcon}>
              <Languages size={21} color={colors.primaryBurgundy} strokeWidth={1.8} />
            </View>
            <Text
              style={[
                styles.languageTitle,
                {
                  fontFamily: bodyFont(locale, "semibold"),
                  textAlign: textAlign(locale),
                  writingDirection: writingDirection(locale),
                },
              ]}
            >
              {t("profile.language")}
            </Text>
          </View>
          <View style={[styles.langSwitch, { flexDirection: rowDirection(locale) }]}>
            {(["en", "ar"] as const).map((item) => {
              const active = locale === item;
              return (
                <Pressable key={item} onPress={() => setLocale(item)} style={[styles.langPill, active && styles.langPillActive]}>
                  <Text
                    style={[
                      styles.langText,
                      {
                        color: active ? colors.surfaceWhite : colors.primaryBurgundy,
                        fontFamily: bodyFont(locale, "semibold"),
                      },
                    ]}
                  >
                    {t(`profile.languageNames.${item}`)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.menuList}>
          {menuItems.map((item, index) => {
            const Icon = item.icon;
            return (
              <Pressable
                key={item.key}
                onPress={() => router.push(item.href as any)}
                style={({ pressed }) => [
                  styles.menuRow,
                  index === menuItems.length - 1 && styles.menuRowLast,
                  { flexDirection: rowDirection(locale), opacity: pressed ? 0.74 : 1 },
                ]}
              >
                <View style={styles.menuIcon}>
                  <Icon size={21} color={colors.primaryBurgundy} strokeWidth={1.8} />
                </View>
                <Text
                  style={[
                    styles.menuText,
                    {
                      fontFamily: bodyFont(locale, "medium"),
                      textAlign: textAlign(locale),
                      writingDirection: writingDirection(locale),
                    },
                  ]}
                >
                  {t(`profile.menu.${item.key}`)}
                </Text>
                <ChevronRight
                  size={19}
                  color={colors.textMuted}
                  strokeWidth={1.8}
                  style={{ transform: [{ rotate: locale === "ar" ? "180deg" : "0deg" }] }}
                />
              </Pressable>
            );
          })}
        </View>
      </View>
    </Screen>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  const { locale } = useI18n();
  return (
    <View style={styles.stat}>
      <Text style={[styles.statValue, { fontFamily: displayFont(locale) }]}>{value}</Text>
      <Text style={[styles.statLabel, { fontFamily: bodyFont(locale) }]}>{label}</Text>
    </View>
  );
}

function Divider() {
  return <View style={styles.divider} />;
}

const styles = StyleSheet.create({
  headerBlock: {
    backgroundColor: colors.primaryBurgundy,
    borderBottomLeftRadius: 34,
    borderBottomRightRadius: 34,
  },
  headerInner: {
    paddingHorizontal: spacing.screen,
    paddingBottom: 34,
  },
  profileCenter: {
    alignItems: "center",
    marginTop: 18,
  },
  avatar: {
    width: 92,
    height: 92,
    borderRadius: 32,
    backgroundColor: colors.goldSoftBg,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 3,
    borderColor: "rgba(255,255,255,0.58)",
  },
  name: {
    color: colors.surfaceWhite,
    fontSize: 27,
    marginTop: 14,
    letterSpacing: 0,
  },
  vipChip: {
    marginTop: 10,
    borderRadius: radius.pill,
    backgroundColor: colors.goldSoftBg,
    paddingHorizontal: 14,
    height: 30,
    alignItems: "center",
    justifyContent: "center",
  },
  vipText: {
    color: colors.premiumNavy,
    fontSize: 12,
  },
  content: {
    paddingHorizontal: spacing.screen,
    paddingTop: 18,
    paddingBottom: 124,
  },
  stats: {
    backgroundColor: colors.surfaceWhite,
    borderRadius: radius.card,
    paddingVertical: 18,
    borderWidth: 1,
    borderColor: colors.borderLight,
    alignItems: "center",
  },
  stat: {
    flex: 1,
    alignItems: "center",
  },
  statValue: {
    color: colors.primaryBurgundy,
    fontSize: 25,
    letterSpacing: 0,
  },
  statLabel: {
    color: colors.textSecondary,
    fontSize: 12.25,
    marginTop: 2,
  },
  divider: {
    width: 1,
    height: 42,
    backgroundColor: colors.divider,
  },
  languageCard: {
    marginTop: spacing.section,
    borderRadius: radius.card,
    backgroundColor: colors.surfaceWhite,
    borderWidth: 1,
    borderColor: colors.borderLight,
    padding: 16,
  },
  languageTop: {
    alignItems: "center",
    gap: 12,
  },
  languageTitle: {
    flex: 1,
    color: colors.textPrimary,
    fontSize: 14,
  },
  langSwitch: {
    flexDirection: "row",
    gap: 8,
    marginTop: 14,
  },
  langPill: {
    flex: 1,
    height: 40,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: "#E8D7C6",
    alignItems: "center",
    justifyContent: "center",
  },
  langPillActive: {
    backgroundColor: colors.primaryBurgundy,
    borderColor: colors.primaryBurgundy,
  },
  langText: {
    fontSize: 12.5,
  },
  menuList: {
    marginTop: spacing.section,
    borderRadius: radius.card,
    overflow: "hidden",
    backgroundColor: colors.surfaceWhite,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  menuRow: {
    minHeight: 62,
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 15,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  menuRowLast: {
    borderBottomWidth: 0,
  },
  menuIcon: {
    width: 42,
    height: 42,
    borderRadius: 16,
    backgroundColor: colors.softIconBg,
    alignItems: "center",
    justifyContent: "center",
  },
  menuText: {
    flex: 1,
    color: colors.textPrimary,
    fontSize: 15,
  },
});
