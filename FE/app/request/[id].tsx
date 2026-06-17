import { Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { CalendarDays, Car, MapPin, MessageCircle, Phone, Timer } from "lucide-react-native";
import { colors } from "@/theme/colors";
import { radius, shadows, spacing } from "@/theme/layout";
import { bodyFont, displayFont, rowDirection, textAlign, writingDirection } from "@/theme/typography";
import { useI18n } from "@/lib/i18n";
import { whatsappDeepLink } from "@/lib/api";
import { Screen } from "@/components/Screen";
import { Header } from "@/components/Header";
import { StatusChip } from "@/components/StatusChip";
import { LuxuryButton } from "@/components/LuxuryButton";
import { IconButton } from "@/components/IconButton";

const progressKeys = [
  "request.progress.received",
  "request.progress.confirmed",
  "request.progress.inProgress",
  "request.progress.completed",
] as const;

export default function RequestDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { locale, t } = useI18n();
  const requestId = id ?? t("request.idFallback");
  return (
    <Screen>
      <Header back title={t("request.title")} subtitle={requestId} />

      <View style={[styles.titleCard, shadows.card]}>
        <View style={[styles.titleRow, { flexDirection: rowDirection(locale) }]}>
          <View style={styles.serviceIcon}>
            <Car size={26} color={colors.primaryBurgundy} strokeWidth={1.8} />
          </View>
          <View style={styles.titleCopy}>
            <Text
              style={[
                styles.serviceTitle,
                {
                  fontFamily: displayFont(locale),
                  textAlign: textAlign(locale),
                  writingDirection: writingDirection(locale),
                },
              ]}
            >
              {t("request.serviceTitle")}
            </Text>
            <Text
              style={[
                styles.serviceSub,
                {
                  fontFamily: bodyFont(locale),
                  textAlign: textAlign(locale),
                  writingDirection: writingDirection(locale),
                },
              ]}
            >
              {t("request.serviceSubtitle")}
            </Text>
          </View>
          <StatusChip status="inProgress" />
        </View>
      </View>

      <View style={styles.progressCard}>
        <View style={[styles.progressRow, { flexDirection: rowDirection(locale) }]}>
          {progressKeys.map((step, index) => {
            const active = index <= 2;
            return (
              <View key={step} style={styles.progressItem}>
                <View style={[styles.progressDot, active && styles.progressDotActive]} />
                <Text
                  numberOfLines={2}
                  style={[
                    styles.progressLabel,
                    {
                      color: active ? colors.primaryBurgundy : colors.textMuted,
                      fontFamily: bodyFont(locale, "medium"),
                    },
                  ]}
                >
                  {t(step)}
                </Text>
              </View>
            );
          })}
        </View>
      </View>

      <View style={[styles.concierge, { flexDirection: rowDirection(locale) }]}>
        <View style={styles.conciergeAvatar}>
          <Text style={[styles.conciergeInitial, { fontFamily: displayFont(locale) }]}>{t("request.conciergeInitial")}</Text>
        </View>
        <View style={styles.conciergeCopy}>
          <Text
            style={[
              styles.sectionMini,
              {
                fontFamily: bodyFont(locale, "semibold"),
                textAlign: textAlign(locale),
                writingDirection: writingDirection(locale),
              },
            ]}
          >
            {t("request.yourConcierge")}
          </Text>
          <Text
            style={[
              styles.conciergeName,
              {
                fontFamily: bodyFont(locale, "semibold"),
                textAlign: textAlign(locale),
                writingDirection: writingDirection(locale),
              },
            ]}
          >
            {t("request.conciergeName")}
          </Text>
          <Text style={[styles.online, { fontFamily: bodyFont(locale) }]}>{t("common.online")}</Text>
        </View>
        <IconButton
          icon={Phone}
          variant="gold"
          accessibilityLabel={t("a11y.callConcierge")}
          onPress={() => Linking.openURL("tel:+97472072367")}
        />
        <IconButton
          icon={MessageCircle}
          accessibilityLabel={t("a11y.messageConcierge")}
          onPress={() => Linking.openURL(whatsappDeepLink())}
        />
      </View>

      <View style={styles.section}>
        <Text
          style={[
            styles.sectionTitle,
            {
              fontFamily: displayFont(locale),
              textAlign: textAlign(locale),
              writingDirection: writingDirection(locale),
            },
          ]}
        >
          {t("request.summaryTitle")}
        </Text>
        <View style={[styles.summary, shadows.card]}>
          <SummaryRow icon={CalendarDays} label={t("request.summary.pickupDate")} value={t("request.summary.pickupDateValue")} />
          <SummaryRow icon={MapPin} label={t("request.summary.pickupLocation")} value={t("request.summary.pickupLocationValue")} />
          <SummaryRow icon={Car} label={t("request.summary.carType")} value={t("request.summary.carTypeValue")} />
          <SummaryRow icon={Timer} label={t("request.summary.duration")} value={t("request.summary.durationValue")} />
        </View>
      </View>

      <View style={styles.section}>
        <Text
          style={[
            styles.sectionTitle,
            {
              fontFamily: displayFont(locale),
              textAlign: textAlign(locale),
              writingDirection: writingDirection(locale),
            },
          ]}
        >
          {t("request.updates")}
        </Text>
        <View style={styles.timeline}>
          <TimelineItem title={t("request.timeline.confirmedTitle")} body={t("request.timeline.confirmedBody")} />
          <TimelineItem title={t("request.timeline.arrangingTitle")} body={t("request.timeline.arrangingBody")} />
          <TimelineItem title={t("request.timeline.readyTitle")} body={t("request.timeline.readyBody")} />
        </View>
      </View>

      <View style={styles.actions}>
        <LuxuryButton icon={MessageCircle} onPress={() => Linking.openURL(whatsappDeepLink())}>
          {t("home.contactConcierge")}
        </LuxuryButton>
        <View style={[styles.secondaryActions, { flexDirection: rowDirection(locale) }]}>
          <Pressable style={styles.actionSmall}>
            <Text style={[styles.actionSmallText, { fontFamily: bodyFont(locale, "semibold") }]}>{t("common.modify")}</Text>
          </Pressable>
          <Pressable style={styles.actionSmall}>
            <Text style={[styles.actionSmallText, { fontFamily: bodyFont(locale, "semibold") }]}>{t("common.cancel")}</Text>
          </Pressable>
        </View>
      </View>
    </Screen>
  );
}

