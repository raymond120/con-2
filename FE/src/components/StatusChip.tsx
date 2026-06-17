import { StyleSheet, Text, View } from "react-native";
import { colors } from "@/theme/colors";
import { radius } from "@/theme/layout";
import { bodyFont } from "@/theme/typography";
import { useI18n } from "@/lib/i18n";
import type { BookingStatus } from "@/data/bookings";

const statusMap: Record<BookingStatus, { key: `status.${BookingStatus}`; fg: string; bg: string }> = {
  confirmed: { key: "status.confirmed", fg: colors.success, bg: colors.successBg },
  pending: { key: "status.pending", fg: colors.warning, bg: colors.warningBg },
  inProgress: { key: "status.inProgress", fg: colors.primaryBurgundy, bg: colors.goldSoftBg },
  cancelled: { key: "status.cancelled", fg: colors.danger, bg: colors.dangerBg },
  completed: { key: "status.completed", fg: colors.success, bg: colors.successBg },
};

type StatusChipProps = {
  status: BookingStatus;
};

export function StatusChip({ status }: StatusChipProps) {
  const { locale, t } = useI18n();
  const item = statusMap[status];
  return (
    <View style={[styles.chip, { backgroundColor: item.bg }]}>
      <Text style={[styles.text, { color: item.fg, fontFamily: bodyFont(locale, "semibold") }]}>
        {t(item.key)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: 28,
    borderRadius: radius.pill,
    paddingHorizontal: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  text: {
    fontSize: 11.5,
  },
});
