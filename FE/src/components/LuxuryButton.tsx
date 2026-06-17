import { PropsWithChildren } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View, ViewStyle } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import type { LucideIcon } from "lucide-react-native";
import { colors } from "@/theme/colors";
import { radius, shadows } from "@/theme/layout";
import { bodyFont, rowDirection } from "@/theme/typography";
import { useI18n } from "@/lib/i18n";

type LuxuryButtonProps = PropsWithChildren<{
  onPress?: () => void;
  variant?: "primary" | "gold" | "secondary" | "navy";
  icon?: LucideIcon;
  loading?: boolean;
  style?: ViewStyle;
}>;

export function LuxuryButton({
  children,
  onPress,
  variant = "primary",
  icon: Icon,
  loading,
  style,
}: LuxuryButtonProps) {
  const { locale } = useI18n();
  const secondary = variant === "secondary";
  const textColor = secondary ? colors.primaryBurgundy : variant === "gold" ? colors.premiumNavy : colors.surfaceWhite;
  const content = (
    <>
      {loading ? <ActivityIndicator color={textColor} /> : null}
      {!loading && Icon ? <Icon size={19} color={textColor} strokeWidth={1.9} /> : null}
      <Text style={[styles.label, { color: textColor, fontFamily: bodyFont(locale, "semibold") }]}>
        {children}
      </Text>
    </>
  );

  return (
    <Pressable onPress={onPress} style={({ pressed }) => [{ opacity: pressed ? 0.82 : 1 }, style]}>
      {secondary ? (
        <ReactNativeButtonShell locale={locale}>{content}</ReactNativeButtonShell>
      ) : (
        <LinearGradient
          colors={
            variant === "gold"
              ? [colors.goldPrimary, colors.goldLight]
              : variant === "navy"
                ? [colors.navyCard, colors.premiumNavy]
                : [colors.primaryBurgundy, colors.deepBurgundy]
          }
          style={[styles.button, { flexDirection: rowDirection(locale) }, shadows.cta]}
        >
          {content}
        </LinearGradient>
      )}
    </Pressable>
  );
}

function ReactNativeButtonShell({ children, locale }: PropsWithChildren<{ locale: "en" | "ar" }>) {
  return <View style={[styles.secondary, { flexDirection: rowDirection(locale) }]}>{children}</View>;
}

const styles = StyleSheet.create({
  button: {
    height: 54,
    borderRadius: radius.button,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 18,
  },
  secondary: {
    height: 54,
    borderRadius: radius.button,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 18,
    backgroundColor: colors.surfaceWhite,
    borderWidth: 1,
    borderColor: "#E8D7C6",
  },
  label: {
    fontSize: 15.5,
    letterSpacing: 0,
  },
});
