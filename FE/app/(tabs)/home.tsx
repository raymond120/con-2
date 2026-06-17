import { Pressable, StyleSheet, Text, View } from "react-native";
import { CalendarCheck, Headphones, Heart, Plus, Search } from "lucide-react-native";
import { router } from "expo-router";
import { colors } from "@/theme/colors";
import { radius, shadows, spacing } from "@/theme/layout";
import { bodyFont, displayFont, rowDirection, textAlign, writingDirection } from "@/theme/typography";
import { useI18n } from "@/lib/i18n";
import { Screen } from "@/components/Screen";
import { Header } from "@/components/Header";
import { SectionHeader } from "@/components/SectionHeader";
import { ServiceCard } from "@/components/ServiceCard";
import { ConciergeCTA } from "@/components/ConciergeCTA";
import { popularServices } from "@/data/services";

const quickActions = [
  { labelKey: "nav.newRequest", icon: Plus, route: "/new" },
  { labelKey: "bookings.title", icon: CalendarCheck, route: "/bookings" },
  { labelKey: "nav.favorites", icon: Heart, route: "/services" },
  { labelKey: "nav.support", icon: Headphones, route: "/concierge" },
] as const;

export default function HomeScreen() {
  const { locale, t } = useI18n();
  return (
    <Screen>
      <Header menu bell />

      <View style={styles.hero}>
        <Text
          style={[
            styles.greeting,
            {
              fontFamily: bodyFont(locale),
              textAlign: textAlign(locale),
              writingDirection: writingDirection(locale),
            },
          ]}
        >
          {t("home.greeting")}
        </Text>
        <Text
          style={[
            styles.name,
            {
              fontFamily: displayFont(locale),
              textAlign: textAlign(locale),
              writingDirection: writingDirection(locale),
            },
          ]}
        >
          {t("home.customerName")}
        </Text>
        <Text
          style={[
            styles.assist,
            {
              fontFamily: bodyFont(locale),
              textAlign: textAlign(locale),
              writingDirection: writingDirection(locale),
            },
          ]}
        >
          {t("home.assist")}
        </Text>
      </View>

      <Pressable
        onPress={() => router.push("/services")}
        accessibilityRole="search"
        accessibilityLabel={t("home.searchService")}
        style={[styles.search, { flexDirection: rowDirection(locale) }]}
      >
        <Search size={20} color={colors.textMuted} strokeWidth={1.8} />
        <Text
          style={[
            styles.searchPlaceholder,
            {
              fontFamily: bodyFont(locale),
              textAlign: textAlign(locale),
              writingDirection: writingDirection(locale),
            },
          ]}
        >
          {t("home.searchService")}
        </Text>
      </Pressable>

      <View style={[styles.quickGrid, { flexDirection: rowDirection(locale) }]}>
        {quickActions.map((item) => {
          const Icon = item.icon;
          return (
            <Pressable
              key={item.labelKey}
              onPress={() => router.push(item.route)}
              style={({ pressed }) => [styles.quickCard, shadows.card, { opacity: pressed ? 0.8 : 1 }]}
            >
              <View style={styles.quickIcon}>
                <Icon size={23} color={colors.primaryBurgundy} strokeWidth={1.8} />
              </View>
              <Text
                numberOfLines={2}
                style={[
                  styles.quickLabel,
                  {
                    fontFamily: bodyFont(locale, "semibold"),
                    textAlign: "center",
                    writingDirection: writingDirection(locale),
                  },
                ]}
              >
                {t(item.labelKey)}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.section}>
        <SectionHeader title={t("home.popularServices")} action={t("nav.services")} />
        <View style={styles.serviceGrid}>
          <View style={[styles.serviceRow, { flexDirection: rowDirection(locale) }]}>
            <ServiceCard service={popularServices[0]} />
            <ServiceCard service={popularServices[1]} />
          </View>
          <View style={[styles.serviceRow, { flexDirection: rowDirection(locale) }]}>
            <ServiceCard service={popularServices[2]} />
            <ServiceCard service={popularServices[3]} />
          </View>
        </View>
      </View>

      <View style={styles.section}>
        <ConciergeCTA />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: {
    marginTop: 22,
  },
  greeting: {
    color: colors.textSecondary,
    fontSize: 15,
  },
  name: {
    color: colors.textPrimary,
    fontSize: 31,
    letterSpacing: 0,
    marginTop: 2,
  },
  assist: {
    color: colors.textSecondary,
    fontSize: 14,
    marginTop: 5,
  },
  search: {
    marginTop: 22,
    height: 56,
    borderRadius: radius.button,
    backgroundColor: colors.surfaceWhite,
    borderWidth: 1,
    borderColor: colors.borderLight,
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    ...shadows.card,
  },
  searchPlaceholder: {
    flex: 1,
    color: colors.textMuted,
    fontSize: 14,
  },
  quickGrid: {
    gap: 10,
    marginTop: spacing.section,
  },
  quickCard: {
    flex: 1,
    minHeight: 92,
    borderRadius: radius.card,
    backgroundColor: colors.surfaceWhite,
    borderWidth: 1,
    borderColor: colors.borderLight,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
    gap: 8,
  },
  quickIcon: {
    width: 42,
    height: 42,
    borderRadius: 17,
    backgroundColor: colors.softIconBg,
    alignItems: "center",
    justifyContent: "center",
  },
  quickLabel: {
    color: colors.textPrimary,
    fontSize: 12.25,
    lineHeight: 16,
  },
  section: {
    marginTop: spacing.section,
  },
  serviceGrid: {
    gap: 12,
  },
  serviceRow: {
    gap: 12,
  },
});
