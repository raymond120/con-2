import { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { CalendarDays, MapPin, MessageCircle } from "lucide-react-native";
import { colors } from "@/theme/colors";
import { radius, shadows, spacing } from "@/theme/layout";
import { bodyFont, displayFont, rowDirection, textAlign, writingDirection } from "@/theme/typography";
import { useI18n } from "@/lib/i18n";
import { localizedService, services } from "@/data/services";
import { whatsappDeepLink } from "@/lib/api";
import { Screen } from "@/components/Screen";
import { Header } from "@/components/Header";
import { LuxuryButton } from "@/components/LuxuryButton";

export default function NewRequestScreen() {
  const { locale, t } = useI18n();
  const params = useLocalSearchParams<{ service?: string }>();
  const initial = useMemo(
    () => services.find((service) => service.code === params.service) ?? services[0],
    [params.service],
  );
  const [selectedCode, setSelectedCode] = useState(initial.code);
  const selected = services.find((service) => service.code === selectedCode) ?? services[0];
  const selectedText = localizedService(selected, locale);

  return (
    <Screen avoidKeyboard>
      <Header back title={t("newRequest.title")} subtitle={t("newRequest.subtitle")} />

      <View style={[styles.selected, shadows.card]}>
        <Text
          style={[
            styles.selectedEyebrow,
            {
              fontFamily: bodyFont(locale, "semibold"),
              textAlign: textAlign(locale),
              writingDirection: writingDirection(locale),
            },
          ]}
        >
          {t("newRequest.selectedEyebrow")}
        </Text>
        <Text
          style={[
            styles.selectedTitle,
            {
              fontFamily: displayFont(locale),
              textAlign: textAlign(locale),
              writingDirection: writingDirection(locale),
            },
          ]}
        >
          {selectedText.title}
        </Text>
        <Text
          style={[
            styles.selectedBody,
            {
              fontFamily: bodyFont(locale),
              textAlign: textAlign(locale),
              writingDirection: writingDirection(locale),
            },
          ]}
        >
          {selectedText.description}
        </Text>
      </View>

      <View style={[styles.picker, { flexDirection: rowDirection(locale) }]}>
        {services.slice(0, 8).map((service) => {
          const text = localizedService(service, locale);
          const active = selectedCode === service.code;
          return (
            <Pressable
              key={service.code}
              onPress={() => setSelectedCode(service.code)}
              style={[styles.servicePill, active && styles.servicePillActive]}
            >
              <Text
                numberOfLines={1}
                style={[
                  styles.servicePillText,
                  {
                    color: active ? colors.surfaceWhite : colors.primaryBurgundy,
                    fontFamily: bodyFont(locale, "semibold"),
                  },
                ]}
              >
                {text.title}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={[styles.form, shadows.card]}>
        <Field
          icon={CalendarDays}
          label={t("newRequest.preferredDateLabel")}
          value={t("newRequest.preferredDateValue")}
        />
        <Field
          icon={MapPin}
          label={t("newRequest.locationLabel")}
          value={t("newRequest.locationValue")}
        />
        <TextInput
          multiline
          placeholder={t("newRequest.notesPlaceholder")}
          placeholderTextColor={colors.textMuted}
          style={[
            styles.notes,
            {
              fontFamily: bodyFont(locale),
              textAlign: textAlign(locale),
              writingDirection: writingDirection(locale),
            },
          ]}
        />
      </View>

      <LuxuryButton
        icon={MessageCircle}
        onPress={() => router.push("/concierge")}
        style={styles.primary}
      >
        {t("home.contactConcierge")}
      </LuxuryButton>
      <LuxuryButton
        variant="secondary"
        onPress={() => {
          const message = t("newRequest.whatsappMessage", { service: selectedText.title });
          router.push({ pathname: "/concierge", params: { whatsapp: whatsappDeepLink(message) } });
        }}
      >
        {t("common.continueWhatsApp")}
      </LuxuryButton>
    </Screen>
  );
}

function Field({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof CalendarDays;
  label: string;
  value: string;
}) {
  const { locale } = useI18n();
  return (
    <View style={[styles.field, { flexDirection: rowDirection(locale) }]}>
      <View style={styles.fieldIcon}>
        <Icon size={20} color={colors.goldPrimary} strokeWidth={1.8} />
      </View>
      <View style={styles.fieldCopy}>
        <Text
          style={[
            styles.fieldLabel,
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
            styles.fieldValue,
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
    </View>
  );
}

const styles = StyleSheet.create({
  selected: {
    backgroundColor: colors.surfaceWhite,
    borderRadius: radius.cardLarge,
    padding: 18,
    borderWidth: 1,
    borderColor: colors.borderLight,
    marginTop: spacing.section,
  },
  selectedEyebrow: {
    color: colors.goldPrimary,
    fontSize: 11,
    textTransform: "uppercase",
  },
  selectedTitle: {
    color: colors.textPrimary,
    fontSize: 26,
    marginTop: 5,
    letterSpacing: 0,
  },
  selectedBody: {
    color: colors.textSecondary,
    fontSize: 13,
    lineHeight: 20,
    marginTop: 8,
  },
  picker: {
    flexWrap: "wrap",
    gap: 9,
    marginTop: 16,
  },
  servicePill: {
    height: 38,
    borderRadius: radius.pill,
    paddingHorizontal: 13,
    backgroundColor: colors.surfaceWhite,
    borderWidth: 1,
    borderColor: "#E8D7C6",
    alignItems: "center",
    justifyContent: "center",
    maxWidth: "48%",
  },
  servicePillActive: {
    backgroundColor: colors.primaryBurgundy,
    borderColor: colors.primaryBurgundy,
  },
  servicePillText: {
    fontSize: 12,
  },
  form: {
    marginTop: spacing.section,
    backgroundColor: colors.surfaceWhite,
    borderRadius: radius.cardLarge,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.borderLight,
    gap: 14,
  },
  field: {
    alignItems: "center",
    gap: 12,
  },
  fieldIcon: {
    width: 44,
    height: 44,
    borderRadius: 16,
    backgroundColor: colors.goldSoftBg,
    alignItems: "center",
    justifyContent: "center",
  },
  fieldCopy: {
    flex: 1,
  },
  fieldLabel: {
    color: colors.textSecondary,
    fontSize: 12,
  },
  fieldValue: {
    color: colors.textPrimary,
    fontSize: 14,
    marginTop: 2,
  },
  notes: {
    minHeight: 112,
    borderRadius: 20,
    backgroundColor: colors.warmSurface,
    borderWidth: 1,
    borderColor: colors.borderLight,
    padding: 14,
    color: colors.textPrimary,
    fontSize: 13,
    lineHeight: 19,
    textAlignVertical: "top",
  },
  primary: {
    marginTop: spacing.section,
    marginBottom: 10,
  },
});
