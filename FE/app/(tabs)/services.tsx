import { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { Search } from "lucide-react-native";
import { colors } from "@/theme/colors";
import { radius, spacing } from "@/theme/layout";
import { bodyFont, displayFont, rowDirection, textAlign, writingDirection } from "@/theme/typography";
import { useI18n } from "@/lib/i18n";
import { categories, localizedCategory, localizedService, services, type ServiceCategory } from "@/data/services";
import { Screen } from "@/components/Screen";
import { Header } from "@/components/Header";
import { ServiceRow } from "@/components/ServiceRow";

export default function ServicesScreen() {
  const { locale, t } = useI18n();
  const [active, setActive] = useState<ServiceCategory>("all");
  const [query, setQuery] = useState("");

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return services.filter((service) => {
      const text = localizedService(service, locale);
      const categoryMatch = active === "all" || service.category === active;
      const queryMatch =
        q.length === 0 ||
        text.title.toLowerCase().includes(q) ||
        text.description.toLowerCase().includes(q) ||
        service.code.includes(q);
      return categoryMatch && queryMatch;
    });
  }, [active, locale, query]);

  return (
    <Screen>
      <Header
        back
        title={t("services.title")}
        subtitle={t("services.subtitle", { count: services.length })}
      />

      <Text
        style={[
          styles.deck,
          {
            fontFamily: displayFont(locale),
            textAlign: textAlign(locale),
            writingDirection: writingDirection(locale),
          },
        ]}
      >
        {t("services.intro")}
      </Text>

      <View style={[styles.search, { flexDirection: rowDirection(locale) }]}>
        <Search size={20} color={colors.textMuted} strokeWidth={1.8} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={t("home.searchService")}
          placeholderTextColor={colors.textMuted}
          style={[
            styles.searchInput,
            {
              fontFamily: bodyFont(locale),
              textAlign: textAlign(locale),
              writingDirection: writingDirection(locale),
            },
          ]}
        />
      </View>

      <View style={[styles.chips, { flexDirection: rowDirection(locale) }]}>
        {categories.map((category) => {
          const selected = active === category;
          return (
            <Pressable
              key={category}
              onPress={() => setActive(category)}
              style={[styles.chip, selected && styles.chipActive]}
            >
              <Text
                style={[
                  styles.chipText,
                  {
                    color: selected ? colors.surfaceWhite : colors.primaryBurgundy,
                    fontFamily: bodyFont(locale, "semibold"),
                  },
                ]}
              >
                {localizedCategory(category, locale)}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.list}>
        {visible.map((service) => (
          <ServiceRow key={service.code} service={service} />
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  deck: {
    color: colors.textPrimary,
    fontSize: 25,
    lineHeight: 31,
    letterSpacing: 0,
    marginTop: 18,
  },
  search: {
    marginTop: 20,
    height: 54,
    borderRadius: radius.button,
    backgroundColor: colors.surfaceWhite,
    borderWidth: 1,
    borderColor: colors.borderLight,
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: colors.textPrimary,
    padding: 0,
  },
  chips: {
    flexWrap: "wrap",
    gap: 9,
    marginTop: 16,
  },
  chip: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: "#E8D7C6",
    backgroundColor: colors.surfaceWhite,
    alignItems: "center",
    justifyContent: "center",
  },
  chipActive: {
    backgroundColor: colors.primaryBurgundy,
    borderColor: colors.primaryBurgundy,
  },
  chipText: {
    fontSize: 12.5,
  },
  list: {
    marginTop: spacing.section,
  },
});
