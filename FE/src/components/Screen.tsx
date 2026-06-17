import { PropsWithChildren, ReactNode } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { colors } from "@/theme/colors";
import { spacing } from "@/theme/layout";
import { bodyFont } from "@/theme/typography";
import { useI18n } from "@/lib/i18n";
import type { AppError } from "@/lib/api";

type ScreenState =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "empty"; message?: string; action?: ReactNode }
  | { kind: "error"; error: AppError; onRetry?: () => void };

type ScreenProps = PropsWithChildren<{
  scroll?: boolean;
  padded?: boolean;
  /** When true, wraps the content in a KeyboardAvoidingView. Forms only. */
  avoidKeyboard?: boolean;
  /** Default + tablet-aware max content width (web only). */
  webMaxWidth?: number;
  style?: ViewStyle;
  contentStyle?: ViewStyle;
  state?: ScreenState;
}>;

/**
 * Screen container. Owns:
 *   - SafeArea
 *   - Cream background
 *   - Optional scroll
 *   - Optional KeyboardAvoidingView (forms)
 *   - Built-in loading / empty / error renderers
 *   - Web-only column cap (drops the previous always-on 430px cap that
 *     squashed tablets and large web viewports).
 */
export function Screen({
  children,
  scroll = true,
  padded = true,
  avoidKeyboard = false,
  webMaxWidth = 720,
  style,
  contentStyle,
  state,
}: ScreenProps) {
  const safeStyle: ViewStyle[] = [
    styles.safe,
    Platform.OS === "web" ? ({ maxWidth: webMaxWidth, alignSelf: "center", width: "100%" } as ViewStyle) : null,
    style,
  ].filter(Boolean) as ViewStyle[];

  const rendered = state && state.kind !== "idle" ? <StateView state={state} /> : children;

  const body = scroll ? (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      contentContainerStyle={[styles.scrollContent, padded && styles.padded, contentStyle]}
    >
      {rendered}
    </ScrollView>
  ) : (
    <View style={[styles.flex, padded && styles.padded, contentStyle]}>{rendered}</View>
  );

  const wrapped = avoidKeyboard ? (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={styles.flex}
      keyboardVerticalOffset={Platform.OS === "ios" ? 12 : 0}
    >
      {body}
    </KeyboardAvoidingView>
  ) : (
    body
  );

  return <SafeAreaView style={safeStyle}>{wrapped}</SafeAreaView>;
}

function StateView({ state }: { state: Exclude<ScreenState, { kind: "idle" }> }) {
  const { locale, t } = useI18n();
  if (state.kind === "loading") {
    return (
      <View style={styles.stateWrap}>
        <ActivityIndicator color={colors.primaryBurgundy} />
      </View>
    );
  }
  if (state.kind === "empty") {
    return (
      <View style={styles.stateWrap}>
        <Text style={[styles.stateText, { fontFamily: bodyFont(locale) }]}>
          {state.message ?? t("common.emptyUpcoming")}
        </Text>
        {state.action}
      </View>
    );
  }
  // error
  return (
    <View style={styles.stateWrap}>
      <Text style={[styles.stateText, { fontFamily: bodyFont(locale, "semibold") }]}>
        {state.error.userMessage(locale)}
      </Text>
      {state.error.requestId ? (
        <Text style={[styles.stateMeta, { fontFamily: bodyFont(locale) }]}>
          ref · {state.error.requestId.slice(0, 8)}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.backgroundCream,
    width: "100%",
  },
  flex: { flex: 1 },
  scrollContent: {
    paddingBottom: 124,
  },
  padded: {
    paddingHorizontal: spacing.screen,
  },
  stateWrap: {
    minHeight: 220,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    padding: 24,
  },
  stateText: {
    color: colors.textSecondary,
    fontSize: 14,
    textAlign: "center",
  },
  stateMeta: {
    color: colors.textMuted,
    fontSize: 11,
  },
});
