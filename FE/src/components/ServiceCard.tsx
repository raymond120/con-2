import { Pressable, StyleSheet, Text, View } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { colors } from "@/theme/colors";
import { radius, shadows } from "@/theme/layout";
import { bodyFont, displayFont, rowDirection, textAlign, writingDirection } from "@/theme/typography";
import { localizedService, type Service } from "@/data/services";
import { useI18n } from "@/lib/i18n";

type ServiceCardProps = {
  service: Service;
};

export function ServiceCard({ service }: ServiceCardProps) {
  const { locale } = useI18n();
  const text = localizedService(service, locale);
  const Icon = service.icon;
  return (
    <Pressable
      onPress={() => router.push(`/new?service=${service.code}`)}
      style={({ pressed }) => [styles.card, shadows.card, { opacity: pressed ? 0.9 : 1 }]}
    >
      <Image source={{ uri: service.image }} style={StyleSheet.absoluteFill} contentFit="cover" transition={250} />
      <LinearGradient colors={["rgba(7,21,33,0.12)", "rgba(7,21,33,0.82)"]} style={StyleSheet.absoluteFill} />
      <View style={[styles.iconBadge, { alignSelf: locale === "ar" ? "flex-end" : "flex-start" }]}>
        <Icon size={20} color={colors.goldPrimary} strokeWidth={1.8} />
      </View>
      <View>
        <Text
          numberOfLines={2}
          style={[
            styles.title,
            {
              fontFamily: displayFont(locale),
              textAlign: textAlign(locale),
              writingDirection: writingDirection(locale),
            },
          ]}
        >
          {text.title}
        </Text>
        <View style={[styles.metaRow, { flexDirection: rowDirection(locale) }]}>
          <Text style={[styles.meta, { fontFamily: bodyFont(locale, "medium") }]}>{text.countLabel}</Text>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    height: 164,
    flex: 1,
    minWidth: 0,
    overflow: "hidden",
    borderRadius: radius.imageCard,
    padding: 14,
    justifyContent: "space-between",
    backgroundColor: colors.navyCard,
  },
  iconBadge: {
    width: 40,
    height: 40,
    borderRadius: 16,
    backgroundColor: "rgba(255,249,243,0.94)",
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    color: colors.surfaceWhite,
    fontSize: 18,
    lineHeight: 22,
    letterSpacing: 0,
  },
  metaRow: {
    marginTop: 6,
  },
  meta: {
    color: "rgba(255,255,255,0.76)",
    fontSize: 11.75,
  },
});
