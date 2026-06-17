import { Linking, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { Camera, Mic, MoreHorizontal, Send, ShieldCheck } from "lucide-react-native";
import { colors } from "@/theme/colors";
import { radius, shadows, spacing } from "@/theme/layout";
import { bodyFont, displayFont, rowDirection, textAlign, writingDirection } from "@/theme/typography";
import { useI18n } from "@/lib/i18n";
import { whatsappDeepLink } from "@/lib/api";
import { Screen } from "@/components/Screen";
import { Header } from "@/components/Header";
import { BrandMark } from "@/components/BrandMark";
import { IconButton } from "@/components/IconButton";
import { LuxuryButton } from "@/components/LuxuryButton";

export default function ConciergeScreen() {
  const { locale, t } = useI18n();
  const message = t("concierge.whatsappMessage");

  return (
    <Screen scroll={false} contentStyle={styles.root}>
      <Header back />
      <View style={[styles.chatHeader, { flexDirection: rowDirection(locale) }]}>
        <BrandMark size={48} />
        <View style={styles.headerCopy}>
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
            {t("common.brand")}
          </Text>
          <View style={[styles.onlineRow, { flexDirection: rowDirection(locale) }]}>
            <View style={styles.onlineDot} />
            <Text style={[styles.onlineText, { fontFamily: bodyFont(locale, "medium") }]}>
              {t("common.online")}
            </Text>
          </View>
        </View>
        <IconButton icon={MoreHorizontal} accessibilityLabel={t("a11y.moreActions")} />
      </View>

      <View style={[styles.notice, { flexDirection: rowDirection(locale) }]}>
        <ShieldCheck size={17} color={colors.goldPrimary} strokeWidth={1.8} />
        <Text
          style={[
            styles.noticeText,
            {
              fontFamily: bodyFont(locale),
              textAlign: textAlign(locale),
              writingDirection: writingDirection(locale),
            },
          ]}
        >
          {t("concierge.sub")}
        </Text>
      </View>

      <View style={styles.messages}>
        <Bubble
          side="concierge"
          text={t("concierge.conciergeBubble")}
        />
        <Bubble
          side="user"
          text={t("concierge.userBubble")}
        />
        <View style={[styles.recommendation, shadows.card]}>
          <Text
            style={[
              styles.recTitle,
              {
                fontFamily: bodyFont(locale, "semibold"),
                textAlign: textAlign(locale),
                writingDirection: writingDirection(locale),
              },
            ]}
          >
            {t("concierge.recommendationTitle")}
          </Text>
          <Text
            style={[
              styles.recBody,
              {
                fontFamily: bodyFont(locale),
                textAlign: textAlign(locale),
                writingDirection: writingDirection(locale),
              },
            ]}
          >
            {t("concierge.recommendationBody")}
          </Text>
        </View>
        <View style={[styles.voice, { flexDirection: rowDirection(locale) }]}>
          <Mic size={18} color={colors.goldPrimary} strokeWidth={1.8} />
          <View style={styles.voiceLine} />
          <Text style={[styles.voiceText, { fontFamily: bodyFont(locale, "medium") }]}>0:18</Text>
        </View>
      </View>

      <View style={styles.whatsapp}>
        <LuxuryButton icon={Send} onPress={() => Linking.openURL(whatsappDeepLink(message))}>
          {t("common.continueWhatsApp")}
        </LuxuryButton>
      </View>

      <View style={[styles.inputBar, { flexDirection: rowDirection(locale) }]}>
        <IconButton icon={Camera} accessibilityLabel={t("a11y.sendPhoto")} />
        <TextInput
          placeholder={t("concierge.placeholder")}
          placeholderTextColor={colors.textMuted}
          style={[
            styles.input,
            {
              fontFamily: bodyFont(locale),
              textAlign: textAlign(locale),
              writingDirection: writingDirection(locale),
            },
          ]}
        />
        <IconButton icon={Mic} variant="gold" accessibilityLabel={t("a11y.sendVoice")} />
      </View>
    </Screen>
  );
}

function Bubble({ side, text }: { side: "concierge" | "user"; text: string }) {
  const { locale } = useI18n();
  const isUser = side === "user";
  return (
    <View style={[styles.bubbleWrap, { alignItems: isUser ? "flex-end" : "flex-start" }]}>
      <View style={[styles.bubble, isUser ? styles.userBubble : styles.conciergeBubble]}>
        <Text
          style={[
            styles.bubbleText,
            {
              color: isUser ? colors.surfaceWhite : colors.textPrimary,
              fontFamily: bodyFont(locale),
              textAlign: textAlign(locale),
              writingDirection: writingDirection(locale),
            },
          ]}
        >
          {text}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  chatHeader: {
    alignItems: "center",
    gap: 12,
    marginTop: 8,
  },
  headerCopy: {
    flex: 1,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 22,
    letterSpacing: 0,
  },
  onlineRow: {
    alignItems: "center",
    gap: 6,
    marginTop: 4,
  },
  onlineDot: {
    width: 8,
    height: 8,
    borderRadius: 8,
    backgroundColor: colors.success,
  },
  onlineText: {
    color: colors.success,
    fontSize: 12,
  },
  notice: {
    marginTop: 18,
    borderRadius: radius.card,
    backgroundColor: colors.goldSoftBg,
    padding: 13,
    gap: 10,
    alignItems: "center",
  },
  noticeText: {
    flex: 1,
    color: colors.deepBurgundy,
    fontSize: 12.5,
    lineHeight: 18,
  },
  messages: {
    flex: 1,
    marginTop: spacing.section,
    gap: 12,
  },
  bubbleWrap: {
    width: "100%",
  },
  bubble: {
    maxWidth: "82%",
    borderRadius: 22,
    paddingHorizontal: 15,
    paddingVertical: 12,
  },
  conciergeBubble: {
    backgroundColor: colors.surfaceWhite,
    borderBottomLeftRadius: 8,
  },
  userBubble: {
    backgroundColor: colors.primaryBurgundy,
    borderBottomRightRadius: 8,
  },
  bubbleText: {
    fontSize: 13,
    lineHeight: 19,
  },
  recommendation: {
    alignSelf: "flex-start",
    maxWidth: "86%",
    borderRadius: radius.card,
    backgroundColor: colors.surfaceWhite,
    borderWidth: 1,
    borderColor: colors.borderLight,
    padding: 14,
  },
  recTitle: {
    color: colors.primaryBurgundy,
    fontSize: 13.5,
  },
  recBody: {
    color: colors.textSecondary,
    fontSize: 12.5,
    lineHeight: 18,
    marginTop: 5,
  },
  voice: {
    alignSelf: "flex-start",
    alignItems: "center",
    gap: 9,
    backgroundColor: colors.goldSoftBg,
    borderRadius: 22,
    paddingHorizontal: 13,
    height: 44,
  },
  voiceLine: {
    width: 92,
    height: 4,
    borderRadius: 4,
    backgroundColor: colors.goldLight,
  },
  voiceText: {
    color: colors.deepBurgundy,
    fontSize: 12,
  },
  whatsapp: {
    marginBottom: 12,
  },
  inputBar: {
    alignItems: "center",
    gap: 10,
    paddingBottom: 10,
  },
  input: {
    flex: 1,
    height: 48,
    borderRadius: 19,
    backgroundColor: colors.surfaceWhite,
    borderWidth: 1,
    borderColor: colors.borderLight,
    paddingHorizontal: 14,
    color: colors.textPrimary,
    fontSize: 13,
  },
});
