import { StyleSheet, Text, View } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { ArrowRight } from "lucide-react-native";
import { images } from "@/data/images";
import { colors } from "@/theme/colors";
import { bodyFont, displayFont, textAlign, writingDirection } from "@/theme/typography";
import { useI18n } from "@/lib/i18n";
import { BrandMark } from "@/components/BrandMark";
import { LuxuryButton } from "@/components/LuxuryButton";

export default function SplashScreen() {
  const { locale, t } = useI18n();
  return (
    <View style={styles.root}>
      <Image source={{ uri: images.splash }} style={StyleSheet.absoluteFill} contentFit="cover" transition={300} />
      <LinearGradient
        colors={["rgba(7,21,33,0.92)", "rgba(75,6,31,0.72)", "rgba(7,21,33,0.2)"]}
        locations={[0, 0.54, 1]}
        style={StyleSheet.absoluteFill}
      />
      <SafeAreaView style={styles.safe}>
        <View style={styles.center}>
          <BrandMark size={78} dark />
          <Text
            style={[
              styles.brand,
              {
                fontFamily: displayFont(locale),
                textAlign: textAlign(locale),
                writingDirection: writingDirection(locale),
              },
            ]}
          >
            {t("common.brand")}
          </Text>
          <Text
            style={[
              styles.tagline,
              {
                fontFamily: bodyFont(locale),
                textAlign: textAlign(locale),
                writingDirection: writingDirection(locale),
              },
            ]}
          >
            {t("common.tagline")}
          </Text>
        </View>

        <View style={styles.bottom}>
          <View style={styles.dots}>
            <View style={[styles.dot, styles.dotActive]} />
            <View style={styles.dot} />
            <View style={styles.dot} />
          </View>
          <LuxuryButton icon={ArrowRight} onPress={() => router.replace("/home")}>
            {t("common.continue")}
          </LuxuryButton>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.premiumNavy,
    width: "100%",
  },
  safe: {
    flex: 1,
    paddingHorizontal: 24,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingBottom: 40,
  },
  brand: {
    color: colors.surfaceWhite,
    fontSize: 38,
    marginTop: 22,
    letterSpacing: 0,
  },
  tagline: {
    color: "rgba(255,255,255,0.76)",
    fontSize: 14,
    marginTop: 8,
  },
  bottom: {
    paddingBottom: 28,
    gap: 22,
  },
  dots: {
    alignSelf: "center",
    flexDirection: "row",
    gap: 7,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 7,
    backgroundColor: "rgba(255,255,255,0.34)",
  },
  dotActive: {
    width: 25,
    backgroundColor: colors.goldPrimary,
  },
});
