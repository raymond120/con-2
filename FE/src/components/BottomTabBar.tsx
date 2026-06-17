import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CalendarCheck, CirclePlus, Home, UserRound, Gem } from "lucide-react-native";
import { colors } from "@/theme/colors";
import { radius, shadows } from "@/theme/layout";
import { bodyFont, rowDirection } from "@/theme/typography";
import { useI18n } from "@/lib/i18n";

const icons = {
  home: Home,
  bookings: CalendarCheck,
  new: CirclePlus,
  services: Gem,
  profile: UserRound,
} as const;

const labels = {
  home: "nav.home",
  bookings: "nav.bookings",
  new: "nav.newRequest",
  services: "nav.services",
  profile: "nav.profile",
} as const;

type TabBarProps = {
  state: any;
  descriptors: any;
  navigation: any;
};

export function BottomTabBar({ state, descriptors, navigation }: TabBarProps) {
  const { locale, t } = useI18n();
  const insets = useSafeAreaInsets();
  const placement: any =
    Platform.OS === "web"
      ? { left: "50%", marginLeft: -197, width: 394 }
      : { left: 18, right: 18 };
  const bottom = Math.max(16, insets.bottom + 4);
  return (
    <View
      style={[
        styles.wrap,
        placement,
        { bottom },
        shadows.card,
        { flexDirection: rowDirection(locale) },
      ] as any}
    >
      {state.routes.map((route: any, index: number) => {
        const focused = state.index === index;
        const options = descriptors[route.key]?.options ?? {};
        const Icon = icons[route.name as keyof typeof icons] ?? Home;
        const labelKey = labels[route.name as keyof typeof labels] ?? "nav.home";
        const isCenter = route.name === "new";
        const label = t(labelKey);
        return (
          <Pressable
            key={route.key}
            accessibilityRole="button"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={options.tabBarAccessibilityLabel ?? label}
            onPress={() => {
              const event = navigation.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
              if (!focused && !event.defaultPrevented) navigation.navigate(route.name, route.params);
            }}
            style={({ pressed }) => [
              styles.item,
              isCenter && styles.centerItem,
              { opacity: pressed ? 0.75 : 1 },
            ]}
          >
            <View
              style={[
                styles.iconWrap,
                isCenter && styles.centerIcon,
                focused && !isCenter && styles.iconActive,
              ]}
            >
              <Icon
                size={isCenter ? 27 : 22}
                strokeWidth={focused || isCenter ? 2 : 1.75}
                color={isCenter ? colors.surfaceWhite : focused ? colors.primaryBurgundy : colors.textMuted}
              />
            </View>
            {!isCenter ? (
              <Text
                numberOfLines={1}
                style={[
                  styles.label,
                  {
                    color: focused ? colors.primaryBurgundy : colors.textSecondary,
                    fontFamily: bodyFont(locale, focused ? "semibold" : "medium"),
                  },
                ]}
              >
                {label}
              </Text>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: "absolute",
    left: 18,
    right: 18,
    maxWidth: 394,
    height: 82,
    borderRadius: radius.bottomNav,
    backgroundColor: colors.surfaceWhite,
    borderWidth: 1,
    borderColor: colors.borderLight,
    alignItems: "center",
    justifyContent: "space-around",
    paddingHorizontal: 8,
  },
  item: {
    flex: 1,
    height: 68,
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
  },
  centerItem: {
    marginTop: -28,
  },
  iconWrap: {
    width: 40,
    height: 38,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  iconActive: {
    backgroundColor: colors.cupidSoft,
    borderWidth: 1,
    borderColor: colors.cupidBorder,
  },
  centerIcon: {
    width: 58,
    height: 58,
    borderRadius: 23,
    backgroundColor: colors.primaryBurgundy,
    shadowColor: colors.primaryBurgundy,
    shadowOpacity: 0.2,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 6,
  },
  label: {
    fontSize: 11.5,
  },
});