function SummaryRow({ icon: Icon, label, value }: { icon: typeof CalendarDays; label: string; value: string }) {
  const { locale } = useI18n();
  return (
    <View style={[styles.summaryRow, { flexDirection: rowDirection(locale) }]}>
      <View style={styles.summaryIcon}>
        <Icon size={20} color={colors.goldPrimary} strokeWidth={1.8} />
      </View>
      <Text
        style={[
          styles.summaryLabel,
          {
            fontFamily: bodyFont(locale),
            textAlign: textAlign(locale),
            writingDirection: writingDirection(locale),
          },
        ]}
      >
        {label}
      </Text>
      <Text
        style={[
          styles.summaryValue,
          {
            fontFamily: bodyFont(locale, "semibold"),
            textAlign: textAlign(locale),
            writingDirection: writingDirection(locale),
          },
        ]}
      >
        {value}
      </Text>
    </View>
  );
}

function TimelineItem({ title, body }: { title: string; body: string }) {
  const { locale } = useI18n();
  return (
    <View style={[styles.timelineItem, { flexDirection: rowDirection(locale) }]}>
      <View style={styles.timelineMarker}>
        <View style={styles.timelineDot} />
      </View>
      <View style={styles.timelineCopy}>
        <Text
          style={[
            styles.timelineTitle,
            {
              fontFamily: bodyFont(locale, "semibold"),
              textAlign: textAlign(locale),
              writingDirection: writingDirection(locale),
            },
          ]}
        >
          {title}
        </Text>
        <Text
          style={[
            styles.timelineBody,
            {
              fontFamily: bodyFont(locale),
              textAlign: textAlign(locale),
              writingDirection: writingDirection(locale),
            },
          ]}
        >
          {body}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  titleCard: {
    marginTop: spacing.section,
    backgroundColor: colors.surfaceWhite,
    borderRadius: radius.cardLarge,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  titleRow: {
    alignItems: "center",
    gap: 12,
  },
  serviceIcon: {
    width: 54,
    height: 54,
    borderRadius: 19,
    backgroundColor: colors.softIconBg,
    alignItems: "center",
    justifyContent: "center",
  },
  titleCopy: {
    flex: 1,
    minWidth: 0,
  },
  serviceTitle: {
    color: colors.textPrimary,
    fontSize: 24,
    letterSpacing: 0,
  },
  serviceSub: {
    color: colors.textSecondary,
    fontSize: 12.5,
    marginTop: 4,
  },
  progressCard: {
    marginTop: 16,
    borderRadius: radius.card,
    backgroundColor: colors.goldSoftBg,
    padding: 16,
  },
  progressRow: {
    justifyContent: "space-between",
    gap: 8,
  },
  progressItem: {
    flex: 1,
    alignItems: "center",
    gap: 8,
  },
  progressDot: {
    width: 14,
    height: 14,
    borderRadius: 14,
    backgroundColor: "rgba(122,8,48,0.18)",
    borderWidth: 2,
    borderColor: "rgba(122,8,48,0.18)",
  },
  progressDotActive: {
    backgroundColor: colors.primaryBurgundy,
    borderColor: colors.goldPrimary,
  },
  progressLabel: {
    fontSize: 10.5,
    textAlign: "center",
    lineHeight: 14,
  },
  concierge: {
    marginTop: 16,
    alignItems: "center",
    gap: 11,
    borderRadius: radius.card,
    backgroundColor: colors.surfaceWhite,
    borderWidth: 1,
    borderColor: colors.borderLight,
    padding: 14,
  },
  conciergeAvatar: {
    width: 52,
    height: 52,
    borderRadius: 19,
    backgroundColor: colors.primaryBurgundy,
    alignItems: "center",
    justifyContent: "center",
  },
  conciergeInitial: {
    color: colors.goldLight,
    fontSize: 25,
  },
  conciergeCopy: {
    flex: 1,
  },
  sectionMini: {
    color: colors.goldPrimary,
    fontSize: 11,
    textTransform: "uppercase",
  },
  conciergeName: {
    color: colors.textPrimary,
    fontSize: 14,
    marginTop: 3,
  },
  online: {
    color: colors.success,
    fontSize: 12,
    marginTop: 2,
  },
  section: {
    marginTop: spacing.section,
  },
  sectionTitle: {
    color: colors.textPrimary,
    fontSize: 19,
    letterSpacing: 0,
    marginBottom: 12,
  },
  summary: {
    backgroundColor: colors.surfaceWhite,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.borderLight,
    padding: 14,
    gap: 13,
  },
  summaryRow: {
    alignItems: "center",
    gap: 10,
  },
  summaryIcon: {
    width: 39,
    height: 39,
    borderRadius: 15,
    backgroundColor: colors.goldSoftBg,
    alignItems: "center",
    justifyContent: "center",
  },
  summaryLabel: {
    flex: 1,
    color: colors.textSecondary,
    fontSize: 12.5,
  },
  summaryValue: {
    flex: 1,
    color: colors.textPrimary,
    fontSize: 12.5,
  },
  timeline: {
    borderRadius: radius.card,
    backgroundColor: colors.surfaceWhite,
    borderWidth: 1,
    borderColor: colors.borderLight,
    padding: 16,
    gap: 14,
  },
  timelineItem: {
    gap: 11,
  },
  timelineMarker: {
    width: 20,
    alignItems: "center",
  },
  timelineDot: {
    width: 10,
    height: 10,
    borderRadius: 10,
    backgroundColor: colors.goldPrimary,
  },
  timelineCopy: {
    flex: 1,
  },
  timelineTitle: {
    color: colors.textPrimary,
    fontSize: 13.5,
  },
  timelineBody: {
    color: colors.textSecondary,
    fontSize: 12.5,
    lineHeight: 18,
    marginTop: 3,
  },
  actions: {
    marginTop: spacing.section,
    gap: 10,
  },
  secondaryActions: {
    gap: 10,
  },
  actionSmall: {
    flex: 1,
    height: 48,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#E8D7C6",
    backgroundColor: colors.surfaceWhite,
    alignItems: "center",
    justifyContent: "center",
  },
  actionSmallText: {
    color: colors.primaryBurgundy,
    fontSize: 13,
  },
});
