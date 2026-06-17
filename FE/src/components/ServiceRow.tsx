import { Pressable, StyleSheet, Text, View } from "react-native";
import { ChevronRight } from "lucide-react-native";
import { router } from "expo-router";
import { colors } from "@/theme/colors";
import { radius, shadows } from "@/theme/layout";
import { bodyFont, rowDirection, textAlign, writingDirection } from "@/theme/typography";
import { localizedService, type Service } from "@/data/services";
import { useI18n } from "@/lib/i18n";

type ServiceRowProps = {
  service: Service;
};

export function ServiceRow({ service }: ServiceRowProps) {
  const { locale } = useI18n();
  const text = localizedService(service, locale);
  const Icon = service.icon;
  return (
    <Pressable
      onPress={() => router.push(`/new?service=${service.code}`)}
      style={({ pressed }) => [styles.card, shadows.card, { opacity: pressed ? 0.82 : 1, flexDirection: rowDirection(locale) }]}
    >
      <View style={styles.iconCircle}>
        <Icon size={24} color={colors.primaryBurgundy} strokeWidth={1.8} />
      </View>
      <View style={styles.copy}>
        <Text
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
        <Text
          numberOfLines={2}
          style={[
            styles.description,
            {
              fontFamily: bodyFont(locale),
              textAlign: textAlign(locale),
              writingDirection: writingDirection(locale),
            },
          ]}
        >
          {text.description}
        </Text>
        <Text
          style={[
            styles.count,
            {
              fontFamily: bodyFont(locale, "medium"),
              textAlign: textAlign(locale),
              writingDirection: writingDirection(locale),
            },
          ]}
        >
          {text.countLabel}
        </Text>
      </View>
      <ChevronRight
        size={20}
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
    gap: 14,
    backgroundColor: colors.surfaceWhite,
    borderRadius: radius.card,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  iconCircle: {
    width: 50,
    height: 50,
    borderRadius: 18,
    backgroundColor: colors.softIconBg,
    alignItems: "center",
    justifyContent: "center",
  },
  copy: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 16,
  },
  description: {
    marginTop: 4,
    color: colors.textSecondary,
    fontSize: 13.25,
    lineHeight: 19,
  },
  count: {
    marginTop: 7,
    color: colors.goldPrimary,
    fontSize: 12,
  },
});
