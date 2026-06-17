import { StyleSheet, Text, View } from "react-native";
import { MessageCircle, Sparkles } from "lucide-react-native";
import { router } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { colors } from "@/theme/colors";
import { radius, shadows } from "@/theme/layout";
import { bodyFont, displayFont, rowDirection, textAlign, writingDirection } from "@/theme/typography";
import { useI18n } from "@/lib/i18n";
import { BrandMark } from "./BrandMark";
import { LuxuryButton } from "./LuxuryButton";

export function ConciergeCTA() {
  const { locale, t } = useI18n();
  return (
    <LinearGradient colors={[colors.navyCard, colors.premiumNavy]} style={[styles.card, shadows.card]}>
      <View style={[styles.top, { flexDirection: rowDirection(locale) }]}>
        <BrandMark size={46} dark />
        <View style={styles.copy}>
          <View style={[styles.vipRow, { flexDirection: rowDirection(locale) }]}>
            <Sparkles size={14} color={colors.goldLight} strokeWidth={1.8} />
            <Text style={[styles.vip, { fontFamily: bodyFont(locale, "semibold") }]}>
              {t("common.vipLabel")}
            </Text>
          </View>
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
            {t("home.vipTitle")}
          </Text>
        </View>
      </View>
      <Text
        style={[
          styles.body,
          {
            fontFamily: bodyFont(locale),
            textAlign: textAlign(locale),
            writingDirection: writingDirection(locale),
          },
        ]}
      >
        {t("home.vipBody")}
      </Text>
      <LuxuryButton icon={MessageCircle} variant="gold" onPress={() => router.push("/concierge")}>
        {t("home.contactConcierge")}
      </LuxuryButton>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.cardLarge,
    padding: 18,
    overflow: "hidden",
  },
  top: {
    alignItems: "center",
    gap: 14,
  },
  copy: {
    flex: 1,
  },
  vipRow: {
    alignItems: "center",
    gap: 6,
  },
  vip: {
    color: colors.goldLight,
    fontSize: 10,
    letterSpacing: 0,
  },
  title: {
    color: colors.surfaceWhite,
    fontSize: 23,
    marginTop: 3,
    letterSpacing: 0,
  },
  body: {
    color: "rgba(255,255,255,0.74)",
    fontSize: 13,
    lineHeight: 20,
    marginTop: 16,
    marginBottom: 16,
  },
});
