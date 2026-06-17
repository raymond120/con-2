import { Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import {
  Bell,
  CalendarCheck,
  ChevronRight,
  Gem,
  Heart,
  HelpCircle,
  Home,
  MessageCircle,
  Settings,
  WalletCards,
  X,
} from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { colors } from "@/theme/colors";
import { radius, spacing } from "@/theme/layout";
import { bodyFont, displayFont, rowDirection, textAlign, writingDirection } from "@/theme/typography";
import { useI18n } from "@/lib/i18n";
import { BrandMark } from "@/components/BrandMark";
import { IconButton } from "@/components/IconButton";
import { LuxuryButton } from "@/components/LuxuryButton";

const menu = [
  { label: "nav.home", icon: Home, href: "/home" },
  { label: "nav.chats", icon: MessageCircle, href: "/concierge" },
  { label: "nav.allServices", icon: Gem, href: "/services" },
  { label: "nav.bookings", icon: CalendarCheck, href: "/bookings" },
  { label: "nav.myRequests", icon: CalendarCheck, href: "/new" },
  { label: "nav.favorites", icon: Heart, href: "/services" },
  { label: "nav.notifications", icon: Bell, href: "/profile-detail/notifications" },
  { label: "nav.wallet", icon: WalletCards, href: "/profile-detail/paymentMethods" },
  { label: "nav.help", icon: HelpCircle, href: "/profile-detail/help" },
  { label: "nav.settings", icon: Settings, href: "/profile-detail/settings" },
] as const;

export default function MenuScreen() {
  const { locale, t } = useI18n();
  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        <View style={[styles.top, { flexDirection: rowDirection(locale) }]}>
          <View style={[styles.brandRow, { flexDirection: rowDirection(locale) }]}>
            <BrandMark size={52} dark />
            <View>
              <Text style={[styles.brand, { fontFamily: displayFont(locale), textAlign: textAlign(locale) }]}>
                {t("common.brand")}
              </Text>
              <Text style={[styles.sub, { fontFamily: bodyFont(locale), textAlign: textAlign(locale) }]}>
                {t("drawer.subtitle")}
              </Text>
            </View>
          </View>
          <IconButton icon={X} variant="dark" accessibilityLabel={t("a11y.close")} onPress={() => router.back()} />
        </View>

        <View style={styles.list}>
          {menu.map((item) => {
            const Icon = item.icon;
            return (
              <Pressable
                key={item.label}
                onPress={() => router.replace(item.href as any)}
                style={({ pressed }) => [styles.item, { flexDirection: rowDirection(locale), opacity: pressed ? 0.72 : 1 }]}
              >
                <View style={styles.itemIcon}>
                  <Icon size={21} color={colors.goldLight} strokeWidth={1.75} />
                </View>
                <Text
                  style={[
                    styles.itemText,
                    {
                      fontFamily: bodyFont(locale, "medium"),
                      textAlign: textAlign(locale),
                      writingDirection: writingDirection(locale),
                    },
                  ]}
                >
                  {t(item.label)}
                </Text>
                <ChevronRight
                  size={18}
                  color="rgba(255,255,255,0.38)"
                  strokeWidth={1.8}
                  style={{ transform: [{ rotate: locale === "ar" ? "180deg" : "0deg" }] }}
                />
              </Pressable>
            );
          })}
        </View>

        <View style={styles.footer}>
          <LuxuryButton icon={MessageCircle} variant="gold" onPress={() => router.replace("/concierge")}>
            {t("home.contactConcierge")}
          </LuxuryButton>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.premiumNavy,
  },
  container: {
    flex: 1,
    paddingHorizontal: spacing.screen,
    paddingTop: 8,
    paddingBottom: 20,
  },
  top: {
    alignItems: "center",
    justifyContent: "space-between",
    gap: 14,
  },
  brandRow: {
    alignItems: "center",
    gap: 13,
  },
  brand: {
    color: colors.surfaceWhite,
    fontSize: 22,
    letterSpacing: 0,
  },
  sub: {
    color: "rgba(255,255,255,0.58)",
    fontSize: 12,
    marginTop: 2,
  },
  list: {
    marginTop: 30,
    gap: 5,
  },
  item: {
    alignItems: "center",
    gap: 12,
    minHeight: 54,
    borderRadius: radius.smallCard,
    paddingHorizontal: 12,
  },
  itemIcon: {
    width: 38,
    height: 38,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.08)",
    alignItems: "center",
    justifyContent: "center",
  },
  itemText: {
    flex: 1,
    color: colors.surfaceWhite,
    fontSize: 15,
  },
  footer: {
    marginTop: "auto",
    paddingTop: 18,
  },
});
