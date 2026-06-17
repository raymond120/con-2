import { StyleSheet, Text, View } from "react-native";
import { colors } from "@/theme/colors";
import { bodyFont, displayFont, rowDirection, textAlign, writingDirection } from "@/theme/typography";
import { useI18n } from "@/lib/i18n";

type SectionHeaderProps = {
  title: string;
  action?: string;
};

export function SectionHeader({ title, action }: SectionHeaderProps) {
  const { locale } = useI18n();
  return (
    <View style={[styles.wrap, { flexDirection: rowDirection(locale) }]}>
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
        {title}
      </Text>
      {action ? <Text style={[styles.action, { fontFamily: bodyFont(locale, "semibold") }]}>{action}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 18,
    letterSpacing: 0,
  },
  action: {
    color: colors.primaryBurgundy,
    fontSize: 13,
  },
});

