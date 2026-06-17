import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors } from "@/theme/colors";
import { radius, spacing } from "@/theme/layout";
import { bodyFont, rowDirection } from "@/theme/typography";
import { useI18n } from "@/lib/i18n";
import { bookings } from "@/data/bookings";
import { BookingCard } from "@/components/BookingCard";
import { Header } from "@/components/Header";
import { Screen } from "@/components/Screen";

const tabs = ["upcoming", "past", "cancelled"] as const;

export default function BookingsScreen() {
  const { locale, t } = useI18n();
  const [tab, setTab] = useState<(typeof tabs)[number]>("upcoming");
  const visible =
    tab === "cancelled"
      ? bookings.filter((booking) => booking.status === "cancelled")
      : tab === "past"
        ? bookings.filter((booking) => booking.status === "completed")
        : bookings.filter((booking) => !["cancelled", "completed"].includes(booking.status));

  return (
    <Screen>
      <Header menu bell title={t("bookings.title")} />

      <View style={[styles.tabs, { flexDirection: rowDirection(locale) }]}>
        {tabs.map((item) => {
          const selected = item === tab;
          return (
            <Pressable key={item} onPress={() => setTab(item)} style={[styles.tab, selected && styles.tabActive]}>
              <Text
                style={[
                  styles.tabText,
                  {
                    color: selected ? colors.surfaceWhite : colors.textSecondary,
                    fontFamily: bodyFont(locale, "semibold"),
                  },
                ]}
              >
                {t(`bookings.tabs.${item}`)}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.list}>
        {visible.map((booking) => (
          <BookingCard key={booking.id} booking={booking} />
        ))}
        {visible.length === 0 ? (
          <View style={styles.empty}>
            <Text style={[styles.emptyText, { fontFamily: bodyFont(locale) }]}>
              {tab === "cancelled"
                ? t("common.emptyCancelled")
                : tab === "past"
                  ? t("common.emptyPast")
                  : t("common.emptyUpcoming")}
            </Text>
          </View>
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  tabs: {
    backgroundColor: colors.softCard,
    borderRadius: radius.pill,
    padding: 5,
    gap: 5,
    marginTop: spacing.section,
  },
  tab: {
    flex: 1,
    height: 40,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  tabActive: {
    backgroundColor: colors.primaryBurgundy,
  },
  tabText: {
    fontSize: 13,
  },
  list: {
    marginTop: spacing.section,
  },
  empty: {
    minHeight: 160,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.borderLight,
    backgroundColor: colors.surfaceWhite,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyText: {
    color: colors.textSecondary,
    fontSize: 13,
  },
});
