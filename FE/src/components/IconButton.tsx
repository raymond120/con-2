import { Pressable, StyleSheet, ViewStyle } from "react-native";
import type { LucideIcon } from "lucide-react-native";
import { colors } from "@/theme/colors";
import { radius } from "@/theme/layout";

type IconButtonProps = {
  icon: LucideIcon;
  /**
   * Required: screen-reader label. Icon-only buttons are an a11y bug
   * without it. Pass the translated string from `t(...)`.
   */
  accessibilityLabel: string;
  onPress?: () => void;
  variant?: "light" | "dark" | "gold";
  disabled?: boolean;
  style?: ViewStyle;
};

export function IconButton({
  icon: Icon,
  accessibilityLabel,
  onPress,
  variant = "light",
  disabled,
  style,
}: IconButtonProps) {
  const dark = variant === "dark";
  const gold = variant === "gold";
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: dark ? "rgba(255,255,255,0.1)" : gold ? colors.goldSoftBg : colors.surfaceWhite,
          opacity: disabled ? 0.5 : pressed ? 0.76 : 1,
        },
        style,
      ]}
    >
      <Icon
        size={22}
        strokeWidth={1.8}
        color={dark ? colors.goldLight : gold ? colors.goldPrimary : colors.primaryBurgundy}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 46,
    height: 46,
    borderRadius: radius.smallCard,
    alignItems: "center",
    justifyContent: "center",
  },
});
