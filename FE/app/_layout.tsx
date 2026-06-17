import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useFonts } from "expo-font";
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from "@expo-google-fonts/inter";
import { PlayfairDisplay_700Bold } from "@expo-google-fonts/playfair-display";
import { NotoNaskhArabic_700Bold } from "@expo-google-fonts/noto-naskh-arabic";
import {
  IBMPlexSansArabic_400Regular,
  IBMPlexSansArabic_500Medium,
  IBMPlexSansArabic_600SemiBold,
  IBMPlexSansArabic_700Bold,
} from "@expo-google-fonts/ibm-plex-sans-arabic";
import { AppProviders } from "@/providers/AppProviders";
import { colors } from "@/theme/colors";
import { ScreenAudit } from "@/lib/logger";
import { LoggerOverlay } from "@/devtools/LoggerOverlay";
import { NotificationsSheet } from "@/components/NotificationsSheet";

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    PlayfairDisplay_700Bold,
    NotoNaskhArabic_700Bold,
    IBMPlexSansArabic_400Regular,
    IBMPlexSansArabic_500Medium,
    IBMPlexSansArabic_600SemiBold,
    IBMPlexSansArabic_700Bold,
  });

  if (!fontsLoaded) return null;

  return (
    <AppProviders>
      <StatusBar style="dark" />
      <ScreenAudit />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.backgroundCream } }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="menu" options={{ presentation: "modal" }} />
        <Stack.Screen name="concierge" />
        <Stack.Screen name="request/[id]" />
        <Stack.Screen name="profile-detail/[section]" />
      </Stack>
      <NotificationsSheet />
      <LoggerOverlay />
    </AppProviders>
  );
}
