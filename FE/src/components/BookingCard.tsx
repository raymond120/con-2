import { Pressable, StyleSheet, Text, View } from "react-native";
import { Image } from "expo-image";
import { ChevronRight, MapPin } from "lucide-react-native";
import { router } from "expo-router";
import { colors } from "@/theme/colors";
import { radius, shadows } from "@/theme/layout";
import { bodyFont, rowDirection, textAlign, writingDirection } from "@/theme/typography";
import { localizedBooking, type Booking } from "@/data/bookings";
import { useI18n } from "@/lib/i18n";
import { StatusChip } from "./StatusChip";

type BookingCardProps = {
  booking: Booking;
};

export function BookingCard({ booking }: BookingCardProps) {
  const { locale } = useI18n();
  const text = localizedBooking(booking, locale);
  return (
    <Pressable
      onPress={() => router.push(`/request/${booking.id}`)}
      style={({ pressed }) => [styles.card, shadows.card, { opacity: pressed ? 0.85 : 1, flexDirection: rowDirection(locale) }]}
    >
      <Image source={{ uri: booking.image }} style={styles.image} contentFit="cover" transition={200} />
      <View style={styles.copy}>
        <View style={[styles.titleRow, { flexDirection: rowDirection(locale) }]}>
          <Text
            numberOfLines={1}
            style={[
              styles.title,
              {
                fontFamily: bodyFont(locale, "semibold"),
                textAlign: textAlign(locale),
                writingDirection: writingDirection(locale),
              },
            ]}
          >
            {text.title}
          </Text>
          <StatusChip status={booking.status} />
        </View>
        <Text
          style={[
            styles.date,
            {
              fontFamily: bodyFont(locale, "medium"),
              textAlign: textAlign(locale),
              writingDirection: writingDirection(locale),
            },
          ]}
        >
          {text.date}
        </Text>
        <View style={[styles.locationRow, { flexDirection: rowDirection(locale) }]}>
          <MapPin size={14} color={colors.textMuted} strokeWidth={1.8} />
          <Text
            numberOfLines={1}
            style={[
              styles.location,
              {
                fontFamily: bodyFont(locale),
                textAlign: textAlign(locale),
                writingDirection: writingDirection(locale),
              },
            ]}
          >
            {text.location}
          </Text>
        </View>
      </View>
      <ChevronRight
        size={18}
        color={colors.textMuted}
        strokeWidth={1.8}
        style={{ transform: [{ rotate: locale === "ar" ? "180deg" : "0deg" }] }}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    alignItems: "center",
    gap: 13,
    backgroundColor: colors.surfaceWhite,
    borderRadius: radius.card,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.borderLight,
    marginBottom: 13,
  },
  image: {
    width: 88,
    height: 88,
    borderRadius: 20,
    backgroundColor: colors.softCard,
  },
  copy: {
    flex: 1,
    minWidth: 0,
    gap: 7,
  },
  titleRow: {
    alignItems: "center",
    gap: 8,
  },
  title: {
    flex: 1,
    color: colors.textPrimary,
    fontSize: 16,
  },
  date: {
    color: colors.primaryBurgundy,
    fontSize: 13.25,
  },
  locationRow: {
    alignItems: "center",
    gap: 5,
  },
  location: {
    flex: 1,
    color: colors.textSecondary,
    fontSize: 12.75,
  },
});
